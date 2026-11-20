const {ipcRenderer}=require('electron');
window.addEventListener('DOMContentLoaded',()=>{
 document.querySelectorAll('[data-source]').forEach(button=>button.addEventListener('click',()=>ipcRenderer.send('capture-source',button.dataset.source)));
 document.querySelector('#cancel').addEventListener('click',()=>ipcRenderer.send('capture-source',null));
});
