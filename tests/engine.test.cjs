const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {createInterface}=require('node:readline');
const {Chess}=require('chess.js');
const {strictBoard,parseCandidate}=require('../lib/engine.ts');
test('cancelled engine loading cannot start an outdated worker',async()=>{const {analyzeLocal,cancelEngine}=require('../lib/engine.ts');const original=global.fetch;let release;global.fetch=()=>new Promise(resolve=>{release=resolve;});try{const pending=analyzeLocal(new Chess().fen(),'Fast');cancelEngine();release({ok:true,json:async()=>({file:'unused.js',name:'Stockfish'})});await assert.rejects(pending,/cancelled/);}finally{global.fetch=original;}});
test('strict validation rejects adjacent kings and impossible castling',()=>{assert.throws(()=>strictBoard('8/8/8/8/8/8/4k3/4K3 w - - 0 1'),/adjacent/);assert.throws(()=>strictBoard('4k3/8/8/8/8/8/8/4K3 w K - 0 1'),/Castling/);});
test('strict validation rejects previous side leaving its king in check',()=>assert.throws(()=>strictBoard('4k3/8/8/8/8/8/8/K3R3 w - - 0 1'),/king in check/));
test('strict validation accepts valid en passant and rejects impossible metadata',()=>{assert.ok(strictBoard('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2'));assert.throws(()=>strictBoard('4k3/8/8/8/8/8/8/4K3 w - d6 0 2'),/En passant/);});
test('UCI parsing validates the whole continuation and converts Black scores',()=>{const fen=new Chess().fen();assert.equal(parseCandidate('info depth 10 score cp 25 multipv 1 pv e2e4 e7e5',fen).san,'e4');assert.equal(parseCandidate('info depth 10 score cp 25 multipv 1 pv e2e5',fen),null);const b=new Chess();b.move('e4');assert.equal(parseCandidate('info depth 10 score cp 25 multipv 1 pv e7e5',b.fen()).cp,-25);});
test('real bundled Stockfish returns three legal lines via UCI', {timeout:30000},async()=>{
 const fen=new Chess().fen(),file=require('stockfish').findEngine('lite-single');
 const engine=spawn(process.execPath,[file],{stdio:['pipe','pipe','pipe'],windowsHide:true});
 try{await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Real engine test timed out')),25000),lines=new Map();
 engine.on('error',reject);engine.stderr.on('data',()=>{});
 createInterface({input:engine.stdout}).on('line',line=>{if(line==='uciok'){engine.stdin.write('setoption name MultiPV value 3\nisready\n');}else if(line==='readyok'){engine.stdin.write(`position fen ${fen}\ngo movetime 500\n`);}else if(line.startsWith('info ')){const c=parseCandidate(line,fen);if(c){const index=Number(line.match(/multipv (\d+)/)?.[1]||1);lines.set(index,c);}}else if(line.startsWith('bestmove ')){clearTimeout(timer);try{assert.equal(lines.size,3);for(const c of lines.values()){const board=new Chess(fen);assert.ok(c.depth>0);for(const san of c.pv)assert.ok(board.move(san));assert.equal(c.from+c.to+c.uci.slice(4),c.uci);}resolve();}catch(e){reject(e);}}});
 engine.stdin.write('uci\n');
 });}finally{engine.stdin.end('quit\n');engine.kill();}
});
