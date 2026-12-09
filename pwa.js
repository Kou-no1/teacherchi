(() => {
 "use strict";
 const panel=document.getElementById("pwa-panel"),status=document.getElementById("pwa-status"),install=document.getElementById("pwa-install"),update=document.getElementById("pwa-update"),guide=document.getElementById("pwa-guide");
 if(!panel||!status||!install||!update||!guide||!window.isSecureContext||!("serviceWorker" in navigator))return;
 let prompt=null,registration=null,applying=false,failed=false;
 const standalone=()=>window.matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
 function show(){
  panel.hidden=false;install.hidden=standalone();update.hidden=!registration?.waiting;
  status.textContent=failed?"オフライン準備ができませんでした。オンラインでご利用ください。":navigator.serviceWorker.controller?(navigator.onLine?"オフライン利用の準備完了":"オフライン利用中｜この端末に記録"):(navigator.onLine?"オフライン準備中":"通信できません。初回はオンラインで開いてください。");
 }
 window.addEventListener("online",show);window.addEventListener("offline",show);
 window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();prompt=e;show();});
 window.addEventListener("appinstalled",()=>{prompt=null;show();});
 install.addEventListener("click",async()=>{
  if(!prompt){guide.hidden=!guide.hidden;install.setAttribute("aria-expanded",String(!guide.hidden));return;}
  try{await prompt.prompt();await prompt.userChoice;}catch{guide.hidden=false;}finally{prompt=null;show();}
 });
 update.addEventListener("click",()=>{
  if(applying||!registration?.waiting)return;
  if(!confirm("入力中の記録を保存し、新しい版に更新します。他のタブは閉じてから実行してください。"))return;
  // Existing app input handlers save as typed. Explicitly persist again before reloading.
  try{if(typeof persistInputs==="function")persistInputs();if(typeof storageFailed!=="undefined"&&storageFailed){alert("保存できないため更新を中止しました。設定からバックアップしてください。");return;}}catch{alert("保存を確認できないため更新を中止しました。");return;}
  applying=true;update.disabled=true;status.textContent="更新を適用中…";
  registration.waiting.postMessage({type:"TEACHERCHI_APPLY_UPDATE"});
 });
 navigator.serviceWorker.addEventListener("controllerchange",()=>{show();if(applying)location.reload();});
 function track(worker){if(!worker)return;worker.addEventListener("statechange",()=>{if(worker.state==="redundant"&&!navigator.serviceWorker.controller)failed=true;show();});}
 show();
 navigator.serviceWorker.register("./sw.js",{scope:"./",updateViaCache:"none"}).then(reg=>{
  registration=reg;track(reg.installing);reg.addEventListener("updatefound",()=>track(reg.installing));show();
 }).catch(()=>{failed=true;show();});
})();
