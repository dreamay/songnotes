'use strict';
(()=>{
// The server supplies the same locale strings used by the page templates.
const strings = JSON.parse(document.currentScript?.dataset.pineStrings || '{}');
const t = key => strings[key] || key;

document.querySelector('#filter')?.addEventListener('input',e=>{let q=e.target.value.trim().toLowerCase();document.querySelectorAll('.group').forEach(g=>{let hits=0;g.querySelectorAll('.postlink').forEach(a=>{let match=!q||a.textContent.toLowerCase().includes(q);a.hidden=!match;if(match)hits++});g.hidden=!hits;if(q&&hits)g.open=true});});
const menuBtn=document.querySelector('.mobile'),side=document.querySelector('.sidebar');
if(menuBtn&&side){
 const setMenu=open=>{side.classList.toggle('open',open);menuBtn.setAttribute('aria-expanded',String(open));};
 menuBtn.addEventListener('click',()=>setMenu(!side.classList.contains('open')));
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&side.classList.contains('open')){setMenu(false);menuBtn.focus();}});
 side.addEventListener('click',e=>{if(e.target.closest('a'))setMenu(false);});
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
const view=document.querySelector('#busuanzi_value_page_pv');if(view){const count=async(method)=>{const ctrl=new AbortController();const timer=setTimeout(()=>ctrl.abort(),20000);try{const r=await fetch('https://bsz.iirose.cn/api',{method,headers:{'x-bsz-referer':location.origin+location.pathname},credentials:'omit',signal:ctrl.signal});if(!r.ok)throw Error('counter offline');const v=await r.json();if(!v.success||!Number.isFinite(v.data?.page_pv))throw Error('invalid count');return v.data.page_pv;}finally{clearTimeout(timer)}};count('POST').catch(()=>count('GET')).then(n=>view.textContent=n.toLocaleString(document.documentElement.lang || 'zh-CN')).catch(()=>view.textContent=t('unavailable'));}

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
