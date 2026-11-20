import {expand,placement} from './position';
import type {Recognition} from './types';
export type Tile={pixels:number[];mask:number[];coverage:number};
export type Templates={samples:{piece:string;tile:Tile}[]};
export function tileFeature(rgba:ArrayLike<number>,size=32):Tile{
 const corner:number[][]=[[],[],[]];
 for(let y=2;y<6;y++)for(const x of [2,3,4,5,size-6,size-5,size-4,size-3])for(let c=0;c<3;c++)corner[c].push(rgba[(y*size+x)*4+c]);
 const bg=corner.map(v=>v.sort((a,b)=>a-b)[Math.floor(v.length/2)]);
 const pixels:number[]=[],mask:number[]=[];
 for(let y=2;y<size-2;y++)for(let x=2;x<size-2;x++){
  const i=(y*size+x)*4,delta=Math.max(...bg.map((b,c)=>Math.abs(rgba[i+c]-b)));
  const m=delta>28?1:0;mask.push(m);
  pixels.push(m?rgba[i]/255:0,m?rgba[i+1]/255:0,m?rgba[i+2]/255:0);
 }
 return {pixels,mask,coverage:mask.reduce((a,b)=>a+b,0)/mask.length};
}
export function trainTemplates(tiles:Tile[],fen:string):Templates{
 const pieces=expand(fen);if(tiles.length!==64||pieces.length!==64)throw new Error('Calibration needs exactly 64 squares.');
 const samples=tiles.map((tile,i)=>({piece:pieces[i],tile}));
 for(const p of 'PNBRQKpnbrqk')if(!samples.some(s=>s.piece===p))throw new Error('Learning needs an example of every white and black piece. Use the starting position.');
 if(samples.filter(s=>!s.piece).some(s=>s.tile.coverage>.12))throw new Error('The empty squares do not match a starting board. Tighten the crop and check the screenshot.');
 if(samples.filter(s=>s.piece).some(s=>s.tile.coverage<.035))throw new Error('Some expected pieces are missing. Show the complete starting position and crop only the 8×8 board.');
 return {samples};
}
export function classifyTiles(tiles:Tile[],templates:Templates,black=false):Recognition{
 const pieces:string[]=[],confidences:number[]=[];
 for(const tile of tiles){
  if(tile.coverage<.025){pieces.push('');confidences.push(.96);continue;}
  const scores=new Map<string,number>();
  for(const sample of templates.samples){if(!sample.piece)continue;let shape=0,color=0,union=0;
   for(let i=0;i<tile.mask.length;i++){shape+=Math.abs(tile.mask[i]-sample.tile.mask[i]);if(tile.mask[i]&&sample.tile.mask[i]){union++;for(let c=0;c<3;c++)color+=Math.abs(tile.pixels[i*3+c]-sample.tile.pixels[i*3+c]);}}
   const distance=shape/tile.mask.length*.7+(union?color/(union*3):1)*.3;
   scores.set(sample.piece,Math.min(scores.get(sample.piece)??Infinity,distance));
  }
  const ranked=[...scores].sort((a,b)=>a[1]-b[1]);const [label,error]=ranked[0],margin=ranked[1][1]-error;
  pieces.push(label);confidences.push(Math.max(0,Math.min(.99,1-error*2.5,margin<.012?.65:.90+margin)));
 }
 if(black){pieces.reverse();confidences.reverse();}
 return {placement:placement(pieces),confidence:Math.min(...confidences),confidences,region:[],method:'Locally learned theme templates',warnings:confidences.some(c=>c<.9)?['Review uncertain pieces before analysis. Template scores are not measured accuracy.']:[]};
}
export async function imageTiles(image:string,region:{x:number;y:number;w:number;h:number}):Promise<Tile[]>{
 const img=new Image();img.src=image;await img.decode();
 const x=img.width*region.x/100,y=img.height*region.y/100,w=img.width*region.w/100,h=img.height*region.h/100;
 if(Math.min(w,h)<80||Math.abs(w/h-1)>.08)throw new Error('Select just the square 8×8 board in the screen preview first.');
 const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const ctx=canvas.getContext('2d',{willReadFrequently:true})!;
 ctx.drawImage(img,x,y,w,h,0,0,256,256);
 return Array.from({length:64},(_,i)=>tileFeature(ctx.getImageData(i%8*32,Math.floor(i/8)*32,32,32).data));
}
