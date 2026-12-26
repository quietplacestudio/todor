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
