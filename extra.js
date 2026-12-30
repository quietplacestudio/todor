// Kunde loeschen, Sicherungs-Erinnerung, Anleitung
Object.assign(T.bg,{delC:"Изтрий клиента",delQ:"Да се изтрие ли този клиент? Записите в дневниците остават.",remind:"Направете резервно копие!",help:"Помощ"});
Object.assign(T.de,{delC:"Kunde löschen",delQ:"Diesen Kunden löschen? Einträge in den Büchern bleiben erhalten.",remind:"Bitte Sicherung herunterladen!",help:"Anleitung"});
Object.assign(T.en,{delC:"Delete customer",delQ:"Delete this customer? Register entries are kept.",remind:"Please download a backup!",help:"Guide"});
$("save").insertAdjacentHTML("afterend",'<button type="button" id="delC" data-t="delC"></button>');
$("delC").onclick=()=>{
  const all=load(),egn=$("egn").value,doc=$("doc").value,i=all.findIndex(c=>same(c,egn,doc));
  if(i<0||!confirm(`${T[lang].delQ}\n${all[i].last} ${all[i].first}`))return;
  all.splice(i,1);localStorage.setItem("range-customers",JSON.stringify(all));$("reset").click();
};
const nav=document.querySelector("nav");
nav.insertAdjacentHTML("beforebegin",'<p id="remind" class="bad" data-t="remind" hidden></p><a href="help.html" target="_blank" data-t="help"></a>');
const remind=()=>{const last=Number(localStorage.getItem("range-backup")||0);$("remind").hidden=!load().length||Date.now()-last<7*864e5};
// der Sicherungsknopf entsteht erst nach diesem Skript
document.addEventListener("click",e=>{if(e.target.dataset?.t==="vBackup"){localStorage.setItem("range-backup",String(Date.now()));remind()}});
addEventListener("hashchange",remind);remind();render();

// Einheitliche Knoepfe in den Einstellungen
document.head.insertAdjacentHTML("beforeend",`<style>.app-set{display:flex;flex-wrap:wrap;gap:.5rem;width:100%}
.app-set>button,.app-set>a,.app-set>details,.app-set summary{flex:1 1 100%}
.app-set button,.app-set a,.app-set summary{font:inherit;font-weight:700;text-align:center;min-height:2.9rem;padding:.6rem;border:2px solid #1e40af;border-radius:.6rem;background:#fff;color:#1e40af;text-decoration:none;box-shadow:none}
.app-set details{padding:0;border:0;background:none}.app-set details input{width:100%}.app-set details button{width:100%;margin-top:.4rem}
#busy{position:fixed;inset:0;z-index:4000;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55)}
#busy[hidden]{display:none}#busy div{background:#c40000;color:#fff;font-size:1.8rem;font-weight:700;padding:1.5rem 2.5rem;border-radius:1rem;text-align:center;animation:pulse 1.1s ease-in-out infinite}
@keyframes pulse{50%{opacity:.45;transform:scale(1.06)}}</style>`);
// rotes "Bitte warten", solange gelesen wird (die Fotoknoepfe sind dann gesperrt)
document.body.insertAdjacentHTML("beforeend",'<div id="busy" role="alert" hidden><div></div></div>');
new MutationObserver(()=>{
  $("busy").firstChild.textContent={bg:"Моля, изчакайте…",de:"Bitte warten…",en:"Please wait…"}[lang];
  $("busy").hidden=!$("front").disabled;
}).observe($("front"),{attributeFilter:["disabled"]});
// neue Kaliber beim Speichern eines Kunden in die Liste aufnehmen
$("save").addEventListener("click",()=>weapons.forEach(w=>addCal(w.caliber)));

// Eintraege des gewaehlten Monats: ansehen, Anzahl/Datum aendern, loeschen
Object.assign(T.bg,{entries:"Записи за месеца",more:"Покажи още",delE:"Да се изтрие ли записът?",qtyQ:"Брой",dateQ:"Дата (ДД.ММ.ГГГГ)",incoming:"Доставка",edit:"Промени"});
Object.assign(T.de,{entries:"Einträge des Monats",more:"Mehr anzeigen",delE:"Diesen Eintrag löschen?",qtyQ:"Anzahl",dateQ:"Datum (TT.MM.JJJJ)",incoming:"Zugang",edit:"Ändern"});
Object.assign(T.en,{entries:"Entries of the month",more:"Show more",delE:"Delete this entry?",qtyQ:"Quantity",dateQ:"Date (DD.MM.YYYY)",incoming:"Delivery",edit:"Edit"});
let logLimit=20;
$("log").insertAdjacentHTML("beforebegin",'<details id="logBox"><summary></summary></details>');
$("logBox").append($("log"));
document.head.insertAdjacentHTML("beforeend",'<style>#log .entry{border-bottom:2px solid #cbd5e1;padding:.4rem 0}#log .entry img{height:32px;border:1px solid #000;background:#fff;margin-right:.4rem}#log .entry div{display:flex;gap:.5rem}#log .entry button{flex:1}</style>');
function change(key,index,remove){
  const list=key==="range-shots"?shots():moves(),e=list[index],qty=key==="range-shots"?"rounds":"qty";
  if(!e)return;
  if(remove){
    if(!confirm(`${T[lang].delE}\n${bgDate(isoOf(e))} · ${e.caliber} · ${e[qty]}`))return;
    list.splice(index,1);
  }else{
    const n=prompt(T[lang].qtyQ,e[qty]);if(n===null)return;
    const d=prompt(T[lang].dateQ,bgDate(isoOf(e)));if(d===null)return;
    const m=d.trim().match(/^(\d\d)\.(\d\d)\.(\d{4})$/);
    if(!(Number(n)>0)||!m||day(new Date(+m[3],m[2]-1,+m[1]))!==`${m[3]}-${m[2]}-${m[1]}`)return;
    e[qty]=Number(n);e.iso=`${m[3]}-${m[2]}-${m[1]}`;if(e.date)e.date=d.trim();
  }
  moves();store(key,list);drawShoot();
}
function drawLog(){
  const box=$("log");if(!$("logBox"))return;
  box.textContent="";
  const month=$("month").value;
  const all=[...shots().map((e,i)=>({e,i,key:"range-shots",text:`${e.last} ${e.first} · ${T[lang][e.sale?"sell":"shoot"]} · ${e.weapon} · ${e.caliber} · ${e.rounds}`})),
    ...moves().map((e,i)=>({e,i,key:"range-moves",text:`${T[lang].incoming}: ${e.supplier} · ${e.caliber} · +${e.qty}`}))]
    .filter(x=>isoOf(x.e).startsWith(month)).sort((a,b)=>isoOf(b.e).localeCompare(isoOf(a.e))||b.i-a.i);
  $("logBox").firstElementChild.textContent=`${T[lang].entries} (${all.length})`;
  const button=(label,fn)=>{const b=document.createElement("button");b.type="button";b.textContent=label;b.onclick=fn;return b};
  for(const x of all.slice(0,logLimit)){
    const row=document.createElement("div"),p=document.createElement("p"),bar=document.createElement("div");
    row.className="entry";p.textContent=`${bgDate(isoOf(x.e))} · ${x.text}`;
    for(const src of [x.e.buyerSig,x.e.sellerSig])if(src){const img=new Image();img.src=src;p.append(img)}
    bar.append(button("✎ "+T[lang].edit,()=>change(x.key,x.i)),button("✕",()=>change(x.key,x.i,true)));
    row.append(p,bar);box.append(row);
  }
  if(all.length>logLimit)box.append(button(T[lang].more,()=>{logLimit+=20;drawLog()}));
}
$("month").addEventListener("change",()=>{logLimit=20;drawLog()});
new MutationObserver(drawLog).observe(document.documentElement,{attributeFilter:["lang"]});
drawLog();

// sichtbare Versionsnummer zum Nachpruefen
document.querySelector("#settingsExpander .settings-content")?.insertAdjacentHTML("beforeend",'<p id="appVersion">Version 28</p>');
// PDF ueber den Druckdialog des Browsers: echter Text, auch kyrillisch ("Als PDF speichern")
document.head.insertAdjacentHTML("beforeend",`<style id="printStyle">#printArea{display:none}
@media print{html,body{background:#fff!important;color:#000!important;max-width:none!important;margin:0!important;padding:0!important}
body>*{display:none!important}body>#printArea{display:block!important;font:10pt/1.35 system-ui,sans-serif}
#printArea table{width:100%;border-collapse:collapse;font-size:9pt}#printArea th,#printArea td{border:1px solid #000;padding:3px 4px;text-align:left;vertical-align:middle}
#printArea thead{display:table-header-group}#printArea tr{break-inside:avoid}#printArea img{max-height:28px;max-width:80px}}</style><style id="pageStyle"></style>`);
async function printDoc(html,fileName,landscape){
  let area=$("printArea");
  if(!area){area=document.createElement("div");area.id="printArea";document.body.append(area)}
  area.innerHTML=html;
  $("pageStyle").textContent=`@page{size:A4 ${landscape?"landscape":"portrait"};margin:9mm}`;
  await Promise.all([...area.querySelectorAll("img")].map(i=>i.decode().catch(()=>{})));
  const before=document.title;document.title=fileName.replace(/\.pdf$/,"");
  addEventListener("afterprint",()=>document.title=before,{once:true});
  window.print();
}
window.pdfExport=(title,table,fileName,landscape=true)=>printDoc(`<h2 style="margin:0 0 4px">${title}</h2><p style="margin:0 0 8px">${T[lang].month||""}: ${$("month").value}</p>${table}`,fileName,landscape);
