const {spawn}=require('node:child_process');
const {existsSync}=require('node:fs');
const path=require('node:path');
const {createInterface}=require('node:readline');
class Bridge{
 constructor(root=process.cwd()){this.root=root;this.child=null;this.pending=new Map();this.id=0;}
 start(){
  if(this.child)return;
  const bundled=path.join(this.root,'backend-bin','chessvision-service.exe');
  const venv=path.join(this.root,'.venv',process.platform==='win32'?'Scripts/python.exe':'bin/python');
  const command=existsSync(bundled)?bundled:process.env.CHESSVISION_PYTHON||(existsSync(venv)?venv:process.platform==='win32'?'py':'python3');
  const args=command===bundled?[]:[...(command==='py'?['-3']:[]),'-u',path.join(this.root,'backend','service.py')];
  const child=spawn(command,args,{cwd:this.root,windowsHide:true,stdio:['pipe','pipe','pipe'],env:{...process.env,PYTHONIOENCODING:'utf-8'}});this.child=child;
  let errorOutput='';
  child.stderr.on('data',d=>{errorOutput=(errorOutput+d.toString()).slice(-3000);console.error('[ChessVision]',d.toString().trim());});
  const fail=message=>{if(this.child!==child)return;this.child=null;for(const [,p]of this.pending){clearTimeout(p.timer);p.reject(new Error(message));}this.pending.clear();};
  child.on('error',()=>fail('Python service could not start. Install Python 3.11+, create .venv, and install backend/requirements.txt. See README.'));
  child.on('exit',code=>fail(`Python service exited (${code}). ${errorOutput||'Check Python and backend dependencies; see README.'}`));
  child.stdin.on('error',()=>{});
  createInterface({input:child.stdout}).on('line',line=>{try{const data=JSON.parse(line),p=this.pending.get(data.id);if(!p)return;clearTimeout(p.timer);this.pending.delete(data.id);if(data.error)p.reject(new Error(data.error));else p.resolve(data.result);}catch{console.error('Invalid backend response');}});
 }
 request(method,params={}){
  const allowed=['health','configure','validate','pgn','track','recognize','analyze','cancel'];
  if(!allowed.includes(method))return Promise.reject(new Error('Unsupported method'));
  this.start();const id=++this.id;
  return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{this.pending.delete(id);reject(new Error('Local service timed out. Restart the app and check the engine or model.'));},45000);this.pending.set(id,{resolve,reject,timer});this.child.stdin.write(JSON.stringify({id,method,params})+'\n',error=>{if(error){clearTimeout(timer);this.pending.delete(id);reject(new Error('Local service is unavailable.'));}});});
 }
 stop(){const child=this.child;this.child=null;for(const [,p]of this.pending){clearTimeout(p.timer);p.reject(new Error('Local service stopped.'));}this.pending.clear();child?.stdin.end();if(child){setTimeout(()=>child.kill(),1500).unref();}}
}
module.exports={Bridge};
