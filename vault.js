// Passwort und Verschluesselung. Alle "range-"-Daten liegen nur verschluesselt in IndexedDB.
// Die uebrigen Skripte werden erst nach dem Entsperren geladen.
(()=>{
const TX={bg:{title:"Заключено",pw:"Парола (поне 10 знака)",pw2:"Повторете паролата",create:"Създай защита",open:"Отключи",rec:"Забравена парола? Ключ за възстановяване",recT:"Запишете или отпечатайте този ключ и го пазете отделно. Без паролата и ключа данните са загубени.",noted:"Записах ключа",go:"Продължи",bad:"Грешна парола или ключ",short:"Паролата е къса или не съвпада",newpw:"Задайте нова парола",backup:"Свали резервно копие",restore:"Възстанови от копие",ask:"Това заменя всички данни на това устройство. Продължаване?",lock:"Заключи",busy:"Приложението вече е отворено в друг прозорец",fail:"ГРЕШКА: данните НЕ са записани",words:"Разпознати думи (докоснете, за да попълните)"},
de:{title:"Gesperrt",pw:"Passwort (mindestens 10 Zeichen)",pw2:"Passwort wiederholen",create:"Schutz einrichten",open:"Entsperren",rec:"Passwort vergessen? Wiederherstellungsschlüssel",recT:"Diesen Schlüssel notieren oder ausdrucken und getrennt aufbewahren. Ohne Passwort und Schlüssel sind die Daten verloren.",noted:"Ich habe den Schlüssel notiert",go:"Weiter",bad:"Passwort oder Schlüssel falsch",short:"Passwort zu kurz oder nicht gleich",newpw:"Neues Passwort festlegen",backup:"Sicherung herunterladen",restore:"Aus Sicherung wiederherstellen",ask:"Das ersetzt alle Daten auf diesem Gerät. Fortfahren?",lock:"Sperren",busy:"Die App ist schon in einem anderen Fenster offen",fail:"FEHLER: Daten wurden NICHT gespeichert",words:"Erkannte Wörter (antippen zum Übernehmen)"},
en:{title:"Locked",pw:"Password (at least 10 characters)",pw2:"Repeat password",create:"Set up protection",open:"Unlock",rec:"Forgot password? Recovery key",recT:"Write down or print this key and keep it separately. Without password and key the data is lost.",noted:"I have written down the key",go:"Continue",bad:"Wrong password or key",short:"Password too short or not identical",newpw:"Set a new password",backup:"Download backup",restore:"Restore from backup",ask:"This replaces all data on this device. Continue?",lock:"Lock",busy:"The app is already open in another window",fail:"ERROR: data was NOT saved",words:"Recognised words (tap to use)"}};
const APP={bg:"Оръжеен дневник",de:"Waffenbuch",en:"Gun Register"};
const setTitle=()=>document.title=APP[lang];
new MutationObserver(setTitle).observe(document.documentElement,{attributeFilter:["lang"]});
setTitle();
const t=k=>TX[lang][k],enc=new TextEncoder(),dec=new TextDecoder();
const b64=a=>{const u=new Uint8Array(a);let s="";for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
const bin=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const rnd=n=>crypto.getRandomValues(new Uint8Array(n));
const idb=(mode,fn)=>new Promise((res,rej)=>{const o=indexedDB.open("range-vault",1);o.onupgradeneeded=()=>o.result.createObjectStore("v");o.onerror=()=>rej(o.error);
  o.onsuccess=()=>{const tx=o.result.transaction("v",mode),r=fn(tx.objectStore("v"));tx.oncomplete=()=>{res(r.result);o.result.close()};tx.onabort=tx.onerror=()=>rej(tx.error)}});
const read=()=>idb("readonly",s=>s.get("main")),write=v=>idb("readwrite",s=>s.put(v,"main"));
const derive=async(secret,salt)=>crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:600000,hash:"SHA-256"},await crypto.subtle.importKey("raw",enc.encode(secret),"PBKDF2",false,["deriveKey"]),{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
const seal=async(key,data)=>{const iv=rnd(12);return {iv:b64(iv),ct:b64(await crypto.subtle.encrypt({name:"AES-GCM",iv},key,data))}};
const unseal=(key,box)=>crypto.subtle.decrypt({name:"AES-GCM",iv:bin(box.iv)},key,bin(box.ct));
const wrap=async(secret,raw)=>{const salt=rnd(16);return {salt:b64(salt),...await seal(await derive(secret,salt),raw)}};
const unwrap=async(secret,w)=>new Uint8Array(await unseal(await derive(secret,bin(w.salt)),w));
const aes=raw=>crypto.subtle.importKey("raw",raw,"AES-GCM",false,["encrypt","decrypt"]);
const clean=k=>k.toUpperCase().replace(/[^A-Z2-9]/g,"");
let meta,key,rawKey,mem=new Map(),queue=Promise.resolve(),listener=()=>{};
// Schnittstelle fuer den Abgleich
const api={mem,keys:()=>({wp:meta.wp,wr:meta.wr}),onWrite:f=>listener=f,
  seal:o=>seal(key,enc.encode(JSON.stringify(o))),open:async b=>JSON.parse(dec.decode(await unseal(key,b))),
  mac:async s=>{const k=await crypto.subtle.importKey("raw",rawKey,{name:"HMAC",hash:"SHA-256"},false,["sign"]);return [...new Uint8Array(await crypto.subtle.sign("HMAC",k,enc.encode(s)))].map(x=>x.toString(16).padStart(2,"0")).join("")},
  // neues Geraet uebernimmt den Schluessel des Kontos
  adopt:async(w,secret)=>{let raw;try{raw=await unwrap(secret,w.wp)}catch{raw=await unwrap(clean(secret),w.wr)}
    key=await aes(raw);await write({wp:w.wp,wr:w.wr,data:await seal(key,enc.encode("[]"))})}};
const box=document.createElement("div");box.id="vault";
document.head.insertAdjacentHTML("beforeend",`<style>#vault{position:fixed;inset:0;z-index:5000;background:#f4f6f8;overflow:auto;padding:1rem}#vault>*{display:block;width:100%;max-width:30rem;margin:.6rem auto}#vault input[type=checkbox]{display:inline;width:1.5rem;height:1.5rem}#vault code{font-size:1.3rem;word-spacing:.3rem;background:#fff;border:2px solid #000;padding:.6rem;user-select:all}</style>`);
document.body.append(box);
const el=(tag,props={})=>Object.assign(document.createElement(tag),props);
const field=(label)=>{const l=el("label",{textContent:label}),i=el("input",{type:"password",autocomplete:"off"});l.append(i);return [l,i]};
const show=(...items)=>{
  const langs=el("div");for(const l of ["bg","de","en"])langs.append(el("button",{textContent:l.toUpperCase(),onclick:()=>{lang=l;try{localStorage.setItem("lang",l)}catch{};render();start()}}));
  langs.style.cssText="display:flex;gap:.4rem";setTitle();box.replaceChildren(langs,el("h1",{textContent:APP[lang]}),el("h2",{textContent:t("title")}),...items);
};
const button=(text,fn)=>{const b=el("button",{textContent:text});b.onclick=async()=>{b.disabled=true;try{await fn()}finally{b.disabled=false}};return b};
function newPassword(title,raw,done){
  const [l1,a]=field(t("pw")),[l2,b]=field(t("pw2")),msg=el("p",{className:"bad"});
  show(el("p",{textContent:title}),l1,l2,button(t("create"),async()=>{
    if(a.value.length<10||a.value!==b.value)return msg.textContent=t("short");
    await done(await wrap(a.value,raw));
  }),msg,...(meta?[]:[restoreInput(),...(window.Sync?[Sync.joinForm(api)]:[])]));
}
function setup(){
  const raw=rnd(32);
  newPassword(t("create"),raw,async wp=>{
    const abc="ABCDEFGHJKLMNPQRSTUVWXYZ23456789",code=[...rnd(24)].map(x=>abc[x%32]).join("");
    const wr=await wrap(code,raw);rawKey=raw;key=await aes(raw);
    const ok=el("input",{type:"checkbox"}),l=el("label",{textContent:" "+t("noted")});l.prepend(ok);
    show(el("p",{textContent:t("recT")}),el("code",{textContent:code.match(/.{4}/g).join(" ")}),l,button(t("go"),async()=>{
      if(!ok.checked)return;
      // bisherige Klartextdaten uebernehmen, erst nach erfolgreicher Pruefung loeschen
      const old=Object.keys(localStorage).filter(k=>k.startsWith("range-"));
      for(const k of old)mem.set(k,localStorage.getItem(k));
      meta={wp,wr};await save();
      await unseal(await aes(await unwrap(code,wr)),(await read()).data);
      old.forEach(k=>localStorage.removeItem(k));
      enter();
    }));
  });
}
async function save(){
  meta.data=await seal(key,enc.encode(JSON.stringify([...mem])));
  await write(meta);
}
async function load(raw){
  rawKey=raw;key=await aes(raw);mem.clear();for(const [k,v] of JSON.parse(dec.decode(await unseal(key,meta.data))))mem.set(k,v);
}
function login(){
  const [l,p]=field(t("pw")),msg=el("p",{className:"bad"});
  const go=button(t("open"),async()=>{try{await load(await unwrap(p.value,meta.wp));enter()}catch(e){console.error(e);msg.textContent=t("bad")}});
  p.onkeydown=e=>{if(e.key==="Enter")go.click()};
  const [l2,r]=field(t("rec"));
  show(l,go,msg,l2,button(t("go"),async()=>{
    try{const raw=await unwrap(clean(r.value),meta.wr);await load(raw);newPassword(t("newpw"),raw,async wp=>{meta.wp=wp;await save();enter()})}
    catch(e){console.error(e);msg.textContent=t("bad")}
  }),restoreInput());
}
function restoreInput(){
  const l=el("label",{textContent:t("restore")}),i=el("input",{type:"file",accept:".json"});l.append(i);
  i.onchange=async()=>{
    try{const m=JSON.parse(await i.files[0].text());if(!m.wp||!m.wr||!m.data)throw 0;if(meta&&!confirm(t("ask")))return;await write(m);location.reload()}
    catch{alert(t("bad"))}
  };
  return l;
}
async function enter(){
  const P=Storage.prototype,{getItem,setItem,removeItem}=P,mine=(s,k)=>s===localStorage&&String(k).startsWith("range-");
  const flush=()=>{queue=queue.then(save).catch(e=>{console.error(e);alert(t("fail"))})};
  const persist=()=>{flush();listener()};
  api.persist=flush;
  P.getItem=function(k){return mine(this,k)?mem.get(k)??null:getItem.call(this,k)};
  P.setItem=function(k,v){if(!mine(this,k))return setItem.call(this,k,v);mem.set(k,String(v));persist()};
  P.removeItem=function(k){if(!mine(this,k))return removeItem.call(this,k);mem.delete(k);persist()};
  navigator.storage?.persist?.();
  await Promise.all(["db.js","permit.js","shoot.js","extra.js","check.js"].map(f=>fetch(f,{cache:"no-cache"}).catch(()=>{})));
  for(const src of ["db.js","permit.js","shoot.js","extra.js","check.js"])
    await new Promise((res,rej)=>document.body.append(el("script",{src,onload:res,onerror:rej})));
  const bar=el("div",{className:"bar"});bar.style.cssText="display:flex;gap:.5rem";
  const lockB=el("button"),backB=el("button");lockB.dataset.t="vLock";backB.dataset.t="vBackup";
  for(const l in TX){T[l].vLock=TX[l].lock;T[l].vBackup=TX[l].backup}
  lockB.onclick=async()=>{await queue;location.reload()};
  backB.onclick=async()=>{await queue;const a=el("a",{href:URL.createObjectURL(new Blob([JSON.stringify(await read())],{type:"application/json"})),download:`sicherung-${new Date().toISOString().slice(0,10)}.json`});a.click()};
  bar.append(lockB,backB);document.querySelector("nav").before(bar);
  box.remove();render();
  window.Sync?.attach(api);
  const content=document.querySelector("#settingsExpander .settings-content");
  if(content){
    const row=(...items)=>{const r=el("div",{className:"setting-item app-set"});r.append(...items);content.append(r)};
    row(...bar.children);bar.remove();
    const sync=[...document.querySelectorAll("body details")].find(d=>!d.id&&d.querySelector("input[type=email]"));
    if(sync)row(sync);
    const help=document.querySelector('a[href="help.html"]');if(help)row(help);
  }
  // nach 10 Minuten ohne Bedienung sperren
  let last=Date.now();
  for(const e of ["pointerdown","keydown","input"])addEventListener(e,()=>{if(Date.now()-last>6e5)location.reload();last=Date.now()},true);
  setInterval(()=>{if(Date.now()-last>6e5)location.reload()},15000);
}
async function start(){meta=await read();meta?login():setup()}
if(!window.isSecureContext||!crypto.subtle){box.textContent="HTTPS";return}
navigator.locks?navigator.locks.request("range-app",{ifAvailable:true},l=>{if(!l){box.textContent=t("busy");return}start();return new Promise(()=>{})}):start();
})();
