// Alles Gelesene zum Antippen anbieten, falls die automatische Zuordnung nichts findet
$("cust").insertAdjacentHTML("afterbegin",'<p data-t="vWords"></p><div id="words"></div>');
let target=null;
for(const k of FIELDS)$(k).addEventListener("focus",()=>target=k);
const SKIP=/^(РЕПУБЛИКА|БЪЛГАРИЯ|REPUBLIC|BULGARIA|OF|CARD|IDENTITY|ЛИЧНА|КАРТА|NAMES|NAME|SURNAME)$/i;
new MutationObserver(()=>{
  const found=$("raw").textContent.match(/\d\d\.\d\d\.\d{4}|\d{6,10}|(?<![\p{L}])(?:\p{Lu}{2,}|\p{Lu}\p{Ll}{2,})(?:-\p{L}+)?(?![\p{L}])/gu)||[];
  $("words").replaceChildren(...[...new Set(found)].filter(w=>!SKIP.test(w)).slice(0,60).map(w=>{
    const b=document.createElement("button");b.type="button";b.textContent=w;
    b.onclick=()=>{
      const k=target||["last","first","middle"].find(k=>!$(k).value&&!locked.has(k));
      if(!k||locked.has(k))return;
      $(k).value=k==="address"&&$(k).value?`${$(k).value} ${w}`:w;
      $(k).dispatchEvent(new Event("input"));target=null;render();
    };
    return b;
  }));
  if(found.length)$("cust").open=true;
}).observe($("raw"),{childList:true,characterData:true,subtree:true});
const clearWords=()=>{$("words").replaceChildren();target=null};
$("reset").addEventListener("click",clearWords);$("hits").addEventListener("click",clearWords,true);
