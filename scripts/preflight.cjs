const fs=require('node:fs');
if(!fs.existsSync('public/recognition/manifest.json')){console.error('Trained recognition assets missing. Run npm run setup:recognition with network access before packaging.');process.exit(1);}
if(!fs.existsSync('backend-bin/chessvision-service.exe')){console.error('Windows packaging needs the bundled Python service. Install Python 3.11+, run the README setup, then npm run package:service.');process.exit(1);}
if(!fs.existsSync('public/engine/manifest.json')){console.error('Bundled Stockfish missing. Run npm run setup:engine.');process.exit(1);}
if(!fs.existsSync('node_modules/electron/dist/electron.exe')){console.error('Electron runtime missing. Run npm run setup:desktop to download the Windows runtime.');process.exit(1);}
console.log('Packaging prerequisites present.');
