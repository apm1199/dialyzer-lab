/* Search supplements native selects; original options and selection remain authoritative. */
(function(root){'use strict';
const normalise=text=>String(text).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const aliases={urea:'urea',creatinine:'creatinina creatinine','vitamin-b12':'vitamina vitamin b12 cobalamin cianocobalamina cyanocobalamin'};
function matches(option,query){const text=normalise(option.text+' '+option.value+' '+(aliases[option.value]||''));return normalise(query).split(/\s+/).every(token=>text.includes(token));}
function attach(select,label){
 if(select.dataset.searchReady)return;select.dataset.searchReady='true';
 const document=select.ownerDocument,shell=document.createElement('div'),input=document.createElement('input'),list=document.createElement('ul'),status=document.createElement('span');
 shell.className='searchSelect';input.type='search';input.id=select.id+'Search';input.placeholder=label;input.autocomplete='off';input.setAttribute('aria-label',label);input.setAttribute('role','combobox');input.setAttribute('aria-autocomplete','list');input.setAttribute('aria-expanded','false');
 list.id=select.id+'SearchResults';list.className='searchResults';list.setAttribute('role','listbox');list.setAttribute('aria-label',label+' results');list.hidden=true;input.setAttribute('aria-controls',list.id);
 status.className='searchStatus';status.setAttribute('aria-live','polite');
 select.parentNode.insertBefore(shell,select);shell.append(input,list,status,select);input.disabled=select.disabled;new MutationObserver(()=>{input.disabled=select.disabled;}).observe(select,{attributes:true,attributeFilter:['disabled']});
 let shown=[],active=-1;
 function close(){list.hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');active=-1;}
 function commit(option){select.value=option.value;input.value='';status.textContent='Selected: '+(option.dataset.baseLabel||option.text);close();select.dispatchEvent(new Event('change',{bubbles:true}));}
 function highlight(index){active=index;Array.from(list.children).forEach((li,i)=>li.setAttribute('aria-selected',String(i===index)));if(index>=0){input.setAttribute('aria-activedescendant',list.children[index].id);list.children[index].scrollIntoView?.({block:'nearest'});}}
 function search(){
  if(!input.value.trim()){shown=[];status.textContent='';close();return;}
  const found=Array.from(select.options).filter(o=>!o.disabled&&matches(o,input.value));shown=found.slice(0,40);list.replaceChildren();active=-1;
  for(const [index,option]of shown.entries()){
   const li=document.createElement('li');li.id=list.id+'-'+index;li.setAttribute('role','option');li.setAttribute('aria-selected','false');li.textContent=option.text;li.style.color=option.style.color;li.title=option.title;
   li.addEventListener('pointerdown',e=>e.preventDefault());li.addEventListener('click',()=>commit(option));list.append(li);
  }
  status.textContent=found.length?(found.length>40?'40 of '+found.length+' matches. Refine your search.':found.length+' matches. Choose a result.'): 'No matches. Try a shorter name.';
  list.hidden=!shown.length;input.setAttribute('aria-expanded',String(!!shown.length));input.removeAttribute('aria-activedescendant');
 }
 input.addEventListener('input',search);
 input.addEventListener('keydown',event=>{
  if(event.key==='Escape'){close();return;}
  if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();if(list.hidden)search();if(shown.length)highlight((active+(event.key==='ArrowDown'?1:-1)+shown.length)%shown.length);}
  if(event.key==='Enter'&&!list.hidden&&active>=0){event.preventDefault();commit(shown[active]);}
 });
 select.addEventListener('change',()=>{input.value='';close();});
 document.addEventListener('pointerdown',event=>{if(!shell.contains(event.target))close();});
 input.addEventListener('blur',()=>{setTimeout(()=>{if(!shell.contains(document.activeElement))close();},0);});
}
const api={normalise,matches,attach};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DialyzerSearch=api;
})(typeof window==='undefined'?globalThis:window);
