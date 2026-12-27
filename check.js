// Waffenkontrolle mit Bescheinigung, Kontrollbuch, Warnung bei Abweichungen
(()=>{
const TX=`p_kontrolle|Контрол|Kontrolle|Inspection
chk|Впиши и създай удостоверение|Eintragen und Bescheinigung erstellen|Enter and create certificate
chkBook|Дневник контрол (PDF)|Kontrollbuch (PDF)|Inspection book (PDF)
chkSet|Данни за удостоверението|Angaben für die Bescheinigung|Certificate details
firm|Фирма, адрес, телефон|Firma, Adresse, Telefon|Company, address, phone
master|Оръжеен майстор, разрешение|Waffenmeister, Genehmigung|Gunsmith, licence
next|Следващ №|Nächste Nummer|Next number
ownerSig|Подпис на проверявания|Unterschrift des Waffenhalters|Owner signature
checkSig|Подпис на проверяващия|Unterschrift des Prüfers|Inspector signature
chkMiss|Изберете клиент и поне едно оръжие|Kunde und mindestens eine Waffe wählen|Choose a customer and a weapon
chkOk|Вписано|Eingetragen|Entered
diff|ВНИМАНИЕ, несъответствие|ACHTUNG, Abweichung|WARNING, mismatch`.split("\n").map(l=>l.split("|"));
TX.forEach(([k,b,d,e])=>{T.bg[k]=b;T.de[k]=d;T.en[k]=e});
const cfg=()=>{try{return JSON.parse(localStorage.getItem("range-cfg"))||{}}catch{return {}}};
const list=()=>{try{return JSON.parse(localStorage.getItem("range-checks"))||[]}catch{return []}};
const pad=id=>`<div class="sig-wrap" id="wrap-${id}"><div class="sig-header"><span class="sig-title" data-t="${id==="sigOwner"?"ownerSig":"checkSig"}"></span><div class="sig-tools"><button type="button" class="sig-expand" data-sig="${id}" data-t="expandSig"></button><button type="button" class="sig-clear" data-sig="${id}">✕</button></div></div><canvas id="${id}" class="sig-pad" width="800" height="300"></canvas></div>`;
document.querySelector('nav a[href="#lager"]').insertAdjacentHTML("beforebegin",'<a href="#kontrolle" data-t="p_kontrolle"></a>');
$("lager").insertAdjacentHTML("beforebegin",`<section id="kontrolle" hidden><p class="who"></p><div id="chkList"></div>${pad("sigOwner")}${pad("sigCheck")}<button type="button" id="chk" data-t="chk"></button><p id="chkMsg" class="good" role="status"></p><details><summary data-t="chkSet"></summary>${["firm","master","next"].map(k=>`<label class="f" for="c_${k}" data-t="${k}"></label><textarea id="c_${k}" rows="${k==="next"?1:3}"></textarea>`).join("")}</details></section>`);
$("listen").insertAdjacentHTML("beforeend",'<button type="button" id="chkBook" data-t="chkBook"></button>');
for(const id of ["sigOwner","sigCheck"]){sigPads[id]=makeSigPad($(id));const w=$("wrap-"+id);w.querySelector(".sig-expand").onclick=()=>toggleSigFullscreen(id);w.querySelector(".sig-clear").onclick=()=>sigPads[id].clear()}
for(const k of ["firm","master","next"]){const e=$("c_"+k);e.value=cfg()[k]||"";e.onchange=()=>localStorage.setItem("range-cfg",JSON.stringify({...cfg(),[k]:e.value}))}
const h=v=>String(v??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const val=k=>$(k)?.value||"",who=()=>[val("first"),val("middle"),val("last")].filter(Boolean).join(" ");
function draw(){
  const box=$("chkList");box.textContent="";
  weapons.forEach((w,i)=>{
    const l=document.createElement("label"),s=document.createElement("select");l.className="f";s.dataset.i=i;
    for(const [v,t] of [["","–"],["годно","годно ✓"],["негодно","негодно ✗"]])s.add(new Option(t,v));
    l.append(`${w.make||"?"} · ${w.caliber||"?"} · ${w.serial||"?"}`,s);box.append(l);
  });
}
const img=s=>s?`<img class="sig-img" src="${s}">`:"";
const table=(head,rows)=>`<table style="width:100%;border-collapse:collapse;font-size:10px" border="1" cellpadding="3"><tr>${head.map(x=>`<th>${x}</th>`).join("")}</tr>${rows.map(r=>`<tr>${r.map(x=>`<td>${x}</td>`).join("")}</tr>`).join("")}</table>`;
function certificate(e){
  const el=document.createElement("div"),line=t=>String(t||"").split("\n").map(h).join("<br>");
  el.style.cssText="padding:10px;font:12px/1.6 system-ui,sans-serif;color:#000";
  el.innerHTML=`<div style="text-align:center">${line(cfg().firm)}<hr>${line(cfg().master)}<h2 style="margin:14px 0 0">УДОСТОВЕРЕНИЕ</h2>ЗА ГОДНОСТ НА ОРЪЖИЕ<br>N ${e.n} / ${e.date}</div>
<p>Настящото удостоверение се издава на ${h(e.name)}<br>с адрес ${h(e.address)}<br>лична карта ${h(e.doc)} издадена на ${h(e.idIssued)} от ${h(e.idIssuer)}<br>ЕГН ${h(e.egn)}<br>Разрешително N ${h(e.permit)} от дата ${h(e.permitDate)} за носене / съхранение, употреба, закупуване на оръжие, издадено от ${h(e.permitBy)}, в уверение на това, че притежаваното огнестрелно оръжие е преминало технически преглед за техническа безопасност и годност за лов, охрана, самоохрана и спортни цели.<br>Всички установъчни данни на лицето и оръжието са отразени в дневник.</p>
<p style="text-align:center">Оценка на техническата годност на оръжието:</p>
${table(["N","Вид оръжие","Марка, модел","Фабричен номер","Калибър","Годно/негодно"],e.guns.map((g,i)=>[i+1,g.kind,h(g.make),h(g.serial),h(g.caliber),g.state]))}
<p>Удостоверението се издава на основание чл. 87 ал.2 от ЗОБВВПИ за да послужи пред органите на МВР.</p>
<p>Дата ${e.date}<span style="float:right">Оръжеен майстор: ${img(e.checkSig)} ....................</span></p>`;
  html2pdf().set({margin:12,filename:`udostoverenie-${e.n}.pdf`,html2canvas:{scale:2},jsPDF:{unit:"mm",format:"a4"}}).from(el).save();
}
$("chk").onclick=()=>{
  const guns=[...$("chkList").querySelectorAll("select")].filter(s=>s.value).map(s=>{const w=weapons[s.dataset.i];return {kind:w.short?"късоцевно":"дългоцевно",make:w.make||"",serial:w.serial||"",caliber:w.caliber||"",state:s.value}});
  const say=k=>{$("chkMsg").dataset.t=k;$("chkMsg").textContent=T[lang][k]};
  if(!guns.length||!val("last"))return say("chkMiss");
  const d=new Date(),n=Math.max(Number(cfg().next)||1,...list().map(x=>x.n+1));
  const e={n,date:d.toLocaleDateString("de-DE",{day:"2-digit",month:"2-digit",year:"numeric"}),iso:`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`,name:who(),guns,ownerSig:sigPads.sigOwner.toDataURL(),checkSig:sigPads.sigCheck.toDataURL()};
  for(const k of ["address","egn","doc","idIssued","idIssuer","permit","permitDate","permitBy"])e[k]=val(k);
  localStorage.setItem("range-checks",JSON.stringify([...list(),e]));
  sigPads.sigOwner.clear();sigPads.sigCheck.clear();say("chkOk");draw();certificate(e);
};
$("chkBook").onclick=()=>{
  const rows=list().filter(e=>e.iso.startsWith(val("month"))).sort((a,b)=>a.n-b.n).flatMap(e=>e.guns.map(g=>[e.n,e.date,h(e.name),h(e.address),h(`${e.permit} / ${e.permitDate}`),g.kind,h(g.make),h(g.caliber),h(g.serial),g.state,img(e.checkSig),img(e.ownerSig)]));
  pdfExport("Дневник контрол",table(["№","Дата","Собственик на оръжието","Адрес","Разрешително №, дата","Вид оръжие","Марка","Калибър","Фабричен номер","Състояние","Подпис на проверяващия","Подпис на проверявания"],rows),`kontrol-${val("month")}.pdf`);
};
// Abweichungen zwischen Dokumenten bzw. zur Kartei melden
const warns=new Map();
document.querySelector("#kunden").insertAdjacentHTML("afterbegin",'<div id="warn" role="alert" hidden style="border:4px solid #c40000;color:#c40000;font-weight:700;padding:.6rem;border-radius:.6rem"></div>');
function show(){
  $("warn").hidden=!warns.size;$("warn").textContent="";
  if(warns.size)for(const t of [T[lang].diff+":",...[...warns].map(([k,v])=>`${T[lang][k]||k}: ${v}`)]){const p=document.createElement("p");p.textContent=t;$("warn").append(p)}
}
const norm=v=>String(v).toUpperCase().replace(/[^\p{L}\p{N}]/gu,"");
window.checkScan=(side,found,text)=>{
  const saved=load().find(c=>same(c,found.egn||val("egn"),found.doc||val("doc")))||{};
  const got={...found};
  if(side==="annex"){const m=text.match(/разрешение\s*№?\s*(\d{10})/i);if(m)got.permit=m[1]}
  for(const k of ["egn","doc","permit","idIssued","birth","last","first","middle"]){
    const a=val(k)||saved[k],b=got[k];
    if(!a||!b||/[А-Я]/i.test(a)!==/[А-Я]/i.test(b))continue;
    if(norm(a)!==norm(b))warns.set(k,`${a} ≠ ${b}`);
  }
  show();
};
const clear=()=>{warns.clear();show();draw()};
$("reset").addEventListener("click",clear);$("hits").addEventListener("click",()=>{warns.clear();show()},true);
addEventListener("hashchange",draw);
new MutationObserver(show).observe(document.documentElement,{attributeFilter:["lang"]});
draw();route();render();
})();
