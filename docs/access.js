/* Browser entry gate, matching the thesis site's access pattern.
   This is not server-side authorization; the GitHub repository and static assets remain public. */
'use strict';
(() => {
 const HASH='84d2e0c530955993a7ee70b7557cf7d75dc9b4ba90b3b4b533a8ece2c912861b',KEY='dialyzerlab.personal-access.v1',LIFETIME=8*60*60*1000;
 const assetQuery=new URL(document.currentScript.src).search;
 const RESEARCH_KEY='dialyzerlab.research-access.v1';
 let unlocked=false,researchRequest=null,researchGranted=false;
 function validSession(key=KEY){try{const t=Number(sessionStorage.getItem(key));return t>0&&Date.now()>=t&&Date.now()-t<LIFETIME;}catch{return false;}}
 function clearSession(){try{sessionStorage.removeItem(KEY);sessionStorage.removeItem(RESEARCH_KEY);}catch{}}
 async function matchesPassword(value){
  if(!window.crypto?.subtle)throw Error('A secure HTTPS connection is required.');
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')===HASH;
 }
 function requestResearch(){
  if(researchGranted||validSession(RESEARCH_KEY))return Promise.resolve(true);
  if(researchRequest)return researchRequest;
  const dialog=document.getElementById('researchAccessDialog'),form=document.getElementById('researchAccessForm');
  const password=document.getElementById('researchPassword'),error=document.getElementById('researchAccessError');
  const button=document.getElementById('researchAccessSubmit'),cancel=document.getElementById('cancelResearchAccess');
  error.hidden=true;password.value='';
  researchRequest=new Promise(resolve=>{
   let granted=false,finished=false;
   const close=()=>{finished=true;form.removeEventListener('submit',submit);dialog.removeEventListener('close',close);cancel.removeEventListener('click',cancelRequest);password.value='';researchRequest=null;resolve(granted);};
   const cancelRequest=()=>dialog.close();
   const submit=async event=>{
    event.preventDefault();button.disabled=true;error.hidden=true;
    try{
     const accepted=await matchesPassword(password.value);password.value='';
     if(finished)return;
     if(!accepted)throw Error('Incorrect password. Please try again.');
     try{sessionStorage.setItem(RESEARCH_KEY,String(Date.now()));}catch{}
     granted=true;researchGranted=true;dialog.close();
    }catch(e){if(!finished){error.textContent=e.message;error.hidden=false;password.focus();}}
    finally{button.disabled=false;}
   };
   form.addEventListener('submit',submit);dialog.addEventListener('close',close);cancel.addEventListener('click',cancelRequest);
   dialog.showModal();password.focus();
  });
  return researchRequest;
 }
 window.DialyzerAccess={requestResearch,researchUnlocked:()=>researchGranted||validSession(RESEARCH_KEY)};
 function loadScript(src){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=()=>reject(Error('The calculator could not load. Check your connection and try again.'));document.head.append(s);});}
 async function openLab(){
  if(unlocked)return;unlocked=true;
  const root=document.getElementById('appRoot');root.replaceChildren(document.getElementById('workspaceTemplate').content.cloneNode(true));
  document.getElementById('signOut').addEventListener('click',()=>{clearSession();location.reload();});
  try{for(const src of ['model.js','design.js','checks.js','catalog.js','catalog-design.js','catalog-sources.js','catalog-geometry.js','catalog-water.js','filter-status.js','transport-metrics.js','homogenized.js','species-data.js','species.js','membrane-study.js','search-select.js','notation.js','app.js'])await loadScript(src+assetQuery);
   document.getElementById('accessGate').hidden=true;root.hidden=false;window.scrollTo(0,0);
  }catch(e){unlocked=false;root.replaceChildren();throw e;}
 }
 const form=document.getElementById('accessForm'),button=document.getElementById('accessSubmit'),error=document.getElementById('accessError'),password=document.getElementById('accessPassword');
 async function showError(e){error.textContent=e.message;error.hidden=false;}
 form.addEventListener('submit',async e=>{
  e.preventDefault();error.hidden=true;button.disabled=true;button.textContent='Opening…';
  try{
   const accepted=await matchesPassword(password.value);
   password.value='';
   if(!accepted)throw Error('Incorrect password. Please try again.');
   try{sessionStorage.setItem(KEY,String(Date.now()));}catch{}
   await openLab();
  }catch(e){await showError(e);password.focus();}
  finally{button.disabled=false;button.textContent='Enter Dialyzer Lab →';}
 });
 if(validSession())openLab().catch(showError);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&unlocked&&!validSession()){clearSession();location.reload();}});
})();


