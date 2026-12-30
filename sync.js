// Abgleich ueber Firestore. In die Cloud gehen nur verschluesselte Datensaetze und die verpackten Schluessel.
(()=>{
const V="https://www.gstatic.com/firebasejs/13.5.1/firebase-";
const ARR=["range-shots","range-moves","range-own","range-customers","range-checks"],ONE=["range-cals","range-eik","range-kind2","range-cfg"];
const TX={bg:{nokey:"Към този профил още няма свързано устройство. Първо свържете телефона от „Синхронизация“.",btn:"Синхронизация",mail:"Имейл",pw:"Парола за профила (различна от паролата на приложението)",on:"Свържи",off:"Прекъсни",ok:"Синхронизирано",wait:"Изпращане…",err:"Грешка при синхронизация",key:"Това устройство има друг ключ. Изчистете данните му и изберете „Свържи ново устройство“.",join:"Свържи ново устройство",vpw:"Парола на приложението или ключ за възстановяване"},
de:{nokey:"Mit diesem Konto ist noch kein Gerät verbunden. Zuerst das Handy unter „Abgleich“ verbinden.",btn:"Abgleich",mail:"E-Mail",pw:"Konto-Passwort (nicht das App-Passwort)",on:"Verbinden",off:"Trennen",ok:"Abgeglichen",wait:"Wird gesendet…",err:"Fehler beim Abgleich",key:"Dieses Gerät hat einen anderen Schlüssel. Websitedaten löschen und „Neues Gerät verbinden“ wählen.",join:"Neues Gerät verbinden",vpw:"App-Passwort oder Wiederherstellungsschlüssel"},
en:{nokey:"No device is connected to this account yet. First connect the phone under “Sync”.",btn:"Sync",mail:"E-mail",pw:"Account password (not the app password)",on:"Connect",off:"Disconnect",ok:"Synced",wait:"Sending…",err:"Sync error",key:"This device has a different key. Clear its site data and choose “Connect new device”.",join:"Connect new device",vpw:"App password or recovery key"}};
const t=k=>TX[lang][k],el=(tag,p={})=>Object.assign(document.createElement(tag),p);
let fbP;
const firebase=()=>fbP||=(async()=>{
  const [a,au,fs]=await Promise.all(["app","auth","firestore"].map(n=>import(V+n+".js")));
  const app=a.initializeApp(window.FIREBASE);
  const db=fs.initializeFirestore(app,{localCache:fs.persistentLocalCache()});
  const auth=au.getAuth(app);await auth.authStateReady();
  return {au,fs,db,auth};
})().catch(e=>{fbP=null;throw e});
function inputs(...labels){
  return labels.map(([k,type])=>{const l=el("label",{textContent:t(k)}),i=el("input",{type,autocomplete:"off"});l.append(i);return [l,i]});
}
// neues Geraet: Konto anmelden, Schluessel holen, mit App-Passwort oeffnen
function joinForm(api){
  const d=el("details");d.append(el("summary",{textContent:t("join")}));
  const [m,p,v]=inputs(["mail","email"],["pw","password"],["vpw","password"]),msg=el("p",{className:"bad"});
  const go=el("button",{textContent:t("on")});
  go.onclick=async()=>{
    go.disabled=true;
    try{
      const {au,fs,db,auth}=await firebase();
      const {user}=await au.signInWithEmailAndPassword(auth,m[1].value,p[1].value);
      const keys=(await fs.getDoc(fs.doc(db,"users",user.uid,"meta","keys"))).data();
      if(!keys){msg.textContent=t("nokey");go.disabled=false;return}
      await api.adopt(keys,v[1].value);location.reload();
    }catch(e){console.error(e);msg.textContent=t("err")+" ["+(e.code||e.message)+"]"}
    go.disabled=false;
  };
  d.append(m[0],p[0],v[0],go,msg);return d;
}
const hash=s=>{let a=0xdeadbeef,b=0x41c6ce57;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677)}
  a=Math.imul(a^(a>>>16),2246822507)^Math.imul(b^(b>>>13),3266489909);b=Math.imul(b^(b>>>16),2246822507)^Math.imul(a^(a>>>13),3266489909);return (4294967296*(2097151&b)+(a>>>0)).toString(36)};
// Kennung eines Datensatzes: Kunde ueber EGN/Ausweis, Eintraege ueber ihren Inhalt (ohne laufende Nummer)
const idOf=(k,x)=>k+"|"+(k==="range-customers"?x.egn||x.doc:hash(JSON.stringify({...x,nr:0})));
function attach(api){
  const {mem}=api,arr=k=>JSON.parse(mem.get(k)||"[]");
  let state=JSON.parse(mem.get("range-sync")||"{}"),conn=null,ready=false,busy=Promise.resolve(),status="",statusEl=el("p");
  let code="",account="";
  const say=(k,e)=>{status=k;if(e)code=e.code||e.message||String(e);statusEl.textContent=k?t(k)+(k==="err"?" ["+code+"]":"")+(account?" · "+account:""):""};
  const items=()=>{const o=new Map();for(const k of ARR)for(const x of arr(k))o.set(idOf(k,x),{k,v:x});for(const k of ONE)if(mem.has(k))o.set(k+"|",{k,v:mem.get(k)});return o};
  // lokale Aenderungen mit Zeit vermerken
  function stamp(){
    const now=items(),time=Date.now();
    for(const [id,{v}] of now){const h=hash(JSON.stringify(v)),s=state[id];if(!s||s.del||s.h!==h)state[id]={h,t:time,p:1}}
    for(const id in state)if(!now.has(id)&&!state[id].del)state[id]={t:time,del:1,p:1};
    mem.set("range-sync",JSON.stringify(state));
  }
  async function push(){
    if(!conn||!ready)return;
    const {fs,db,uid}=conn,now=items();
    for(const id in state){
      const s=state[id];if(!s.p||s.sent===s.t)continue;
      s.sent=s.t;const item=now.get(id),stampT=s.t;
      const box=await api.seal({id,k:id.split("|")[0],v:item?.v,del:!!s.del,t:s.t});
      say("wait");
      fs.setDoc(fs.doc(db,"users",uid,"records",await api.mac(id)),box)
        .then(()=>{if(state[id].t===stampT){delete state[id].p;mem.set("range-sync",JSON.stringify(state));api.persist()}if(!Object.values(state).some(x=>x.p))say("ok")})
        .catch(e=>{console.error(e);delete s.sent;say("err",e)});
    }
    if(!Object.values(state).some(x=>x.p))say("ok");
  }
  async function apply(box){
    const r=await api.open(box),s=state[r.id];
    if(s&&s.t>=r.t)return false;
    if(ARR.includes(r.k)){
      const a=arr(r.k),i=a.findIndex(x=>idOf(r.k,x)===r.id);
      if(r.del){if(i>=0)a.splice(i,1)}else if(i>=0)a[i]=r.v;else a.push(r.v);
      mem.set(r.k,JSON.stringify(a));
    }else if(ONE.includes(r.k)&&!r.del)mem.set(r.k,r.v);
    state[r.id]=r.del?{t:r.t,del:1}:{t:r.t,h:hash(JSON.stringify(r.v))};
    return true;
  }
  // zwei Geraete ohne Netz koennen dieselbe Nummer vergeben haben
  function renumber(){
    const a=arr("range-shots"),used=new Set();let max=Math.max(0,...a.map(x=>x.nr||0));
    [...a].sort((x,y)=>(x.iso+idOf("range-shots",x)).localeCompare(y.iso+idOf("range-shots",y))).forEach(x=>{if(x.nr&&used.has(x.nr))x.nr=++max;used.add(x.nr)});
    mem.set("range-shots",JSON.stringify(a));
  }
  async function connect(){
    const {au,fs,db,auth}=await firebase();if(!auth.currentUser||conn)return;
    account=auth.currentUser.email||"";
    const uid=auth.currentUser.uid,ref=fs.doc(db,"users",uid,"meta","keys"),remote=(await fs.getDoc(ref)).data();
    if(remote&&remote.wr.salt!==api.keys().wr.salt)return say("key");
    if(!remote)await fs.setDoc(ref,api.keys());
    if(!remote||mem.get("range-sync-uid")!==uid){for(const id in state){state[id].p=1;delete state[id].sent}mem.set("range-sync-uid",uid);mem.set("range-sync",JSON.stringify(state));api.persist()}
    conn={fs,db,uid};
    conn.stop=fs.onSnapshot(fs.collection(db,"users",uid,"records"),snap=>{
      busy=busy.then(async()=>{
        let changed=false;
        for(const c of snap.docChanges())if(c.type!=="removed")changed=await apply(c.doc.data())||changed;
        if(changed){renumber();mem.set("range-sync",JSON.stringify(state));stamp();api.persist();drawShoot();render()}
        if(!ready){ready=true;stamp()}
        await push();
      }).catch(e=>{console.error(e);say("err",e)});
    },e=>{console.error(e);say("err",e)});
  }
  api.onWrite(()=>{busy=busy.then(()=>{stamp();return push()}).catch(e=>{console.error(e);say("err",e)})});
  // Bedienfeld
  const d=el("details"),sum=el("summary");d.append(sum);
  const [m,p]=inputs(["mail","email"],["pw","password"]),on=el("button"),off=el("button");
  on.onclick=async()=>{try{const {au,auth}=await firebase();await au.signInWithEmailAndPassword(auth,m[1].value,p[1].value);p[1].value="";await connect()}catch(e){console.error(e);say("err",e)}};
  off.onclick=async()=>{const {au,auth}=await firebase();conn?.stop();conn=null;ready=false;await au.signOut(auth);say("")};
  d.append(m[0],p[0],on,off,statusEl);document.querySelector("nav").before(d);
  const label=()=>{sum.textContent=t("btn");m[0].firstChild.textContent=t("mail");p[0].firstChild.textContent=t("pw");on.textContent=t("on");off.textContent=t("off");say(status)};
  label();new MutationObserver(label).observe(document.documentElement,{attributeFilter:["lang"]});
  stamp();connect().catch(e=>{console.error(e);say("err",e)});
  addEventListener("online",()=>connect().catch(console.error));
}
window.Sync={attach,joinForm};
})();
