'use client';

import {useEffect,useRef,useState} from 'react';
import {Icon} from '@/components/icons';
import {expand,square,squareIndex} from '@/lib/position';
import {analyzeLocal,cancelEngine,strictBoard} from '@/lib/engine';
import {requestCapture,stopCapture} from '@/lib/capture';
import {canSuggest,FULL_REGION,recognizeFrame,stableRead,trackArrangement,type Player,type Region} from '@/lib/live-position';
import type {Analysis} from '@/lib/types';

export default function Home(){
 const [player,setPlayer]=useState<Player|null>(null);
 const [sharing,setSharing]=useState(false),[tracking,setTracking]=useState(false);
 const [status,setStatus]=useState('Share your board to get started.');
 const [error,setError]=useState(''),[source,setSource]=useState('');
 const [position,setPosition]=useState<string|null>(null),[analysis,setAnalysis]=useState<Analysis|null>(null);
 const [needsConfirmation,setNeedsConfirmation]=useState(false),[confirmTurn,setConfirmTurn]=useState<Player>('w');
 const [castling,setCastling]=useState<string[]>([]),[enPassant,setEnPassant]=useState('-');
 const [region,setRegion]=useState<Region>(FULL_REGION),[dragging,setDragging]=useState(false);
 const video=useRef<HTMLVideoElement>(null),stream=useRef<MediaStream|null>(null);
 const scanRef=useRef<(manual?:boolean)=>Promise<void>>(async()=>{});
 const controls=useRef<{player:Player|null;region:Region}>({player:null,region:FULL_REGION});
 const session=useRef({epoch:0,version:0,busy:false,fen:null as string|null,confirmed:false,read:{placement:'',count:0},tracking:false,accepted:'',resuggest:false});
 const drag=useRef<{x:number;y:number}|null>(null);

 useEffect(()=>()=>{session.current.epoch++;stopCapture(stream.current);cancelEngine();},[]);
 useEffect(()=>{let disposed=false;fetch('/recognition/manifest.json',{cache:'no-store'}).then(response=>{if(!response.ok&&!disposed)setError('Recognition is not installed yet. Run npm run setup:recognition in the project terminal, then click Recognize board.');}).catch(()=>{if(!disposed)setError('Recognition is not installed yet. Run npm run setup:recognition in the project terminal, then click Recognize board.');});return()=>{disposed=true;};},[]);
 useEffect(()=>{if(!tracking||!sharing)return;const timer=setInterval(()=>{void scanRef.current();},1200);return()=>clearInterval(timer);},[tracking,sharing]);

 function clearRecommendation(){session.current.version++;cancelEngine();setAnalysis(null);}
 function choosePlayer(value:Player){
  if(controls.current.player===value)return;
  controls.current.player=value;setPlayer(value);clearRecommendation();
  const live=session.current;live.epoch++;live.busy=false;live.read={placement:'',count:0};live.accepted='';live.confirmed=false;live.fen=null;
  setPosition(null);setNeedsConfirmation(false);
  setStatus(live.tracking?'Color changed. Reading your board again…':'Show your pieces at the bottom, then click Recognize board.');
 }
 async function suggest(fen:string){
  clearRecommendation();
  setError('');
  const live=session.current;
  live.resuggest=false;
  const rules=strictBoard(fen);
  if(rules.isGameOver()){const terminal=rules.isCheckmate()?'Checkmate':rules.isStalemate()?'Stalemate':'Draw';setAnalysis({fen,candidates:[],terminal,engine:'Local chess rules'});setStatus(terminal);return;}
  if(!canSuggest(fen,controls.current.player,live.confirmed)){setStatus('Board synced. Waiting for your opponent to move.');return;}
  const version=live.version,epoch=live.epoch;
  setStatus('Board synced. Finding your next move…');
  try{
   const result=await analyzeLocal(fen,'Balanced');
   if(version!==session.current.version||epoch!==session.current.epoch||fen!==session.current.fen)return;
   setError('');setAnalysis(result);setStatus(result.terminal||'Your move is highlighted. Watching for board changes.');
  }catch(e){if(version===session.current.version)setError((e as Error).message);}
 }
 function stop(){
  const state=session.current;state.epoch++;state.tracking=false;state.busy=false;
  stopCapture(stream.current);stream.current=null;clearRecommendation();setSharing(false);setTracking(false);
  setNeedsConfirmation(false);setStatus('Sharing stopped. The last recognized board stays here.');
 }
 async function share(){
  setError('');
  let selected:MediaStream|null=null;
  try{
   const media=await requestCapture(navigator.mediaDevices);
   selected=media;
   stop();const state=session.current;state.fen=null;state.confirmed=false;state.accepted='';state.read={placement:'',count:0};
   stream.current=media;
   if(video.current){video.current.srcObject=media;await video.current.play();}
   media.getVideoTracks()[0].onended=()=>{if(stream.current===media)stop();};
   controls.current.region=FULL_REGION;setRegion(FULL_REGION);setPosition(null);setNeedsConfirmation(false);
   setSource(media.getVideoTracks()[0].label||'Selected window');setSharing(true);
   setStatus('Screen connected. Choose your color, then click Recognize board.');
  }catch(e){if(selected)stop();setError(`Screen sharing could not start: ${(e as Error).message}. Open this localhost page directly in Chrome or Edge if the embedded preview blocks permission.`);}
 }
 async function capture():Promise<Blob>{
  const v=video.current;if(!v?.videoWidth)throw new Error('Your screen preview is not ready yet.');
  const r=controls.current.region;
  const x=v.videoWidth*r.x/100,y=v.videoHeight*r.y/100,w=v.videoWidth*r.w/100,h=v.videoHeight*r.h/100;
  const scale=Math.min(1,1600/Math.max(w,h)),canvas=document.createElement('canvas');
  canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
  canvas.getContext('2d')!.drawImage(v,x,y,w,h,0,0,canvas.width,canvas.height);
  return await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Could not read the shared screen.')),'image/png'));
 }
 async function scan(manual=false){
  const live=session.current;
  if(live.busy||!stream.current)return;
  if(!controls.current.player){setError('First choose whether you are playing White or Black.');return;}
  if(!manual&&!live.tracking)return;
  live.busy=true;const epoch=live.epoch;
  try{
   const result=await recognizeFrame(await capture(),controls.current.player!);
   if(epoch!==session.current.epoch)return;
   live.read=stableRead(live.read,result.placement);
   if(result.placement!==live.accepted){live.resuggest=true;clearRecommendation();}
   if(live.read.count<2){setStatus('Board found. Waiting for a stable frame…');return;}
   if(result.placement===live.accepted){if((manual||live.resuggest)&&live.confirmed&&live.fen)void suggest(live.fen);return;}
   setError('');
   const tracked=live.fen&&live.confirmed?trackArrangement(live.fen,result.placement):null;
   live.accepted=result.placement;
   if(tracked){
    live.fen=tracked;setPosition(tracked);setNeedsConfirmation(false);void suggest(tracked);
   }else{
    live.fen=`${result.placement} ${controls.current.player} - - 0 1`;
    live.confirmed=false;setPosition(live.fen);setConfirmTurn(controls.current.player!);
    setCastling([]);setEnPassant('-');setNeedsConfirmation(true);
    setStatus('Board mapped. Confirm whose turn it is once to start move suggestions.');
   }
  }catch(e){
   if(epoch!==session.current.epoch)return;
   live.read={placement:'',count:0};live.resuggest=true;clearRecommendation();setError((e as Error).message);setStatus('No reliable current position. Suggestions paused.');
   if((e as Error).message.includes('not installed')){live.tracking=false;setTracking(false);}
  }finally{if(epoch===session.current.epoch)live.busy=false;}
 }
 useEffect(()=>{scanRef.current=scan;});
 function recognize(){
  if(!player){setError('Are you playing White or Black? Choose your color above.');return;}
  if(!sharing){setError('Share the window containing your board first.');return;}
  setError('');session.current.tracking=true;setTracking(true);setStatus('Recognizing your current board…');void scan(true);
 }
 function confirmPosition(){
  const live=session.current;if(!live.fen)return;
  if(!stream.current||live.read.placement!==live.accepted||live.read.count<2){setError('The board is changing. Wait for two stable reads before confirming.');return;}
  const fen=`${live.fen.split(' ')[0]} ${confirmTurn} ${'KQkq'.split('').filter(c=>castling.includes(c)).join('')||'-'} ${enPassant.trim()||'-'} 0 1`;
  try{strictBoard(fen);live.fen=fen;live.confirmed=true;setPosition(fen);setNeedsConfirmation(false);setError('');void suggest(fen);}
  catch(e){setError((e as Error).message);}
 }
 function crop(e:React.PointerEvent<HTMLDivElement>,end=false){
  if(!sharing)return;const bounds=e.currentTarget.getBoundingClientRect();
  const p={x:Math.max(0,Math.min(100,(e.clientX-bounds.left)/bounds.width*100)),y:Math.max(0,Math.min(100,(e.clientY-bounds.top)/bounds.height*100))};
  if(!end){drag.current=p;setDragging(true);e.currentTarget.setPointerCapture(e.pointerId);return;}
  setDragging(false);if(!drag.current)return;const start=drag.current;drag.current=null;
  const w=Math.abs(p.x-start.x),h=Math.abs(p.y-start.y);if(w<5||h<5)return;
  const next={x:Math.min(p.x,start.x),y:Math.min(p.y,start.y),w,h};
  controls.current.region=next;setRegion(next);session.current.epoch++;session.current.busy=false;session.current.read={placement:'',count:0};session.current.accepted='';session.current.confirmed=false;session.current.fen=null;setPosition(null);setNeedsConfirmation(false);clearRecommendation();
  setStatus('Board region updated. Click Recognize board.');session.current.tracking=false;setTracking(false);
 }
 function resetCrop(){controls.current.region=FULL_REGION;setRegion(FULL_REGION);session.current.epoch++;session.current.busy=false;session.current.read={placement:'',count:0};session.current.accepted='';session.current.confirmed=false;session.current.fen=null;session.current.tracking=false;setPosition(null);setNeedsConfirmation(false);setTracking(false);clearRecommendation();setStatus('Searching the whole shared window. Click Recognize board.');}

 const cells=position?expand(position):Array<string>(64).fill(''),flipped=player==='b';
 const best=analysis?.fen===position?analysis.candidates[0]:undefined;
 const point=(value:string)=>{const n=squareIndex(value),i=flipped?63-n:n;return{x:i%8*100+50,y:Math.floor(i/8)*100+50};};
 const from=best?point(best.from):null,to=best?point(best.to):null;
 return <div className="mirror-app">
  <header className="mirror-header"><div className="mirror-brand"><Icon name="scan" size={25}/><span>Chess<span>Vision</span></span></div><span className="mirror-private"><span className="green-dot"/> Screen → board → your next move</span></header>
  <main className="mirror-main">
   <div className="mirror-intro"><div><p className="eyebrow">ONE BOARD. ONE CLEAR NEXT MOVE.</p><h1>Your board, live.</h1><p>Share your screen. We map the position and highlight your next move.</p></div><fieldset className="player-choice"><legend>My pieces (shown at the bottom)</legend><button onClick={()=>choosePlayer('w')} aria-pressed={player==='w'} className={player==='w'?'selected':''}><span className="side-piece white-side">♟</span>White</button><button onClick={()=>choosePlayer('b')} aria-pressed={player==='b'} className={player==='b'?'selected':''}><span className="side-piece black-side">♟</span>Black</button></fieldset></div>
   <div className="mirror-controls"><button className="button primary" onClick={share}><Icon name="screen" size={17}/>{sharing?'Change screen':'Share screen'}</button><button className="button recognize-primary" onClick={recognize} disabled={!sharing}><Icon name="scan" size={17}/>{tracking?'Recognize again':'Recognize board'}</button>{sharing&&<button className="mirror-stop" onClick={stop}><Icon name="stop" size={15}/>Stop sharing</button>}<span className="mirror-live"><i className={sharing?'green-dot':'subtle-dot'}/>{sharing?tracking?'LIVE · Mapping your board':'Screen connected':'Not sharing'}</span></div>
   {error&&<div className="mirror-error" role="alert"><Icon name="info" size={19}/><div><strong>{error.includes('not installed')?'Recognition needs one local download':error.includes('color')?'Choose your color':'Couldn’t read this frame'}</strong><p>{error}</p>{error.includes('not installed')&&<code>npm run setup:recognition</code>}</div><button className="icon-button" aria-label="Dismiss error" onClick={()=>setError('')}><Icon name="close" size={16}/></button></div>}
   <div className="mirror-grid">
    <section className="mirror-panel"><div className="mirror-panel-heading"><h2><span className="panel-number">01</span>Your shared screen</h2><span>{sharing?'LIVE PREVIEW':'WAITING FOR SCREEN'}</span></div>
     <div className={`mirror-source ${sharing?'has-stream':''} ${dragging?'is-dragging':''}`} onPointerDown={e=>crop(e)} onPointerUp={e=>crop(e,true)}>
      <video ref={video} muted playsInline className={sharing?'':'hidden'}/>
      {!sharing&&<div className="mirror-empty"><Icon name="screen" size={42}/><h3>Start with your screen</h3><p>Choose the window showing your chessboard.<br/>Capture starts only after you give permission.</p><button className="button primary" onClick={share}><Icon name="screen" size={16}/>Share screen</button></div>}
      {sharing&&(region.w!==100||region.h!==100)&&<div className="mirror-crop" style={{left:`${region.x}%`,top:`${region.y}%`,width:`${region.w}%`,height:`${region.h}%`}}/>}
     </div>
     <div className="mirror-source-footer"><span>{sharing?source:'Your screen is not being captured.'}</span>{sharing&&<button onClick={resetCrop}>Reset crop</button>}</div>
     {sharing&&<p className="mirror-hint">If detection needs help, drag around just the board in this preview.</p>}
    </section>
    <section className="mirror-panel"><div className="mirror-panel-heading"><h2><span className="panel-number">02</span>ChessVision board</h2><span>{position?sharing?'READ FROM YOUR SCREEN':'LAST CAPTURE':'NO POSITION READ YET'}</span></div>
     <div className="mirror-board-wrap"><div className="chessboard mirror-board">{Array.from({length:64},(_,d)=>{const i=flipped?63-d:d,p=cells[i],sq=square(i);return <div key={i} className={`square ${(Math.floor(d/8)+d%8)%2?'dark-square':'light-square'} ${best&&(best.from===sq||best.to===sq)?'highlight':''}`} aria-label={`${sq} ${p||'empty'}`}>{p&&<img className="mapped-piece" src={`/pieces/cburnett/${p===p.toUpperCase()?'w':'b'}${p.toUpperCase()}.svg`} alt="" draggable={false}/>}{d%8===0&&<span className="rank-label">{sq[1]}</span>}{d>=56&&<span className="file-label">{sq[0]}</span>}</div>;})}{from&&to&&<svg className="move-arrow" viewBox="0 0 800 800"><defs><marker id="best-move-arrow" markerWidth="3" markerHeight="3" refX="2.2" refY="1.5" orient="auto"><path d="M0 0L3 1.5L0 3Z" fill="#c8f09a"/></marker></defs><line x1={from.x} y1={from.y} x2={to.x-(to.x-from.x)*.12} y2={to.y-(to.y-from.y)*.12} stroke="#c8f09a" strokeWidth="22" opacity=".92" markerEnd="url(#best-move-arrow)"/></svg>}</div>{!position&&<div className="mirror-board-placeholder"><Icon name="scan" size={28}/><strong>Your position will appear here</strong><span>No example pieces. Only what we recognize.</span></div>}</div>
     <div className="mirror-recommendation"><span className="recommendation-icon"><Icon name="arrow" size={23}/></span><div><span className="eyebrow">{best?'YOUR NEXT MOVE':'WATCHING YOUR BOARD'}</span><strong>{best?<>{best.san}<small>{best.from} → {best.to}</small></>:analysis?.terminal||'Waiting for your position'}</strong>{best&&<p>{best.explanation}</p>}</div></div>
    </section>
   </div>
   {needsConfirmation&&position&&<section className="mirror-confirm"><div><strong>Your current position is mapped.</strong><p>A screenshot cannot show whose turn it is or special-move rights. Confirm once; legal move tracking keeps them updated.</p></div><div className="confirm-turn"><span>Whose turn now?</span><button className={confirmTurn===player?'selected':''} onClick={()=>setConfirmTurn(player!)}>My turn</button><button className={confirmTurn!==player?'selected':''} onClick={()=>setConfirmTurn(player==='w'?'b':'w')}>Opponent’s turn</button></div><details><summary>Special moves: {castling.length?castling.join(''):'no castling'} · en passant {enPassant||'-'} — confirm or change</summary><div className="mirror-special"><label>Castling still available</label><div>{[['K','White king side'],['Q','White queen side'],['k','Black king side'],['q','Black queen side']].map(([right,label])=><label key={right}><input type="checkbox" checked={castling.includes(right)} onChange={e=>setCastling(v=>e.target.checked?[...v,right]:v.filter(r=>r!==right))}/>{label}</label>)}</div><label>En passant target (or -)<input value={enPassant} onChange={e=>setEnPassant(e.target.value)} maxLength={2}/></label></div></details><button className="button primary" onClick={confirmPosition}>Confirm & continue<Icon name="arrow" size={15}/></button></section>}
   <div className="mirror-status" role="status"><i className={tracking?'green-dot':'subtle-dot'}/><span>{status}</span><span className="mirror-local">All processing stays on this device.</span></div>
  </main>
 </div>;
}
