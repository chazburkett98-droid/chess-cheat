import {createRecognizer,resolveOrientation,flipPlacement} from './fenshot/index.js';
import {env} from './ort/ort.wasm.bundle.min.mjs';
env.wasm.numThreads=1;
const recognizer=createRecognizer({modelUrl:'/recognition/chess-tiles-v2.onnx',wasmPaths:'/recognition/ort/'});
export async function recognizeImage(blob,bottom){
 // Own the bitmap lifetime: the SDK does not close bitmaps it creates from blobs.
 const image=await createImageBitmap(blob);
 let result;
 try{result=await recognizer.recognize(image);}finally{image.close();}
 if(!result)throw new Error('No chessboard found. Share the board window, or drag around the board in the preview.');
 if(!result.reliable)throw new Error('The pieces are not clear enough to map safely. Wait for animations to finish or share a larger board.');
 if(!result.plausible)throw new Error('No valid chess position found. Both kings must be visible. Crop the actual chessboard and try again.');
 // Pawn-free endgames have no reliable orientation signal in pixels.
 // The UI explicitly states the selected player's pieces are at the bottom.
 const oriented=bottom?{placement:bottom==='b'?flipPlacement(result.placement):result.placement,orientation:bottom==='b'?'black':'white'}:resolveOrientation(result.placement);
 return {placement:oriented.placement,orientation:oriented.orientation,confidence:result.minConfidence};
}
