const fs=require('node:fs');const path=require('node:path');const {spawnSync}=require('node:child_process');
async function main(){
 let installed=false;try{require.resolve('@scoriiu/fenshot/model/chess-tiles-v2.onnx');require.resolve('onnxruntime-web/wasm');installed=true;}catch{}
 if(process.argv.includes('--install')&&!installed){
  const npm=process.platform==='win32'?'npm.cmd':'npm';
  const result=spawnSync(npm,['install','@scoriiu/fenshot@0.1.5','onnxruntime-web@1.26.0'],{stdio:'inherit',shell:process.platform==='win32',windowsHide:true});
  if(result.status!==0)throw new Error('Recognition dependency download failed. Run npm run setup:recognition in a PowerShell terminal with network access.');
 }
 const model=require.resolve('@scoriiu/fenshot/model/chess-tiles-v2.onnx');
 const ortDist=path.dirname(require.resolve('onnxruntime-web'));
 fs.mkdirSync('public/recognition/ort',{recursive:true});
 fs.copyFileSync(model,'public/recognition/chess-tiles-v2.onnx');
 for(const file of ['ort.wasm.bundle.min.mjs','ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm'])fs.copyFileSync(path.join(ortDist,file),path.join('public/recognition/ort',file));
 // Serve browser-native ESM. This avoids platform-specific bundler executables.
 const dist=path.resolve(path.dirname(model),'..','dist');
 const license=path.resolve(dist,'..','LICENSE');if(fs.existsSync(license))fs.copyFileSync(license,'public/recognition/LICENSE-FENSHOT.txt');
 fs.mkdirSync('public/recognition/fenshot',{recursive:true});
 fs.writeFileSync('public/recognition/fenshot/package.json',JSON.stringify({type:'module'}));
 for(const file of fs.readdirSync(dist).filter(name=>name.endsWith('.js'))){
  let source=fs.readFileSync(path.join(dist,file),'utf8');
  source=source.replace(/(from\s*["'])(\.[^"']+)(["'])/g,(_,before,spec,after)=>before+(/\.js$/.test(spec)?spec:spec+'.js')+after)
   .replace(/import\(["']onnxruntime-web\/wasm["']\)/g,'import("../ort/ort.wasm.bundle.min.mjs")');
  fs.writeFileSync(path.join('public/recognition/fenshot',file),source);
 }
 const entry=fs.readFileSync('scripts/recognition-entry.mjs','utf8').replace("'@scoriiu/fenshot'","'./fenshot/index.js'").replace("'onnxruntime-web/wasm'","'./ort/ort.wasm.bundle.min.mjs'");
 fs.writeFileSync('public/recognition/recognizer.js',entry);
 const build=require('node:crypto').createHash('sha256').update(entry).digest('hex').slice(0,12);
 fs.writeFileSync('public/recognition/manifest.json',JSON.stringify({name:'Fenshot CNN',version:'0.1.5',build,model:'chess-tiles-v2.onnx',source:'https://github.com/scoriiu/fenshot',license:'MIT'}));
 fs.writeFileSync('public/recognition/NOTICE.txt','Chess recognition: @scoriiu/fenshot 0.1.5, MIT, Kibitzo / contributors. Source and license: https://github.com/scoriiu/fenshot\nONNX Runtime Web: Microsoft, MIT. https://github.com/microsoft/onnxruntime\nThe model uses its own preprocessing; do not pass it to the legacy backend 64x64 RGB adapter.\n');
 for(const [name,dir]of [['fenshot',path.dirname(dist)],['onnxruntime',path.dirname(ortDist)]])for(const file of ['LICENSE','LICENSE.txt'])if(fs.existsSync(path.join(dir,file))){fs.copyFileSync(path.join(dir,file),`public/recognition/${name}-LICENSE.txt`);break;}
 console.log('Trained recognition model and browser runtime prepared locally.');
}
main().catch(error=>{console.error(error.message);process.exit(1);});
