import {Chess,type Square} from 'chess.js';
import type {Analysis,Candidate} from './types';

let active:{worker:Worker;reject:(e:Error)=>void;timer:ReturnType<typeof setTimeout>}|null=null;
let generation=0;
export function cancelEngine(){generation++;if(active){active.worker.postMessage('stop');active.worker.terminate();clearTimeout(active.timer);active.reject(new Error('Analysis cancelled.'));active=null;}}
export function strictBoard(fen:string):Chess{
 const board=new Chess(fen);const fields=fen.trim().split(/\s+/);
 if(fields.length!==6)throw new Error('A complete six-field FEN is required.');
 const pieces=board.board().flat().filter(p=>p!==null);
 for(const color of ['w','b'] as const){if(pieces.filter(p=>p.color===color).length>16||pieces.filter(p=>p.color===color&&p.type==='p').length>8)throw new Error('Invalid position: too many pieces or pawns.');}
 const white=pieces.find(p=>p.type==='k'&&p.color==='w')!,black=pieces.find(p=>p.type==='k'&&p.color==='b')!;
 if(Math.abs(white.square.charCodeAt(0)-black.square.charCodeAt(0))<=1&&Math.abs(Number(white.square[1])-Number(black.square[1]))<=1)throw new Error('Invalid position: kings cannot be adjacent.');
 const other=board.turn()==='w'?'b':'w';const oppositeKing=other==='w'?white:black;
 if(board.isAttacked(oppositeKing.square,board.turn()))throw new Error('Invalid position: the side that just moved left its king in check.');
 const castling:Record<string,[Square,Square,'w'|'b']>={K:['e1','h1','w'],Q:['e1','a1','w'],k:['e8','h8','b'],q:['e8','a8','b']};
 for(const right of fields[2]){if(right==='-')continue;const [king,rook,color]=castling[right]||[];if(!king||board.get(king)?.type!=='k'||board.get(king)?.color!==color||board.get(rook)?.type!=='r'||board.get(rook)?.color!==color)throw new Error('Castling rights do not match the king and rook positions.');}
 if(fields[3]!=='-'){const ep=fields[3];const expected=board.turn()==='w'?'6':'3';const pawnSquare=(ep[0]+(board.turn()==='w'?'5':'4')) as Square;if(ep[1]!==expected||board.get(ep as Square)||board.get(pawnSquare)?.type!=='p'||board.get(pawnSquare)?.color!==other)throw new Error('En passant square does not match the previous pawn move.');}
 return board;
}
export function explanation(board:Chess,uci:string):string{
 const copy=new Chess(board.fen());const move=copy.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});
 if(copy.isCheckmate())return 'This move delivers checkmate.';
 if(move.promotion)return `This move promotes the pawn to a ${{q:'queen',r:'rook',n:'knight',b:'bishop'}[move.promotion as 'q']}.`;
 if(move.flags.includes('k')||move.flags.includes('q'))return 'This move castles, moving the king and activating the rook.';
 if(copy.isCheck())return 'This move gives check, so the opponent must answer the threat to their king.';
 if(move.captured)return `This move captures a ${{p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'}[move.captured]}. Study the continuation for the reply.`;
 if(['n','b'].includes(move.piece)&&['1','8'].includes(move.from[1]))return 'This move develops a minor piece from the back rank.';
 if(move.piece==='p'&&['d4','e4','d5','e5'].includes(move.to))return 'This move places a pawn in the center.';
 return `Stockfish recommends ${move.san} at this depth. Study the principal variation to understand the continuation.`;
}
export function parseCandidate(line:string,fen:string):Candidate|null{
 if(!line.startsWith('info ')||!line.includes(' pv ')||line.includes('bound'))return null;
 const tokens=line.split(/\s+/),value=(name:string)=>tokens[tokens.indexOf(name)+1];
 const depth=Number(value('depth')),scoreIndex=tokens.indexOf('score');
 if(!scoreIndex||scoreIndex<0||!Number.isFinite(depth))return null;
 const pv=tokens.slice(tokens.indexOf('pv')+1),board=strictBoard(fen),first=pv[0];
 if(!first||!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(first))return null;
 const sanPv:string[]=[];const piece=board.get(first.slice(0,2) as Square)?.type;if(!piece)return null;
 for(const uci of pv.slice(0,12)){try{sanPv.push(board.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]}).san);}catch{return null;}}
 const score=Number(tokens[scoreIndex+2])*(fen.split(' ')[1]==='w'?1:-1);if(!Number.isFinite(score))return null;
 return {uci:first,san:sanPv[0],from:first.slice(0,2),to:first.slice(2,4),piece,cp:tokens[scoreIndex+1]==='cp'?score:null,mate:tokens[scoreIndex+1]==='mate'?score:null,pv:sanPv,depth,explanation:explanation(strictBoard(fen),first)};
}
export async function analyzeLocal(fen:string,mode:string):Promise<Analysis>{
 const board=strictBoard(fen);cancelEngine();
 const requestedGeneration=generation;
 if(board.isGameOver())return {fen,candidates:[],terminal:board.isCheckmate()?'Checkmate':board.isStalemate()?'Stalemate':'Draw',engine:'Local chess rules'};
 const response=await fetch('/engine/manifest.json');if(!response.ok)throw new Error('Bundled engine missing. Run npm run setup:engine.');
 const manifest=await response.json();
 if(requestedGeneration!==generation)throw new Error('Analysis cancelled.');
 return new Promise((resolve,reject)=>{
  const worker=new Worker(`/engine/${manifest.file}`),candidates=new Map<number,Candidate>();let searching=false;
  const finish=(error?:Error)=>{worker.terminate();clearTimeout(timer);if(active?.worker===worker)active=null;if(error)reject(error);else{const moves=[...candidates.entries()].sort((a,b)=>a[0]-b[0]).map(([,c])=>c);if(!moves.length)reject(new Error('Stockfish returned no legal candidate.'));else resolve({fen,candidates:moves.slice(0,3),engine:manifest.name});}};
  const timer=setTimeout(()=>finish(new Error('Stockfish timed out. Try Fast mode.')),45000);active={worker,reject,timer};
  worker.onerror=()=>finish(new Error('Stockfish WASM could not load. Run npm run setup:engine and reload.'));
  worker.onmessage=(event:MessageEvent)=>{for(const line of String(event.data).split('\n')){
   if(line==='uciok'){worker.postMessage('setoption name Hash value 32');worker.postMessage('setoption name MultiPV value 3');worker.postMessage('isready');}
   else if(line==='readyok'&&!searching){searching=true;worker.postMessage(`position fen ${fen}`);worker.postMessage(`go movetime ${{Fast:500,Balanced:2000,Deep:10000}[mode]||2000}`);}
   else if(line.startsWith('info ')){const c=parseCandidate(line,fen);if(c){const match=line.match(/multipv (\d+)/);candidates.set(match?Number(match[1]):1,c);}}
   else if(line.startsWith('bestmove '))finish();
  }};
  worker.postMessage('uci');
 });
}
