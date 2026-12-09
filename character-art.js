/* Fixed, local, optional artwork. Never replaces usable fallback until a valid image loads. */
(()=>{
 "use strict";
 const IDS=["jugyo","seito","gakkyu","ningen","team","anzen"];
 const ROOT="./assets/characters/";
 const app=document.getElementById("app");
 if(!app)return;
 const allowed=new Set(),loaded=new Set();
 let enabled=false;
 function enhance(){
  if(!enabled)return;
  for(const node of app.querySelectorAll("[data-character-art]")){
   const key=node.dataset.characterArt;
   if(!allowed.has(key)||node.querySelector(".character-portrait"))continue;
   const img=document.createElement("img");img.className="character-portrait";img.alt="";img.decoding="async";img.setAttribute("aria-hidden","true");
   img.addEventListener("load",()=>{if(img.naturalWidth>0&&img.naturalHeight>0){loaded.add(key);node.classList.add("has-character-art");}},{once:true});
   img.addEventListener("error",()=>{node.classList.remove("has-character-art");img.remove();node.dataset.artFailed="true";},{once:true});
   if(node.dataset.artFailed==="true")continue;
   node.append(img);img.src=ROOT+key+".webp";
   if(img.complete&&img.naturalWidth>0)node.classList.add("has-character-art");
  }
 }
 new MutationObserver(records=>{
  if(records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&(!n.classList||!n.classList.contains("character-portrait")))))enhance();
 }).observe(app,{childList:true,subtree:true});
 fetch(ROOT+"manifest.json").then(r=>r.ok?r.json():null).then(m=>{
  if(!m||m.enabled!==true||m.version!==1||!Array.isArray(m.forms))return;
  for(const f of m.forms)if(IDS.includes(f.id)&&f.file===f.id+".webp"&&f.width===384&&f.height===384)allowed.add(f.id);
  enabled=allowed.size>0;enhance();
 }).catch(()=>{});
})();
