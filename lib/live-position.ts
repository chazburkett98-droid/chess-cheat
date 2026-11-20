import {Chess} from 'chess.js';
export type Player='w'|'b';
export type LiveScan={placement:string;orientation?:string;confidence:number};
export type Region={x:number;y:number;w:number;h:number};
export const FULL_REGION:Region={x:0,y:0,w:100,h:100};
export function flipArrangement(value:string){const cells=value.split('/').flatMap(r=>[...r].flatMap(c=>/[1-8]/.test(c)?Array(Number(c)).fill(''):c)).reverse();return Array.from({length:8},(_,r)=>{let empty=0,row='';for(const p of cells.slice(r*8,r*8+8)){if(!p)empty++;else{if(empty)row+=empty;row+=p;empty=0;}}return row+(empty||'');}).join('/');}
export function trackArrangement(fen:string,placement:string):string|null{
 const board=new Chess(fen),matches:string[]=[];
 for(const move of board.moves()){const next=new Chess(fen);next.move(move);if(next.fen().split(' ')[0]===placement)matches.push(next.fen({forceEnpassantSquare:true}));}
 return matches.length===1?matches[0]:null;
}
export function stableRead(previous:{placement:string;count:number},placement:string){return {placement,count:placement===previous.placement?previous.count+1:1};}
export function canSuggest(fen:string|null,player:Player|null,confirmed:boolean){return !!fen&&!!player&&confirmed&&fen.split(' ')[1]===player;}
type RecognizerModule={recognizeImage:(image:Blob,bottom?:Player)=>Promise<LiveScan>};
let model:Promise<RecognizerModule>|null=null;
export async function recognizeFrame(image:Blob,bottom?:Player):Promise<LiveScan>{
 if(!model){model=(async()=>{const response=await fetch('/recognition/manifest.json',{cache:'no-store'});if(!response.ok)throw new Error('Recognition is not installed yet. Run npm run setup:recognition in the project terminal, then click Recognize board again.');
 // Loaded from locally prepared assets; no screenshots leave this device.
 const manifest=await response.json();const url=`/recognition/recognizer.js?v=${encodeURIComponent(manifest.build||manifest.version)}`;return await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url) as RecognizerModule;
 })().catch(error=>{model=null;throw error;});}
 return (await model).recognizeImage(image,bottom);
}
