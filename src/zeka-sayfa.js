// Yapay zekânın sayfayı görmesi ve kullanması. Sayfanın kendi betiklerinden yalıtılmış dünyada çalışır.
// Şifre ve kart kutularının içi hiçbir zaman okunmaz, bu kutulara yazılamaz.
const DUNYA = 994
const ORTAK = `const Z=globalThis.__zeka??={l:[]};
const gor=(e)=>{const b=e.getBoundingClientRect();if(b.width<2||b.height<2)return false;const s=getComputedStyle(e);return s.visibility!=='hidden'&&s.display!=='none'&&+s.opacity>.05};
const gizliK=(e)=>e.type==='password'||/cc-|one-time-code|password/i.test(e.autocomplete||'')||/cvv|cvc|kart.?no|card.?num|iban|parola|şifre|sifre|passw|pin.?kod/i.test([e.name,e.id,e.placeholder,e.getAttribute('aria-label')].join(' '));
const kis=(m,n)=>{m=String(m||'').replace(/\\s+/g,' ').trim();return m.length>n?m.slice(0,n)+'…':m};
const adi=(e)=>kis(e.getAttribute('aria-label')||(e.labels?.[0]?.innerText)||e.innerText||e.placeholder||(/^(submit|button|reset)$/.test(e.type)?e.value:'')||e.title||e.alt||e.querySelector?.('img[alt]')?.alt||e.querySelector?.('svg title')?.textContent||e.name||'',90);`
const OKU = (azami) => `(()=>{${ORTAK}
Z.l=[];const c=[];let n=0,son='',tasti=false;const ust=-20;
const TIK='a[href],button,input:not([type=hidden]),textarea,select,summary,[role=button],[role=link],[role=tab],[role=menuitem],[role=option],[role=checkbox],[role=radio],[role=switch],[role=combobox],[role=searchbox],[role=textbox],[contenteditable=""],[contenteditable=true]';
const ekle=(m)=>{if(!m||m===son)return;son=m;n+=m.length+1;if(n>${azami}){tasti=true;return}c.push(m)};
let yazi='';const bosalt=()=>{const m=kis(yazi,420);yazi='';if(m.length>1)ekle(m)};
const gez=(k)=>{if(tasti)return;for(const d of k.childNodes){if(tasti)return;
 if(d.nodeType===3){yazi+=d.data;continue}
 if(d.nodeType!==1||/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|SVG|IFRAME|HEAD)$/i.test(d.tagName)||d.getAttribute('aria-hidden')==='true'&&!d.matches(TIK))continue;
 const b=d.getBoundingClientRect(),g=getComputedStyle(d);
 if(g.display==='none')continue;
 if(g.display!=='contents'&&b.height>0&&b.bottom<ust)continue;
 if(d.matches(TIK)&&g.visibility!=='hidden'&&b.width>1&&b.height>1&&+g.opacity>.05){bosalt();const no=Z.l.push(d),t=d.tagName,r=d.getAttribute('role')||'',ad=adi(d);
  if(t==='INPUT'&&/^(checkbox|radio)$/.test(d.type)||/checkbox|radio|switch/.test(r))ekle('['+no+'] seçenek "'+ad+'" '+((d.checked??d.getAttribute('aria-checked')==='true')?'(seçili)':'(boş)'));
  else if(t==='SELECT')ekle('['+no+'] liste "'+kis(d.labels?.[0]?.innerText||d.getAttribute('aria-label')||d.name,50)+'" seçili: '+kis(d.selectedOptions[0]?.text,40)+' | '+kis([...d.options].slice(0,14).map(o=>o.text).join(', '),220));
  else if(t==='INPUT'&&!/^(submit|button|reset|image)$/.test(d.type)||t==='TEXTAREA'||d.isContentEditable||/textbox|searchbox|combobox/.test(r))ekle(gizliK(d)?'(şifre ya da kart kutusu: içini göremezsin, dokunamazsın)':'['+no+'] yazı kutusu "'+kis(d.getAttribute('aria-label')||d.labels?.[0]?.innerText||d.placeholder||d.name,60)+'"'+((d.value||(d.isContentEditable&&d.innerText.trim()))?' içinde: '+kis(d.value||d.innerText,80):''));
  else if(ad)ekle('['+no+'] '+(t==='A'||r==='link'?'bağlantı':'düğme')+' "'+ad+'"');
  continue}
 const blok=!/^inline/.test(g.display);if(blok)bosalt();if(/^H[1-4]$/.test(d.tagName))yazi+='# ';gez(d.shadowRoot||d);if(blok)bosalt();else yazi+=' '}};
gez(document.body||document.documentElement);bosalt();
const alt=document.documentElement.scrollHeight-innerHeight-scrollY>40;
return{baslik:kis(document.title,100),url:location.href,metin:c.join('\\n'),devam:tasti||alt,ustte:scrollY<10}})()`
// Bir öğe hakkında, dokunmadan önce ne olduğunu söyler: onay gerekip gerekmediğine Pusula karar verir.
const BAK = (no) => `(()=>{${ORTAK}const e=Z.l[${no}-1];if(!e?.isConnected)return null;const f=e.form||e.closest('form'),
yaz=e.matches('textarea,[contenteditable=""],[contenteditable=true],[role=textbox],[role=searchbox],[role=combobox],input:not([type=submit],[type=button],[type=reset],[type=image],[type=checkbox],[type=radio],[type=file],[type=color],[type=range])')||e.isContentEditable,
ara=!!(e.type==='search'||e.getAttribute('role')==='searchbox'||/^(q|query|search|search_query|s|k|ara|arama|kelime)$/i.test(e.name||'')||e.closest('[role=search],search')||/\\b(ara|arama|search)\\b/i.test([e.placeholder,e.getAttribute('aria-label')].join(' ')));
return{ad:adi(e),etiket:kis([e.getAttribute('aria-label'),e.innerText,e.value&&!yaz?e.value:'',e.title,e.name,e.id].join(' '),200),yazi:yaz,arama:ara,gizli:yaz&&gizliK(e),liste:e.tagName==='SELECT',dosya:e.type==='file',baglanti:e.tagName==='A'?e.href:'',gonderir:!!f&&(e.type==='submit'||e.tagName==='BUTTON'&&(e.type||'submit')==='submit'),formArama:!!f&&(f.getAttribute('role')==='search'||!!f.closest('[role=search],search')||!!f.querySelector('input[type=search]')||(f.method==='get'&&!f.querySelector('input[type=password],input[type=email],input[type=tel],textarea'))),formGizli:!!f?.querySelector('input[type=password]'),devreDisi:!!e.disabled}})()`
const ISARET = `const isaret=(e)=>{const b=e.getBoundingClientRect(),d=document.createElement('div');d.style.cssText='all:initial;position:fixed;z-index:2147483646;pointer-events:none;border-radius:12px;box-shadow:0 0 0 3px #2fb3a8,0 0 22px 4px #2fb3a899;transition:opacity .35s;left:'+(b.x-5)+'px;top:'+(b.y-5)+'px;width:'+(b.width+10)+'px;height:'+(b.height+10)+'px';document.documentElement.append(d);setTimeout(()=>{d.style.opacity=0},520);setTimeout(()=>d.remove(),950)};`
const TIKLA = (no) => `(async()=>{${ORTAK}${ISARET}const e=Z.l[${no}-1];if(!e?.isConnected)return false;e.scrollIntoView({block:'center',behavior:'instant'});isaret(e);await new Promise(r=>setTimeout(r,320));const b=e.getBoundingClientRect(),o={bubbles:true,cancelable:true,composed:true,view:window,clientX:b.x+b.width/2,clientY:b.y+b.height/2,button:0};for(const [T,t] of [[PointerEvent,'pointerdown'],[MouseEvent,'mousedown'],[PointerEvent,'pointerup'],[MouseEvent,'mouseup']])e.dispatchEvent(new T(t,{...o,pointerId:1,isPrimary:true,pointerType:'mouse',buttons:/down/.test(t)?1:0}));e.focus?.({preventScroll:true});e.click();return true})()`
const ODAKLA = (no) => `(async()=>{${ORTAK}${ISARET}const e=Z.l[${no}-1];if(!e?.isConnected||gizliK(e))return false;e.scrollIntoView({block:'center',behavior:'instant'});isaret(e);await new Promise(r=>setTimeout(r,250));e.focus();if(e.select)e.select();else{const r=document.createRange();r.selectNodeContents(e);const s=getSelection();s.removeAllRanges();s.addRange(r)}return document.activeElement===e||e.contains(document.activeElement)})()`
const SEC = (no, m) => `(()=>{${ORTAK}const e=Z.l[${no}-1],k=(x)=>x.toLocaleLowerCase('tr').trim(),q=k(${JSON.stringify(String(m))});if(!e?.isConnected)return false;const o=[...e.options].find(x=>k(x.text)===q)||[...e.options].find(x=>k(x.text).includes(q));if(!o)return false;e.value=o.value;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));return true})()`
const KAYDIR = (asagi) => `(()=>{const k=(e)=>e&&e.scrollHeight>e.clientHeight+60&&/auto|scroll/.test(getComputedStyle(e).overflowY),y0=scrollY;scrollBy({top:innerHeight*${asagi ? 0.85 : -0.85},behavior:'instant'});if(scrollY!==y0)return true;let e=document.elementFromPoint(innerWidth/2,innerHeight/2);while(e&&!k(e))e=e.parentElement;if(!e)return false;const t=e.scrollTop;e.scrollTop+=e.clientHeight*${asagi ? 0.85 : -0.85};return e.scrollTop!==t})()`
module.exports = { DUNYA, OKU, BAK, TIKLA, ODAKLA, SEC, KAYDIR }
