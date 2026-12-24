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
  const row=/(?:^|\s)([BCВС])\s+(.+?)\s+(\d{1,2}(?:[.,]\d+)?\s*[XxХх]\s*\d{2}|22\s*L[RrК]|\.?357\s*\S*|\.?44\s*\S*|30-06|6[.,]35|7[.,]65|12|16|20)\s+([A-ZА-Я0-9-]{4,})/;
  return text.split("\n").map(l=>l.replace(/[|\[\]]/g," ").match(row)).filter(Boolean).map(m=>{
    const kind=m[1].replace("В","B").replace("С","C");
    return {short:kind==="B",make:m[2].replace(/\s*\/\s*$/,"").trim(),caliber:m[3],serial:m[4]};
  });
}
function drawWeapons(){
  const box=$("weapons");box.textContent="";
  weapons.forEach(w=>{
    const set=document.createElement("fieldset");
    for(const k of ["short","make","caliber","serial"]){
      const label=document.createElement("label"),i=document.createElement("input"),s=document.createElement("span");
      s.dataset.t=k;s.textContent=T[lang][k];
      if(k==="short"){i.type="checkbox";i.checked=w.short;i.onchange=()=>w.short=i.checked;label.append(i,s)}
      else{i.value=w[k]||"";i.oninput=()=>w[k]=i.value;label.append(s,i)}
      set.append(label);
    }
    box.append(set);
  });
  if(typeof drawShoot==="function")drawShoot();
}
$("addWeapon").onclick=()=>{weapons.push({short:true});drawWeapons()};
$("reset").addEventListener("click",()=>{weapons=[];drawWeapons()});
render();
