const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../docs/access.js'),'utf8'),correctBytes=Uint8Array.from(source.match(/const HASH='([a-f0-9]+)'/)[1].match(/../g),v=>parseInt(v,16));
function setup({session=null,correct=false,failLoad=false}={}){
 const listeners={},scripts=[],store=new Map(session?[['dialyzerlab.personal-access.v1',String(session)]]:[]);let reloads=0,mounts=0;
 const ids={};for(const id of ['appRoot','workspaceTemplate','signOut','accessForm','accessSubmit','accessError','accessPassword','accessGate','researchAccessDialog','researchAccessForm','researchPassword','researchAccessError','researchAccessSubmit','cancelResearchAccess'])ids[id]={hidden:false,textContent:'',value:'',disabled:false,addEventListener:(event,cb)=>listeners[id+':'+event]=cb,removeEventListener:(event)=>delete listeners[id+':'+event],showModal(){this.open=true;},close(){this.open=false;listeners[id+':close']?.();},focus(){},replaceChildren(...args){if(id==='appRoot'&&args.length)mounts++;},content:{cloneNode(){return {};}}};ids.appRoot.hidden=true;
 const doc={currentScript:{src:'https://example.com/access.js?v=test-build'},hidden:false,getElementById:id=>ids[id],createElement:()=>({}),head:{append(s){scripts.push(s.src);queueMicrotask(()=>failLoad?s.onerror():s.onload());}},addEventListener:(e,cb)=>listeners['doc:'+e]=cb};
 const context={document:doc,sessionStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},crypto:{subtle:{digest:async()=>correct?correctBytes:Uint8Array.from({length:32},()=>0)}},URL,TextEncoder,Uint8Array,Date,Error,Promise,location:{reload(){reloads++;}},console};context.window={crypto:context.crypto,scrollTo(){}};
 vm.runInNewContext(source,context);return {access:context.window.DialyzerAccess,ids,listeners,scripts,store,get mounts(){return mounts;},get reloads(){return reloads;},flush:()=>new Promise(r=>setImmediate(r))};
}
test('entry gate does not mount calculator or load model scripts before entry',()=>{const x=setup();assert.equal(x.mounts,0);assert.equal(x.scripts.length,0);assert.equal(x.ids.appRoot.hidden,true);});
test('incorrect fingerprint keeps calculator closed and reports error',async()=>{const x=setup();await x.listeners['accessForm:submit']({preventDefault(){}});assert.equal(x.mounts,0);assert.match(x.ids.accessError.textContent,/Incorrect password/);assert.equal(x.ids.accessPassword.value,'');});
test('matching fingerprint mounts application and loads numerical scripts in order',async()=>{const x=setup({correct:true});await x.listeners['accessForm:submit']({preventDefault(){}});assert.deepEqual(x.scripts,['model.js?v=test-build','design.js?v=test-build','checks.js?v=test-build','catalog.js?v=test-build','catalog-design.js?v=test-build','catalog-sources.js?v=test-build','catalog-geometry.js?v=test-build','catalog-water.js?v=test-build','filter-status.js?v=test-build','transport-metrics.js?v=test-build','homogenized.js?v=test-build','species-data.js?v=test-build','species.js?v=test-build','membrane-study.js?v=test-build','search-select.js?v=test-build','notation.js?v=test-build','app.js?v=test-build']);assert.equal(x.ids.appRoot.hidden,false);assert.equal(x.ids.accessGate.hidden,true);assert.equal(x.store.size,1);x.listeners['signOut:click']();assert.equal(x.store.size,0);assert.equal(x.reloads,1);});
test('valid tab session resumes, expired session stays at entry',async()=>{const valid=setup({session:Date.now()-1000});await valid.flush();assert.equal(valid.ids.appRoot.hidden,false);const expired=setup({session:Date.now()-9*60*60*1000});await expired.flush();assert.equal(expired.mounts,0);});
test('script failure leaves entry visible with a retryable message',async()=>{const x=setup({correct:true,failLoad:true});await x.listeners['accessForm:submit']({preventDefault(){}});assert.equal(x.ids.accessGate.hidden,false);assert.equal(x.ids.appRoot.hidden,true);assert.match(x.ids.accessError.textContent,/could not load/);assert.equal(x.ids.accessSubmit.disabled,false);});



test('Research requires its own password grant and cancellation leaves it locked',async()=>{
 const denied=setup();
 const pending=denied.access.requestResearch();
 assert.equal(denied.ids.researchAccessDialog.open,true);
 await denied.listeners['researchAccessForm:submit']({preventDefault(){}});
 assert.equal(denied.access.researchUnlocked(),false);
 assert.match(denied.ids.researchAccessError.textContent,/Incorrect password/);
 denied.listeners['cancelResearchAccess:click']();
 assert.equal(await pending,false);
 const accepted=setup({correct:true});
 const grant=accepted.access.requestResearch();
 await accepted.listeners['researchAccessForm:submit']({preventDefault(){}});
 assert.equal(await grant,true);
 assert.equal(accepted.access.researchUnlocked(),true);
 assert.ok(accepted.store.has('dialyzerlab.research-access.v1'));
 assert.equal(accepted.ids.researchPassword.value,'');
});
