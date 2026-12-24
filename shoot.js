Object.assign(T.bg,{shoot:"Стрелба",scan:"Сканиране",cust:"Данни за клиента",nobody:"Няма избран клиент",p_kunden:"Клиенти",p_schiessen:"Стрелбище",p_verkauf:"Продажба",p_lager:"Склад",p_listen:"Списъци",sell:"Продажба",weapon:"Оръжие",rounds:"Брой патрони",enter:"Впиши",stock:"Наличност",police:"Списък за полицията (CSV)",undo:"Отмени последния запис",done2:"Вписано",miss:"Липсва име, оръжие или брой",redo:"Изчисти и прочети от по-добър източник",permitDate:"Разрешението е от дата",idG:"Лична карта",permG:"Разрешение"});
Object.assign(T.de,{shoot:"Schießen",scan:"Scannen",cust:"Kundendaten",nobody:"Kein Kunde gewählt",p_kunden:"Kunden",p_schiessen:"Schießstand",p_verkauf:"Verkauf",p_lager:"Lager",p_listen:"Listen",sell:"Verkaufen",weapon:"Waffe",rounds:"Patronen",enter:"Eintragen",stock:"Lagerbestand",police:"Polizeiliste (CSV)",undo:"Letzten Eintrag zurücknehmen",done2:"Eingetragen",miss:"Name, Waffe oder Anzahl fehlt",redo:"Leeren und aus besserer Quelle neu lesen",permitDate:"Genehmigung vom",idG:"Personalausweis",permG:"Genehmigung"});
Object.assign(T.en,{shoot:"Shooting",scan:"Scan",cust:"Customer data",nobody:"No customer selected",p_kunden:"Customers",p_schiessen:"Range",p_verkauf:"Sales",p_lager:"Stock",p_listen:"Lists",sell:"Sell",weapon:"Weapon",rounds:"Rounds",enter:"Enter",stock:"Stock",police:"Police list (CSV)",undo:"Undo last entry",done2:"Entered",miss:"Name, weapon or number missing",redo:"Clear and re-read from a better source",permitDate:"Permit dated",idG:"ID card",permG:"Permit"});
const store=(k,v)=>{if(v!==undefined)localStorage.setItem(k,JSON.stringify(v));else try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
const cal=c=>c.toUpperCase().replace(/Х/g,"X").replace(/\s/g,"");
function drawShoot(){
  for(const [id,av] of [["wsel","avail"],["wsel2","avail2"]]){
    const sel=$(id),old=sel.value;sel.textContent="";
    weapons.forEach((w,i)=>sel.add(new Option(`${w.make||"?"} · ${w.caliber||"?"} · ${w.serial||"?"}`,i)));
    if(old&&old<weapons.length)sel.value=old;
    const c=weapons[sel.value]?.caliber,n=c&&(store("range-stock")||{})[cal(c)];
    $(av).textContent=c?`${T[lang].stock} ${cal(c)}: ${n??"?"}`:"";
  }
  const log=$("log");log.textContent="";
  for(const e of (store("range-shots")||[]).slice(-30).reverse()){
    const p=document.createElement("p");
    p.textContent=`${e.date} · ${e.last} ${e.first} · ${T[lang][e.sale?"sell":"shoot"]} · ${e.weapon} · ${e.caliber} · ${e.rounds}`;
    log.append(p);
  }
  const stock=store("range-stock")||{},box=$("stock");box.textContent="";
  for(const c of new Set([...Object.keys(stock),...weapons.filter(w=>w.caliber).map(w=>cal(w.caliber))])){
    const l=document.createElement("label"),i=document.createElement("input");
    l.textContent=c;i.type="number";i.value=stock[c]??"";
    i.onchange=()=>{const s=store("range-stock")||{};s[c]=Number(i.value);store("range-stock",s)};
    l.append(i);box.append(l);
  }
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
  const out=sale?"sellMsg":"shootMsg",w=weapons[$(sale?"wsel2":"wsel").value],n=Number($(sale?"qty":"rounds").value);
  if(!w?.caliber||!$("last").value||!(n>0))return msg("miss",out);
  const e=Object.fromEntries(FIELDS.map(k=>[k,$(k).value]));
  Object.assign(e,{date:new Date().toLocaleDateString("bg-BG").replace(/\s*г\./,""),month:new Date().toISOString().slice(0,7),weapon:w.make,serial:w.serial,caliber:cal(w.caliber),short:w.short,rounds:n,sale});
  const stock=store("range-stock")||{};
  if(e.caliber in stock){stock[e.caliber]-=n;e.booked=true;store("range-stock",stock)}
  store("range-shots",[...(store("range-shots")||[]),e]);
  drawShoot();msg("done2",out);
}
$("enter").onclick=()=>book(false);
$("sell").onclick=()=>book(true);
$("undo").onclick=()=>{
  const all=store("range-shots")||[],e=all.pop();if(!e)return;
  const stock=store("range-stock")||{};
  if(e.booked){stock[e.caliber]+=e.rounds;store("range-stock",stock)}
  store("range-shots",all);drawShoot();};
$("police").onclick=()=>{
  const month=new Date().toISOString().slice(0,7);
  const head=["Дата","Име","Презиме","Фамилия","ЕГН","Адрес","№ разрешение","Оръжие","Фабричен №","Калибър","Патрони"];
  const rows=(store("range-shots")||[]).filter(e=>e.short&&!e.sale&&e.month===month).map(e=>[e.date,e.first,e.middle,e.last,e.egn,e.address,e.permit,e.weapon,e.serial,e.caliber,e.rounds]);
  // ="..." haelt fuehrende Nullen in Excel
  const cell=(v,i)=>i===4||i===6||i===8?`="${String(v).replace(/"/g,"")}"`:`"${String(v).replace(/^[=+@-]/,"'$&").replace(/"/g,'""')}"`;
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob(["\ufeff"+[head,...rows].map((r,n)=>r.map(n?cell:v=>v).join(";")).join("\r\n")],{type:"text/csv"}));
  a.download=`politsia-${month}.csv`;a.click();
};
drawShoot();route();render();
