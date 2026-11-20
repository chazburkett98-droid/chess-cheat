'use client';
import {useState} from 'react';
import {recognizeFrame,trackArrangement,canSuggest} from '@/lib/live-position';
import {strictBoard,analyzeLocal} from '@/lib/engine';
type Result={name:string;status:string;details:string};
export function RecognitionCheck(){
 const [results,setResults]=useState<Result[]>([]),[running,setRunning]=useState(false);
 async function run(){setRunning(true);setResults([]);
  const fixtures=await (await fetch('/samples/recognition-manifest.json')).json() as {name:string;fen:string;file:string;orientation:string;expect:string;previousFen?:string;player?:'w'|'b'}[];
  for(const fixture of fixtures){
   try{const image=await (await fetch(`/samples/${fixture.file}`)).blob();let read;
    try{read=await recognizeFrame(image,fixture.orientation==='black'?'b':'w');}catch(error){if(fixture.expect==='reject'&&!/installed|fetch|import|wasm|backend|module/i.test((error as Error).message)){setResults(v=>[...v,{name:fixture.name,status:'PASS',details:`Unsafe read rejected: ${(error as Error).message}`}]);continue;}throw error;}
    if(fixture.expect==='reject')throw new Error('Unsupported font was accepted instead of rejected.');
    const expected=fixture.fen.split(' ')[0];if(read.placement!==expected)throw new Error(`Expected ${expected}; read ${read.placement}; confidence ${read.confidence}`);
    if(fixture.previousFen){const tracked=trackArrangement(fixture.previousFen,read.placement);if(tracked!==fixture.fen)throw new Error('Recognized live move did not preserve exact legal game state.');if(!canSuggest(tracked,fixture.player!,true)){setResults(v=>[...v,{name:fixture.name,status:'PASS',details:'Real ONNX → legal move tracked → opponent turn; recommendation suppressed.'}]);continue;}}
    const board=strictBoard(fixture.fen);const engine=await analyzeLocal(fixture.fen,'Fast');
    for(const candidate of engine.candidates){board.move(candidate.san);board.undo();}
    setResults(v=>[...v,{name:fixture.name,status:'PASS',details:`Real ONNX read; confidence ${read.confidence.toFixed(3)}; ${engine.terminal||engine.candidates[0]?.san}`}]);
   }catch(e){setResults(v=>[...v,{name:fixture.name,status:'FAIL',details:(e as Error).message}]);}
  }
  setRunning(false);
 }
 return <main style={{padding:30,maxWidth:1000,margin:'auto'}}><h1>Local model → position → Stockfish check</h1><p>Development-only diagnostic using saved image fixtures. This does not capture a screen.</p><button className="button primary" disabled={running} onClick={run}>{running?'Checking…':'Run recognition check'}</button><ol>{results.map(r=><li key={r.name} data-status={r.status} style={{marginTop:20}}><strong>{r.status} · {r.name}</strong><p>{r.details}</p></li>)}</ol><p data-complete={!running&&results.length>0?true:false}>{running?'Running':results.length?`Complete: ${results.filter(r=>r.status==='PASS').length}/${results.length} passed`:'Not run'}</p></main>;
}
