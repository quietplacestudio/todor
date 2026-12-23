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
// Namenszeile der Maschinenzeile: NACHNAME<<VORNAME<WEITERER<<<
function parseMRZ(text){
  for(const line of text.split("\n")){
    const m=line.replace(/\s/g,"").replace(/«/g,"<<").match(/^([A-Z]+(?:<[A-Z]+)*)<<([A-Z]+(?:<[A-Z]+)*)<{2,}/);
    if(!m||/^(ID|IR)/.test(line))continue;
    const [first,...rest]=m[2].split("<");
    return {last:m[1].replace(/</g," "),first,middle:rest.join(" ")};
  }
  return {};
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
if(typeof module!=="undefined")module.exports={validEGN,validLNC,parseMRZ,parseFront,parseBack};
