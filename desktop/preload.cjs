const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('chessvision',Object.freeze({request:(method,params)=>ipcRenderer.invoke('service',method,params)}));
