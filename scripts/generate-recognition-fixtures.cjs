const fs=require('node:fs');const sharp=require('sharp');const {Chess}=require('chess.js');
async function main(){
 const samples=JSON.parse(fs.readFileSync('public/samples/manifest.json'));
 const live=new Chess(),before=live.fen({forceEnpassantSquare:true});live.move('e4');const after=live.fen({forceEnpassantSquare:true});
 samples.push({name:'live-e4',fen:after,previousFen:before,orientation:'white',player:'w'});
 live.move('e5');samples.push({name:'live-e4-e5',fen:live.fen({forceEnpassantSquare:true}),previousFen:after,orientation:'white',player:'w'});
 const output=[];
 for(const sample of samples){
  const board=new Chess(sample.fen),flipped=sample.orientation==='black';let svg='<svg xmlns="http://www.w3.org/2000/svg" width="640" height="640">';
  for(let display=0;display<64;display++){
   const index=flipped?63-display:display,row=Math.floor(display/8),col=display%8;
   svg+=`<rect x="${col*80}" y="${row*80}" width="80" height="80" fill="${(row+col)%2?'#b58863':'#f0d9b5'}"/>`;
   const square='abcdefgh'[index%8]+(8-Math.floor(index/8)),piece=board.get(square);
   if(piece){let asset=fs.readFileSync(`public/pieces/cburnett/${piece.color}${piece.type.toUpperCase()}.svg`,'utf8');asset=asset.replace(/\s(?:width|height)="[^"]*"/g,'').replace('<svg ',`<svg x="${col*80}" y="${row*80}" width="80" height="80" `);svg+=asset;}
  }
  svg+='</svg>';const file=`cburnett-${sample.name}.png`;await sharp(Buffer.from(svg)).png().toFile(`public/samples/${file}`);
  output.push({...sample,name:`cburnett-${sample.name}`,file,expect:'position'});
 }
 for(const name of ['starting','checkmate']){const sample=samples.find(s=>s.name===name);output.push({...sample,name:`unsupported-font-${name}`,expect:'reject'});}
 fs.writeFileSync('public/samples/recognition-manifest.json',JSON.stringify(output,null,2));
 fs.copyFileSync('public/engine/COPYING.txt','public/pieces/cburnett/GPL-3.0.txt');
 console.log(`Generated ${output.length} real-model recognition checks.`);
}
main().catch(error=>{console.error(error);process.exit(1);});
