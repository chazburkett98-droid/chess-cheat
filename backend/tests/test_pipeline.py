import base64
import json
import os
from pathlib import Path
import sys
import pytest
import chess
import numpy as np
import cv2
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from service import Service, validated, track, explain
from vision import Recognizer, locate_board, board_placement, decode_image, crop_region
ROOT = Path(__file__).resolve().parents[2]

def test_start():
    assert validated(chess.STARTING_FEN).legal_moves.count() == 20

@pytest.mark.parametrize('fen', ['8/8/8/8/8/8/8/8 w - - 0 1', '8/8/8/8/8/8/4k3/4K3 w - - 0 1', '4k3/8/8/8/8/8/8/P3K3 w - - 0 1', '4k3/8/8/8/8/8/8/4K3 w K - 0 1'])
def test_invalid_positions(fen):
    with pytest.raises(ValueError):
        validated(fen)

@pytest.mark.parametrize('fen,uci', [(chess.STARTING_FEN,'e2e4'),('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1','e1g1'),('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2','e5d6'),('4k3/P7/8/8/8/8/8/4K3 w - - 0 1','a7a8n')])
def test_tracking_special_moves(fen, uci):
    board = validated(fen)
    move = chess.Move.from_uci(uci)
    expected = board.san(move)
    board.push(move)
    result = track(fen, board.board_fen())
    assert result['san'] == expected
    assert result['fen'] == board.fen(en_passant='fen')

def test_unrelated_changes_are_not_invented_moves():
    assert track(chess.STARTING_FEN, '8/8/8/8/8/8/8/8') is None

def test_missing_engine(monkeypatch):
    import asyncio
    service = Service()
    monkeypatch.setattr(service, 'resolve_engine', lambda: None)
    with pytest.raises(ValueError, match='Stockfish is not installed'):
        asyncio.run(service.analyze({'fen':chess.STARTING_FEN}))

def test_checkmate_stalemate():
    import asyncio
    service = Service()
    for fen, termination in [('7k/6Q1/6K1/8/8/8/8/8 b - - 0 1','Checkmate'),('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1','Stalemate')]:
        result = asyncio.run(service.analyze({'fen':fen}))
        assert result['terminal'] == termination
        assert result['candidates'] == []

def test_bad_images():
    with pytest.raises(Exception):
        decode_image('not an image')
    with pytest.raises(ValueError):
        crop_region(np.zeros((640,640,3),np.uint8), {'x':95,'y':0,'w':10,'h':100})

def test_all_sample_boards_localize():
    fixtures = json.loads((ROOT/'public/samples/manifest.json').read_text())
    for fixture in fixtures:
        image = cv2.imread(str(ROOT/'public/samples'/fixture['file']))
        board, box = locate_board(image)
        assert abs(box[2]-640) < 20
        assert abs(box[3]-640) < 20

def test_missing_weights_never_predicts_pieces():
    data = 'data:image/png;base64,'+base64.b64encode((ROOT/'public/samples/starting.png').read_bytes()).decode()
    with pytest.raises(ValueError, match='no trained piece model'):
        Recognizer().recognize(data)

def test_empty_placement():
    assert board_placement(['']*64) == '8/8/8/8/8/8/8/8'

@pytest.mark.skipif(not os.environ.get('STOCKFISH_PATH'), reason='Set STOCKFISH_PATH for real engine integration')
def test_real_stockfish():
    import asyncio
    async def run():
        service = Service()
        try:
            result = await service.analyze({'fen':chess.STARTING_FEN,'mode':'Fast'})
            assert len(result['candidates']) == 3
            for candidate in result['candidates']:
                board = validated(chess.STARTING_FEN)
                assert chess.Move.from_uci(candidate['uci']) in board.legal_moves
                for san in candidate['pv']:
                    board.push_san(san)
        finally:
            if service.engine:
                await service.engine.quit()
    asyncio.run(run())
