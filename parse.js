// Auswertung des OCR-Texts & MRZ-Parsing (100% lokal / On-Device).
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

// ICAO 9303 Check-Digit fuer MRZ
function mrzCheckDigit(str){
  const weights = [7, 3, 1];
  let sum = 0;
  for(let i = 0; i < str.length; i++){
    const c = str[i];
    let val = 0;
    if(c >= '0' && c <= '9') val = c.charCodeAt(0) - 48;
    else if(c >= 'A' && c <= 'Z') val = c.charCodeAt(0) - 65 + 10;
    else val = 0; // '<' entspricht 0
    sum += val * weights[i % 3];
  }
  return sum % 10;
}

function fixDigits(s){
  return s.replace(/O/g, '0').replace(/I/g, '1').replace(/S/g, '5').replace(/Z/g, '2').replace(/B/g, '8');
}

function fixLetters(s){
  return s.replace(/0/g, 'O').replace(/1/g, 'I').replace(/5/g, 'S').replace(/2/g, 'Z').replace(/8/g, 'B');
}

// Formatierung von Datum YYMMDD zu DD.MM.YYYY
function formatDate(yymmdd){
  if(!/^\d{6}$/.test(yymmdd)) return "";
  const yy = parseInt(yymmdd.substring(0, 2), 10);
  const mm = yymmdd.substring(2, 4);
  const dd = yymmdd.substring(4, 6);
  // Annehmen: Jahre <= 30 gehoren zu 20xx, sonst 19xx
  const yyyy = (yy <= 30 ? 2000 : 1900) + yy;
  return `${dd}.${mm}.${yyyy}`;
}

// TD1 (3 Zeilen x 30 Zeichen) MRZ Parser fuer bulgarische Ausweise & Aufenthaltskarten
function parseTD1(l1, l2, l3){
  l1 = l1.padEnd(30, '<');
  l2 = l2.padEnd(30, '<');
  l3 = l3.padEnd(30, '<');

  // Zeile 3: NACHNAME<<VORNAME<VATERSNAME<<<<<<<<
  const namePart = l3.replace(/<+$/, '');
  const [surnamePart, givenPart] = namePart.split('<<');
  const last = surnamePart ? fixLetters(surnamePart.replace(/</g, ' ')) : '';
  const givenList = givenPart ? givenPart.split('<').filter(Boolean).map(fixLetters) : [];
  const first = givenList[0] || '';
  const middle = givenList.slice(1).join(' ');

  // Zeile 1: Dokumentennummer (Position 6 bis 14)
  let doc = fixDigits(l1.substring(5, 14).replace(/</g, ''));

  // EGN / LNCh in Zeile 1 (Optionales Feld Position 16-25) oder Zeile 2 suchen
  let egn = '';
  const opt1 = fixDigits(l1.substring(15, 30).replace(/</g, ''));
  const allNums = (opt1 + l1 + l2).match(/\d{10}/g) || [];
  for(const n of allNums){
    if(validEGN(n) || validLNC(n)){ egn = n; break; }
  }

  // Zeile 2: Geburtsdatum (0-5), Geschlecht (7), Ablaufdatum (8-13), Nationalitaet (15-17)
  const dobRaw = fixDigits(l2.substring(0, 6));
  const dob = formatDate(dobRaw);
  const sex = l2.substring(7, 8);
  const expiryRaw = fixDigits(l2.substring(8, 14));
  const expiry = formatDate(expiryRaw);
  const nationality = fixLetters(l2.substring(15, 18).replace(/</g, ''));

  return { last, first, middle, doc, egn, dob, expiry, sex, nationality };
}

// Namenszeile & MRZ Parsing
function parseMRZ(text){
  const rawLines = text.split('\n')
    .map(l => l.toUpperCase().replace(/[\s\r\t]/g, '').replace(/«/g, '<<').replace(/[^A-Z0-9<]/g, ''))
    .filter(l => l.length >= 15);

  // Suche nach 3-zeiliger MRZ (TD1)
  for(let i = 0; i <= rawLines.length - 3; i++){
    const l1 = rawLines[i], l2 = rawLines[i+1], l3 = rawLines[i+2];
    if((l1.startsWith('I') || l1.startsWith('A') || l1.startsWith('C') || l1.startsWith('P')) && l3.includes('<')){
      return parseTD1(l1, l2, l3);
    }
  }

  // Generische MRZ-Namenssuche als Fallback
  for(const line of rawLines){
    const m = line.match(/^([A-Z0-9]+(?:<[A-Z0-9]+)*)<<([A-Z0-9]+(?:<[A-Z0-9]+)*)<{2,}/);
    if(m && !/^(ID|IR|I<)/.test(line)){
      const surname = fixLetters(m[1].replace(/</g, ' '));
      const [first, ...rest] = m[2].split('<').map(fixLetters);
      return { last: surname, first: first || '', middle: rest.join(' ') };
    }
  }
  return {};
}

// Adaptives Schwellenwertverfahren (Otsu's Thresholding) auf Canvas-Bilddaten
// Entfernt Sicherheitsmuster, Hologramme & Guillochen fur OCR-B
function otsuBinarize(imageData){
  const d = imageData.data;
  const len = d.length;
  const histogram = new Array(256).fill(0);

  for(let i = 0; i < len; i += 4){
    const gray = Math.round(0.299 * d[i] + 0.587 * d[i+1] + 0.114 * d[i+2]);
    d[i] = d[i+1] = d[i+2] = gray;
    histogram[gray]++;
  }

  const total = len / 4;
  let sum = 0;
  for(let t = 0; t < 256; t++) sum += t * histogram[t];

  let sumB = 0, wB = 0, wF = 0, varMax = 0, threshold = 128;

  for(let t = 0; t < 256; t++){
    wB += histogram[t];
    if(wB === 0) continue;
    wF = total - wB;
    if(wF === 0) break;

    sumB += t * histogram[t];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;

    const varBetween = wB * wF * (mB - mF) * (mB - mF);
    if(varBetween > varMax){
      varMax = varBetween;
      threshold = t;
    }
  }

  for(let i = 0; i < len; i += 4){
    const v = d[i] < threshold ? 0 : 255;
    d[i] = d[i+1] = d[i+2] = v;
  }
  return imageData;
}

// Erstellt einen gezielten, binarisierten Canvas-Ausschnitt der untersten 45% (MRZ-Bereich)
function prepareMRZCrop(sourceCanvas){
  const w = sourceCanvas.width;
  const h = Math.round(sourceCanvas.height * 0.45);
  const startY = sourceCanvas.height - h;

  const crop = document.createElement("canvas");
  crop.width = w;
  crop.height = h;
  const ctx = crop.getContext("2d");
  ctx.drawImage(sourceCanvas, 0, startY, w, h, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  ctx.putImageData(otsuBinarize(imgData), 0, 0);
  return crop;
}

// Karten mit EINEM Namensfeld ("Names"): Nachname, Vorname, Vatersname; kyrillisch bevorzugt
function parseNames(lines){
  const i = lines.findIndex(l => /\bNames\b/i.test(l));
  if(i < 0) return {};
  const cyr = [], lat = [];
  for(const l of lines.slice(i+1, i+5)){
    if(/permit|разрешени|personal|sex|national/i.test(l)) break;
    cyr.push(...(l.match(/(?<![А-Яа-яA-Za-z])[А-Я]{3,}(?![А-Яа-яA-Za-z])/g) || []));
    lat.push(...(l.match(/(?<![А-Яа-яA-Za-z])[A-Z]{3,}(?![А-Яа-яA-Za-z])/g) || []));
  }
  const n = cyr.length >= lat.length ? cyr : lat;
  return n.length < 2 ? {} : { last: n[0], first: n[1], middle: n.slice(2).join(' ') };
}

function parseFront(text){
  const lines = text.split("\n").map(l => l.trim()).filter(Boolean);
  const nums = text.match(/(?<!\d)\d{9,10}(?!\d)/g) || [];
  const tens = nums.filter(n => n.length === 10);

  const after = label => {
    const i = lines.findIndex(l => label.test(l));
    if(i < 0) return "";
    for(const l of lines.slice(i+1, i+4)){
      const m = l.match(/(?<![А-Яа-я])[А-Я]{2,}(?:-[А-Я]{2,})?(?![А-Яа-я])/);
      if(m) return m[0];
    }
    return "";
  };

  return {
    last: after(/Фамилия|Surname/i),
    first: after(/(^|\s)Име|\bName\b/),
    middle: after(/Презиме|Father/i),
    egn: tens.find(n => validEGN(n) || validLNC(n)) || tens[0] || "",
    doc: nums.find(n => n.length === 9) || "",
    ...parseNames(lines)
  };
}

function parseBack(text){
  const lines = text.split("\n").map(l => l.trim()).filter(Boolean);
  const i = lines.findIndex(l => /адрес|Residence/i.test(l));
  if(i < 0) return { address: "" };
  const out = [];
  for(const l of lines.slice(i+1, i+4)){
    if(/<|[A-Z0-9]{12,}/.test(l)) break; // Beginn der Maschinenzeile
    const words = l.replace(/[^А-Яа-я0-9.,"№\- ]/g, " ").split(/\s+/).filter(w => /[А-Яа-я]{2,}|\d|^№$/.test(w));
    if(words.length) out.push(words.join(" "));
  }
  return { address: out.join(", ") };
}

if(typeof module !== "undefined"){
  module.exports = { validEGN, validLNC, mrzCheckDigit, parseMRZ, parseFront, parseBack, otsuBinarize, prepareMRZCrop };
}
