// Kundenkartei: vorerst unverschluesselt nur auf diesem Geraet, daher nur Testdaten
Object.assign(T.bg,{fileF:"Лице: от файл",fileB:"Гръб: от файл",search:"Търсене на клиент (име или ЕГН)",save:"Запази клиента",saved:"Записано",known:"Вече е регистриран, данните са заредени",need:"Липсва ЕГН или № на документа"});
Object.assign(T.de,{fileF:"Vorderseite aus Datei",fileB:"Rückseite aus Datei",search:"Kunde suchen (Name oder EGN)",save:"Kunde speichern",saved:"Gespeichert",known:"Bereits erfasst, Daten geladen",need:"EGN oder Ausweisnummer fehlt"});
Object.assign(T.en,{fileF:"Front from file",fileB:"Back from file",search:"Find customer (name or EGN)",save:"Save customer",saved:"Saved",known:"Already registered, data loaded",need:"EGN or document number missing"});
let note="",skipSaved=false;
const load=()=>{try{return JSON.parse(localStorage.getItem("range-customers"))||[]}catch{return []}};
const same=(c,egn,doc)=>(egn&&c.egn===egn)||(doc&&c.doc===doc);
function showNote(k){note=k;const e=$("note");e.dataset.t=k;e.textContent=k?T[lang][k]:"";}

/* Dirty State (Unsaved Changes) Tracking */
let savedStateStr="";
let isDirty=false;

function getCustomerSnapshot(){
  const fieldsData=Object.fromEntries(FIELDS.map(k=>[k,$(k)?.value?.trim()||""]));
  const weaponsData=(typeof weapons!=="undefined"?weapons:[]).map(w=>({short:!!w.short,make:(w.make||"").trim(),caliber:(w.caliber||"").trim(),serial:(w.serial||"").trim()}));
  const lockedData=[...(typeof locked!=="undefined"?locked:[])].sort();
  return JSON.stringify({fields:fieldsData,weapons:weaponsData,locked:lockedData});
}

function snapshotSavedState(){
  savedStateStr=getCustomerSnapshot();
  updateDirtyState(false);
}

function updateDirtyState(forceState){
  if(typeof forceState==="boolean"){
    isDirty=forceState;
  }else{
    const current=getCustomerSnapshot();
    const emptySnap=JSON.stringify({
      fields:Object.fromEntries(FIELDS.map(k=>[k,""])),
      weapons:[],
      locked:[]
    });
    isDirty=(current!==savedStateStr)&&(current!==emptySnap||savedStateStr!==emptySnap);
  }

  const saveBtn=$("save");
  const floatWrap=$("floatSaveWrap");
  const floatBtn=$("floatSave");

  if(saveBtn){
    saveBtn.classList.toggle("dirty",isDirty);
  }
  if(floatWrap&&floatBtn){
    const isKundenTab=!$("kunden")?.hidden;
    floatWrap.classList.toggle("hidden",!isDirty||!isKundenTab);
    floatBtn.textContent=saveBtn?.textContent||(T[lang]?.save||"Save");
  }
}

// gespeicherte (geprueft) Werte gelten; neue Ausweisdaten aus dem Scan bleiben
function fill(c,scanned){
  if(!scanned)locked.clear();
  for(const k of FIELDS){
    const fresh=scanned&&["doc","expiry","permit","permitBy","permitValid","idIssued","idIssuer","permitDate"].includes(k)&&$(k).value;
    if(!fresh)set(k,c[k]||"");
  }
  if(!scanned||!weapons.length){weapons=(c.weapons||[]).map(w=>({...w}));drawWeapons();}
  (c.locked||[]).forEach(k=>locked.add(k));
  if($("cust"))$("cust").open=true;
  showNote("known");Object.assign(T.bg,{reset:"Нов клиент"});Object.assign(T.de,{reset:"Neuer Kunde"});Object.assign(T.en,{reset:"New customer"});
  render();
  if(!scanned)snapshotSavedState();
  else updateDirtyState();
}
function lookup(){
  if(skipSaved)return;
  const c=load().find(c=>same(c,$("egn").value,$("doc").value));
  if(c)fill(c,true);else showNote("");
}
$("save").onclick=()=>{
  const c=Object.fromEntries(FIELDS.map(k=>[k,$(k).value.trim()]));
  c.weapons=weapons;c.locked=[...locked];
  if(!c.egn&&!c.doc)return showNote("need");
  const all=load(),i=all.findIndex(o=>same(o,c.egn,c.doc));
  i<0?all.push(c):all[i]=c;
  try{localStorage.setItem("range-customers",JSON.stringify(all));skipSaved=false;showNote("saved");snapshotSavedState();}catch(e){console.error(e);showNote("fail")}
};
$("search").oninput=()=>{
  const q=$("search").value.trim().toLowerCase(),box=$("hits");box.textContent="";
  if(q.length<2)return;
  for(const c of load().filter(c=>`${c.last} ${c.first} ${c.middle} ${c.egn}`.toLowerCase().includes(q)).slice(0,5)){
    const b=document.createElement("button");
    b.type="button";
    b.textContent=`${c.last} ${c.first} · …${c.egn.slice(-4)}`;
    const selectCust=(e)=>{
      if(e)e.preventDefault();
      locked.clear();
      fill(c);
      box.textContent="";
      $("search").value="";
    };
    b.onmousedown=selectCust;
    b.onclick=selectCust;
    box.append(b);
  }
};
$("reset").addEventListener("click",()=>{skipSaved=false;showNote("");$("search").value="";$("hits").textContent="";snapshotSavedState();});
for(const [id,s] of [["fileF","front"],["fileB","back"],["permitF","permit"],["annexF","annex"]])
  $(id).onchange=e=>{const f=e.target.files[0];e.target.value="";if(f&&!$("front").disabled)read(s,f)};
Object.assign(T.bg,{reset:"Нов клиент"});Object.assign(T.de,{reset:"Neuer Kunde"});Object.assign(T.en,{reset:"New customer"});

FIELDS.forEach(k=>{
  const el=$(k);
  if(el){
    el.addEventListener("input",()=>updateDirtyState());
    el.addEventListener("change",()=>updateDirtyState());
  }
});
if($("floatSave"))$("floatSave").onclick=()=>$("save")?.click();

render();
snapshotSavedState();
