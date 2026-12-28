'use strict';
(()=>{
// The server supplies the same locale strings used by the page templates.
const strings = JSON.parse(document.currentScript?.dataset.pineStrings || '{}');
const t = key => strings[key] || key;

// The pre-style head script applies the saved choice before first paint.
const colorToggle=document.querySelector('.pine-color-toggle');
if(colorToggle){
 const root=document.documentElement;
 const key='pine-color-scheme';
 const currentMode=()=>root.dataset.pineTheme==='dark'?'dark':'light';
 const frames=new WeakSet();
 const syncGiscus=()=>{
   const theme=currentMode();
   for(const script of document.querySelectorAll('.comments-panel script[data-theme]'))script.dataset.theme=theme;
   for(const frame of document.querySelectorAll('.comments-panel iframe.giscus-frame')){
     const update=()=>{try{if(new URL(frame.src,location.href).origin==='https://giscus.app')frame.contentWindow?.postMessage({giscus:{setConfig:{theme:currentMode()}}},'https://giscus.app');}catch{}};
     if(!frames.has(frame)){frames.add(frame);frame.addEventListener('load',update);}
     update();
   }
 };
 const setMode=(mode,persist=false)=>{
   const dark=mode==='dark';
   if(dark)root.dataset.pineTheme='dark';else delete root.dataset.pineTheme;
   colorToggle.setAttribute('aria-pressed',String(dark));colorToggle.title=t(dark?'switch_to_light':'switch_to_dark');
   if(persist)try{localStorage.setItem(key,dark?'dark':'light');}catch{}
   syncGiscus();
 };
 colorToggle.addEventListener('click',()=>setMode(currentMode()==='dark'?'light':'dark',true));
 window.addEventListener('storage',event=>{if(event.key===key||event.key===null)setMode(event.newValue==='dark'?'dark':'light');});
 // Giscus loads asynchronously, so synchronize to the selected mode once its iframe appears.
 for(const section of document.querySelectorAll('.comments-panel')){
   const observer=new MutationObserver(syncGiscus);observer.observe(section,{childList:true,subtree:true});
 }
 setMode(currentMode());colorToggle.hidden=false;
}

// Fetch the generated public index only when a visitor actually searches.
const searchInput=document.querySelector('#filter');
const searchPanel=document.querySelector('.pine-search-results');
if(searchInput&&searchPanel){
 const status=searchPanel.querySelector('.pine-search-status');
 const list=searchPanel.querySelector('.pine-search-list');
 const groups=[...document.querySelectorAll('.sidebar .group')];
 const toggle=document.querySelector('#toggle-groups');
 const normalize=value=>String(value||'').normalize('NFC');
 const fold=value=>normalize(value).toLowerCase();
 const titleIndex=groups.flatMap(group=>[...group.querySelectorAll('.postlink')].map(link=>({
   url:link.getAttribute('href'),title:normalize(link.textContent),group:group.querySelector('summary')?.firstChild?.textContent?.trim()||'',text:''
 })));
 const prepare=rows=>rows.map(row=>({...row,title:normalize(row.title),text:normalize(row.text),titleLower:fold(row.title),textLower:fold(row.text)}));
 const fallback=prepare(titleIndex);
 let indexPromise, generation=0, debounce;
 const fullText=searchInput.dataset.indexUrl;
 const loadIndex=()=>{
  if(!indexPromise){
   indexPromise=(async()=>{
    const address=new URL(fullText,location.href);
    if(address.origin!==location.origin)throw Error('Search index must be same-origin');
    const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),10000);
    try{
     const response=await fetch(address.href,{credentials:'same-origin',signal:ctrl.signal});
     if(!response.ok)throw Error('Search index unavailable');
     const rows=await response.json();
     if(!Array.isArray(rows)||rows.some(row=>!row||typeof row.url!=='string'||typeof row.title!=='string'||typeof row.group!=='string'||typeof row.text!=='string'))throw Error('Invalid search index');
     return prepare(rows.filter(row=>row.url.startsWith('/')&&!row.url.startsWith('//')&&new URL(row.url,location.href).origin===location.origin));
    }finally{clearTimeout(timer)}
   })();
  }
  return indexPromise;
 };
 const matches=(rows,query,terms)=>rows.map(row=>{
   let score=0;
   for(const term of terms){
    const titleHit=row.titleLower.includes(term),textHit=row.textLower.includes(term);
    if(!titleHit&&!textHit)return null;
    score+=(titleHit?8:0)+(textHit?2:0);
   }
   return {row,score:score+(row.titleLower.includes(query)?20:0)+(row.textLower.includes(query)?4:0)};
 }).filter(Boolean).sort((a,b)=>b.score-a.score).map(hit=>hit.row);
 const appendHighlighted=(node,value,terms)=>{
   // Build text nodes only. Search queries and indexed strings are never HTML.
   const lower=value.toLowerCase();
   if(lower.length!==value.length){node.textContent=value;return;}
   let cursor=0;
   while(cursor<value.length){
    let pos=-1,matched='';
    for(const term of terms){
     const next=lower.indexOf(term,cursor);
     if(next>=0&&(pos<0||next<pos||(next===pos&&term.length>matched.length))){
      pos=next;matched=term;
     }
    }
    if(pos<0){node.append(document.createTextNode(value.slice(cursor)));break;}
    node.append(document.createTextNode(value.slice(cursor,pos)));
    const mark=document.createElement('mark');mark.textContent=value.slice(pos,pos+matched.length);node.append(mark);
    cursor=pos+matched.length;
   }
 };
 const snippet=(row,terms)=>{
   if(!row.text)return '';
   const first=terms.map(term=>row.textLower.indexOf(term)).filter(pos=>pos>=0).sort((a,b)=>a-b)[0]??0;
   let start=Math.max(0,first-32),end=Math.min(row.text.length,start+130);
   // Keep surrogate pairs intact when slicing a snippet.
   if(start>0&&/[\uDC00-\uDFFF]/.test(row.text[start]))start--;
   if(end<row.text.length&&/[\uDC00-\uDFFF]/.test(row.text[end]))end++;
   return (start?'…':'')+row.text.slice(start,end)+(end<row.text.length?'…':'');
 };
 const render=(rows,query,terms,message='')=>{
   const results=matches(rows,query,terms);
   status.textContent=[message,(results.length?t('search_results')+': '+results.length:t('search_empty'))].filter(Boolean).join(' ');
   const fragment=document.createDocumentFragment();
   for(const row of results){
     const item=document.createElement('li'),link=document.createElement('a'),title=document.createElement('strong');
     link.href=row.url;appendHighlighted(title,row.title,terms);link.append(title);
     if(row.group){const group=document.createElement('small');group.className='pine-search-group';group.textContent=row.group;link.append(group);}
     const excerpt=snippet(row,terms);
     if(excerpt){const body=document.createElement('span');body.className='pine-search-excerpt';appendHighlighted(body,excerpt,terms);link.append(body);}
     item.append(link);fragment.append(item);
   }
   list.replaceChildren(fragment);
 };
 const update=()=>{
   const query=fold(searchInput.value.trim()),turn=++generation;
   clearTimeout(debounce);
   searchPanel.hidden=!query;groups.forEach(group=>group.hidden=!!query);
   if(toggle)toggle.hidden=!!query;
   if(!query){list.replaceChildren();status.textContent='';return;}
   const terms=[...new Set(query.split(/\s+/).filter(Boolean))];
   render(fallback,query,terms,fullText?t('search_loading'):'');
   if(!fullText)return;
   debounce=setTimeout(async()=>{
    try{
     const rows=await loadIndex();
     if(turn===generation)render(rows,query,terms);
    }catch{
     if(turn===generation)render(fallback,query,terms,t('search_fallback'));
     indexPromise=undefined;
    }
   },150);
 };
 searchInput.addEventListener('input',update);
 // A restored browser search value should not disagree with displayed results.
 if(searchInput.value.trim())update();
}
const menuBtn=document.querySelector('.mobile'),side=document.querySelector('.sidebar');
if(menuBtn&&side){
 const setMenu=open=>{side.classList.toggle('open',open);menuBtn.setAttribute('aria-expanded',String(open));};
 menuBtn.addEventListener('click',()=>setMenu(!side.classList.contains('open')));
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&side.classList.contains('open')){setMenu(false);menuBtn.focus();}});
 side.addEventListener('click',e=>{if(e.target.closest('a'))setMenu(false);});
}
// Desktop reading preference never changes the separate mobile drawer.
const directoryCollapse=document.querySelector('.pine-directory-collapse');
const directoryExpand=document.querySelector('.pine-directory-expand');
const directoryRail=document.querySelector('.pine-directory-rail');
const directoryLayout=document.querySelector('.layout');
if(directoryCollapse&&directoryExpand&&directoryRail&&directoryLayout&&side){
 const key='pine-directory-collapsed';
 const desktop=window.matchMedia('(min-width:731px)');
 let collapsed=false;
 try{collapsed=localStorage.getItem(key)==='true';}catch{}
 const apply=()=>{
   const active=document.activeElement, hide=desktop.matches&&collapsed;
   directoryLayout.classList.toggle('directory-collapsed',hide);
   directoryCollapse.hidden=!desktop.matches||hide;
   directoryRail.hidden=!hide;
   if(hide&&side.contains(active))directoryExpand.focus();
   else if(!hide&&desktop.matches&&active===directoryExpand)directoryCollapse.focus();
   else if(!desktop.matches&&(active===directoryExpand||active===directoryCollapse))menuBtn?.focus();
 };
 const setCollapsed=value=>{
   if(!desktop.matches)return;
   collapsed=value;
   try{localStorage.setItem(key,String(collapsed));}catch{}
   apply();
 };
 directoryCollapse.addEventListener('click',()=>setCollapsed(true));
 directoryExpand.addEventListener('click',()=>setCollapsed(false));
 desktop.addEventListener('change',()=>{
   if(desktop.matches&&side.classList.contains('open')){
     side.classList.remove('open');
     menuBtn?.setAttribute('aria-expanded','false');
   }
   apply();
 });
 window.addEventListener('storage',event=>{
   if(event.key===key||event.key===null){collapsed=event.newValue==='true';apply();}
 });
 apply();
}
document.querySelectorAll('.text figure.highlight').forEach(f=>{let lang=[...f.classList].find(x=>x!=='highlight')||'text';let bar=document.createElement('div');bar.className='codebar';let label=document.createElement('span');label.textContent=lang==='plaintext'?'TEXT':lang==='pine-diagram'?'MERMAID':lang.toUpperCase();let btn=document.createElement('button');btn.className='copy';btn.textContent=t('copy_code');btn.type='button';btn.onclick=async()=>{const data=f.querySelector('.code pre')?.innerText||f.querySelector('pre')?.innerText||'';const ok=await copyText(data);btn.textContent=ok?t('copied'):t('copy_manual');setTimeout(()=>btn.textContent=t('copy_code'),1500)};bar.append(label,btn);f.prepend(bar)});


// Keep the control out of sight until the page has been scrolled.
const backToTop = document.querySelector('.pine-back-to-top');
if (backToTop) {
 const update = () => {
  const pastThreshold = window.scrollY > 320;
  backToTop.hidden = !pastThreshold && document.activeElement !== backToTop;
 };
 let pending = false;
 const schedule = () => {
  if (pending) return;
  pending = true;
  window.requestAnimationFrame(() => { pending = false; update(); });
 };
 window.addEventListener('scroll', schedule, {passive:true});
 window.addEventListener('pageshow', schedule);
 backToTop.addEventListener('blur', schedule);
 backToTop.addEventListener('click', () => {
  if (document.activeElement === backToTop) {
   document.querySelector('header .brand')?.focus({preventScroll:true});
  }
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({top:0, behavior:reduced ? 'instant' : 'smooth'});
  schedule();
 });
 update();
}

const folderBtn=document.querySelector('#toggle-groups');const folders=[...document.querySelectorAll('.sidebar .group')];if(folderBtn){const update=()=>{let all=folders.length>0&&folders.every(g=>g.open);folderBtn.textContent=all?t('collapse_all'):t('expand_all');folderBtn.setAttribute('aria-expanded',String(all));};folderBtn.addEventListener('click',()=>{let all=folders.length>0&&folders.every(g=>g.open);folders.forEach(g=>g.open=!all);update();});folders.forEach(g=>g.addEventListener('toggle',update));update();}

async function copyText(value){
 if(navigator.clipboard&&window.isSecureContext){try{await navigator.clipboard.writeText(value);return true;}catch{}}
 const input=document.createElement('textarea');input.value=value;input.style.position='fixed';input.style.opacity='0';document.body.append(input);input.select();
 try{return document.execCommand('copy');}catch{return false;}finally{input.remove();}
}

const share=document.querySelector('.share-button');
if(share)share.addEventListener('click',async()=>{const url=share.dataset.url;try{if(navigator.share){await navigator.share({title:document.title,url});return;}}catch(e){if(e.name==='AbortError')return;}
 const ok=await copyText(url);share.textContent=ok?t('link_copied'):t('copy_address');setTimeout(()=>share.textContent=t('share'),1800);});
const copyLink=document.querySelector('.copy-link');
if(copyLink)copyLink.addEventListener('click',async()=>{const ok=await copyText(copyLink.dataset.url);copyLink.textContent=ok?t('copied'):t('copy_address');setTimeout(()=>copyLink.textContent=t('copy_link'),1800);});
// A single page-view report supplies both optional counters. If reporting fails,
// only read back the counters; do not submit a second POST.
const view=document.querySelector('#busuanzi_value_page_pv');
const siteView=document.querySelector('#busuanzi_value_site_pv');
if((view||siteView)&&!window.__pinePageViewsStarted){
  window.__pinePageViewsStarted=true;
  const fields=[['page_pv',view],['site_pv',siteView]].filter(([,el])=>el);
  const count=async(method)=>{
    const ctrl=new AbortController();
    const timer=setTimeout(()=>ctrl.abort(),20000);
    try{
      const r=await fetch('https://bsz.iirose.cn/api',{method,headers:{'x-bsz-referer':location.origin+location.pathname},credentials:'omit',signal:ctrl.signal});
      if(!r.ok)throw Error('counter offline');
      const v=await r.json();
      if(!v.success||typeof v.data!=='object'||v.data===null)throw Error('invalid count');
      return v.data;
    }finally{clearTimeout(timer)}
  };
  const show=(data,pending)=>pending.filter(([field,el])=>{
    const n=data[field];
    if(!Number.isSafeInteger(n)||n<0)return true;
    el.textContent=n.toLocaleString(document.documentElement.lang||'zh-CN');
    return false;
  });
  (async()=>{
    let pending=fields;
    try{pending=show(await count('POST'),pending)}catch{}
    if(pending.length){try{pending=show(await count('GET'),pending)}catch{}}
    pending.forEach(([,el])=>{el.textContent=t('unavailable')});
  })();
}

const mermaidSrc=document.currentScript?.dataset.mermaidSrc;
if(mermaidSrc)import(mermaidSrc).then(async({default:mermaid})=>{
  mermaid.initialize({startOnLoad:false,securityLevel:'strict',theme:'default'});
  for(const figure of document.querySelectorAll('figure.highlight.pine-diagram')){
    const code=figure.querySelector('td.code pre')||figure.querySelector('pre');
    if(!code)continue;
    const preview=document.createElement('div');preview.className='mermaid-preview';
    try {
      const {svg}=await mermaid.render('pine-mermaid-'+Math.random().toString(36).slice(2),code.textContent);
      preview.innerHTML=svg;figure.before(preview);
      const details=document.createElement('details');const summary=document.createElement('summary');summary.textContent=t('diagram_source');
      details.append(summary);figure.before(details);details.append(figure);
    }catch(error){console.warn('Pine: Mermaid rendering failed',error);}
  }
}).catch(error=>console.warn('Pine: Mermaid unavailable',error));

})();
