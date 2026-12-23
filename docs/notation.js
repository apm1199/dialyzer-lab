/* Presentation only: render mathematical indices in HTML and SVG text. */
(function(root){'use strict';
const names={'Qb,local':['Q','b,local',true],'Lp,c':['L','p,c'],'Dapp,0':['D','app,0'],'Deff,0':['D','eff,0'],Rcase:['R','case'],Gfinal:['G','final'],Gcal:['G','cal'],ftail:['f','tail'],Ranchor:['R','anchor'],R500:['R','500'],Aflow:['A','flow'],Fs:['F','s'],rb:['r','b'],pb:['p','b'],pd:['p','d'],Qb:['Q','b',true],QB:['Q','b',true],Q_b:['Q','b',true],Qd:['Q','d',true],QD:['Q','d',true],Q_d:['Q','d',true],Qw:['Q','w',true],QW:['Q','w',true],Q_w:['Q','w',true],Qmin:['Q','min',true],Qmax:['Q','max',true],QF:['Q','F',true],Qf:['Q','F',true],Quf:['Q','UF',true],QUF:['Q','UF',true],Q_UF:['Q','UF',true],Qgross:['Q','gross',true],Qnet:['Q','net',true],Cin:['C','in'],Cout:['C','out'],Cb:['C','b'],Cd:['C','d'],Cw:['C','w'],Cleft:['C','left'],Cright:['C','right'],C_in:['C','in'],C_out:['C','out'],C_inlet:['C','inlet'],C_outlet:['C','outlet'],Radd:['R','add'],R_add:['R','add'],Rtotal:['R','total'],Rm:['R','m'],Dapp:['D','app'],D_app:['D','app'],Deff:['D','eff'],D_eff:['D','eff'],Db:['D','b'],Dd:['D','d'],Dm:['D','m'],Dcase:['D','case'],Kwater:['K','water'],Kbulk:['K','bulk'],KUF:['K','UF'],Kuf:['K','UF'],K0A:['K','0',false,'A'],KoA:['K','0',false,'A'],NTUs:['NTU','s'],Pem:['Pe','m'],Pe_s:['Pe','s'],Jv:['J','v'],Js:['J','s'],Shb:['Sh','b'],Shd:['Sh','d'],Sh_b:['Sh','b'],Sh_d:['Sh','d'],Lp:['L','p'],Lpc:['L','p,c'],ri:['r','i'],ro:['r','o'],rd:['r','d'],r_i:['r','i'],r_o:['r','o'],r_d:['r','d'],din:['d','in'],dout:['d','out'],Nf:['N','f']};
const tokens=Object.keys(names).sort((a,b)=>b.length-a.length).map(x=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
const pattern=new RegExp('\\b(?:C (?:inlet|outlet)|'+tokens.join('|')+'|C_[bd],(?:in|out)|C[bd],(?:in|out))\\b','g');
function parts(text){return Array.from(text.matchAll(pattern)).map(m=>({start:m.index,end:m.index+m[0].length,notation:names[m[0]]||(m[0].startsWith('C ')?['C',m[0].slice(2)]:['C',m[0].slice(1).replace(/^_/, '')])}));}
function format(scope){
 if(!scope)return;const d=scope.ownerDocument||scope,walker=d.createTreeWalker(scope,4),nodes=[];
 for(let node=walker.nextNode();node;node=walker.nextNode()){
  const p=node.parentElement;if(!p||p.closest('script,style,select,option,input,textarea,code,[data-math]')||p.namespaceURI==='http://www.w3.org/2000/svg'&&p.tagName.toLowerCase()!=='text')continue;
  if(parts(node.nodeValue).length)nodes.push(node);
 }
 for(const node of nodes){
  const text=node.nodeValue,matches=parts(text),svg=node.parentElement.namespaceURI==='http://www.w3.org/2000/svg',fragment=d.createDocumentFragment();let end=0;
  for(const match of matches){fragment.append(d.createTextNode(text.slice(end,match.start)));const [base,index,dot=false,suffix='']=match.notation;
   if(svg){const main=d.createElementNS('http://www.w3.org/2000/svg','tspan'),sub=d.createElementNS('http://www.w3.org/2000/svg','tspan');main.setAttribute('data-math','');main.textContent=base+(dot?'\u0307':'');sub.setAttribute('baseline-shift','sub');sub.setAttribute('font-size','75%');sub.textContent=index;main.append(sub);if(suffix)main.append(d.createTextNode(suffix));fragment.append(main);}
   else{const main=d.createElement('span'),sub=d.createElement('sub');main.className='mathSymbol';main.dataset.math='';main.append(d.createTextNode(base+(dot?'\u0307':'')));sub.textContent=index;main.append(sub);if(suffix)main.append(d.createTextNode(suffix));fragment.append(main);}
   end=match.end;
  }
  fragment.append(d.createTextNode(text.slice(end)));node.replaceWith(fragment);
 }
}
function observe(scope){
 format(scope);const observer=new MutationObserver(()=>{observer.disconnect();format(scope);observer.observe(scope,{subtree:true,childList:true,characterData:true});});observer.observe(scope,{subtree:true,childList:true,characterData:true});return observer;
}
const api={format,observe,parts};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DialyzerNotation=api;
})(typeof window==='undefined'?globalThis:window);
