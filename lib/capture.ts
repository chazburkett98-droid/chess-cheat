export async function requestCapture(devices:Pick<MediaDevices,'getDisplayMedia'>|undefined):Promise<MediaStream>{
 if(!devices?.getDisplayMedia)throw new Error('Screen capture is unavailable in this preview. Launch the Electron app or use Chrome/Edge on localhost.');
 return devices.getDisplayMedia({video:{frameRate:5},audio:false});
}
export function stopCapture(stream:Pick<MediaStream,'getTracks'>|null){stream?.getTracks().forEach(track=>track.stop());}
