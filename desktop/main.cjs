const {app,BrowserWindow,ipcMain,desktopCapturer,session,dialog}=require('electron');
const {spawn}=require('node:child_process');
const path=require('node:path');
const net=require('node:net');
const fs=require('node:fs');
const {Bridge}=require('./bridge.cjs');
let mainWindow,server,bridge,picker;
let trustedOrigin;
app.setName('ChessVision');
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function selectSource(){
 const sources=await desktopCapturer.getSources({types:['screen','window'],thumbnailSize:{width:320,height:180},fetchWindowIcons:false});
 return new Promise(resolve=>{
  picker=new BrowserWindow({parent:mainWindow,modal:true,width:800,height:580,autoHideMenuBar:true,title:'Choose what to share — ChessVision',backgroundColor:'#181e16',webPreferences:{preload:path.join(__dirname,'picker-preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true}});
  let settled=false;
  const finish=source=>{if(settled)return;settled=true;ipcMain.removeListener('capture-source',choose);resolve(source);if(!picker.isDestroyed())picker.close();picker=null;};
  const choose=(event,id)=>{if(event.sender!==picker?.webContents)return;finish(sources.find(s=>s.id===id)||null);};
  ipcMain.on('capture-source',choose);
  picker.on('closed',()=>{if(!settled){settled=true;ipcMain.removeListener('capture-source',choose);resolve(null);}});
  const html=`<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'"><style>body{background:#181e16;color:#dce5d3;font:14px Arial;padding:22px}h1{font-size:22px}p{color:#91a380;line-height:1.7}.sources{display:grid;grid-template-columns:1fr 1fr;gap:12px}button{background:#293722;color:#dae9cc;border:1px solid #50673b;border-radius:8px;padding:12px;cursor:pointer}button:hover{background:#435937}img{width:100%;height:145px;object-fit:contain}span{display:block;margin-top:8px;word-break:break-word}#cancel{margin:20px 0}</style></head><body><h1>Choose what to share</h1><p>Only the source you select will be captured. Stop sharing at any time.</p><div class="sources">${sources.map(s=>`<button data-source="${escape(s.id)}"><img src="${s.thumbnail.toDataURL()}" alt=""><span>${escape(s.name)}</span></button>`).join('')}</div><button id="cancel">Cancel</button></body></html>`;
  picker.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(html));
 });
}
async function freePort(){return new Promise((resolve,reject)=>{const s=net.createServer();s.on('error',reject);s.listen(0,'127.0.0.1',()=>{const port=s.address().port;s.close(()=>resolve(port));});});}
async function startRenderer(){
 if(!app.isPackaged){const url=process.env.CHESSVISION_DEV_URL||'http://localhost:3000';trustedOrigin=new URL(url).origin;return url;}
 const port=await freePort();const root=path.join(process.resourcesPath,'renderer');
 server=spawn(process.execPath,[path.join(root,'server.js')],{cwd:root,windowsHide:true,env:{...process.env,ELECTRON_RUN_AS_NODE:'1',HOSTNAME:'127.0.0.1',PORT:String(port)},stdio:'pipe'});
 server.stdout.on('data',d=>console.log(d.toString()));server.stderr.on('data',d=>console.error(d.toString()));
 server.on('exit',()=>{if(mainWindow&&!mainWindow.isDestroyed())dialog.showErrorBox('ChessVision renderer stopped','Restart the application.');});
 const url=`http://127.0.0.1:${port}`;trustedOrigin=url;
 for(let attempt=0;attempt<100;attempt++){try{const response=await fetch(url);if(response.ok)return url;}catch{}await new Promise(r=>setTimeout(r,100));}
 throw new Error('Local interface could not start.');
}
app.whenReady().then(async()=>{
 try{
  const logDir=path.join(app.getPath('userData'),'logs');fs.mkdirSync(logDir,{recursive:true});
  const writeLog=level=>{const original=console[level].bind(console);console[level]=(...args)=>{original(...args);try{fs.appendFileSync(path.join(logDir,'app.log'),`${new Date().toISOString()} ${level} ${args.map(String).join(' ')}\n`);}catch{}};};
  writeLog('error');writeLog('log');
  const url=await startRenderer();
  bridge=new Bridge(app.isPackaged?process.resourcesPath:path.resolve(__dirname,'..'));
  mainWindow=new BrowserWindow({width:1510,height:1050,minWidth:900,minHeight:680,title:'ChessVision',backgroundColor:'#111512',autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,'preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true}});
  const trusted=frame=>{try{return frame&&new URL(frame.url).origin===trustedOrigin;}catch{return false;}};
  ipcMain.handle('service',(event,method,params)=>{if(event.sender!==mainWindow.webContents||!trusted(event.senderFrame))throw new Error('Untrusted renderer');return bridge.request(method,params);});
  session.defaultSession.setPermissionRequestHandler((contents,permission,callback,details)=>callback(contents===mainWindow.webContents&&permission==='display-capture'&&trusted(mainWindow.webContents.mainFrame)&&(!details.requestingUrl||new URL(details.requestingUrl).origin===trustedOrigin)));
  session.defaultSession.setDisplayMediaRequestHandler(async(request,callback)=>{
   if(!trusted(request.frame)||!request.userGesture){callback({});return;}
   try{const source=await selectSource();callback(source?{video:source}:{});}catch(error){console.error(error);callback({});}
  });
  mainWindow.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  mainWindow.webContents.on('will-navigate',(event,url)=>{if(new URL(url).origin!==trustedOrigin)event.preventDefault();});
  await mainWindow.loadURL(url);
 }catch(error){dialog.showErrorBox('ChessVision could not start',error.message);app.quit();}
});
app.on('window-all-closed',()=>app.quit());
app.on('before-quit',()=>{bridge?.stop();server?.kill();});
