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
function parseFront(text){
  const lines=text.split("\n").map(l=>l.trim()).filter(Boolean);
  const nums=text.match(/(?<!\d)\d{9,10}(?!\d)/g)||[];
  const tens=nums.filter(n=>n.length===10);
  // erster Wert in kyrillischen Grossbuchstaben unterhalb der Beschriftung
  const after=label=>{
    const i=lines.findIndex(l=>label.test(l));
    if(i<0)return "";
    for(const l of lines.slice(i+1,i+4)){
      const m=l.match(/(?<![А-Яа-я])[А-Я]{2,}(?:-[А-Я]{2,})?(?![А-Яа-я])/);
      if(m)return m[0];
    }
    return "";
  };
  return {
    last:after(/Фамилия|Surname/i),
    first:after(/(^|\s)Име|\bName\b/),
    middle:after(/Презиме|Father/i),
    egn:tens.find(n=>validEGN(n)||validLNC(n))||tens[0]||"",
    doc:nums.find(n=>n.length===9)||"",
    ...parseNames(lines)
  };
}
function parseBack(text){
  const lines=text.split("\n").map(l=>l.trim()).filter(Boolean);
  const i=lines.findIndex(l=>/адрес|Residence/i.test(l));
  if(i<0)return {address:""};
  const out=[];
  for(const l of lines.slice(i+1,i+4)){
    if(/<|[A-Z0-9]{12,}/.test(l))break; // Beginn der Maschinenzeile
    const words=l.replace(/[^А-Яа-я0-9.,"№\- ]/g," ").split(/\s+/).filter(w=>/[А-Яа-я]{2,}|\d|^№$/.test(w));
    if(words.length)out.push(words.join(" "));
  }
  return {address:out.join(", ")};
}
if(typeof module!=="undefined")module.exports={validEGN,validLNC,checkDigit,parseMRZ,parseFront,parseBack};
