/* ═══════════════════════════════════════════════════════════════
   FITNESS JURNAL — ANALIZE (funcții pure, testabile)
   Primesc datele ca parametri (rânduri, plan, data de referință) și nu ating
   stocarea sau pagina. index.html le apelează cu loadStore().rows etc.;
   test-analytics.js le rulează cu date de test, la o dată fixă.
   Rulează în browser (window.Analytics) și în Node (module.exports). ES5.
   ═══════════════════════════════════════════════════════════════ */
(function(root){
'use strict';

// ── Date: „dd.mm.yyyy" sau ISO → Date locală; zilele se numără în UTC (fără surprize la ora de vară)
function parseRo(s){
  if(!s)return null;
  if(s instanceof Date)return isNaN(s.getTime())?null:s;
  var mIso=/^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if(mIso){var d=new Date(+mIso[1],+mIso[2]-1,+mIso[3]);return isNaN(d.getTime())?null:d;}
  var p=String(s).split('.');
  if(p.length!==3)return null;
  var d2=new Date(parseInt(p[2],10),parseInt(p[1],10)-1,parseInt(p[0],10));
  return isNaN(d2.getTime())?null:d2;
}
function dayNum(d){d=parseRo(d);return d?Math.round(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000):null;}
function fromDayNum(n){var u=new Date(n*86400000);return new Date(u.getUTCFullYear(),u.getUTCMonth(),u.getUTCDate());}
function weekdayOf(n){return ((n%7)+7+3)%7;} // 0 = luni (1.1.1970 a fost joi)
function mondayOf(n){return n-weekdayOf(n);}
function roDate(n){var d=fromDayNum(n);return String(d.getDate()).padStart(2,'0')+'.'+String(d.getMonth()+1).padStart(2,'0')+'.'+d.getFullYear();}
function pct(a,b){return b>0?Math.round(a/b*100):null;}

// ═══ BUG 1 — ADERENȚA ═══
// Planificate = zilele active din program între start și azi (fără zilele viitoare; ziua de azi
// intră doar dacă ai antrenat deja azi, ca procentul să nu scadă dimineața).
// Efectuate = date distincte cu ≥1 set de antrenament. Fără plafonare la 100%.
// opts: {active:[7 × bool, 0 = luni], ref:Date, programStart:Date|null, cycleStart:Date|null}
// O zi de antrenament: seturi de forță sau orice ai făcut cu instructorul (`in:1`), deci și o oră de aerobic sau de pilates condusă de el
function sesDay(r,isStrength){
  if(!r)return false;
  if(r.type==='antrenament')return !isStrength||r.in===1||!!isStrength(r.exercise);
  return r.type==='miscare'&&r.in===1;
}
function adherence(rows,opts){
  var active=opts.active||[],refN=dayNum(opts.ref||new Date());
  var trained={},firstN=null;
  (rows||[]).forEach(function(r){
    if(!sesDay(r))return;
    var n=dayNum(r.date);if(n==null||n>refN)return;
    trained[n]=true;if(firstN===null||n<firstN)firstN=n;
  });
  var startN=opts.programStart?dayNum(opts.programStart):firstN;
  if(startN===null)return null;
  function count(fromN,toN){
    fromN=Math.max(fromN,startN);
    var done=0,planned=0;
    for(var n=fromN;n<=toN;n++){
      if(trained[n])done++;
      if(active[weekdayOf(n)]&&(n<refN||trained[n]))planned++;
    }
    return {done:done,planned:planned,pct:pct(done,planned)};
  }
  var mon=mondayOf(refN);
  var weeks=[];
  for(var w=7;w>=0;w--){var m=mon-7*w;var c=count(m,Math.min(m+6,refN));c.monday=roDate(m);c.current=(w===0);weeks.push(c);}
  var cycleN=opts.cycleStart?dayNum(opts.cycleStart):startN;
  return {
    total:count(startN,refN),
    cycle:count(cycleN,refN),
    last8:count(mon-49,refN),
    last8Complete:count(mon-49,mon-1),
    currentWeek:count(mon,refN),
    weeks:weeks,
    startDate:roDate(startN)
  };
}

// ═══ BUG 2 — VOLUMUL PE GRUPĂ (și proiecția săptămânii în curs) ═══
// entries: [{name, sets}] · infoFor(name) → {group, pattern} · secondary: {pattern:{grupă:fracție}}
function addVolume(vol,entries,infoFor,secondary){
  (entries||[]).forEach(function(e){
    var s=+e.sets||0;if(s<=0)return;
    var info=infoFor(e.name)||{};
    if(!info.group)return;
    // info.load = {grupă: cât dintr-un set} din motorul planului (motor.js): planul și Jurnalul numără la fel
    if(info.load){for(var m in info.load)vol[m]=(vol[m]||0)+info.load[m]*s;return;}
    // v175: exercițiul împărțit între două grupe (info.half, de ex. pulloverul: spate și piept) dă câte jumătate de set fiecăreia
    if(info.half&&info.half!==info.group){vol[info.group]=(vol[info.group]||0)+s/2;vol[info.half]=(vol[info.half]||0)+s/2;return;}
    vol[info.group]=(vol[info.group]||0)+s;
    var sec=info.pattern&&secondary&&secondary[info.pattern];
    if(sec)for(var g in sec){if(g!==info.group)vol[g]=(vol[g]||0)+sec[g]*s;}
  });
  return vol;
}
function volVerdict(v,lo,hi){return v<lo?'sub':(v<=hi?'in':'peste');}
// Proiecția = seturile făcute + seturile planificate în zilele active rămase din săptămână
function projectVolume(doneEntries,plannedEntries,infoFor,secondary){
  var done=addVolume({},doneEntries,infoFor,secondary);
  var proj=addVolume(addVolume({},doneEntries,infoFor,secondary),plannedEntries,infoFor,secondary);
  return {done:done,projected:proj};
}

// ═══ BUG 3 — STAGNAREA PE TERMEN LUNG (1RM estimat) ═══
// Epley: kg × (1 + rep/30). Exercițiile fără greutate (kg = 0) se judecă după repetări.
function e1rm(kg,reps){kg=+kg||0;reps=+reps||0;return kg>0?kg*(1+reps/30):reps;}
// Cel mai bun set pe ședință, pentru un exercițiu
function bestPerSession(rows,name){
  var list=(rows||[]).filter(function(r){return r&&r.type==='antrenament'&&r.exercise===name&&(+r.reps||0)>0;});
  var weighted=list.some(function(r){return (+r.kg||0)>0;});
  var byDay={};
  list.forEach(function(r){
    if(weighted&&!((+r.kg||0)>0))return;
    var n=dayNum(r.date);if(n==null)return;
    var sc=e1rm(r.kg,r.reps);
    if(!byDay[n]||sc>byDay[n].score)byDay[n]={n:n,date:roDate(n),score:sc,kg:+r.kg||0,reps:+r.reps||0};
  });
  return Object.keys(byDay).map(function(k){return byDay[k];}).sort(function(a,b){return a.n-b.n;});
}
// Stagnare = cel mai bun 1RM din ultimele 6 săptămâni ≤ cel mai bun 1RM de dinainte + 2%.
// Separat: „neexecutat" = ultima ședință e la ≥ 14 zile de azi.
function longStagnation(rows,name,ref,opts){
  opts=opts||{};
  var win=opts.windowDays||42,tol=opts.tolerance==null?0.02:opts.tolerance,idleDays=opts.idleDays||14;
  var refN=dayNum(ref||new Date());
  var ses=bestPerSession(rows,name).filter(function(s){return s.n<=refN;});
  if(!ses.length)return null;
  var cut=refN-win;
  var recent=null,prior=null;
  ses.forEach(function(s){
    if(s.n>cut){if(!recent||s.score>recent.score)recent=s;}
    else if(!prior||s.score>prior.score)prior=s;
  });
  var last=ses[ses.length-1];
  var out={
    weighted:last.kg>0,recent:recent,prior:prior,last:last,
    daysSince:refN-last.n,idle:(refN-last.n)>=idleDays,
    stagnant:null,changePct:null
  };
  if(recent&&prior){
    out.changePct=Math.round((recent.score/prior.score-1)*1000)/10;
    out.stagnant=recent.score<=prior.score*(1+tol);
  }
  return out;
}

// ═══ v208: „RĂMÂN AICI” DOAR DUPĂ UN PLATOU ADEVĂRAT ═══
// Ownerul (14 dec 2026): „da, dar numai după o anumită perioadă, să nu încurajăm lumea să cedeze prea repede”.
// Se propune doar dacă (1) exercițiul se face de cel puțin 6 luni (în primele luni forța crește aproape la oricine; un
// platou atunci vine din somn, mâncare sau tehnică, nu din corp) și (2) stă pe loc de 12 săptămâni (cel mai bun 1RM din
// ultimele 12 săptămâni ≤ cel de dinainte + 2 %). Cartonașul de stagnare vine de la 6 săptămâni, cu intervalul nou de
// repetări și săptămâna ușoară; la 12 săptămâni omul a avut deci timp să le încerce. → {weeks, months, recent} | null
var HOLD_OFFER={historyDays:182,windowDays:84};
function holdOffer(rows,name,ref){
  var refN=dayNum(ref||new Date());
  var ses=bestPerSession(rows,name).filter(function(s){return s.n<=refN;});
  if(!ses.length||refN-ses[0].n<HOLD_OFFER.historyDays)return null;
  var ls=longStagnation(rows,name,ref,{windowDays:HOLD_OFFER.windowDays});
  if(!ls||ls.stagnant!==true||ls.idle)return null;
  return {weeks:Math.round(HOLD_OFFER.windowDays/7),months:Math.floor((refN-ses[0].n)/30.44),recent:ls.recent};
}
// Alegerea ține 8 săptămâni (un ciclu), apoi antrenorul încearcă iar să crească. map = {nume: 'aaaa-ll-zz'}
var HOLD_DAYS=56;
function holdActive(map,name,ref){
  var u=map&&map[name];if(!u)return null;
  var refN=dayNum(ref||new Date()),uN=dayNum(u);
  return (uN!=null&&refN!=null&&refN<=uN)?{until:u}:null;
}

// ═══ BUG 4 — DUREREA, SEPARAT DE ENERGIE ═══
var PAIN_ZONES=[
  {id:'umar_st',label:'Umăr stâng'},{id:'umar_dr',label:'Umăr drept'},
  {id:'cot',label:'Cot'},{id:'incheietura',label:'Încheietură'},{id:'gat',label:'Gât'},
  {id:'spate_sus',label:'Spate (sus)'},{id:'lombar',label:'Lombar'},{id:'sold',label:'Șold'},
  {id:'genunchi_st',label:'Genunchi stâng'},{id:'genunchi_dr',label:'Genunchi drept'},
  {id:'glezna',label:'Gleznă'},
  // v205 (ownerul: „la durere zona abdominală nu apare”): abdomenul, pieptul, coapsa (față / spate) și gamba
  {id:'abdomen',label:'Abdomen'},{id:'piept',label:'Piept'},
  {id:'coapsa_fata',label:'Coapsă (față)'},{id:'coapsa_spate',label:'Coapsă (spate)'},{id:'gamba',label:'Gambă'},
  {id:'altul',label:'Altă zonă'}
];
function painZoneLabel(id){for(var i=0;i<PAIN_ZONES.length;i++)if(PAIN_ZONES[i].id===id)return PAIN_ZONES[i].label;return '';}
function norm(t){return String(t||'').toLowerCase().replace(/[ăâ]/g,'a').replace(/î/g,'i').replace(/[șş]/g,'s').replace(/[țţ]/g,'t');}
// v135: doar cuvinte întregi („Gata devreme" nu e gât, „durează" nu e durere, „cotidian" nu e cot)
var PAIN_RX=/\b(durere[a-z]*|dureri[a-z]*|doare|durut|disconfort|jena|intep[a-z]*|tendin[a-z]*|entors[a-z]*|contractur[a-z]*|luxat[a-z]*|crampe?|febra musculara|inflamat[a-z]*|umflat[a-z]*)\b/;
var ZONE_RX=/\b(umar|umarul|umeri|umerii|cot|cotul|coate|coatele|incheietur[a-z]*|pumnul|gat|gatul|cervical[a-z]*|lombar[a-z]*|salele|sold|soldul|soldurile|genunch[a-z]*|glezn[a-z]*)\b/;
function painFromText(text){
  var t=norm(text);
  if(!t.trim())return {isPain:false,zone:''};
  var isPain=PAIN_RX.test(t)||ZONE_RX.test(t);
  var zone='';
  var side=/\bdrept/.test(t)?'dr':(/\bstang/.test(t)?'st':'');
  if(/\b(umar|umarul|umeri|umerii)\b/.test(t))zone=side==='st'?'umar_st':'umar_dr';
  else if(/\bgenunch[a-z]*\b/.test(t))zone=side==='st'?'genunchi_st':'genunchi_dr';
  else if(/\b(cot|cotul|coate|coatele)\b/.test(t))zone='cot';
  else if(/\b(incheietur[a-z]*|pumnul)\b/.test(t))zone='incheietura';
  else if(/\b(lombar[a-z]*|salele)\b|\bspate(le)? jos\b/.test(t))zone='lombar';
  else if(/\bspate(le)?\b/.test(t))zone='spate_sus';
  else if(/\b(gat|gatul|cervical[a-z]*)\b/.test(t))zone='gat';
  else if(/\b(sold|soldul|soldurile)\b/.test(t))zone='sold';
  else if(/\bglezn[a-z]*\b/.test(t))zone='glezna';
  if(isPain&&!zone)zone='altul';
  // fără parte precizată, umărul și genunchiul trec pe dreapta; se corectează din foaia zilei
  return {isPain:isPain,zone:zone};
}
function validRating(v){var m=/^\s*(10|[1-9])\s*$/.exec(String(v==null?'':v));return m?parseInt(m[1],10):null;}
// Migrarea (idempotentă): notele de energie care vorbesc despre durere → rândul „durere" al zilei;
// ratingurile de energie cu text în loc de cifră → nota zilei (durere dacă e durere, altfel nota de energie).
// Rândurile mutate rămân cu textul gol și ts nou, ca sincronizarea să nu le aducă înapoi.
function migrateDayNotes(rows,now,before){
  now=now||Date.now();
  var beforeN=before?dayNum(before):null; // v135: doar notele scrise înainte de câmpul de durere (05.11.2026)
  var changed=0,moved=[];
  function find(type,date,ex){for(var i=0;i<rows.length;i++){var r=rows[i];if(r.type===type&&r.date===date&&(ex==null||r.exercise===ex))return r;}return null;}
  function putPain(src,text){
    var p=painFromText(text),zone=p.zone||'altul',d=find('durere',src.date,zone); // v131: o notă pe zonă și zi
    if(!d){rows.push({date:src.date,day:src.day||'',type:'durere',exercise:zone,set:'',reps:'',kg:'',note:text,ex:'',ts:now});}
    else if(String(d.note||'').indexOf(text)<0){d.note=d.note?d.note+'; '+text:text;d.ts=now;}
  }
  rows.slice().forEach(function(r){
    if(!r)return;
    if(beforeN!==null){var rn=dayNum(r.date);if(rn===null||rn>=beforeN)return;}
    if(r.type==='ratenote'&&r.exercise==='energy'&&String(r.note||'').trim()){
      var t=String(r.note).trim();
      if(painFromText(t).isPain){putPain(r,t);r.note='';r.ts=now;changed++;moved.push(r.date);}
    }else if(r.type==='rating'&&r.exercise==='energy'&&String(r.note||'').trim()&&validRating(r.note)===null){
      var tx=String(r.note).trim(),keep='';
      var lead=/^(10|[1-9])\b\s*[-–—:,.]?\s*(.+)$/.exec(tx); // „7 – umăr": cifra rămâne rating, textul se mută
      if(lead){keep=lead[1];tx=lead[2].trim();}
      if(painFromText(tx).isPain)putPain(r,tx);
      else{
        var en=find('ratenote',r.date,'energy');
        if(!en)rows.push({date:r.date,day:r.day||'',type:'ratenote',exercise:'energy',set:'',reps:'',kg:'',note:tx,ts:now});
        else if(String(en.note||'').indexOf(tx)<0){en.note=en.note?en.note+'; '+tx:tx;en.ts=now;}
      }
      r.note=keep;r.ts=now;changed++;moved.push(r.date);
    }
  });
  return {rows:rows,changed:changed,dates:moved};
}

// ═══ v131 — ANTRENORUL ȚINE CONT DE DURERE ═══
// Ce încarcă fiecare zonă: pattern-uri din biblioteca de exerciții + nume (fără diacritice) + grupe, ca rezervă
var PAIN_LOAD={
  umar:{patterns:['push_h','push_v','izo_umeri','izo_piept','triceps'],rx:/dips|tractiuni|pullover/,groups:['piept','umeri','triceps']},
  cot:{patterns:['triceps','biceps','pull'],rx:null,groups:['biceps','triceps']},
  incheietura:{patterns:['push_h','push_v','biceps','triceps'],rx:/flotari/,groups:[]},
  gat:{patterns:['push_v'],rx:/deadlift|indreptari/,groups:[]},
  spate_sus:{patterns:['pull','spate_post','push_v'],rx:null,groups:['spate']},
  lombar:{patterns:['hinge'],rx:/bent-over|aplecat|deadlift|indreptari|squat cu bara|back squat|superman/,groups:[]},
  sold:{patterns:['squat','lunge','hinge','glute'],rx:null,groups:['fesieri']},
  genunchi:{patterns:['squat','lunge'],rx:/extensii cvadriceps|leg extension/,groups:['cvadriceps']},
  glezna:{patterns:['squat','lunge','gambe'],rx:null,groups:['gambe']},
  // v205: abdomenul = exercițiile de abdomen + cele grele cu bara, la care îl strângi tare ca să ții spatele drept
  // (genuflexiunile și îndreptările cu bara) + pulloverul (îl întinde); „Plank + Ridicări picioare” n-are pattern
  abdomen:{patterns:['core'],rx:/plank|abdomen|crunch|dead bug|ridicari (de )?picioare|pullover|deadlift|squat cu bara|back squat|front squat/,groups:['core']},
  piept:{patterns:['push_h','izo_piept'],rx:/dips|pullover|flotari/,groups:['piept']},
  coapsa_fata:{patterns:['squat','lunge'],rx:/extensii cvadriceps|leg extension|leg press/,groups:['cvadriceps']},
  coapsa_spate:{patterns:['hinge'],rx:/leg curl|nordic/,groups:['fesieri']},
  gamba:{patterns:['gambe','lunge'],rx:/ridicari pe varfuri|calf/,groups:['gambe']}
};
// v205: la abdomen, durerea poate să nu fie de la mușchi; foaia spune când mergi la medic în loc de antrenament
function painZoneDoctorFirst(zone){return zoneBase(zone)==='abdomen';}
function zoneBase(z){return String(z||'').replace(/_(st|dr)$/,'');}
// info = {pattern, group} (din volumeInfoFor)
function painAffects(zone,info,name){
  var L=PAIN_LOAD[zoneBase(zone)];if(!L)return false;
  info=info||{};
  if(info.pattern&&L.patterns.indexOf(info.pattern)>=0)return true;
  if(L.rx&&L.rx.test(norm(name)))return true;
  return !info.pattern&&!!info.group&&L.groups.indexOf(info.group)>=0;
}
// Zonele pe care le poate încărca un exercițiu, partea dreaptă propusă prima
function zonesFor(info,name){
  var out=[];
  PAIN_ZONES.forEach(function(z){if(z.id!=='altul'&&painAffects(z.id,info,name))out.push(z.id);});
  out.sort(function(a,b){return (/_dr$/.test(b)?1:0)-(/_dr$/.test(a)?1:0);});
  return out;
}
// 0–3 = continui normal · 4–6 = fără progresie · 7–10 = înlocuiește sau sari azi · nenotată = doar atenție
function painLevel(i){if(i===null||i===''||i===undefined||isNaN(+i))return 'watch';i=+i;return i>=7?'swap':(i>=4?'hold':'ok');}
function intOf(v){return (v===''||v==null||isNaN(parseInt(v,10)))?null:parseInt(v,10);}
// Durerile active: ultima notă pe zonă, cu intensitate > 0 (sau nenotată) și la cel mult 7 zile de azi.
// sinceDays = de cât timp ține lanțul de note fără pauză mai lungă de 7 zile (pentru „mergi la medic")
// keep = {zonă: 1}: zonele pe care antrenorul le ține minte până spui că au trecut (v146) nu expiră singure
function activePains(rows,ref,windowDays,keep){
  windowDays=windowDays||7;keep=keep||{};
  var refN=dayNum(ref||new Date()),byZone={};
  (rows||[]).forEach(function(r){
    if(!r||r.type!=='durere'||!r.exercise)return;
    var n=dayNum(r.date);if(n==null||n>refN)return;
    (byZone[r.exercise]=byZone[r.exercise]||[]).push({n:n,i:intOf(r.reps),text:r.note||'',ex:r.ex||'',date:roDate(n)});
  });
  var out=[];
  Object.keys(byZone).forEach(function(z){
    var L=byZone[z].sort(function(a,b){return a.n-b.n;}),last=L[L.length-1];
    if(last.i===0||(!keep[z]&&refN-last.n>windowDays))return;
    var k=L.length-1;
    while(k>0&&L[k-1].i!==0&&(keep[z]||(L[k].n-L[k-1].n)<=windowDays))k--;
    out.push({zone:z,intensity:last.i,level:painLevel(last.i),date:last.date,text:last.text,ex:last.ex,
      daysSince:refN-last.n,askedToday:last.n===refN,sinceDays:refN-L[k].n,since:L[k].date});
  });
  return out.sort(function(a,b){return (b.intensity||0)-(a.intensity||0);});
}
// Durerea cea mai puternică dintre cele active care încarcă exercițiul (sau null)
function painFor(pains,info,name){
  for(var i=0;i<(pains||[]).length;i++){if(painAffects(pains[i].zone,info,name))return pains[i];}
  return null;
}

// ═══ v146 — „SPUNE-I ANTRENORULUI" CU DURATĂ ═══
// Ce ține minte antrenorul mai multe zile: o durere sau o lovitură (pe zonă), o răceală, lipsa echipamentului.
// O intrare (coach_care): {id, kind:'pain'|'lovit'|'racit'|'echip', zone, lvl 1–5, since:'azi'|'zile'|'mult',
//   dur:'azi'|'zile'|'sapt'|'nustiu', from:'yyyy-mm-dd', ask:'yyyy-mm-dd'|null, asked, days:[iso], cut, ts}
// Antrenorul întreabă la termenul spus (ask) sau, la „nu știu", înaintea fiecărui antrenament; nu pune nimic la loc
// fără să întrebe. Lipsa echipamentului pe un termen spus se încheie singură, odată cu ultima zi.
var CARE_KINDS=['pain','lovit','racit','echip'],CARE_DURS=['azi','zile','sapt','nustiu'],CARE_SINCE=['azi','zile','mult'];
var CARE_ASK={azi:1,zile:3,sapt:7},CARE_AGAIN={azi:1,zile:2,sapt:3},CARE_SINCE_DAYS={azi:0,zile:3,mult:14};
function isoOfNum(n){var d=fromDayNum(n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
// Scara din foaie are cinci trepte; în jurnal durerea rămâne 0–10 (1–2 = continui, 3 = fără progresie, 4–5 = scos)
function painLvl5(i){i=intOf(i);if(i===null)return null;return i<=0?0:Math.min(5,Math.ceil(i/2));}
function painFromLvl5(l){l=Math.round(+l)||0;return [0,2,3,5,7,9][Math.max(0,Math.min(5,l))];}
function careIsPain(e){return !!e&&(e.kind==='pain'||e.kind==='lovit');}
function careId(kind,zone){return (kind==='pain'||kind==='lovit')?'p|'+zone:kind;}
function careValid(e){
  if(!e||typeof e!=='object'||CARE_KINDS.indexOf(e.kind)<0||CARE_DURS.indexOf(e.dur)<0)return false;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(e.from||''))||dayNum(e.from)===null)return false;
  if(e.ask!==null&&e.ask!==undefined&&(!/^\d{4}-\d{2}-\d{2}$/.test(String(e.ask))||dayNum(e.ask)===null))return false;
  if(careIsPain(e)&&!painZoneLabel(e.zone))return false;
  return e.id===careId(e.kind,e.zone);
}
// Lista păstrată, curățată (din backup sau de pe alt telefon poate veni orice); o intrare pe id, ultima câștigă
function careClean(list){
  var by={},order=[];
  (Array.isArray(list)?list:[]).forEach(function(e){
    if(!careValid(e))return;
    if(!by[e.id])order.push(e.id);
    var c={id:e.id,kind:e.kind,dur:e.dur,from:e.from,ask:e.ask||null,ts:+e.ts||0};
    if(careIsPain(e)){c.zone=e.zone;c.lvl=Math.max(1,Math.min(5,Math.round(+e.lvl)||3));c.since=CARE_SINCE.indexOf(e.since)>=0?e.since:'azi';if(e.cut)c.cut=String(e.cut);}
    if(e.asked&&dayNum(e.asked)!==null)c.asked=String(e.asked);
    if(e.kind==='echip'){
      c.days=(Array.isArray(e.days)?e.days:[]).filter(function(x){return /^\d{4}-\d{2}-\d{2}$/.test(String(x));});
      if(/^\d{4}-\d{2}-\d{2}$/.test(String(e.wk||''))&&dayNum(e.wk)!==null)c.wk=String(e.wk);
    }
    by[e.id]=c;
  });
  return order.map(function(id){return by[id];});
}
// O intrare nouă, spusă azi (ref). o = {kind, zone, lvl, since, dur}
function careNew(o,ref,now){
  var n=dayNum(ref||new Date()),dur=CARE_DURS.indexOf(o.dur)>=0?o.dur:'nustiu';
  var e={id:careId(o.kind,o.zone),kind:o.kind,dur:dur,from:isoOfNum(n),ask:CARE_ASK[dur]?isoOfNum(n+CARE_ASK[dur]):null,ts:now||0};
  if(careIsPain(o)){e.zone=o.zone;e.lvl=Math.max(1,Math.min(5,Math.round(+o.lvl)||3));e.since=CARE_SINCE.indexOf(o.since)>=0?o.since:'azi';}
  if(o.kind==='echip'){e.days=[];if(dur!=='nustiu')e.ask=null;}
  return e;
}
// Ultima zi fără echipament, când omul a spus un termen (altfel null: ține până spune el)
function careEndNum(e){
  if(!e||e.kind!=='echip'||e.dur==='nustiu')return null;
  return dayNum(e.from)+({azi:0,zile:3,sapt:6}[e.dur]);
}
// Zilele acoperite de „fără echipament" (numere de zi): azi / azi + 3 / șapte zile / până duminică, apoi săptămână cu săptămână
function careGearDays(dur,fromN){
  var end=dur==='azi'?fromN:(dur==='zile'?fromN+3:(dur==='sapt'?fromN+6:mondayOf(fromN)+6)),out=[];
  for(var n=fromN;n<=end;n++)out.push(n);
  return out;
}
// La „nu știu": zilele din săptămâna lui ref (de la ref încolo), dacă săptămâna asta nu a fost încă așezată.
// e.wk = lunea ultimei săptămâni așezate (o dată pe săptămână: ce schimbă omul în ea după aceea rămâne).
function careGearExtend(e,ref){
  if(!e||e.kind!=='echip'||e.dur!=='nustiu')return [];
  var refN=dayNum(ref||new Date()),out=[],last=dayNum(e.wk);
  if(last===null)last=dayNum(e.from);
  if(mondayOf(last)>=mondayOf(refN))return [];
  for(var n=refN;n<=mondayOf(refN)+6;n++)out.push(n);
  return out;
}
// Întreabă antrenorul azi? training = azi e zi de antrenament
function careDue(e,ref,training){
  if(!e)return false;
  var refN=dayNum(ref||new Date()),fromN=dayNum(e.from);
  if(e.kind==='echip'&&e.dur!=='nustiu')return false;
  if(e.asked&&dayNum(e.asked)===refN)return false;
  if(e.dur==='nustiu'||!e.ask)return !!training&&refN>fromN;
  return refN>=dayNum(e.ask);
}
// „Încă nu": întreabă din nou peste o zi, două sau trei (după cât a spus omul că ține); la „nu știu", la următorul antrenament
function careDefer(e,ref){
  var refN=dayNum(ref||new Date()),c={},k;
  for(k in e)if(Object.prototype.hasOwnProperty.call(e,k)&&k!=='implicit'&&k!=='level'&&k!=='intensity')c[k]=e[k];
  c.asked=isoOfNum(refN);
  if(c.dur!=='nustiu')c.ask=isoOfNum(refN+(CARE_AGAIN[c.dur]||1));
  return c;
}
// Când întreabă din nou, ca să poată fi spus în cuvinte: {t:'each'|'today'|'tomorrow'|'weekday'|'nextweek'|'until', wd, n}
function careWhen(e,ref){
  var refN=dayNum(ref||new Date());
  if(e.kind==='echip'&&e.dur!=='nustiu'){var end=careEndNum(e);return {t:end<=refN?'today':'until',wd:weekdayOf(end),n:end-refN};}
  if(e.dur==='nustiu'||!e.ask)return {t:'each'};
  var d=dayNum(e.ask)-refN,wd=weekdayOf(dayNum(e.ask));
  if(d<=0)return {t:'today',wd:wd,n:0};
  if(d===1)return {t:'tomorrow',wd:wd,n:1};
  return {t:d>=7?'nextweek':'weekday',wd:wd,n:d};
}
// De câte zile ține (cu ce a spus omul la „de când")
function careSinceDays(e,ref){return dayNum(ref||new Date())-dayNum(e.from)+(CARE_SINCE_DAYS[e.since]||0);}
// Ce ține minte antrenorul ACUM: intrările păstrate, fără durerile care au trecut (ultima notă 0) și fără lipsa de
// echipament încheiată, plus durerile active notate înainte de v146 (fără termen: întreabă la fiecare antrenament).
// pains = activePains(rows, ref, 7, keep) cu keep = zonele păstrate.
function careList(stored,pains,ref){
  var refN=dayNum(ref||new Date()),byZone={},out=[],seen={};
  (pains||[]).forEach(function(p){byZone[p.zone]=p;});
  careClean(stored).forEach(function(e){
    if(careIsPain(e)){
      var p=byZone[e.zone];if(!p)return;
      seen[e.zone]=1;
      var l=painLvl5(p.intensity);
      e.lvl=l===null?e.lvl:Math.max(1,l);e.level=p.level;e.intensity=p.intensity;
      if(p.askedToday&&dayNum(e.from)!==refN)e.asked=isoOfNum(refN);
    }else if(e.kind==='echip'){var end=careEndNum(e);if(end!==null&&end<refN)return;}
    out.push(e);
  });
  (pains||[]).forEach(function(p){
    if(seen[p.zone])return;
    var l=painLvl5(p.intensity),from=dayNum(p.since||p.date);
    var e={id:careId('pain',p.zone),kind:'pain',zone:p.zone,lvl:l===null?3:Math.max(1,l),since:'azi',dur:'nustiu',from:isoOfNum(from===null?refN:from),ask:null,ts:0,implicit:true,level:p.level,intensity:p.intensity};
    if(p.askedToday)e.asked=isoOfNum(refN);
    out.push(e);
  });
  return out.sort(function(a,b){return dayNum(a.from)-dayNum(b.from)||(a.ts||0)-(b.ts||0);});
}

// ═══ v131 — STAGNAREA VINE CU O SOLUȚIE ═══
// 2+ ⭐ plate deodată = oboseală → săptămână ușoară; altfel interval nou de repetări pentru 3 săptămâni
function stagnationAdvice(stagnantStars,target){
  var m=/(\d+)\s*[-–—]\s*(\d+)/.exec(String(target||''));
  var max=m?+m[2]:12;
  return {primary:stagnantStars>=2?'deload':'range',newRange:max<=8?'10–12':'6–8',weeks:3};
}

// ═══ v131 — ZIUA RATATĂ ═══
// opts: {active:[7 × bool], exDayOf:[7 × exDay], lists:{exDay:[nume]}, ref}
// Ratată = zi activă din săptămâna curentă, înainte de azi, fără niciun set și fără „sar azi", al cărei antrenament
// nu a fost făcut în altă zi a săptămânii. Ziua făcută se recunoaște după exercițiile salvate.
// opts.since = ziua în care a apărut programul (sau prima zi din jurnal): zilele de până la ea, inclusiv ea, nu pot fi
// ratate, fiindcă programul nu exista (cine începe miercuri nu a „ratat" lunea). Fără since, calculul e cel vechi.
function missedDays(rows,opts){
  var refN=dayNum(opts.ref||new Date()),mon=mondayOf(refN),active=opts.active||[],exDayOf=opts.exDayOf||[],lists=opts.lists||{};
  var sinceN=opts.since!=null?dayNum(opts.since):null;
  var names={},skipped={},paused={};
  (rows||[]).forEach(function(r){
    if(!r)return;var n=dayNum(r.date);if(n==null||n<mon||n>mon+6)return;
    if(r.type==='antrenament'){(names[n]=names[n]||{})[r.exercise]=1;}
    else if(r.type==='skip')skipped[n]=1;
    else if(r.type==='daymode'&&r.note==='pauza')paused[n]=1; // v140: pauză aleasă, nu zi uitată
  });
  function doneExDay(n){
    var best=null,bc=0;
    Object.keys(lists).forEach(function(dk){var c=0;(lists[dk]||[]).forEach(function(nm){if(names[n][nm])c++;});if(c>bc){bc=c;best=dk;}});
    return best;
  }
  var doneBy={};
  Object.keys(names).forEach(function(k){var d=doneExDay(+k);if(d)(doneBy[d]=doneBy[d]||[]).push(+k);});
  var missed=[];
  for(var n=mon,end=opts.whole?mon+7:refN;n<end;n++){ // whole: toată săptămâna lui ref (una încheiată)
    var wd=weekdayOf(n);
    if(!active[wd]||names[n]||skipped[n])continue;
    if(sinceN!=null&&n<=sinceN)continue;
    var dk=exDayOf[wd],rec=(doneBy[dk]||[]).length>0; // același antrenament făcut în altă zi a săptămânii = recuperat
    if(!rec)missed.push({date:roDate(n),n:n,weekday:wd,exDay:dk,paused:!!paused[n]});
  }
  var nextFree=null;
  for(var f=refN+1;f<=mon+6;f++){if(!active[weekdayOf(f)]){nextFree={date:roDate(f),weekday:weekdayOf(f)};break;}}
  return {missed:missed,todayTrained:!!names[refN],todayActive:!!active[weekdayOf(refN)],nextFree:nextFree};
}

// ═══ v156 — ZIUA SĂRITĂ: CE FACE ANTRENORUL (trei reguli) ═══
// Pe termen lung contează seturile pe săptămână pentru fiecare mușchi, nu ziua în care le faci (Schoenfeld 2016/2019, Pelland 2025).
// 1. 'full'   — o zi liberă de azi încolo, fără antrenament pe aceiași mușchi în ziua dinainte sau în cea de după (~48 h):
//               acolo se face toată ziua sărită.
// 2. 'spread' — nu e o asemenea zi: exercițiile de bază ale zilei sărite merg, câte 2 seturi, la sfârșitul antrenamentelor
//               rămase (cel mult 2 pe zi; întâi în zilele care nu lucrează aceiași mușchi).
// 3. 'skip'   — săptămâna de descărcare (why 'deload') sau nu mai rămâne niciun antrenament (why 'end'): se merge mai departe.
// o.n = ziua sărită · o.ref = azi · o.week = 7 × {active, done, groups} (luni–duminică; groups = mușchii de bază ai antrenamentului
// făcut în ziua aceea, sau ai celui plănuit) · o.missedGroups · o.stars = [{name, group}] · o.todayTrained · o.deload
// · o.has = {n: {nume: 1}} exercițiile pe care o zi le are deja. Rezultat: {kind, n, why, adds:[{n, name}]}.
// v242 — TE PRIMEȘTE ÎNAPOI. O zi sărită are cartonașul ei; de la două antrenamente nefăcute la rând și o săptămână fără
// niciun antrenament (nu la cine vine o dată pe săptămână, mereu în aceeași zi), omul a lipsit, iar aplicația nu-i
// mai cere nimic înapoi: îl primește și îi spune doar ce urmează. o = {missed: zilele nefăcute (missedDays pe ultimele săptămâni),
// trained: zilele (numere) cu antrenament, dinainte de azi, ref: azi}. O zi pusă pe pauză de om nu e nefăcută.
// → {now: null | {missed, last: ultimul antrenament | null dacă n-a fost niciunul, days}, runs: {data: 1} zilele de care nu mai întrebăm,
// back: de câte zile s-a întors din ultima absență | null}
var ABSENCE_MIN=2,ABSENCE_DAYS=8;
function absence(o){
  o=o||{};
  var ref=dayNum(o.ref||new Date()),tr=(o.trained||[]).filter(function(n){return n<ref;}).sort(function(a,b){return a-b;}),by={},runs={},now=null,back=null;
  (o.missed||[]).forEach(function(m){
    if(!m||m.paused||m.n>=ref)return;
    var k=tr.filter(function(n){return n<=m.n;}).length;(by[k]=by[k]||[]).push(m);
  });
  Object.keys(by).forEach(function(k){
    if(by[k].length<ABSENCE_MIN)return;
    if(+k&&(+k<tr.length?tr[+k]:ref)-tr[+k-1]<ABSENCE_DAYS)return;
    by[k].sort(function(a,b){return a.n-b.n;}).forEach(function(m){runs[m.date]=1;});
    if(+k&&+k<tr.length&&(back===null||ref-tr[+k]<back))back=ref-tr[+k];
    if(+k===tr.length)now={missed:by[k],last:tr.length?tr[tr.length-1]:null,days:tr.length?ref-tr[tr.length-1]:null};
  });
  return {now:now,runs:runs,back:back};
}
function missedPlan(o){
  o=o||{};
  var ref=dayNum(o.ref||new Date()),mon=mondayOf(ref),week=o.week||[],mg=o.missedGroups||[],stars=o.stars||[],has=o.has||{},miss=o.n!=null?dayNum(o.n):null;
  if(o.deload)return {kind:'skip',why:'deload',adds:[]};
  function day(n){var x=week[n-mon];return (n<mon||n>mon+6||!x)?null:x;}
  function overlaps(groups,list){return (groups||[]).some(function(g){return list.indexOf(g)>=0;});}
  // lunea următoare (o.next = {active, groups}) contează și ea: duminica propusă nu are voie să fie lipită de aceiași mușchi
  function loads(n){if(n===miss)return false;if(n===mon+7)return !!(o.next&&o.next.active&&overlaps(o.next.groups,mg));var x=day(n);return !!x&&(x.active||x.done)&&overlaps(x.groups,mg);}
  for(var f=ref;f<=mon+6;f++){
    var x=day(f);if(!x||x.active||x.done||f===miss)continue;
    if(f===ref&&o.todayTrained)continue;
    if(loads(f-1)||loads(f+1))continue;
    return {kind:'full',n:roDate(f),adds:[]};
  }
  var left=[];
  for(var r=ref;r<=mon+6;r++){var y=day(r);if(y&&y.active&&!y.done&&!(r===ref&&o.todayTrained))left.push(r);}
  if(!left.length||!stars.length)return {kind:'skip',why:'end',adds:[]};
  var count={},adds=[];
  stars.forEach(function(s){
    var best=null,bs=null;
    left.forEach(function(r){
      if((count[r]||0)>=2||(has[r]&&has[r][s.name]))return;
      var sc=(overlaps(day(r).groups,[s.group])?10:0)+(count[r]||0)*3+(r-ref)*0.1;
      if(bs===null||sc<bs){bs=sc;best=r;}
    });
    if(best!==null){count[best]=(count[best]||0)+1;adds.push({n:roDate(best),name:s.name});}
  });
  if(!adds.length)return {kind:'skip',why:'end',adds:[]};
  return {kind:'spread',adds:adds};
}

// ═══ v135 — SĂPTĂMÂNA UȘOARĂ, PAUZA INTERVALULUI, ENERGIA, CALORIILE ═══
// Săptămâna ușoară acceptată luni–miercuri ține până duminică; joi–duminică, până duminica următoare
function deloadEnd(ref){var n=dayNum(ref||new Date()),wd=weekdayOf(n);return fromDayNum(mondayOf(n)+6+(wd>=3?7:0));}
function isoOf(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
// Intervalul temporar se prelungește cu fiecare zi de deload (o dată pe zi), ca să rămână 3 săptămâni efective
function extendOverride(o,todayIso,isDeload){
  if(!o||!isDeload||o.ext===todayIso||o.until<todayIso)return false;
  var d=parseRo(o.until);d.setDate(d.getDate()+1);
  o.until=isoOf(d);o.ext=todayIso;return true;
}
// Energie ≤ 4 sau somn ≤ 4 azi → antrenorul nu forțează progresia
function lowEnergy(energy,sleep){return (energy!=null&&energy<=4)||(sleep!=null&&sleep<=4);}
// ═══ v140 — FELUL ZILEI ═══
// Propunerea din somn și energie: niciuna slabă → normal; una slabă (≤ 4) → menții; amândouă → zi ușoară.
// Pauza nu se propune niciodată singură: o alege omul.
function dayModeAuto(energy,sleep){
  var n=((energy!=null&&energy<=4)?1:0)+((sleep!=null&&sleep<=4)?1:0);
  return n===2?'usor':(n===1?'mentii':'normal');
}
// Zilele ușoare și pauzele din ultimele `days` zile (cu tot cu ref), de după `after` (sfârșitul ultimei săptămâni ușoare).
// O zi e „ușoară" dacă are seturi salvate cu lt:1 sau alegerea „usor"; „pauză" dacă alegerea e „pauza" și nu are seturi ușoare.
// opts: {ref, days, after} → {count, days:[{date, mode}]}
function easyDays(rows,opts){
  opts=opts||{};
  var refN=dayNum(opts.ref||new Date()),span=opts.days||14,afterN=opts.after?dayNum(opts.after):null,d={};
  (rows||[]).forEach(function(r){
    if(!r)return;var n=dayNum(r.date);if(n==null||n>refN||n<=refN-span)return;
    if(afterN!==null&&n<=afterN)return;
    if(r.type==='antrenament'&&(r.lt===1||r.lt===true))d[n]='usor';
    else if(r.type==='daymode'&&(r.note==='usor'||r.note==='pauza')&&d[n]!=='usor')d[n]=r.note;
  });
  var out=Object.keys(d).map(function(k){return +k;}).sort(function(a,b){return a-b;}).map(function(n){return {date:roDate(n),mode:d[n]};});
  return {count:out.length,days:out};
}
// Trendul pe 21 de zile față de zona bună a obiectivului (% din greutate pe săptămână) → ±150 kcal.
// opts: {points:[{date,weight}], ref, goal:'fit'|'slabit'|'recomp'|'masa', sex, kcalMin, kcalMax}
// v174: „Formă și sănătate" (fit) = menținere: greutatea rămâne cam pe loc (±0,25 % pe săptămână)
var KCAL_ZONES={fit:[-0.25,0.25],slabit:[-1.0,-0.5],recomp:[-0.5,-0.2],masa:[0.1,0.3]};
function kcalAdvice(opts){
  var refN=dayNum(opts.ref||new Date()),zone=KCAL_ZONES[opts.goal];if(!zone)return null;
  var pts=(opts.points||[]).map(function(m){return {n:dayNum(m.date),w:+m.weight||0};})
    .filter(function(p){return p.n!=null&&p.w>0&&p.n<=refN&&p.n>refN-21;}).sort(function(a,b){return a.n-b.n;});
  if(pts.length<6||(pts[pts.length-1].n-pts[0].n)<14)return null;
  var mx=0,my=0;pts.forEach(function(p){mx+=p.n;my+=p.w;});mx/=pts.length;my/=pts.length;
  var num=0,den=0;pts.forEach(function(p){num+=(p.n-mx)*(p.w-my);den+=(p.n-mx)*(p.n-mx);});
  if(!den)return null;
  var perWeek=num/den*7,w=pts[pts.length-1].w,rate=perWeek/w*100;
  var dir=rate<zone[0]?1:(rate>zone[1]?-1:0);
  if(dir<0&&opts.noLess)dir=0; // sub greutatea sănătoasă sau sub 18 ani: nu propunem niciodată mâncare mai puțină (v232)
  var out={perWeek:Math.round(perWeek*100)/100,ratePct:Math.round(rate*100)/100,zone:zone,
    zoneKg:[Math.round(zone[0]*w)/100,Math.round(zone[1]*w)/100],dir:dir,delta:0,kcalMin:opts.kcalMin,kcalMax:opts.kcalMax};
  if(!dir)return out;
  var floor=opts.sex==='F'?1200:(opts.sex==='N'?1350:1500),lo=opts.kcalMin+150*dir,hi=opts.kcalMax+150*dir;
  if(lo<floor){var sh=floor-lo;lo+=sh;hi+=sh;}
  // v136: limita de jos nu are voie să inverseze propunerea (−150 devenea +100 la ținte sub limită)
  if((lo-opts.kcalMin)*dir<=0){out.dir=0;out.atFloor=true;return out;}
  out.delta=lo-opts.kcalMin;out.kcalMin=lo;out.kcalMax=hi;
  return out;
}

// ═══ v136 — CAUZELE STAGNĂRII, MĂSURĂTORILE, ENERGIA FAȚĂ DE ANTRENAMENTE, BILANȚUL ═══
// Media unei note (somn/energie) pe ultimele `days` zile; null sub `minN` note
function ratingAvg(rows,kind,ref,days,minN){
  var refN=dayNum(ref||new Date()),v=[];
  (rows||[]).forEach(function(r){
    if(!r||r.type!=='rating'||r.exercise!==kind)return;
    var n=dayNum(r.date),x=validRating(r.note);
    if(n!=null&&x!==null&&n<=refN&&n>refN-days)v.push(x);
  });
  if(v.length<(minN||1))return null;
  return {avg:Math.round(v.reduce(function(a,b){return a+b;},0)/v.length*10)/10,n:v.length};
}
// v168: SĂPTĂMÂNA UȘOARĂ DUPĂ SEMNALE. stagnant = câte exerciții de bază stau pe loc (ultimele două ședințe).
// Oboseala = energia sau somnul în medie ≤ 5,5 în ultimele 7 zile, sau „la limită" (0 în rezervă) la cel puțin jumătate
// din răspunsurile „câte mai puteai" din ultimele 14 zile (minim 4). Propunem: ≥ 2 pe loc + oboseală, sau ≥ 3 pe loc.
function rirNum(r){var v=parseInt(r&&r.reps,10);if(isFinite(v)&&String(r.reps).trim()!==''&&v>=0)return Math.min(4,v);return {easy:4,ok:2,hard:0}.hasOwnProperty(r&&r.note)?{easy:4,ok:2,hard:0}[r.note]:null;}
function deloadSignal(rows,opts){
  opts=opts||{};var st=opts.stagnant||0;if(st<2)return null;
  var ref=opts.ref||new Date(),refN=dayNum(ref);
  var e=ratingAvg(rows,'energy',ref,7,1),sl=ratingAvg(rows,'sleep',ref,7,1);
  var lim=0,tot=0;
  (rows||[]).forEach(function(r){
    if(!r||r.type!=='rir')return;var n=dayNum(r.date);if(n==null||n>refN||n<=refN-14)return;
    var v=rirNum(r);if(v==null)return;tot++;if(v===0)lim++;
  });
  var limitShare=tot>=4?Math.round(lim/tot*100)/100:null;
  var reasons=[];
  if(e&&e.avg<=5.5)reasons.push({kind:'energy',avg:e.avg});
  if(sl&&sl.avg<=5.5)reasons.push({kind:'sleep',avg:sl.avg});
  if(limitShare!=null&&limitShare>=0.5)reasons.push({kind:'limit',share:limitShare,n:tot});
  if(!reasons.length&&st<3)return null;
  return {stagnant:st,energy:e?e.avg:null,sleep:sl?sl.avg:null,limitShare:limitShare,reasons:reasons};
}
// v168: SFÂRȘITUL CICLULUI = săptămâna ușoară (8) sau prima săptămână a ciclului următor. Aici se propun schimbările mari.
function cycleEdge(week,later){return week>=8||(week===1&&!!later);}
// v168: DE LA ÎNCEPĂTOR LA INTERMEDIAR. o: {experience, custom (program făcut de aplicație), first (prima zi cu seturi),
// sessions (zile cu seturi), cycles (cicluri încheiate), week, later, ref, dismissedUntil ('aaaa-ll-zz' | null)}.
// Propunem după ≥ 26 de săptămâni (6 luni) de la primul antrenament, ≥ 48 de antrenamente și ≥ 3 cicluri, doar la sfârșit de ciclu.
var LEVEL_UP={days:182,sessions:48,cycles:3};
function levelUpDue(o){
  o=o||{};
  if(o.experience!=='incepator'||!o.custom||!o.first)return null;
  if(!cycleEdge(o.week,o.later))return null;
  var refN=dayNum(o.ref||new Date()),f=dayNum(o.first);if(f==null)return null;
  if(o.dismissedUntil&&isoOf(fromDayNum(refN))<=o.dismissedUntil)return null;
  var days=refN-f;
  if(days<LEVEL_UP.days||(o.sessions||0)<LEVEL_UP.sessions||(o.cycles||0)<LEVEL_UP.cycles)return null;
  return {days:days,months:Math.round(days/30.44),sessions:o.sessions,cycles:o.cycles};
}
// v208: CÂT MAI AI PÂNĂ LA INTERMEDIAR (Plan → „Nivel”; ownerul, 14 dec 2026: „când treci de la începător la intermediar și
// unde se află informația”). Aceleași praguri ca levelUpDue, fără capătul de ciclu și fără amânare.
// o: {first (prima zi cu seturi), sessions, cycles, ref} → {days, months, sessions, cycles, ok:{days, sessions, cycles}, ready, need}
// months = lunile spuse omului: sub prag cel mult 5 (182 de zile = „6 luni”, nu se rotunjește peste prag), peste prag cel puțin 6.
function levelProgress(o){
  o=o||{};
  var refN=dayNum(o.ref||new Date()),f=o.first?dayNum(o.first):null;
  var days=(f!=null&&refN!=null)?Math.max(0,refN-f):0,s=o.sessions||0,c=o.cycles||0;
  var ok={days:days>=LEVEL_UP.days,sessions:s>=LEVEL_UP.sessions,cycles:c>=LEVEL_UP.cycles};
  var m=Math.floor(days/30.44);m=ok.days?Math.max(6,m):Math.min(5,m);
  return {days:days,months:m,sessions:s,cycles:c,ok:ok,ready:ok.days&&ok.sessions&&ok.cycles,
    need:{days:LEVEL_UP.days,months:6,sessions:LEVEL_UP.sessions,cycles:LEVEL_UP.cycles}};
}
// v168: ACCESORIILE CARE STAU PE LOC. items: [{name, dk, stag (Analytics.longStagnation), dismissed}] = accesoriile din plan.
// La sfârșit de ciclu propunem schimbarea a cel mult `max` (2), cele mai „plate” întâi (schimbarea cea mai mică a 1RM-ului).
// Exercițiile de bază nu se propun: pe ele se vede progresul (Kassiano 2022: puțină variație ajută, schimbatul des nu).
function rotationPick(items,o){
  o=o||{};if(!cycleEdge(o.week,o.later))return [];
  var seen={};
  return (items||[]).filter(function(x){
    if(!x||!x.stag||x.dismissed||seen[x.name])return false;seen[x.name]=1;
    return x.stag.stagnant===true&&!x.stag.idle;
  }).sort(function(a,b){return (a.stag.changePct||0)-(b.stag.changePct||0);}).slice(0,o.max||2);
}
// ═══ v172: ÎNLOCUIRILE ═══
// Propunerile de la sfârșitul ciclului se hotărăsc O DATĂ pe ciclu și se țin minte (cheia `rot_plan`): cel mult `max` (2),
// doar exerciții care au o variantă cu echipamentul omului (`alts` > 0). După „Schimb” / „Le păstrez” nu vin altele.
// Săptămâna 8 a ciclului N și săptămâna 1 a ciclului N+1 sunt același „capăt de ciclu” (id = N).
function rotationEdgeId(week,cycle){cycle=cycle||1;return week>=8?cycle:cycle-1;}
// items: ca la rotationPick + {alts}; o: {week, later, cycle, saved, max}. → {id, items:[{name, dk, kg, reps}], st, fresh} | null
function rotationPlan(items,o){
  o=o||{};if(!cycleEdge(o.week,o.later))return null;
  var id=rotationEdgeId(o.week,o.cycle),sv=o.saved;
  if(sv&&sv.id===id&&Array.isArray(sv.items))return {id:id,items:sv.items.slice(),st:sv.st||{},fresh:false};
  var pick=rotationPick((items||[]).filter(function(x){return x&&(x.alts||0)>0;}),{week:o.week,later:o.later,max:o.max});
  return {id:id,items:pick.map(function(x){var b=x.stag&&x.stag.recent;return {name:x.name,dk:x.dk,kg:b?b.kg:null,reps:b?b.reps:null};}),st:{},fresh:true};
}
// Propunerile încă nehotărâte, doar cele care mai sunt în plan (inPlan = {nume: true}; lipsă = toate)
function rotationPending(plan,inPlan){
  if(!plan||!plan.items)return [];
  var st=plan.st||{};
  return plan.items.filter(function(x){return !st[x.name]&&(!inPlan||!!inPlan[x.name]);});
}
// ═══ v175 — PROGRAMUL ADUS LA ZI ═══
// Un program făcut de aplicație înainte ca generatorul să se schimbe (meta.gen mai mic decât cel de acum) NU se schimbă pe
// tăcute: la sfârșit de ciclu antrenorul propune programul refăcut pe același profil și spune ce se schimbă și de ce.
// o: {custom, gen (al programului salvat; lipsă = 1), curGen, week, later, dismissedUntil ('aaaa-ll-zz' | null), ref}
function programUpdateDue(o){
  o=o||{};
  if(!o.custom||!((+o.curGen||0)>(+o.gen||1)))return false;
  if(!cycleEdge(o.week,o.later))return false;
  if(o.dismissedUntil&&isoOf(fromDayNum(dayNum(o.ref||new Date())))<=o.dismissedUntil)return false;
  return true;
}
// Ce zi veche îi corespunde fiecărei zile noi: întâi aceeași cheie cu același nume, apoi același nume (la 5 zile ordinea
// zilelor s-a schimbat), apoi aceeași cheie. zile: [{key, label, list}] → {cheiaNouă: cheiaVeche}
function programDayMap(oldDays,newDays){
  var used={},map={};
  function pass(ok){
    (newDays||[]).forEach(function(n){
      if(map[n.key])return;
      var m=null;(oldDays||[]).forEach(function(o){if(!m&&!used[o.key]&&ok(o,n))m=o;});
      if(m){used[m.key]=1;map[n.key]=m.key;}
    });
  }
  pass(function(o,n){return o.key===n.key&&o.label===n.label;});
  pass(function(o,n){return o.label===n.label;});
  pass(function(o,n){return o.key===n.key;});
  return map;
}
// Ce se schimbă între programul de acum și cel refăcut, zi cu zi, cu motivul fiecărei schimbări.
// zile: [{key, label, list:[{name, sets, target}]}] (doar zilele de antrenament, în ordinea săptămânii); infoOf(nume) → {pattern, sub, big, harder}
// → {same, days:[{key, label, from (cheia veche, dacă antrenamentul s-a mutat în altă zi), changes:[
//      {kind:'swap', name, old, why, at (ziua nouă în care e acum exercițiul vechi), sets, target} |
//      {kind:'target', name, sets, target, oldSets, oldTarget} | {kind:'in', name, sets, target} | {kind:'out', name}]}],
//    reasons:[coduri, fiecare o dată], map}
// Motivele (why): 'ham' = spatele coapsei în locul unei a doua genuflexiuni · 'pull' = alt fel de tragere (de sus / spre tine) ·
// 'once' = exercițiul vechi era (sau e acum) și în altă zi · 'hard' = varianta mai grea a celui vechi (infoOf → harder) ·
// 'big' = un exercițiu mare în locul unuia mic (infoOf → big) · 'fit' = potrivire cu restul; pe zi: 'order' (mutată),
// 'reps' (ținta sau seturile), 'out' (un exercițiu iese fără înlocuitor)
var PROGRAM_REASONS=['order','pull','ham','once','hard','big','reps','out','fit'];
function programDiff(oldDays,newDays,infoOf){
  infoOf=infoOf||function(){return null;};
  oldDays=oldDays||[];newDays=newDays||[];
  var map=programDayMap(oldDays,newDays),oldBy={},where={},oldCount={},out=[],reasons={};
  oldDays.forEach(function(d){oldBy[d.key]=d;(d.list||[]).forEach(function(e){oldCount[e.name]=(oldCount[e.name]||0)+1;});});
  newDays.forEach(function(d){(d.list||[]).forEach(function(e){if(!where[e.name])where[e.name]=d.key;});});
  newDays.forEach(function(n){
    var o=oldBy[map[n.key]]||null,ch=[],moved=!!(o&&o.key!==n.key);
    if(moved)reasons.order=1;
    var ol=o?(o.list||[]):[],nl=n.list||[],oN={},nN={};
    ol.forEach(function(e){oN[e.name]=e;});nl.forEach(function(e){nN[e.name]=e;});
    var left=ol.filter(function(e){return !nN[e.name];}),pairs=[];
    // perechi vechi → nou: întâi aceeași grupă de mișcare, apoi ce rămâne, în ordine
    nl.filter(function(e){return !oN[e.name];}).forEach(function(c){
      var ci=infoOf(c.name)||{},k=-1;
      left.forEach(function(g,i){if(k<0&&ci.pattern&&(infoOf(g.name)||{}).pattern===ci.pattern)k=i;});
      pairs.push({c:c,g:k>=0?left.splice(k,1)[0]:null});
    });
    pairs.forEach(function(p){if(!p.g&&left.length)p.g=left.shift();});
    nl.forEach(function(e){
      var p=null;pairs.forEach(function(x){if(x.c===e)p=x;});
      if(p){
        if(!p.g){ch.push({kind:'in',name:e.name,sets:e.sets,target:e.target});reasons.fit=1;return;}
        var gi=infoOf(p.g.name)||{},ci=infoOf(e.name)||{},why='fit',at=null;
        if(gi.pattern==='squat'&&ci.pattern==='hinge'&&ci.sub==='knee')why='ham';
        else if(gi.pattern==='pull'&&ci.pattern==='pull'&&gi.sub&&ci.sub&&gi.sub!==ci.sub)why='pull';
        else if(where[p.g.name]&&where[p.g.name]!==n.key){why='once';at=where[p.g.name];}
        else if(oldCount[p.g.name]>1)why='once';
        else if(gi.harder&&gi.harder===e.name)why='hard';
        else if(ci.big===true&&gi.big===false)why='big';
        reasons[why]=1;
        ch.push({kind:'swap',name:e.name,old:p.g.name,why:why,at:at,sets:e.sets,target:e.target});
        return;
      }
      var oe=oN[e.name];
      if(oe&&(String(oe.target)!==String(e.target)||(+oe.sets||0)!==(+e.sets||0))){
        ch.push({kind:'target',name:e.name,sets:e.sets,target:e.target,oldSets:oe.sets,oldTarget:oe.target});reasons.reps=1;
      }
    });
    left.forEach(function(g){ch.push({kind:'out',name:g.name});reasons.out=1;});
    if(moved||ch.length||!o)out.push({key:n.key,label:n.label,from:moved?o.key:null,changes:ch});
  });
  return {same:!out.length,days:out,reasons:PROGRAM_REASONS.filter(function(k){return reasons[k];}),map:map};
}
// Înlocuirile făcute de om (exercise_swaps: {'zi|Original': id} sau, cele vechi, {'Original': id}) care mai au sens în
// programul refăcut: originalul e tot în ziua lui (după potrivirea zilelor), iar înlocuitorul nu e deja în altă zi.
// nameOf(id) → numele înlocuitorului. → {swaps, dropped:[{key, orig}]}
function programCarrySwaps(newDays,swaps,map,nameOf){
  nameOf=nameOf||function(x){return x;};
  var inv={},raw={},byKey={},out={},dropped=[],taken={};
  Object.keys(map||{}).forEach(function(nk){inv[map[nk]]=nk;});
  (newDays||[]).forEach(function(d){byKey[d.key]=d;(d.list||[]).forEach(function(e){raw[e.name]=d.key;});});
  Object.keys(swaps||{}).forEach(function(k){
    var i=k.indexOf('|'),od=i>=0?k.slice(0,i):null,orig=i>=0?k.slice(i+1):k,repl=nameOf(swaps[k]);
    var nk=od===null?null:inv[od],has=od===null?!!raw[orig]:!!(nk&&byKey[nk]&&(byKey[nk].list||[]).some(function(e){return e.name===orig;}));
    if(has&&repl&&!raw[repl]&&!taken[repl]){out[od===null?orig:nk+'|'+orig]=swaps[k];taken[repl]=1;}
    else dropped.push({key:k,orig:orig});
  });
  return {swaps:out,dropped:dropped};
}
// Variantele unui exercițiu: aceeași mișcare (`pattern`; `wasPattern` = locul vechi al exercițiului în programele făcute
// înainte), doar cu echipamentul omului, fără ce e deja în ziua aceea. Întâi cele de același fel (cu greutate / fără), apoi `prio`.
// o: {avail:[echipament], gym, beginner, star, used:{nume:1}, max, noKg: exercițiul se notează doar pe repetări}. → {list:[{ex, bw}], more}
function swapAlternatives(db,cur,o){
  o=o||{};if(!cur)return {list:[],more:false};
  var pats=[cur.pattern];if(cur.wasPattern)pats.push(cur.wasPattern);
  var noKg=o.noKg||function(x){return !(x.equipment&&x.equipment.length);},curBw=noKg(cur),used=o.used||{},avail=o.avail||[],week=o.week||{},elsewhere=[];
  // ce ai în casă: mișcările „fără bancă” și cele „doar cu bara” se oferă doar cui îi lipsește restul; aceeași mișcare cu altă
  // greutate în mână (`twin`) nu se oferă dacă perechea ei e deja în săptămână
  var has=function(k){return avail.indexOf(k)>=0;},nb=!has('banca')&&has('gantere'),ob=has('bara')&&!has('gantere')&&!has('kettlebell');
  var taken=function(id){return !!id&&(db||[]).some(function(y){return y.id===id&&y.id!==cur.id&&(used[y.name]||week[y.name]);});};
  var twinOf=function(x){return taken(x.twin)||(db||[]).some(function(y){return y.twin===x.id&&taken(y.id);});};
  var out=(db||[]).filter(function(x){
    if(x.id===cur.id||pats.indexOf(x.pattern)<0||used[x.name])return false;
    for(var i=0;i<x.equipment.length;i++)if(avail.indexOf(x.equipment[i])<0)return false;
    if(x.gymOnly&&!o.gym)return false;
    if(o.skip&&o.skip(x))return false; // ce nu poate face omul (user_profile.limits)
    if((x.noBench&&!nb)||(x.onlyBar&&!ob)||twinOf(x))return false;
    if(o.flat?o.flat(x):x.flatOnly)return false; // v223: banca nu se ridică; altfel, variantele pentru banca dreaptă n-au rost
    if(o.beginner&&(x.level>1||x.risky))return false;
    if(o.star&&!x.starEligible&&!(o.flat&&x.flatStar))return false;
    // v175: ce e deja în altă zi a săptămânii nu se oferă (un exercițiu apare o singură dată pe săptămână); se întoarce
    // separat, în `elsewhere`, ca ecranul să poată spune de ce lipsește
    if(week[x.name]){elsewhere.push({ex:x,where:week[x.name]});return false;}
    return true;
  }).map(function(x){return {ex:x,bw:noKg(x),same:!cur.sub||!x.sub||x.sub===cur.sub};}).sort(function(a,b){
    // întâi același fel (cu greutate / fără), apoi aceeași mișcare în cadrul grupei (`sub`: de ex. tras de sus vs tras spre tine,
    // din șold vs din genunchi, triceps deasupra capului vs jos), apoi prioritatea din bibliotecă
    var sa=a.bw===curBw?0:1,sb=b.bw===curBw?0:1;
    if(sa!==sb)return sa-sb;
    if(a.same!==b.same)return a.same?-1:1;
    return (a.ex.prio||0)-(b.ex.prio||0);
  });
  var max=o.max||3;
  return {list:out.slice(0,max),more:out.length>max,elsewhere:elsewhere};
}
// Greutatea de pornire după o înlocuire, din ultimul set bun al exercițiului vechi (Epley, cu 2 repetări în rezervă la
// capătul de jos al intervalului). o: {last:{kg, reps}, fromRel, toRel, toBw, min, fromFree, toFree, sameMove}.
// → {kg, reps, how:'kg'} | {kg:0, reps, how:'reps'} (fără greutate: repetările de jos) | null (nu se poate socoti)
function swapStart(o){
  if(!o||!o.last)return null;
  var lk=+o.last.kg||0,lr=+o.last.reps||0,min=Math.max(1,o.min||8);
  if(!(lr>0))return null;
  if(o.toBw)return {kg:0,reps:min,how:'reps'};
  // doar între greutăți libere (gantere, bară): aparatele și cablurile au plăci și scripeți diferiți de la o sală la alta,
  // deci nu există o socoteală de încredere; acolo omul își găsește greutatea, cu întrebarea de după fiecare set
  if(o.fromFree===false||o.toFree===false)return null;
  // și doar în aceeași mișcare (de ex. pullover → ramat nu: alt fel de tragere, nicio legătură de încredere între greutăți)
  if(o.sameMove===false)return null;
  if(!(lk>0)||!(o.fromRel>0)||!(o.toRel>0))return null;
  var e1=e1rm(lk,lr)*o.toRel/o.fromRel,kg=e1/(1+(min+2)/30);
  kg=Math.floor(kg*2)/2;
  return kg>0?{kg:kg,reps:min,how:'kg'}:null;
}
// Cauzele probabile ale unei stagnări: somn/energie mici (media < 5,5 din ≥ 4 note pe 14 zile),
// slăbit prea repede (kcalDir = +1 la recompoziție/slăbit), o durere activă pe zonă
function stagnationCauses(opts){
  var out=[],s=ratingAvg(opts.rows,'sleep',opts.ref,14,4),e=ratingAvg(opts.rows,'energy',opts.ref,14,4);
  if(s&&s.avg<5.5)out.push({kind:'sleep',avg:s.avg,n:s.n});
  if(e&&e.avg<5.5)out.push({kind:'energy',avg:e.avg,n:e.n});
  if(opts.kcalDir===1&&opts.goal!=='masa')out.push({kind:'kcal'});
  if(opts.pain)out.push({kind:'pain',zone:opts.pain.zone,intensity:opts.pain.intensity});
  return out;
}
// Măsurătoarea cu talie + gât e mai veche de `days` zile (sau lipsește)?
function measurementDue(measurements,ref,days){
  days=days||28;var refN=dayNum(ref||new Date()),last=null;
  (measurements||[]).forEach(function(m){var n=dayNum(m.date);if(n!=null&&n<=refN&&+m.waist&&+m.neck&&(last===null||n>last))last=n;});
  return {due:last===null||refN-last>=days,daysSince:last===null?null:refN-last,lastDate:last===null?null:roDate(last)};
}
// Energia și somnul în zilele antrenate față de zilele active ratate (ultimele `weeks` săptămâni, fără azi).
// rows: rândurile de forță + rating + skip. null dacă oricare grup are sub 5 zile notate.
function energyVsTraining(rows,opts){
  var refN=dayNum(opts.ref||new Date()),from=refN-7*(opts.weeks||8),active=opts.active||[];
  var trained={},skipped={},rate={};
  (rows||[]).forEach(function(r){
    if(!r)return;var n=dayNum(r.date);if(n==null||n<from||n>=refN)return;
    if(r.type==='antrenament')trained[n]=1;
    else if(r.type==='skip')skipped[n]=1;
    else if(r.type==='rating'){var v=validRating(r.note);if(v!==null)(rate[n]=rate[n]||{})[r.exercise]=v;}
  });
  function group(test){
    var e=[],s=[],days=0;
    for(var n=from;n<refN;n++){if(!test(n)||!rate[n])continue;days++;if(rate[n].energy!=null)e.push(rate[n].energy);if(rate[n].sleep!=null)s.push(rate[n].sleep);}
    function av(a){return a.length?Math.round(a.reduce(function(x,y){return x+y;},0)/a.length*10)/10:null;}
    return {days:days,energy:av(e),sleep:av(s)};
  }
  var t=group(function(n){return !!trained[n];});
  var m=group(function(n){return !trained[n]&&!skipped[n]&&!!active[weekdayOf(n)];});
  if(t.days<5||m.days<5)return null;
  return {trained:t,missed:m};
}
// ═══ v174 — MĂSURA VOLUMULUI DUPĂ OBIECTIV ═══
// „Masă musculară" = banda de 10–20 de seturi pe mușchi pe săptămână (Pelland 2025): măsura pentru creșterea mușchiului.
// Celelalte obiective (formă și sănătate, slăbit, tonifiere) = măsura de sănătate: cel puțin 4 seturi pe săptămână
// la împins, la tras și la picioare (Iversen 2021), în cel puțin două zile de forță (OMS 2020). Fără limită de sus
// și fără verdict pe fiecare mușchi: aplicația nu împinge spre mai mult volum decât cere scopul omului.
var VOL_FAMILIES=['push','pull','legs'];
// Familia fiecărei mișcări din bibliotecă (`pattern`): împins, tras, picioare sau trunchi. Trunchiul nu are prag al lui.
var MOVE_FAMILY={push_h:'push',push_v:'push',izo_piept:'push',izo_umeri:'push',triceps:'push',pull:'pull',spate_post:'pull',biceps:'pull',
  squat:'legs',hinge:'legs',lunge:'legs',glute:'legs',gambe:'legs',core:'core',lombar:'core'};
function volumeMeasure(goal){
  return goal==='masa'?{mode:'growth',unit:'muscle',lo:10,hi:20,days:0}:{mode:'health',unit:'family',lo:4,hi:null,days:2};
}
function volumeStatus(v,m){
  v=+v||0;m=m||volumeMeasure();
  return v<m.lo?'low':(m.hi!=null&&v>m.hi?'high':'ok');
}
// Seturile pe familii de mișcări. entries = [{name, sets}], famOf(nume) → 'push' | 'pull' | 'legs' | 'core' | null.
// bigOf(nume) → false la exercițiile mici (o singură articulație: biceps, triceps, gambe, umăr, fluturări): la împins, la tras
// și la picioare se numără doar exercițiile mari, cele care lucrează mai mulți mușchi odată (Iversen 2021 cere câte un
// exercițiu mare de împins, de tras și de picioare); cele mici se adună separat, în `small`, și nu țin locul lor.
// Fără bigOf, toate se numără. Trunchiul le numără pe toate (nu are prag).
function familyVolume(entries,famOf,bigOf){
  var out={push:0,pull:0,legs:0,core:0,small:0};
  (entries||[]).forEach(function(e){
    if(!e)return;var f=famOf(e.name),n=+e.sets||0;
    if(!f||!out.hasOwnProperty(f)||f==='small'||!(n>0))return;
    if(f!=='core'&&bigOf&&bigOf(e.name)===false){out.small+=n;return;}
    out[f]+=n;
  });
  return out;
}
// Verdictul de sănătate al unei săptămâni. o = {done:{push,pull,legs}, proj: la fel sau null (săptămâna încheiată),
// sessions: zile cu forță, easy: săptămâna ușoară}. Pe proiecție când există; zilele se judecă doar la săptămâna încheiată.
// → {kind:'easy'} | {kind:'low', fam, v, gap, low:[familiile sub prag, cea mai în urmă întâi]} | {kind:'days', sessions} | {kind:'ok'}
function healthVolumeVerdict(o){
  o=o||{};var m=volumeMeasure('fit'),src=o.proj||o.done||{},low=[];
  if(o.easy)return {kind:'easy'};
  VOL_FAMILIES.forEach(function(f){var v=+src[f]||0;if(v<m.lo)low.push({fam:f,v:v,gap:m.lo-v});});
  low.sort(function(a,b){return b.gap-a.gap;});
  if(low.length)return {kind:'low',fam:low[0].fam,v:low[0].v,gap:low[0].gap,low:low.map(function(x){return x.fam;})};
  if(!o.proj&&(+o.sessions||0)<m.days)return {kind:'days',sessions:+o.sessions||0};
  return {kind:'ok'};
}
// ═══ v237 — PLANUL AJUSTAT DE OM (plan_edits) ȘI „VERIFICĂ-MI PLANUL” ═══
// Ownerul, 26 dec 2026: „aș vrea să pot eu să intru în plan și să mi le modific de acolo”, fără să se schimbe programul altora.
// plan_edits = {ziua: {out:[numele din program scoase], sets:{numele din program: seturi}, add:[{id, sets, n, t, f}]}}. Programul însuși nu
// se rescrie: schimbările se pun peste el la pornire. Numele = cel ORIGINAL al locului, deci se potrivesc cu exercise_swaps.
var PE_SETS=[1,5];
function planEditsClean(raw){
  var out={};if(!raw||typeof raw!=='object'||Array.isArray(raw))return out;
  Object.keys(raw).forEach(function(dk){
    var d=raw[dk],o={};if(!d||typeof d!=='object')return;
    var names=(Array.isArray(d.out)?d.out:[]).filter(function(n,i,a){return typeof n==='string'&&n&&a.indexOf(n)===i;});
    if(names.length)o.out=names;
    var st={},any=false;
    if(d.sets&&typeof d.sets==='object')Object.keys(d.sets).forEach(function(n){var v=parseInt(d.sets[n],10);if(v>=PE_SETS[0]&&v<=PE_SETS[1]){st[n]=v;any=true;}});
    if(any)o.sets=st;
    var seen={},add=(Array.isArray(d.add)?d.add:[]).filter(function(x){if(!x||typeof x.id!=='string'||seen[x.id])return false;seen[x.id]=1;return true;})
      .map(function(x){
        var o={id:x.id,sets:Math.max(PE_SETS[0],Math.min(PE_SETS[1],parseInt(x.sets,10)||3))};
        // mutat din altă zi: își păstrează numele (istoricul e pe nume) și ținta de repetări
        if(typeof x.n==='string'&&x.n&&x.n.length<=80)o.n=x.n;if(o.n&&typeof x.f==='string'&&x.f.indexOf('|')>0&&x.f.length<=120)o.f=x.f;if(typeof x.t==='string'&&/^[\d–\-\/ a-zăâîșț]{1,24}$/i.test(x.t))o.t=x.t;
        return o;
      });
    if(add.length)o.add=add;
    if(o.out||o.sets||o.add)out[dk]=o;
  });
  return out;
}
// Lista unei zile cu schimbările omului. d = plan_edits[zi]; mk(id) → {name, target} sau null (nu mai există în bibliotecă).
// O zi de antrenament nu rămâne niciodată goală și are mereu un exercițiu de bază (altfel ar deveni zi de pauză).
// → {list, out:[numele scoase care chiar erau în program], ds: câte seturi în plus sau în minus}
function planEditsApply(list,d,mk){
  var src=list||[],res=[],gone=[],ds=0;d=d||{};
  function cp(e){var c={};for(var k in e)c[k]=e[k];return c;}
  src.forEach(function(e){
    if((d.out||[]).indexOf(e.name)>=0){gone.push(e);return;}
    var c=cp(e),n=d.sets&&d.sets[e.name];
    if(n&&n!==c.sets){ds+=n-c.sets;c.sets0=c.sets;c.sets=n;}
    res.push(c);
  });
  (d.add||[]).forEach(function(x){
    var m=mk?mk(x.id,x):null;if(!m||res.some(function(e){return e.name===m.name;}))return;
    var n=(d.sets&&d.sets[m.name])||x.sets;
    res.push({star:false,name:m.name,sets:n,target:m.target,added:true});ds+=n;
  });
  if(!res.length&&gone.length)res.push(cp(gone.shift()));
  gone.forEach(function(e){ds-=+e.sets||0;});
  if(src.some(function(e){return e.star;})&&res.length&&!res.some(function(e){return e.star;}))res[0].star=true;
  return {list:res,out:gone.map(function(e){return e.name;}),ds:ds};
}
// Cât ține ziua după schimbări: 3 minute de fiecare set (cu pauza lui), ca în generator (9 minute la un exercițiu de 3 seturi)
function planEditsDuration(txt,ds){
  return ds?String(txt||'').replace(/\d+/,function(n){return Math.max(10,parseInt(n,10)+3*ds);}):txt;
}
// Cât a ținut de fapt un antrenament, din orele la care s-au salvat seturile (de la primul la ultimul; doar cele cu cel puțin 8
// seturi, sub 4 ore). → mediana ultimelor `n` sau null (sub trei)
function realMinutes(rows,n){
  var by={};
  (rows||[]).forEach(function(r){
    var t=r&&r.type==='antrenament'?+(r.sts||r.ts)||0:0;if(!t)return;
    var d=by[r.date]=by[r.date]||{a:t,b:t,n:0};d.a=Math.min(d.a,t);d.b=Math.max(d.b,t);d.n++;
  });
  var l=Object.keys(by).map(function(k){return {d:dayNum(k),n:by[k].n,m:Math.round((by[k].b-by[k].a)/60000)};})
    .filter(function(x){return x.d!=null&&x.n>=8&&x.m>=10&&x.m<=240;}).sort(function(a,b){return b.d-a.d;}).slice(0,n||8).map(function(x){return x.m;}).sort(function(a,b){return a-b;});
  if(l.length<3)return null;
  var k=l.length>>1;return l.length%2?l[k]:Math.round((l[k-1]+l[k])/2);
}
// Ce mușchi încarcă întâi o mișcare, pentru „ai prea multe exerciții la fel” (trunchiul și umărul din spate nu se numără)
var PC_FEW=5,PC_DAY=18,PC_EX=5; // fără motorul planului: 5 seturi la mușchii mici, 18 pe zi (≈ 55 de minute); cel mult 5 exerciții pe zi
var PC_BIG=['piept','spate','coapse','ischio','fesieri'];function setsIn(l){var n=0;l.forEach(function(e){n+=e.sets;});return n;}
var PC_MUS={push_h:'piept',izo_piept:'piept',push_v:'umeri',izo_umeri:'umeri',triceps:'triceps',biceps:'biceps',squat:'coapse',lunge:'coapse',gambe:'gambe'};
var PC_MANY=4,PC_WINDOW=84,PC_PAIN=90;
// VERIFICAREA PLANULUI. Caută ce se poate scoate, schimba sau muta în altă zi, nu adaugă nimic (vezi „Scopul aplicației”), și nu lasă
// niciodată împinsul, trasul sau picioarele sub 4 seturi, tras mai puțin decât împins, ori o zi cu mai puțin de trei exerciții.
// o = {days:[{dk, items:[{name, orig, sets, star, pattern, sub, big, half, risky, own}]}], mode:'health'|'growth',
//   hist:{trained:{zi: antrenamente în fereastră}, done:{nume: de câte ori}}, pain:{nume: {date, lvl 1–10, n: de câte ori}}, alt(name, dk) → {id, name} | null}
// own = pus acolo de om (adăugat sau înlocuit): nu spunem „nu l-ai mai făcut” despre el.
// exp = nu mai e începător; knee(dk) → {id, name} exercițiul pentru spatele coapsei îndoind genunchiul, cu ce are omul | null (pasul 6)
// load(nume) = ce lucrează (Motor.loadOf), idx = {zi: 0–6}, minutes(items) = cât ține ziua, max = cel mult atâtea minute, small = ținta mușchilor
// mici: toate din motor.js, date de index.html (pașii 7 și 8)
// away = ziua (0–6) care îi lipsește mereu omului: acolo nu mutăm nimic; cap = câte exerciții încap într-o zi (4 la începători; fără el, 5)
// → {fixes:[{act:'out'|'swap'|'knee'|'sets'|'move', dk, name, orig, sets, fam, why:'notdone'|'same'|'many'|'twice'|'pain'|'once', x: celălalt exercițiu, xdk, n, mus,
//    date, id, to, soft}], low:[familiile sub 4 seturi], before și after: {ex, sets, push, pull, legs}}
// soft = durere ușoară (sub 4 din 10) sau notată o singură dată: o spunem, dar n-o bifăm noi (ownerul, 26 dec 2026: „asta a fost la
// un singur exercițiu”)
function planCheck(o){
  o=o||{};var fixes=[],days=(o.days||[]).map(function(d){return {dk:d.dk,items:d.items.slice()};});
  var health=o.mode!=='growth',hist=o.hist||{trained:{},done:{}},pain=o.pain||{},cap=o.cap||PC_EX;
  function fam(){var f={push:0,pull:0,legs:0};days.forEach(function(d){d.items.forEach(function(e){var k=MOVE_FAMILY[e.pattern];if(e.big&&f[k]!=null)f[k]+=e.sets;});});return f;}
  // tras / împins, ca în Jurnal: fără umărul lateral și fără brațe
  function pp(){var t=0,p=0;days.forEach(function(d){d.items.forEach(function(e){if(e.pattern==='pull'||e.pattern==='spate_post')t+=e.sets;else if(e.pattern==='push_h'||e.pattern==='push_v'||e.pattern==='izo_piept')p+=e.sets;});});return {t:t,p:p};}
  function sum(){var s={ex:0,sets:0};days.forEach(function(d){d.items.forEach(function(e){s.ex++;s.sets+=e.sets;});});return s;}
  function without(list,e){return list.filter(function(x){return x!==e;});}
  function can(d,es){
    var keep=d.items,f0=fam(),bad=false;
    es.forEach(function(e){d.items=without(d.items,e);});
    var f=fam();VOL_FAMILIES.forEach(function(k){if(f[k]<4&&f[k]<f0[k])bad=true;});
    if(d.items.length<3||!d.items.some(function(e){return e.star;}))bad=true;
    d.items=keep;return !bad;
  }
  function drop(d,e,why,x){
    var y={act:'out',dk:d.dk,name:e.name,orig:e.orig||e.name,sets:e.sets,fam:e.big?MOVE_FAMILY[e.pattern]||null:null,why:why};for(var k in x||{})y[k]=x[k];
    d.items=without(d.items,e);fixes.push(y);y._e=e;y._d=d;
  }
  var before=sum(),pp0=pp(),f0=fam();before.push=f0.push;before.pull=f0.pull;before.legs=f0.legs;
  // 1. e în plan, dar nu l-ai mai făcut, deși ziua lui ai făcut-o
  days.forEach(function(d){
    var n=(hist.trained||{})[d.dk]||0;if(n<3)return;
    d.items.slice().forEach(function(e){if(!e.star&&!e.own&&!(hist.done||{})[e.name]&&can(d,[e]))drop(d,e,'notdone',{n:n});});
  });
  // 2. aceeași mișcare de două ori în aceeași zi (genuflexiunea cu ganteră și sumo); la împins, la spate și la fesieri două pe zi sunt în regulă, dacă încap
  if(health)days.forEach(function(d){
    d.items.slice().forEach(function(e){
      if(e.star||!e.big||e.pattern!=='squat'||d.items.indexOf(e)<0)return;
      var tw=d.items.filter(function(x){return x!==e&&x.big&&x.pattern===e.pattern&&(x.sub||'')===(e.sub||'');})[0];
      if(tw&&can(d,[e]))drop(d,e,'same',{x:tw.name});
    });
  });
  // 3. patru sau mai multe exerciții pentru același mușchi: pleacă întâi cele mici, doar până rămân trei
  if(health)['piept','umeri','triceps','biceps','coapse','gambe'].forEach(function(m){
    var l=[];days.forEach(function(d){d.items.forEach(function(e){if(PC_MUS[e.pattern]===m||e.half===m)l.push({d:d,e:e});});});
    if(l.length<PC_MANY)return;
    var n=l.length,left=n;
    // întâi izolările, abia apoi cele împărțite cu alt mușchi (pulloverul lucrează și spatele)
    l.filter(function(x){return !x.e.big&&!x.e.star;}).sort(function(a,b){return (a.e.half?1:0)-(b.e.half?1:0);})
      .forEach(function(x){if(left>=PC_MANY&&can(x.d,[x.e])){drop(x.d,x.e,'many',{mus:m,n:n,at:l.map(function(q){return q.d.dk;})});left--;}});
  });
  // 4. o mișcare grea și riscantă pe care o ai deja, mai ușor de făcut bine, în altă zi, într-o zi de cinci exerciții
  days.forEach(function(d){
    if(d.items.length<5)return;
    d.items.slice().forEach(function(e){
      if(e.star||!e.risky||d.items.length<5)return;
      var tw=null;days.forEach(function(q){q.items.forEach(function(x){if(q!==d&&!x.risky&&x.pattern===e.pattern&&(x.sub||'')===(e.sub||''))tw={x:x.name,xdk:q.dk};});});
      if(tw&&can(d,[e]))drop(d,e,'twice',tw);
    });
  });
  // tras cel puțin cât împins: dacă scoaterile au stricat raportul, se întorc trageri (de la ultima)
  for(var i=fixes.length-1;i>=0;i--){
    var r=pp();if(r.t>=r.p||pp0.t<pp0.p)break;
    var y=fixes[i];if(y._e.pattern!=='pull'&&y._e.pattern!=='spate_post')continue;
    y._d.items.push(y._e);fixes.splice(i,1);
  }
  // 5. l-ai notat cu durere în ultimele luni: îl scoți, când e mic și mișcarea lui mai e de două ori în săptămână; altfel, o variantă
  // care lucrează altfel
  days.forEach(function(d){d.items.slice().forEach(function(e){
    var p=pain[e.name];if(!p)return;
    var more=0,x={date:p.date,soft:p.lvl<4||!(p.n>1)};days.forEach(function(q){q.items.forEach(function(y){if(y!==e&&y.pattern===e.pattern)more++;});});
    if(more>=2&&!e.star&&!e.big&&can(d,[e])){
      var r=pp(),q=(e.pattern==='pull'||e.pattern==='spate_post')?e.sets:0;
      if(r.t-q>=r.p||pp0.t<pp0.p){drop(d,e,'pain',x);return;}
    }
    var a=o.alt?o.alt(e.name,d.dk):null;
    if(a)fixes.push({act:'swap',dk:d.dk,name:e.name,orig:e.orig||e.name,sets:e.sets,fam:null,why:'pain',date:x.date,soft:x.soft,id:a.id,to:a.name});
  });});
  // 6. ce lipsește, din ce s-a eliberat: niciodată din senin, doar când scoatem ceva, și doar la cine nu mai e începător
  var freed=fixes.filter(function(y){return y.act==='out'&&!y.soft;});
  if(health&&o.exp&&freed.length){
    // spatele coapsei îndoind genunchiul: ia locul unui exercițiu mare de picioare scos, întâi din altă zi decât îndreptările (de două
    // ori pe săptămână); dacă rămâne în aceeași zi, îndreptările trec la 3 seturi
    var hip=null,knee=false;days.forEach(function(d){d.items.forEach(function(e){if(e.pattern!=='hinge')return;if(e.sub==='knee')knee=true;else if(!hip)hip=d;});});
    var y6=freed.filter(function(y){return y.fam==='legs'&&y._d!==hip;})[0]||freed.filter(function(y){return y.fam==='legs';})[0];
    var kn=!knee&&y6&&o.knee?o.knee(y6.dk):null;
    if(kn){
      var rdl=y6._d.items.filter(function(e){return e.pattern==='hinge'&&e.sub!=='knee'&&e.sets>3;})[0];
      y6.act='knee';y6.id=kn.id;y6.to=kn.name;y6.toSets=3;
      if(rdl){y6.less={name:rdl.name,orig:rdl.orig||rdl.name,sets:rdl.sets,to:3};}
      y6._d.items=y6._d.items.map(function(e){return e===rdl?copyWith(e,{sets:3}):e;}).concat([{name:kn.name,orig:kn.name,sets:3,pattern:'hinge',sub:'knee',big:true,fresh:true}]);
    }
  }
  // 7. un mușchi mare lucrat într-o singură zi, de două exerciții (ACSM 2026: mușchii mari de cel puțin două ori pe săptămână): cel mai mic
  // dintre ele trece în altă zi, la cel puțin două zile distanță. Dacă ziua aceea e plină, abdomenul de acolo îi ia locul: el poate sta
  // oriunde. Nimic nu se adaugă și nimic nu se scoate.
  if(o.load&&o.idx)PC_BIG.forEach(function(m){
    function hits(e,full){var l=o.load(e.name)||{};return full?l[m]===1:l[m]>0;}
    var on=days.filter(function(d){return d.items.some(function(e){return hits(e);});});if(on.length!==1)return;
    var d=on[0],l=d.items.filter(function(e){return hits(e,true);}),e=l.length>1?l.filter(function(x){return !x.star&&!x.fresh&&!pain[x.name];}).pop():null;
    if(!e||d.items.length<4)return;
    var best=null,I=o.idx[d.dk];
    days.forEach(function(q){
      var J=o.idx[q.dk];if(q===d||I==null||J==null||J===o.away)return;var g=Math.abs(I-J);if(Math.min(g,7-g)<2)return;
      // o zi care lucrează deja partea aceea a corpului (piciorul lângă picioare), ca ziua să rămână de un fel
      var kin=q.items.some(function(x){return x.star&&MOVE_FAMILY[x.pattern]===MOVE_FAMILY[e.pattern];});if(!kin)return;
      var back=q.items.length>=cap?q.items.filter(function(x){return x.pattern==='core'&&!x.star;})[0]||null:null;
      if(q.items.length>=cap&&!back)return;
      var after=q.items.filter(function(x){return x!==back;}).concat([e]),less=null,left=d.items.filter(function(x){return x!==e;}).concat(back?[back]:[]);
      if(back&&o.minutes&&o.minutes(left)>o.max)return;
      if(o.minutes&&o.minutes(after)>o.max){
        less=after.filter(function(x){return x.star&&x.sets>3;})[0]||null;if(!less)return;
        after=after.map(function(x){return x===less?copyWith(x,{sets:less.sets-1}):x;});if(o.minutes(after)>o.max)return;
      }
      var n=0;after.forEach(function(x){n+=x.sets;});if(!best||n<best.n)best={q:q,n:n,back:back,less:less,after:after,left:left};
    });
    if(!best)return;
    d.items=best.left;best.q.items=best.after;
    var ref=function(x){return x?{name:x.name,orig:x.orig||x.name,sets:x.sets}:null;},y7={act:'move',dk:d.dk,xdk:best.q.dk,name:e.name,orig:e.orig||e.name,sets:e.sets,fam:null,why:'once',mus:m,back:ref(best.back)};
    if(best.less){y7.less=ref(best.less);y7.less.to=best.less.sets-1;y7.less.fam=best.less.big?MOVE_FAMILY[best.less.pattern]||null:null;}
    fixes.push(y7);
  });
  // 8. gambele și abdomenul: nimic altceva din plan nu le lucrează, deci seturile lor sunt tot ce primesc. Țintele sunt cele din motorul planului
  if(health&&o.exp&&freed.length)['gambe','core'].forEach(function(m){
    var l=[],n=0,want=o.small||PC_FEW;days.forEach(function(d){d.items.forEach(function(e){if(e.pattern===m){l.push({d:d,e:e});n+=e.sets;}});});
    if(!l.length||n>=want)return;
    var p=pain[l[0].e.name];if(p&&p.lvl>=4&&p.n>1)return; // unde doare des nu cerem seturi în plus
    var x=l[0],to=Math.min(x.e.sets+want-n,PE_SETS[1]),mk=function(k){return x.d.items.map(function(e){return e===x.e?copyWith(e,{sets:k}):e;});};
    while(to>x.e.sets&&(o.minutes?o.minutes(mk(to))>o.max:setsIn(mk(to))>PC_DAY))to--;
    if(to<=x.e.sets)return;
    x.d.items=mk(to);
    fixes.push({act:'sets',dk:x.d.dk,name:x.e.name,orig:x.e.orig||x.e.name,sets:x.e.sets,to:to,fam:null,why:'few',mus:m});
  });
  fixes.forEach(function(y){delete y._e;delete y._d;});
  var f=fam(),a=sum();
  return {fixes:fixes,low:health?VOL_FAMILIES.filter(function(k){return f[k]<4;}):[],before:before,after:{ex:a.ex,sets:a.sets,push:f.push,pull:f.pull,legs:f.legs}};
}
function copyWith(e,x){var c={};for(var k in e)c[k]=e[k];for(var j in x)c[j]=x[j];return c;}
// Ce pierzi dacă scoți un exercițiu (ownerul, 26 dec 2026: „aplicația ar trebui să îți spună și să faci ceea ce trebuie, nu
// neapărat ceea ce îți place. Poate că nu poți, atunci e altceva”). days ca la planCheck.
// → {keep: antrenorul l-ar păstra, kind:'fam'|'only'|'knee'|'low'|'help'|'same'|'ok', fam, mus, left: seturile rămase, x: exercițiul care face aceeași mișcare}
var PO_MUS={push_h:'piept',izo_piept:'piept',push_v:'umeri',izo_umeri:'umeri',triceps:'triceps',biceps:'biceps',squat:'coapse',lunge:'coapse',gambe:'gambe',hinge:'spatecoapsa',glute:'spatecoapsa',pull:'spate',spate_post:'umarspate',core:'core',lombar:'lombar'};
function planOutAdvice(days,dk,name){
  var me=null,rest=[],fam={};
  (days||[]).forEach(function(d){d.items.forEach(function(e){if(!me&&d.dk===dk&&e.name===name)me=e;else rest.push(e);});});
  if(!me)return null;
  var k=me.big?MOVE_FAMILY[me.pattern]||null:null,mus=PO_MUS[me.pattern]||null,left=0,n=0,x=null;
  rest.forEach(function(e){
    var g=e.big?MOVE_FAMILY[e.pattern]:null;if(g)fam[g]=(fam[g]||0)+e.sets;
    if(mus&&PO_MUS[e.pattern]===mus){n++;left+=e.sets;}
    if(e.pattern===me.pattern&&(e.sub||'')===(me.sub||'')&&!x)x=e.name;
  });
  var o={fam:k,mus:mus,left:left,x:x};
  if(k&&VOL_FAMILIES.indexOf(k)>=0&&(fam[k]||0)<4){o.keep=true;o.kind='fam';o.left=fam[k]||0;return o;}
  if(!mus){o.keep=false;o.kind='ok';return o;}
  if(me.pattern==='hinge'&&me.sub==='knee'&&!x){o.keep=true;o.kind='knee';return o;}
  if(!n){o.keep=me.pattern!=='triceps'&&me.pattern!=='biceps';o.kind=o.keep?'only':'help';return o;}
  if((me.big||me.star)&&left<PC_FEW){o.keep=true;o.kind='low';return o;}
  o.keep=false;o.kind=x?'same':'ok';return o;
}
// Istoricul de care are nevoie verificarea. days = [{dk, names}] (planul de acum), today = dayNum-ul de azi, since = dayNum-ul zilei
// în care s-a făcut planul (ce s-a lucrat înainte nu spune nimic despre exercițiile de acum).
// O zi se socotește făcută când două dintre exercițiile ei au seturi în aceeași dată.
function planHistory(rows,days,today,since){
  var by={},done={},pain={},trained={},ok={};
  (rows||[]).forEach(function(r){
    if(!r)return;var n=dayNum(r.date);if(n==null||n>today)return;
    if(r.type==='durere'&&+r.reps===0)ok[r.exercise]=Math.max(ok[r.exercise]||0,n);
    if(r.type==='antrenament'&&today-n<=PC_WINDOW&&!(n<since)){(by[r.date]=by[r.date]||{})[r.exercise]=1;}
    if(r.type==='durere'&&r.ex&&+r.reps>0&&today-n<=PC_PAIN){
      var p=pain[r.ex]=pain[r.ex]||{date:r.date,lvl:0,n:0};p.n++;p.lvl=Math.max(p.lvl,+r.reps);if(dayNum(p.date)<n)p.date=r.date;p.z=r.exercise;
    }
  });
  // notată o singură dată, iar zona a trecut de atunci (0 din 10): nu mai spune nimic despre exercițiu
  Object.keys(pain).forEach(function(e){var p=pain[e];if(p.n===1&&ok[p.z]>=dayNum(p.date))delete pain[e];else delete p.z;});
  Object.keys(by).forEach(function(d){Object.keys(by[d]).forEach(function(e){done[e]=(done[e]||0)+1;});});
  (days||[]).forEach(function(x){trained[x.dk]=Object.keys(by).filter(function(d){return x.names.filter(function(n){return by[d][n];}).length>=2;}).length;});
  return {hist:{trained:trained,done:done},pain:pain};
}
// ═══ v244 — VERIFICAREA PLANULUI DUPĂ EVOLUȚIE ═══
// Ownerul, 26 dec 2026: „antrenorul, pe baza a ce ai ales tu, pe baza a ce ai modificat, pe baza evoluției… în anumite zile nu prea face,
// să-ți recomande și ajustări… și la cerere, dar să ți-l dea și el, la anumite perioade, dacă e nevoie”.
// planCheck spune cum e planul pe hârtie; planReview spune cum merge în viață și care e CAUZA, ca să nu schimbăm exerciții când lipsesc
// de fapt antrenamente, somn sau mâncare. Ordinea: pauză → prea devreme → cât ai venit → cum ai crescut → bine.
// o = {weeks: săptămânile încheiate, cea mai veche întâi: [{p plănuite, d făcute, x iertată, miss: [zilele (0–6) al căror antrenament n-a
//        fost făcut nici în altă zi] | null (nu știm), got: {mușchi: seturi}}],
//   off: 'ret' | 'busy' | 'cold' | null, lifts: [{name, st: 'up' | 'flat' | 'down' | 'new'}] exercițiile de bază,
//   fresh: planul s-a schimbat de curând (săptămânile dinainte nu se judecă),
//   sleep, energy: media pe două săptămâni (1–10) | null, kcal: 1 când greutatea scade prea repede, cut: greutatea scade cum trebuie,
//   real, min: cât țin antrenamentele de fapt și în plan, enough: {mușchi: seturi destule}, has: {mușchi: seturi în plan}}
// → {kind: 'off'|'early'|'day'|'time'|'att'|'rest'|'food'|'cut'|'stall'|'ok', att:{d, p, n, avg}, day:{wd, miss, of, row} | null,
//    lifts:{up, flat, n, names}, long, short: [{m, got, has}] mușchii care au primit puțin deși planul îi are, run: de câte săptămâni la rând}
var RV_WEEKS=8,RV_MIN=3,RV_LOW=0.75,RV_REST=5.5,RV_GAP_DAYS=28,RV_LONG=25;
function planReview(o){
  o=o||{};var W=(o.weeks||[]).filter(function(w){return w&&!w.x&&w.p>0;}).slice(-RV_WEEKS),d=0,p=0,out={kind:'ok',off:o.off||null,day:null,short:[],run:0,fresh:!!o.fresh};
  W.forEach(function(w){d+=Math.min(w.d,w.p);p+=w.p;});
  out.att={d:d,p:p,n:W.length,avg:W.length?Math.round(d/W.length*10)/10:0,need:W.length?Math.round(p/W.length):0};
  // ziua care lipsește: în cel puțin 3 din ultimele 4 săptămâni în care omul s-a antrenat, și mai des decât oricare alta
  var K=W.filter(function(w){return w.miss;}),L=K.filter(function(w){return w.d>0;}).slice(-4),c={};L.forEach(function(w){w.miss.forEach(function(i){c[i]=(c[i]||0)+1;});});
  var k=Object.keys(c).sort(function(a,b){return c[b]-c[a];}),one=false;
  if(L.length>=RV_MIN&&k.length&&c[k[0]]>=3&&(k.length<2||c[k[1]]<c[k[0]])){
    out.day={wd:+k[0],miss:c[k[0]],of:L.length,row:L.every(function(w,i){return w===W[W.length-L.length+i];})}; // row = chiar ultimele, fără săptămâni goale între ele
    // e cauza doar dacă în rest vii: altfel planul e prea mult, iar ziua e doar una dintre cele care lipsesc
    var op=0,od=0;K.forEach(function(w){op+=w.p-1;od+=w.p-1-w.miss.filter(function(i){return i!==out.day.wd;}).length;});one=op>0&&od/op>=RV_LOW;
  }
  var up=0,flat=[],down=0,n=0;(o.lifts||[]).forEach(function(x){if(x.st==='new')return;n++;if(x.st==='up')up++;else{flat.push(x.name);if(x.st==='down')down++;}});
  out.lifts={up:up,flat:flat.length,down:down,n:n,names:flat};
  out.long=!!(o.real&&o.min&&o.real>=o.min+RV_LONG);
  // ce ai primit de fapt: media pe săptămână a fiecărui mușchi mare, unde planul are destul
  var G=W.filter(function(w){return w.got;}),E=o.enough||{},H=o.has||{};
  if(G.length>=RV_MIN)PC_BIG.forEach(function(m){
    if(!(H[m]>=E[m]))return;var t=0;G.forEach(function(w){t+=w.got[m]||0;});t=t/G.length;
    var run=0;for(var i=G.length-1;i>=0&&(G[i].got[m]||0)<E[m];i--)run++;
    if(Math.round(t)<E[m]||run>=RV_MIN)out.short.push({m:m,got:Math.round(t*10)/10,has:H[m],run:run});
  });
  out.short.sort(function(a,b){return a.got-b.got;});out.run=out.short.reduce(function(a,x){return Math.max(a,x.run);},0);
  var tired=(o.sleep!=null&&o.sleep<RV_REST)||(o.energy!=null&&o.energy<RV_REST);out.tired=tired;
  if(o.off)out.kind='off';
  else if(W.length<RV_MIN||d<6)out.kind='early';
  else if(one)out.kind='day'; // și când celelalte zile ies toate: o zi din patru care lipsește mereu e tot „75 %”
  else if(d/p<RV_LOW)out.kind=out.long?'time':'att';
  // greutatea scade cum trebuie, iar forța se ține = rezultat bun; dacă scade și forța, întâi mâncarea (Murphy și Koehler 2022)
  else if(flat.length>=2&&flat.length*2>=n)out.kind=tired?'rest':o.kcal===1||(o.cut&&down)?'food':o.cut?'cut':'stall';
  return out;
}
// ÎN CE ZI PUI ANTRENAMENTUL CARE NU-ȚI IESE. o = {days: zilele de antrenament (0–6), away: ziua care lipsește, got: [7 × de câte ori s-a
// antrenat în ziua aceea în ultimele săptămâni], skip: zilele cu instructorul: nu se pot alege, dar sunt tot antrenament}
// → [{d, run: cele mai multe zile la rând cu ea, got}], întâi cea recomandată: fără trei zile la rând, apoi o zi în care a mai venit
function dayChoices(o){
  var base=(o.days||[]).filter(function(d){return d!==o.away;}),got=o.got||[],skip=o.skip||[],out=[];
  for(var d=0;d<7;d++){
    if(d===o.away||base.indexOf(d)>=0||skip.indexOf(d)>=0)continue;
    var on=base.concat(skip,[d]),run=0,i,k;
    for(i=0;i<7;i++){for(k=0;k<7&&on.indexOf((i+k)%7)>=0;k++);run=Math.max(run,k);}
    out.push({d:d,run:run,got:got[d]||0,s:Math.max(0,run-2)*10-Math.min(got[d]||0,4)*2+((d-o.away+7)%7)*.1});
  }
  out.sort(function(a,b){return a.s-b.s;});
  return out.map(function(x){return {d:x.d,run:x.run,got:x.got};});
}
// Când o propune antrenorul singur: o dată la capătul fiecărui ciclu, sau mai devreme doar cu un semnal limpede (aceeași zi lipsește mereu, ori
// un mușchi mare primește prea puțin trei săptămâni la rând), dar nu mai des de o dată la patru săptămâni.
// o = {edge: capătul de ciclu | null, doneId, last: ziua ultimei verificări ('aaaa-ll-zz'), ref, rev: planReview,
// late: o propunere amânată a ajuns la termen} → null | 'later' | 'cycle' | 'day' | 'short'
function planReviewDue(o){
  var r=o.rev;if(!r||r.kind==='off'||r.kind==='early')return null;
  if(o.late)return 'later'; // o propunere amânată a ajuns la termen
  if(o.edge!=null)return String(o.doneId)===String(o.edge)?null:'cycle';
  if(o.last&&dayNum(o.ref||new Date())-dayNum(o.last)<RV_GAP_DAYS)return null;
  if(r.day)return 'day';
  return r.run>=RV_MIN?'short':null;
}
// O singură propunere pentru săptămâna care vine, în ordinea importanței
function weeklyVerdict(o){
  if(o.pain&&(o.pain.level==='hold'||o.pain.level==='swap'))return {kind:'pain',zone:o.pain.zone};
  if(o.adherence&&o.adherence.planned>0&&o.adherence.pct!=null&&o.adherence.pct<75)return {kind:'adherence',done:o.adherence.done,planned:o.adherence.planned};
  if(o.pullPush&&o.pullPush.low)return {kind:'pullpush',ratio:o.pullPush.ratio};
  if(o.subBand&&o.subBand.length)return {kind:'volume',group:o.subBand[0]};
  return {kind:'ok'};
}

// ═══ BUG 5 — COMPOZIȚIA CORPORALĂ ═══
// US Navy, în cm. Bărbat: 495 / (1,0324 − 0,19077·log10(talie − gât) + 0,15456·log10(înălțime)) − 450
function navyBF(waist,neck,height,sex,hip){
  waist=+waist||0;neck=+neck||0;height=+height||0;hip=+hip||0;
  if(!waist||!neck||!height||sex==='N')return null;
  var bf;
  if(sex==='F'){
    if(!hip||waist+hip<=neck)return null;
    bf=495/(1.29579-0.35004*Math.log10(waist+hip-neck)+0.22100*Math.log10(height))-450;
  }else{
    if(waist<=neck)return null;
    bf=495/(1.0324-0.19077*Math.log10(waist-neck)+0.15456*Math.log10(height))-450;
  }
  if(isNaN(bf)||bf<3||bf>60)return null;
  return Math.round(bf*10)/10;
}
// measurements: rânduri „masuratoare" (orice ordine) → tabel vechi → nou
function bodyCompTable(measurements,height,sex){
  return (measurements||[]).map(function(m){return {m:m,n:dayNum(m.date)};}).filter(function(x){return x.n!=null;})
    .sort(function(a,b){return a.n-b.n;}).map(function(x){
      var m=x.m,w=+m.weight||null,wa=+m.waist||null,ne=+m.neck||null;
      var bf=navyBF(wa,ne,height,sex,m.hip);
      var need=[];
      if(wa&&!ne)need.push('gât');
      if(sex==='F'&&wa&&ne&&!(+m.hip))need.push('șolduri');
      return {
        date:roDate(x.n),weight:w,waist:wa,neck:ne,bf:bf,
        lean:(bf!=null&&w)?Math.round(w*(1-bf/100)*10)/10:null,
        whtr:(wa&&+height)?Math.round(wa/height*1000)/1000:null,
        need:need
      };
    });
}

// ═══ ÎMBUNĂTĂȚIRI ═══
// Greutatea: media pe ultimele 7 zile + trendul (regresie liniară pe 28 de zile), în kg/săptămână.
// Se afișează doar cu ≥ 4 cântăriri în ultimele 14 zile (altfel media ar fi o singură zi).
function weightTrend(measurements,ref){
  var refN=dayNum(ref||new Date());
  var pts=(measurements||[]).map(function(m){return {n:dayNum(m.date),w:+m.weight||0};})
    .filter(function(p){return p.n!=null&&p.w>0&&p.n<=refN;}).sort(function(a,b){return a.n-b.n;});
  var last14=pts.filter(function(p){return p.n>refN-14;}).length;
  var w7=pts.filter(function(p){return p.n>refN-7;});
  var ma7=w7.length?Math.round(w7.reduce(function(a,p){return a+p.w;},0)/w7.length*10)/10:null;
  var w28=pts.filter(function(p){return p.n>refN-28;});
  var trend=null;
  if(w28.length>=4&&(w28[w28.length-1].n-w28[0].n)>=10){
    var mx=0,my=0;w28.forEach(function(p){mx+=p.n;my+=p.w;});mx/=w28.length;my/=w28.length;
    var num=0,den=0;w28.forEach(function(p){num+=(p.n-mx)*(p.w-my);den+=(p.n-mx)*(p.n-mx);});
    if(den>0)trend=Math.round(num/den*7*100)/100;
  }
  return {ma7:ma7,count7:w7.length,count14:last14,trendPerWeek:trend,enough:last14>=4&&w7.length>=1,last:pts.length?pts[pts.length-1]:null};
}
// Tracțiune / împingere: seturi directe; classify(name) → 'pull' | 'push' | null
function pullPush(entries,classify){
  var pull=0,push=0;
  (entries||[]).forEach(function(e){
    var c=classify(e.name),s=+e.sets||0;
    if(c==='pull')pull+=s;else if(c==='push')push+=s;
  });
  var ratio=push>0?Math.round(pull/push*100)/100:null;
  return {pull:pull,push:push,ratio:ratio,low:ratio!==null&&ratio<1};
}

// ── v144 — Plan: „M-am răzgândit" (ultima schimbare din Plan se poate anula) ──
// Înaintea unei schimbări se păstrează copia cheilor de plan; get(k) întoarce șirul salvat sau null/undefined.
var PLAN_UNDO_HOURS=48;
function planSnapshot(get,keys,nowMs){
  var o={ts:nowMs,keys:{}};
  (keys||[]).forEach(function(k){var v=get(k);o.keys[k]=(v===undefined||v===null)?null:String(v);});
  return o;
}
function planUndoValid(snap,nowMs,hours){
  if(!snap||!snap.keys||typeof snap.ts!=='number'||isNaN(snap.ts))return false;
  var d=nowMs-snap.ts;
  // ceasul telefonului se mai potrivește singur cu câteva secunde înapoi: până la o oră „din viitor" e tot bună
  return d>=-3600000&&d<=(hours||PLAN_UNDO_HOURS)*3600000;
}
// Ce trebuie scris ca totul să fie ca înainte: [{k,v}], v = null → cheia se șterge. Doar cheile care s-au schimbat.
function planRestoreOps(snap,get){
  var ops=[];
  if(!snap||!snap.keys)return ops;
  Object.keys(snap.keys).forEach(function(k){
    var was=snap.keys[k],cur=get(k);cur=(cur===undefined||cur===null)?null:String(cur);
    if(was!==cur)ops.push({k:k,v:was});
  });
  return ops;
}
// „cam N de minute": media duratelor scrise în program („~62 min", „45–60 min"), rotunjită la 5; null dacă nu au cifre
function planMinutes(durations){
  var sum=0,n=0;
  (durations||[]).forEach(function(d){
    var m=String(d==null?'':d).match(/\d+/g);if(!m)return;
    var a=0;m.slice(0,2).forEach(function(x){a+=parseInt(x,10);});
    sum+=a/Math.min(2,m.length);n++;
  });
  return n?Math.max(5,Math.round(sum/n/5)*5):null;
}
// O săptămână din jurnal, luni–duminică: câte seturi și câte exerciții are fiecare zi
function weekLog(rows,monday){
  var m=dayNum(monday),out=[],by={};
  if(m==null)return out;
  for(var i=0;i<7;i++){out.push({date:roDate(m+i),sets:0,exercises:0});by[out[i].date]={i:i,ex:{}};}
  (rows||[]).forEach(function(r){
    if(!r||r.type!=='antrenament')return;
    var b=by[r.date];if(!b)return;
    out[b.i].sets++;
    if(!b.ex[r.exercise]){b.ex[r.exercise]=1;out[b.i].exercises++;}
  });
  return out;
}

// ── v155 — Antrenamentul mutat: făcut în altă zi din aceeași săptămână ──
// plan = 7 chei (antrenamentul plănuit pe fiecare zi, luni–duminică) · done = 7 × null sau cheia antrenamentului
// recunoscut în jurnal în ziua aceea · train(cheie) = e antrenament de forță (implicit: orice cheie).
// Ziua j a făcut antrenamentul altei zile i (i ≠ j, plan[i] = done[j], plan[j] ≠ done[j], iar ziua i nu l-a făcut chiar ea).
// Se caută întâi înapoi (zi recuperată), apoi înainte (făcut mai devreme). Rezultat: {from:{i:j}, to:{j:i}}.
function weekMoves(plan,done,train){
  var out={from:{},to:{}},i,j,k,x;
  plan=plan||[];done=done||[];
  for(j=0;j<7;j++){
    x=done[j];if(!x||plan[j]===x||(train&&!train(x)))continue;
    var order=[];for(k=j-1;k>=0;k--)order.push(k);for(k=j+1;k<7;k++)order.push(k);
    for(k=0;k<order.length;k++){
      i=order[k];
      if(out.from[i]!=null||plan[i]!==x||done[i]===x)continue;
      out.from[i]=j;out.to[j]=i;break;
    }
  }
  return out;
}

// ── v145 — Plan, partea 2: săptămâna schimbată ──
// Fiecare zi are o stare: 0 = pauză, 1 = antrenament, 2 = fără echipament. Antrenorul așază ce a rămas din săptămână:
// ce e făcut rămâne pe loc; dacă zilele nu ajung, unul devine „Tot corpul", scurt; cu cel mult două zile în toată
// săptămâna sunt doar antrenamente scurte, iar săptămâna se reia (hold). Fără niciun antrenament = săptămână de pauză.
var WEEK_SHORT='~scurt';
// o.rest = antrenamentele care mai sunt de făcut (cele pe care săptămâna obișnuită le are de la ziua „from" încolo,
// în ordine; ce a trecut nu se recuperează aici) · o.st = cele 7 stări · o.from = prima zi care se poate schimba (0–7)
// o.done = câte antrenamente sunt deja făcute săptămâna asta (cu cel păstrat pentru azi) · o.doneReal = câte dintre
// ele sunt întregi (nu scurte) · o.bwRank = {cheie: rang}, mai mic = merge mai bine doar cu corpul
function arrangeWeek(o){
  o=o||{};
  var st=o.st||[],from=Math.max(0,Math.min(7,o.from||0)),rest=(o.rest||[]).slice(),rank=o.bwRank||{};
  var done=o.done||0,realTaken=o.doneReal==null?done:o.doneReal,i;
  var left=rest.length,free=[];
  for(i=from;i<7;i++)if(st[i]===1||st[i]===2)free.push(i);
  var asked=free.length,total=done+free.length,q;
  if(free.length>=rest.length)q=rest.slice();
  else if(total<=2)q=free.map(function(){return WEEK_SHORT;});
  else{q=rest.slice(0,free.length-1);q.push(WEEK_SHORT);}
  free=free.slice(0,q.length);
  var days=[null,null,null,null,null,null,null];
  function rk(k){return rank[k]==null?(k===WEEK_SHORT?50:99):rank[k];}
  // zilele fără echipament primesc întâi ce merge bine doar cu corpul
  free.filter(function(d){return st[d]===2;}).forEach(function(d){
    var best=0;for(var k=1;k<q.length;k++)if(rk(q[k])<rk(q[best]))best=k;
    days[d]={k:q.splice(best,1)[0],bw:1};
  });
  free.filter(function(d){return st[d]!==2;}).forEach(function(d){days[d]={k:q.shift()};});
  var n=0,shorts=0,bws=0,full=0,lastDay=-1;
  days.forEach(function(x,d){if(!x)return;n++;lastDay=d;if(x.k===WEEK_SHORT){shorts++;x.sh=1;}else full++;if(x.bw)bws++;});
  return {days:days,n:n,shorts:shorts,bws:bws,full:full,asked:asked,extra:asked-n,left:left,done:done,
    hold:realTaken===0&&full===0,shortLast:shorts>0&&lastDay>=0&&days[lastDay].k===WEEK_SHORT};
}
// Cheia din program a unei zile așezate: „luni", „luni~bw", „~scurt", „~scurt~bw"
// bw: true = varianta doar cu corpul (~bw), 'g' = varianta doar cu gantere (~gan, v243)
var KIT_BW={bw:true,g:'g'};
function weekDayKey(x){return x?String(x.k)+(x.bw==='g'?'~gan':x.bw?'~bw':''):null;}
function weekBaseKey(key){key=String(key||'');var b=key.replace(/~(bw|gan)$/,'');return {k:b,bw:/~gan$/.test(key)?'g':b!==key,sh:b===WEEK_SHORT};}
// O săptămână schimbată, așa cum e păstrată: {st:[7], days:[7 × null|{k,bw}], from, hold}; keys = antrenamentele care există acum
function weekPlanValid(wp,keys){
  if(!wp||!wp.st||!wp.days||wp.st.length!==7||wp.days.length!==7)return false;
  if(typeof wp.from!=='number'||wp.from<0||wp.from>7)return false;
  for(var i=0;i<7;i++){
    if(wp.st[i]!==0&&wp.st[i]!==1&&wp.st[i]!==2)return false;
    var x=wp.days[i];
    if(x===null||x===undefined)continue;
    if(typeof x!=='object'||typeof x.k!=='string')return false;
    if(x.k!==WEEK_SHORT&&(keys||[]).indexOf(x.k)<0)return false;
  }
  return true;
}
// ═══ v225, v243: „MI S-A SCHIMBAT PROGRAMUL”. Omul spune o dată de când până când, câte antrenamente poate și ce are la îndemână:
//   'short' = două antrenamente scurte de tot corpul (WEEK_SHORT) pe săptămână, cu aceleași greutăți, nicio creștere. Forța se ține
//   până la 32 de săptămâni cu puține seturi, dacă greutatea rămâne; după 60 de ani, cu două zile și 2–3 seturi (Spiering 2021):
//   de aici două zile a câte 3 seturi. 'full' = zilele lui, cu alt echipament (kit). 'none' = pauză.
// O săptămână fără niciun antrenament întreg, cu echipamentul lui, nu se numără din cele 8 (`hold`).
var BUSY_PER_WEEK=2,CHANGE_MAX=56;
// Zilele: `need` din zilele obișnuite de la `from` încolo, cât mai depărtate una de alta (ca mușchii să se refacă); întâi cele mai devreme
function busyDays(usual,from,need){
  var c=(usual||[]).filter(function(d){return d>=from;}).sort(function(a,b){return a-b;}),i,j,best=null,g,bg=-1;
  if(need<=0)return [];
  if(need===1)return c.length?[c[0]]:(from<7?[from]:[]);
  for(i=0;i<c.length;i++)for(j=i+1;j<c.length;j++){g=Math.min(c[j]-c[i],7-(c[j]-c[i]));if(g>bg){bg=g;best=[c[i],c[j]];}}
  if(best&&bg>=2)return best;
  // zilele obișnuite sunt lipite sau prea puține: a doua zi se pune la cel puțin două zile distanță, dacă încape
  var a=c.length?c[0]:from;
  if(a>6)return [];
  return a+3<=6?[a,a+3]:(a+2<=6?[a,a+2]:(best||[a]));
}
// o: {from, until (ISO, cu ambele zile), mode:'short'|'full'|'none', kit: null | 'bw' doar corpul | 'g' doar gantere, mon: lunea de acum,
// first: prima zi (0–6) care se mai poate schimba săptămâna asta (7 = niciuna), done: antrenamente făcute săptămâna asta, full: câte din
// ele întregi, cu echipamentul lui, week(luni) → [7 × null | {k, bw}] = cum arată săptămâna fără schimbare, ext(luni, zi) → zi cu
// instructorul, no(luni, [luni care nu se numără]) → numărul ei în ciclu, curFrom: de unde era deja schimbată săptămâna asta}.
// → {from, until, plans: {luni: săptămâna schimbată}, days: [zilele unei săptămâni întregi], list: [datele antrenamentelor din perioadă],
// n: câte sunt, ch: câte zile se schimbă, held: [lunile care nu se numără]}
function changePlan(o){
  var m0=dayNum(o.mon),u=dayNum(o.until),f=Math.max(dayNum(o.from),m0+o.first),out={from:isoOfNum(f),until:o.until,plans:{},days:[],list:[],n:0,ch:0,held:[]};
  if(u<f)return out;
  for(var m=mondayOf(f);m<=u;m+=7){
    var cur=m===m0,mon=isoOfNum(m),was=o.week(mon),a=Math.max(f-m,0),b=Math.min(u-m,6),days=was.slice(),i,ch=0;
    var ext=[0,1,2,3,4,5,6].map(function(d){return !!(o.ext&&o.ext(mon,d));});
    if(o.mode==='short'){
      var usual=[],all=a===0&&b===6,need=BUSY_PER_WEEK;
      for(i=a;i<=b;i++){if(was[i]&&!ext[i])usual.push(i);days[i]=null;}
      // o săptămână prinsă doar în parte nu primește zile noi: cel mult două din zilele ei obișnuite devin scurte, iar ce s-a făcut deja
      // săptămâna asta se scade (măcar una rămâne, dacă a spus că poate)
      if(!all)need=Math.min(usual.length,cur&&b===6?Math.max(1,need-(o.done||0)):need);
      busyDays(usual,a,need).filter(function(d){return !ext[d]&&(all||usual.indexOf(d)>=0);}).forEach(function(d){days[d]={k:WEEK_SHORT,bw:o.kit?KIT_BW[o.kit]:(was[d]?was[d].bw:false)};});
    }else for(i=a;i<=b;i++){if(o.mode==='none')days[i]=null;else if(days[i]&&o.kit)days[i]={k:days[i].k,bw:days[i].bw===true?true:KIT_BW[o.kit]};}
    for(i=a;i<=b;i++){if(days[i]&&!ext[i]){out.n++;out.list.push(isoOfNum(m+i));}if(weekDayKey(days[i])!==weekDayKey(was[i]))ch++;}
    if(a===0&&b===6&&!out.days.length)out.days=days.map(function(x,d){return x&&!ext[d]?d:-1;}).filter(function(d){return d>=0;});
    if(!ch)continue;
    out.ch+=ch;
    var whole=(cur&&o.full>0)||days.some(function(x,d){return x&&x.k!==WEEK_SHORT&&weekDayKey(x)===weekDayKey(was[d])&&(!cur||d>=o.first);});
    // săptămâna ușoară se numără și făcută altfel: și pauza, și antrenamentele mai simple țin loc de ea, o singură dată
    var hold=!whole&&o.no(mon,out.held)!==8;
    if(hold)out.held.push(mon);
    out.plans[mon]={st:days.map(function(x){return x?(x.bw===true?2:1):0;}),days:days,from:cur?Math.min(a,o.curFrom==null?7:o.curFrom):0,hold:hold,busy:1,ts:o.ts||0};
  }
  return out;
}
// {from, until} dacă perioada ține la data dată (ISO), altfel null
function busyAt(b,iso){return b&&typeof b==='object'&&/^\d{4}-\d\d-\d\d$/.test(b.from||'')&&/^\d{4}-\d\d-\d\d$/.test(b.until||'')&&b.from<=iso&&iso<=b.until?b:null;}
// Antrenamentul scurt, de tot corpul: câte un exercițiu de bază pentru picioare, împins și tras, plus a doua mișcare
// de picioare. workouts = [{key, list:[{name, star, group:'push'|'pull'|'legs'|'core', pattern}]}], în ordinea săptămânii.
function shortWorkout(workouts,max){
  max=max||4;
  var cand=[],seen={},used={},out=[];
  (workouts||[]).forEach(function(w){
    (w.list||[]).forEach(function(e,i){
      if(!e||!e.name||seen[e.name])return;seen[e.name]=1;
      cand.push({key:w.key,idx:i,name:e.name,star:!!e.star,group:e.group||'core',pattern:e.pattern||null});
    });
  });
  function take(g,notPattern){
    var c=null;
    [true,false].some(function(star){
      for(var i=0;i<cand.length;i++){
        var x=cand[i];
        if(used[x.name]||x.star!==star||(g&&x.group!==g))continue;
        if(notPattern&&x.pattern===notPattern)continue;
        c=x;return true;
      }
      return false;
    });
    if(c){used[c.name]=1;out.push(c);}
    return c;
  }
  var legs=take('legs');take('push');take('pull');
  if(legs&&legs.pattern)take('legs',legs.pattern);
  // program fără una dintre grupe: completăm cu ce mai are de bază, ca să nu rămână un antrenament de un exercițiu
  while(out.length<Math.min(3,max)){
    var more=null;
    for(var i=0;i<cand.length;i++){if(!used[cand[i].name]&&cand[i].star&&cand[i].group!=='core'){more=cand[i];break;}}
    if(!more)break;
    used[more.name]=1;out.push(more);
  }
  return out.slice(0,max);
}
// Antrenamentele de „cam 30 de minute": exercițiile de bază, completate până la trei cu primele accesorii; ordinea rămâne
function trimWorkout(list,max){
  max=max||3;list=list||[];
  if(list.length<=max)return list.slice();
  var keep={},n=0,i;
  for(i=0;i<list.length&&n<max;i++)if(list[i]&&list[i].star){keep[i]=1;n++;}
  for(i=0;i<list.length&&n<max;i++)if(!keep[i]){keep[i]=1;n++;}
  return list.filter(function(e,j){return keep[j];});
}
// ═══ SUPERSETURI (opțiune): două exerciții făcute pe rând, cu o singură pauză după amândouă, ca antrenamentul să țină mai puțin.
// Aceleași exerciții și aceleași seturi. După studii: împins + tras păstrează repetările, mușchi diferiți cam la fel, aceiași
// mușchi pierd (meta-analiza din 2025, PMC12011898); aceleași rezultate după 8 săptămâni cu ~20 s între exerciții și 2 minute
// după amândouă (Burke 2025). De aici regulile din supersetPairs:
//   - niciodată doi mușchi la fel, și nici un exercițiu mare de picioare cu alt exercițiu mare (te lasă fără suflu);
//   - genuflexiunile și îndreptările cu bara rămân singure (grele și tehnice);
//   - cel mult un aparat, un cablu sau o bară la o pereche (al doilea se face pe loc, cu ganterele sau cu corpul);
//   - nu se leagă ce te-ar pune să muți discurile la fiecare set (ganterele cu discuri: două mânere, sau patru cu o.db2);
//   - un exercițiu nou se face întâi separat (first);
//   - exercițiul al doilea vine mai devreme, deci nu are voie să obosească mușchii celor sărite (between).
var SS_TRANS=20,SS_REST_BIG=120,SS_REST_SMALL=90,SS_MAX=2;
var SS_LOAD={push_h:['piept','triceps','umar'],push_v:['umar','triceps'],izo_piept:['piept','umar'],izo_umeri:['umar'],triceps:['triceps'],
  pull:['spate','biceps','umar_spate','priza'],spate_post:['umar_spate'],biceps:['biceps'],squat:['cvadriceps','fesieri','trunchi'],
  hinge:['ischio','fesieri','trunchi','priza'],glute:['fesieri','ischio'],lunge:['cvadriceps','fesieri'],gambe:['gambe'],core:['trunchi'],lombar:['trunchi']};
function ssLoad(x){
  var l=(SS_LOAD[x.pattern]||[]).slice(),eq=x.eq||[];
  if(x.pattern==='squat'&&x.sub==='iso')l=['cvadriceps'];
  if(x.pattern==='hinge'&&x.sub==='knee')l=['ischio'];
  if(x.pattern==='pull'&&!x.compound)l=['spate','piept','triceps','umar_spate']; // pullover
  if(x.pattern==='pull'&&eq.indexOf('bara')>=0)l.push('trunchi'); // ramatul aplecat ține și spatele
  if(/^push/.test(x.pattern)&&!eq.length)l.push('trunchi'); // flotările
  if(/^(gambe|lunge)$/.test(x.pattern)&&eq.indexOf('gantere')>=0)l.push('priza');
  if(x.pattern==='gambe'&&eq.indexOf('kettlebell')>=0)l.push('priza');
  return l;
}
function ssShare(a,b,noGrip){var lb=ssLoad(b);return ssLoad(a).some(function(m){return !(noGrip&&m==='priza')&&lb.indexOf(m)>=0;});}
function ssSolo(x){return (x.eq||[]).indexOf('bara')>=0&&/^(squat|hinge)$/.test(x.pattern);}
function ssHeavy(x){return !!x.compound&&(x.eq||[]).length>0&&/^(squat|hinge|lunge)$/.test(x.pattern);}
function ssStation(x){return (x.eq||[]).some(function(q){return /^(bara|cablu|aparate|tractiuni)$/.test(q);});}
function ssOpposite(a,b){
  var is=function(x,y){
    if(/^push_/.test(x.pattern)&&y.pattern==='pull'&&y.compound)return true;
    if(x.pattern==='triceps'&&y.pattern==='biceps')return true;
    if(x.pattern==='izo_piept'&&y.pattern==='spate_post')return true;
    return x.pattern==='squat'&&x.sub==='iso'&&y.pattern==='hinge'&&y.sub==='knee';
  };
  return is(a,b)||is(b,a);
}
// Pauza după pereche: 2 minute când e în ea un exercițiu de bază, altfel 90 s; cu o pauză fixă aleasă de om, aceea
function supersetRest(a,b,fixed){return fixed>0?fixed:((a.star||b.star)?SS_REST_BIG:SS_REST_SMALL);}
// Câte secunde de pauză se câștigă față de a le face separat
function supersetSaved(a,b,fixed){
  var r=function(x){return fixed>0?fixed:(x.star?150:90);},na=+a.sets||0,nb=+b.sets||0,m=Math.min(na,nb);
  return Math.max(0,na*r(a)+nb*r(b)-(m*(SS_TRANS+supersetRest(a,b,fixed))+(na-m)*r(a)+(nb-m)*r(b)));
}
// De ce nu se pot lega ('' = se pot). items = [{name, pattern, sub, compound, star, sets, eq, plate:'bar'|'db'|null, dbN, need:{disc: bucăți}, first}]
function supersetBlock(items,i,j,o){
  o=o||{};var a=items[i],b=items[j];
  if(!a||!b||!SS_LOAD[a.pattern]||!SS_LOAD[b.pattern])return 'necunoscut';
  if(ssShare(a,b))return 'muschi';
  if(ssSolo(a)||ssSolo(b)||(ssHeavy(a)&&b.compound)||(ssHeavy(b)&&a.compound))return 'greu';
  if(ssStation(a)&&ssStation(b))return 'aparat';
  for(var k=i+1;k<j;k++)if(SS_LOAD[(items[k]||{}).pattern]&&ssShare(items[k],b,true))return 'ordine';
  if(a.plate==='db'&&b.plate==='db'&&(a.dbN||2)+(b.dbN||2)>(o.db2?4:2))return 'gantere';
  if(o.counts&&a.need&&b.need)for(var p in a.need)if(o.counts[p]!=null&&a.need[p]+(b.need[p]||0)>o.counts[p])return 'discuri';
  if(a.first||b.first)return 'nou';
  return '';
}
// Perechile unui antrenament: cel mult două, cele care câștigă cel mai mult timp, întâi cele cu mușchi opuși.
// Întoarce [{a, b (indexuri, a < b), opp, rest, saved}], în ordinea din antrenament
function supersetPairs(items,o){
  o=o||{};items=items||[];
  var all=[],best=[],bs=0,i,j;
  for(i=0;i<items.length;i++)for(j=i+1;j<items.length;j++){
    if(supersetBlock(items,i,j,o))continue;
    var a=items[i],b=items[j],opp=ssOpposite(a,b),sv=supersetSaved(a,b,o.fixed);
    if(sv<60)continue;
    all.push({a:i,b:j,opp:opp,rest:supersetRest(a,b,o.fixed),saved:sv,w:sv*(opp?1:(a.star&&b.star?0.5:(a.star||b.star?0.6:0.9)))-(j-i)});
  }
  (function go(from,cur,sum){
    if(sum>bs+1e-9){bs=sum;best=cur.slice();}
    if(cur.length>=SS_MAX)return;
    for(var k=from;k<all.length;k++){
      var q=all[k];
      if(cur.some(function(c){return c.a===q.a||c.a===q.b||c.b===q.a||c.b===q.b;}))continue;
      go(k+1,cur.concat([q]),sum+q.w);
    }
  })(0,[],0);
  return best.sort(function(x,y){return x.a-y.a;}).map(function(q){return {a:q.a,b:q.b,opp:q.opp,rest:q.rest,saved:q.saved};});
}
// Ordinea în care se fac exercițiile: al doilea din pereche vine imediat după primul
function supersetOrder(n,pairs){
  var out=[],by={},skip={},i;
  (pairs||[]).forEach(function(p){by[p.a]=p.b;skip[p.b]=1;});
  for(i=0;i<n;i++){if(skip[i])continue;out.push(i);if(by[i]!=null)out.push(by[i]);}
  return out;
}
// Varianta „fără echipament" a unui antrenament. items = [{name, pattern, group, needsEq, star}];
// pool = exercițiile care se fac doar cu corpul [{id,name,pattern,prio,level,risky,starEligible,unilateral,timeBased,regressionOf}].
// Întoarce [{name, from, id|null, kept, star, unilateral, timeBased}]; ce nu are variantă se scoate.
var BW_FALLBACK={izo_piept:'push_h',izo_umeri:'push_v',glute:'hinge',lunge:'squat',spate_post:'pull',biceps:'pull',triceps:'push_h',gambe:'squat'};
var BW_GROUP_PATTERN={push:'push_h',pull:'pull',legs:'squat',core:'core'};
function bodyweightList(items,pool,opts){
  opts=opts||{};items=items||[];pool=pool||[];
  var used={},usedId={},out=[];
  items.forEach(function(it){if(it&&!it.needsEq)used[it.name]=1;});
  // varianta mai ușoară / mai grea a unui exercițiu deja pus nu se pune lângă el (ar fi aceeași mișcare de două ori)
  function related(x){
    if(x.regressionOf&&usedId[x.regressionOf])return true;
    for(var i=0;i<pool.length;i++)if(pool[i].regressionOf&&used[pool[i].name]&&(pool[i].regressionOf===x.id||pool[i].regressionOf===x.regressionOf))return true;
    return false;
  }
  function find(pattern,star){
    if(!pattern)return null;
    var c=pool.filter(function(x){
      if(x.pattern!==pattern||used[x.name]||related(x))return false;
      if(opts.beginner&&(x.level>1||x.risky))return false;
      if((x.easyOnly||x.from60)&&!opts.beginner||(x.from60&&!opts.senior))return false;
      return true;
    }).sort(function(a,b){
      if(star&&!!a.starEligible!==!!b.starEligible)return a.starEligible?-1:1;
      return (a.prio||0)-(b.prio||0);
    });
    if(!c.length)return null;
    // v222: începătorul pornește cu varianta ușoară, dacă nu face deja exercițiul întreg (opts.known)
    if(opts.beginner&&!(opts.known||{})[c[0].name])for(var k=0;k<c.length;k++)if(c[k].regressionOf===c[0].id)return c[k];
    return c[0];
  }
  items.forEach(function(it){
    if(!it||!it.name)return;
    if(!it.needsEq){out.push({name:it.name,from:it.name,id:null,kept:true,star:!!it.star});return;}
    var alt=find(it.pattern,it.star)||find(BW_FALLBACK[it.pattern],it.star)||find(BW_GROUP_PATTERN[it.group],it.star);
    if(!alt)return;
    used[alt.name]=1;if(alt.id)usedId[alt.id]=1;
    out.push({name:alt.name,from:it.name,id:alt.id||null,kept:false,star:!!it.star&&!!alt.starEligible,unilateral:!!alt.unilateral,timeBased:!!alt.timeBased});
  });
  return out;
}
// Cât de bine merge un antrenament doar cu corpul: câte exerciții își păstrează mișcarea (mai mic = mai bine)
function bwRankOf(items,pool,opts){
  var bl=bodyweightList(items,pool,opts),n=(items||[]).length;
  return n?Math.round((1-bl.length/n)*100):99;
}
// Săptămâna din ciclu, când unele săptămâni „se reiau". anchor = lunea de început; held = lunile săptămânilor care nu
// se numără (scurte sau de pauză); ref = ziua întrebată. Săptămâna ținută pe loc poartă numărul celei care o urmează.
function heldNums(anchor,held){
  var a=dayNum(anchor),out=[],seen={};
  if(a==null)return out;
  (held||[]).forEach(function(h){var n=dayNum(h);if(n==null||n<a||(n-a)%7!==0||seen[n])return;seen[n]=1;out.push(n);});
  return out.sort(function(x,y){return x-y;});
}
function cyclePos(anchor,held,ref){
  var a=dayNum(anchor),r=dayNum(ref||new Date());
  if(a==null||r==null)return {week:1,cycle:1,absWeek:1,held:false};
  var raw=Math.floor((r-a)/7);if(raw<0)raw=0;
  var mon=a+raw*7,hn=heldNums(anchor,held),before=0,isHeld=false;
  hn.forEach(function(n){if(n<mon)before++;else if(n===mon)isHeld=true;});
  var abs=raw-before+1;
  return {week:((abs-1)%8)+1,cycle:Math.floor((abs-1)/8)+1,absWeek:abs,held:isHeld};
}
// Lunea (număr de zi) a săptămânii cu numărul absWeek. first = prima săptămână din calendar cu acel număr
// (cea ținută pe loc, dacă există); altfel cea care se numără.
function cycleMonday(anchor,held,absWeek,first){
  var a=dayNum(anchor);if(a==null)return null;
  var hn=heldNums(anchor,held),isH={},k,before=0;
  hn.forEach(function(n){isH[n]=1;});
  absWeek=Math.max(1,absWeek||1);
  for(k=0;k<absWeek+hn.length+1;k++){
    var mon=a+k*7,abs=k-before+1;
    if(abs===absWeek&&(first||!isH[mon]))return mon;
    if(isH[mon])before++;
  }
  return a+(absWeek-1+hn.length)*7;
}

// ── PLANUL TE AȘTEAPTĂ: o săptămână fără niciun antrenament de forță nu se numără din cele 8 ──
// Până acum numărătoarea mergea după calendar: cine lipsea trei săptămâni din săptămâna 4 se întorcea în săptămâna 7.
// → lunile (ISO) săptămânilor care nu se numără, pe lângă cele ținute de om (held, din „Zilele mele”):
//   – săptămâna încheiată fără niciun set de forță; dacă era rândul săptămânii ușoare, ea se numără (pauza i-a ținut locul),
//     iar cele goale de după ea așteaptă la săptămâna 1 a ciclului următor;
//   – săptămâna în care toate seturile sunt din revenirea după pauză (rv), ca după ea să crești de unde erai;
//   – săptămâna de acum și cea de după ea, dacă revenirea (ret, din returnInfo) le cuprinde întregi (Planul arată atunci datele bune).
// from = lunea de la care se aplică: săptămânile dinainte rămân cum s-au numărat atunci.
function waitWeeks(anchor,held,from,rows,ref,isStrength,ret){
  var a=dayNum(anchor),r=dayNum(ref||new Date()),f=dayNum(from),out=[];
  if(a==null||r==null||f==null||r<a)return out;
  var cur=a+Math.floor((r-a)/7)*7,cnt={},rv={},hn={};
  heldNums(anchor,held).forEach(function(n){hn[n]=1;});
  (rows||[]).forEach(function(x){
    if(!x||x.type!=='antrenament'||(isStrength&&!isStrength(x.exercise)))return;
    var n=dayNum(x.date);if(n==null||n<a)return;
    var m=a+Math.floor((n-a)/7)*7;cnt[m]=(cnt[m]||0)+1;if(x.rv)rv[m]=(rv[m]||0)+1;
  });
  for(var mon=a,abs=0;mon<cur;mon+=7){
    if(hn[mon])continue;
    var n=cnt[mon]||0;
    if(mon>=f&&(n?rv[mon]===n:abs%8!==7)){out.push(isoOfNum(mon));continue;}
    abs++;
  }
  if(ret&&cur>=f)for(var m=cur;dayNum(ret.back)+RETURN_DAYS-1>=m+6;m+=7)if(!hn[m]&&(cnt[m]||0)===(rv[m]||0))out.push(isoOfNum(m));
  return out;
}
// Lunea de la care „planul te așteaptă”, hotărâtă o singură dată, la prima pornire: prima săptămână goală a absenței de acum
// (cine e plecat când vine versiunea nouă găsește planul unde l-a lăsat), altfel săptămâna de acum. Trecutul nu se renumerotează.
function waitFrom(rows,ref,isStrength){
  var r=dayNum(ref||new Date()),last=null;if(r==null)return null;
  (rows||[]).forEach(function(x){
    if(!x||x.type!=='antrenament'||(isStrength&&!isStrength(x.exercise)))return;
    var n=dayNum(x.date);if(n!=null&&n<=r&&(last==null||n>last))last=n;
  });
  var mon=function(n){return n-((fromDayNum(n).getDay()+6)%7);},cur=mon(r);
  return isoOfNum(last==null?cur:Math.min(cur,mon(last)+7));
}
// Te-ai întors după cel puțin o săptămână încheiată fără antrenament și săptămâna asta n-ai făcut încă nimic înainte de azi.
// → {weeks: câte săptămâni goale la rând, easy: pauza a ținut loc de săptămână ușoară} sau null. waits = waitWeeks(...).
function waitBack(anchor,held,waits,rows,ref,isStrength){
  var a=dayNum(anchor),r=dayNum(ref||new Date());if(a==null||r==null||r<a)return null;
  var cur=a+Math.floor((r-a)/7)*7,has={},before=false,w={};
  (rows||[]).forEach(function(x){
    if(!x||x.type!=='antrenament'||(isStrength&&!isStrength(x.exercise)))return;
    var n=dayNum(x.date);if(n==null||n<a)return;
    if(n>=cur&&n<r)before=true;
    has[a+Math.floor((n-a)/7)*7]=1;
  });
  if(before)return null;
  (waits||[]).forEach(function(x){w[dayNum(x)]=1;});
  var hn={};heldNums(anchor,held).forEach(function(n){hn[n]=1;});
  var weeks=0,easy=false,all=(held||[]).concat(waits||[]);
  for(var m=cur-7;m>=a&&!has[m]&&!hn[m];m-=7){
    if(w[m])weeks++;
    else if(cyclePos(anchor,all,fromDayNum(m)).week===8){weeks++;easy=true;}
    else break;
  }
  return weeks?{weeks:weeks,easy:easy}:null;
}

// ═══ v147 — PROGRES: „urci / pe loc", cifrele de sus, calendarul lunii ═══
// Scorul unui set: o repetare maximă estimată (Epley); fără greutate = repetările.
function exScore(s){var k=parseFloat(s&&s.kg)||0,p=parseFloat(s&&s.reps)||0;return k>0?k*(1+p/30):p;}
// Drumul unui exercițiu. sessions = cel mai bun set din fiecare zi, în ordinea datelor: [{kg,reps,…}].
// state: 'new' (sub trei antrenamente, prea devreme de spus), 'up' (ultimul e peste cel de acum trei dăți), 'flat'.
// flatN = de câte antrenamente nu a mai trecut de cel mai bun al lui (cu tot cu acela); de la 3 în sus antrenorul poate propune schimbarea.
function exTrend(sessions){
  var s=(sessions||[]).filter(function(x){return x&&exScore(x)>0;}),n=s.length,EPS=0.001,i,bi=0;
  var out={state:'new',n:n,flatN:0,stuck:false,first:n?s[0]:null,last:n?s[n-1]:null,best:null,bestIdx:-1};
  if(!n)return out;
  for(i=1;i<n;i++)if(exScore(s[i])>exScore(s[bi])+EPS)bi=i;
  out.best=s[bi];out.bestIdx=bi;out.flatN=n-bi;
  if(n<3)return out;
  out.state=(out.flatN<3&&exScore(s[n-1])>exScore(s[n-3])+EPS)?'up':'flat';
  out.stuck=out.state==='flat'&&out.flatN>=3;
  return out;
}
// Cifrele de sus din Progres. list = [{name,sessions}] pentru exercițiile de bază.
// total = câte au destule antrenamente ca să spunem ceva; gainKg / gainReps = cât a crescut în medie cel mai bun set, de la prima la ultima dată.
function progressOverview(list){
  var o={total:0,up:0,flat:0,fresh:0,gainKg:null,gainReps:null},kg=[],rp=[];
  (list||[]).forEach(function(x){
    var t=exTrend(x&&x.sessions);
    if(t.state==='new')o.fresh++;else{o.total++;if(t.state==='up')o.up++;else o.flat++;}
    if(t.n<2)return;
    var a=parseFloat(t.first.kg)||0,b=parseFloat(t.last.kg)||0;
    if(a>0&&b>0)kg.push(b-a);
    else if(!a&&!b)rp.push((parseFloat(t.last.reps)||0)-(parseFloat(t.first.reps)||0));
  });
  var avg=function(v){return v.reduce(function(p,c){return p+c;},0)/v.length;};
  if(kg.length)o.gainKg=Math.round(avg(kg)*2)/2;
  if(rp.length)o.gainReps=Math.round(avg(rp));
  return o;
}
// Zilele unei luni (month: 0–11). kind: 'on' = antrenament, 'soft' = zi ușoară (toate seturile de forță marcate lt) sau doar mișcare ușoară, '' = nimic.
// isStrength(nume) spune ce e exercițiu de forță (implicit: toate). count = zilele cu antrenament de forță, ușoare sau nu.
function monthDays(rows,year,month,isStrength){
  var n=new Date(year,month+1,0).getDate(),by={},days=[],count=0,d;
  (rows||[]).forEach(function(r){
    var cls=!!r&&r.type==='miscare'&&sesDay(r);
    if(!r||(r.type!=='antrenament'&&!cls))return;
    var dt=parseRo(r.date);if(!dt||dt.getFullYear()!==year||dt.getMonth()!==month)return;
    var b=by[dt.getDate()]||(by[dt.getDate()]={st:0,lt:0,mv:0});
    if(!cls&&!sesDay(r,isStrength)){b.mv++;return;}
    b.st++;if(r.lt===1||r.lt===true)b.lt++;
  });
  for(d=1;d<=n;d++){
    var x=by[d],kind='';
    if(x){if(x.st>0){count++;kind=x.lt>=x.st?'soft':'on';}else kind='soft';}
    days.push({d:d,kind:kind});
  }
  return {days:days,count:count,offset:(new Date(year,month,1).getDay()+6)%7};
}


// ═══ v148 — REZUMATE: luna încheiată și perioadele mari (3 luni, 6 luni, un an, apoi în fiecare an) ═══
// Un rezumat „vine" singur la termen: al lunii pe întâi ale lunii următoare (dacă luna a avut măcar un antrenament),
// al perioadei la N luni de la primul antrenament. Anunțul stă 14 zile; rezumatul rămâne în listă.
var SUM_MILESTONES=[3,6,12,24,36,48,60,72,84,96,108,120];
var SUM_FRESH_DAYS=14;
function addMonths(d,n){
  var y=d.getFullYear(),m=d.getMonth()+n,last=new Date(y,m+1,0).getDate();
  return new Date(y,m,Math.min(d.getDate(),last));
}
function sumKey(y,m){return y+'-'+String(m+1).padStart(2,'0');}
// → {first:Date|null, ready:[cele mai noi primele], next:[cele mai apropiate primele]}
// element: {key, kind:'month'|'period', y, m, months, from, to (exclusiv), due}
function summaryList(rows,ref,isStrength,cycles){
  var rn=dayNum(ref||new Date()),months={},firstN=null,out={first:null,ready:[],next:[]};
  (rows||[]).forEach(function(r){
    if(!sesDay(r,isStrength))return;
    var d=parseRo(r.date),n=dayNum(d);if(n==null||n>rn)return;
    months[sumKey(d.getFullYear(),d.getMonth())]=1;if(firstN===null||n<firstN)firstN=n;
  });
  if(firstN===null)return out;
  var first=fromDayNum(firstN),rd=fromDayNum(rn),y=first.getFullYear(),m=first.getMonth();
  out.first=first;
  while(y<rd.getFullYear()||(y===rd.getFullYear()&&m<=rd.getMonth())){
    var k=sumKey(y,m);
    if(months[k]){
      var it={key:k,kind:'month',y:y,m:m,from:new Date(y,m,1),to:new Date(y,m+1,1),due:new Date(y,m+1,1)};
      (dayNum(it.due)<=rn?out.ready:out.next).push(it);
    }
    m++;if(m>11){m=0;y++;}
  }
  var pend=0;
  SUM_MILESTONES.forEach(function(n){
    var due=addMonths(first,n),it={key:'p'+n,kind:'period',months:n,from:first,to:due,due:due};
    if(dayNum(due)<=rn)out.ready.push(it);
    else if(n<=12||!pend){out.next.push(it);pend++;}
  });
  // v170: ciclurile de 8 săptămâni încheiate ([{n, from, to}], to = lunea ciclului următor), cu rezumatul lor
  (cycles||[]).forEach(function(c){
    var f=dayNum(c.from),t=dayNum(c.to);if(f==null||t==null||t<=f||!(c.n>0))return;
    var du=c.due!=null?dayNum(c.due):t; // v245: ciclul de acum, ajuns în săptămâna 8, vine de luni (nu abia după ce se încheie)
    var it={key:'c'+c.n,kind:'cycle',n:c.n,from:fromDayNum(f),to:fromDayNum(t),due:fromDayNum(du)};
    if(du<=rn)out.ready.push(it);
  });
  // v218: „Anul tău”: fiecare an cu cel puțin YEAR_MIN zile de antrenament, gata de la 1 ianuarie; în listă „vine” doar în decembrie
  yearList(rows,rn,isStrength).forEach(function(o){
    var it={key:'a'+o,kind:'year',y:o,from:new Date(o,0,1),to:new Date(o+1,0,1),due:new Date(o+1,0,1)};
    if(dayNum(it.due)<=rn)out.ready.push(it);else if(rd.getMonth()===11)out.next.push(it);
  });
  var rank={year:2,period:1};
  out.ready.sort(function(a,b){return (dayNum(b.due)-dayNum(a.due))||((rank[b.kind]||0)-(rank[a.kind]||0));});
  out.next.sort(function(a,b){return (dayNum(a.due)-dayNum(b.due))||((a.kind==='period')-(b.kind==='period'));});
  return out;
}
// ── v218: „ANUL TĂU” ──
var YEAR_MIN=8,YEAR_WEEKS=3; // sub 8 zile de antrenament nu e o poveste; un an cu cel mult 3 luni se derulează pe săptămâni
function yearDays(rows,rn,isStrength){
  var by={};
  (rows||[]).forEach(function(r){
    if(!sesDay(r,isStrength))return;
    var d=parseRo(r.date),n=dayNum(d);if(n==null||n>rn)return;
    (by[d.getFullYear()]=by[d.getFullYear()]||{})[n]=1;
  });
  return by;
}
function yearList(rows,rn,isStrength){
  var by=yearDays(rows,rn,isStrength);
  return Object.keys(by).map(Number).filter(function(y){return Object.keys(by[y]).length>=YEAR_MIN;}).sort();
}
// Povestea unui an: {y, days (zile de antrenament), first (prima zi din an), start (true = primul antrenament din viață e în anul ăsta),
// records (seturile cu record, numărate ca la insigna „Recorduri”), steps:[{t (ziua la care e privit peisajul), m (luna), n (câte
// antrenamente până atunci, în an)}]}. Pașii: sfârșitul fiecărei luni, de la prima cu antrenament (sau de la începutul anului, dacă ai mai
// multe luni în urmă) până în decembrie; pe săptămâni, dacă ar fi cel mult YEAR_WEEKS luni.
function yearStory(rows,y,isStrength){
  var by=yearDays(rows,dayNum(new Date(y,11,31)),isStrength),L=Object.keys(by[y]||{}).map(Number).sort(function(a,b){return a-b;});
  if(!L.length)return null;
  var start=!Object.keys(by).some(function(k){return +k<y;}),first=fromDayNum(L[0]),m0=start?first.getMonth():0,ends=[],rec=0,m,n;
  if(12-m0>YEAR_WEEKS)for(m=m0;m<12;m++)ends.push(dayNum(new Date(y,m+1,0)));
  else{n=L[0]-weekdayOf(L[0])+6;for(;n<dayNum(new Date(y,11,31));n+=7)ends.push(n);ends.push(dayNum(new Date(y,11,31)));}
  (rows||[]).forEach(function(r){
    if(r&&r.type==='antrenament'&&r.note&&String(r.note).indexOf('PR:')===0){var d=parseRo(r.date);if(d&&d.getFullYear()===y)rec++;}
  });
  return {y:y,days:L.length,first:first,start:start,records:rec,steps:ends.map(function(e){
    var t=fromDayNum(e);return {t:t,m:t.getMonth(),n:L.filter(function(d){return d<=e;}).length};
  })};
}
// Rezumatul de anunțat: cel mai nou necitit, venit în ultimele 14 zile
function summaryFresh(list,read,ref,days){
  var rn=dayNum(ref||new Date()),lim=days==null?SUM_FRESH_DAYS:days,ready=(list&&list.ready)||[];
  read=read||{};
  for(var i=0;i<ready.length;i++){
    if(read[ready[i].key])continue;
    if(rn-dayNum(ready[i].due)<lim)return ready[i];
  }
  return null;
}
// Cifrele unei perioade [from, to). opts: {isStrength, defMin (minutele unui antrenament din plan),
// sessions:{nume:[{t,kg,reps}]} (cel mai bun set pe zi, fără deload), meas:[{date,weight,waist}], first:Date}
function periodSummary(rows,from,to,opts){
  opts=opts||{};
  var a=dayNum(from),z=dayNum(to),isS=opts.isStrength,defMin=opts.defMin>0?opts.defMin:45;
  var days={},wd=[0,0,0,0,0,0,0],sets=0,reps=0,kg=0,prSeen={},prBy={},prCount=0,mo={};
  (rows||[]).forEach(function(r){
    if(!sesDay(r,isS))return;
    var d=parseRo(r.date),n=dayNum(d);if(n==null||n<a||n>=z)return;
    var rp=parseFloat(r.reps)||0,k=parseFloat(r.kg)||0;
    var dd=days[n];if(!dd){dd=days[n]={lo:null,hi:null,nt:0,st:0,cls:0};wd[weekdayOf(n)]++;var mk=sumKey(d.getFullYear(),d.getMonth());mo[mk]=(mo[mk]||0)+1;}
    if(r.type==='miscare'){dd.cls+=rp;return;}
    dd.st++;sets++;reps+=rp;kg+=k*rp;
    var ts=+(r.sts||r.ts);
    if(ts>0&&dayNum(new Date(ts))===n){dd.nt++;if(dd.lo===null||ts<dd.lo)dd.lo=ts;if(dd.hi===null||ts>dd.hi)dd.hi=ts;}
    if(r.note&&String(r.note).indexOf('PR:')===0){
      var pk=n+'|'+r.exercise;if(!prSeen[pk]){prSeen[pk]=1;prCount++;}
      var cur=prBy[r.exercise],cand={name:r.exercise,kg:k,reps:rp,t:d,n:n};
      if(!cur||n>cur.n||(n===cur.n&&exScore(cand)>exScore(cur)))prBy[r.exercise]=cand;
    }
  });
  var dk=Object.keys(days),minutes=0;
  dk.forEach(function(n){
    var dd=days[n],span=dd.nt>=2?(dd.hi-dd.lo)/60000:0;
    minutes+=(dd.st||!dd.cls?((span>=10&&span<=240)?span+5:defMin):0)+dd.cls;
  });
  var mx=Math.max.apply(null,wd),top=[];
  if(mx>=2){wd.forEach(function(c,i){if(c===mx)top.push(i);});if(top.length>2)top=[];}
  var recs=Object.keys(prBy).map(function(n){return prBy[n];});
  recs.sort(function(x,y){return (y.n-x.n)||(exScore(y)-exScore(x));});
  // cel mai mare salt: de la primul la ultimul antrenament din perioadă, în procente
  var jump=null,tracked=0,ups=0,sess=opts.sessions||{};
  Object.keys(sess).forEach(function(name){
    if(isS&&!isS(name))return;
    var s=(sess[name]||[]).filter(function(x){var n=dayNum(x.t);return n!=null&&n>=a&&n<z&&exScore(x)>0;});
    if(s.length<2)return;
    s.sort(function(x,y){return dayNum(x.t)-dayNum(y.t);});
    tracked++;
    var p=(exScore(s[s.length-1])-exScore(s[0]))/exScore(s[0]);
    if(p>0.001){ups++;if(!jump||p>jump.pct+0.0001||(Math.abs(p-jump.pct)<=0.0001&&s.length>jump.pts.length))jump={name:name,a:s[0],z:s[s.length-1],pts:s,pct:p};}
  });
  function body(field){
    var all=(opts.meas||[]).map(function(r){return {t:parseRo(r.date),v:parseFloat(r[field])};})
      .filter(function(x){return x.t&&x.v>0;}).sort(function(x,y){return dayNum(x.t)-dayNum(y.t);});
    var inP=all.filter(function(x){var n=dayNum(x.t);return n>=a&&n<z;});
    if(!inP.length)return null;
    var last=inP[inP.length-1],start=null;
    if(inP.length>=2&&dayNum(inP[0].t)!==dayNum(last.t))start=inP[0];
    else for(var i=all.length-1;i>=0;i--){var n=dayNum(all[i].t);if(n<a){if(a-n<=35)start=all[i];break;}}
    return {a:start,z:last,d:start?Math.round((last.v-start.v)*10)/10:null};
  }
  var fn=opts.first?dayNum(opts.first):null;
  var byMonth=Object.keys(mo).sort().map(function(k){return {y:+k.slice(0,4),m:+k.slice(5)-1,days:mo[k]};});
  return {days:dk.length,minutes:Math.round(minutes),sets:sets,reps:reps,kg:Math.round(kg),wd:wd,top:top,byMonth:byMonth,
    records:{count:prCount,list:recs},jump:jump,tracked:tracked,ups:ups,
    weight:body('weight'),waist:body('waist'),first:fn!=null&&fn>=a&&fn<z};
}
// Ce spune antrenorul la sfârșit (ecranul are propoziția pentru fiecare cod)
function summaryVerdict(s,item){
  if(item&&item.kind==='cycle')return 'cycle';
  if(item&&item.kind==='period')return item.months===3?'p3':(item.months===6?'p6':(item.months===12?'p12':'py'));
  if(!s)return 'ok';
  if(s.first)return s.days<4?'start':'first';
  if(s.days<4)return 'quiet';
  if(s.jump&&s.ups*2>=s.tracked)return 'up';
  if(s.tracked>0&&s.ups===0)return 'flat';
  return 'ok';
}
// Cu ce se compară totalul ridicat (v153). Greutăți rotunjite, tipice (adult, gol sau „cam cât"), verificate ca ordin de mărime.
// Ordinea din listă = de la ușor la greu. Fiecare rezumat arată cel mult 5, iar rezumatele vecine primesc alte 5 (vezi liftComparisons).
var LIFT_COMPS=[
  {k:'babyel',kg:100},{k:'sumo',kg:150},{k:'gorilla',kg:160},{k:'moto',kg:200},{k:'piano',kg:400},{k:'polar',kg:450},
  {k:'cow',kg:700},{k:'pumpkin',kg:1000},{k:'shark',kg:1100},{k:'car',kg:1200},{k:'hippo',kg:1500},{k:'rhino',kg:2300},
  {k:'stego',kg:5000},{k:'el',kg:6000},{k:'trex',kg:8000},{k:'bus',kg:12000},{k:'moai',kg:12500},{k:'bigben',kg:13700},
  {k:'bronto',kg:15000},{k:'wshark',kg:19000},{k:'exc',kg:22000},{k:'stone',kg:25000},{k:'humpback',kg:30000},{k:'truck',kg:40000},
  {k:'plane',kg:41000},{k:'sperm',kg:41000},{k:'shuttle',kg:78000},{k:'loco',kg:120000},{k:'whale',kg:140000},{k:'jumbo',kg:180000},
  {k:'liberty',kg:204000},{k:'iss',kg:420000},{k:'cristo',kg:635000},{k:'sherman',kg:1900000},{k:'saturn',kg:2950000},{k:'eiffel',kg:7300000}
];
var LIFT_SHOW=5,LIFT_GOOD=15,LIFT_MAX=40;
// Numărul rezumatului, ca rezumatele vecine să primească alte comparații: luna 'aaaa-ll' → a câta lună; 'pN' → N/3.
function liftSeq(seed){
  if(typeof seed==='number'&&isFinite(seed))return Math.abs(Math.round(seed));
  var t=String(seed==null?'':seed),m=/^(\d{4})-(\d{2})$/.exec(t);
  if(m)return (+m[1])*12+(+m[2])-1;
  m=/^p(\d+)$/.exec(t);if(m)return Math.round(+m[1]/3);
  var h=0;for(var i=0;i<t.length;i++)h=(h*31+t.charCodeAt(i))%100003;
  return h;
}
// Comparațiile pentru un total: cel mult 5, cea mai grăitoare prima.
// Se potrivește o comparație dacă „cam cât n" greșește cu cel mult 20 % (n de la 1 la 40); cele cu n ≤ 15 se văd cel mai bine.
// Lista e împărțită în două pachete, din doi în doi (fiecare acoperă toată scara, de la mic la mare): rezumatele cu soț
// iau din primul, cele fără soț din al doilea, așa că două rezumate la rând nu se repetă când pachetul are ≥ 5 potrivite
// (întâi cele bune din pachet, apoi cele cu multe desene din pachet, abia apoi din celălalt).
// În interiorul pachetului se rotesc și ele, de la un rezumat la altul.
function liftComparisons(kg,seed){
  kg=parseFloat(kg)||0;var seq=liftSeq(seed),deck=seq%2,mine=[],other=[],more=[],more2=[];
  LIFT_COMPS.forEach(function(c,idx){
    var n=Math.round(kg/c.kg);
    if(n<1||n>LIFT_MAX||Math.abs(kg-n*c.kg)>0.2*n*c.kg)return;
    var o={k:c.k,n:n,kg:c.kg,far:n<2?2-n:(n>12?n-12:0),mid:Math.abs(n-6)};
    (idx%2===deck?(n>LIFT_GOOD?more:mine):(n>LIFT_GOOD?more2:other)).push(o);
  });
  var best=function(x,y){return (x.far-y.far)||(x.mid-y.mid)||(y.kg-x.kg);},L=mine.length,pick=[];
  if(L>LIFT_SHOW){var off=(Math.floor(seq/2)*LIFT_SHOW)%L;for(var j=0;j<LIFT_SHOW;j++)pick.push(mine[(off+j)%L]);}
  else{var few=function(x,y){return x.n-y.n;};more.sort(few);other.sort(best);more2.sort(few);pick=mine.concat(more,other,more2).slice(0,LIFT_SHOW);}
  pick.sort(best);
  return pick.map(function(c){return {k:c.k,n:c.n,kg:c.kg};});
}

// ═══ v149 — NUTRIȚIE UȘOARĂ: repere în loc de numărat, cântarul în zilele alese, drumul greutății ═══
// Câte porții cât palma (cam 30 g de proteină fiecare) și câte pahare de apă (250 ml; o parte din apă vine din mâncare)
function protPortions(g){g=parseFloat(g)||0;return g>0?Math.max(2,Math.min(8,Math.round(g/30))):0;}
function waterGlasses(liters){var l=parseFloat(liters)||0;return l>0?Math.max(6,Math.min(12,Math.round(l*0.8/0.25))):8;}
// Zilele de cântar: listă de zile (0 = luni), curată și ordonată; implicit luni și vineri
function scaleDays(v){
  var seen={},out=[];
  (Array.isArray(v)?v:[]).forEach(function(x){x=parseInt(x,10);if(x>=0&&x<=6&&!seen[x]){seen[x]=1;out.push(x);}});
  out.sort(function(a,b){return a-b;});
  return Array.isArray(v)?out:[0,4];
}
// Următoarea zi de cântar după azi (0–6) sau null, dacă nu e aleasă niciuna
function scaleNext(days,todayIdx){
  days=scaleDays(days);if(!days.length)return null;
  for(var k=1;k<=7;k++){var d=(todayIdx+k)%7;if(days.indexOf(d)>=0)return d;}
  return null;
}
// Evoluția greutății: încotro merge, din cântăririle ultimelor `days` zile (implicit 28).
// points = [{date, weight}]; → {n, a, z, span, perWeek, dir:-1|0|1, enough}
function weightPath(points,ref,days){
  var rn=dayNum(ref||new Date()),lim=days>0?days:28,by={};
  (points||[]).forEach(function(p){
    var n=dayNum(p&&p.date),w=parseFloat(p&&p.weight);
    if(n==null||!(w>0)||n>rn||rn-n>lim)return;
    by[n]=w; // ultima din zi
  });
  var ks=Object.keys(by).map(Number).sort(function(a,b){return a-b;}),n=ks.length;
  var out={n:n,a:null,z:null,span:0,perWeek:null,dir:0,enough:false};
  if(!n)return out;
  out.a={t:fromDayNum(ks[0]),v:by[ks[0]]};out.z={t:fromDayNum(ks[n-1]),v:by[ks[n-1]]};out.span=ks[n-1]-ks[0];
  if(n<3||out.span<10)return out;
  var mx=0,my=0,sxx=0,sxy=0;
  ks.forEach(function(k){mx+=k;my+=by[k];});mx/=n;my/=n;
  ks.forEach(function(k){sxx+=(k-mx)*(k-mx);sxy+=(k-mx)*(by[k]-my);});
  var slope=sxx>0?sxy/sxx:0;
  out.perWeek=Math.round(slope*7*100)/100;out.dir=out.perWeek<=-0.1?-1:(out.perWeek>=0.1?1:0);out.enough=true;
  return out;
}
// Ce spune antrenorul despre drum, după obiectiv: cod + dacă propune ceva
// goal: 'fit'|'slabit'|'recomp'|'masa'|alt ceva; advice = rezultatul kcalAdvice (sau null)
function weightVerdict(path,goal,advice){
  if(!path||!path.n)return {code:'none',ask:null};
  if(!path.enough)return {code:'few',ask:null};
  var ask=advice&&advice.dir?(advice.dir>0?'more':'less'):null,d=path.dir;
  // v174: la menținere spun ceva doar când greutatea pleacă limpede într-o parte
  if(goal==='fit')return ask==='more'?{code:'fit_down',ask:ask}:(ask==='less'?{code:'fit_up',ask:ask}:{code:'fine',ask:null});
  if(goal==='masa'){
    if(ask==='less')return {code:'masa_fast',ask:ask};
    if(ask==='more'||d<=0)return {code:'masa_more',ask:ask};
    return {code:'masa_ok',ask:null};
  }
  if(goal==='slabit'){
    if(ask==='more')return {code:'slab_fast',ask:ask};
    if(ask==='less'||d>=0)return {code:'slab_less',ask:ask};
    return {code:'slab_ok',ask:null};
  }
  return ask==='more'?{code:'fine_fast',ask:ask}:{code:'fine',ask:null};
}

// ─────────────────────────────────────────────────────────────
// v150 — PRIMA PORNIRE. Din răspunsurile omului (obiectiv, echipament, zile, nivel) iese profilul pentru generator.
// Datele de corp nu se cer aici: cele vechi se păstrează dacă sunt întregi și bune; altfel intră valori de mijloc
// și bodySet = 0, ca Nutriția să le ceară la prima deschidere.
// ─────────────────────────────────────────────────────────────
// v174: obiectivele pe care le poate alege omul; 'fit' = „Formă și sănătate" (mâncare de menținere)
var GOALS=['fit','slabit','recomp','masa'];
function startProfile(ans,old){
  ans=ans||{};old=old||{};
  var goal=GOALS.indexOf(ans.goal)>=0?ans.goal:'recomp';
  var eq=['bodyweight','home_min','gym'].indexOf(ans.equipment)>=0?ans.equipment:'bodyweight';
  var seen={},list=[];
  (Array.isArray(ans.days)?ans.days:[]).forEach(function(d){d=parseInt(d,10);if(d>=0&&d<=6&&!seen[d]){seen[d]=1;list.push(d);}});
  list.sort(function(a,b){return a-b;});
  var age=parseInt(old.age,10),h=parseFloat(old.height),w=parseFloat(old.weight);
  var ok=(old.sex==='M'||old.sex==='F'||old.sex==='N')&&age>=16&&age<=80&&h>=120&&h<=230&&w>=35&&w<=250&&old.bodySet!==0;
  // ce are omul acasă, bifat bucată cu bucată (ProgramGenerator.homeProfile a pus deja `equipment` și `hasBara` după listă)
  var home=eq!=='gym'&&Array.isArray(ans.home)?ans.home.slice():null;
  var out={
    sex:ok?old.sex:'N',age:ok?age:30,height:ok?h:170,weight:ok?w:70,bodySet:ok?1:0,
    experience:ans.experience==='intermediar'?'intermediar':'incepator',
    equipment:eq,hasBara:eq==='home_min'&&!!ans.hasBara,flatBench:eq==='home_min'&&!!ans.flatBench&&(!home||home.indexOf('banca')>=0),
    days:list.length,dayList:list,goal:goal,
    emphasis:old.emphasis==='glute'?'glute':'echilibrat',morningRoutine:old.morningRoutine!==false
  };
  if(home){out.home=home;if(ans.kbMin>0&&home.indexOf('kettlebell')>=0)out.kbMin=ans.kbMin;}
  if(!ok&&ans.over60){out.over60=1;out.age=65;} // a bifat „Am peste 60 de ani”; vârsta exactă o spune la Nutriție
  if(Array.isArray(ans.limits)&&ans.limits.length)out.limits=ans.limits.slice();
  return out;
}
// Câte zile a ales omul față de ce poate face generatorul cu echipamentul lui: 'few' | 'many' | 'ok'
function startDaysCheck(n,allowed){
  if(!Array.isArray(allowed)||!allowed.length)allowed=[2,3,4,5,6];
  var min=Math.min.apply(null,allowed),max=Math.max.apply(null,allowed);
  n=parseInt(n,10)||0;
  return n<min?'few':(n>max?'many':'ok');
}

// ═══ v236 — CÂTE ZILE, DUPĂ OBIECTIV (ownerul, 26 dec 2026: „să îi sugerăm noi pe baza obiectivelor care ar fi științific optim
// numărul de zile… dacă poate mai multe, să-i spunem că nu este optim științific”) ═══
// rec = câte recomandăm, lo–hi = între ele e bine și așa; peste hi se poate, dar aplicația spune că nu aduce mai mult.
//   - începător 2–3 zile, intermediar 3–4 (ACSM 2009); cel puțin două pentru sănătate (OMS 2020). Trei antrenamente de-ale
//     aplicației (~45 de minute) stau sub cele ~130–140 de minute pe săptămână până la care studiile văd un folos clar (Momma 2022);
//   - mușchii cresc după câte seturi fac, nu după câte zile, iar fiecare set în plus aduce tot mai puțin (Pelland 2025). La „Masă
//     musculară” mușchii mari ajung la ~10 seturi și cu trei zile (motor.js), dar cu patru antrenamentele sunt mai scurte și încap și
//     mușchii mici; a cincea și a șasea zi nu mai aduc aproape nimic.
function daysAdvice(goal,exp){
  var inter=exp==='intermediar';
  if(goal==='masa')return inter?{rec:4,lo:3,hi:4}:{rec:3,lo:3,hi:4};
  return inter?{rec:3,lo:2,hi:4}:{rec:3,lo:2,hi:3};
}
// 'rec' chiar cât recomandăm | 'ok' | 'less' mai puțin decât cere obiectivul | 'over' peste ce ajută
function daysJudge(n,adv){return n===adv.rec?'rec':(n>adv.hi?'over':(n<adv.lo?'less':'ok'));}
// Zilele omului duse la n (0 = luni): până la trei zile (tot corpul de fiecare dată) niciodată două la rând; apoi cât mai multe
// dintre cele alese de el, apoi pauzele cât mai egale
function daysToward(days,n){
  var have=days||[],best=null,key=null;
  n=Math.max(1,Math.min(7,n));
  for(var m=1;m<128;m++){
    var l=[],same=0,near=0,sq=0,d;
    for(d=0;d<7;d++)if(m>>d&1){l.push(d);if(have.indexOf(d)>=0)same++;}
    if(l.length!==n)continue;
    l.forEach(function(x,i){var g=((l[(i+1)%n]-x+6)%7)+1;sq+=g*g;if(g===1)near++;});
    var k=[n<=3?near:0,-same,sq].concat(l),c=0;
    for(var q=0;key&&q<k.length&&!c;q++)c=k[q]-key[q];
    if(!key||c<0){best=l;key=k;}
  }
  return best;
}

// ═══ GRAFICELE (v160): timpul real, pauzele, media, săptămânile, perioadele ═══
// pts = [{t: Date, v: număr, ...}] în ordinea timpului. Funcțiile nu ating câmpurile în plus.
// Pauzele: segmentul dinaintea punctului i e pauză dacă între cele două sunt mai mult de max(minDays, 2,5 × pasul obișnuit) zile.
function chartGaps(pts,minDays){
  var n=(pts||[]).length,out=[],d=[],i;if(n<2)return n?[false]:[];
  for(i=1;i<n;i++)d.push(dayNum(pts[i].t)-dayNum(pts[i-1].t));
  var srt=d.slice().sort(function(a,b){return a-b;}),med=srt[Math.floor((srt.length-1)/2)];
  var lim=Math.max(minDays||10,2.5*med);
  out.push(false);for(i=0;i<d.length;i++)out.push(d[i]>lim);
  return out;
}
// Media pe ultimele `days` zile (fereastra se termină în ziua punctului). Întoarce o valoare pentru fiecare punct.
function rollingMean(pts,days){
  days=days||7;var list=pts||[],out=[];
  list.forEach(function(p,i){
    var n=dayNum(p.t),s=0,c=0;
    for(var j=i;j>=0;j--){var dj=dayNum(list[j].t);if(n-dj>=days)break;s+=list[j].v;c++;}
    out.push(c?s/c:p.v);
  });
  return out;
}
// Un punct pe săptămână (de luni): 'max' păstrează punctul cel mai mare, 'mean' face media și ia ziua ultimului punct.
function weeklyPoints(pts,mode){
  var by=[],last=null;
  (pts||[]).forEach(function(p){
    var m=mondayOf(dayNum(p.t));
    if(!last||last.m!==m){last={m:m,list:[]};by.push(last);}
    last.list.push(p);
  });
  return by.map(function(g){
    var l=g.list,z=l[l.length-1];
    if(mode==='mean'){var o={},s=0;Object.keys(z).forEach(function(k){o[k]=z[k];});l.forEach(function(p){s+=p.v;});o.v=s/l.length;o.n=l.length;return o;}
    var b=l[0];l.forEach(function(p){if(p.v>b.v)b=p;});return b;
  });
}
// Liniile de pe axa orizontală: începutul fiecărei luni dintre primul și ultimul punct (pas de 2, 3, 6 luni dacă sunt multe).
// Întoarce [{t: Date, year: true dacă e ianuarie}].
function chartTicks(t0,t1){
  var a=parseRo(t0),b=parseRo(t1);if(!a||!b||b<=a)return [];
  var m=new Date(a.getFullYear(),a.getMonth()+1,1),all=[];
  while(m<=b){all.push(m);m=new Date(m.getFullYear(),m.getMonth()+1,1);}
  var step=all.length<=6?1:(all.length<=12?2:(all.length<=24?3:(all.length<=48?6:12)));
  return all.filter(function(d){return d.getMonth()%step===0||step===1;}).map(function(d){return {t:d,year:d.getMonth()===0};});
}
// Ce perioade are sens să alegi. times = datele punctelor, în ordine; ref = azi.
// O perioadă apare doar dacă are cel puțin două puncte, nu le are pe toate și (la 3 luni) are mai multe decât luna. Fără nicio perioadă: [].
function chartRanges(times,ref){
  var r=dayNum(ref),n=(times||[]).length;
  var cnt=function(days){var c=0;times.forEach(function(t){if(r-dayNum(t)<=days)c++;});return c;};
  var m1=cnt(31),m3=cnt(92),out=[];
  if(m1>=2&&m1<n)out.push('luna');
  if(m3>=2&&m3<n&&m3>m1)out.push('3luni');
  if(out.length)out.push('tot');
  return out;
}

// ═══════════════════════════════════════════════════════════════
// BARELE ȘI DISCURILE (v162): ce se poate pune pe o bară sau pe o ganteră cu discuri.
// Discurile se pun în perechi (câte unul pe fiecare parte); socotim pe o parte, în pași de 0,25 kg.
// gear = {bars:[{id,name,kg}], handle: kg mânerul unei gantere cu discuri | 0 gantere fixe | null nu știm, plates:[discurile pe care le ai]}
// ═══════════════════════════════════════════════════════════════
var PLATES_ALL=[25,20,15,10,5,2.5,2,1.25,1,0.5];
var PLATES_DEFAULT=[25,20,15,10,5,2.5,1.25];
var _plCache={};
// v207 (ownerul, 14 dec 2026: „am 6 discuri de 5 kg, iar calculatorul îmi cere 2 discuri de 5 kg la fiecare capăt”):
// discurile se pot și număra. „plates” la socoteli e fie lista mărimilor (oricâte din fiecare, ca înainte), fie
// specificația plateSpec(gear, ends) = {list, counts:{mărime: câte bucăți ai}, ends: câte capete se încarcă odată}
// (2 = o bară sau o ganteră, 4 = două gantere). Pe un capăt intră cel mult floor(bucăți / capete) din fiecare mărime.
function plSpec(plates){
  if(plates&&plates.set)return {list:[],lim:{},counts:null,ends:2,limited:false,set:plates.set,key:''}; // v223: greutăți întregi (gantere fixe bifate)
  if(plates&&!Array.isArray(plates)&&Array.isArray(plates.list)){
    var ends=Math.max(2,parseInt(plates.ends,10)||2),c=plates.counts||{},lim={},key=[];
    var list=plates.list.slice().sort(function(a,b){return b-a;});
    list.forEach(function(p){var n=parseInt(c[String(p)],10);if(n>=0){lim[p]=Math.floor(n/ends);key.push(p+'x'+lim[p]);}else key.push(p);});
    return {list:list,lim:lim,counts:c,ends:ends,limited:Object.keys(lim).length>0,key:key.join(',')};
  }
  var l=(plates&&plates.length?plates:PLATES_DEFAULT).slice().sort(function(a,b){return b-a;});
  return {list:l,lim:{},counts:null,ends:2,limited:false,key:l.join(',')};
}
// Specificația pentru un loc: cu discurile numărate (gear.counts) și câte capete se încarcă; altfel doar lista
function plateSpec(gear,ends){
  if(!gear||!gear.counts)return gear?gear.plates:PLATES_DEFAULT;
  return {list:gear.plates.slice(),counts:gear.counts,ends:ends||2};
}
// Cele mai puține discuri pe un capăt pentru fiecare greutate (în pași de 0,25 kg); la egalitate, cele grele.
// Mărimile se iau pe rând, de la cea mai mică la cea mai mare, fiecare de cel mult lim ori (sau oricât).
function plateTable(sp){
  if(_plCache[sp.key])return _plCache[sp.key];
  var MAXU=1200,prev=[0],u,takes=[],asc=sp.list.slice().reverse();
  for(u=1;u<=MAXU;u++)prev[u]=Infinity;
  asc.forEach(function(p){
    var pu=Math.round(p/0.25),lim=sp.lim[p],cur=new Array(MAXU+1),tk=new Array(MAXU+1);
    for(u=0;u<=MAXU;u++){
      cur[u]=prev[u];tk[u]=0;if(pu<=0)continue;
      if(lim==null){if(u>=pu&&cur[u-pu]+1<=cur[u]&&cur[u-pu]<Infinity){cur[u]=cur[u-pu]+1;tk[u]=tk[u-pu]+1;}}
      else for(var k=1;k<=lim&&k*pu<=u;k++)if(prev[u-k*pu]+k<=cur[u]&&prev[u-k*pu]<Infinity){cur[u]=prev[u-k*pu]+k;tk[u]=k;}
    }
    takes.push({p:p,pu:pu,tk:tk});prev=cur;
  });
  return (_plCache[sp.key]={cnt:prev,takes:takes,max:MAXU});
}
function plateList(t,u){
  var out=[];
  for(var i=t.takes.length-1;i>=0&&u>0;i--){var x=t.takes[i],k=x.tk[u];for(var j=0;j<k;j++)out.push(x.p);u-=k*x.pu;}
  return out.sort(function(a,b){return b-a;});
}
function r2(x){return Math.round(x*100)/100;}
// Greutatea totală kg pe o bază (bara sau mânerul) → {per: discurile de pe o parte, exact, under (sub bază)}
function plateLoad(kg,base,plates){
  kg=parseFloat(kg)||0;base=parseFloat(base)||0;var sp=plSpec(plates);
  if(sp.set){var sn=setNear(kg,sp.set);return {per:[],exact:sp.set.indexOf(r2(kg))>=0,under:kg<sp.set[0],kg:sn.down};}
  if(kg<base-1e-9)return {per:[],exact:false,under:true,kg:base};
  var t=plateTable(sp),side=(kg-base)/2,u=Math.round(side/0.25);
  if(Math.abs(side-u*0.25)<1e-6&&u<=t.max&&t.cnt[u]<Infinity)return {per:plateList(t,u),exact:true,under:false,kg:r2(kg)};
  var nr=loadableNear(kg,base,plates);
  return {per:plateLoad(nr.down,base,plates).per,exact:false,under:false,kg:nr.down};
}
// Cele mai apropiate greutăți care se pot pune: down ≤ kg (cel puțin baza), up ≥ kg (null dacă nu mai e nimic mai greu:
// peste 600 kg sau, cu discurile numărate, peste tot ce ai)
// v223: ganterele fixe bifate una câte una: greutatea vine din listă, nu dintr-un pas
function setNear(kg,set){
  var down=set[0],up=null;
  set.forEach(function(x){if(x<=kg+1e-9)down=x;if(up==null&&x>=kg-1e-9)up=x;});
  return {down:down,up:up};
}
function loadableNear(kg,base,plates){
  kg=parseFloat(kg)||0;base=parseFloat(base)||0;var sp=plSpec(plates);
  if(sp.set)return setNear(kg,sp.set);
  var t=plateTable(sp),side=(kg-base)/2;
  if(side<=0)return {down:r2(base),up:r2(base)};
  var lo=Math.min(t.max,Math.floor(side/0.25+1e-6)),hi=Math.ceil(side/0.25-1e-6),down=0,up=null;
  for(var u=lo;u>=0;u--)if(t.cnt[u]<Infinity){down=u;break;}
  for(var v=hi;v<=t.max;v++)if(t.cnt[v]<Infinity){up=v;break;}
  return {down:r2(base+2*down*0.25),up:up==null?null:r2(base+2*up*0.25)};
}
// Următoarea greutate care se poate pune, în sus (dir 1) sau în jos (dir −1)
function loadStep(kg,base,plates,dir){
  kg=parseFloat(kg)||0;
  if(dir>0){var n=loadableNear(kg+0.01,base,plates);return n.up==null?kg:n.up;}
  if(kg<=base+1e-9)return r2(base);
  if(plates&&plates.set&&kg<=plates.set[0])return plates.set[0];
  return loadableNear(kg-0.01,base,plates).down;
}
// Cea mai grea greutate care se poate pune cu discurile numărate (null dacă nu sunt numărate)
function loadMax(base,plates){
  var sp=plSpec(plates);if(sp.set)return sp.set[sp.set.length-1];if(!sp.limited||sp.list.some(function(p){return sp.lim[p]==null;}))return null;
  var s=0;sp.list.forEach(function(p){s+=p*sp.lim[p];});return r2((parseFloat(base)||0)+2*s);
}
// Ce discuri îți lipsesc pentru kg (doar cu discurile numărate și când kg nu iese cu ele, dar ar ieși cu mărimile tale):
// {per: discurile de pe un capăt, need:[{kg, n: câte îți trebuie, have: câte ai}], ends}. Se alege varianta la care
// lipsesc cele mai puține discuri, apoi cea cu cele mai puține discuri pe capăt. Altfel null.
function plateShort(kg,base,plates){
  kg=parseFloat(kg)||0;base=parseFloat(base)||0;var sp=plSpec(plates);
  if(!sp.limited||kg<=base)return null;
  if(plateLoad(kg,base,plates).exact)return null;
  var side=(kg-base)/2,U=Math.round(side/0.25);
  if(Math.abs(side-U*0.25)>1e-6||U>1200)return null;
  var asc=sp.list.slice().reverse(),prev=[0],u,lay=[];
  for(u=1;u<=U;u++)prev[u]=Infinity;
  asc.forEach(function(p){
    var pu=Math.round(p/0.25),have=parseInt(sp.counts[String(p)],10),cur=[],tk=[];
    for(u=0;u<=U;u++){
      cur[u]=prev[u];tk[u]=0;if(pu<=0)continue;
      for(var k=1;k*pu<=u;k++){
        var miss=have>=0?Math.max(0,k*sp.ends-have):0,c=prev[u-k*pu]+miss*1000+k;
        if(prev[u-k*pu]<Infinity&&c<=cur[u]){cur[u]=c;tk[u]=k;}
      }
    }
    lay.push({p:p,pu:pu,tk:tk});prev=cur;
  });
  if(!(prev[U]<Infinity))return null;
  var per=[],need=[];u=U;
  for(var i=lay.length-1;i>=0&&u>0;i--){
    var x=lay[i],k=x.tk[u];if(!k)continue;
    for(var j=0;j<k;j++)per.push(x.p);u-=k*x.pu;
    var hv=parseInt(sp.counts[String(x.p)],10);
    if(hv>=0&&k*sp.ends>hv)need.push({kg:x.p,n:k*sp.ends,have:hv});
  }
  if(!need.length)return null;
  return {per:per.sort(function(a,b){return b-a;}),need:need,ends:sp.ends};
}
// Prima dată la un exercițiu, după un set: „Prea ușor” / „Bun” / „Prea greu” → greutatea setului următor.
// step(kg, dir) = următoarea greutate care se poate pune (sau kg, dacă nu mai e alta). Ușor: cam +20 %, greu: cam −15 %,
// cea mai apropiată greutate de țintă, mereu cel puțin un pas; „Bun” = la fel. Fără greutate (0) nu se schimbă nimic.
// v224: greutatea primului set la un exercițiu nou, pentru un începător: un punct de pornire concret, ușor intenționat.
// o: {bar: kg-ul barei goale | null, stack: aparat sau cablu, startKg, sex, age, near: fn(kg) → {down, up} | null (nu știm ce are)}
// → {how: 'bar' | 'stack' | 'set' (o greutate pe care o are) | 'light' (cea mai ușoară a lui, mai grea decât ar trebui) | 'about', kg}
function firstWeight(o){
  if(!o)return null;
  if(o.bar>0)return {how:'bar',kg:o.bar};
  if(o.stack)return {how:'stack',kg:null};
  if(!(o.startKg>0))return null;
  var w=o.startKg*(o.sex==='M'?1:(o.sex==='F'?0.6:0.75))*(+o.age>=60?0.75:1);
  if(!o.near)return {how:'about',kg:Math.max(1,Math.round(w))};
  var n=o.near(w);if(!n)return null;
  if(n.down>0&&n.down<=w)return {how:'set',kg:n.down};
  return n.up>0?{how:n.up<=w*1.25?'set':'light',kg:n.up}:null;
}
function findWeightNext(kg,ans,step){
  kg=parseFloat(kg)||0;
  if(!(kg>0)||(ans!=='easy'&&ans!=='hard'))return r2(kg);
  var up=ans==='easy',goal=up?kg*1.2:kg*0.85,cur=kg;
  for(var i=0;i<40;i++){
    var nx=r2(step(cur,up?1:-1));
    if(!(nx>=0)||nx===cur)break;
    if(i>0&&Math.abs(nx-goal)>=Math.abs(cur-goal)-1e-9)break; // după primul pas, doar cât ne apropiem de țintă
    cur=nx;
  }
  return r2(cur);
}
// Ganterele fixe: din cât în cât cresc perechile (null = nu știm)
var DB_STEPS=[0.5,1,2,2.5],PLATE_COUNT_MAX=60;
var FIXED_ALL=[1,2,3,4,5,6,7,8,9,10,12,14,15,16,18,20,22,24,25,26,28,30];
function fixedClean(a){
  var o=(a||[]).map(function(x){return r2(parseFloat(x));}).filter(function(x){return x>=0.5&&x<=80;});
  return o.filter(function(x,i){return o.indexOf(x)===i;}).sort(function(x,y){return x-y;}).slice(0,40);
}
// Kettlebellurile obișnuite din magazine (kg); omul le bifează pe ale lui (gear.kb), oricare alta se scrie cu „Alta”
var KB_ALL=[4,6,8,10,12,14,16,18,20,24,28,32];
function gearClean(raw,legacyBar){
  var g=raw&&typeof raw==='object'?raw:{},lb=parseFloat(legacyBar);
  var bars=(Array.isArray(g.bars)?g.bars:[]).filter(function(b){return b&&parseFloat(b.kg)>0&&parseFloat(b.kg)<=60;}).map(function(b,i){
    return {id:String(b.id||('b'+i)).slice(0,24),name:String(b.name||'Bara').slice(0,40),kg:r2(parseFloat(b.kg))};});
  if(!bars.length)bars=[{id:'mare',name:'Bara mare',kg:lb>0&&lb<=60?r2(lb):20}];
  var h=g.handle==null||g.handle===''?null:parseFloat(g.handle);if(h!=null&&!(h>=0&&h<=15))h=null;
  var pl=(Array.isArray(g.plates)?g.plates:PLATES_DEFAULT).map(parseFloat).filter(function(p){return PLATES_ALL.indexOf(p)>=0;});
  pl=pl.filter(function(p,i){return pl.indexOf(p)===i;}).sort(function(a,b){return b-a;});
  if(!pl.length)pl=PLATES_DEFAULT.slice();
  var st=parseFloat(g.dbStep);if(DB_STEPS.indexOf(st)<0)st=null;
  var out={bars:bars,handle:h,plates:pl,dbStep:st};
  // v223: ganterele fixe pe care le are, bifate una câte una (lipsă = nu știm sau sunt multe, ca la sală: atunci dbStep)
  if(h===0&&Array.isArray(g.fixed)){var fx=fixedClean(g.fixed);if(fx.length)out.fixed=fx;}
  if(Array.isArray(g.kb)){var kb=fixedClean(g.kb);if(kb.length)out.kb=kb;}
  // v207: câte bucăți ai din fiecare disc (toate, nu perechi); lipsă = „destule”, ca la sală
  if(g.counts&&typeof g.counts==='object'){
    var c={};pl.forEach(function(p){var n=parseInt(g.counts[String(p)],10);c[String(p)]=n>=1?Math.min(n,PLATE_COUNT_MAX):2;});out.counts=c;
  }
  return out;
}
// Bara unui exercițiu: cea aleasă pentru el, altfel bara EZ la exercițiile cu „EZ”, altfel prima
function barFor(gear,exBar,name){
  var id=exBar&&exBar[name],b=null;
  gear.bars.forEach(function(x){if(!b&&x.id===id)b=x;});
  if(!b&&/\bEZ\b/i.test(name||''))gear.bars.forEach(function(x){if(!b&&/\bEZ\b/i.test(x.name))b=x;});
  return b||gear.bars[0];
}

// ── Locurile (v165): locul obișnuit = gear_load + ex_bar (Acasă, sau La sală când planul e pentru sală);
// celălalt loc obișnuit („alt”: La sală, respectiv Acasă) și locurile adăugate au echipamentul lor.
// gear_places = {list:[{id, name, gear:{bars,handle,plates,dbStep}, exBar:{exercițiu: id bară}}], active:{id, until:'aaaa-ll-zz'} | null}
var GYM_GEAR={bars:[{id:'mare',name:'Bara mare',kg:20},{id:'ez',name:'Bara EZ',kg:10}],handle:0,plates:PLATES_DEFAULT.slice(),dbStep:null};
// Echipamentul de pornire al locului obișnuit: sala are bara mare, bara EZ și ganterele fixe
function gearDefault(gym){return gearClean(gym?GYM_GEAR:null,null);}
function isoPlus(iso,n){var p=String(iso).split('-'),d=new Date(Date.UTC(+p[0],+p[1]-1,+p[2]+n));return d.toISOString().slice(0,10);}
function isIso(x){return typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x);}
function placeNames(gym){return gym?{base:'La sală',alt:'Acasă'}:{base:'Acasă',alt:'La sală'};}
function placesClean(raw,gym){
  var o=raw&&typeof raw==='object'?raw:{},seen={},list=[],nm=placeNames(gym);
  (Array.isArray(o.list)?o.list:[]).forEach(function(p){
    if(!p||typeof p!=='object')return;var id=String(p.id||'').slice(0,24);
    if(!id||id==='acasa'||seen[id]||list.length>=8)return;seen[id]=1;
    var xb={};if(p.exBar&&typeof p.exBar==='object')Object.keys(p.exBar).forEach(function(k){if(typeof p.exBar[k]==='string')xb[k]=p.exBar[k].slice(0,24);});
    list.push({id:id,name:id==='alt'?nm.alt:(String(p.name||'').trim().slice(0,40)||'Alt loc'),gear:p.gear?gearClean(p.gear,null):(id==='alt'?gearDefault(!gym):gearClean(null,null)),exBar:xb});
  });
  if(!seen.alt)list.unshift({id:'alt',name:nm.alt,gear:gearDefault(!gym),exBar:{}});
  else list.sort(function(a,b){return (a.id==='alt'?0:1)-(b.id==='alt'?0:1);});
  var a=o.active&&typeof o.active==='object'&&seen[o.active.id]&&isIso(o.active.until)?{id:String(o.active.id),until:o.active.until}:null;
  return {list:list,active:a};
}
function plCopy(p){return p&&Array.isArray(p.list)?JSON.parse(JSON.stringify(p)):placesClean(p);}
// Locul de azi: cel ales, cât ține; altfel Acasă
function placeNow(places,today){var a=places&&places.active;return a&&a.until>=today&&placeById(places,a.id)?a.id:'acasa';}
function placeById(places,id){var r=null;(places&&places.list||[]).forEach(function(p){if(p.id===id)r=p;});return r;}
// Aleg un loc pentru „days” zile (1 = doar azi); Acasă = fără termen
function placeChoose(places,id,today,days){
  var p=plCopy(places);days=Math.max(1,Math.min(60,parseInt(days,10)||1));
  p.active=id==='acasa'||!placeById(p,id)?null:{id:id,until:isoPlus(today,days-1)};return p;
}
// Câte zile mai ține locul ales, cu azi cu tot (0 = ești Acasă)
function placeDaysLeft(places,today){
  if(placeNow(places,today)==='acasa')return 0;
  return Math.round((Date.parse(places.active.until)-Date.parse(today))/864e5)+1;
}
function placeAdd(places,name,gear){
  var p=plCopy(places),n=1,id;do{id='l'+n++;}while(placeById(p,id));
  if(p.list.length>=8)return {places:p,id:null};
  p.list.push({id:id,name:String(name||'').trim().slice(0,40)||'Alt loc',gear:gearClean(gear,null),exBar:{}});return {places:p,id:id};
}
function placeDel(places,id){
  var p=plCopy(places);if(id==='alt')return p;
  p.list=p.list.filter(function(x){return x.id!==id;});if(p.active&&p.active.id===id)p.active=null;return p;
}

// ═══ v170 — MOTIVAȚIA: seria pe săptămâni, revenirea după pauză, ciclul încheiat, ora obișnuită, reperele personale ═══
// Seria pe săptămâni. weeks = [{p: antrenamente plănuite, d: făcute, x: săptămână iertată (boală, durere spusă antrenorului),
// cur: săptămâna de acum}], de la cea mai veche. O săptămână intră în serie când d ≥ p (sau d > 0 când nu era nimic plănuit);
// cea iertată, cea fără nimic plănuit și cea de acum (încă neîncheiată) nu rup seria, doar nu o cresc.
// → {cur, best, run:[seria după fiecare săptămână]}
function weekStreak(weeks){
  var run=0,best=0,out=[];
  (weeks||[]).forEach(function(w){
    var p=Math.max(0,+w.p||0),d=Math.max(0,+w.d||0),kept=p>0?d>=p:d>0;
    if(kept)run++;
    else if(!(w.x||p===0||w.cur))run=0;
    if(run>best)best=run;
    out.push(run);
  });
  return {cur:run,best:best,run:out};
}
// Revenirea după o pauză lungă. Dacă între două antrenamente (sau între ultimul și azi) au trecut ≥ 14 zile, primele două
// săptămâni de după pauză sunt de revenire: săptămâna 1 cu 90 % din greutatea de dinainte (80 % după ≥ 28 de zile),
// săptămâna 2 cu 95 % (90 %). skip = data ISO a revenirii la care omul a spus „merg direct pe greutățile vechi".
// → {gap: zilele de pauză, back: Date (prima zi de după pauză), day: a câta zi de la ea, week: 1|2, factor} sau null
// RETURN_RESTART: după o pauză de peste 3 luni o parte din forță s-a pierdut de-a binelea (Encarnação 2022), deci după
// revenire antrenorul pornește de la ce ai făcut în ea, nu de la greutățile de dinainte (restart)
var RETURN_GAP=14,RETURN_DAYS=14,RETURN_RESTART=90;
function returnInfo(rows,ref,isStrength,skip){
  var rn=dayNum(ref||new Date()),set={};if(rn==null)return null;
  (rows||[]).forEach(function(r){
    if(!r||r.type!=='antrenament'||(isStrength&&!isStrength(r.exercise)))return;
    var n=dayNum(r.date);if(n!=null&&n<=rn)set[n]=1;
  });
  var ds=Object.keys(set).map(Number).sort(function(a,b){return a-b;});
  if(!ds.length)return null;
  if(ds[ds.length-1]!==rn)ds.push(rn);
  for(var i=ds.length-1;i>0;i--){
    if(rn-ds[i]>=RETURN_DAYS)break;
    var gap=ds[i]-ds[i-1];
    if(gap>=RETURN_GAP){
      if(skip&&isoOfNum(ds[i])===skip)return null;
      var day=rn-ds[i],long=gap>=28,w=day<7?1:2;
      return {gap:gap,back:fromDayNum(ds[i]),backIso:isoOfNum(ds[i]),backRo:roDate(ds[i]),restart:gap>=RETURN_RESTART,day:day,week:w,factor:w===1?(long?0.8:0.9):(long?0.9:0.95)};
    }
  }
  return null;
}
// Ciclul încheiat: primul și ultimul antrenament obișnuit (fără săptămâna ușoară) din [from, to), la fiecare exercițiu din names.
// isDl(r) → true la seturile care nu intră în calcule. → [{name, a:{kg,reps}, z:{kg,reps}, pct, up}]
function cycleCompare(rows,from,to,names,isDl){
  var a=dayNum(from),z=dayNum(to),by={},want={};
  (names||[]).forEach(function(n){want[n]=1;});
  (rows||[]).forEach(function(r){
    if(!r||r.type!=='antrenament'||!want[r.exercise]||(isDl&&isDl(r)))return;
    var n=dayNum(r.date);if(n==null||n<a||n>=z)return;
    var s={kg:parseFloat(r.kg)||0,reps:parseFloat(r.reps)||0},m=by[r.exercise]||(by[r.exercise]={});
    if(!m[n]||exScore(s)>exScore(m[n]))m[n]=s;
  });
  var out=[];
  (names||[]).forEach(function(name){
    var m=by[name];if(!m)return;
    var ks=Object.keys(m).map(Number).sort(function(x,y){return x-y;});if(ks.length<2)return;
    var f=m[ks[0]],l=m[ks[ks.length-1]],sf=exScore(f);if(!(sf>0))return;
    var pct=(exScore(l)-sf)/sf;
    out.push({name:name,a:f,z:l,pct:pct,up:pct>0.001});
  });
  return out;
}
// Ora la care începi de obicei: mediana orei primului set, în ultimele `weeks` săptămâni (cel puțin 4 zile).
// → {min: minutul din zi, rotunjit la 5, days} sau null
function usualStart(rows,ref,weeks){
  var rn=dayNum(ref||new Date()),lim=rn-7*(weeks||8),first={};
  (rows||[]).forEach(function(r){
    if(!r||r.type!=='antrenament')return;
    var n=dayNum(r.date),ts=+(r.sts||r.ts);if(n==null||n<=lim||n>rn||!(ts>0))return;
    var t=new Date(ts);if(dayNum(t)!==n)return;
    var m=t.getHours()*60+t.getMinutes();
    if(first[n]==null||m<first[n])first[n]=m;
  });
  var v=Object.keys(first).map(function(k){return first[k];}).sort(function(x,y){return x-y;});
  if(v.length<4)return null;
  var md=v.length%2?v[(v.length-1)/2]:(v[v.length/2-1]+v[v.length/2])/2;
  return {min:Math.round(md/5)*5,days:v.length};
}
// Reperele cu sens personal. o = {pairs:[{easy, hard}] (varianta ușoară → cea grea), months:[3,6,12…]}
// → [{kind:'dbl', name, kg (true = greutatea, false = repetările), from, to, date} | {kind:'var', name, from, date}
//    | {kind:'time', months, date}], fiecare cu data în care s-a întâmplat
function personalMilestones(rows,o){
  o=o||{};
  var tr=(rows||[]).filter(function(r){return r&&r.type==='antrenament'&&dayNum(r.date)!=null;})
    .map(function(r){return {n:dayNum(r.date),ex:r.exercise,kg:parseFloat(r.kg)||0,reps:parseFloat(r.reps)||0};})
    .sort(function(a,b){return a.n-b.n;});
  var out=[];if(!tr.length)return out;
  // dublat: greutatea (sau, fără greutate, repetările) din prima zi, dublată mai târziu
  var by={};tr.forEach(function(r){(by[r.ex]=by[r.ex]||[]).push(r);});
  Object.keys(by).forEach(function(ex){
    var l=by[ex],n0=l[0].n,kgEx=l.some(function(r){return r.kg>0;}),base=0;
    l.forEach(function(r){if(r.n===n0)base=Math.max(base,kgEx?r.kg:r.reps);});
    if(!(base>=(kgEx?2:3)))return;
    for(var i=0;i<l.length;i++){var v=kgEx?l[i].kg:l[i].reps;if(l[i].n>n0&&v>=2*base){out.push({kind:'dbl',name:ex,kg:kgEx,from:base,to:v,date:fromDayNum(l[i].n)});break;}}
  });
  // varianta grea, după cea ușoară
  (o.pairs||[]).forEach(function(p){
    var e=by[p.easy],h=by[p.hard];if(!e||!h)return;
    var hf=null;h.forEach(function(r){if(r.n>e[0].n&&hf===null)hf=r.n;});
    if(hf!==null)out.push({kind:'var',name:p.hard,from:p.easy,date:fromDayNum(hf)});
  });
  // de câte luni ești aici: primul antrenament de după aniversare
  var f=fromDayNum(tr[0].n);
  (o.months||[3,6,12,24]).forEach(function(m){
    var due=dayNum(addMonths(f,m)),hit=null;
    for(var i=0;i<tr.length&&hit===null;i++)if(tr[i].n>=due)hit=tr[i].n;
    if(hit!==null)out.push({kind:'time',months:m,date:fromDayNum(hit)});
  });
  return out;
}

// ═══ v176 — FORMĂ ȘI SĂNĂTATE: mișcarea de anduranță, verificarea de formă, varianta scurtă propusă la timp, starea de bine ═══
// MIȘCAREA care ridică pulsul (mers alert, bicicletă, înot). OMS 2020 cere cel puțin 150 de minute pe săptămână, PE LÂNGĂ
// cele două zile de forță; cine le face pe amândouă are cel mai mic risc (Momma 2022). Antrenamentele de forță nu se numără
// aici: altfel rândul ar ieși mereu „acoperit" și golul (anduranța) ar rămâne ascuns. Rândurile `miscare` țin minutele unei
// zile în `reps`; zilele fără antrenament sunt „zile de mers" (MOVE_WALK minute).
var MOVE_TARGET=150,MOVE_WALK=30,MOVE_DAY_MAX=600;
function moveMinutes(v){var n=Math.round(parseFloat(v));return isFinite(n)&&n>0?Math.min(MOVE_DAY_MAX,n):0;}
// PILATES (ownerul, 25 dec 2026: „aerobic, cardio și pilates ca și categorii mari”): pe saltea cere cam 1,8 MET, în general 2,8
// (Compendium of Physical Activities 2024), adică sub pragul mișcării moderate (3 MET), deci minutele lui se notează, dar nu intră
// în cele 150. Aerobicul (5–8 MET) și aparatele intră.
var MOVE_LIGHT=['pilates'];
function moveCounts(r){return !!r&&r.type==='miscare'&&MOVE_LIGHT.indexOf(r.exercise)<0;}
// Săptămâna (luni–duminică) în care cade `ref` → {mon, days:[7 × minute], total, target, left, ok}
function moveWeek(rows,ref){
  var rn=dayNum(ref||new Date()),mon=mondayOf(rn),days=[0,0,0,0,0,0,0];
  (rows||[]).forEach(function(r){
    if(!moveCounts(r))return;
    var n=dayNum(r.date);if(n==null||n<mon||n>mon+6)return;
    days[n-mon]=Math.min(MOVE_DAY_MAX,days[n-mon]+moveMinutes(r.reps));
  });
  var total=days.reduce(function(a,b){return a+b;},0);
  return {mon:mon,days:days,total:total,target:MOVE_TARGET,left:Math.max(0,MOVE_TARGET-total),ok:total>=MOVE_TARGET};
}
// v226: MERSUL ÎN REPRIZE (3 minute repede, 3 lejer, de 5 ori; Nemoto 2007): pentru cine merge deja de o vreme, o dată pe
// săptămână, în locul unei plimbări. Rândul zilei poartă note 'iv'. st = {no: a refuzat, wk: [lunile (ISO) în care s-a arătat]}.
// → {can: patru săptămâni cu 150 de minute din ultimele opt încheiate, done: săptămâna asta l-a făcut, ever, show: îl propunem azi}
var IV_WEEKS=4,IV_WINDOW=8,IV_SHOW=4;
function walkIntervals(rows,ref,st){
  var m0=mondayOf(dayNum(ref||new Date())),ok={},ever=false,done=false;st=st||{};
  moveWeeksOk(rows).forEach(function(n){var m=mondayOf(n);if(m<m0&&m>=m0-7*IV_WINDOW)ok[m]=1;});
  (rows||[]).forEach(function(r){if(!r||r.type!=='miscare'||r.note!=='iv')return;ever=true;var n=dayNum(r.date);if(n!=null&&mondayOf(n)===m0)done=true;});
  var can=ever||Object.keys(ok).length>=IV_WEEKS,wk=Array.isArray(st.wk)?st.wk:[],cur=isoOfNum(m0);
  // nefolosit după IV_SHOW săptămâni la rând: nu mai insistă (rămâne în foaia mișcării)
  return {can:can,done:done,ever:ever,show:can&&!done&&!st.no&&(ever||wk.indexOf(cur)>=0||wk.length<IV_SHOW),mon:cur};
}
// ═══ APARATELE DE MIȘCARE (ownerul, 25 dec 2026: „biciclete eliptice, benzi de alergat, cu tot ce ai putea să ai variabile”,
// „motor electric, mecanic, magnetic, cu înclinare sau fără… să acoperim o gamă mai largă”) ═══
// Un aparat = felul lui + ce știe să facă (profilul, pus o singură dată). La notare apar doar cifrele pe care aparatul lui le are.
// Minutele intră în cele 150 pe săptămână; caloriile de pe ecran nu se notează (aparatele le ghicesc). Textele sunt în index.html.
//   cardio_gear = {fel: {own: 1 (îl are acasă), ok: 1 (profilul e pus), s: {profilul}}}
//   rândul din jurnal = `miscare` {exercise: felul, reps: minutele, c: {cifrele}, f: 'usor' | 'ok' | 'greu'}, unul pe aparat și zi
// `scari` = scara rulantă, doar la sală. `trepte`: 0 = rezistența n-are cifre (ușor / mediu / greu), null = nu știm câte are.
// `schi` = aparatul de schi fond (tras din brațe). `coarda`, `box` (sacul), `trambulina`: ale omului, dar fără nimic de reglat, deci
// fără întrebări. `inot` și `sport` (cu mingea): se fac în altă parte, deci nu se bifează la „Ce ai acasă?”, doar se notează.
var CARDIO_KINDS=['bicicleta','banda','eliptica','vaslit','stepper','schi','scari','coarda','box','trambulina','inot','sport'];
var CARDIO_HOME=['bicicleta','banda','eliptica','vaslit','stepper','schi','coarda','box','trambulina'];
// Aparatele care țin locul mersului pe Azi: pe celelalte omul le alege când are chef (coarda și sacul cer mai mult decât mersul)
var CARDIO_MAIN=['bicicleta','banda','eliptica','vaslit','stepper','schi'];
var CARDIO_M=['vaslit','schi','inot']; // distanța în metri
// Durata: a / b = prima dată (începător / altfel), top = până unde crește înaintea treptelor, max = cel mult, st = pasul, lo = cel mai puțin
var CARDIO_DUR={coarda:{a:5,b:5,top:15,max:15,st:2,lo:3},box:{a:10,b:15,top:30,max:45,st:5,lo:10},trambulina:{a:10,b:15,top:30,max:45,st:5,lo:5}};
function cardioDur(kind){return CARDIO_DUR[kind]||{a:15,b:20,top:MOVE_WALK,max:CARDIO_MIN_TOP,st:5,lo:10};}
var CARDIO_TREPTE=[0,8,10,12,16,20,24,32],CARDIO_VMAX=[6,8,10,12,14,16,18,20,22],CARDIO_IMAX={trepte:[2,3,4],proc:[5,10,12,15,20]};
// Întrebările despre un aparat, în ordine; `v` = variantele, `multi` = se bifează mai multe. Depind de ce s-a răspuns deja.
function cardioAsk(kind,s){
  s=s||{};var q=[],rez=function(v){q.push({k:'rez',v:v});};
  if(kind==='bicicleta'){
    q.push({k:'fel',v:['fixa','spatar','spinning','aer','mini','afara']});
    if(s.fel==='afara')return q.concat({k:'arata',multi:true,v:['dist','puls']});
    if(s.fel!=='aer'){rez(['mag','electro','mec']);q.push({k:'trepte',v:CARDIO_TREPTE});}
    return q.concat({k:'arata',multi:true,v:['ritm','dist','viteza','watt','puls']});
  }
  if(kind==='banda'){
    q.push({k:'motor',v:['motor','manual']});
    if(s.motor==='manual')q.push({k:'trepte',v:[0,4,6,8,10,16]});else q.push({k:'vmax',v:CARDIO_VMAX});
    q.push({k:'incl',v:['none','trepte','proc']});
    if(CARDIO_IMAX[s.incl])q.push({k:'imax',v:CARDIO_IMAX[s.incl]});
    return q.concat({k:'arata',multi:true,v:s.motor==='manual'?['viteza','dist','puls']:['dist','puls']});
  }
  if(kind==='eliptica'){
    rez(['mag','electro','mec']);q.push({k:'trepte',v:CARDIO_TREPTE});q.push({k:'incl',v:['none','trepte','proc']});
    if(CARDIO_IMAX[s.incl])q.push({k:'imax',v:CARDIO_IMAX[s.incl]});
    return q.concat({k:'arata',multi:true,v:['ritm','dist','watt','puls']});
  }
  if(kind==='vaslit'||kind==='schi'){
    rez(kind==='schi'?['aer','mag']:['aer','mag','apa','hid']);
    if(s.rez==='mag'||s.rez==='hid')q.push({k:'trepte',v:CARDIO_TREPTE});
    return q.concat({k:'arata',multi:true,v:['ritm','dist','watt','puls']});
  }
  if(kind==='stepper'){
    rez(['hid','mag','electro']);q.push({k:'trepte',v:CARDIO_TREPTE});
    return q.concat({k:'arata',multi:true,v:['ritm','etaje','puls']});
  }
  if(kind==='scari')return q.concat({k:'arata',multi:true,v:['etaje','puls']});
  return q;
}
// De unde pornește profilul: cel mai des întâlnit aparat de casă de felul ăsta; omul schimbă doar ce e altfel
var CARDIO_START={
  bicicleta:{fel:'fixa',rez:'mag',trepte:8,arata:['dist']},banda:{motor:'motor',vmax:12,incl:'none',arata:['dist']},
  eliptica:{rez:'mag',trepte:8,incl:'none',arata:['dist']},vaslit:{rez:'aer',arata:['ritm','dist']},schi:{rez:'aer',arata:['ritm','dist']},
  stepper:{rez:'hid',trepte:0,arata:['ritm']},scari:{arata:['etaje']},coarda:{},box:{},trambulina:{},inot:{},sport:{}
};
// Profilul curățat: doar întrebările care au rost la aparatul ăsta, cu răspunsuri din listă
function cardioSpec(kind,raw){
  if(CARDIO_KINDS.indexOf(kind)<0)return null;
  var st=CARDIO_START[kind],out={},i;raw=raw&&typeof raw==='object'?raw:{};
  for(i=0;i<3;i++)cardioAsk(kind,out).forEach(function(q){ // răspunsurile de sus hotărăsc întrebările de jos
    if(out.hasOwnProperty(q.k)&&!q.multi)return;
    if(q.multi){out[q.k]=q.v.filter(function(x){return (Array.isArray(raw[q.k])?raw[q.k]:st[q.k]||[]).indexOf(x)>=0;});return;}
    out[q.k]=q.v.indexOf(raw[q.k])>=0?raw[q.k]:(q.k==='trepte'&&(out.rez==='mec'||out.rez==='hid')?0:(q.v.indexOf(st[q.k])>=0?st[q.k]:q.v[q.k==='imax'?1:0]));
  });
  var ask=cardioAsk(kind,out).map(function(q){return q.k;});
  Object.keys(out).forEach(function(k){if(ask.indexOf(k)<0)delete out[k];}); // întrebările care nu mai au rost la aparatul ăsta
  return out;
}
// La sală, sau la un aparat despre care nu știm nimic: toate cifrele obișnuite, cu limite largi
function cardioAny(kind){
  return {bicicleta:{fel:'fixa',rez:'electro',trepte:null,arata:['ritm','dist','viteza','watt','puls']},
    banda:{motor:'motor',vmax:22,incl:'proc',imax:15,arata:['dist','puls']},
    eliptica:{rez:'electro',trepte:null,incl:'proc',imax:20,arata:['ritm','dist','watt','puls']},
    vaslit:{rez:'aer',arata:['ritm','dist','watt','puls']},schi:{rez:'aer',arata:['ritm','dist','watt','puls']},stepper:{rez:'mag',trepte:null,arata:['ritm','etaje','puls']},
    scari:{arata:['etaje','puls']},coarda:{arata:['sarituri','puls']},box:{arata:['reprize','puls']},trambulina:{arata:['puls']},
    inot:{arata:['dist','puls']},sport:{arata:['puls']}}[kind]||null;
}
function cardioClean(raw){
  var o={};raw=raw&&typeof raw==='object'?raw:{};
  CARDIO_KINDS.forEach(function(k){
    var g=raw[k];if(!g||typeof g!=='object')return;
    var x={};if(g.own&&CARDIO_HOME.indexOf(k)>=0)x.own=1;
    if(g.ok){x.ok=1;x.s=cardioSpec(k,g.s);}
    if(x.own||x.ok)o[k]=x;
  });
  return o;
}
// Cifrele de notat la un aparat: [{k, min, max, step, main (la vedere), words (fără cifre: 1–3), pct, unit}]
//   v km/h · i înclinarea · r rezistența · rm ritmul pe minut · d distanța · w wați · e etaje · j sărituri · x reprize · p pulsul
function cardioFields(kind,spec){
  if(spec&&!cardioAsk(kind,{}).length)spec=null; // fără întrebări: mereu toate cifrele lui
  var s=spec||cardioAny(kind),f=[],has=function(x){return (s.arata||[]).indexOf(x)>=0;};if(!s)return f;
  var res=function(){
    if(s.trepte===0)f.push({k:'r',min:1,max:3,step:1,words:true,main:true});
    else f.push({k:'r',min:1,max:s.trepte||40,step:1,main:true});
  };
  var inc=function(){if(s.incl&&s.incl!=='none')f.push({k:'i',min:0,max:s.imax||15,step:1,pct:s.incl==='proc',main:true});};
  if(kind==='banda'){
    if(s.motor!=='manual')f.push({k:'v',min:0.5,max:s.vmax||22,step:0.5,main:true});
    inc();
    if(s.motor==='manual'&&s.trepte)res();
    if(s.motor==='manual'&&has('viteza'))f.push({k:'v',min:0.5,max:22,step:0.5});
  }else if(kind==='bicicleta'){
    if(s.fel!=='afara'&&s.fel!=='aer')res();
    if(has('viteza')&&s.fel!=='afara')f.push({k:'v',min:1,max:70,step:0.5});
  }else if(kind==='eliptica'){res();inc();}
  else if(kind==='vaslit'||kind==='schi'){
    if(s.rez==='aer')f.push({k:'r',min:1,max:10,step:1,main:true});
    else if(s.rez!=='apa')res();
  }else if(kind==='stepper')res();
  else if(kind==='scari')f.push({k:'r',min:1,max:25,step:1,main:true});
  if(has('ritm'))f.push({k:'rm',min:1,max:250,step:1});
  if(has('dist')){
    var m=CARDIO_M.indexOf(kind)>=0;
    f.push({k:'d',min:0,max:m?50000:300,step:kind==='inot'?25:(m?100:0.1),unit:m?'m':'km',main:kind==='inot'||(kind==='bicicleta'&&s.fel==='afara')});
  }
  if(has('etaje'))f.push({k:'e',min:1,max:500,step:1});
  if(has('sarituri'))f.push({k:'j',min:1,max:20000,step:50});
  if(has('reprize'))f.push({k:'x',min:1,max:40,step:1});
  if(has('watt'))f.push({k:'w',min:1,max:1500,step:1});
  if(has('puls'))f.push({k:'p',min:40,max:220,step:1});
  return f;
}
var CARDIO_LIM={v:[0.5,70],i:[0,40],r:[1,40],rm:[1,250],d:[0.01,50000],w:[1,1500],e:[1,500],j:[1,20000],x:[1,40],p:[40,220]};
// Cifrele unui rând din jurnal, curățate (și la import)
function cardioVals(c){
  var o={};if(!c||typeof c!=='object')return o;
  Object.keys(CARDIO_LIM).forEach(function(k){
    var v=parseFloat(String(c[k]).replace(',','.')),l=CARDIO_LIM[k];
    if(isFinite(v)&&v>=l[0]&&v<=l[1])o[k]=Math.round(v*100)/100;
  });
  return o;
}
// Dățile făcute pe un aparat, cea mai nouă întâi: [{date, n, min, c, f}]
function cardioList(rows,kind){
  return (rows||[]).filter(function(r){return r&&r.type==='miscare'&&(kind?r.exercise===kind:CARDIO_KINDS.indexOf(r.exercise)>=0)&&dayNum(r.date)!=null;}).map(function(r){
    return {kind:r.exercise,date:r.date,n:dayNum(r.date),min:moveMinutes(r.reps),c:cardioVals(r.c),f:['usor','ok','greu'].indexOf(r.f)>=0?r.f:null,k:r.k||'',pt:r.in===1};
  }).sort(function(a,b){return b.n-a.n;});
}
// CE FACI AZI PE APARAT. Întâi minutele, până la MOVE_WALK; abia apoi o singură treaptă. Crești doar când ultima dată a fost
// ușor; „potrivit” rămâne pe loc (sau adaugă cinci minute, sub 30); „greu” coboară o treaptă. Nu trimitem pe nimeni la alergat:
// la bandă, cine merge crește întâi din înclinare, apoi până la 6,5 km/h; peste atât urcă doar cine alergă deja.
// → {min, c:{cifrele propuse}, first, ch:{k: ce s-a schimbat, d: cu cât} | null}
var CARDIO_MIN_TOP=45,CARDIO_WALK_V=6.5;
function cardioNext(kind,spec,last,o){
  if(kind==='sport')return {min:last?last.min:30,c:{},first:!last,free:true,ch:null}; // cât se joacă nu hotărăște antrenorul
  o=o||{};var du=cardioDur(kind),fs=cardioFields(kind,spec).filter(function(f){return f.main&&f.k!=='d';}),by={};fs.forEach(function(f){by[f.k]=f;});
  var fit=function(f,v){return Math.max(f.min,Math.min(f.max,Math.round(v/f.step)*f.step));};
  if(!last){
    var c0={};
    if(by.v)c0.v=fit(by.v,Math.min(4.5,by.v.max));
    if(by.i)c0.i=by.i.min;
    if(by.r)c0.r=by.r.words?1:((kind==='vaslit'||kind==='schi')&&by.r.max===10?4:(kind==='scari'?4:fit(by.r,Math.max(2,by.r.max===40?4:by.r.max*0.25))));
    return {min:o.beginner?du.a:du.b,c:c0,first:true,ch:null};
  }
  var c={},min=last.min,ch=null;
  fs.forEach(function(f){if(last.c[f.k]!=null)c[f.k]=fit(f,last.c[f.k]);});
  var add=function(k,d){c[k]=Math.round((c[k]+d)*100)/100;ch={k:k,d:d};};
  var can=function(k,d,top){if(!by[k]||c[k]==null)return false;var v=c[k]+d;return v>=by[k].min-1e-9&&v<=Math.min(by[k].max,top==null?Infinity:top)+1e-9;};
  if(last.f==='greu'){
    if(can('i',-1))add('i',-1);
    else if(can('r',-1))add('r',-1);
    else if(can('v',-0.5)&&c.v>3)add('v',-0.5);
    else if(min>du.lo){ch={k:'min',d:Math.max(du.lo,min-du.st)-min};min+=ch.d;}
  }else if((last.f==='usor'||last.f==='ok')&&min<du.top){ch={k:'min',d:Math.min(du.top,min+du.st)-min};min+=ch.d;}
  else if(last.f==='usor'){
    if(by.v&&c.v!=null){
      if(c.v>CARDIO_WALK_V&&can('v',0.5))add('v',0.5);
      else if(c.v<=CARDIO_WALK_V&&can('i',1,by.i&&by.i.pct?8:null))add('i',1);
      else if(can('v',0.5,CARDIO_WALK_V))add('v',0.5);
    }else if(can('r',1,(kind==='vaslit'||kind==='schi')&&spec&&spec.rez==='aer'?6:null))add('r',1);
    else if(can('i',1))add('i',1);
    if(!ch&&min<du.max){ch={k:'min',d:Math.min(du.max,min+du.st)-min};min+=ch.d;}
  }
  return {min:min,c:c,first:false,ch:ch};
}
// Ritmul la 500 m (vâslit, schi) sau la 100 m (înot), în secunde, și viteza medie (km/h), socotite din distanță și minute
function cardioPace(kind,min,d){
  if(!(min>0&&d>0))return null;
  var per=kind==='inot'?100:(CARDIO_M.indexOf(kind)>=0?500:0);
  return per?{split:Math.round(min*60/(d/per)),per:per}:{v:Math.round(d/min*600)/10};
}
// Săptămânile care au ajuns la MOVE_TARGET: ziua (număr) în care s-a adunat, în ordine (insignele, v214)
function moveWeeksOk(rows){
  var by={},out=[];
  (rows||[]).forEach(function(r){if(!moveCounts(r))return;var n=dayNum(r.date);if(n!=null)by[n]=Math.min(MOVE_DAY_MAX,(by[n]||0)+moveMinutes(r.reps));});
  var mon=null,t=0,ok=false;
  Object.keys(by).map(Number).sort(function(a,b){return a-b;}).forEach(function(n){
    var m=mondayOf(n);if(m!==mon){mon=m;t=0;ok=false;}
    t+=by[n];if(!ok&&t>=MOVE_TARGET){ok=true;out.push(n);}
  });
  return out;
}
// Întoarcerile după o pauză de cel puțin RETURN_GAP zile: [{n: ziua întoarcerii, gap}], în ordine (insignele, v214)
function returns(rows,isStrength){
  var set={},out=[];
  (rows||[]).forEach(function(r){if(!r||r.type!=='antrenament'||(isStrength&&!isStrength(r.exercise)))return;var n=dayNum(r.date);if(n!=null)set[n]=1;});
  var ds=Object.keys(set).map(Number).sort(function(a,b){return a-b;});
  for(var i=1;i<ds.length;i++)if(ds[i]-ds[i-1]>=RETURN_GAP)out.push({n:ds[i],gap:ds[i]-ds[i-1]});
  return out;
}
// VERIFICAREA DE FORMĂ, la sfârșit de ciclu: trei repere de sănătate care nu țin de kilogramele ridicate.
//  · talia sub jumătate din înălțime (NICE 2022: 0,5–0,59 = risc crescut, de la 0,6 = risc mare)
//  · pulsul în repaus (Zhang 2016: fiecare 10 bătăi pe minut în plus ≈ 9 % risc în plus); peste 100 în repaus = de spus medicului
//  · de la 50 de ani, statul 10 secunde într-un picior (Araujo 2022)
var FORM_BAL_AGE=50,FORM_PULSE=[30,130],FORM_WAIST=[40,200],FORM_FRESH_DAYS=14;
function formWaist(waist,height){
  var w=parseFloat(waist),h=parseFloat(height);
  if(!(w>=FORM_WAIST[0]&&w<=FORM_WAIST[1])||!(h>=120&&h<=230))return null;
  var r=Math.round(w/h*100)/100;
  return {v:w,ratio:r,limit:Math.round(h/2*10)/10,st:r>=0.6?'high':(r>=0.5?'over':'ok')};
}
function formPulse(v,prev){
  var n=Math.round(parseFloat(v));
  if(!(n>=FORM_PULSE[0]&&n<=FORM_PULSE[1]))return null;
  var p=Math.round(parseFloat(prev));
  return {v:n,d:(p>=FORM_PULSE[0]&&p<=FORM_PULSE[1])?n-p:null,st:n>100?'high':'ok'};
}
// v242 — DE UNDE PORNEȘTI: talia și pulsul din primele două săptămâni, ca la capătul celor opt să fie cu ce se compara (înainte se
// cereau prima dată abia atunci). De a doua zi după primul antrenament, cel mult până în ziua 14; „Nu acum” = nu mai întreabă.
// Pulsul singur (talia e deja notată) se cere doar dimineața, când se poate măsura. → null | {waist, pulse} = ce mai lipsește
var FORM_BASE_DAYS=14;
function formBase(o){
  o=o||{};var ref=dayNum(o.ref||new Date()),h=o.hist||{};
  if(o.no||o.firstN==null||o.firstN>=ref||ref-o.firstN>=FORM_BASE_DAYS)return null;
  var w=!(h.waist||[]).length,p=!(h.pulse||[]).length;
  if(!w&&!(p&&o.hour<12))return null;
  return {waist:w,pulse:p};
}
function formBalanceAsk(age){return +age>=FORM_BAL_AGE;}
// Ce s-a notat la verificări, de la cea mai veche: rândurile `forma` (exercise 'puls' = bătăi pe minut, 'echilibru' = 1 ține
// 10 secunde / 0 încă nu) și talia din măsurători → {pulse:[{n,v}], balance:[{n,v}], waist:[{n,v}], last: ultima zi cu ceva notat}
function formHistory(rows,meas){
  var out={pulse:[],balance:[],waist:[],last:null};
  (rows||[]).forEach(function(r){
    if(!r||r.type!=='forma')return;var n=dayNum(r.date);if(n==null)return;
    if(r.exercise==='puls'){var p=formPulse(r.reps);if(p)out.pulse.push({n:n,v:p.v});}
    else if(r.exercise==='echilibru'){var b=parseFloat(r.reps);if(b===0||b===1)out.balance.push({n:n,v:b});}
  });
  (meas||[]).forEach(function(m){var n=m?dayNum(m.date):null,w=m?parseFloat(m.waist):NaN;if(n!=null&&w>=FORM_WAIST[0]&&w<=FORM_WAIST[1])out.waist.push({n:n,v:w});});
  ['pulse','balance','waist'].forEach(function(k){
    out[k].sort(function(a,b){return a.n-b.n;});
    if(out[k].length){var l=out[k][out[k].length-1].n;if(out.last===null||l>out.last)out.last=l;}
  });
  return out;
}
// v245 — ATUNCI ȘI ACUM: o măsură (talia, pulsul, greutatea) la începutul și la capătul unei perioade. list = [{n, v}] în ordinea
// zilelor; from, to = zilele perioadei; ref = azi. „Atunci” = cea mai apropiată de început (cel mult trei săptămâni înainte, prima jumătate
// după), „acum” = ultima, din ultimele trei săptămâni. Între ele trec cel puțin trei săptămâni; altfel doar „acum”. → {a|null, z, d} | null
var THEN_DAYS=21;
function thenNow(list,from,to,ref){
  var f=dayNum(from),t=dayNum(to),rn=Math.min(dayNum(ref||new Date()),t+13),z=null,a=null,mid=f+(t-f)/2;
  (list||[]).forEach(function(x){if(x&&x.n<=rn&&x.n>Math.min(rn,t)-THEN_DAYS)z=x;});
  if(!z)return null;
  (list||[]).forEach(function(x){if(x&&x.n>=f-THEN_DAYS&&x.n<=mid&&z.n-x.n>=THEN_DAYS&&(!a||Math.abs(x.n-f)<Math.abs(a.n-f)))a=x;});
  return {a:a,z:z,d:a?Math.round((z.v-a.v)*10)/10:null};
}
// Se propune la capătul ciclului (ca rotația), o dată pe capăt (doneId = capătul la care s-a făcut ultima), nu în zilele
// de după o verificare făcută din Progres și nu cât e amânată
function formCheckDue(o){
  o=o||{};
  if(!cycleEdge(o.week,o.later))return false;
  if(o.doneId!=null&&o.doneId!==''&&+o.doneId===rotationEdgeId(o.week,o.cycle))return false;
  var rn=dayNum(o.ref||new Date());
  if(o.lastN!=null&&rn-o.lastN<FORM_FRESH_DAYS)return false;
  if(o.dismissedUntil&&isoOfNum(rn)<=o.dismissedUntil)return false;
  return true;
}
// VARIANTA SCURTĂ, PROPUSĂ LA TIMP. Lipsa de timp e piedica numită cel mai des (Hoare 2017), iar puțin tot crește forța
// (Androulakis-Korakakis 2020). Când ultimele două săptămâni încheiate au ieșit fiecare sub trei sferturi din plan (fără
// cele iertate: boală, durere), antrenorul propune antrenamentele de 30 de minute. weeks = lista din seria pe săptămâni
// ({p plănuite, d făcute, x iertată, cur cea de acum}). Două săptămâni fără niciun antrenament = pauză, nu lipsă de timp.
var SHORT_RATIO=0.75;
function shortPlanDue(o){
  o=o||{};
  if(+o.time===30)return null;
  if(o.dismissedUntil&&isoOfNum(dayNum(o.ref||new Date()))<=o.dismissedUntil)return null;
  var w=(o.weeks||[]).filter(function(x){return x&&!x.cur;});
  if(w.length<2)return null;
  var a=w[w.length-2],b=w[w.length-1];
  function low(x){var p=+x.p||0,d=+x.d||0;return !x.x&&p>=2&&d/p<SHORT_RATIO;}
  if(!low(a)||!low(b)||!((+a.d||0)+(+b.d||0)))return null;
  return {p:(+a.p)+(+b.p),d:(+a.d||0)+(+b.d||0)};
}
// STAREA DE BINE în rezumatul lunii: energia notată în zilele cu antrenament față de celelalte zile notate
// (cel puțin 4 zile de fiecare fel; sub o jumătate de punct diferență = „cam la fel")
function energyByTraining(rows,from,to,isStrength){
  var a=dayNum(from),z=dayNum(to),tr={},en={};
  if(a==null||z==null)return null;
  (rows||[]).forEach(function(r){
    if(!r)return;var n=dayNum(r.date);if(n==null||n<a||n>=z)return;
    if(r.type==='antrenament'||r.type==='miscare'){if(sesDay(r,isStrength))tr[n]=1;}
    else if(r.type==='rating'&&r.exercise==='energy'){var v=validRating(r.note);if(v!==null)en[n]=v;}
  });
  var T=[],O=[];
  Object.keys(en).forEach(function(n){(tr[n]?T:O).push(en[n]);});
  if(T.length<4||O.length<4)return null;
  function av(x){return Math.round(x.reduce(function(p,q){return p+q;},0)/x.length*10)/10;}
  var at=av(T),ao=av(O),d=Math.round((at-ao)*10)/10;
  return {trained:{days:T.length,energy:at},other:{days:O.length,energy:ao},d:d,st:d>=0.5?'up':(d<=-0.5?'down':'same')};
}


// ═══ v215: UN RÂND PENTRU TINE ═══
// Câteva cuvinte scrise de om, deschise în ziua în care începe ciclul următor. {id, w: scris pe, o: se deschide pe, t, r: deschis pe | ''}
var NOTE_MIN_DAYS=21,NOTE_MIN_WORKOUTS=3;
function noteList(a){
  var iso=/^\d{4}-\d{2}-\d{2}$/;
  return (Array.isArray(a)?a:[]).filter(function(x){return x&&/^[a-z0-9]{1,24}$/.test(x.id)&&iso.test(x.w)&&iso.test(x.o)&&typeof x.t==='string'&&x.t.trim();})
    .map(function(x){return {id:x.id,w:x.w,o:x.o,t:x.t.slice(0,1000),r:iso.test(x.r)?x.r:''};});
}
// due = cel care se poate deschide azi (cel mai vechi), wait = cele care așteaptă, read = cele deschise, cele mai noi primele
function noteState(list,today){
  var by=function(a,b){return a.o<b.o?-1:(a.o>b.o?1:0);},open=list.filter(function(x){return !x.r;}).sort(by);
  return {due:open.filter(function(x){return x.o<=today;})[0]||null,wait:open.filter(function(x){return x.o>today;}),read:list.filter(function(x){return x.r;}).sort(by).reverse()};
}
// Ziua pentru care se poate scrie acum: începutul ciclului următor, dacă mai sunt cel puțin trei săptămâni până atunci și nu e deja unul nedeschis
function noteOffer(o){
  if(!o.next||!(o.workouts>=NOTE_MIN_WORKOUTS)||o.list.some(function(x){return !x.r;}))return '';
  return dayNum(o.next)-dayNum(o.today)>=NOTE_MIN_DAYS?o.next:'';
}
// Câte zile de antrenament au fost după ziua în care ai scris, până la cea în care ai deschis
function noteCame(rows,from,to,strength){
  var a=dayNum(from),b=dayNum(to),d={};
  (rows||[]).forEach(function(r){if(r&&r.type==='antrenament'&&(!strength||strength(r.exercise))){var n=dayNum(r.date);if(n!==null&&n>a&&n<=b)d[n]=1;}});
  return Object.keys(d).length;
}

var API={
  parseRo:parseRo,dayNum:dayNum,fromDayNum:fromDayNum,weekdayOf:weekdayOf,mondayOf:mondayOf,roDate:roDate,
  adherence:adherence,
  addVolume:addVolume,volVerdict:volVerdict,projectVolume:projectVolume,
  e1rm:e1rm,bestPerSession:bestPerSession,longStagnation:longStagnation,
  PAIN_ZONES:PAIN_ZONES,painZoneLabel:painZoneLabel,painFromText:painFromText,validRating:validRating,migrateDayNotes:migrateDayNotes,
  painAffects:painAffects,zonesFor:zonesFor,painZoneDoctorFirst:painZoneDoctorFirst,painLevel:painLevel,activePains:activePains,painFor:painFor,
  stagnationAdvice:stagnationAdvice,missedDays:missedDays,missedPlan:missedPlan,ABSENCE_MIN:ABSENCE_MIN,absence:absence,formBase:formBase,FORM_BASE_DAYS:FORM_BASE_DAYS,
  ratingAvg:ratingAvg,deloadSignal:deloadSignal,cycleEdge:cycleEdge,levelUpDue:levelUpDue,levelProgress:levelProgress,holdOffer:holdOffer,holdActive:holdActive,HOLD_OFFER:HOLD_OFFER,HOLD_DAYS:HOLD_DAYS,LEVEL_UP:LEVEL_UP,rotationPick:rotationPick,rotationEdgeId:rotationEdgeId,rotationPlan:rotationPlan,rotationPending:rotationPending,programUpdateDue:programUpdateDue,programDayMap:programDayMap,programDiff:programDiff,programCarrySwaps:programCarrySwaps,PROGRAM_REASONS:PROGRAM_REASONS,swapAlternatives:swapAlternatives,planEditsClean:planEditsClean,planEditsApply:planEditsApply,planEditsDuration:planEditsDuration,realMinutes:realMinutes,planCheck:planCheck,planOutAdvice:planOutAdvice,planHistory:planHistory,planReview:planReview,planReviewDue:planReviewDue,dayChoices:dayChoices,PE_SETS:PE_SETS,swapStart:swapStart,stagnationCauses:stagnationCauses,measurementDue:measurementDue,energyVsTraining:energyVsTraining,weeklyVerdict:weeklyVerdict,
  deloadEnd:deloadEnd,isoOf:isoOf,extendOverride:extendOverride,lowEnergy:lowEnergy,dayModeAuto:dayModeAuto,easyDays:easyDays,kcalAdvice:kcalAdvice,KCAL_ZONES:KCAL_ZONES,GOALS:GOALS,
  volumeMeasure:volumeMeasure,volumeStatus:volumeStatus,familyVolume:familyVolume,healthVolumeVerdict:healthVolumeVerdict,VOL_FAMILIES:VOL_FAMILIES,MOVE_FAMILY:MOVE_FAMILY,
  navyBF:navyBF,bodyCompTable:bodyCompTable,
  weightTrend:weightTrend,pullPush:pullPush,
  PLAN_UNDO_HOURS:PLAN_UNDO_HOURS,planSnapshot:planSnapshot,planUndoValid:planUndoValid,planRestoreOps:planRestoreOps,planMinutes:planMinutes,weekLog:weekLog,weekMoves:weekMoves,
  WEEK_SHORT:WEEK_SHORT,CHANGE_MAX:CHANGE_MAX,busyDays:busyDays,changePlan:changePlan,busyAt:busyAt,arrangeWeek:arrangeWeek,weekDayKey:weekDayKey,weekBaseKey:weekBaseKey,weekPlanValid:weekPlanValid,shortWorkout:shortWorkout,trimWorkout:trimWorkout,supersetPairs:supersetPairs,supersetBlock:supersetBlock,supersetSaved:supersetSaved,supersetRest:supersetRest,supersetOrder:supersetOrder,
  bodyweightList:bodyweightList,bwRankOf:bwRankOf,waitWeeks:waitWeeks,waitFrom:waitFrom,waitBack:waitBack,cyclePos:cyclePos,cycleMonday:cycleMonday,
  CARE_DURS:CARE_DURS,CARE_SINCE:CARE_SINCE,isoOfNum:isoOfNum,painLvl5:painLvl5,painFromLvl5:painFromLvl5,careIsPain:careIsPain,careId:careId,careValid:careValid,
  careClean:careClean,careNew:careNew,careEndNum:careEndNum,careGearDays:careGearDays,careGearExtend:careGearExtend,careDue:careDue,careDefer:careDefer,
  careWhen:careWhen,careSinceDays:careSinceDays,careList:careList,
  exScore:exScore,exTrend:exTrend,progressOverview:progressOverview,monthDays:monthDays,
  sesDay:sesDay,addMonths:addMonths,summaryList:summaryList,yearStory:yearStory,summaryFresh:summaryFresh,periodSummary:periodSummary,summaryVerdict:summaryVerdict,
  liftComparisons:liftComparisons,liftSeq:liftSeq,LIFT_COMPS:LIFT_COMPS,SUM_FRESH_DAYS:SUM_FRESH_DAYS,
  protPortions:protPortions,waterGlasses:waterGlasses,scaleDays:scaleDays,scaleNext:scaleNext,weightPath:weightPath,weightVerdict:weightVerdict,
  startProfile:startProfile,startDaysCheck:startDaysCheck,daysAdvice:daysAdvice,daysJudge:daysJudge,daysToward:daysToward,
  chartGaps:chartGaps,rollingMean:rollingMean,weeklyPoints:weeklyPoints,chartTicks:chartTicks,chartRanges:chartRanges,
  PLATES_ALL:PLATES_ALL,PLATES_DEFAULT:PLATES_DEFAULT,plateLoad:plateLoad,loadableNear:loadableNear,loadStep:loadStep,plateSpec:plateSpec,plateShort:plateShort,loadMax:loadMax,PLATE_COUNT_MAX:PLATE_COUNT_MAX,findWeightNext:findWeightNext,firstWeight:firstWeight,gearClean:gearClean,barFor:barFor,
  GYM_GEAR:GYM_GEAR,DB_STEPS:DB_STEPS,FIXED_ALL:FIXED_ALL,KB_ALL:KB_ALL,gearDefault:gearDefault,placeNames:placeNames,isoPlus:isoPlus,placesClean:placesClean,placeNow:placeNow,placeById:placeById,placeChoose:placeChoose,placeDaysLeft:placeDaysLeft,placeAdd:placeAdd,placeDel:placeDel,
  MOVE_TARGET:MOVE_TARGET,MOVE_WALK:MOVE_WALK,MOVE_DAY_MAX:MOVE_DAY_MAX,moveMinutes:moveMinutes,moveWeek:moveWeek,moveCounts:moveCounts,walkIntervals:walkIntervals,moveWeeksOk:moveWeeksOk,returns:returns,
  FORM_BAL_AGE:FORM_BAL_AGE,FORM_PULSE:FORM_PULSE,FORM_WAIST:FORM_WAIST,formWaist:formWaist,formPulse:formPulse,formBalanceAsk:formBalanceAsk,formHistory:formHistory,thenNow:thenNow,formCheckDue:formCheckDue,
  SHORT_RATIO:SHORT_RATIO,shortPlanDue:shortPlanDue,energyByTraining:energyByTraining,
  weekStreak:weekStreak,returnInfo:returnInfo,RETURN_GAP:RETURN_GAP,RETURN_RESTART:RETURN_RESTART,cycleCompare:cycleCompare,usualStart:usualStart,personalMilestones:personalMilestones,
  noteList:noteList,noteState:noteState,noteOffer:noteOffer,noteCame:noteCame
};
// ── v216: COPIA AUTOMATĂ (fișierul ales de om) ──
// Amprenta unui text: spune dacă fișierul e exact cel scris ultima dată de telefonul ăsta.
function textSig(s){
  s=String(s==null?'':s);
  var a=0xdeadbeef,b=0x41c6ce57,i,c;
  for(i=0;i<s.length;i++){c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677);}
  a=Math.imul(a^(a>>>16),2246822507)^Math.imul(b^(b>>>13),3266489909);
  b=Math.imul(b^(b>>>16),2246822507)^Math.imul(a^(a>>>13),3266489909);
  return s.length+'-'+(4294967296*(2097151&b)+(a>>>0)).toString(36);
}
// Ce e în fișierul ales: gol, o copie a aplicației, sau altceva (atunci nu se atinge)
function copyRead(text){
  text=String(text==null?'':text);
  if(!text.trim())return {kind:'gol'};
  try{var o=JSON.parse(text);if(o&&typeof o==='object'&&Array.isArray(o.rows))return {kind:'copie',obj:o};}catch(e){}
  return {kind:'strain'};
}
// Are voie telefonul să scrie peste fișier? o = {rows, deleted (urmele ștergerilor), fileRows, key(rând), own (fișierul e
// exact ce a scris telefonul ăsta), wrote (câte rânduri a scris ultima dată)}
// → {ok:true} sau {ok:false, why, sets, other, last}: 'gol' = telefonul n-are niciun antrenament, fișierul are; 'lipsa' = în
// fișier sunt rânduri (sau corecturi mai noi) care nu sunt pe telefon; 'putin' = fișierul nu se citește, dar telefonul a rămas cu
// mai puțin de jumătate din ce a scris ultima dată. Câteva rânduri lipsă din propriul fișier (COPY_OWN_MISS) nu opresc scrierea.
var COPY_OWN_MISS=20;
function copyCheck(o){
  var rows=o.rows||[],del=o.deleted||{},file=o.fileRows||[],have={},sets=0,other=0,last=0,lastRo='',fsets=0,flast=0,flastRo='';
  function num(d){var p=String(d||'').split('.');return p.length===3?(+p[2])*10000+(+p[1])*100+(+p[0]):0;}
  rows.forEach(function(r){var k=o.key(r);if(!(k in have)||(r.ts||0)>have[k])have[k]=r.ts||0;});
  file.forEach(function(r){
    var k=o.key(r),t=r.ts||0,n=num(r.date),tr=r.type==='antrenament';
    if(tr){fsets++;if(n>flast){flast=n;flastRo=r.date;}}
    if(del[k]&&del[k]>=t)return;
    if((k in have)&&have[k]>=t)return;
    if(tr)sets++;else other++;
    if(n>last){last=n;lastRo=r.date;}
  });
  var trained=rows.some(function(r){return r.type==='antrenament';});
  if(!trained&&fsets)return {ok:false,why:'gol',sets:fsets,other:file.length-fsets,last:flastRo};
  if(!file.length&&(o.wrote||0)>=20&&rows.length<o.wrote/2)return {ok:false,why:'putin',sets:0,other:0,last:''};
  if(sets+other>(o.own?COPY_OWN_MISS:0))return {ok:false,why:'lipsa',sets:sets,other:other,last:lastRo};
  return {ok:true};
}
API.CARDIO_KINDS=CARDIO_KINDS;API.CARDIO_HOME=CARDIO_HOME;API.CARDIO_MAIN=CARDIO_MAIN;API.CARDIO_M=CARDIO_M;API.cardioDur=cardioDur;API.cardioAsk=cardioAsk;API.cardioSpec=cardioSpec;API.cardioAny=cardioAny;API.cardioClean=cardioClean;
API.cardioFields=cardioFields;API.cardioVals=cardioVals;API.cardioList=cardioList;API.cardioNext=cardioNext;API.cardioPace=cardioPace;
// v235: tot istoricul, pe exerciții, pentru textul dat unui AI. rows = rândurile din jurnal → [{name, days:[{date, txt, tag}]}],
// exercițiile în ordinea în care au apărut, zilele de la prima la ultima; seturile la rând cu aceeași greutate se strâng:
// „22 kg × 9, 9, 8; 20 kg × 10”. tag = 'dl' (săptămâna ușoară), 'lt' (zi ușoară), 'rv' (după pauză), 'in' (cu instructorul) sau ''.
function exportHistory(rows){
  var by={},names=[];
  (rows||[]).forEach(function(r){
    if(r.type!=='antrenament'||!r.exercise)return;
    var d=parseRo(r.date);if(!d)return;
    var x=by[r.exercise];if(!x){x=by[r.exercise]={name:r.exercise,first:+d,map:{}};names.push(r.exercise);}
    x.first=Math.min(x.first,+d);
    (x.map[r.date]=x.map[r.date]||{date:r.date,n:+d,sets:[]}).sets.push(r);
  });
  return names.map(function(n){return by[n];}).sort(function(a,b){return a.first-b.first;}).map(function(x){
    return {name:x.name,days:Object.keys(x.map).map(function(k){return x.map[k];}).sort(function(a,b){return a.n-b.n;}).map(function(d){
      var g=[],tag='';
      d.sets.sort(function(a,b){return a.set-b.set;}).forEach(function(r){
        var kg=parseFloat(r.kg)||0,l=(r.b?'banda '+r.b:'')+(kg?(r.b?' + ':'')+String(kg).replace('.',',')+' kg':''),p=g[g.length-1];
        if(p&&p.l===l)p.r.push(r.reps);else g.push({l:l,r:[r.reps]});
        if(!tag)tag=r.dl?'dl':(r.lt?'lt':(r.rv?'rv':(r.in===1?'in':'')));
      });
      return {date:d.date,txt:g.map(function(q){return (q.l?q.l+' × ':'')+q.r.join(', ');}).join('; '),tag:tag};
    })};
  });
}
API.exportHistory=exportHistory;
API.textSig=textSig;API.copyRead=copyRead;API.copyCheck=copyCheck;API.COPY_OWN_MISS=COPY_OWN_MISS;
if(typeof module!=='undefined'&&module.exports){module.exports=API;}
else{root.Analytics=API;}
})(typeof window!=='undefined'?window:this);
