export type Candidate={uci:string;san:string;from:string;to:string;piece:string;cp:number|null;mate:number|null;pv:string[];depth:number;explanation:string};
export type Analysis={fen:string;candidates:Candidate[];terminal?:string;engine:string};
export type Health={python:boolean;engine:boolean;model:boolean;engine_path?:string;message?:string};
export type Recognition={placement:string;confidence:number;confidences:number[];region:number[];method:string;warnings:string[]};
declare global {interface Window {chessvision?:{request:(method:string,params:Record<string,unknown>)=>Promise<unknown>}}}
export async function service<T>(method:string,params:Record<string,unknown>={}):Promise<T>{
 if(window.chessvision) return await window.chessvision.request(method,params) as T;
 const response=await fetch('/api/service',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({method,params})});
 const data=await response.json(); if(!response.ok||data.error)throw new Error(data.error||'Local service unavailable'); return data.result as T;
}
