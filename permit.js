// Waffengenehmigung: Vorderseite (Person) und Anhang (Waffen)
Object.assign(T.bg,{permitS:"Разрешение: снимай",permitF:"Разрешение: от файл",annexS:"Приложение: снимай",annexF:"Приложение: от файл",permit:"№ на разрешението",permitBy:"Издадено от",permitValid:"Разрешението е валидно до",idIssued:"Л.К. издадена на",idIssuer:"Л.К. издадена от",weapons:"Оръжия",short:"Пистолет / револвер",make:"Марка / модел",caliber:"Калибър",serial:"Фабричен №",add:"Добави оръжие"});
Object.assign(T.de,{permitS:"Genehmigung fotografieren",permitF:"Genehmigung aus Datei",annexS:"Waffenliste fotografieren",annexF:"Waffenliste aus Datei",permit:"Genehmigungsnummer",permitBy:"Ausgestellt von",permitValid:"Genehmigung gültig bis",idIssued:"Ausweis ausgestellt am",idIssuer:"Ausweis ausgestellt von",weapons:"Waffen",short:"Pistole / Revolver",make:"Marke / Modell",caliber:"Kaliber",serial:"Seriennummer",add:"Waffe hinzufügen"});
Object.assign(T.en,{permitS:"Photograph permit",permitF:"Permit from file",annexS:"Photograph weapon list",annexF:"Weapon list from file",permit:"Permit number",permitBy:"Issued by",permitValid:"Permit valid until",idIssued:"ID card issued on",idIssuer:"ID card issued by",weapons:"Weapons",short:"Pistol / revolver",make:"Make / model",caliber:"Calibre",serial:"Serial number",add:"Add weapon"});
let weapons=[];
function parsePermit(text){
  const t=text.replace(/\|/g," "),g=re=>(t.match(re)||[])[1]?.trim()||"";
  const d="(\\d\\d\\.\\d\\d\\.\\d{4})";
  const out={
    permit:g(/РАЗРЕШЕНИЕ\s*(?:№|N[оo9]?)?\s*(\d{10})/i),
    egn:g(/ЕГН\D{0,4}(\d{10})/i),
    doc:g(/карта\D{0,5}(\d{9})/i),
    idIssued:g(new RegExp("Издадена на\\D{0,3}"+d,"i")),
    idIssuer:g(/Издадена на[^\n]*?\sот\s+([^\n]+)/i),
    address:g(/Адрес\s*:?\s*([\s\S]+?)(?=\n\s*да\s|$)/i).replace(/\s*\n\s*/g," "),
    permitBy:g(/издадено от\s*:?\s*([^\n]+)/i),
    permitDate:g(new RegExp("(?:^|\\n)\\s*Дата\\s*:?\\s*"+d,"i")),
    permitValid:g(new RegExp("алидно до\\D{0,3}"+d,"i"))
  };
  // Namen stehen als Vorname, Vatersname, Familienname
  const m=t.match(/Разрешава се на[^\n]*\n\s*([А-Я-]{2,})\s+([А-Я-]{2,})\s+([А-Я-]{2,})/i);
  if(m)Object.assign(out,{first:m[1],middle:m[2],last:m[3]});
  out.address=trimAddress(out.address);
  return out;
}
function parseAnnex(text){
  // Art (B/C) und Seriennummer duerfen fehlen, eines von beiden muss da sein
  const row=/^\W*(?:\d{1,4}\s+){0,2}(?:([BCВС€(])\s+)?(.+?)\s+(\d{1,2}(?:[.,]\d+)?\s*[XxХх]\s*\d{2}|22\s*L[RrК]|\.?(?:357|44)(?:\s*(?:MAG\S*|REM\S*))?|\.?(?:223|243|270|300|308)(?:\s*(?:WIN|REM|WSM|MAG)\S*)?|30-06|6[.,]35|7[.,]65|12|16|20)(?=\s|$)(?:\s+([A-ZА-Я0-9-]{4,}))?/;
  // Zeile mit Art und Seriennummer, aber unlesbarem Kaliber: trotzdem uebernehmen
  const rest=/^\W*(?:\d{1,4}\s+){0,2}([BCВС])\s+([A-Z].*?)\s+()([A-Z0-9-]{4,})(?:\s+\S)?$/;
  const bare=/^\W*[1-9]\s+[23]\s+([BCВС])\s+([A-Z][A-Z0-9 .\/-]{3,})()()/;
  return text.split("\n").map(l=>{const t=l.replace(/[|\[\]_]/g," ").trim();const m=t.match(row)||t.match(rest)||t.match(bare);if(m)m.no=+(t.match(/^\W*([1-9])\s+[23]\s/)||[])[1]||0;return m}).filter(m=>m&&(m[1]||m[4])).map(m=>{
    const kind=(m[1]||"").replace("В","B");
    // ohne erkannte Art: nach Kaliber schaetzen
    // Flinten- und Buechsenkaliber sind nie Pistole/Revolver, auch nicht bei B
    const longGun=/^\.?(12|16|20|223|243|270|300|308|30-06)(?!\d)/.test(m[3]);
    const short=longGun?false:kind?kind==="B":/^(9\s*[XxХх]|\.?357|\.?44|7[.,]62\s*[XxХх]\s*25|6[.,]35|7[.,]65)/.test(m[3]);
    return {no:m.no,short,make:m[2].replace(/^(?:[I1l]\s+)?(?:[23]\s*)?[BВ]\s+/,"").replace(/^(?:ISIG)/,"SIG").replace(/\s+[^A-Z0-9]*[a-zа-я"”|].*$/,"").replace(/\s*\/\s*$/,"").trim(),caliber:m[3],serial:m[4]||""};
  });
}
// Gleiche Waffe trotz Lesefehlern? Zeilennummer, Seriennummer oder Modellbezeichnung
function sameWeapon(a,b){
  if(a.no&&b.no)return a.no===b.no;
  if(a.caliber&&b.caliber&&a.caliber!==b.caliber)return false;
  const da=(a.serial||"").replace(/\D/g,""),db=(b.serial||"").replace(/\D/g,"");
  for(let i=0;i+5<=da.length;i++)if(db.includes(da.slice(i,i+5)))return true;
  if(da.length>=4&&db.length>=4&&(db.startsWith(da)||da.startsWith(db)))return true;
  if(da.length>=6&&db.length>=6)return false; // zwei verschiedene Nummern
  const tok=w=>((w.make||"").toUpperCase().match(/[A-Z0-9]{4,}/g)||[]);
  return tok(a).some(x=>tok(b).some(y=>x.includes(y)||y.includes(x)));
}
// weniger Zeichensalat ist besser
const makeScore=m=>(m.match(/[A-Z]/g)||[]).length-2*(m.match(/[^A-Z0-9 .\/\-]/g)||[]).length-(m.match(/[a-zа-яА-Я]/g)||[]).length;
function mergeWeapons(old,found){
  const out=[];
  for(const n of [...old,...found]){
    const hit=out.find(w=>sameWeapon(w,n));
    if(!hit){out.push({...n});continue}
    for(const k of ["no","caliber"])if(!hit[k])hit[k]=n[k];
    if((n.serial||"").length>(hit.serial||"").length)hit.serial=n.serial;
    if(makeScore(n.make||"")>makeScore(hit.make||""))hit.make=n.make;
    hit.short=hit.short||n.short;
  }
  return out;
}
function drawWeapons(){
  const box=$("weapons");box.textContent="";
  weapons.forEach(w=>{
    const set=document.createElement("fieldset");
    for(const k of ["short","make","caliber","serial"]){
      const label=document.createElement("label"),i=document.createElement("input"),s=document.createElement("span");
      s.dataset.t=k;s.textContent=T[lang][k];
      if(k==="short"){i.type="checkbox";i.checked=w.short;i.onchange=()=>{w.short=i.checked;if(typeof markDirty==="function")markDirty();};label.append(i,s)}
      else{i.value=w[k]||"";i.oninput=()=>{w[k]=i.value;if(typeof markDirty==="function")markDirty();};label.append(s,i)}
      set.append(label);
    }
    const del=document.createElement("button");del.textContent="✕";del.onclick=()=>{weapons.splice(weapons.indexOf(w),1);drawWeapons();if(typeof markDirty==="function")markDirty();};
    set.append(del);box.append(set);
  });
  const nos=weapons.map(w=>w.no||0),max=Math.max(0,...nos);
  const gaps=nos.every(Boolean)?Array.from({length:max},(_,i)=>i+1).filter(i=>!nos.includes(i)):[];
  if(gaps.length){const p=document.createElement("p");p.className="bad";p.textContent=`${{bg:"Липсва ред",de:"Es fehlt Zeile",en:"Missing row"}[lang]}: ${gaps.join(", ")}`;box.prepend(p);}
  if(typeof drawShoot==="function")drawShoot();
}
$("addWeapon").onclick=()=>{weapons.push({short:true});drawWeapons();if(typeof markDirty==="function")markDirty();};
$("reset").addEventListener("click",()=>{weapons=[];drawWeapons()});
render();
