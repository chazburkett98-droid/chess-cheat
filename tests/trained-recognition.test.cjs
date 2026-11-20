const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const {pathToFileURL}=require('node:url');
const assetsReady=fs.existsSync('public/recognition/fenshot/index.js')&&fs.existsSync('public/recognition/chess-tiles-v2.onnx');
test('real trained ONNX model reads known boards and live moves, and refuses unsafe font reads',{skip:!assetsReady?'Run npm run setup:recognition':false,timeout:60000},async()=>{
 const sdk=await import(pathToFileURL(path.resolve('public/recognition/fenshot/index.js')).href);
 const ort=await import('onnxruntime-web/wasm');ort.env.wasm.numThreads=1;
 const session=await ort.InferenceSession.create(new Uint8Array(fs.readFileSync('public/recognition/chess-tiles-v2.onnx')),{executionProviders:['wasm']});
 const sharp=require('sharp');
 try{
  const fixtures=JSON.parse(fs.readFileSync('public/samples/recognition-manifest.json'));
  for(const fixture of fixtures){
   const {data,info}=await sharp(`public/samples/${fixture.file}`).ensureAlpha().raw().toBuffer({resolveWithObject:true});
   const gray=sdk.rgbaToGray(new Uint8ClampedArray(data),info.width,info.height);
   const result=await sdk.recognizeGray(gray,async corners=>{const tensor=new ort.Tensor('float32',sdk.extractTiles(gray,corners),[64,1024]);try{const output=await session.run({tiles:tensor});try{return sdk.probsToPlacement(output.probs.data);}finally{output.probs.dispose();}}finally{tensor.dispose();}});
   if(fixture.expect==='reject'){assert.ok(!result||!result.reliable||!result.plausible,`${fixture.name} must be rejected`);continue;}
   assert.ok(result?.reliable&&result.plausible,`${fixture.name}: reliable legal read required`);
   const actual=fixture.orientation==='black'?sdk.flipPlacement(result.placement):result.placement;
   assert.equal(actual,fixture.fen.split(' ')[0],fixture.name);
  }
 }finally{await session.release();}
});
