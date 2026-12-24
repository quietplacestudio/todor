Object.assign(T.bg,{shoot:"Стрелба",scan:"Сканиране",cust:"Данни за клиента",nobody:"Няма избран клиент",p_kunden:"Клиенти",p_schiessen:"Стрелбище",p_verkauf:"Продажба",p_lager:"Склад",p_listen:"Списъци",sell:"Продажба",weapon:"Оръжие",rounds:"Брой патрони",enter:"Впиши",stock:"Наличност",police:"Списък за полицията (CSV)",undo:"Отмени последния запис",done2:"Вписано",miss:"Липсва име, оръжие или брой",redo:"Изчисти и прочети от по-добър източник",permitDate:"Разрешението е от дата",idG:"Лична карта",permG:"Разрешение"});
Object.assign(T.de,{shoot:"Schießen",scan:"Scannen",cust:"Kundendaten",nobody:"Kein Kunde gewählt",p_kunden:"Kunden",p_schiessen:"Schießstand",p_verkauf:"Verkauf",p_lager:"Lager",p_listen:"Listen",sell:"Verkaufen",weapon:"Waffe",rounds:"Patronen",enter:"Eintragen",stock:"Lagerbestand",police:"Polizeiliste (CSV)",undo:"Letzten Eintrag zurücknehmen",done2:"Eingetragen",miss:"Name, Waffe oder Anzahl fehlt",redo:"Leeren und aus besserer Quelle neu lesen",permitDate:"Genehmigung vom",idG:"Personalausweis",permG:"Genehmigung"});
Object.assign(T.en,{shoot:"Shooting",scan:"Scan",cust:"Customer data",nobody:"No customer selected",p_kunden:"Customers",p_schiessen:"Range",p_verkauf:"Sales",p_lager:"Stock",p_listen:"Lists",sell:"Sell",weapon:"Weapon",rounds:"Rounds",enter:"Enter",stock:"Stock",police:"Police list (CSV)",undo:"Undo last entry",done2:"Entered",miss:"Name, weapon or number missing",redo:"Clear and re-read from a better source",permitDate:"Permit dated",idG:"ID card",permG:"Permit"});
const TX={
bg:{own:"Оръжия на стрелбището",arrival:"Приход на боеприпаси",date:"Дата",supplier:"Доставчик",inPermit:"№ на разрешение за доставка",office:"РУ / служба",addIn:"Впиши прихода",addOwn:"Добави оръжие",calList:"Списък с калибри (по един на ред)",month:"Месец",rangeBook:"Дневник на стрелбището (CSV)",ammoBook:"Книга за боеприпаси (CSV)",eik:"ЕИК на фирмата",kindText:"Текст за вид оръжие",unknown:"не е в списъка",police:"Отчет за полицията (Excel)",gaps:"Изтеглено, но липсват данни в записи №"},
de:{own:"Leihwaffen des Schießstands",arrival:"Zugang Munition",date:"Datum",supplier:"Lieferant",inPermit:"Genehmigung der Lieferung",office:"Dienststelle",addIn:"Zugang eintragen",addOwn:"Waffe hinzufügen",calList:"Kaliberliste (eins pro Zeile)",month:"Monat",rangeBook:"Schießstandbuch (CSV)",ammoBook:"Munitionsbuch (CSV)",eik:"Firmennummer (ЕИК)",kindText:"Text zur Waffenart",unknown:"nicht in der Liste",police:"Polizeirapport (Excel)",gaps:"Heruntergeladen, aber Angaben fehlen bei Eintrag"},
en:{own:"Range rental weapons",arrival:"Ammunition received",date:"Date",supplier:"Supplier",inPermit:"Delivery permit",office:"Police office",addIn:"Enter receipt",addOwn:"Add weapon",calList:"Calibre list (one per line)",month:"Month",rangeBook:"Range book (CSV)",ammoBook:"Ammunition book (CSV)",eik:"Company ID (ЕИК)",kindText:"Weapon type text",unknown:"not in the list",police:"Police report (Excel)",gaps:"Downloaded, but data is missing in entry"}};
for(const l in TX)Object.assign(T[l],TX[l]);
const store=(k,v)=>{if(v!==undefined)localStorage.setItem(k,JSON.stringify(v));else try{return JSON.parse(localStorage.getItem(k))}catch{return null}};

// Kaliber: verschiedene Schreibweisen zaehlen als dasselbe
// Schreibweise wie in der Vorlage (kyrillisches Х)
const CALS=["9Х19","9Х18","9Х17","7.65","6.35","7,62Х25","22 LR","357 MAGNUM","38 SPECIAL","40 SW","45 ACP","44 MAGNUM","12","16","20","7.62Х39","223","308 WINCHESTER","30-06"];
function calKey(c){
  return String(c||"").toUpperCase().replace(/Х/g,"X").replace(/[\s.,]/g,"")
    .replace("MAGNUM","MAG").replace("REMINGTON","REM").replace("SPECIAL","SPEC")
    .replace(/^22L[RК]$/,"22LR").replace(/^9(MM)?(PARA|LUGER|PARABELLUM)$/,"9X19")
    .replace(/^(380ACP|380AUTO|9KURZ)$/,"9X17").replace(/^765X17$/,"765");
}
const calList=()=>store("range-cals")||CALS;
const cal=c=>calList().find(x=>calKey(x)===calKey(c))||String(c||"").trim();

const day=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const bgDate=iso=>iso.split("-").reverse().join(".");
const isoOf=e=>e.iso||e.date.split(".").reverse().join("-");
const shots=()=>store("range-shots")||[];
// alter Lagerbestand wird einmalig zum Anfangsbestand
function moves(){
  let m=store("range-moves");
  if(m)return m;
  const old=store("range-stock")||{},all=shots();
  m=Object.entries(old).map(([c,q])=>({iso:all[0]?isoOf(all[0]):day(new Date()),caliber:cal(c),supplier:"Начална наличност",qty:q+all.filter(e=>e.booked&&calKey(e.caliber)===calKey(c)).reduce((a,e)=>a+e.rounds,0)}));
  store("range-moves",m);
  return m;
}
// Zu- und Abgaenge in Datumsfolge mit laufendem Bestand je Kaliber
function ledger(){
  const rows=[
    ...moves().map(m=>({iso:m.iso,caliber:cal(m.caliber),in:m.qty,out:0,doc:[m.supplier,m.permit,m.office].filter(Boolean).join(", ")})),
    ...shots().map(e=>({iso:isoOf(e),caliber:cal(e.caliber),in:0,out:e.rounds,doc:`${e.sale?"Продажба":"Стрелба"}: ${e.last} ${e.first}`}))
  ].sort((a,b)=>a.iso.localeCompare(b.iso)||b.in-a.in);
  const sum={};
  for(const r of rows){const k=calKey(r.caliber);sum[k]=(sum[k]||0)+r.in-r.out;r.balance=sum[k];}
  return rows;
}
const balance=c=>ledger().filter(r=>calKey(r.caliber)===calKey(c)).pop()?.balance;
const own=()=>store("range-own")||[];
const guns=()=>[...weapons,...own().map(w=>({...w,rental:true}))];
const label=w=>`${w.rental?"От стрелбище: ":""}${w.make||"?"} · ${w.caliber||"?"} · ${w.serial||"?"}`;

function drawShoot(){
  const list=guns();
  for(const [id,av] of [["wsel","avail"],["wsel2","avail2"]]){
    const sel=$(id),old=sel.value;sel.textContent="";
    list.forEach((w,i)=>sel.add(new Option(label(w),i)));
    if(old&&old<list.length)sel.value=old;
    const c=list[sel.value]?.caliber;
    $(av).textContent=c?`${T[lang].stock} ${cal(c)}: ${balance(c)??"?"}${calList().includes(cal(c))?"":" ("+T[lang].unknown+")"}`:"";
  }
  const log=$("log");log.textContent="";
  for(const e of shots().slice(-30).reverse()){
    const p=document.createElement("p");
    p.textContent=`${e.date} · ${e.last} ${e.first} · ${T[lang][e.sale?"sell":"shoot"]} · ${e.weapon} · ${e.caliber} · ${e.rounds}`;
    log.append(p);
  }
  const rows=ledger(),box=$("stock");box.textContent="";
  for(const c of new Set([...calList(),...rows.map(r=>r.caliber)])){
    const n=rows.filter(r=>calKey(r.caliber)===calKey(c)).pop()?.balance;
    if(n===undefined)continue;
    const p=document.createElement("p");p.textContent=`${c}: ${n}`;if(n<0)p.className="bad";box.append(p);
  }
  for(const id of ["mCal","oCal"]){
    const sel=$(id),old=sel.value;sel.textContent="";
    calList().forEach(c=>sel.add(new Option(c,c)));
    if(calList().includes(old))sel.value=old;
  }
  const mine=$("ownList");mine.textContent="";
  own().forEach((w,i)=>{
    const b=document.createElement("button");b.textContent=`✕ ${w.make} · ${w.caliber} · ${w.serial}`;
    b.onclick=()=>{const a=own();a.splice(i,1);store("range-own",a);drawShoot()};mine.append(b);
  });
}
const msg=(k,id="shootMsg")=>{$(id).dataset.t=k;$(id).textContent=T[lang][k]};
$("wsel").onchange=$("wsel2").onchange=drawShoot;
function route(){
  const page=$(location.hash.slice(1))?.tagName==="SECTION"?location.hash.slice(1):"kunden";
  document.querySelectorAll("section").forEach(e=>e.hidden=e.id!==page);
  document.querySelectorAll("nav a").forEach(a=>a.classList.toggle("on",a.hash==="#"+page));
  drawShoot();
}
addEventListener("hashchange",route);
function book(sale){
  const out=sale?"sellMsg":"shootMsg",w=guns()[$(sale?"wsel2":"wsel").value],n=Number($(sale?"qty":"rounds").value);
  if(!w?.caliber||!$("last").value||!(n>0))return msg("miss",out);
  const e=Object.fromEntries(FIELDS.map(k=>[k,$(k).value])),iso=day(new Date()),all=shots();
  Object.assign(e,{iso,date:bgDate(iso),nr:sale?"":Math.max(0,...all.map(x=>x.nr||0))+1,weapon:w.make,serial:w.serial,caliber:cal(w.caliber),short:!!w.short,rental:!!w.rental,rounds:n,sale});
  moves(); // Anfangsbestand vor dem ersten neuen Eintrag uebernehmen
  store("range-shots",[...all,e]);
  drawShoot();msg("done2",out);
}
$("enter").onclick=()=>book(false);
$("sell").onclick=()=>book(true);
$("undo").onclick=()=>{const all=shots();if(!all.pop())return;moves();store("range-shots",all);drawShoot();};

$("addIn").onclick=()=>{
  const qty=Number($("mQty").value);
  if(!(qty>0)||!$("mDate").value||!$("mSup").value.trim())return msg("miss","inMsg");
  store("range-moves",[...moves(),{iso:$("mDate").value,caliber:$("mCal").value,qty,supplier:$("mSup").value.trim(),permit:$("mPermit").value.trim(),office:$("mOffice").value.trim()}]);
  $("mQty").value="";drawShoot();msg("done2","inMsg");
};
$("addOwn").onclick=()=>{
  const w={make:$("oMake").value.trim(),serial:$("oSerial").value.trim(),caliber:$("oCal").value,short:$("oShort").checked};
  if(!w.make||!w.serial)return;
  store("range-own",[...own(),w]);$("oMake").value=$("oSerial").value="";drawShoot();
};
$("cals").value=calList().join("\n");
$("cals").onchange=()=>{
  const list=$("cals").value.split("\n").map(c=>c.trim()).filter(Boolean);
  store("range-cals",list.length?list:CALS);$("cals").value=calList().join("\n");drawShoot();
};
for(const [id,key,std] of [["eik","range-eik",""],["kindText","range-kind2","КЪСОЦЕВНО ОГНЕСТРЕЛНО ОРЪЖИЕ (ПИСТОЛЕТ,РЕВОЛВЕР)С ДЪЛЖИНА НА ЦЕВТА ДО 30 СМ."]]){
  $(id).value=store(key)??std;$(id).onchange=()=>store(key,$(id).value.trim());
}
$("month").value=day(new Date()).slice(0,7);
// nur der Ort, ohne "гр." / "с.", wie in der Vorlage
function place(a){
  const m=String(a||"").match(/(?:^|[\s,])(?:гр|с)\.\s*(.+?)(?=\s*(?:,|$|(?:ул|бул|ж\.?\s?к|кв|пл)\.))/i);
  return m?title(m[1]):"";
}
const title=v=>String(v||"").toLowerCase().replace(/(^|[\s-])(\p{L})/gu,(m,a,b)=>a+b.toUpperCase());
// Zellen, die Excel als Text behandeln muss, stehen als {text:...}
const txt=v=>({text:v});
const cell=v=>typeof v==="object"&&v?`="${String(v.text??"").replace(/"/g,"")}"`:`"${String(v??"").replace(/^[=+@]|^-(?!\d)/,"'$&").replace(/"/g,'""')}"`;
const names=e=>[e.first,e.middle,e.last].filter(Boolean).join(" ");
const inMonth=e=>isoOf(e).startsWith($("month").value);
// Datum fuer Excel: Mitternacht UTC, damit kein Tag verrutscht
const xlDate=v=>{const m=String(v||"").match(/^(\d\d)\.(\d\d)\.(\d{4})$/);return m?new Date(Date.UTC(m[3],m[2]-1,m[1])):v||null};
const foreign=e=>validLNC(e.egn)&&!validEGN(e.egn);
// Spalten A bis Q der Vorlage, Blatt "Лист1"
function policeRow(e){
  const f=foreign(e),only=v=>f&&v?v:null;
  return [$("eik").value.trim(),xlDate(e.date),place(e.address),title(e.first),title(e.middle),title(e.last),String(e.egn||""),
    only(xlDate(e.birth)),only(e.doc),only(xlDate(e.idIssued)),only(xlDate(e.expiry)),only(e.idIssuer),only(e.nationality),
    $("kindText").value.trim(),e.rental?"От стрелбище":String(e.serial||""),e.caliber,e.rounds];
}
const policeEntries=()=>shots().filter(e=>e.short&&!e.sale&&inMonth(e)).sort((a,b)=>isoOf(a).localeCompare(isoOf(b)));
// Pflichtspalten; Vatersname kann bei Auslaendern fehlen
function missing(e){
  const r=policeRow(e),need=[0,1,2,3,5,6,13,14,15,16,...(foreign(e)?[7,8,9,10,11,12]:[4])];
  return need.some(i=>r[i]===null||r[i]==="");
}
async function policeBook(template){
  const wb=new ExcelJS.Workbook();await wb.xlsx.load(template);
  const ws=wb.getWorksheet("Лист1"),first=5,cols=17;
  const style=Array.from({length:cols},(_,i)=>ws.getRow(first).getCell(i+1).style);
  policeEntries().forEach((e,n)=>{
    const row=ws.getRow(first+n);
    policeRow(e).forEach((v,i)=>{
      const c=row.getCell(i+1);c.style={...style[i]};c.value=v;
      if(v instanceof Date)c.numFmt="dd.mm.yyyy";
      if(i===0||i===6||i===14)c.numFmt="@";
    });
  });
  return wb.xlsx.writeBuffer();
}
function download(name,data,type){
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click();
}
function csv(name,rows){
  download(`${name}-${$("month").value}.csv`,"\ufeff"+rows.map(r=>r.map(cell).join(";")).join("\r\n"),"text/csv");
}
const rangeRows=()=>[["№","Дата","Три имена","ЕГН / ЛНЧ","Оръжие","Фабричен №","Калибър","Патрони","Подпис"],
  ...shots().filter(e=>!e.sale&&inMonth(e)).map(e=>[e.nr||"",e.date,names(e),txt(e.egn),(e.rental?"От стрелбище: ":"")+e.weapon,txt(e.serial),e.caliber,e.rounds,""])];
const ammoRows=()=>[["Дата","Калибър","Приход","Разход","Наличност","Основание"],
  ...ledger().filter(inMonth).map(r=>[bgDate(r.iso),r.caliber,r.in||"",r.out||"",r.balance,r.doc])];
$("police").onclick=async()=>{
  try{
    const res=await fetch("vorlage.xlsx");if(!res.ok)throw new Error("vorlage.xlsx "+res.status);
    const [y,m]=$("month").value.split("-");
    download(`Стрелбище_${m}.${y.slice(2)}.xlsx`,await policeBook(await res.arrayBuffer()),"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    const bad=policeEntries().filter(missing).map(e=>e.nr);
    $("listMsg").textContent=bad.length?`${T[lang].gaps} ${bad.join(", ")}`:"";
  }catch(err){console.error(err);$("listMsg").textContent=T[lang].fail;}
};
$("rangeBook").onclick=()=>csv("strelbishte",rangeRows());
$("ammoBook").onclick=()=>csv("boepripasi",ammoRows());
$("mDate").value=day(new Date());
drawShoot();route();render();
