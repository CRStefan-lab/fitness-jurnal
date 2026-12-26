// ═══════════════════════════════════════════════════════════════
// ANTRENORUL — regulile care hotărăsc ținta de azi (kg × repetări × seturi)
// Funcții pure: primesc jurnalul (rânduri) și starea (săptămâna, ciclul, săptămâna ușoară, felul zilei) și
// întorc recomandarea. Nu citesc localStorage, DOM sau ceasul. index.html adună starea și le cheamă prin
// getRecommendation / getAccessoryRec / getLastPerformance & co., care și-au păstrat numele și forma.
// UMD: browser → window.Coach; Node → module.exports (test-coach.js).
// ═══════════════════════════════════════════════════════════════
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.Coach=factory();
})(this,function(){

// dd.mm.yyyy sau yyyy-mm-dd → Date (local, la miezul nopții), ca parseRoDate din index.html
function parseRo(s){
  if(!s)return null;
  var mIso=/^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if(mIso){var d=new Date(+mIso[1],+mIso[2]-1,+mIso[3]);return isNaN(d.getTime())?null:d;}
  var parts=String(s).split('.');
  if(parts.length!==3)return null;
  var d2=new Date(parseInt(parts[2]),parseInt(parts[1])-1,parseInt(parts[0]));
  return isNaN(d2.getTime())?null:d2;
}

// v139/v140: seturile din săptămâna ușoară (dl) și din ziua ușoară (lt) nu intră la ținte, stagnare și „cât de greu"
// dl = săptămâna ușoară, lt = zi ușoară (v140), rv = revenirea după o pauză lungă (v170): nu intră în calcule
function isDlRow(r){return r.dl===1||r.dl===true||r.lt===1||r.lt===true||r.rv===1||r.rv===true;}
function normalRows(rows){var n=rows.filter(function(r){return !isDlRow(r);});return n.length?n:rows;}

// Ultima ședință a exercițiului (fără ziua excludeDate și fără zilele de după ea): greutatea maximă și
// media repetărilor la greutatea aceea. Exclude AZI, ca ținta să nu se miște în timpul antrenamentului.
function lastPerformance(rows,exerciseName,excludeDate){
  var exRef=excludeDate?parseRo(excludeDate):null;
  var rs=(rows||[]).filter(function(r){
    if(r.type!=='antrenament'||r.exercise!==exerciseName)return false;
    if(excludeDate&&r.date===excludeDate)return false;
    if(exRef){var rd0=parseRo(r.date);if(rd0&&rd0>exRef)return false;}
    return true;
  });
  if(!rs.length)return null;
  rs=normalRows(rs);
  var byDate={};
  rs.forEach(function(r){(byDate[r.date]=byDate[r.date]||[]).push(r);});
  var datesSorted=Object.keys(byDate).sort(function(a,b){return parseRo(b)-parseRo(a);});
  var sets=byDate[datesSorted[0]];
  var maxKg=Math.max.apply(null,sets.map(function(s){return parseFloat(s.kg)||0;}));
  var atMaxKg=sets.filter(function(s){return parseFloat(s.kg)===maxKg;});
  var avgReps=atMaxKg.reduce(function(a,s){return a+(parseFloat(s.reps)||0);},0)/atMaxKg.length;
  var rs2=atMaxKg.map(function(s){return parseFloat(s.reps)||0;});
  // repsMin / repsMax: repetările seturilor la greutatea de sus (reps = media lor); dacă diferă, ecranul spune „în medie”
  return {kg:maxKg,reps:Math.round(avgReps),date:datesSorted[0],setsCount:sets.length,sessions:datesSorted.length,
    repsMin:Math.min.apply(null,rs2),repsMax:Math.max.apply(null,rs2)};
}

// „Cât de greu a fost" data trecută: 'easy' | 'ok' | 'hard' | null (fără azi și fără zilele ușoare)
function lastRIR(rows,exerciseName,todayRo){
  var all=rows||[],dlDates={};
  all.forEach(function(r){if(r.type==='antrenament'&&r.exercise===exerciseName&&isDlRow(r))dlDates[r.date]=1;});
  var ref1=parseRo(todayRo);
  var rirRows=all.filter(function(r){
    if(r.type!=='rir'||r.exercise!==exerciseName||r.date===todayRo||dlDates[r.date])return false;
    var rd1=parseRo(r.date);return !(rd1&&ref1&&rd1>ref1);
  }).sort(function(a,b){return (parseRo(b.date)||0)-(parseRo(a.date)||0);});
  return rirRows.length?rirRows[0].note:null;
}

// v168: „Câte mai puteai?" cu cifre. Rândul `rir` păstrează note = 'easy' | 'ok' | 'hard' (versiunile vechi îl citesc așa)
// și, de acum, reps = 0..4 (repetări în rezervă la ultimul set; 4 = „4 sau mai multe"). Răspunsurile vechi au doar note.
var RIR_OF_NOTE={easy:4,ok:2,hard:0};
function rirNote(v){v=parseInt(v,10);return v>=4?'easy':v<=0?'hard':'ok';}
function rirValue(r){
  if(!r)return null;
  var v=parseInt(r.reps,10);
  if(isFinite(v)&&String(r.reps).trim()!==''&&v>=0)return Math.min(4,v);
  return RIR_OF_NOTE.hasOwnProperty(r.note)?RIR_OF_NOTE[r.note]:null;
}
// Ultimul răspuns ca număr 0–4 (null dacă nu e niciunul), după aceleași reguli ca lastRIR
function lastRIRNum(rows,exerciseName,todayRo){
  var all=rows||[],dlDates={};
  all.forEach(function(r){if(r.type==='antrenament'&&r.exercise===exerciseName&&isDlRow(r))dlDates[r.date]=1;});
  var ref1=parseRo(todayRo),best=null,bestD=null;
  all.forEach(function(r){
    if(r.type!=='rir'||r.exercise!==exerciseName||r.date===todayRo||dlDates[r.date])return;
    var rd=parseRo(r.date);if(rd&&ref1&&rd>ref1)return;
    if(best===null||(rd||0)>(bestD||0)){best=r;bestD=rd;}
  });
  return best?rirValue(best):null;
}

// v168: SALTUL DE GREUTATE. Câte repetări ies cu greutatea următoare la același efort (Epley: 1RM ≈ kg × (1 + rep/30)).
// Dacă ar ieși sub minimul intervalului (salt mare: gantere fixe 6 → 8 kg = +33%), rămâi la greutatea de acum și
// urci repetările peste interval, cel mult OVER_TOP în plus; apoi urci oricum. Când urci, ținta pornește de la
// repetările care ies, nu automat de la capătul de jos. nearOf(kg) → {down, up} = greutățile care se pot pune (sau null).
var OVER_TOP=5;
function e1rm(kg,reps){return kg*(1+reps/30);}
function repsAt(oneRm,kg){return kg>0?30*(oneRm/kg-1):0;}
// v222: la picioare ridici și corpul, nu doar ganterele: de la 8 la 10 kg la goblet squat nu e un salt de 25 %, ci de 3–4 %.
// `body` = kilogramele din corp care se mișcă odată cu greutatea (bodyLoad); fără el rămâne socoteala simplă.
// Partea de corp e luată puțin sub ce se măsoară (la genuflexiune se ridică tot corpul fără gambe, ~88 %), ca saltul să fie prudent.
var BODY_SHARE={squat:0.75,lunge:0.75,gambe:0.9,hinge:0.45,glute:0.4},BODY_KG=60;
function bodyLoad(ex,bodyKg){
  if(!ex||!BODY_SHARE[ex.pattern]||ex.sub==='iso'||ex.sub==='knee')return 0;
  var eq=ex.equipment||[];
  if(!eq.length||eq.indexOf('aparate')>=0||eq.indexOf('cablu')>=0)return 0; // la aparat împingi plăcile, nu corpul
  return Math.round(BODY_SHARE[ex.pattern]*(parseFloat(bodyKg)>0?parseFloat(bodyKg):BODY_KG));
}
function jumpPlan(lastKg,lastReps,inc,minRep,maxRep,nearOf,body){
  var raw=Math.round((lastKg+inc)*100)/100,kg=raw;
  if(nearOf){var nr=nearOf(raw);if(nr){var k2=roundToLoad(raw,nr,'add_kg');if(k2>lastKg)kg=k2;else if(nr.up==null&&!(nr.down>lastKg))return {jump:false,top:true,slow:lastReps>=maxRep+OVER_TOP,reps:lastReps>=maxRep+OVER_TOP?lastReps:lastReps+1,kg:lastKg};}}
  kg=Math.round(kg*100)/100;
  body=parseFloat(body)>0?parseFloat(body):0;
  var pred=Math.round(repsAt(e1rm(lastKg+body,lastReps),kg+body));
  if(pred>=minRep)return {jump:true,kg:kg,raw:raw,reps:Math.max(1,Math.min(pred,maxRep)),pct:Math.round((kg/lastKg-1)*100)};
  if(lastReps>=maxRep+OVER_TOP)return {jump:true,forced:true,kg:kg,raw:raw,reps:Math.max(1,pred),pct:Math.round((kg/lastKg-1)*100)};
  return {jump:false,kg:kg,raw:raw,reps:lastReps+1,pred:Math.max(0,pred),pct:Math.round((kg/lastKg-1)*100)};
}
// v199 (ownerul, 8 dec 2026: o utilizatoare făcea 7 kg × 20 la ridicări pe vârfuri, iar antrenorul îi cerea 6 kg × 17):
// ținta pornea DOAR de la ultima ședință, deci o ședință mult sub ce făcuse omul (o greutate scăzută din greșeală, ca după
// săptămâna ușoară luată drept ședință obișnuită de o versiune veche, sau o zi proastă) trăgea totul în jos, iar antrenorul
// urca de acolo câte o repetare. Acum ține minte cea mai bună ședință obișnuită din ultimele RECENT_DAYS zile; dacă la
// greutatea de data trecută ea arată cel puțin RECENT_GAP repetări în plus (Epley), ținta revine direct la ce ai făcut atunci.
var RECENT_DAYS=56,RECENT_GAP=3;
function sessionsOf(rows,exerciseName,todayRo){
  var ref=todayRo?parseRo(todayRo):null,byDate={};
  normalRows((rows||[]).filter(function(r){
    if(r.type!=='antrenament'||r.exercise!==exerciseName||r.date===todayRo)return false;
    var d=parseRo(r.date);return !(ref&&d&&d>ref);
  })).forEach(function(r){if(!isDlRow(r))(byDate[r.date]=byDate[r.date]||[]).push(r);});
  return Object.keys(byDate).map(function(d){
    var sets=byDate[d],kg=Math.max.apply(null,sets.map(function(s){return parseFloat(s.kg)||0;}));
    var at=sets.filter(function(s){return (parseFloat(s.kg)||0)===kg;});
    var reps=Math.round(at.reduce(function(a,s){return a+(parseFloat(s.reps)||0);},0)/at.length);
    return {date:d,kg:kg,reps:reps,t:parseRo(d)};
  });
}
// Cea mai bună ședință obișnuită (după 1RM estimat) din ultimele RECENT_DAYS zile, fără azi; null dacă nu e niciuna cu greutate
function recentBest(rows,exerciseName,todayRo,days){
  var ref=todayRo?parseRo(todayRo):new Date(),lim=(days||RECENT_DAYS)*864e5,best=null;
  sessionsOf(rows,exerciseName,todayRo).forEach(function(s){
    if(!(s.kg>0)||!s.reps||!s.t||ref-s.t>lim)return;
    if(!best||e1rm(s.kg,s.reps)>e1rm(best.kg,best.reps)+1e-9||(Math.abs(e1rm(s.kg,s.reps)-e1rm(best.kg,best.reps))<1e-9&&s.t>best.t))best=s;
  });
  return best;
}
// Revii la nivelul recent? last = ultima ședință obișnuită; skipDate = ședința la care omul a spus „pornesc de la data trecută”.
// Întoarce {kg, reps, date, lastKg, lastReps} sau null. Nu coboară niciodată greutatea și nu sare peste ce ai făcut deja.
function catchUp(rows,exerciseName,todayRo,last,skipDate){
  if(!last||!(parseFloat(last.kg)>0))return null;
  var b=recentBest(rows,exerciseName,todayRo);
  if(!b||b.date===last.date||b.date===skipDate||b.kg<last.kg)return null;
  if(repsAt(e1rm(b.kg,b.reps),last.kg)<last.reps+RECENT_GAP-1e-9)return null;
  return {kg:b.kg,reps:b.reps,date:b.date,lastKg:last.kg,lastReps:last.reps};
}
function catchTxt(cu){return kgTxt(cu.kg)+' kg × '+cu.reps;}

// Câte repetări în plus la aceeași greutate, după „câte mai puteai" (null = nu s-a răspuns)
function repStep(rv,def){if(rv==null)return def;if(rv<=1)return 1;if(rv>=4)return def+1;return def;}

// v187: câte repetări, în cuvinte („o repetare”, „două repetări”…)
var REP_WORDS=['','o repetare','două repetări','trei repetări','patru repetări','cinci repetări'];
function repWords(n){n=Math.round(n);return REP_WORDS[n]||(n+' repetări');}

// v187: CE SE SCHIMBĂ AZI față de data trecută, socotit din cifre (nu din eticheta regulii), ca textul să spună exact ținta.
// act = acțiunea antrenorului după toate straturile; last = {kg, reps}; kg, reps = ținta de azi.
// Întoarce {kind, n}: reps (n repetări în plus), kg (n kg mai greu), set, deload, light, return, same, fewer, lighter; sau null.
function targetChange(act,last,kg,reps){
  if(act==='deload'||act==='light'||act==='return'||act==='add_set')return {kind:act==='add_set'?'set':act};
  if(!last)return null;
  var lk=parseFloat(last.kg)||0,lr=parseFloat(last.reps)||0;kg=parseFloat(kg)||0;reps=parseFloat(reps)||0;
  if(!(reps>0)&&!(kg>0))return null;
  if(kg>lk+1e-9)return {kind:'kg',n:Math.round((kg-lk)*100)/100};
  if(kg<lk-1e-9)return {kind:'lighter',n:Math.round((lk-kg)*100)/100};
  if(reps>lr)return {kind:'reps',n:reps-lr};
  if(reps<lr)return {kind:'fewer',n:lr-reps};
  return {kind:'same'};
}
function kgTxt(v){return String(Math.round(v*100)/100).replace('.',',');}
// Textul scurt al schimbării: „două repetări în plus”, „cu 2,5 kg mai greu”…
function changeText(ch,act){
  if(!ch)return '';
  switch(ch.kind){
    case 'reps':return repWords(ch.n)+' în plus'+(act==='below_min'?', spre minimul de repetări':'');
    case 'kg':return 'cu '+kgTxt(ch.n)+' kg mai greu';
    case 'set':return 'un set în plus';
    case 'deload':return 'săptămâna ușoară';
    case 'light':return 'zi ușoară';
    case 'return':return 'mai ușor, după pauză';
    case 'same':return 'la fel ca data trecută';
    case 'fewer':return repWords(ch.n)+' mai puțin';
    case 'lighter':return 'cu '+kgTxt(ch.n)+' kg mai ușor';
  }
  return '';
}
// Eticheta din lista exercițiilor: „+2 repetări”, „+2,5 kg”…
function changeNote(ch){
  if(!ch)return '';
  if(ch.kind==='reps')return '+'+ch.n+' '+(ch.n===1?'repetare':'repetări');
  if(ch.kind==='kg')return '+'+kgTxt(ch.n)+' kg';
  if(ch.kind==='set')return '+1 set';
  if(ch.kind==='deload')return 'săptămâna ușoară';
  if(ch.kind==='light')return '90%';
  if(ch.kind==='return')return 'după pauză';
  if(ch.kind==='lighter'||ch.kind==='fewer')return 'mai ușor';
  return 'la fel';
}

// v168: SĂPTĂMÂNA UȘOARĂ = jumătate din seturi, 90% din greutate (Bell 2023: întâi scade volumul, greutatea doar puțin)
var DELOAD={kg:0.9,sets:0.5,bwReps:0.8};
function deloadSets(n){n=parseInt(n,10)||0;return n>1?Math.max(1,Math.round(n*DELOAD.sets)):n;}
function deloadKg(kg){return Math.round(kg*DELOAD.kg*2)/2;}

// „Cât de greu a fost" are sens doar la exerciții cu progresie (nu la pași, stretching, mobilitate, plank, dead bug)
function isRIRRelevant(name){
  var nm=(name||'').toLowerCase();
  return !(nm.indexOf('pași')>=0||nm.indexOf('stretch')>=0||nm.indexOf('mobilitate')>=0||nm.indexOf('plank')===0||nm.indexOf('dead bug')>=0);
}

// Aparat sau cablu? equip = echipamentul din EXERCISE_DB (generator.js); fără el (exerciții adăugate de om),
// după nume. Greutatea la aparate și cablu urcă în trepte de cel puțin 2,5 kg, nu se poate pune 1 kg.
var MACHINE_RE=/aparat|cablu|helcometru|pres[aă] (de |pentru )?picioare|leg press|pec deck|pulldown|crossover|smith/i;
function isMachine(name,equip){
  if(equip)return equip.indexOf('aparate')>=0||equip.indexOf('cablu')>=0;
  return MACHINE_RE.test(name||'');
}

// Kettlebellurile cresc din 4 în 4 kg (8, 12, 16…); cine și le-a bifat pe ale lui merge oricum doar pe ele (gear.kb)
var KB_STEP=4;
// Pasul de greutate la exercițiile de bază: bară, aparat și cablu 2,5 kg; gantere 1 kg (pe ganteră)
function kgIncrement(name,equip){
  var lower=name.toLowerCase();
  if(lower.indexOf('kettlebell')>=0)return KB_STEP;
  if(lower.indexOf('bara')>=0||lower.indexOf('hip thrust')>=0||isMachine(name,equip))return 2.5;
  return 1;
}

// Pasul de greutate la accesorii
function accessoryIncrement(name,maxRep,equip){
  if(isMachine(name,equip))return 2.5;
  var lower=name.toLowerCase();
  if(lower.indexOf('kettlebell')>=0)return KB_STEP;
  if(lower.indexOf('bara')>=0||lower.indexOf('deadlift')>=0)return 2.5;
  if(lower.indexOf('squat')>=0||lower.indexOf('hinge')>=0||lower.indexOf('thrust')>=0)return maxRep<12?2:1;
  if(lower.indexOf('lunges')>=0||lower.indexOf('ramat un')>=0)return 1;
  if(lower.indexOf('laterale')>=0||lower.indexOf('reverse')>=0||lower.indexOf('flutur')>=0)return 0.5;
  if(lower.indexOf('biceps')>=0||lower.indexOf('triceps')>=0||lower.indexOf('flexii')>=0||lower.indexOf('extens')>=0)return 1;
  if(lower.indexOf('pullover')>=0)return 1;
  if(lower.indexOf('vârfuri')>=0||lower.indexOf('varfuri')>=0)return 1;
  if(lower.indexOf('abdomene')>=0)return 2.5;
  return maxRep<12?1.5:1;
}

function repRange(target,defMin,defMax){
  var range=String(target||'').match(/(\d+)[-–](\d+)/);
  return {min:range?parseInt(range[1]):defMin,max:range?parseInt(range[2]):defMax};
}

// Exerciții fără greutate (ultima ședință la 0 kg): progresie pe repetări.
// o: {week, plannedSets, last, minRep, maxRep, later, manualDeload, rir}
function bwRec(o){
  var week=o.week,plannedSets=o.plannedSets,last=o.last,minRep=o.minRep,maxRep=o.maxRep,later=o.later;
  var reps=parseInt(last.reps)||0;
  if(o.manualDeload||week>=8){
    var dr=Math.max(1,Math.round(reps*DELOAD.bwReps)),ds=plannedSets?deloadSets(plannedSets):null;
    return {action:'deload',tag:'DELOAD',last:last,target:dr+' rep'+(ds?' · fă doar '+ds+' din '+plannedSets+' seturi':', jumătate din seturi'),tip:'Săptămâna ușoară: mișcări curate, departe de limită. După ea revii la '+reps+' repetări; antrenamentul de azi nu schimbă țintele.'};
  }
  if(week===1&&later)return {action:'stabilize',tag:'REVENIRE',last:last,target:reps+' rep (revenire)',tip:'Săpt. 1: revenire după săptămâna ușoară. Faci repetările de dinainte de ea. De săptămâna viitoare crești din nou.'};
  var rv=week<=6?o.rv:null;
  // v175: fără greutate, efortul vine doar din repetări. Cine trece clar de capătul de sus primește varianta mai grea din
  // prima săptămână, iar cine „mai putea 4 sau mai multe" nu mai stă pe loc în săptămânile de tehnică: atât de departe de
  // limită, setul contează puțin (Robinson 2024).
  // v184: varianta mai grea e numită aici (o.harder), nu „vezi ghidul”: în aplicație nu mai e niciun buton „ghid”
  var harder={action:'harder',tag:'VARIANTĂ ↑',last:last,target:reps+' rep — treci la varianta mai grea',tip:'Ai depășit clar intervalul ('+minRep+'–'+maxRep+'). '+(o.harder?'Varianta mai grea: '+o.harder+'.':'Varianta mai grea e scrisă la „Cum se face”, sub „Cum crește”.')};
  // v222: a coborât el de la varianta mai grea (Coach.steppedDown): reia de unde rămăsese aici, nu-l trimit imediat înapoi
  if(o.steppedDown&&reps>=maxRep+3&&week!==7)return {action:'stabilize',tag:'REVENIRE',last:last,target:reps+' rep',tip:'Te-ai întors la varianta asta. Reiei repetările pe care le făceai; dacă ies ușor, data viitoare îți propun din nou varianta mai grea.'};
  if(week<=2&&!later){
    if(reps>=maxRep+3)return harder;
    if(rv!=null&&rv>=4){var up=repStep(rv,2);return {action:'add_rep',tag:'+'+up+' REP',last:last,target:(reps+up)+' rep',tip:'Data trecută mai puteai cel puțin 4. Fără greutate, un set atât de departe de limită contează puțin: adaugi de pe acum '+up+' repetări.'};}
    return {action:'stabilize',tag:'BASELINE',last:last,target:reps+' rep (consolidează)',tip:'Săpt. '+week+': aceleași repetări, ca să înveți bine mișcarea. Cobori în 2 secunde, stai o clipă, urci în 2 secunde.'};
  }
  if(week===7){
    if(plannedSets)return {action:'add_set',tag:'+1 SET',last:last,target:'se adaugă 1 set → '+reps+' rep × '+(plannedSets+1)+' seturi',tip:'Săpt. 7: aceleași repetări, un set în plus.'};
    return {action:'hold',tag:'MENȚINE',last:last,target:reps+' rep (menține)',tip:'Săpt. 7: păstrezi repetările.'};
  }
  if(reps>=maxRep+3)return harder;
  var add=repStep(rv,2);
  return {action:'add_rep',tag:'+'+add+' REP',last:last,target:(reps+add)+' rep',
    tip:rv!=null&&rv<=1?'Data trecută ai fost aproape de limită: adaugi doar o repetare.':'Fără greutate crești numărul de repetări: +'+add+' față de ultima dată.'};
}

// Exercițiile de bază (⭐): programul de 8 săptămâni.
// v168: săpt. 1–2 tehnica (ciclul 1), 7 = +1 set, 8 = săptămâna ușoară, ca înainte. În 3–6 (din ciclul 2: 2–6) crești după
// cum îți merge, nu după calendar: repetări până la capătul de sus al intervalului, apoi greutate (jumpPlan). „Câte mai
// puteai" (0–4) mărește sau micșorează pasul; „la limită" (0) cu repetările făcute = o repetare în plus, nu pe loc.
// o: {rows, name, target, week, plannedSets, today (dd.mm.yyyy), later, manualDeload, equip, nearOf}
function starRec(o){
  var rows=o.rows||[],exerciseName=o.name,week=o.week,plannedSets=o.plannedSets,later=!!o.later;
  var rr=repRange(o.target,8,12),minRep=rr.min,maxRep=rr.max;
  var inc=kgIncrement(exerciseName,o.equip);
  var last=lastPerformance(rows,exerciseName,o.today);
  if(last&&!(parseFloat(last.kg)>0)){
    return bwRec({week:week,plannedSets:plannedSets,last:last,minRep:minRep,maxRep:maxRep,later:later,manualDeload:o.manualDeload,
      rv:week<=6?lastRIRNum(rows,exerciseName,o.today):null,harder:o.harder,steppedDown:o.steppedDown});
  }

  // Săptămâna ușoară acceptată din propunere: are prioritate peste tot
  if(o.manualDeload&&last){
    var dlS=plannedSets?deloadSets(plannedSets):null;
    return {action:'deload',tag:'DELOAD',last:last,
      target:deloadKg(last.kg)+' kg × '+last.reps+' rep'+(dlS?' · fă doar '+dlS+' din '+plannedSets+' seturi':', jumătate din seturi'),
      tip:'Săptămână ușoară: jumătate din seturi, greutatea puțin mai mică, departe de limită. După ea revii la '+last.kg+' kg × '+last.reps+'; ședințele ușoare nu se pun la socoteală.'};
  }

  if(!last){
    return {
      action:'start',tag:'START',
      target:'Începe cu o greutate ușoară',
      tip:'Set 1 cu cea mai mică opțiune (gantere mici / bara goală). Mai puteai face lejer 5+ repetări? Urcă puțin la setul următor. Te oprești unde rămân doar 2-3 „în rezervor" — aia e greutatea ta de start.'
    };
  }

  // v199: ultima ședință e mult sub ce ai făcut în ultimele 8 săptămâni → revii direct acolo (în săpt. 7, cu setul în plus)
  var cu=week<8?catchUp(rows,exerciseName,o.today,last,o.catchSkip):null;
  if(cu){
    var cuTip='În ultimele săptămâni ai făcut '+catchTxt(cu)+', iar data trecută '+catchTxt({kg:cu.lastKg,reps:cu.lastReps})+'. Forța de atunci nu se pierde în câteva săptămâni, așa că revii direct la ea, nu crești câte puțin. Dacă azi nu iese, notează cât ai făcut și pornesc de acolo.';
    if(week===7&&plannedSets)return {action:'add_set',tag:'+1 SET',last:last,catchUp:cu,
      target:'se adaugă 1 set → '+cu.reps+' rep × '+cu.kg+' kg × '+(plannedSets+1)+' seturi',tip:cuTip+' Săpt. 7: și un set în plus.'};
    return {action:'catch_up',tag:'REVII',last:last,catchUp:cu,target:cu.kg+' kg × '+cu.reps+' rep',tip:cuTip};
  }

  if(week===1&&later){
    return {
      action:'stabilize',tag:'REVENIRE',last:last,
      target:last.kg+' kg × '+last.reps+' rep (revenire)',
      tip:'Săpt. 1: revenire după săptămâna ușoară. Faci greutățile de dinainte de ea, nu pe cele mai mici din săptămâna ușoară. De săptămâna viitoare crești din nou.'
    };
  }
  if(week<=2&&!later){
    return {
      action:'stabilize',tag:'BASELINE',last:last,
      target:last.kg+' kg × '+last.reps+' rep (consolidează)',
      tip:'Săpt. '+week+': aceeași greutate, ca să înveți bine mișcarea. Cobori în 2 secunde, stai o clipă, urci în 2 secunde.'
    };
  }

  if(week<=6){
    var rv=lastRIRNum(rows,exerciseName,o.today);
    // Sub minimul intervalului: aceeași greutate, urci repetările până la minim
    if(last.reps<minRep){
      var up=Math.min(minRep,last.reps+(rv!=null&&rv<=1?1:2));
      return {
        action:'below_min',tag:'MINIM',last:last,
        target:last.kg+' kg × '+up+' rep',
        tip:'Data trecută ai făcut '+last.reps+' repetări, sub minimul de '+minRep+'. Rămâi la '+last.kg+' kg până ajungi la '+minRep+' repetări, apoi crești.'
      };
    }
    // La capătul de sus (sau peste el, după un salt amânat): greutatea următoare, dacă ies destule repetări cu ea
    if(last.reps>=maxRep){
      var jp=jumpPlan(last.kg,last.reps,inc,minRep,maxRep,o.nearOf,o.body);
      if(jp.jump){
        var rk={
          action:'add_kg',tag:'+'+(Math.round((jp.kg-last.kg)*100)/100)+' KG',last:last,
          target:jp.kg+' kg × '+jp.reps+' rep',
          tip:jp.forced?'Ai crescut repetările cât se poate la '+last.kg+' kg: treci la '+jp.kg+' kg, chiar dacă la început ies mai puține repetări.'
            :'Ai ajuns la '+maxRep+' repetări: treci la '+jp.kg+' kg. Cu ea îți ies cam '+jp.reps+'.'
        };
        if(jp.raw!==jp.kg)rk.loadFrom=jp.raw;
        return rk;
      }
      // v223: cea mai grea greutate a omului: întâi repetări în plus, apoi aceleași repetări, coborâte rar
      if(jp.top)return {action:'over_top',tag:jp.slow?'MAI ÎNCET':'+1 REP',last:last,slow:jp.slow,target:last.kg+' kg × '+jp.reps+' rep',tip:jp.slow?'E cea mai mare greutate pe care o ai și o faci ușor. Rămâi la '+jp.reps+' repetări, dar cobori greutatea în 3 secunde: devine din nou greu, fără să cumperi nimic.':'E cea mai mare greutate pe care o ai, așa că faci mai multe repetări.'};
      return {
        action:'over_top',tag:'+1 REP',last:last,jump:jp,
        target:last.kg+' kg × '+jp.reps+' rep',
        tip:'Următoarea greutate, '+jp.kg+' kg, e cu '+jp.pct+'% mai grea: cu ea ar ieși doar '+jp.pred+' repetări. Mai faci una în plus la '+last.kg+' kg, până îți ies cel puțin '+minRep+' cu ea.'
      };
    }
    // v187: pasul obișnuit la exercițiile de bază e de DOUĂ repetări (o dată pe săptămână); textul spune mereu câte și de ce
    var add=repStep(rv,2),newReps=Math.min(last.reps+add,maxRep),nAdd=newReps-last.reps;
    return {
      action:'add_rep',tag:'+'+nAdd+' REP',last:last,
      target:last.kg+' kg × '+newReps+' rep',
      tip:rv!=null&&rv<=0?'Data trecută ultima repetare abia a ieșit, dar le-ai făcut pe toate: adaugi doar o repetare.'
        :rv!=null&&rv<=1?'Data trecută ai fost aproape de limită: adaugi doar o repetare.'
        :nAdd<add?'Adaugi '+repWords(nAdd)+', până la '+maxRep+'. Data viitoare crești greutatea.'
        :(rv!=null&&rv>=4?'Data trecută mai puteai cel puțin 4: adaugi '+repWords(nAdd)+', nu două.'
          :rv!=null?'Data trecută mai puteai '+rv+': adaugi '+repWords(nAdd)+', ca de obicei.'
          :'Adaugi '+repWords(nAdd)+', ca de obicei la exercițiile de bază. Dacă după ultimul set îmi spui câte mai puteai, schimb numărul: adaugi una dacă ai fost aproape de limită, trei dacă ți-a fost ușor.')
          +' Când ajungi la '+maxRep+', crești greutatea.'
    };
  }

  if(week===7){
    // setul în plus se face la TOATE exercițiile de bază ale zilei
    if(plannedSets){
      return {
        action:'add_set',tag:'+1 SET',last:last,
        target:'se adaugă 1 set → '+last.reps+' rep × '+last.kg+' kg × '+(plannedSets+1)+' seturi',
        tip:'Săpt. 7: aceleași greutăți și repetări, dar '+(plannedSets+1)+' seturi în loc de '+plannedSets+'.'
      };
    }
    return {
      action:'hold',tag:'MENȚINE',last:last,
      target:last.reps+' rep × '+last.kg+' kg (menține)',
      tip:'Săpt. 7: păstrezi greutatea și repetările.'
    };
  }

  if(week>=8){
    var dl8S=plannedSets?deloadSets(plannedSets):null;
    return {
      action:'deload',tag:'DELOAD',last:last,
      target:deloadKg(last.kg)+' kg × '+last.reps+' rep'+(dl8S?' · fă doar '+dl8S+' din '+plannedSets+' seturi':', jumătate din seturi'),
      tip:'Săpt. 8: săptămâna ușoară. Jumătate din seturi, greutatea puțin mai mică, departe de limită. Luni revii la '+last.kg+' kg × '+last.reps+'; ședința de azi nu se pune la socoteală.'
    };
  }
  return null;
}

// Accesoriile (fără ⭐): progresie dublă — întâi repetări până la maximul intervalului, apoi greutate.
// o: {rows, name, target, sets, today, week, manualDeload, equip, nearOf}
function accessoryRec(o){
  var rows=o.rows||[],exerciseName=o.name;
  var nm=exerciseName.toLowerCase();
  if(nm.indexOf('pași')>=0||nm.indexOf('stretch')>=0||nm.indexOf('mobilitate')>=0||nm.indexOf('plank')===0)return null;
  var range=String(o.target||'').match(/(\d+)[-–](\d+)/);
  if(!range){
    var single=String(o.target||'').match(/(\d+)/); // „8/picior" etc.: un singur număr = repetări fixe
    if(!single)return null;
    range=[null,single[1],single[1]];
  }
  var minRep=parseInt(range[1]),maxRep=parseInt(range[2]);
  var last=lastPerformance(rows,exerciseName,o.today);
  if(!last)return null;
  if(!last.kg||last.kg<=0)return o.bw?bwAccRec(o,last,minRep,maxRep):null;

  if(o.week>=8||o.manualDeload){
    var dlSetsA=o.sets?deloadSets(o.sets):null;
    return {
      type:'deload',
      lastStr:last.reps+'×'+last.kg+'kg',
      targetStr:last.reps+' rep × '+deloadKg(last.kg)+' kg'+(dlSetsA?' · '+dlSetsA+' din '+o.sets+' seturi':''),
      why:'săptămâna ușoară: te refaci, nu schimbă țintele',
      color:'var(--purple)'
    };
  }

  // v199: ultima ședință e mult sub ce ai făcut în ultimele 8 săptămâni → revii direct acolo, nu câte o repetare
  var cuA=catchUp(rows,exerciseName,o.today,last,o.catchSkip);
  if(cuA)return {
    type:'catch_up',catchUp:cuA,
    lastStr:last.reps+'×'+last.kg+'kg',
    targetStr:cuA.reps+' rep × '+cuA.kg+' kg',
    why:'în ultimele săptămâni ai făcut '+catchTxt(cuA)+', așa că revii direct acolo, nu adaugi câte o repetare',
    color:'var(--green)'
  };

  var inc=accessoryIncrement(exerciseName,maxRep,o.equip);
  // v168: „la limită" nu mai ține pe loc; contează repetările. „Câte mai puteai" doar mărește sau micșorează pasul.
  var rv=lastRIRNum(rows,exerciseName,o.today);
  if(last.reps>=maxRep){
    var jp=jumpPlan(last.kg,last.reps,inc,minRep,maxRep,o.nearOf,o.body);
    if(jp.jump){
      var ra={
        type:'at_max',
        lastStr:last.reps+'×'+last.kg+'kg ✓ max',
        targetStr:jp.reps+' rep × '+jp.kg+' kg',
        why:jp.forced?'ai crescut repetările cât se poate, așa că treci la '+jp.kg+' kg':'ai ajuns la numărul maxim de repetări, așa că treci la '+jp.kg+' kg',
        color:'var(--green)'
      };
      if(jp.raw!==jp.kg)ra.loadFrom=jp.raw;
      return ra;
    }
    return {
      type:'over_top',
      lastStr:last.reps+'×'+last.kg+'kg',
      targetStr:jp.reps+' rep × '+last.kg+' kg',
      slow:!!jp.slow,
      why:jp.slow?'e cea mai mare greutate pe care o ai și o faci ușor, așa că rămâi la aceleași repetări, dar cobori greutatea în 3 secunde':jp.top?'e cea mai mare greutate pe care o ai, așa că faci mai multe repetări':'următoarea greutate, '+jp.kg+' kg, e cu '+jp.pct+'% mai grea, așa că mai faci o repetare la '+last.kg+' kg',
      jump:jp,
      color:'var(--acc2)'
    };
  }
  if(last.reps>=minRep){
    var addRep=repStep(rv,1);
    var newReps=Math.min(last.reps+addRep,maxRep);
    return {
      type:'in_range',
      lastStr:last.reps+'×'+last.kg+'kg',
      targetStr:newReps+' rep × '+last.kg+' kg',
      why:(newReps-last.reps===1?'o repetare':(newReps-last.reps)+' repetări')+' în plus'+(rv!=null&&rv>=4?', fiindcă data trecută a fost ușor':' față de data trecută'),
      color:'var(--acc2)'
    };
  }
  var upA=Math.min(minRep,last.reps+(rv!=null&&rv<=1?1:2));
  return {
    type:'below_min',
    lastStr:last.reps+'×'+last.kg+'kg',
    targetStr:upA+' rep × '+last.kg+' kg',
    why:upA<minRep?'crești câte puțin până la '+minRep+' repetări':'întâi ajungi la '+minRep+' repetări',
    color:'var(--muted)'
  };
}

// v175: ACCESORIILE FĂRĂ GREUTATE cresc și ele, pe repetări, după „câte mai puteai" (înainte rămâneau fără țintă: omul
// repeta la nesfârșit aceleași repetări). o.bw = exercițiul e fără greutate în bibliotecă (îl spune index.html).
// Rezultatul poartă bw:true și lastReps, ca straturile de după (durere, felul zilei, revenire) să știe că nu au kilograme.
function bwAccRec(o,last,minRep,maxRep){
  var reps=parseInt(last.reps)||0;if(!reps)return null;
  function R(x){x.bw=true;x.lastReps=reps;x.lastStr=reps+' rep';return x;}
  if(o.week>=8||o.manualDeload){
    var ds=o.sets?deloadSets(o.sets):null;
    return R({type:'deload',targetStr:Math.max(1,Math.round(reps*DELOAD.bwReps))+' rep'+(ds?' · '+ds+' din '+o.sets+' seturi':''),why:'săptămâna ușoară: te refaci, nu schimbă țintele',color:'var(--purple)'});
  }
  if(o.steppedDown&&reps>=maxRep+3)return R({type:'in_range',targetStr:reps+' rep',why:'te-ai întors la varianta asta, așa că reiei repetările pe care le făceai',color:'var(--acc2)'});
  if(reps>=maxRep+3)return R({type:'harder',targetStr:reps+' rep',why:'faci ușor mai mult decât cere ținta, așa că treci la varianta mai grea',color:'var(--green)'});
  var rv=lastRIRNum(o.rows||[],o.name,o.today),add=repStep(rv,1);
  return R({type:'in_range',targetStr:(reps+add)+' rep',
    why:rv!=null&&rv>=4?add+' repetări în plus, fiindcă data trecută mai puteai cel puțin 4':(rv!=null&&rv<=1?'o singură repetare în plus, fiindcă data trecută ai fost aproape de limită':(add===1?'o repetare':add+' repetări')+' în plus față de data trecută'),color:'var(--acc2)'});
}

// v222: EXERCIȚIUL PE MĂSURA TA. Fără greutăți nu poți lua mai puțin: dacă ies prea puține repetări, soluția e varianta mai
// ușoară a aceleiași mișcări, nu încă o săptămână de trei flotări. Varianta mai grea o spune deja ținta (`harder`).
// steppedDown: varianta mai grea a fost făcută mai de curând decât asta, deci omul a coborât de la ea.
function lastDone(rows,name,today){
  var t=0;if(name)sessionsOf(rows,name,today).forEach(function(s){if(+s.t>t)t=+s.t;});return t;
}
function steppedDown(rows,name,harderName,today){
  var h=lastDone(rows,harderName,today);return h>0&&h>lastDone(rows,name,today);
}
// Când se propune varianta mai ușoară: mult sub minim (sub EASIER_FRAC din el), azi sau data trecută, ori sub minim de două
// ori la rând. o: {rows, name, target, today, todayReps (cel mai bun set de azi) | null, easier: [numele variantelor mai ușoare]}
// → {why:'azi'|'putin'|'doua', reps, min} | null
var EASIER_FRAC=0.6;
function easierDue(o){
  var rr=repRange(o.target,0,0),min=rr.min;if(!min)return null;
  var few=min*EASIER_FRAC;
  if(o.todayReps!=null){var tr=parseFloat(o.todayReps)||0;return tr>0&&tr<few?{why:'azi',reps:tr,min:min}:null;}
  var s=sessionsOf(o.rows||[],o.name,o.today).sort(function(a,b){return b.t-a.t;});
  if(!s.length||s[0].kg>0||!(s[0].reps>0))return null;
  // a venit înapoi de la varianta ușoară: îi dau întâi o zi la cea grea, nu judec o ședință mai veche
  if((o.easier||[]).some(function(n){return lastDone(o.rows||[],n,o.today)>+s[0].t;}))return null;
  if(s[0].reps<few)return {why:'putin',reps:s[0].reps,min:min};
  if(s[0].reps<min&&s[1]&&!(s[1].kg>0)&&s[1].reps<min)return {why:'doua',reps:s[0].reps,min:min};
  return null;
}

// v208: „RĂMÂN AICI” (ownerul, 14 dec 2026: la un platou adevărat să nu forțăm, dar „numai după o anumită perioadă, să nu
// încurajăm lumea să cedeze prea repede”; pragul e în Analytics.holdOffer). Cât ține alegerea, ținta nu mai crește: aceeași
// greutate și aceleași repetări ca data trecută. Se schimbă doar țintele care ar crește; săptămâna ușoară, setul în plus din
// săpt. 7, revenirea la nivelul recent, ziua ușoară și durerea rămân ale lor. hold = {until} sau null.
var HOLD_UP=['add_rep','add_kg','over_top','harder'];
// v225: perioada aglomerată = la fel, pentru toate exercițiile (și fără setul în plus din săptămâna 7)
var BUSY_TIP='Două antrenamente scurte pe săptămână: aceleași greutăți și aceleași repetări ca data trecută. Așa îți păstrezi forța cu puține antrenamente.';
function busyAdjustRec(r){
  if(!r||!r.last||(HOLD_UP.indexOf(r.action)<0&&r.action!=='add_set'))return r;
  return Object.assign(holdAdjustRec(Object.assign({},r,{action:'add_rep'}),{}),{tip:BUSY_TIP});
}
function busyAdjustAcc(a){
  var b=energyAdjustAcc(a,'mentii',true);
  return b===a?a:Object.assign(b,{why:'antrenament scurt, rămâi la fel'});
}
function holdAdjustRec(r,hold){
  if(!r||!hold||!r.last||HOLD_UP.indexOf(r.action)<0)return r;
  var kg=parseFloat(r.last.kg)>0?r.last.kg+' kg × ':'';
  return {action:'hold',kept:true,tag:'MENȚII',last:r.last,target:kg+r.last.reps+' rep',
    tip:'Ai ales să rămâi aici: aceeași greutate și aceleași repetări ca data trecută. Să-ți păstrezi forța e un rezultat bun.'};
}

// Durerea peste recomandare: 4–6/10 (hold) sau 7–10/10 (swap) → aceeași greutate, fără progresie.
// p = durerea care atinge exercițiul (sau null); tip = textul pentru om (îl face index.html)
function painAdjustRec(r,p,tip){
  if(!r||!p)return r;
  r.pain=p;
  if(!r.last||r.action==='deload'||r.action==='start'||p.level==='ok'||p.level==='watch')return r;
  var kg=parseFloat(r.last.kg)>0?r.last.kg+' kg × ':'';
  return {action:'pain_hold',tag:'MENȚINE',last:r.last,pain:p,target:kg+r.last.reps+' rep (ca data trecută)',tip:tip};
}
function painAdjustAcc(a,p,zoneArt){
  if(!a||!p)return a;
  a.pain=p;
  if(p.level!=='hold'&&p.level!=='swap'||a.type==='deload')return a;
  if(a.bw)return {type:'hold',bw:true,lastReps:a.lastReps,lastStr:a.lastStr,targetStr:a.lastReps+' rep',why:'durere la '+zoneArt+', rămâi la fel',pain:p};
  var lm=String(a.lastStr||'').match(/(\d+)×([\d.]+)/);
  if(!lm)return a;
  return {type:'hold',lastStr:a.lastStr,targetStr:lm[1]+' rep × '+lm[2]+' kg',why:'durere la '+zoneArt+', rămâi la fel',pain:p};
}

// Felul zilei peste recomandare. mode: 'normal' | 'mentii' | 'usor' | 'pauza'; picked = ales de om (nu propus)
function energyAdjustRec(r,plannedSets,mode,picked){
  if(!r||!r.last)return r;
  var m=mode;
  if(m==='normal'||m==='pauza'||r.action==='deload'||r.action==='start')return r;
  var hasKg=parseFloat(r.last.kg)>0;
  if(m==='usor'){
    var lk=hasKg?Math.round(r.last.kg*0.9*2)/2:0,lr=hasKg?r.last.reps:Math.max(1,Math.round((parseInt(r.last.reps)||0)*0.9));
    var ls=plannedSets>1?' · fă doar '+(plannedSets-1)+' din '+plannedSets+' seturi':'';
    return {action:'light',tag:'UȘOR',last:r.last,pain:r.pain,target:(hasKg?lk+' kg × ':'')+lr+' rep'+ls,
      tip:'Zi ușoară: 90% din greutate, un set mai puțin, departe de limită. Nu se pune la socoteală: data viitoare ținta pornește tot de la '+(hasKg?r.last.kg+' kg × ':'')+r.last.reps+'.'};
  }
  if(['stabilize','hold','pain_hold'].indexOf(r.action)>=0)return r;
  return {action:'energy_hold',tag:'MENȚINE',last:r.last,pain:r.pain,target:(hasKg?r.last.kg+' kg × ':'')+r.last.reps+' rep (la fel: '+(picked?'ales de tine':'energie mică azi')+')',tip:picked?'Ai ales să rămâi la fel azi: aceleași greutăți ca data trecută, mișcări curate. Data viitoare crești.':'Azi ai dormit puțin sau ai energie puțină: aceleași greutăți ca data trecută, mișcări curate. Data viitoare crești.'};
}
function energyAdjustAcc(a,mode,picked){
  if(!a||a.type==='deload')return a;
  var m=mode;
  if(m!=='usor'&&m!=='mentii')return a;
  if(a.bw){
    if(m==='usor')return {type:'light',bw:true,lastReps:a.lastReps,lastStr:a.lastStr,targetStr:Math.max(1,Math.round(a.lastReps*0.9))+' rep',why:'zi ușoară: mai puține repetări',pain:a.pain};
    if(a.type!=='in_range'&&a.type!=='harder')return a;
    return {type:'hold',bw:true,lastReps:a.lastReps,lastStr:a.lastStr,targetStr:a.lastReps+' rep',why:picked?'ai ales să rămâi la fel azi':'energie puțină azi, rămâi la fel',pain:a.pain};
  }
  var lm=String(a.lastStr||'').match(/(\d+)×([\d.]+)/);if(!lm)return a;
  if(m==='usor')return {type:'light',lastStr:a.lastStr,targetStr:lm[1]+' rep × '+(Math.round(parseFloat(lm[2])*0.9*2)/2)+' kg',why:'zi ușoară: 90% din greutate',pain:a.pain};
  if(a.type!=='in_range'&&a.type!=='at_max'&&a.type!=='over_top'&&a.type!=='catch_up')return a;
  return {type:'hold',lastStr:a.lastStr,targetStr:lm[1]+' rep × '+lm[2]+' kg',why:picked?'ai ales să rămâi la fel azi':'energie puțină azi, rămâi la fel',pain:a.pain};
}

// v170: revenirea după o pauză lungă (Analytics.returnInfo → ret = {factor, week, gap}). Pornește de la ultimul antrenament
// de dinainte de pauză (seturile din revenire poartă rv:1 și nu intră în calcule), cu factor din greutate; fără greutate,
// din repetări. Săptămâna ușoară, prima dată și ziua ușoară rămân cum sunt (sunt deja mai ușoare).
// ret.prev = ultima ședință de dinainte de pauză, dată când seturile revenirii intră în calcule (pauză de peste 3 luni):
// atunci r.last poate fi deja o ședință din revenire, iar procentul se ia tot din greutățile de dinainte
function returnAdjustRec(r,ret){
  var last=ret&&ret.prev||r&&r.last;
  if(!r||!last||!ret||!(ret.factor>0&&ret.factor<1))return r;
  if(['deload','start','light'].indexOf(r.action)>=0)return r;
  var hasKg=parseFloat(last.kg)>0,f=ret.factor;
  var lk=hasKg?Math.round(last.kg*f*2)/2:0,lr=hasKg?last.reps:Math.max(1,Math.round((parseInt(last.reps)||0)*f));
  return {action:'return',tag:'REVENIRE',last:r.last,pain:r.pain,target:(hasKg?lk+' kg × ':'')+lr+' rep',
    tip:'După pauză: '+Math.round(f*100)+'% din '+(hasKg?'greutatea':'repetările')+' de dinainte, ca să nu te doară zile întregi. Nu se pune la socoteală.'};
}
function returnAdjustAcc(a,ret){
  if(!a||!ret||!(ret.factor>0&&ret.factor<1)||a.type==='deload'||a.type==='light')return a;
  var lm=ret.prev?[0,String(ret.prev.reps),String(ret.prev.kg)]:(a.bw?[0,String(a.lastReps),'0']:String(a.lastStr||'').match(/(\d+)×([\d.]+)/));if(!lm)return a;
  var kg=parseFloat(lm[2]),f=ret.factor;
  if(kg>0)return {type:'return',lastStr:a.lastStr,targetStr:lm[1]+' rep × '+(Math.round(kg*f*2)/2)+' kg',why:'după pauză: '+Math.round(f*100)+'% din greutate',pain:a.pain};
  return {type:'return',bw:!!a.bw,lastReps:a.lastReps,lastStr:a.lastStr,targetStr:Math.max(1,Math.round(+lm[1]*f))+' rep',why:'după pauză: mai puține repetări',pain:a.pain};
}

// „E PREA GREU” (v241), spus de om în Plan: o singură dată, cam 85% din greutatea de data trecută, la aceleași repetări; dacă n-are o
// greutate mai mică (sau exercițiul e fără greutate), cam 70% din repetări. Ședința INTRĂ în calcule: de la ea se crește mai departe.
var EASE={kg:0.85,reps:0.7};
function easeOf(kg,reps,nearOf){
  kg=parseFloat(kg)||0;reps=parseInt(reps,10)||0;
  if(kg>0){var w=Math.round(kg*EASE.kg*2)/2,n=nearOf?nearOf(w):null;if(n)w=n.down<kg-1e-9&&n.down>0?n.down:kg;if(w<kg-1e-9)return {kg:Math.round(w*100)/100,reps:reps};}
  return {kg:kg,reps:Math.max(1,Math.min(reps-1,Math.round(reps*EASE.reps)))};
}
function easeAdjustRec(r,nearOf){
  if(!r||!r.last||['deload','start','light'].indexOf(r.action)>=0)return r;
  var t=easeOf(r.last.kg,r.last.reps,nearOf);if(!(t.reps>0))return r;
  return {action:'ease',tag:'MAI UȘOR',last:r.last,pain:r.pain,target:(t.kg>0?t.kg+' kg × ':'')+t.reps+' rep',tip:'Mai puțin decât data trecută, fiindcă ți-a fost prea greu.'};
}
function easeAdjustAcc(a,nearOf){
  if(!a||a.type==='deload'||a.type==='light')return a;
  var m=a.bw?[0,String(a.lastReps),'0']:String(a.lastStr||'').match(/(\d+)×([\d.]+)/);if(!m)return a;
  var t=easeOf(m[2],m[1],nearOf);if(!(t.reps>0))return a;
  return {type:'ease',bw:!!a.bw,lastReps:a.lastReps,lastStr:a.lastStr,targetStr:t.reps+' rep'+(t.kg>0?' × '+t.kg+' kg':''),why:'ți-a fost prea greu',pain:a.pain};
}

// Stagnare pe termen scurt: ultimele două ședințe normale, kg ≤ și repetări ≤, într-o săptămână care cerea progres.
// weekOf(date) → săptămâna programului la data aceea; laterOf(date) → true din ciclul 2
function stagnation(rows,exerciseName,todayRo,weekOf,laterOf){
  var ref2=parseRo(todayRo);
  var rs=(rows||[]).filter(function(r){
    if(r.type!=='antrenament'||r.exercise!==exerciseName||r.date===todayRo||isDlRow(r))return false;
    var rd2=parseRo(r.date);return !(rd2&&ref2&&rd2>ref2);
  });
  if(rs.length<3)return null;
  var byDate={};
  rs.forEach(function(r){(byDate[r.date]=byDate[r.date]||[]).push(r);});
  var dates=Object.keys(byDate).sort(function(a,b){return parseRo(b)-parseRo(a);});
  if(dates.length<2)return null;
  // în săptămânile în care programul cere să repeți (1–2, 1 după săptămâna ușoară, 7) două ședințe egale sunt planul
  var lref=parseRo(dates[0]),lwk=weekOf(lref);
  if(lwk>=7||lwk<(laterOf(lref)?2:3))return null;
  var lastSets=byDate[dates[0]],prevSets=byDate[dates[1]];
  var lastMaxKg=Math.max.apply(null,lastSets.map(function(s){return parseFloat(s.kg)||0;}));
  var prevMaxKg=Math.max.apply(null,prevSets.map(function(s){return parseFloat(s.kg)||0;}));
  var lastMaxReps=Math.max.apply(null,lastSets.filter(function(s){return parseFloat(s.kg)===lastMaxKg;}).map(function(s){return parseFloat(s.reps)||0;}));
  var prevMaxReps=Math.max.apply(null,prevSets.filter(function(s){return parseFloat(s.kg)===prevMaxKg;}).map(function(s){return parseFloat(s.reps)||0;}));
  if(lastMaxKg<=prevMaxKg&&lastMaxReps<=prevMaxReps){
    return {weeks:2,lastKg:lastMaxKg,lastReps:lastMaxReps,prevKg:prevMaxKg,prevReps:prevMaxReps};
  }
  return null;
}

// v162: ținta se pune doar în greutăți care se pot încărca (bara sau mânerul + discurile omului).
// near = {down, up}: cele mai apropiate greutăți care se pot pune. Săptămâna și ziua ușoară → în jos (nu mai greu decât
// s-a cerut), creșterea de greutate → în sus (să fie o creștere adevărată), altfel cea mai apropiată (la egalitate, în jos).
var LOAD_DOWN=['deload','light','return','ease'],LOAD_UP=['add_kg','harder','at_max'];
function roundToLoad(kg,near,action){
  kg=parseFloat(kg);if(!(kg>0)||!near)return kg;
  var d=near.down,u=near.up;
  if(u==null||Math.abs(d-kg)<1e-9)return d;
  if(Math.abs(u-kg)<1e-9)return u;
  if(LOAD_DOWN.indexOf(action)>=0)return d;
  if(LOAD_UP.indexOf(action)>=0)return u;
  return (u-kg)<(kg-d)-1e-9?u:d;
}
// Ținta scrisă („34 kg × 8 rep…” sau „8 rep × 34 kg”) cu greutatea pusă pe ce se poate încărca.
// nearOf(kg) → {down, up}. Întoarce {target, from, to} sau null dacă nu e nimic de schimbat.
function loadAdjustTarget(target,nearOf,action){
  var m=String(target||'').match(/([\d.]+)\s*kg/);if(!m)return null;
  var kg=parseFloat(m[1]);if(!(kg>0))return null;
  var to=roundToLoad(kg,nearOf(kg),action);
  if(Math.abs(to-kg)<1e-9)return null;
  return {target:String(target).replace(m[0],(Math.round(to*100)/100)+' kg'),from:kg,to:Math.round(to*100)/100};
}

return {
  roundToLoad:roundToLoad,loadAdjustTarget:loadAdjustTarget,
  parseRo:parseRo,isDlRow:isDlRow,normalRows:normalRows,lastPerformance:lastPerformance,lastRIR:lastRIR,
  isRIRRelevant:isRIRRelevant,isMachine:isMachine,kgIncrement:kgIncrement,accessoryIncrement:accessoryIncrement,repRange:repRange,
  bwRec:bwRec,bwAccRec:bwAccRec,starRec:starRec,holdAdjustRec:holdAdjustRec,busyAdjustRec:busyAdjustRec,busyAdjustAcc:busyAdjustAcc,HOLD_UP:HOLD_UP,accessoryRec:accessoryRec,
  rirValue:rirValue,rirNote:rirNote,lastRIRNum:lastRIRNum,e1rm:e1rm,repsAt:repsAt,jumpPlan:jumpPlan,bodyLoad:bodyLoad,steppedDown:steppedDown,easierDue:easierDue,repStep:repStep,OVER_TOP:OVER_TOP,
  DELOAD:DELOAD,deloadSets:deloadSets,deloadKg:deloadKg,
  painAdjustRec:painAdjustRec,painAdjustAcc:painAdjustAcc,energyAdjustRec:energyAdjustRec,energyAdjustAcc:energyAdjustAcc,returnAdjustRec:returnAdjustRec,returnAdjustAcc:returnAdjustAcc,easeOf:easeOf,easeAdjustRec:easeAdjustRec,easeAdjustAcc:easeAdjustAcc,EASE:EASE,
  recentBest:recentBest,catchUp:catchUp,RECENT_DAYS:RECENT_DAYS,RECENT_GAP:RECENT_GAP,
  stagnation:stagnation,repWords:repWords,targetChange:targetChange,changeText:changeText,changeNote:changeNote
};
});
