const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const Module=require('node:module');const ts=require('typescript');
const filename=path.resolve('lib/template-recognition.ts');const compiled=ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText.replace('require("./position")','require("./position.ts")');
const mod=new Module(filename,module);mod.filename=filename;mod.paths=module.paths;mod._compile(compiled,filename);
const {tileFeature,trainTemplates,classifyTiles}=mod.exports;
const {START}=require('../lib/position.ts');
test('template calibration rejects missing piece classes and wrong empty squares',()=>{const tile=tileFeature(new Uint8ClampedArray(32*32*4).fill(100));assert.throws(()=>trainTemplates(Array(64).fill(tile),'8/8/8/8/8/8/8/8 w - - 0 1'),/every white and black piece/);assert.throws(()=>trainTemplates(Array(64).fill(tile),START),/pieces are missing/);});
test('learned board actually classifies image pixels and tracks a moved pawn',async()=>{
 const sharp=require('sharp');const {data}=await sharp('public/samples/starting.png').resize(256,256).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const tiles=Array.from({length:64},(_,i)=>{const tile=new Uint8ClampedArray(4096);for(let y=0;y<32;y++)for(let x=0;x<32;x++)for(let c=0;c<4;c++)tile[(y*32+x)*4+c]=data[((Math.floor(i/8)*32+y)*256+i%8*32+x)*4+c];return tileFeature(tile);});
 const learned=trainTemplates(tiles,START);const recognized=classifyTiles(tiles,learned);assert.equal(recognized.placement,START.split(' ')[0]);assert.ok(recognized.confidence>=.9,`Calibration confidence ${recognized.confidence} is too low for live tracking`);
 const changed=[...tiles];changed[36]=tiles[52];changed[52]=tiles[32];const result=classifyTiles(changed,learned);assert.equal(result.placement,'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR');
 const reversed=classifyTiles([...tiles].reverse(),learned,true);assert.equal(reversed.placement,START.split(' ')[0]);
});
