// Auswertung des OCR-Texts. Noch nicht an echten Ausweisen erprobt.
function validEGN(s){
  if(!/^\d{10}$/.test(s))return false;
  const w=[2,4,8,5,10,9,7,3,6];
  return w.reduce((a,x,i)=>a+x*s[i],0)%11%10===Number(s[9]);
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
    egn:tens.find(validEGN)||tens[0]||"",
    doc:nums.find(n=>n.length===9)||""
  };
}
function parseBack(text){
  const lines=text.split("\n").map(l=>l.trim()).filter(Boolean);
  const i=lines.findIndex(l=>/адрес|Residence/i.test(l));
  return {address:i<0?"":lines.slice(i+1,i+3).join(", ")};
}
if(typeof module!=="undefined")module.exports={validEGN,parseFront,parseBack};
