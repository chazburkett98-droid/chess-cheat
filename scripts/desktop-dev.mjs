import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
let electronPath;
try{electronPath=require('electron');}catch{console.error('Electron runtime is missing. Run npm run setup:desktop with network access, then retry.');process.exit(1);}
const port=process.env.PORT||'3000';
const url=process.env.CHESSVISION_DEV_URL||`http://localhost:${port}`;
let next;
try{await fetch(url);}catch{next=spawn(process.execPath,['node_modules/next/dist/bin/next','dev','--port',port],{stdio:'inherit',windowsHide:true});}
let ready=false;
for(let i=0;i<180;i++){try{const r=await fetch(url);if(r.ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,500));}
if(!ready){console.error('Development server did not become ready.');next?.kill();process.exit(1);}
const electron=spawn(electronPath,['desktop/main.cjs'],{stdio:'inherit',windowsHide:true,env:{...process.env,CHESSVISION_DEV_URL:url,ELECTRON_RUN_AS_NODE:''}});
electron.on('exit',code=>{next?.kill();process.exit(code||0);});
process.on('SIGINT',()=>{electron.kill();next?.kill();});
