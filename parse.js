// Auswertung des OCR-Texts. Noch nicht an echten Ausweisen erprobt.
function validEGN(s){
  if(!/^\d{10}$/.test(s))return false;
  const w=[2,4,8,5,10,9,7,3,6];
  return w.reduce((a,x,i)=>a+x*s[i],0)%11%10===Number(s[9]);
}
// LNCh: Personenkennzahl fuer Auslaender, andere Pruefziffer als EGN
function validLNC(s){
  if(!/^\d{10}$/.test(s))return false;
  const w=[21,19,17,13,11,9,7,3,1];
  return w.reduce((a,x,i)=>a+x*s[i],0)%10===Number(s[9]);
}
// Maschinenzeile (TD1: 3 Zeilen zu 30 Zeichen). Uebernommen wird nur, was die Pruefziffer besteht.
function checkDigit(s){
  const w=[7,3,1];
  return [...s].reduce((a,c,i)=>a+(c==="<"?0:parseInt(c,36))*w[i%3],0)%10;
}
// typische Lesefehler an Stellen, an denen nur Ziffern stehen duerfen
function digits(s){
  const m={O:"0",Q:"0",D:"0",I:"1",L:"1",Z:"2",S:"5",G:"6",B:"8"};
  return s.replace(/[OQDILZSGB]/g,c=>m[c]);
}
function checked(value,check){
  return /^\d$/.test(digits(check))&&checkDigit(value)===Number(digits(check));
}
function date(yymmdd,past){
  const [,y,m,d]=yymmdd.match(/(\d\d)(\d\d)(\d\d)/);
  const century=past&&Number(y)>new Date().getFullYear()%100?"19":"20";
  return `${d}.${m}.${century}${y}`;
}
function parseMRZ(text){
  const out={};
  for(const raw of text.split("\n")){
    const line=raw.replace(/\s/g,"").replace(/«/g,"<<");
    // Zeile 1: Dokumentart, Staat, Dokumentnummer, Pruefziffer
    if(/^I[A-Z<]BGR/.test(line)){
      const nr=line.slice(5,14);
      if(checked(nr,line.slice(14,15)))out.doc=nr.replace(/</g,"");
      const id=(line.slice(15).match(/\d{10}/g)||[]).find(n=>validEGN(n)||validLNC(n));
      if(id)out.egn=id;
      continue;
    }
    // Zeile 2: Geburtsdatum, Geschlecht, Gueltigkeit, Staatsbuergerschaft
    const birth=digits(line.slice(0,6)),expiry=digits(line.slice(8,14));
    if(/^\d{6}$/.test(birth)&&/^\d{6}$/.test(expiry)&&/[MF<]/.test(line[7]||"")){
      if(checked(birth,line[6]))out.birth=date(birth,true);
      if(checked(expiry,line[14]||""))out.expiry=date(expiry,false);
      const nat=line.slice(15,18);
      if(/^[A-Z]{3}$/.test(nat))out.nationality=nat;
      continue;
    }
    // Zeile 3: NACHNAME<<VORNAME<WEITERER, Fuellzeichen oft als K, L oder C gelesen
    if(line.length<20)continue;
    const name=line.replace(/<[<KLC]{2,}$/,"").replace(/K{3,}[<KLC]*$/,"").replace(/<+$/,"");
    const m=name.match(/^([A-Z]+(?:<[A-Z]+)*)<<([A-Z]+(?:<[A-Z]+)*)$/);
    if(m){
      const [first,...rest]=m[2].split("<");
      Object.assign(out,{last:m[1].replace(/</g," "),first,middle:rest.join(" ")});
    }
  }
  return out;
}
// Karten mit EINEM Namensfeld ("Names"): Nachname, Vorname, Vatersname; kyrillisch bevorzugt
function parseNames(lines){
  const i=lines.findIndex(l=>/\bNames\b/i.test(l));
  if(i<0)return {};
  const cyr=[],lat=[];
  for(const l of lines.slice(i+1,i+5)){
    if(/permit|разрешени|personal|sex|national/i.test(l))break;
    cyr.push(...(l.match(/(?<![А-Яа-яA-Za-z])[А-Я]{3,}(?![А-Яа-яA-Za-z])/g)||[]));
    lat.push(...(l.match(/(?<![А-Яа-яA-Za-z])[A-Z]{3,}(?![А-Яа-яA-Za-z])/g)||[]));
  }
  const n=cyr.length>=lat.length?cyr:lat;
  return n.length<2?{}:{last:n[0],first:n[1],middle:n.slice(2).join(" ")};
}
// Namen stehen auf der Karte kyrillisch UND lateinisch: ueber die amtliche Umschrift paaren
const TR={а:"a",б:"b",в:"v",г:"g",д:"d",е:"e",ж:"zh",з:"z",и:"i",й:"y",к:"k",л:"l",м:"m",н:"n",о:"o",п:"p",р:"r",с:"s",т:"t",у:"u",ф:"f",х:"h",ц:"ts",ч:"ch",ш:"sh",щ:"sht",ъ:"a",ь:"y",ю:"yu",я:"ya"};
const STOP=/^(РЕПУБЛИКА|БЪЛГАРИЯ|ЛИЧНА|КАРТА|REPUBLIC|BULGARIA|IDENTITY|CARD|BGR|ЕВРОПЕЙСКИ|СЪЮЗ|EUROPEAN|UNION|УДОСТОВЕРЕНИЕ|ПРЕБИВАВАНЕ|CERTIFICATE|CITIZEN)$/;
function translit(w){
  return w.toLowerCase().replace(/ия(?=$|-)/g,"ia").replace(/[а-я]/g,c=>TR[c]||c).toUpperCase();
}
function distance(a,b){
  let row=[...Array(b.length+1).keys()];
  for(let i=1;i<=a.length;i++){
    const next=[i];
    for(let j=1;j<=b.length;j++)next[j]=Math.min(next[j-1]+1,row[j]+1,row[j-1]+(a[i-1]===b[j-1]?0:1));
    row=next;
  }
  return row[b.length];
}
const similar=(a,b)=>distance(a,b)<=Math.floor(Math.max(a.length,b.length)/5);
function words(text,re){
  return (text.match(re)||[]).filter(w=>!STOP.test(w));
}
const CYR=/(?<![А-Яа-яA-Za-z])[А-Я]{3,}(?:-[А-Я]{3,})?(?![А-Яа-яA-Za-z])/g;
const LAT=/(?<![А-Яа-яA-Za-z])[A-Z]{3,}(?:-[A-Z]{3,})?(?![А-Яа-яA-Za-z])/g;
// nur Woerter, die sich gegenseitig bestaetigen, in Lesereihenfolge
function pairNames(text){
  const lat=words(text,LAT),found=[];
  for(const c of words(text,CYR))
    if(!found.includes(c)&&lat.some(l=>similar(translit(c),l)))found.push(c);
  return found.length<2||found.length>3?{}:{last:found[0],first:found[1],middle:found[2]||""};
}
// Vatersname ohne Paarung: unter "Презиме" suchen, sonst an der Endung erkennen
function findMiddle(text,last,first){
  if(!last||!first)return "";
  const other=w=>![last,first].some(n=>similar(translit(w),translit(n)));
  const lines=text.split("\n"),i=lines.findIndex(l=>/Презиме|Father/i.test(l));
  if(i>=0){
    const below=lines.slice(i+1,i+4).join(" ");
    const hit=words(below,CYR).find(other)||words(below,LAT).find(other);
    if(hit)return hit;
  }
  return words(text,CYR).filter(w=>/(ОВ|ЕВ|ОВА|ЕВА|СКИ|СКА)$/.test(w)&&other(w)).pop()
    ||words(text,LAT).filter(w=>/(OV|EV|OVA|EVA|SKI|SKA)$/.test(w)&&other(w)).pop()||"";
}
// Maschinenzeile bestimmt das Feld, die Vorderseite liefert die kyrillische Schreibweise
function matchNames(frontText,mrz){
  const cyr=words(frontText,CYR),out={};
  for(const k of ["last","first","middle"]){
    if(!mrz[k])continue;
    const parts=mrz[k].split(" ").map(p=>cyr.find(c=>similar(translit(c),p))||p);
    out[k]=parts.join(" ");
  }
  if(!out.middle){const m=findMiddle(frontText,mrz.last,mrz.first);if(m)out.middle=m;}
  return out;
}
// gedruckte Daten zuordnen: Geburt (ueber 14 Jahre her), Ausstellung (Vergangenheit), Gueltigkeit (Zukunft)
function parseDates(text,now=new Date()){
  const found=new Map();
  for(const m of text.matchAll(/(?<!\d)([0-3]\d)[.,\/ ]([01]\d)[.,\/ ]((?:19|20)\d\d)(?!\d)/g)){
    const d=new Date(+m[3],m[2]-1,+m[1]);
    if(d.getDate()===+m[1]&&d.getMonth()===m[2]-1)found.set(+d,`${m[1]}.${m[2]}.${m[3]}`);
  }
  const all=[...found].sort((a,b)=>a[0]-b[0]),old=new Date(now.getFullYear()-14,now.getMonth(),now.getDate()),out={};
  const birth=all.find(([t])=>t<old);if(birth)out.birth=birth[1];
  const rest=all.filter(([t])=>t>=old),past=rest.filter(([t])=>t<=now),future=rest.filter(([t])=>t>now);
  if(past.length)out.idIssued=past[0][1];
  if(future.length)out.expiry=future[future.length-1][1];else if(past.length>1)out.expiry=past[past.length-1][1];
  return out;
}
// Wert hinter der Beschriftung, sonst in den zwei Zeilen darunter
function labelled(lines,label,value){
  const i=lines.findIndex(l=>label.test(l));
  if(i<0)return "";
  const m=lines[i].match(label);
  for(const l of [lines[i].slice(m.index+m[0].length),lines[i+1]||"",lines[i+2]||""]){
    const v=l.match(value);if(v)return v[0].trim();
  }
  return "";
}
// Angaben nach Beschriftung, Vorder- und Rueckseite, bulgarisch und Aufenthaltskarte
function parseLabels(text){
  const lines=text.split("\n").map(l=>l.trim()).filter(Boolean),out={};
  const DATE=/[0-3]\d[.,\/ ][01]\d[.,\/ ](?:19|20)\d\d/;
  for(const [k,label] of [["birth",/date of birth|дата на раждане/i],["expiry",/date of expiry|валидност|валидна до/i],["idIssued",/date of issue|дата на издаване|издаден[ао] на/i]]){
    const v=labelled(lines,label,DATE).replace(/[,\/ ]/g,"."),y=+v.slice(6),now=new Date().getFullYear();
    if(v&&(k==="birth"?y<=now-14:k==="idIssued"?y<=now:y>=now-1))out[k]=v;
  }
  const nat=labelled(lines,/nationality|гражданство/i,/(?<![A-Za-zА-Яа-я])(?!SEX|DATE)([A-Z]{3}|[А-Я]{4,})(?![A-Za-zА-Яа-я])/);
  if(nat)out.nationality=nat;
  const cn=text.match(/(?<![\p{L}])([А-Я]{4,})\s*\/\s*[A-ZА-Я0-9]{3}/u);
  if(cn&&/nationality|гражданство/i.test(text))out.nationality=cn[1];
  if(/identity card|лична карта/i.test(text))out.nationality="БЪЛГАРИЯ";
  if(/indefinite|безсрочен|[6b]e3cpouen/i.test(text))out.expiry="безсрочен";
  const issuer=text.match(/(?<![А-Яа-я])(?:ОДМВР|СДВР|МВР|Дирекция ["„]?Миграция)(?:[ \-–]+[А-Я][А-Яа-я]+){0,3}(?: обл\.)?/);
  if(issuer)out.idIssuer=issuer[0];
  return out;
}
// lateinische Doppelgaenger in kyrillischen Zeilen ersetzen (EKEPT -> ЕКЕРТ)
const LOOK={A:"А",B:"В",E:"Е",K:"К",M:"М",H:"Н",O:"О",P:"Р",C:"С",T:"Т",X:"Х",Y:"У"};
const cyrillic=w=>w.replace(/[ABEKMHOPCTXY]/g,c=>LOOK[c]);
// Aufenthaltskarte: kyrillische Namenszeile mit lateinischer darunter
function cardNames(text){
  const lines=text.split("\n").map(l=>l.trim()).filter(Boolean);
  for(let i=0;i+1<lines.length;i++){
    if(!/[А-Я]{3}/.test(lines[i]))continue;
    const c=(lines[i].match(/(?<![\p{L}])[А-ЯABEKMHOPCTXY]{3,}(?:-[А-Я]{3,})?(?![\p{L}])/gu)||[]).map(cyrillic).filter(w=>!STOP.test(w));
    const l=lines.slice(i+1,i+4).join(" ").match(/(?<![\p{L}])[A-Z]{3,}(?:-[A-Z]{3,})?(?![\p{L}])/gu)||[];
    if(c.length<2||c.length>3||l.length<c.length||!c.some(w=>l.some(x=>similar(translit(w),x))))continue;
    return {last:c[0],first:c[1],middle:c[2]||"",sure:1};
  }
  return {};
}
// Ausschnitt mit den Namen: eine Zeile, die nur aus 2-3 kyrillischen Woertern besteht
function zoneNames(text){
  for(const raw of text.split("\n")){
    if(!/[А-Я]{3}/.test(raw))continue;
    const w=raw.replace(/[^\p{L}\- ]/gu," ").split(/\s+/).filter(x=>x.length>2).map(cyrillic);
    if((w.length===2||w.length===3)&&w.every(x=>/^[А-Я\-]+$/.test(x)&&!STOP.test(x)))return {last:w[0],first:w[1],middle:w[2]||"",sure:1};
  }
  return {};
}
// Adresse der Ausweisrueckseite: Oblast, Obschtina mit Ort, Strasse
function cardAddress(text){
  const lines=text.split("\n").map(l=>l.trim()).filter(Boolean);
  const i=lines.findIndex(l=>/обл\.\s*[А-Я]{4}/.test(l));
  if(i<0)return {};
  const out=["обл. "+lines[i].match(/обл\.\s*([А-Я]{4,}(?: [А-Я]{4,})?)/)[1]];let score=1;
  const m=(lines[i+1]||"").match(/общ\.\s*([А-Я-]{3,})\s*(?:([^\sА-Я]{0,2}[А-Яа-я¢£«]{0,2})\s*\.\s*)?([А-Я]{3,}(?: [А-Я]{3,})?)?/);
  if(m){
    out.push("общ. "+m[1]+(m[3]?` ${/гр/i.test(m[2]||"")?"гр.":"с."} ${m[3]}`:""));score+=m[3]?2:1;
    for(const l of lines.slice(i+2,i+5)){
      if(/Height|Ръст|<</i.test(l))break;
      const st=l.match(/(?<![\p{L}])(бул|6ул|бyл|ул|yл|ж\.?\s?к|кв|пл)\s*[.,:]?\s*([А-Я"„][^|:;_=<]*?\d+[А-Я]?)(?![\d\p{L}])/iu);
      if(st){out.push(`${st[1].toLowerCase().replace("6","б").replace(/y/g,"у")}. ${st[2].toUpperCase()}`);score++;break;}
    }
  }
  return {address:out.join(", "),ascore:score};
}
function parseFront(text){
  const lines=text.split("\n").map(l=>l.trim()).filter(Boolean);
  const nums=text.match(/(?<!\d)\d{9,10}(?!\d)/g)||[];
  const tens=nums.filter(n=>n.length===10);
  // erster Wert in kyrillischen Grossbuchstaben unterhalb der Beschriftung
  const after=label=>{
    const i=lines.findIndex(l=>label.test(l));
    if(i<0)return "";
    const at=lines[i].match(label);
    for(const l of [lines[i].slice(at.index+at[0].length),...lines.slice(i+1,i+4)]){
      const m=l.match(/(?<![А-Яа-я])[А-Я]{2,}(?:-[А-Я]{2,})?(?![А-Яа-я])/);
      if(m)return m[0];
    }
    return "";
  };
  const out={
    last:after(/Фамилия|Surname/i),
    first:after(/(^|\s)Име|\bName\b/),
    middle:after(/Презиме|Father/i),
    egn:tens.find(n=>validEGN(n)||validLNC(n))||tens[0]||"",
    doc:nums.find(n=>n.length===9)||"",
    ...parseNames(lines),
    ...pairNames(text),
    ...parseDates(text),
    ...parseLabels(text),
    ...cardNames(text)
  };
  out.middle=out.middle||findMiddle(text,out.last,out.first);
  return out;
}
// nach der Hausnummer (samt bl./vh./et./ap.) ist Schluss
function trimAddress(a){
  return a.replace(/((?:^|[\s,.])(?:бул|ул|пл)(?![а-я])\.?[\s\S]*?\d+[А-Яа-я]?(?![\dА-Яа-я-])(?!\s*(?:-|януари|март|май|септември|IX))["“”]?(?:[\s,]*(?:бл|вх|ет|ап)\.?\s*№?\s*[\dА-Я]{1,3}(?![а-я]))*)[\s\S]*$/i,"$1");
}
function parseBack(text){
  // lateinisches "c." ist fast immer das kyrillische "с."
  const lines=text.split("\n").map(l=>l.trim().replace(/(^|\s)[cC]\./g,"$1с.")).filter(Boolean);
  const clean=l=>l.replace(/[^А-Яа-я0-9.,"№\- ]/g," ").split(/\s+/).filter(w=>/[А-Яа-я]{2,}|\d|^№$|^[сСжк]\.$/.test(w)).join(" ");
  const has=(l,list)=>new RegExp(`(^|[^А-Яа-я])(${list})(?![А-Яа-я])`,"i").test(l);
  const out=[];
  let i=lines.findIndex(l=>has(l,"обл|общ|о6л|о6щ"));
  if(i<0){
    const label=lines.findIndex(l=>/адрес|Residence/i.test(l));
    if(label<0)return {address:"",...parseDates(text),...parseLabels(text),...cardAddress(text)};
    i=label+1;
  }else if(!has(lines[i],"обл|о6л")&&i>0){
    // Oblast-Zeile darueber, deren "обл." falsch gelesen wurde
    const name=(lines[i-1].match(/(?<![А-Яа-я])[А-Я]{3,}(?![А-Яа-я])/g)||[]).filter(w=>!/^(ПОСТОЯНЕН|АДРЕС)$/.test(w));
    if(name.length)out.push("обл. "+name.join(" "));
  }
  let village=false;
  for(const l of lines.slice(i,i+5)){
    if(/<<|[A-Z0-9]{12,}/.test(l))break; // Beginn der Maschinenzeile
    if(/Цвят|Ръст|Височина|Издаден|МВР|Authority|Height|eyes/i.test(l))break;
    // nach dem Ort gehoert nur noch die Strasse zur Adresse
    if(village&&!has(l,"ул|бул|ж\\.?к|кв|пл"))break;
    const c=clean(l);
    if(c)out.push(c);
    village=village||has(l,"гр|с(?=\\.)");
  }
  return {address:trimAddress(out.join(", ")),...parseDates(text),...parseLabels(text),...cardAddress(text)};
}
// Struktur behalten, Inhalt unkenntlich machen (zum Weitergeben bei Fehlern)
function anonymize(text){
  const keep=/^(Фамилия|Surname|Име|Name|Names|Презиме|Father|адрес|Address|Residence|обл|общ|гр|ул|бул|IDBGR)$/i;
  return text.replace(/[A-Za-zА-Яа-я]+|\d/g,w=>/^\d$/.test(w)?"9":keep.test(w)?w:
    w.replace(/[A-Z]/g,"A").replace(/[a-z]/g,"a").replace(/[А-Я]/g,"Я").replace(/[а-я]/g,"я"));
}
if(typeof module!=="undefined")module.exports={validEGN,validLNC,checkDigit,parseMRZ,parseFront,parseBack,pairNames,matchNames,findMiddle,anonymize,parseDates};
