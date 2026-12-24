Object.assign(T.bg,{shoot:"Стрелба",sell:"Продажба",weapon:"Оръжие",rounds:"Брой патрони",enter:"Впиши",stock:"Наличност",police:"Списък за полицията (CSV)",undo:"Отмени последния запис",done2:"Вписано",miss:"Липсва име, оръжие или брой",redo:"Изчисти и прочети от по-добър източник",permitDate:"Разрешението е от дата",idG:"Лична карта",permG:"Разрешение"});
Object.assign(T.de,{shoot:"Schießen",sell:"Verkaufen",weapon:"Waffe",rounds:"Patronen",enter:"Eintragen",stock:"Lagerbestand",police:"Polizeiliste (CSV)",undo:"Letzten Eintrag zurücknehmen",done2:"Eingetragen",miss:"Name, Waffe oder Anzahl fehlt",redo:"Leeren und aus besserer Quelle neu lesen",permitDate:"Genehmigung vom",idG:"Personalausweis",permG:"Genehmigung"});
Object.assign(T.en,{shoot:"Shooting",sell:"Sell",weapon:"Weapon",rounds:"Rounds",enter:"Enter",stock:"Stock",police:"Police list (CSV)",undo:"Undo last entry",done2:"Entered",miss:"Name, weapon or number missing",redo:"Clear and re-read from a better source",permitDate:"Permit dated",idG:"ID card",permG:"Permit"});
const store=(k,v)=>{if(v!==undefined)localStorage.setItem(k,JSON.stringify(v));else try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
const cal=c=>c.toUpperCase().replace(/Х/g,"X").replace(/\s/g,"");
function drawShoot(){
  const sel=$("wsel"),old=sel.value;sel.textContent="";
  weapons.forEach((w,i)=>sel.add(new Option(`${w.make||"?"} · ${w.caliber||"?"} · ${w.serial||"?"}`,i)));
  if(old&&old<weapons.length)sel.value=old;
  const stock=store("range-stock")||{},box=$("stock");box.textContent="";
  for(const c of new Set([...Object.keys(stock),...weapons.filter(w=>w.caliber).map(w=>cal(w.caliber))])){
    const l=document.createElement("label"),i=document.createElement("input");
    l.textContent=c;i.type="number";i.value=stock[c]??"";
    i.onchange=()=>{const s=store("range-stock")||{};s[c]=Number(i.value);store("range-stock",s)};
    l.append(i);box.append(l);
  }
}
const msg=k=>{$("shootMsg").dataset.t=k;$("shootMsg").textContent=T[lang][k]};
$("wsel").onfocus=drawShoot;
function book(sale){
  const w=weapons[$("wsel").value],n=Number($("rounds").value);
  if(!w?.caliber||!$("last").value||!(n>0))return msg("miss");
  const e=Object.fromEntries(FIELDS.map(k=>[k,$(k).value]));
  Object.assign(e,{date:new Date().toLocaleDateString("bg-BG").replace(/\s*г\./,""),month:new Date().toISOString().slice(0,7),weapon:w.make,serial:w.serial,caliber:cal(w.caliber),short:w.short,rounds:n,sale});
  const stock=store("range-stock")||{};
  if(e.caliber in stock){stock[e.caliber]-=n;e.booked=true;store("range-stock",stock)}
  store("range-shots",[...(store("range-shots")||[]),e]);
  drawShoot();msg("done2");
}
$("enter").onclick=()=>book(false);
$("sell").onclick=()=>book(true);
$("undo").onclick=()=>{
  const all=store("range-shots")||[],e=all.pop();if(!e)return;
  const stock=store("range-stock")||{};
  if(e.booked){stock[e.caliber]+=e.rounds;store("range-stock",stock)}
  store("range-shots",all);drawShoot();$("shootMsg").textContent=`↶ ${e.last} · ${e.rounds}`;delete $("shootMsg").dataset.t;
};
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
$("redo").onclick=e=>{e.preventDefault();$("reset").click();skipSaved=true};
drawShoot();render();
