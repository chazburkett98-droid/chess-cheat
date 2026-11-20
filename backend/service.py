"""JSON-lines RPC over private stdin/stdout. No network listener or external API."""
import asyncio
import io
import json
import logging
import os
from pathlib import Path
import shutil
import sys
import threading

import chess
import chess.engine
import chess.pgn
from vision import Recognizer

logging.basicConfig(stream=sys.stderr, level=logging.INFO, format='%(asctime)s %(levelname)s %(message)s')
ROOT = Path(sys.executable).resolve().parent.parent if getattr(sys, 'frozen', False) else Path(__file__).resolve().parent.parent

def validated(fen):
    board = chess.Board(fen)
    if not board.is_valid():
        reasons = [name.removeprefix('STATUS_').lower().replace('_', ' ') for name in dir(chess) if name.startswith('STATUS_') and getattr(chess, name) and board.status() & getattr(chess, name)]
        raise ValueError('Invalid chess position: ' + ', '.join(reasons))
    return board

def track(fen, arrangement):
    board = validated(fen)
    matches = []
    for move in board.legal_moves:
        child = board.copy()
        child.push(move)
        if child.board_fen() == arrangement:
            matches.append({'fen':child.fen(en_passant='fen'), 'san':board.san(move)})
    return matches[0] if len(matches) == 1 else None

def explain(board, move, pv):
    piece = board.piece_at(move.from_square)
    san = board.san(move)
    if san.endswith('#'):
        return 'This move delivers checkmate.'
    if move.promotion:
        return 'This move promotes the pawn to a ' + chess.piece_name(move.promotion) + '.'
    if board.is_castling(move):
        return 'This move castles, moving the king and activating the rook.'
    if board.is_en_passant(move):
        return 'This move captures the opposing pawn en passant.'
    capture = board.piece_at(move.to_square)
    child = board.copy()
    child.push(move)
    if child.is_check():
        return 'This move gives check, so the opponent must answer the threat to their king.'
    if capture:
        return 'This move captures a ' + chess.piece_name(capture.piece_type) + '. Check the continuation for the opponent’s reply.'
    if piece.piece_type in (chess.KNIGHT, chess.BISHOP) and chess.square_rank(move.from_square) in (0, 7) and child.attacks(move.to_square) & chess.SquareSet(chess.BB_CENTER):
        return 'This move develops a minor piece and attacks central squares.'
    if piece.piece_type == chess.PAWN and move.to_square in (chess.D4, chess.E4, chess.D5, chess.E5):
        return 'This move places a pawn in the center.'
    return f'Stockfish recommends {san} at this search depth. Follow the principal variation to study the continuation.'

class Service:
    def __init__(self):
        self.engine_path = os.environ.get('STOCKFISH_PATH', '')
        self.recognizer = Recognizer(os.environ.get('CHESSVISION_MODEL', ''))
        self.engine = None
        self.transport = None
        self.search = None
        self.lock = asyncio.Lock()

    def resolve_engine(self):
        candidates = [self.engine_path, str(ROOT/'engines'/'stockfish.exe'), shutil.which('stockfish'), shutil.which('stockfish.exe')]
        return next((p for p in candidates if p and Path(p).is_file()), None)

    async def cancel(self):
        if self.search:
            self.search.stop()
            await self.search.wait()
            self.search = None

    async def dispatch(self, method, params):
        if method == 'health':
            return {'python':True, 'engine':bool(self.resolve_engine()), 'model':bool(self.recognizer.model_path and Path(self.recognizer.model_path).is_file()), 'engine_path':self.resolve_engine()}
        if method == 'cancel':
            await self.cancel()
            return {'cancelled':True}
        if method == 'configure':
            await self.cancel()
            async with self.lock:
                if self.engine:
                    await self.engine.quit()
                    self.engine = None
                path = params.get('engine_path', '')
                model = params.get('model_path', '')
                if path and not Path(path).is_file():
                    raise ValueError('Stockfish executable does not exist at that path.')
                if model and not Path(model).is_file():
                    raise ValueError('ONNX model does not exist at that path.')
                self.engine_path = path
                self.recognizer = Recognizer(model)
            return {'saved':True}
        if method == 'validate':
            board = validated(params['fen'])
            return {'fen':board.fen(en_passant='fen'), 'legal_moves':[m.uci() for m in board.legal_moves], 'check':board.is_check(), 'checkmate':board.is_checkmate(), 'stalemate':board.is_stalemate()}
        if method == 'track':
            return track(params['fen'], params['placement'])
        if method == 'pgn':
            game = chess.pgn.read_game(io.StringIO(params['pgn']))
            if game is None or game.errors:
                raise ValueError('PGN is empty or contains illegal moves.')
            board = game.board()
            history = []
            for move in game.mainline_moves():
                history.append(board.san(move))
                board.push(move)
            validated(board.fen())
            return {'fen':board.fen(en_passant='fen'), 'history':history}
        if method == 'recognize':
            return await asyncio.to_thread(self.recognizer.recognize, params['image'], params.get('region'), params.get('orientation', 'white'))
        if method == 'analyze':
            return await self.analyze(params)
        raise ValueError('Unknown local method.')

    async def analyze(self, params):
        board = validated(params['fen'])
        outcome = board.outcome(claim_draw=False)
        if outcome:
            return {'fen':params['fen'], 'candidates':[], 'terminal':outcome.termination.name.replace('_', ' ').capitalize(), 'engine':'Stockfish'}
        path = self.resolve_engine()
        if not path:
            raise ValueError('Stockfish is not installed. Place stockfish.exe in engines/ or set its path in Settings. See README for the official download.')
        await self.cancel()
        async with self.lock:
            if self.engine is None:
                try:
                    self.transport, self.engine = await chess.engine.popen_uci(path, **({'creationflags':0x08000000} if os.name == 'nt' else {}))
                    if 'Stockfish' not in self.engine.id.get('name', ''):
                        await self.engine.quit()
                        self.engine = None
                        raise ValueError('Selected executable is not Stockfish.')
                    await self.engine.configure({'Threads':max(1, min(4, (os.cpu_count() or 2)-1)), 'Hash':128})
                except (OSError, chess.engine.EngineError) as error:
                    self.engine = None
                    raise ValueError(f'Stockfish could not start: {error}') from error
            limit = {'Fast':.5, 'Balanced':2., 'Deep':10.}.get(params.get('mode'), 2.)
            try:
                result = await self.engine.analysis(board, chess.engine.Limit(time=limit), multipv=min(3, board.legal_moves.count()))
                self.search = result
                await result.wait()
                self.search = None
            except chess.engine.EngineError as error:
                self.engine = None
                raise ValueError(f'Stockfish search failed: {error}') from error
            candidates = []
            for info in result.multipv:
                pv = info.get('pv', [])
                if not pv or pv[0] not in board.legal_moves:
                    continue
                move = pv[0]
                copy = board.copy()
                san_pv = []
                for ply in pv[:12]:
                    if ply not in copy.legal_moves:
                        raise ValueError('Engine returned an invalid continuation.')
                    san_pv.append(copy.san(ply))
                    copy.push(ply)
                evaluation = info['score'].white()
                candidates.append({'uci':move.uci(), 'san':board.san(move), 'from':chess.square_name(move.from_square), 'to':chess.square_name(move.to_square), 'piece':board.piece_at(move.from_square).symbol().lower(), 'cp':evaluation.score(), 'mate':evaluation.mate(), 'pv':san_pv, 'depth':info.get('depth', 0), 'explanation':explain(board, move, pv)})
            return {'fen':params['fen'], 'candidates':candidates, 'engine':self.engine.id.get('name', 'Stockfish')}

async def main():
    service = Service()
    tasks = set()
    async def handle(message):
        try:
            result = await service.dispatch(message['method'], message.get('params', {}))
            response = {'id':message['id'], 'result':result}
        except Exception as error:
            logging.exception('Local request failed')
            response = {'id':message.get('id'), 'error':str(error)}
        print(json.dumps(response), flush=True)
    loop = asyncio.get_running_loop()
    queue = asyncio.Queue()
    def read():
        for line in sys.stdin:
            loop.call_soon_threadsafe(queue.put_nowait, line)
        loop.call_soon_threadsafe(queue.put_nowait, None)
    threading.Thread(target=read, daemon=True).start()
    while True:
        line = await queue.get()
        if line is None:
            break
        try:
            message = json.loads(line)
            task = asyncio.create_task(handle(message))
            tasks.add(task)
            task.add_done_callback(tasks.discard)
        except Exception:
            logging.exception('Invalid JSON RPC input')
    await service.cancel()
    await asyncio.gather(*tasks, return_exceptions=True)
    if service.engine:
        await service.engine.quit()

if __name__ == '__main__':
    asyncio.run(main())
