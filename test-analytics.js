/* Teste pentru analytics.js — rulează cu: node test-analytics.js
   Datele de test reproduc exportul din 04.11.2026; data de referință e fixă (joi, 5.11.2026). */
var A=require('./analytics.js');
var pass=0,fail=0;
function assert(cond,msg){if(cond){pass++;}else{fail++;console.error('  ❌ FAIL: '+msg);}}
function eq(a,b,msg){assert(a===b,msg+' (așteptat '+JSON.stringify(b)+', primit '+JSON.stringify(a)+')');}
function near(a,b,tol,msg){assert(a!=null&&Math.abs(a-b)<=tol,msg+' (așteptat ~'+b+', primit '+a+')');}
function set(date,ex,kg,reps,n){return {date:date,day:'',type:'antrenament',exercise:ex,set:n||1,reps:reps,kg:kg,note:''};}
var REF=A.parseRo('05.11.2026');
var LMJV=[true,true,false,true,true,false,false]; // L/Ma/J/V

console.log('══════ TESTE ANALIZE ══════\n');

// ── 0. Datele calendaristice
console.log('▸ Date');
eq(A.weekdayOf(A.dayNum('02.11.2026')),0,'2.11.2026 e luni');
eq(A.weekdayOf(A.dayNum('05.11.2026')),3,'5.11.2026 e joi');
eq(A.roDate(A.mondayOf(A.dayNum('05.11.2026'))),'02.11.2026','lunea săptămânii lui 5.11');
eq(A.dayNum('29.03.2026')-A.dayNum('28.03.2026'),1,'trecerea la ora de vară nu strică numărul zilelor');

// ── BUG 1. Aderența
console.log('▸ Bug 1 — aderența');
var adhRows=[];
// istoric mai vechi, de la start (23.04.2026), ca totalul să aibă multe sesiuni
['23.04.2026','24.04.2026','27.04.2026','28.04.2026','30.04.2026','01.05.2026'].forEach(function(d){adhRows.push(set(d,'X',10,10));});
// ultimele 8 săptămâni: 0, 2, 1, 1, 4, 4, 1, 2 sesiuni (ultima în curs)
['21.09.2026','22.09.2026',                       // săpt. 21.09: 2
 '28.09.2026',                                     // săpt. 28.09: 1
 '05.10.2026',                                     // săpt. 05.10: 1
 '12.10.2026','13.10.2026','15.10.2026','16.10.2026', // 4
 '19.10.2026','20.10.2026','22.10.2026','23.10.2026', // 4
 '01.11.2026',                                     // săpt. 26.10: 1 (duminică — antrenamentul de vineri făcut în weekend)
 '02.11.2026','03.11.2026'                         // săpt. curentă: 2
].forEach(function(d){adhRows.push(set(d,'X',10,10,1));adhRows.push(set(d,'X',10,10,2));});
var adh=A.adherence(adhRows,{active:LMJV,ref:REF,programStart:A.parseRo('23.04.2026')});
eq(adh.last8Complete.done,13,'7 săptămâni încheiate: 13 sesiuni efectuate');
eq(adh.last8Complete.planned,28,'7 săptămâni încheiate: 28 planificate');
eq(adh.last8Complete.pct,46,'7 săptămâni încheiate: 46%');
eq(adh.currentWeek.done,2,'săptămâna în curs: 2 efectuate');
eq(adh.currentWeek.planned,2,'săptămâna în curs: 2 planificate (joi azi, încă neantrenat, nu intră)');
eq(adh.last8.done,15,'ultimele 8 săptămâni: 15 efectuate');
eq(adh.last8.planned,30,'ultimele 8 săptămâni: 30 planificate');
eq(adh.weeks.map(function(w){return w.done;}).join(','),'0,2,1,1,4,4,1,2','sesiunile pe cele 8 săptămâni');
assert(adh.total.done<=adh.total.planned,'totalul: efectuate ≤ planificate în datele de test');
assert(adh.total.planned>=100,'totalul se calculează de la 23.04, nu din săptămâna ciclului ('+adh.total.planned+')');
eq(adh.startDate,'23.04.2026','data de start');
// azi antrenat → ziua de azi intră și la planificate
var adh2=A.adherence(adhRows.concat([set('05.11.2026','X',10,10)]),{active:LMJV,ref:REF,programStart:A.parseRo('23.04.2026')});
eq(adh2.currentWeek.done+'/'+adh2.currentWeek.planned,'3/3','după antrenamentul de azi: 3/3');
// fără plafonare: mai multe sesiuni decât planificate
var adh3=A.adherence([set('02.11.2026','X',1,1),set('03.11.2026','X',1,1),set('04.11.2026','X',1,1)],{active:[true,false,false,false,false,false,false],ref:REF});
eq(adh3.total.pct,300,'efectuate > planificate → procentul real (300%), fără plafon');
// ciclul curent
var adh4=A.adherence(adhRows,{active:LMJV,ref:REF,programStart:A.parseRo('23.04.2026'),cycleStart:A.parseRo('12.10.2026')});
eq(adh4.cycle.done+'/'+adh4.cycle.planned,'11/14','ciclul început pe 12.10: 11/14');

// ── BUG 2. Volumul în săptămâna în curs
console.log('▸ Bug 2 — volumul pe o săptămână neterminată');
var INFO={
  'Împins înclinat':{group:'piept',pattern:'push_h'},'Împins deasupra capului':{group:'umeri',pattern:'push_v'},
  'Extensii triceps':{group:'triceps',pattern:'triceps'},'Ridicări laterale':{group:'umeri',pattern:'izo_umeri'},
  'Goblet squat':{group:'cvadriceps',pattern:'squat'},'RDL':{group:'fesieri',pattern:'hinge'},'Gambe':{group:'gambe',pattern:'gambe'},
  'Bent-over row':{group:'spate',pattern:'pull'},'Lat pulldown':{group:'spate',pattern:'pull'},'Ramat un braț':{group:'spate',pattern:'pull'},
  'Reverse fly':{group:'spate',pattern:'spate_post'},'Hammer curl':{group:'biceps',pattern:'biceps'}
};
var SEC={push_h:{triceps:.5,umeri:.5},push_v:{triceps:.5},squat:{fesieri:.5},lunge:{fesieri:.5},hinge:{spate:.5},pull:{biceps:.5}};
function infoFor(n){return INFO[n]||{};}
var done=[{name:'Împins înclinat',sets:4},{name:'Împins deasupra capului',sets:3},{name:'Extensii triceps',sets:3},{name:'Ridicări laterale',sets:3},
          {name:'Goblet squat',sets:4},{name:'RDL',sets:3},{name:'Gambe',sets:3}];
var plannedThu=[{name:'Bent-over row',sets:4},{name:'Lat pulldown',sets:4},{name:'Ramat un braț',sets:3},{name:'Reverse fly',sets:3},{name:'Hammer curl',sets:3}];
var pv=A.projectVolume(done,plannedThu,infoFor,SEC);
near(pv.done.spate,1.5,0.001,'spatele făcut luni+marți (doar ½ din RDL)');
eq(A.volVerdict(pv.done.spate,10,20),'sub','pe seturile făcute, spatele ar ieși SUB');
near(pv.projected.spate,15.5,0.001,'proiecția spatelui cu joia de Pull');
eq(A.volVerdict(pv.projected.spate,10,20),'in','spatele NU e SUB pe proiecție');
near(pv.projected.biceps,8.5,0.001,'biceps: 3 direct + ½ din 11 seturi de tras');
eq(A.volVerdict(pv.projected.piept,10,20),'sub','pieptul rămâne SUB pe proiecție dacă nu mai e programat');

// ── BUG 3. Stagnarea pe termen lung
console.log('▸ Bug 3 — stagnarea pe 1RM estimat');
near(A.e1rm(40.5,10),54.0,0.001,'Epley 40,5 × 10');
near(A.e1rm(39.5,11),53.983,0.001,'Epley 39,5 × 11');
var row=[set('09.07.2026','Bent-over row cu bara',38,10),set('23.07.2026','Bent-over row cu bara',40.5,10),set('23.07.2026','Bent-over row cu bara',40.5,9,2),
         set('06.08.2026','Bent-over row cu bara',39,10),set('20.08.2026','Bent-over row cu bara',40,9),set('17.09.2026','Bent-over row cu bara',40,10),
         set('08.10.2026','Bent-over row cu bara',39.5,10),set('22.10.2026','Bent-over row cu bara',39.5,11),set('22.10.2026','Bent-over row cu bara',39.5,10,2)];
var st=A.longStagnation(row,'Bent-over row cu bara',REF);
eq(st.stagnant,true,'Bent-over row: stagnare (1RM ~54 kg de 3 luni)');
eq(st.prior.date,'23.07.2026','cel mai bun 1RM anterior e din 23.07');
eq(st.recent.date,'22.10.2026','cel mai bun 1RM din ultimele 6 săptămâni e din 22.10');
eq(st.idle,true,'Bent-over row: neexecutat de ≥ 2 săptămâni');
eq(st.daysSince,14,'14 zile de la ultima ședință');
var ht=[set('01.08.2026','Hip thrust',60,10),set('20.10.2026','Hip thrust',70,10),set('03.11.2026','Hip thrust',72.5,10)];
var st2=A.longStagnation(ht,'Hip thrust',REF);
eq(st2.stagnant,false,'Hip thrust în creștere: fără stagnare');
eq(st2.idle,false,'Hip thrust executat acum 2 zile');
var fl=[set('01.08.2026','Flotări',0,15),set('25.10.2026','Flotări',0,15)];
eq(A.longStagnation(fl,'Flotări',REF).stagnant,true,'fără greutate: aceleași repetări = stagnare');
var fl2=[set('01.08.2026','Flotări',0,15),set('25.10.2026','Flotări',0,17)];
eq(A.longStagnation(fl2,'Flotări',REF).stagnant,false,'fără greutate: +2 repetări = progres');
var nu=[set('20.10.2026','Nou',20,10),set('03.11.2026','Nou',20,10)];
eq(A.longStagnation(nu,'Nou',REF).stagnant,null,'exercițiu început recent: fără verdict (nu are istoric anterior)');
eq(A.longStagnation([],'Nimic',REF),null,'fără ședințe: null');

// ── BUG 4. Durerea, separat de energie
console.log('▸ Bug 4 — nota de durere');
eq(A.validRating('7'),7,'rating 7 valid');eq(A.validRating('10'),10,'rating 10 valid');eq(A.validRating(' 5 '),5,'rating cu spații');
eq(A.validRating('0'),null,'rating 0 invalid');eq(A.validRating('11'),null,'rating 11 invalid');eq(A.validRating('Durere umăr drept'),null,'text în rating = invalid');
var p1=A.painFromText('Durere umăr drept');eq(p1.isPain,true,'„Durere umăr drept" e durere');eq(p1.zone,'umar_dr','zona: umăr drept');
eq(A.painFromText('umăr stâng').zone,'umar_st','zona: umăr stâng');
eq(A.painFromText('mă doare lombar').zone,'lombar','zona: lombar');
eq(A.painFromText('somn prost, cafea târziu').isPain,false,'„somn prost" nu e durere');
eq(A.painFromText('zi de spate grea').isPain,false,'„zi de spate" nu e durere');
var nr=[
  {date:'28.10.2026',day:'MIERCURI',type:'ratenote',exercise:'energy',note:'Durere umăr drept',ts:1},
  {date:'28.10.2026',day:'MIERCURI',type:'rating',exercise:'energy',note:'7',ts:1},
  {date:'29.10.2026',day:'JOI',type:'ratenote',exercise:'energy',note:'somn prost',ts:1},
  {date:'30.10.2026',day:'VINERI',type:'rating',exercise:'energy',note:'doare genunchiul stâng',ts:1},
  {date:'31.10.2026',day:'SÂMBĂTĂ',type:'rating',exercise:'energy',note:'obosit',ts:1}
];
var mg=A.migrateDayNotes(nr,1000);
eq(mg.changed,3,'trei valori mutate');
var pain28=nr.filter(function(r){return r.type==='durere'&&r.date==='28.10.2026';})[0];
assert(!!pain28,'28.10: rând de durere creat');
eq(pain28&&pain28.note,'Durere umăr drept','28.10: textul durerii');eq(pain28&&pain28.exercise,'umar_dr','28.10: zona');
eq(nr[0].note,'','28.10: nota de energie golită');eq(nr[0].ts,1000,'28.10: nota golită are ts nou (sincronizarea nu o readuce)');
eq(nr[1].note,'7','28.10: ratingul numeric rămâne');
eq(nr[2].note,'somn prost','29.10: nota obișnuită de energie rămâne');
var pain30=nr.filter(function(r){return r.type==='durere'&&r.date==='30.10.2026';})[0];
eq(pain30&&pain30.exercise,'genunchi_st','30.10: textul din rating mutat la durere, genunchi stâng');
eq(nr[3].note,'','30.10: ratingul cu text golit');
var en31=nr.filter(function(r){return r.type==='ratenote'&&r.date==='31.10.2026';})[0];
eq(en31&&en31.note,'obosit','31.10: textul din rating (nu durere) mutat în nota de energie');
var len=nr.length,mg2=A.migrateDayNotes(nr,2000);
eq(mg2.changed,0,'a doua rulare nu mai mută nimic (idempotentă)');eq(nr.length,len,'a doua rulare nu adaugă rânduri');

// ── BUG 5. Procentul de grăsime și masa slabă
console.log('▸ Bug 5 — compoziția corporală');
near(A.navyBF(112,42,178,'M'),31.4,0.05,'US Navy: talie 112, gât 42, înălțime 178');
var bc=A.bodyCompTable([
  {date:'15.10.2026',type:'masuratoare',weight:91,waist:111},
  {date:'01.10.2026',type:'masuratoare',weight:92,waist:112,neck:42}
],178,'M');
eq(bc[0].date,'01.10.2026','tabelul e vechi → nou');
near(bc[0].bf,31.4,0.05,'01.10: procent de grăsime');near(bc[0].lean,63.1,0.05,'01.10: masa slabă = 92 × (1 − 0,314)');
near(bc[0].whtr,0.629,0.001,'01.10: talie/înălțime');
eq(bc[1].bf,null,'15.10: fără gât → fără procent');eq(bc[1].need.join(','),'gât','15.10: NECESAR gâtul');
near(bc[1].whtr,0.624,0.001,'15.10: raportul talie/înălțime se calculează și fără gât');

// ── Reproducerea bug-urilor: logica veche din index.html (până la v129), pe aceleași date
console.log('▸ Reproducere — logica veche dă rezultatul greșit');
(function(){
  // buildAdherenceStats vechi: toate zilele din istoric / (săptămâna din ciclu × 4), plafonat la 100
  var days={};adhRows.forEach(function(r){days[r.date]=1;});
  var actual=Object.keys(days).length,expected=4*4; // ciclul resetat: săptămâna 4
  eq(actual+'/'+expected+' ('+Math.min(100,Math.round(actual/expected*100))+'%)','21/16 (100%)','vechi: numărătorul > numitorul, plafonat la 100%');
  // detectStagnation vechi: doar ultimele 2 ședințe, kg apoi repetări
  var by={};row.forEach(function(r){(by[r.date]=by[r.date]||[]).push(r);});
  var ds=Object.keys(by).sort(function(a,b){return A.dayNum(b)-A.dayNum(a);});
  function top(ss){var k=Math.max.apply(null,ss.map(function(s){return s.kg;}));return {kg:k,reps:Math.max.apply(null,ss.filter(function(s){return s.kg===k;}).map(function(s){return s.reps;}))};}
  var l=top(by[ds[0]]),p=top(by[ds[1]]);
  eq(l.kg<=p.kg&&l.reps<=p.reps,false,'vechi: 39,5×10 → 39,5×11 nu e „stagnare", deși 1RM e plat de 3 luni');
  // buildVolumePerGroup vechi: verdict pe seturile făcute până azi
  eq(A.volVerdict(pv.done.spate,10,20),'sub','vechi: spatele marcat SUB marți seara');
})();

// ── v131.1 Antrenorul ține cont de durere
console.log('▸ v131 — durerea și exercițiile afectate');
eq(A.painAffects('umar_dr',{pattern:'push_v'},'Împins gantere deasupra capului'),true,'umăr → împins deasupra capului');
eq(A.painAffects('umar_dr',{pattern:'pull'},'Bent-over row cu bara'),false,'umăr ↛ ramat aplecat');
eq(A.painAffects('lombar',{pattern:'pull'},'Bent-over row cu bara'),true,'lombar → ramat aplecat cu bara (după nume)');
eq(A.painAffects('lombar',{pattern:'hinge'},'Îndreptări românești cu gantere'),true,'lombar → îndreptări');
eq(A.painAffects('genunchi_st',{pattern:'squat'},'Goblet squat'),true,'genunchi → squat');
eq(A.painAffects('genunchi_st',{pattern:'pull'},'Lat pulldown'),false,'genunchi ↛ tracțiuni');
eq(A.painAffects('cot',{pattern:'biceps'},'Hammer curl'),true,'cot → flexii');
eq(A.painAffects('umar_st',{group:'piept'},'Exercițiu vechi de piept'),true,'fără pattern: după grupă');
eq(A.painAffects('altul',{pattern:'push_h'},'Împins'),false,'„altă zonă" nu blochează nimic');
eq(A.zonesFor({pattern:'push_h'},'Împins înclinat')[0],'umar_dr','zona propusă la împins: umăr drept');
// v205: abdomenul, pieptul, coapsa (față / spate), gamba
['abdomen','piept','coapsa_fata','coapsa_spate','gamba'].forEach(function(z){eq(!!A.painZoneLabel(z),true,'zona nouă are nume: '+z);});
eq(A.painAffects('abdomen',{pattern:'core'},'Plank'),true,'abdomen → plank');
eq(A.painAffects('abdomen',{pattern:'core'},'Crunch la cablu (în genunchi)'),true,'abdomen → crunch');
eq(A.painAffects('abdomen',{group:'core'},'Plank + Ridicări picioare'),true,'abdomen → exercițiul vechi de abdomen, fără pattern');
eq(A.painAffects('abdomen',{pattern:'hinge'},'Deadlift cu bara (când ești pregătit)'),true,'abdomen → îndreptări cu bara (îl strângi)');
eq(A.painAffects('abdomen',{pattern:'squat'},'Squat cu bara (back squat)'),true,'abdomen → genuflexiuni cu bara');
eq(A.painAffects('abdomen',{pattern:'squat'},'Goblet squat'),false,'abdomen ↛ goblet squat');
eq(A.painAffects('abdomen',{pattern:'biceps'},'Flexii biceps alternante'),false,'abdomen ↛ flexii');
eq(A.painAffects('piept',{pattern:'push_h'},'Împins gantere bancă înclinată'),true,'piept → împins');
eq(A.painAffects('piept',{pattern:'izo_piept'},'Fluturări gantere bancă înclinată'),true,'piept → fluturări');
eq(A.painAffects('piept',{pattern:'squat'},'Goblet squat'),false,'piept ↛ genuflexiuni');
eq(A.painAffects('coapsa_spate',{pattern:'hinge'},'Leg curl ȘEZÂND la aparat'),true,'spatele coapsei → leg curl');
eq(A.painAffects('coapsa_spate',{pattern:'squat'},'Goblet squat'),false,'spatele coapsei ↛ genuflexiuni');
eq(A.painAffects('coapsa_fata',{pattern:'squat'},'Extensii cvadriceps la aparat'),true,'coapsa în față → extensii');
eq(A.painAffects('coapsa_fata',{pattern:'hinge'},'Leg curl ȘEZÂND la aparat'),false,'coapsa în față ↛ leg curl');
eq(A.painAffects('gamba',{pattern:'gambe'},'Ridicări pe vârfuri'),true,'gamba → ridicări pe vârfuri');
eq(A.painAffects('gamba',{pattern:'push_h'},'Împins'),false,'gamba ↛ împins');
eq(A.zonesFor({pattern:'core'},'Plank').join(),'abdomen','la plank singura zonă propusă e abdomenul');
eq(A.zonesFor({pattern:'push_h'},'Împins înclinat')[0],'umar_dr','la împins rămâne umărul primul, și cu pieptul în listă');
eq(A.painZoneDoctorFirst('abdomen'),true,'la abdomen foaia trimite întâi la medic dacă nu e de la mușchi');
eq(A.painZoneDoctorFirst('umar_dr'),false,'la umăr nu');
eq(A.careClean([A.careNew({kind:'pain',zone:'abdomen',lvl:3,dur:'zile'},new Date(2026,11,13),1)]).length,1,'grija pentru abdomen se păstrează (careClean)');
eq(A.painLevel(2),'ok','2/10 → continui');eq(A.painLevel(4),'hold','4/10 → fără progresie');eq(A.painLevel(6),'hold','6/10 → fără progresie');
eq(A.painLevel(7),'swap','7/10 → înlocuiește');eq(A.painLevel(null),'watch','nenotată → atenție');
var pr=[
  {date:'20.10.2026',type:'durere',exercise:'umar_dr',reps:'4',note:'la împins'},
  {date:'27.10.2026',type:'durere',exercise:'umar_dr',reps:'5',note:'la fel'},
  {date:'03.11.2026',type:'durere',exercise:'umar_dr',reps:'5',note:'la fel',ex:'Împins înclinat'},
  {date:'25.10.2026',type:'durere',exercise:'lombar',reps:'6',note:''},
  {date:'01.11.2026',type:'durere',exercise:'genunchi_st',reps:'5',note:''},
  {date:'04.11.2026',type:'durere',exercise:'genunchi_st',reps:'0',note:'nu mai doare'},
  {date:'05.11.2026',type:'durere',exercise:'cot',reps:'',note:'ușor'}
];
var ap=A.activePains(pr,REF);
eq(ap.map(function(p){return p.zone;}).join(','),'umar_dr,cot','active: umărul și cotul (lombarul a expirat, genunchiul s-a rezolvat)');
eq(ap[0].level,'hold','umăr 5/10 → fără progresie');eq(ap[0].daysSince,2,'umăr: ultima notă acum 2 zile');eq(ap[0].askedToday,false,'umăr: neîntrebat azi');
eq(ap[0].since,'20.10.2026','umăr: ține din 20.10 (lanț fără pauze > 7 zile)');eq(ap[0].sinceDays,16,'umăr: 16 zile → se recomandă medicul');
eq(ap[1].level,'watch','cot nenotat → atenție');eq(ap[1].askedToday,true,'cot: notat azi');
eq(A.painFor(ap,{pattern:'push_v'},'Împins deasupra').zone,'umar_dr','împinsul deasupra capului e afectat de umăr');
eq(A.painFor(ap,{pattern:'squat'},'Goblet squat'),null,'squatul nu e afectat (genunchiul s-a rezolvat)');
eq(A.painFor(ap,{pattern:'biceps'},'Hammer curl').zone,'cot','flexiile sunt afectate de cot');

// ── v131.2 Stagnarea vine cu o soluție
console.log('▸ v131 — soluția la stagnare');
var sa=A.stagnationAdvice(1,'8–12');eq(sa.primary,'range','un singur ⭐ plat → interval nou');eq(sa.newRange,'6–8','8–12 → 6–8');eq(sa.weeks,3,'pentru 3 săptămâni');
eq(A.stagnationAdvice(2,'8–12').primary,'deload','două ⭐ plate deodată → săptămână ușoară');
eq(A.stagnationAdvice(1,'6–8').newRange,'10–12','6–8 → 10–12');

// ── v131.3 Ziua ratată
console.log('▸ v131 — ziua ratată');
var MOPT={active:LMJV,exDayOf:['luni','marti','miercuri','joi','vineri','sambata','sambata'],lists:{luni:['A1','A2'],marti:['B1'],joi:['C1','C2'],vineri:['D1','D2']}};
function wk(list){return list.map(function(x){return set(x[0],x[1],10,10);});}
var base=wk([['02.11.2026','A1'],['02.11.2026','A2'],['03.11.2026','B1'],['06.11.2026','D1'],['06.11.2026','D2']]);
var md=A.missedDays(base,Object.assign({ref:A.parseRo('07.11.2026')},MOPT));
eq(md.missed.map(function(m){return m.date+' '+m.exDay;}).join(','),'05.11.2026 joi','sâmbătă: joia (Spate) e ratată');
eq(md.todayActive,false,'sâmbăta e zi liberă');eq(md.todayTrained,false,'sâmbătă: încă neantrenat');
eq(md.nextFree&&md.nextFree.date,'08.11.2026','următoarea zi liberă: duminică');
var rec=wk([['02.11.2026','A1'],['03.11.2026','B1'],['06.11.2026','C1'],['06.11.2026','C2']]);
eq(A.missedDays(rec,Object.assign({ref:A.parseRo('07.11.2026')},MOPT)).missed.length,0,'joia făcută vineri: joia e recuperată (vinerea are seturi, deci nu e ratată)');
var gap=[{date:'20.10.2026',type:'durere',exercise:'lombar',reps:'4'},{date:'28.10.2026',type:'durere',exercise:'lombar',reps:'4'}];
eq(A.activePains(gap,A.parseRo('30.10.2026'))[0].since,'28.10.2026','o pauză de 8 zile între note începe un lanț nou');
var sk=base.filter(function(r){return r.date!=='06.11.2026';}).concat([{date:'05.11.2026',type:'skip',exercise:'C1',note:'Fără timp'}]);
var md2=A.missedDays(sk,Object.assign({ref:A.parseRo('06.11.2026')},MOPT));
eq(md2.missed.length,0,'joia cu „sar azi" nu e ratată');eq(md2.todayActive,true,'vineri e zi de antrenament');
eq(md2.nextFree&&md2.nextFree.date,'07.11.2026','vineri: următoarea zi liberă e sâmbătă');
eq(A.missedDays(base.concat(wk([['07.11.2026','C1']])),Object.assign({ref:A.parseRo('07.11.2026')},MOPT)).todayTrained,true,'sâmbătă după antrenament: azi antrenat');
eq(A.missedDays(base,Object.assign({ref:A.parseRo('09.11.2026')},MOPT)).missed.length,0,'luni: săptămâna trecută nu se mai propune');

// ── v135 — reparațiile din audit
console.log('▸ v135 — reparații');
['Gata devreme','Am gătit seara','Somnul durează puțin','cotidian obosit','notele sale','zi de spate grea'].forEach(function(t){
  eq(A.painFromText(t).isPain,false,'„'+t+'" nu e durere');
});
eq(A.painFromText('mă dor umerii').zone,'umar_dr','„mă dor umerii" → umăr (fără parte → dreapta)');
eq(A.painFromText('durere de gât').zone,'gat','„durere de gât" → gât');
eq(A.painFromText('mă doare cotul stâng').zone,'cot','„mă doare cotul" → cot');
var cut=[{date:'06.11.2026',type:'ratenote',exercise:'energy',note:'Durere umăr drept',ts:1},
         {date:'01.11.2026',type:'rating',exercise:'energy',note:'7 – umăr drept',ts:1}];
var mc=A.migrateDayNotes(cut,5,'05.11.2026');
eq(mc.changed,1,'migrarea atinge doar notele dinainte de 05.11.2026');
eq(cut[0].note,'Durere umăr drept','nota din 06.11 rămâne la energie');
eq(cut[1].note,'7','„7 – umăr drept": cifra rămâne rating');
eq(cut.filter(function(r){return r.type==='durere';})[0].note,'umăr drept','… iar textul se mută la durere');
var wg=A.weightTrend([{date:'24.10.2026',weight:90},{date:'25.10.2026',weight:90},{date:'27.10.2026',weight:90},{date:'28.10.2026',weight:90}],REF);
eq(wg.enough,false,'4 cântăriri, dar niciuna în ultimele 7 zile: fără medie');

// ── v135 — planul
console.log('▸ v135 — săptămâna ușoară, pauza intervalului, energia, caloriile');
eq(A.roDate(A.dayNum(A.deloadEnd(A.parseRo('03.11.2026')))),'08.11.2026','acceptată marți → până duminică');
eq(A.roDate(A.dayNum(A.deloadEnd(A.parseRo('05.11.2026')))),'15.11.2026','acceptată joi → până duminica următoare');
eq(A.roDate(A.dayNum(A.deloadEnd(A.parseRo('08.11.2026')))),'15.11.2026','acceptată duminică → până duminica următoare');
var ov={target:'6–8',until:'2026-11-26'};
eq(A.extendOverride(ov,'2026-11-10',true),true,'în deload intervalul se prelungește');eq(ov.until,'2026-11-27','… cu o zi');
eq(A.extendOverride(ov,'2026-11-10',true),false,'… o singură dată pe zi');
eq(A.extendOverride(ov,'2026-11-11',false),false,'în afara deload-ului nu se prelungește');
eq(A.lowEnergy(4,8),true,'energie 4 → nu forța');eq(A.lowEnergy(7,4),true,'somn 4 → nu forța');
eq(A.lowEnergy(5,5),false,'5 și 5 → normal');eq(A.lowEnergy(undefined,undefined),false,'nenotat → normal');
function wpts(start,perDay,n,step){var o=[];for(var i=0;i<n;i++){var d=A.dayNum('16.10.2026')+i*step;o.push({date:A.roDate(d),weight:Math.round((start+perDay*i*step)*100)/100});}return o;}
var fast=A.kcalAdvice({points:wpts(92,-0.13,8,3),ref:REF,goal:'recomp',sex:'M',kcalMin:2200,kcalMax:2400});
assert(fast&&fast.dir===1,'scazi ~0,9 kg/săpt. la recompoziție → mai multe calorii ('+(fast&&fast.ratePct)+'%)');
eq(fast&&fast.kcalMin+'–'+fast.kcalMax,'2350–2550','+150 kcal');
var flat=A.kcalAdvice({points:wpts(90,0,8,3),ref:REF,goal:'recomp',sex:'M',kcalMin:2200,kcalMax:2400});
eq(flat&&flat.dir,-1,'greutate plată la recompoziție → mai puține calorii');eq(flat&&flat.kcalMin,2050,'−150 kcal');
var ok=A.kcalAdvice({points:wpts(90,-0.04,8,3),ref:REF,goal:'recomp',sex:'M',kcalMin:2200,kcalMax:2400});
eq(ok&&ok.dir,0,'−0,28 kg/săpt. la recompoziție = în zonă');
eq(A.kcalAdvice({points:wpts(90,0,4,3),ref:REF,goal:'recomp',sex:'M',kcalMin:2200,kcalMax:2400}),null,'prea puține cântăriri → fără propunere');
var fl=A.kcalAdvice({points:wpts(70,0,8,3),ref:REF,goal:'slabit',sex:'F',kcalMin:1250,kcalMax:1350});
eq(fl&&fl.kcalMin,1200,'nu coboară sub 1.200 kcal (femei)');
var fl2=A.kcalAdvice({points:wpts(70,0,8,3),ref:REF,goal:'slabit',sex:'F',kcalMin:1200,kcalMax:1300});
eq(fl2&&fl2.atFloor,true,'deja la limita de jos: fără propunere de scădere');

// ── v136
console.log('▸ v136 — limita de calorii, cauzele stagnării, măsurătorile, energia, bilanțul');
var inv=A.kcalAdvice({points:wpts(80,0,8,3),ref:REF,goal:'slabit',sex:'M',kcalMin:1400,kcalMax:1600});
eq(inv&&inv.dir,0,'ținte sub limită + greutate plată: fără propunere (nu „+100")');eq(inv&&inv.atFloor,true,'… marcată „la limita de jos"');
function rt(d,k,v){return {date:d,type:'rating',exercise:k,note:String(v)};}
var rr=[rt('25.10.2026','sleep',4),rt('27.10.2026','sleep',5),rt('29.10.2026','sleep',5),rt('01.11.2026','sleep',4),rt('03.11.2026','sleep',6),
        rt('25.10.2026','energy',7),rt('27.10.2026','energy',6),rt('29.10.2026','energy',7),rt('01.11.2026','energy',6)];
var sc=A.stagnationCauses({rows:rr,ref:REF,kcalDir:0,goal:'recomp',pain:null});
eq(sc.map(function(c){return c.kind;}).join(','),'sleep','cauza: somnul (media 4,8 din 5 note)');eq(sc[0].avg,4.8,'media somnului 4,8');
eq(A.stagnationCauses({rows:rr.slice(0,3),ref:REF}).length,0,'sub 4 note: fără concluzie');
eq(A.stagnationCauses({rows:[],ref:REF,kcalDir:1,goal:'recomp'})[0].kind,'kcal','slăbești prea repede → cauza: caloriile');
eq(A.stagnationCauses({rows:[],ref:REF,kcalDir:1,goal:'masa'}).length,0,'la masă, „+kcal" nu e cauză de stagnare');
eq(A.measurementDue([{date:'01.10.2026',waist:112,neck:42},{date:'01.11.2026',waist:110}],REF).due,true,'ultima cu gât acum 35 de zile → e timpul');
eq(A.measurementDue([{date:'20.10.2026',waist:112,neck:42}],REF).due,false,'acum 16 zile → încă nu');
eq(A.measurementDue([],REF).due,true,'nicio măsurătoare → e timpul');
var ev=[];
['12.10.2026','13.10.2026','15.10.2026','19.10.2026','20.10.2026','22.10.2026'].forEach(function(d){ev.push(set(d,'X',10,10));ev.push(rt(d,'energy',7));ev.push(rt(d,'sleep',7));});
['16.10.2026','23.10.2026','26.10.2026','27.10.2026','29.10.2026'].forEach(function(d){ev.push(rt(d,'energy',4));ev.push(rt(d,'sleep',5));});
var evt=A.energyVsTraining(ev,{active:LMJV,ref:REF,weeks:8});
eq(evt&&evt.trained.energy,7,'zilele antrenate: energie 7');eq(evt&&evt.missed.energy,4,'zilele ratate: energie 4');eq(evt&&evt.missed.days,5,'5 zile ratate notate');
eq(A.energyVsTraining(ev.slice(0,6),{active:LMJV,ref:REF,weeks:8}),null,'prea puține zile notate → nimic');
eq(A.weeklyVerdict({pain:{level:'hold',zone:'umar_dr'},adherence:{done:1,planned:4,pct:25}}).kind,'pain','bilanț: durerea are prioritate');
eq(A.weeklyVerdict({adherence:{done:2,planned:4,pct:50},pullPush:{low:true}}).kind,'adherence','bilanț: apoi aderența');
eq(A.weeklyVerdict({adherence:{done:4,planned:4,pct:100},pullPush:{low:true,ratio:0.7}}).kind,'pullpush','bilanț: apoi tras/împins');
eq(A.weeklyVerdict({adherence:{done:4,planned:4,pct:100},subBand:['gambe']}).group,'gambe','bilanț: apoi grupa sub bandă');
eq(A.weeklyVerdict({adherence:{done:4,planned:4,pct:100}}).kind,'ok','bilanț: săptămână echilibrată');

// ── Îmbunătățiri
console.log('▸ Îmbunătățiri — greutate și tracțiune/împingere');
var ws=[];for(var i=0;i<10;i++){var n=A.dayNum('08.10.2026')+i*3;ws.push({date:A.roDate(n),type:'masuratoare',weight:Math.round((92-i*3*0.5/7)*100)/100});}
var wt=A.weightTrend(ws,REF);
near(wt.trendPerWeek,-0.5,0.03,'trend −0,5 kg/săptămână');assert(wt.enough,'suficiente cântăriri în 14 zile');
assert(wt.ma7!=null&&wt.ma7<92,'media pe 7 zile există ('+wt.ma7+')');
var wt2=A.weightTrend([{date:'01.11.2026',weight:90},{date:'04.11.2026',weight:89.5}],REF);
eq(wt2.enough,false,'2 cântăriri în 14 zile: prea puține pentru medie și trend');eq(wt2.trendPerWeek,null,'fără trend');
function cls(n){var i=INFO[n]||{};return ({pull:'pull',spate_post:'pull',push_h:'push',push_v:'push',izo_piept:'push'})[i.pattern]||null;}
var pp=A.pullPush(done.concat(plannedThu.slice(0,2)),cls);
eq(pp.pull+'/'+pp.push,'8/7','tracțiune 8 / împingere 7 (lateralele și tricepsul nu intră)');
eq(pp.low,false,'8:7 nu e sub 1:1');
eq(A.pullPush(done,cls).low,true,'fără zi de tras: sub 1:1');

// ── v140 — felul zilei
console.log('▸ v140 — felul zilei (somn, energie, zile ușoare, pauze)');
eq(A.dayModeAuto(7,7),'normal','somn și energie bune → normal');
eq(A.dayModeAuto(undefined,undefined),'normal','nimic notat → normal');
eq(A.dayModeAuto(4,7),'mentii','energie 4 → menții');
eq(A.dayModeAuto(7,3),'mentii','somn 3 → menții');
eq(A.dayModeAuto(4,4),'usor','amândouă slabe → zi ușoară');
eq(A.dayModeAuto(5,5),'normal','5 și 5 nu sunt slabe');
function dm(d,m){return {date:d,type:'daymode',exercise:'mode',note:m};}
function lt(d){var s=set(d,'X',10,10);s.lt=1;return s;}
var ezRows=[lt('24.10.2026'),lt('24.10.2026'),dm('28.10.2026','pauza'),dm('30.10.2026','normal'),dm('02.11.2026','usor'),lt('02.11.2026'),set('03.11.2026','X',10,10),dm('20.10.2026','usor')];
var ez=A.easyDays(ezRows,{ref:REF,days:14});
eq(ez.count,3,'trei zile ușoare/pauze în 14 zile (cea din 20.10 e prea veche, „normal” nu se numără)');
eq(ez.days.map(function(x){return x.date.slice(0,5)+' '+x.mode;}).join(','),'24.10 usor,28.10 pauza,02.11 usor','zilele și felul lor');
eq(A.easyDays(ezRows,{ref:REF,days:14,after:'2026-10-28'}).count,1,'după o săptămână ușoară încheiată pe 28.10 rămâne una');
eq(A.easyDays([dm('04.11.2026','pauza'),lt('04.11.2026')],{ref:REF}).days[0].mode,'usor','pauză urmată de seturi ușoare = zi ușoară');
var mdP=A.missedDays(base.concat([dm('05.11.2026','pauza')]),Object.assign({ref:A.parseRo('07.11.2026')},MOPT));
eq(mdP.missed.length,1,'joia cu pauză rămâne de recuperat');eq(mdP.missed[0].paused,true,'… și e marcată ca pauză, nu ca zi uitată');
eq(md.missed[0].paused,false,'fără pauză notată: zi ratată obișnuită');

// ── dec 2026 — ziua ratată: nimic înainte ca programul să existe
console.log('▸ ziua ratată — utilizator nou, început în mijlocul săptămânii');
var MW=Object.assign({ref:A.parseRo('04.11.2026')},MOPT); // miercuri; luni și marți sunt zile active
eq(A.missedDays([],Object.assign({since:A.parseRo('04.11.2026')},MW)).missed.length,0,'program făcut azi (miercuri), jurnal gol: luni și marți nu sunt ratate');
eq(A.missedDays([],Object.assign({since:A.parseRo('03.11.2026')},MW)).missed.length,0,'program făcut marți: nici ziua în care l-ai făcut nu e ratată');
eq(A.missedDays([],Object.assign({since:A.parseRo('02.11.2026')},MW)).missed.map(function(m){return m.date;}).join(','),'03.11.2026','program făcut luni: marțea neantrenată e ratată, lunea nu');
eq(A.missedDays([],Object.assign({since:new Date(2026,10,2,23,30)},MW)).missed.length,1,'data programului poate fi și un moment din zi (ora nu contează)');
eq(A.missedDays([],Object.assign({since:A.parseRo('20.10.2026')},MW)).missed.length,2,'program vechi: luni și marți neantrenate sunt ratate, ca înainte');
eq(A.missedDays([],MW).missed.length,2,'fără dată de început, calculul rămâne cel vechi');
eq(A.missedDays(base,Object.assign({ref:A.parseRo('07.11.2026'),since:A.parseRo('01.09.2026')},MOPT)).missed.map(function(m){return m.date;}).join(','),'05.11.2026','utilizator vechi: joia ratată apare la fel');

// ── v144 — Plan: „M-am răzgândit"
console.log('▸ Plan — copia dinaintea unei schimbări și întoarcerea la ea');
(function(){
  var st={custom_program:'{"a":1}',user_profile:'{"goal":"recomp"}',training_days:'{"days":[0,2,4]}',exercise_swaps:null,altceva:'x'};
  function get(k){return Object.prototype.hasOwnProperty.call(st,k)?st[k]:null;}
  function apply(ops){ops.forEach(function(o){if(o.v===null)delete st[o.k];else st[o.k]=o.v;});}
  var KEYS=['custom_program','user_profile','legacy_program','training_days','training_days_temp','exercise_swaps'];
  var T0=Date.UTC(2026,11,2,10,0,0);
  var snap=A.planSnapshot(get,KEYS,T0);
  eq(snap.ts,T0,'copia ține minte momentul');
  eq(Object.keys(snap.keys).length,6,'copia are toate cheile de plan, și pe cele care lipsesc');
  eq(snap.keys.legacy_program,null,'o cheie care lipsește e ținută ca „lipsă”');
  eq(snap.keys.altceva,undefined,'ce nu ține de plan nu intră în copie');
  eq(A.planRestoreOps(snap,get).length,0,'nimic schimbat: nimic de pus înapoi');
  // schimbarea: alt obiectiv, program refăcut, o înlocuire, zile temporare, programul standard scos
  st.user_profile='{"goal":"masa"}';st.custom_program='{"a":2}';st.exercise_swaps='{"luni|X":"y"}';st.training_days_temp='{"days":[1],"until":"2026-12-09"}';st.altceva='y';
  var ops=A.planRestoreOps(snap,get);
  eq(ops.map(function(o){return o.k;}).sort().join(','),'custom_program,exercise_swaps,training_days_temp,user_profile','se pun înapoi doar cheile schimbate');
  eq(ops.filter(function(o){return o.v===null;}).map(function(o){return o.k;}).sort().join(','),'exercise_swaps,training_days_temp','ce nu exista înainte se șterge');
  apply(ops);
  eq(st.user_profile,'{"goal":"recomp"}','obiectivul e cel dinainte');eq(st.custom_program,'{"a":1}','programul e cel dinainte');
  eq(get('exercise_swaps'),null,'înlocuirea a dispărut');eq(get('training_days_temp'),null,'zilele temporare au dispărut');
  eq(st.altceva,'y','restul datelor nu sunt atinse');
  eq(A.planRestoreOps(snap,get).length,0,'după întoarcere nu mai e nimic de făcut');
  // de la programul generat înapoi la cel standard
  var st2={legacy_program:'1'};function get2(k){return Object.prototype.hasOwnProperty.call(st2,k)?st2[k]:undefined;}
  var s2=A.planSnapshot(get2,KEYS,T0);
  delete st2.legacy_program;st2.custom_program='{"x":1}';st2.user_profile='{"goal":"masa"}';
  var o2=A.planRestoreOps(s2,get2);
  eq(o2.length,3,'trei chei de întors');
  o2.forEach(function(o){if(o.v===null)delete st2[o.k];else st2[o.k]=o.v;});
  eq(JSON.stringify(st2),'{"legacy_program":"1"}','programul standard revine exact cum era');
  // cât timp se poate
  assert(A.planUndoValid(snap,T0),'se poate imediat');
  assert(A.planUndoValid(snap,T0+47*3600000),'se poate și după 47 de ore');
  assert(!A.planUndoValid(snap,T0+49*3600000),'după 49 de ore nu se mai poate');
  assert(A.planUndoValid(snap,T0-60000),'ceasul potrivit cu un minut înapoi nu strică nimic');
  assert(!A.planUndoValid(snap,T0-2*3600000),'o copie cu două ore „din viitor” (ceas dat înapoi) nu se folosește');
  assert(!A.planUndoValid(null,T0)&&!A.planUndoValid({ts:T0},T0)&&!A.planUndoValid({keys:{}},T0),'copie lipsă sau stricată: nu');
  assert(A.planUndoValid(snap,T0+3*3600000,4)&&!A.planUndoValid(snap,T0+5*3600000,4),'durata se poate da din afară');
  eq(A.planRestoreOps(null,get).length,0,'fără copie nu se scrie nimic');
})();
console.log('▸ Plan — „cam N de minute” și săptămâna din jurnal');
eq(A.planMinutes(['~62 min','~53 min','~62 min','~44 min']),55,'media duratelor, rotunjită la 5');
eq(A.planMinutes(['45–60 min','45–60 min']),55,'interval: mijlocul lui');
eq(A.planMinutes(['Ușor','']),null,'fără cifre: nimic');
eq(A.planMinutes(['~8 min']),10,'rotunjire la 5');
eq(A.planMinutes([]),null,'listă goală');
var wl=A.weekLog([set('02.11.2026','A',10,10),set('02.11.2026','A',10,10,2),set('02.11.2026','B',10,10),set('05.11.2026','C',10,10),set('09.11.2026','C',10,10),{date:'03.11.2026',type:'rir',exercise:'A',note:'ok'}],A.parseRo('02.11.2026'));
eq(wl.length,7,'șapte zile');
eq(wl[0].date+' '+wl[0].sets+' '+wl[0].exercises,'02.11.2026 3 2','luni: 3 seturi la 2 exerciții');
eq(wl[1].sets,0,'marți: doar o notă, niciun set');
eq(wl[3].sets,1,'joi: un set');eq(wl[6].date,'08.11.2026','duminica e ultima zi; lunea următoare nu intră');

// ── v145 — Plan, partea 2: săptămâna schimbată ──
console.log('▸ Săptămâna schimbată — antrenorul așază ce a rămas');
(function(){
  var W4=['a','b','c','d'],S=A.WEEK_SHORT;
  function keys(r){return r.days.map(function(x){return x?A.weekDayKey(x):'-';}).join(' ');}
  // săptămână viitoare, zile destule
  var r=A.arrangeWeek({rest:W4,st:[1,1,0,1,1,0,0],from:0});
  eq(keys(r),'a b - c d - -','patru zile, patru antrenamente, în ordine');
  eq(r.n+' '+r.shorts+' '+r.extra+' '+r.hold,'4 0 0 false','nimic scurt, nimic în plus, săptămâna se numără');
  // zilele se mută: aceleași antrenamente, alte zile
  eq(keys(A.arrangeWeek({rest:W4,st:[0,1,1,0,0,1,1],from:0})),'- a b - - c d','zilele mutate primesc antrenamentele în ordine');
  // zile în plus rămân pauză
  r=A.arrangeWeek({rest:W4,st:[1,1,1,1,1,1,0],from:0});
  eq(keys(r),'a b c d - - -','șase zile cerute, planul are patru: primele patru');eq(r.extra,2,'două zile în plus rămân pauză');
  // zilele nu ajung: ultimul e scurt
  r=A.arrangeWeek({rest:W4,st:[1,0,1,0,1,0,0],from:0});
  eq(keys(r),'a - b - '+S+' - -','trei zile din patru: două întregi și unul scurt');
  eq(r.shorts+' '+r.shortLast+' '+r.hold,'1 true false','cel scurt e ultimul; săptămâna se numără');
  assert(r.days[4].sh===1,'ziua scurtă e marcată');
  // una sau două zile: doar scurte, săptămâna se reia
  r=A.arrangeWeek({rest:W4,st:[0,1,0,0,1,0,0],from:0});
  eq(keys(r),'- '+S+' - - '+S+' - -','două zile: două antrenamente scurte');eq(r.hold,true,'săptămâna se reia');
  r=A.arrangeWeek({rest:W4,st:[0,0,0,1,0,0,0],from:0});
  eq(keys(r)+' '+r.hold,'- - - '+S+' - - - true','o zi: un antrenament scurt, săptămâna se reia');
  // nicio zi: pauză
  r=A.arrangeWeek({rest:W4,st:[0,0,0,0,0,0,0],from:0});
  eq(r.n+' '+r.hold,'0 true','nicio zi: săptămână de pauză, nu se numără');
  // program de două zile, două zile: e programul întreg, nu „scurt"
  r=A.arrangeWeek({rest:['a','b'],st:[1,0,0,1,0,0,0],from:0});
  eq(keys(r)+' '+r.hold,'a - - b - - - false','program de două zile făcut întreg: se numără');
  r=A.arrangeWeek({rest:['a','b'],st:[1,0,0,0,0,0,0],from:0});
  eq(keys(r)+' '+r.hold,S+' - - - - - - true','program de două zile, o singură zi: scurt, se reia');
  // săptămâna în curs: ce e făcut rămâne, se mută doar ce mai era de făcut
  r=A.arrangeWeek({rest:['c','d'],st:[1,1,0,0,0,1,1],from:3,done:2});
  eq(keys(r),'- - - - - c d','luni și marți făcute: c și d merg pe zilele alese');eq(r.left,2,'mai erau două de făcut');
  r=A.arrangeWeek({rest:['c','d'],st:[1,1,0,1,0,0,0],from:3,done:2});
  eq(keys(r)+' '+r.hold,'- - - '+S+' - - - false','o singură zi pentru două antrenamente: unul scurt; săptămâna se numără');
  r=A.arrangeWeek({rest:['c','d'],st:[1,1,0,1,0,0,0],from:3,done:1});
  eq(keys(r)+' '+r.hold,'- - - '+S+' - - - false','un antrenament întreg făcut + unul scurt: se numără');
  // antrenamentul de azi e păstrat (azi se schimbă din Azi)
  r=A.arrangeWeek({rest:['d'],st:[1,1,1,0,0,1,0],from:3,done:3});
  eq(keys(r),'- - - - - d -','azi = c, păstrat; d se mută pe ziua aleasă');
  r=A.arrangeWeek({rest:['d'],st:[1,1,1,0,0,0,0],from:3,done:3});
  eq(r.n+' '+r.hold,'0 false','restul săptămânii pauză după trei antrenamente: se numără');
  // nimic făcut până miercuri, o singură zi rămasă
  r=A.arrangeWeek({rest:['c','d'],st:[0,0,0,0,1,0,0],from:3,done:0});
  eq(keys(r)+' '+r.hold,'- - - - '+S+' - - true','o singură zi în toată săptămâna: scurt, se reia');
  // un antrenament scurt deja făcut + încă o zi: tot scurt, tot se reia
  r=A.arrangeWeek({rest:['c','d'],st:[0,0,0,0,1,0,0],from:3,done:1,doneReal:0});
  eq(keys(r)+' '+r.hold,'- - - - '+S+' - - true','scurt + scurt: săptămâna se reia');
  // ce nu se mai recuperează: nimic din ce a trecut nu intră în ce a rămas
  r=A.arrangeWeek({rest:['d'],st:[1,1,0,1,1,0,0],from:4,done:1});
  eq(keys(r)+' '+r.shorts,'- - - - d - - 0','zile ratate la început: vinerea rămâne cum era, nimic nu devine scurt');
  // zilele trecute nu se ating nici dacă sunt marcate
  r=A.arrangeWeek({rest:['c','d'],st:[1,1,1,1,1,1,1],from:5,done:2});
  eq(keys(r),'- - - - - c d','se așază doar de la ziua „from" încolo');
  // fără echipament: primește ce merge mai bine doar cu corpul
  r=A.arrangeWeek({rest:W4,st:[1,2,0,1,1,0,0],from:0,bwRank:{a:60,b:40,c:0,d:20}});
  eq(keys(r),'a c~bw - b d - -','ziua fără echipament primește antrenamentul cel mai potrivit; restul rămân în ordine');
  eq(r.bws,1,'un antrenament fără echipament');
  r=A.arrangeWeek({rest:W4,st:[2,2,0,0,0,0,0],from:0});
  eq(keys(r)+' '+r.hold,S+'~bw '+S+'~bw - - - - - true','două zile fără echipament: scurte, cu corpul');
  r=A.arrangeWeek({rest:W4,st:[1,0,1,0,2,0,0],from:0,bwRank:{a:10,b:30}});
  eq(keys(r),'b - '+S+' - a~bw - -','scurtul nu mai e ultimul când ziua fără echipament ia alt antrenament');
  eq(r.shortLast,false,'antrenorul nu mai spune „ultimul”');
  // chei care se repetă (același antrenament de două ori pe săptămână)
  r=A.arrangeWeek({rest:['b','a','b'],st:[0,0,1,1,1,0,0],from:2,done:1});
  eq(keys(r),'- - b a b - -','antrenamentele care se repetă rămân fiecare la rândul lui');
  eq(A.arrangeWeek().n,0,'fără date: nimic, fără eroare');
  // chei
  eq(JSON.stringify(A.weekBaseKey('luni~bw')),'{"k":"luni","bw":true,"sh":false}','cheia de bază a variantei fără echipament');
  eq(JSON.stringify(A.weekBaseKey(S+'~bw')),'{"k":"~scurt","bw":true,"sh":true}','scurt + fără echipament');
  eq(JSON.stringify(A.weekBaseKey('joi')),'{"k":"joi","bw":false,"sh":false}','antrenament obișnuit');
  eq(A.weekDayKey(null),null,'zi de pauză: fără cheie');
})();
console.log('▸ Săptămâna schimbată — ce se păstrează e valid doar cât există antrenamentele');
(function(){
  var S=A.WEEK_SHORT,ok={st:[1,0,2,0,1,0,0],days:[null,null,{k:'c',bw:1},null,{k:S,sh:1},null,null],from:2,hold:false};
  assert(A.weekPlanValid(ok,['a','b','c']),'plan bun');
  assert(!A.weekPlanValid(ok,['a','b']),'antrenamentul „c” nu mai există (program refăcut): planul nu se mai aplică');
  assert(A.weekPlanValid({st:[0,0,0,0,0,0,0],days:[null,null,null,null,null,null,null],from:0,hold:true},[]),'săptămâna de pauză e validă');
  assert(!A.weekPlanValid(null,['a'])&&!A.weekPlanValid({},['a']),'lipsă: nu');
  assert(!A.weekPlanValid({st:[1,1,1],days:[],from:0},['a']),'lungime greșită: nu');
  assert(!A.weekPlanValid({st:[3,0,0,0,0,0,0],days:[null,null,null,null,null,null,null],from:0},['a']),'stare necunoscută: nu');
  assert(!A.weekPlanValid({st:[1,0,0,0,0,0,0],days:['a',null,null,null,null,null,null],from:0},['a']),'zi stricată: nu');
  assert(!A.weekPlanValid({st:[1,0,0,0,0,0,0],days:[{k:'a'},null,null,null,null,null,null],from:9},['a']),'„from” în afara săptămânii: nu');
})();
console.log('▸ Antrenamentul scurt, de tot corpul');
(function(){
  var prog=[
    {key:'luni',list:[{name:'Împins înclinat',star:true,group:'push',pattern:'push_h'},{name:'Împins sus',star:true,group:'push',pattern:'push_v'},{name:'Laterale',star:false,group:'push',pattern:'izo_umeri'}]},
    {key:'marti',list:[{name:'Goblet squat',star:true,group:'legs',pattern:'squat'},{name:'Sumo squat',star:false,group:'legs',pattern:'squat'},{name:'Îndreptări românești',star:true,group:'legs',pattern:'hinge'},{name:'Gambe',star:false,group:'legs',pattern:'gambe'}]},
    {key:'joi',list:[{name:'Ramat cu bara',star:true,group:'pull',pattern:'pull'},{name:'Biceps',star:false,group:'pull',pattern:'biceps'}]},
    {key:'vineri',list:[{name:'Hip thrust',star:true,group:'legs',pattern:'glute'},{name:'Împins înclinat',star:true,group:'push',pattern:'push_h'},{name:'Abdomene',star:false,group:'core',pattern:'core'}]}
  ];
  var sw=A.shortWorkout(prog);
  eq(sw.map(function(x){return x.name;}).join(' | '),'Goblet squat | Împins înclinat | Ramat cu bara | Îndreptări românești','picioare, împins, tras și a doua mișcare de picioare');
  eq(sw.map(function(x){return x.key+':'+x.idx;}).join(' '),'marti:0 luni:0 joi:0 marti:2','fiecare știe din ce antrenament vine');
  eq(A.shortWorkout(prog,3).map(function(x){return x.name;}).join(' | '),'Goblet squat | Împins înclinat | Ramat cu bara','la 30 de minute: trei exerciții');
  // grupă fără exercițiu de bază: se ia accesoriul
  var p2=[{key:'a',list:[{name:'Genuflexiuni',star:true,group:'legs',pattern:'squat'},{name:'Flotări',star:true,group:'push',pattern:'push_h'},{name:'Ramat prosop',star:false,group:'pull',pattern:'pull'}]}];
  eq(A.shortWorkout(p2).map(function(x){return x.name;}).join(' | '),'Genuflexiuni | Flotări | Ramat prosop','tras fără exercițiu de bază: intră accesoriul');
  // program doar de picioare + împins: completăm din ce are
  var p3=[{key:'a',list:[{name:'Squat',star:true,group:'legs',pattern:'squat'},{name:'Presă',star:true,group:'legs',pattern:'squat'},{name:'Împins',star:true,group:'push',pattern:'push_h'},{name:'Împins sus',star:true,group:'push',pattern:'push_v'}]}];
  eq(A.shortWorkout(p3).map(function(x){return x.name;}).join(' | '),'Squat | Împins | Presă','fără tras și fără altă mișcare de picioare: se completează până la trei');
  eq(A.shortWorkout([]).length,0,'fără program: listă goală');
  // exercițiu fără mișcare cunoscută (program vechi): nu se ia de două ori picioare la întâmplare
  var p4=[{key:'a',list:[{name:'X',star:true,group:'legs'},{name:'Y',star:true,group:'legs'},{name:'P',star:true,group:'push'},{name:'T',star:true,group:'pull'}]}];
  eq(A.shortWorkout(p4).map(function(x){return x.name;}).join(' '),'X P T','mișcare necunoscută: rămân trei');
})();
console.log('▸ Antrenamente de „cam 30 de minute”');
(function(){
  function L(a){return a.map(function(x){return {name:x[0],star:!!x[1]};});}
  function N(l){return l.map(function(x){return x.name;}).join(' ');}
  eq(N(A.trimWorkout(L([['a',1],['b',1],['c',0],['d',0],['e',0]]))),'a b c','două de bază + primul accesoriu');
  eq(N(A.trimWorkout(L([['a',1],['b',0],['c',0],['d',0]]))),'a b c','unul de bază + două accesorii');
  eq(N(A.trimWorkout(L([['a',1],['b',0],['c',1],['d',0],['e',1]]))),'a c e','trei de bază, în ordinea lor');
  eq(N(A.trimWorkout(L([['a',0],['b',1],['c',0],['d',1]]))),'a b d','ordinea din antrenament se păstrează');
  eq(N(A.trimWorkout(L([['a',1],['b',1],['c',1],['d',1]]))),'a b c','patru de bază: primele trei');
  eq(N(A.trimWorkout(L([['a',1],['b',0]]))),'a b','antrenament deja scurt: neatins');
  eq(A.trimWorkout(null).length,0,'fără listă: gol');
})();
console.log('▸ Varianta fără echipament a unui antrenament');
(function(){
  var POOL=[
    {id:'fl',name:'Flotări',pattern:'push_h',prio:4,level:1,starEligible:true},
    {id:'fld',name:'Flotări declinate',pattern:'push_h',prio:5,level:2,starEligible:true},
    {id:'pk',name:'Pike push-up',pattern:'push_v',prio:4,level:2,starEligible:true},
    {id:'pkg',name:'Pike pe genunchi',pattern:'push_v',prio:5,level:1,starEligible:true,regressionOf:'pk'},
    {id:'dip',name:'Dips la scaun',pattern:'triceps',prio:6,level:1},
    {id:'sq',name:'Genuflexiuni',pattern:'squat',prio:5,level:1,starEligible:true},
    {id:'bs',name:'Bulgarian',pattern:'squat',prio:6,level:2,starEligible:true,unilateral:true},
    {id:'gb',name:'Glute bridge',pattern:'hinge',prio:4,level:1,starEligible:true},
    {id:'pl',name:'Plank',pattern:'core',prio:4,level:1,timeBased:true},
    {id:'rm',name:'Ramat sub masă',pattern:'pull',prio:6,level:2,starEligible:true},
    {id:'rp',name:'Ramat cu prosop',pattern:'pull',prio:9,level:1,starEligible:true}
  ];
  var day=[
    {name:'Împins înclinat',pattern:'push_h',group:'push',needsEq:true,star:true},
    {name:'Împins sus',pattern:'push_v',group:'push',needsEq:true,star:true},
    {name:'Laterale',pattern:'izo_umeri',group:'push',needsEq:true},
    {name:'Fluturări',pattern:'izo_piept',group:'push',needsEq:true},
    {name:'Extensii triceps',pattern:null,group:'push',needsEq:true}
  ];
  var bl=A.bodyweightList(day,POOL);
  eq(bl.map(function(x){return x.name;}).join(' | '),'Flotări | Pike push-up | Flotări declinate','aceeași mișcare, doar cu corpul; fără dubluri și fără varianta ușoară a aceluiași exercițiu');
  eq(bl[0].from+' '+bl[0].id+' '+bl[0].star,'Împins înclinat fl true','știe pe cine înlocuiește și rămâne de bază');
  eq(bl[2].star,false,'accesoriul rămâne accesoriu');
  eq(bl.length,3,'exercițiile fără nicio variantă liberă se scot');
  eq(A.bodyweightList([{name:'Împins sus',pattern:'push_v',group:'push',needsEq:true},{name:'Laterale',pattern:'push_v',group:'x',needsEq:true}],[POOL[3],POOL[2]]).map(function(x){return x.name;}).join(' | '),'Pike push-up','nici varianta grea lângă cea ușoară, în oricare ordine');
  eq(A.bodyweightList([{name:'Extensii',pattern:'triceps',group:'push',needsEq:true}],POOL)[0].name,'Dips la scaun','accesoriul cu mișcare proprie își găsește varianta');
  // începător: fără variantele grele
  var bb=A.bodyweightList(day.slice(0,2),POOL,{beginner:true});
  eq(bb.map(function(x){return x.name;}).join(' | '),'Flotări | Pike pe genunchi','începător: doar nivelul 1');
  // ce nu cere echipament rămâne
  var legs=[{name:'Goblet squat',pattern:'squat',group:'legs',needsEq:true,star:true},{name:'Genuflexiuni',pattern:'squat',group:'legs',needsEq:false},{name:'Hip thrust',pattern:'glute',group:'legs',needsEq:true,star:true},{name:'Plank',pattern:'core',group:'core',needsEq:false}];
  var bl2=A.bodyweightList(legs,POOL);
  eq(bl2.map(function(x){return x.name+(x.kept?'*':'');}).join(' | '),'Bulgarian | Genuflexiuni* | Glute bridge | Plank*','ce se face deja cu corpul rămâne și nu se dublează');
  eq(bl2[0].unilateral,true,'ține minte că e pe o parte');
  eq(A.bodyweightList([{name:'Abdomene cu greutate',pattern:'core',group:'core',needsEq:true}],POOL)[0].timeBased,true,'ține minte că e pe timp');
  eq(A.bodyweightList([{name:'Ceva',group:'pull',needsEq:true}],POOL)[0].name,'Ramat sub masă','fără mișcare cunoscută: după grupă');
  eq(A.bodyweightList([],POOL).length,0,'listă goală');
  // rangul: cât din antrenament își păstrează mișcarea
  eq(A.bwRankOf(day,POOL),40,'trei din cinci rămân');
  eq(A.bwRankOf(legs,POOL),0,'toate rămân');
  eq(A.bwRankOf([{name:'Curl',pattern:'biceps',group:'x',needsEq:true}],[]),100,'nimic nu rămâne');
  eq(A.bwRankOf([],POOL),99,'fără exerciții');
})();
console.log('▸ Săptămâna din ciclu, când unele săptămâni se reiau');
(function(){
  var AN='05.10.2026'; // luni
  function pos(ref,held){var c=A.cyclePos(AN,held||[],ref);return c.cycle+'/'+c.week+(c.held?'h':'');}
  eq(pos('05.10.2026'),'1/1','prima zi');eq(pos('11.10.2026'),'1/1','duminica primei săptămâni');
  eq(pos('12.10.2026'),'1/2','a doua luni');eq(pos('23.11.2026'),'1/8','săptămâna 8');eq(pos('30.11.2026'),'2/1','ciclul 2');
  eq(pos('01.10.2026'),'1/1','înainte de început: săptămâna 1');
  // săptămâna 3 (19.10) ținută pe loc
  var H=['2026-10-19'];
  eq(pos('18.10.2026',H),'1/2','înainte de ea nimic nu se schimbă');
  eq(pos('21.10.2026',H),'1/3h','săptămâna ținută poartă numărul 3');
  eq(pos('26.10.2026',H),'1/3','săptămâna următoare e tot 3: se reia');
  eq(pos('02.11.2026',H),'1/4','apoi merge mai departe');
  eq(pos('30.11.2026',H),'1/8','deload-ul vine cu o săptămână mai târziu');eq(pos('07.12.2026',H),'2/1','la fel și ciclul 2');
  // două la rând + una mai târziu
  var H2=['2026-10-19','2026-10-26','2026-11-16'];
  eq(pos('26.10.2026',H2),'1/3h','a doua săptămână ținută: tot 3');eq(pos('02.11.2026',H2),'1/3','abia acum se face săptămâna 3');
  eq(pos('16.11.2026',H2),'1/5h','a treia ținută');eq(pos('23.11.2026',H2),'1/5','și reluată');
  // luni care nu se potrivesc sau sunt dinainte de început se ignoră; dublurile nu se numără de două ori
  eq(pos('02.11.2026',['2026-10-20','2026-09-28','2026-10-19','19.10.2026']),'1/4','doar 19.10 contează, o singură dată');
  eq(A.cyclePos(null,[],'02.11.2026').week,1,'fără început: săptămâna 1');
  // lunea unei săptămâni
  function mon(abs,held,first){return A.roDate(A.cycleMonday(AN,held||[],abs,first));}
  eq(mon(1),'05.10.2026','săptămâna 1');eq(mon(4),'26.10.2026','săptămâna 4, fără nimic ținut');eq(mon(9),'30.11.2026','începutul ciclului 2');
  eq(mon(3,H),'26.10.2026','săptămâna 3 care se numără e cea reluată');
  eq(mon(3,H,true),'19.10.2026','prima cu numărul 3 e cea ținută');
  eq(mon(2,H),'12.10.2026','cele dinainte nu se mișcă');eq(mon(4,H),'02.11.2026','cele de după se mută cu o săptămână');
  eq(mon(9,H,true),'07.12.2026','ciclul 2 începe o săptămână mai târziu');
  eq(mon(3,H2),'02.11.2026','după două ținute la rând');eq(mon(3,H2,true),'19.10.2026','prima dintre ele');
  eq(mon(5,H2),'23.11.2026','și după a treia');eq(mon(5,H2,true),'16.11.2026','a treia ținută e prima cu numărul 5');
  eq(A.cycleMonday(null,[],3),null,'fără început: nimic');
  // dus-întors: poziția lunii găsite e chiar săptămâna cerută
  var okAll=true;
  for(var w=1;w<=20;w++){var m=A.cycleMonday(AN,H2,w),c=A.cyclePos(AN,H2,A.fromDayNum(m));if(c.absWeek!==w||c.held)okAll=false;var m1=A.cycleMonday(AN,H2,w,true);if(A.cyclePos(AN,H2,A.fromDayNum(m1)).absWeek!==w)okAll=false;}
  assert(okAll,'pentru fiecare săptămână 1–20, lunea găsită are chiar numărul cerut');
})();

// ═══ v146 — „Spune-i antrenorului" cu durată ═══
(function(){
  console.log('\n── Antrenorul ține minte: durată, întrebare, „a trecut" ──');
  var REF='02.12.2026'; // miercuri
  // scara cu cinci trepte ↔ 0–10 din jurnal
  eq([0,1,2,3,4,5].map(A.painFromLvl5).join(','),'0,2,3,5,7,9','cinci trepte → intensitatea din jurnal');
  eq([0,1,2,3,4,5,6,7,8,9,10].map(A.painLvl5).join(','),'0,1,1,2,2,3,3,4,4,5,5','intensitatea → treapta');
  eq(A.painLvl5(''),null,'nenotată rămâne nenotată');
  eq([1,2,3,4,5].map(function(l){return A.painLevel(A.painFromLvl5(l));}).join(','),'ok,ok,hold,swap,swap','1–2 continui, 3 fără progresie, 4–5 scos');
  eq([1,2,3,4,5].map(function(l){return A.painLvl5(A.painFromLvl5(l));}).join(','),'1,2,3,4,5','dus-întors');
  // intrarea nouă
  var p=A.careNew({kind:'pain',zone:'umar_dr',lvl:4,since:'zile',dur:'zile'},REF,7);
  eq(p.id,'p|umar_dr','durerea are id pe zonă');eq(p.from,'2026-12-02','de azi');eq(p.ask,'2026-12-05','câteva zile: întreabă peste trei');
  eq(A.careNew({kind:'racit',dur:'azi'},REF).ask,'2026-12-03','doar azi: întreabă mâine');
  eq(A.careNew({kind:'racit',dur:'sapt'},REF).ask,'2026-12-09','o săptămână: miercurea viitoare');
  eq(A.careNew({kind:'racit',dur:'nustiu'},REF).ask,null,'nu știu: fără termen');
  eq(A.careNew({kind:'lovit',zone:'glezna',lvl:9,dur:'x'},REF).lvl,5,'treapta e ținută între 1 și 5');
  eq(A.careNew({kind:'lovit',zone:'glezna',dur:'x'},REF).dur,'nustiu','durată necunoscută = nu știu');
  var g=A.careNew({kind:'echip',dur:'zile'},REF);
  eq(g.ask,null,'lipsa echipamentului pe termen spus nu întreabă');eq(A.careEndNum(g),A.dayNum('05.12.2026'),'ține azi + trei zile');
  eq(A.careEndNum(A.careNew({kind:'echip',dur:'azi'},REF)),A.dayNum(REF),'doar azi');
  eq(A.careEndNum(A.careNew({kind:'echip',dur:'sapt'},REF)),A.dayNum('08.12.2026'),'șapte zile');
  eq(A.careEndNum(A.careNew({kind:'echip',dur:'nustiu'},REF)),null,'fără termen');
  // valid / curățat
  assert(A.careValid(p)&&A.careValid(g),'intrările noi sunt valide');
  assert(!A.careValid({id:'racit',kind:'racit',dur:'azi',from:'02.12.2026'}),'data trebuie să fie ISO');
  assert(!A.careValid({id:'p|x',kind:'pain',zone:'x',dur:'azi',from:'2026-12-02'}),'zonă necunoscută');
  assert(!A.careValid({id:'racit',kind:'pain',zone:'cot',dur:'azi',from:'2026-12-02'}),'id-ul trebuie să se potrivească');
  var cl=A.careClean([p,{kind:'x'},null,'a',{id:'racit',kind:'racit',dur:'azi',from:'2026-12-01',ask:'2026-12-02',junk:1},A.careNew({kind:'pain',zone:'umar_dr',lvl:2,dur:'azi'},REF,9)]);
  eq(cl.length,2,'gunoiul e aruncat, dublura pe aceeași zonă se unește');
  eq(cl[0].lvl,2,'ultima intrare pe zonă câștigă');eq(cl[1].junk,undefined,'câmpurile străine nu trec');
  eq(A.careClean('x').length,0,'orice altceva decât o listă = nimic');
  // zilele fără echipament
  function days(d){return A.careGearDays(d,A.dayNum(REF)).map(A.roDate).map(function(x){return x.slice(0,2);}).join(',');}
  eq(days('azi'),'02','doar azi');eq(days('zile'),'02,03,04,05','azi și încă trei');eq(days('sapt'),'02,03,04,05,06,07,08','șapte zile');
  eq(days('nustiu'),'02,03,04,05,06','nu știu: până duminică');
  var gn=A.careNew({kind:'echip',dur:'nustiu'},REF);gn.days=['2026-12-02','2026-12-04'];gn.wk='2026-11-30';
  eq(A.careGearExtend(gn,'05.12.2026').length,0,'aceeași săptămână: nimic de adăugat');
  eq(A.careGearExtend(gn,'07.12.2026').map(A.roDate).map(function(x){return x.slice(0,2);}).join(','),'07,08,09,10,11,12,13','săptămâna nouă, întreagă');
  eq(A.careGearExtend(gn,'10.12.2026').map(A.roDate).map(function(x){return x.slice(0,2);}).join(','),'10,11,12,13','deschis joi: de joi încolo');
  gn.wk='2026-12-07';
  eq(A.careGearExtend(gn,'09.12.2026').length,0,'o dată pe săptămână, chiar dacă omul a pus o zi la loc');
  eq(A.careGearExtend(gn,'14.12.2026').length,7,'și săptămâna de după');
  delete gn.wk;eq(A.careGearExtend(gn,'07.12.2026').length,7,'fără săptămână notată: se ia după ziua în care a spus');
  eq(A.careGearExtend(gn,'04.12.2026').length,0,'iar săptămâna în care a spus e deja așezată');
  eq(A.careGearExtend(g,'07.12.2026').length,0,'pe termen spus nu se prelungește');
  eq(A.careClean([{id:'echip',kind:'echip',dur:'nustiu',from:'2026-12-02',days:['2026-12-02','x',5],wk:'2026-11-30'}])[0].days.length,1,'zilele stricate nu trec');
  eq(A.careClean([{id:'echip',kind:'echip',dur:'nustiu',from:'2026-12-02',wk:'2026-11-30'}])[0].wk,'2026-11-30','săptămâna așezată se păstrează');
  // când întreabă
  assert(!A.careDue(p,REF,true),'în ziua în care ai spus nu întreabă');
  assert(!A.careDue(p,'04.12.2026',true),'înainte de termen nu întreabă');
  assert(A.careDue(p,'05.12.2026',false),'la termen întreabă, și în zi de pauză');
  assert(A.careDue(p,'09.12.2026',false),'și după, până primește un răspuns');
  var pn=A.careNew({kind:'pain',zone:'cot',lvl:3,dur:'nustiu'},REF);
  assert(!A.careDue(pn,REF,true),'nu știu: nu în aceeași zi');
  assert(A.careDue(pn,'03.12.2026',true),'nu știu: înaintea fiecărui antrenament');
  assert(!A.careDue(pn,'03.12.2026',false),'nu știu: nu în zilele de pauză');
  assert(!A.careDue(g,'05.12.2026',true)&&!A.careDue(g,'06.12.2026',true),'lipsa echipamentului pe termen nu întreabă');
  assert(A.careDue(A.careNew({kind:'echip',dur:'nustiu'},REF),'04.12.2026',true),'fără termen: întreabă înaintea antrenamentului');
  // „Încă nu"
  var d1=A.careDefer(p,'05.12.2026');
  eq(d1.ask,'2026-12-07','câteva zile: întreabă din nou peste două');eq(d1.asked,'2026-12-05','reține că a întrebat azi');
  assert(!A.careDue(d1,'05.12.2026',true)&&!A.careDue(d1,'06.12.2026',true)&&A.careDue(d1,'07.12.2026',true),'nu mai întreabă până la noul termen');
  eq(p.ask,'2026-12-05','intrarea veche nu e atinsă');
  eq(A.careDefer(A.careNew({kind:'racit',dur:'azi'},REF),'03.12.2026').ask,'2026-12-04','doar azi: din nou mâine');
  eq(A.careDefer(A.careNew({kind:'racit',dur:'sapt'},REF),'09.12.2026').ask,'2026-12-12','o săptămână: din nou peste trei zile');
  var dn=A.careDefer(pn,'03.12.2026');
  eq(dn.ask,null,'nu știu rămâne fără termen');
  assert(!A.careDue(dn,'03.12.2026',true)&&A.careDue(dn,'04.12.2026',true),'azi nu mai întreabă, la următorul antrenament da');
  eq(A.careDefer({id:'p|cot',kind:'pain',zone:'cot',dur:'nustiu',from:'2026-12-01',implicit:true,level:'hold',intensity:5},'03.12.2026').implicit,undefined,'intrarea dedusă devine una păstrată');
  // în cuvinte
  function when(e,ref){var w=A.careWhen(e,ref);return w.t+(w.wd!==undefined?':'+w.wd:'');}
  eq(when(A.careNew({kind:'racit',dur:'azi'},REF),REF),'tomorrow:3','mâine');
  eq(when(p,REF),'weekday:5','sâmbătă');eq(when(p,'04.12.2026'),'tomorrow:5','cu o zi înainte: mâine');eq(when(p,'06.12.2026'),'today:5','termen trecut: azi');
  eq(when(A.careNew({kind:'racit',dur:'sapt'},REF),REF),'nextweek:2','miercurea viitoare');
  eq(when(pn,REF),'each','înainte de fiecare antrenament');
  eq(when(g,REF),'until:5','fără echipament până sâmbătă');eq(when(g,'05.12.2026'),'today:5','ultima zi');
  eq(when(A.careNew({kind:'echip',dur:'nustiu'},REF),REF),'each','fără termen');
  // de când ține
  eq(A.careSinceDays(p,'05.12.2026'),6,'trei zile de când a spus + „de câteva zile"');
  eq(A.careSinceDays(A.careNew({kind:'pain',zone:'cot',lvl:3,since:'mult',dur:'zile'},REF),REF),14,'„de mai mult" = două săptămâni');
  eq(A.careSinceDays(pn,'10.12.2026'),8,'fără „de când": doar zilele scurse');
  // durerile ținute minte nu expiră după o săptămână
  var rows=[{type:'durere',date:'20.11.2026',exercise:'umar_dr',reps:'7'},{type:'durere',date:'20.11.2026',exercise:'cot',reps:'5'}];
  eq(A.activePains(rows,REF).length,0,'fără „ține minte": după 7 zile nu mai sunt active');
  var kp=A.activePains(rows,REF,7,{umar_dr:1});
  eq(kp.length,1,'cu „ține minte": zona rămâne');eq(kp[0].zone,'umar_dr','doar zona păstrată');eq(kp[0].sinceDays,12,'de 12 zile');
  rows.push({type:'durere',date:'30.11.2026',exercise:'umar_dr',reps:'0'});
  eq(A.activePains(rows,REF,7,{umar_dr:1}).length,0,'„a trecut" (0) o încheie oricum');
  var rows2=[{type:'durere',date:'01.11.2026',exercise:'umar_dr',reps:'5'},{type:'durere',date:'20.11.2026',exercise:'umar_dr',reps:'7'}];
  eq(A.activePains(rows2,REF,7,{umar_dr:1})[0].since,'01.11.2026','lanțul unei zone păstrate nu se rupe la pauze lungi');
  // lista de acum
  var act=A.activePains([{type:'durere',date:'02.12.2026',exercise:'umar_dr',reps:'7'},{type:'durere',date:'30.11.2026',exercise:'genunchi_st',reps:'4'}],REF);
  var L=A.careList([p,A.careNew({kind:'racit',dur:'zile'},'01.12.2026',3),{kind:'gunoi'}],act,REF);
  eq(L.map(function(e){return e.id;}).join(' '),'p|genunchi_st racit p|umar_dr','durerea veche apare singură, în ordinea în care au început');
  eq(L[0].implicit,true,'cea dedusă e marcată');eq(L[0].dur,'nustiu','și nu are termen');eq(L[0].from,'2026-11-30','începe la prima notă');eq(L[0].lvl,2,'4 din 10 = treapta 2');
  eq(L[2].level,'swap','cea păstrată primește nivelul din jurnal');eq(L[2].asked,undefined,'nota din ziua în care ai spus nu înseamnă „am întrebat"');
  eq(A.careList([p],[],REF).length,0,'durerea care a trecut (nu mai e activă) iese din listă');
  var L2=A.careList([p],A.activePains([{type:'durere',date:'02.12.2026',exercise:'umar_dr',reps:'7'},{type:'durere',date:'05.12.2026',exercise:'umar_dr',reps:'3'}],'05.12.2026',7,{umar_dr:1}),'05.12.2026');
  eq(L2[0].lvl,2,'treapta urmează ultima notă');eq(L2[0].asked,'2026-12-05','notă nouă azi = azi nu mai întreabă');
  assert(!A.careDue(L2[0],'05.12.2026',true),'deci nu e la termen');
  eq(A.careList([g],[],'05.12.2026').length,1,'fără echipament: ultima zi încă se vede');
  eq(A.careList([g],[],'06.12.2026').length,0,'a doua zi s-a încheiat singură');
  eq(A.careList([A.careNew({kind:'echip',dur:'nustiu'},REF)],[],'30.12.2026').length,1,'fără termen rămâne până spui tu');
  eq(A.careList([A.careNew({kind:'racit',dur:'azi'},REF)],[],'30.12.2026').length,1,'răceala nu trece singură: întreabă');
  eq(A.careList(null,null,REF).length,0,'nimic păstrat, nimic activ');
})();

// ═══ v147 — Progres: „urci / pe loc → îl schimb", cifrele, calendarul lunii ═══
(function(){
  console.log('\n── Progres: drumul unui exercițiu ──');
  var S=function(a){return a.map(function(x){return {kg:x[0],reps:x[1]};});};
  var t=A.exTrend(S([[14,10],[16,8],[16,10],[18,9],[18,10]]));
  eq(t.state,'up','crește de la o dată la alta = urci');eq(t.n,5,'cinci antrenamente');eq(t.flatN,1,'ultimul e cel mai bun');assert(!t.stuck,'nu propune nicio schimbare');
  eq(t.best.kg,18,'recordul e ultimul');eq(t.first.kg,14,'primul');eq(t.last.reps,10,'ultimul');
  t=A.exTrend(S([[20,10],[22,8],[22,9],[22,9],[22,9]]));
  eq(t.state,'flat','trei dăți la fel = pe loc');eq(t.flatN,3,'de trei antrenamente');assert(t.stuck,'antrenorul poate propune schimbarea');eq(t.bestIdx,2,'recordul e primul dintre cele egale');
  t=A.exTrend(S([[22,9],[22,9],[22,9],[22,9],[22,9],[22,9]]));
  eq(t.flatN,6,'numără toate dățile de când nu a mai urcat');
  t=A.exTrend(S([[10,10],[13,10],[12,10]]));
  eq(t.state,'up','o dată mai slabă, dar peste cea de acum trei dăți = tot urci');eq(t.flatN,2,'două dăți de la record');assert(!t.stuck,'fără propunere');
  t=A.exTrend(S([[12,10],[13,10],[12,10]]));
  eq(t.state,'flat','înapoi de unde a plecat = pe loc');assert(!t.stuck,'dar e prea devreme pentru schimbare');
  t=A.exTrend(S([[13,10],[12,10],[12,10]]));
  eq(t.state,'flat','a scăzut și a rămas = pe loc');assert(t.stuck,'de trei antrenamente sub record');
  t=A.exTrend(S([[12,10],[12,10]]));
  eq(t.state,'new','două antrenamente: prea devreme de spus');eq(t.n,2,'două');
  t=A.exTrend([]);eq(t.state,'new','nimic notat');eq(t.n,0,'zero');eq(t.last,null,'fără ultim');eq(t.best,null,'fără record');
  eq(A.exTrend(null).n,0,'fără listă');
  // fără greutate: se judecă pe repetări
  t=A.exTrend(S([[0,5],[0,6],[0,6],[0,8]]));eq(t.state,'up','tracțiuni: mai multe repetări = urci');eq(t.best.reps,8,'recordul în repetări');
  t=A.exTrend(S([[0,8],[0,8],[0,8]]));assert(t.stuck,'aceleași repetări de trei ori = pe loc');
  // mai multe repetări la aceeași greutate contează
  t=A.exTrend(S([[40,8],[40,9],[40,10]]));eq(t.state,'up','aceeași greutate, mai multe repetări = urci');
  // seturile goale nu se numără
  t=A.exTrend(S([[0,0],[20,8],[20,9],[20,10]]));eq(t.n,3,'un set gol nu e antrenament');eq(t.state,'up','restul se judecă normal');
  eq(Math.round(A.exScore({kg:60,reps:10})),80,'scorul = o repetare maximă estimată');eq(A.exScore({kg:0,reps:12}),12,'fără greutate = repetările');

  console.log('\n── Progres: cifrele de sus ──');
  var o=A.progressOverview([
    {name:'a',sessions:S([[14,10],[16,8],[16,10],[18,9],[18,10]])},
    {name:'b',sessions:S([[37.5,10],[40,8],[40,10],[42.5,8],[42.5,10]])},
    {name:'c',sessions:S([[20,10],[22,8],[22,9],[22,9],[22,9]])},
    {name:'d',sessions:S([[0,5],[0,6],[0,6],[0,7],[0,8]])},
    {name:'e',sessions:S([[30,8]])},
    {name:'f',sessions:[]}
  ]);
  eq(o.total,4,'se judecă doar cele cu trei antrenamente');eq(o.up,3,'trei urcă');eq(o.flat,1,'unul stă pe loc');eq(o.fresh,2,'două abia începute');
  eq(o.gainKg,3.5,'media creșterii: (4 + 5 + 2) / 3, la jumătate de kilogram');eq(o.gainReps,3,'la cele fără greutate, în repetări');
  o=A.progressOverview([{name:'a',sessions:S([[20,10]])}]);
  eq(o.total,0,'un singur antrenament: nimic de judecat');eq(o.gainKg,null,'și nicio creștere de arătat');eq(o.gainReps,null,'nici în repetări');
  o=A.progressOverview([{name:'a',sessions:S([[20,10],[18,10]])}]);eq(o.gainKg,-2,'scăderea se vede ca atare (ecranul o ascunde)');
  eq(A.progressOverview(null).total,0,'fără listă');

  console.log('\n── Progres: calendarul lunii ──');
  var R=function(d,ex,extra){var r={type:'antrenament',date:d,exercise:ex,set:1,reps:10,kg:20};for(var k in (extra||{}))r[k]=extra[k];return r;};
  var rows=[R('02.11.2026','Goblet squat'),R('02.11.2026','Plank'),R('04.11.2026','Goblet squat',{lt:1}),R('04.11.2026','Ramat',{lt:1}),
    R('05.11.2026','Mers pe jos'),R('09.11.2026','Goblet squat',{dl:1}),R('10.11.2026','Goblet squat',{lt:1}),R('10.11.2026','Ramat'),
    R('30.11.2026','Ramat'),R('01.12.2026','Ramat'),R('31.10.2026','Ramat'),{type:'rating',date:'12.11.2026',exercise:'energy',note:'7'},R('xx','Ramat')];
  var str=function(n){return n!=='Mers pe jos';};
  var m=A.monthDays(rows,2026,10,str);
  eq(m.days.length,30,'noiembrie are 30 de zile');eq(m.offset,6,'1 noiembrie 2026 e duminică');
  eq(m.days[1].kind,'on','2 noiembrie: antrenament');eq(m.days[3].kind,'soft','4 noiembrie: zi ușoară');eq(m.days[4].kind,'soft','5 noiembrie: doar mișcare ușoară');
  eq(m.days[8].kind,'on','deload-ul e antrenament');eq(m.days[9].kind,'on','jumătate ușor, jumătate normal = antrenament');
  eq(m.days[11].kind,'','o notă de energie nu e antrenament');eq(m.days[0].kind,'','zi fără nimic');eq(m.days[29].kind,'on','ultima zi a lunii');
  eq(m.count,5,'cinci antrenamente de forță: mersul pe jos nu se numără');
  eq(A.monthDays(rows,2026,11,str).count,1,'decembrie: doar al lui');eq(A.monthDays(rows,2026,9,str).days[30].kind,'on','31 octombrie');
  eq(A.monthDays(rows,2026,10).days[4].kind,'on','fără regulă pentru forță, orice set e antrenament');
  eq(A.monthDays([],2027,1).days.length,28,'februarie 2027');eq(A.monthDays(null,2026,10).count,0,'fără rânduri');
  eq(A.monthDays([],2026,5).offset,0,'1 iunie 2026 e luni');
})();

// ═══ v148 — Rezumate: ce vine și când, cifrele perioadei, vorba antrenorului, comparațiile ═══
(function(){
  console.log('\n── Rezumate: ce e gata și ce urmează ──');
  var iso=function(d){return d?d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'):null;};
  var keys=function(l){return l.map(function(x){return x.key;}).join(',');};
  var str=function(n){return n!=='Pași';};
  eq(iso(A.addMonths(A.parseRo('19.10.2026'),3)),'2027-01-19','trei luni de la 19 octombrie');
  eq(iso(A.addMonths(A.parseRo('30.11.2026'),3)),'2027-02-28','sfârșit de lună: 30 noiembrie + 3 luni = 28 februarie');
  eq(iso(A.addMonths(A.parseRo('31.01.2028'),1)),'2028-02-29','an bisect');
  eq(iso(A.addMonths(A.parseRo('19.10.2026'),12)),'2027-10-19','un an');
  var rows=[set('19.10.2026','Ramat',20,10),set('21.10.2026','Ramat',20,10),set('03.11.2026','Ramat',22,10),set('24.11.2026','Ramat',22,10),
    set('01.12.2026','Ramat',24,8),set('05.11.2026','Pași',0,8000),{type:'rating',date:'10.09.2026',exercise:'energy',note:'7'},set('xx','Ramat',1,1)];
  var L=A.summaryList(rows,A.parseRo('02.12.2026'),str);
  eq(iso(L.first),'2026-10-19','primul antrenament de forță');
  eq(keys(L.ready),'2026-11,2026-10','gata: noiembrie și octombrie, cea nouă prima');
  eq(L.ready[0].kind,'month','e rezumat de lună');eq(iso(L.ready[0].from),'2026-11-01','de la întâi');eq(iso(L.ready[0].to),'2026-12-01','până la întâi ale lunii următoare');
  eq(iso(L.ready[0].due),'2026-12-01','vine pe întâi decembrie');
  eq(keys(L.next),'2026-12,p3,p6,p12','urmează: decembrie, apoi trei luni, șase luni, un an');
  eq(iso(L.next[0].due),'2027-01-01','decembrie vine pe 1 ianuarie');eq(iso(L.next[1].due),'2027-01-19','trei luni: 19 ianuarie');
  eq(iso(L.next[2].due),'2027-04-19','șase luni: 19 aprilie');eq(iso(L.next[3].due),'2027-10-19','un an: 19 octombrie');
  eq(L.next[1].months,3,'perioada își știe lunile');eq(iso(L.next[1].from),'2026-10-19','și începe la primul antrenament');
  L=A.summaryList(rows,A.parseRo('30.11.2026'),str);
  eq(keys(L.ready),'2026-10','pe 30 noiembrie, noiembrie încă nu e gata');eq(L.next[0].key,'2026-11','ci urmează');
  L=A.summaryList(rows,A.parseRo('01.12.2026'),str);eq(L.ready[0].key,'2026-11','pe întâi e gata');
  L=A.summaryList(rows.filter(function(r){return r.date!=='01.12.2026';}),A.parseRo('02.12.2026'),str);
  eq(keys(L.next),'p3,p6,p12','luna în care încă n-ai venit nu promite rezumat');
  L=A.summaryList([set('19.10.2026','Ramat',20,10),set('05.01.2027','Ramat',20,10)],A.parseRo('20.01.2027'),str);
  eq(keys(L.ready),'p3,2026-10','luna fără niciun antrenament nu are rezumat; trei luni au venit pe 19 ianuarie');
  eq(keys(L.next),'2027-01,p6,p12','ianuarie urmează');
  L=A.summaryList([set('01.10.2026','Ramat',20,10),set('05.12.2026','Ramat',20,10)],A.parseRo('01.01.2027'),str);
  eq(keys(L.ready),'p3,2026-12,2026-10','în aceeași zi: perioada înaintea lunii');
  L=A.summaryList([set('19.10.2024','Ramat',20,10)],A.parseRo('02.12.2026'),str);
  eq(keys(L.ready),'p24,p12,p6,p3,2024-10','după doi ani: toate perioadele trecute');eq(keys(L.next),'p36','și doar anul următor');
  L=A.summaryList([set('05.11.2026','Pași',0,8000)],A.parseRo('02.12.2026'),str);
  eq(L.first,null,'doar pași: nimic');eq(L.ready.length+L.next.length,0,'niciun rezumat');
  eq(A.summaryList(null,A.parseRo('02.12.2026')).ready.length,0,'fără rânduri');
  eq(A.summaryList([set('05.12.2026','Ramat',20,10)],A.parseRo('02.12.2026'),str).first,null,'rândurile din viitor nu se numără');

  console.log('\n── Rezumate: anunțul ──');
  L=A.summaryList(rows,A.parseRo('02.12.2026'),str);
  eq(A.summaryFresh(L,{},A.parseRo('02.12.2026')).key,'2026-11','necitit și venit ieri: se anunță');
  eq(A.summaryFresh(L,{'2026-11':'2026-12-02'},A.parseRo('02.12.2026')),null,'citit: nu se mai anunță; octombrie e prea vechi');
  eq(A.summaryFresh(L,{},A.parseRo('14.12.2026')).key,'2026-11','în a paisprezecea zi încă se anunță');
  L=A.summaryList(rows,A.parseRo('15.12.2026'),str);
  eq(A.summaryFresh(L,{},A.parseRo('15.12.2026')),null,'după 14 zile anunțul dispare singur');
  eq(A.summaryFresh(L,{},A.parseRo('15.12.2026'),60).key,'2026-11','termenul se poate schimba');
  L=A.summaryList([set('01.10.2026','Ramat',20,10),set('05.12.2026','Ramat',20,10)],A.parseRo('03.01.2027'),str);
  eq(A.summaryFresh(L,{},A.parseRo('03.01.2027')).key,'p3','două venite odată: întâi perioada');
  eq(A.summaryFresh(L,{p3:1},A.parseRo('03.01.2027')).key,'2026-12','apoi luna');
  eq(A.summaryFresh(null,null,A.parseRo('03.01.2027')),null,'fără listă');

  console.log('\n── Rezumate: cifrele unei luni ──');
  var T=function(d,h,mi){var p=A.parseRo(d);return new Date(p.getFullYear(),p.getMonth(),p.getDate(),h,mi).getTime();};
  var W=function(d,ex,kg,reps,n,extra){var r=set(d,ex,kg,reps,n);for(var k in (extra||{}))r[k]=extra[k];return r;};
  var nov=[
    W('02.11.2026','Ramat',20,10,1,{sts:T('02.11.2026',18,0)}),W('02.11.2026','Ramat',20,10,2,{sts:T('02.11.2026',18,5)}),W('02.11.2026','Genuflexiuni',0,12,1,{sts:T('02.11.2026',18,40)}),
    W('03.11.2026','Ramat',20,11,1,{ts:T('03.11.2026',7,0)}),W('03.11.2026','Ramat',20,11,2,{ts:T('05.11.2026',22,0)}),
    W('09.11.2026','Ramat',22,10,1,{note:'PR:weight',sts:T('09.11.2026',18,0)}),W('09.11.2026','Ramat',22,9,2,{note:'PR:weight',sts:T('09.11.2026',18,3)}),
    W('16.11.2026','Ramat',24,8,1,{note:'PR:weight'}),W('16.11.2026','Genuflexiuni',0,15,1,{note:'PR:reps'}),
    W('17.11.2026','Împins',30,8,1),W('23.11.2026','Împins',30,8,1,{dl:1}),W('23.11.2026','Pași',0,9000,1),
    W('30.11.2026','Ramat',24,9,1),W('31.10.2026','Ramat',99,99,1,{note:'PR:weight'}),W('01.12.2026','Ramat',99,99,1)
  ];
  var sess={Ramat:[{t:A.parseRo('31.10.2026'),kg:10,reps:10},{t:A.parseRo('02.11.2026'),kg:20,reps:10},{t:A.parseRo('09.11.2026'),kg:22,reps:10},{t:A.parseRo('30.11.2026'),kg:24,reps:9},{t:A.parseRo('01.12.2026'),kg:40,reps:10}],
    Genuflexiuni:[{t:A.parseRo('16.11.2026'),kg:0,reps:15},{t:A.parseRo('02.11.2026'),kg:0,reps:12}],
    'Împins':[{t:A.parseRo('17.11.2026'),kg:30,reps:8},{t:A.parseRo('24.11.2026'),kg:30,reps:8}],
    Izolat:[{t:A.parseRo('17.11.2026'),kg:8,reps:12}],'Pași':[{t:A.parseRo('02.11.2026'),kg:0,reps:5000},{t:A.parseRo('23.11.2026'),kg:0,reps:9000}]};
  var meas=[{date:'20.10.2026',weight:80,waist:89},{date:'03.11.2026',weight:79.6,waist:88},{date:'17.11.2026',weight:79},{date:'28.11.2026',weight:78.4,waist:86},{date:'02.12.2026',weight:70,waist:70}];
  var s=A.periodSummary(nov,A.parseRo('01.11.2026'),A.parseRo('01.12.2026'),{isStrength:str,defMin:50,sessions:sess,meas:meas,first:A.parseRo('31.10.2026')});
  eq(s.days,7,'șapte zile cu antrenament de forță (cea doar cu pași nu se numără, nici octombrie, nici decembrie)');
  eq(s.sets,12,'douăsprezece seturi');eq(s.reps,121,'repetările, toate');
  eq(s.kg,20*10*2+20*11*2+22*10+22*9+24*8+30*8+30*8+24*9,'totalul ridicat: kilograme × repetări');
  eq(s.minutes,45+50+50+50+50+50+50,'minutele: 40 + 5 în ziua cu ore bune, altfel cele din plan (un set corectat a doua zi nu lungește antrenamentul; trei minute nu sunt un antrenament)');
  eq(s.wd.join(','),'5,2,0,0,0,0,0','pe zilele săptămânii');eq(s.byMonth.length,1,'o singură lună');eq(s.byMonth[0].m+':'+s.byMonth[0].days,'10:7','noiembrie, șapte zile');
  var q=A.periodSummary(nov,A.parseRo('31.10.2026'),A.parseRo('02.12.2026'),{isStrength:str});eq(q.byMonth.map(function(x){return x.y+'-'+x.m+':'+x.days;}).join(','),'2026-9:1,2026-10:7,2026-11:1','pe luni, în ordine, doar zilele din perioadă');
eq(s.top.join(','),'0','cel mai des: lunea');
  eq(s.records.count,3,'trei recorduri (două seturi din aceeași zi = unul)');eq(s.records.list.length,2,'la două exerciții');
  eq(s.records.list[0].name,'Ramat','cele mai noi primele; la aceeași zi, cel mai greu');eq(s.records.list[0].kg,24,'ultimul record la ramat');
  eq(s.records.list[1].reps,15,'recordul de repetări');
  eq(s.jump.name,'Genuflexiuni','cel mai mare salt, în procente: de la 12 la 15 repetări');eq(s.jump.a.reps,12,'de la');eq(s.jump.z.reps,15,'la');
  near(s.jump.pct,0.25,0.001,'un sfert în plus');eq(s.jump.pts.length,2,'punctele graficului, în ordine');
  eq(s.tracked,3,'trei exerciții cu măcar două antrenamente în lună');eq(s.ups,2,'două urcă');
  eq(s.weight.a.v,79.6,'greutatea: prima din lună');eq(s.weight.z.v,78.4,'ultima din lună');eq(s.weight.d,-1.2,'diferența');
  eq(s.waist.a.v,88,'talia la fel');eq(s.waist.d,-2,'doi centimetri');
  eq(s.first,false,'nu e prima lună: ai început în octombrie');
  eq(A.summaryVerdict(s,{kind:'month'}),'up','urci la cele mai multe: „ai urcat”');
  var s2=A.periodSummary(nov,A.parseRo('01.11.2026'),A.parseRo('01.12.2026'),{isStrength:str,sessions:{Ramat:sess.Ramat.slice(1,4)},meas:[{date:'20.10.2026',weight:80},{date:'17.11.2026',weight:79}],first:A.parseRo('02.11.2026')});
  eq(s2.jump.name,'Ramat','un singur exercițiu urmărit');eq(s2.weight.a.v,80,'o singură cântărire în lună: pornim de la cea dinainte, dacă e aproape');eq(s2.weight.d,-1,'un kilogram');
  eq(s2.waist,null,'fără talie');eq(s2.first,true,'prima lună');eq(A.summaryVerdict(s2,{kind:'month'}),'first','prima lună: „ai învățat mișcările”');
  eq(s2.minutes,45+45*6,'fără minute în plan: 45');
  s2=A.periodSummary(nov,A.parseRo('01.11.2026'),A.parseRo('01.12.2026'),{meas:[{date:'01.08.2026',weight:85},{date:'17.11.2026',weight:79}]});
  eq(s2.weight.a,null,'cântărirea de acum trei luni nu e început de lună');eq(s2.weight.d,null,'deci nicio diferență');eq(s2.weight.z.v,79,'doar cifra de acum');
  eq(s2.sets,13,'fără regulă pentru forță, și pașii se numără');eq(s2.jump,null,'fără antrenamente pe exerciții: niciun salt');
  s2=A.periodSummary(nov,A.parseRo('01.11.2026'),A.parseRo('01.12.2026'),{meas:[{date:'17.11.2026',weight:79},{date:'17.11.2026',weight:78.8}]});
  eq(s2.weight.a,null,'două cântăriri în aceeași zi nu sunt un drum');
  var e=A.periodSummary([],A.parseRo('01.11.2026'),A.parseRo('01.12.2026'),{});
  eq(e.days,0,'lună goală');eq(e.kg,0,'nimic ridicat');eq(e.top.length,0,'nicio zi preferată');eq(e.records.count,0,'niciun record');eq(e.weight,null,'nicio cântărire');
  eq(A.periodSummary(null,A.parseRo('01.11.2026'),A.parseRo('01.12.2026')).minutes,0,'fără rânduri');
  var tie=A.periodSummary([set('02.11.2026','a',1,1),set('09.11.2026','a',1,1),set('03.11.2026','a',1,1),set('10.11.2026','a',1,1)],A.parseRo('01.11.2026'),A.parseRo('01.12.2026'),{});
  eq(tie.top.join(','),'0,1','două zile la egalitate: lunea și marțea');
  tie=A.periodSummary([set('02.11.2026','a',1,1),set('03.11.2026','a',1,1),set('04.11.2026','a',1,1)],A.parseRo('01.11.2026'),A.parseRo('01.12.2026'),{});
  eq(tie.top.length,0,'câte o dată în fiecare zi: nicio zi preferată');

  console.log('\n── Rezumate: vorba antrenorului ──');
  eq(A.summaryVerdict({days:3,jump:{},ups:2,tracked:2},{kind:'month'}),'quiet','sub patru antrenamente: lună liniștită');
  eq(A.summaryVerdict({days:8,jump:null,ups:0,tracked:3},{kind:'month'}),'flat','nimic nu urcă: „ai ținut ce ai câștigat”');
  eq(A.summaryVerdict({days:8,jump:{},ups:1,tracked:4},{kind:'month'}),'ok','urci doar la unul din patru: lună bună, fără laude mari');
  eq(A.summaryVerdict({days:8,jump:null,ups:0,tracked:0},{kind:'month'}),'ok','nimic de comparat');
  eq(A.summaryVerdict({days:2,first:true},{kind:'month'}),'start','prima lună, cu puține antrenamente: „ai pornit”');eq(A.summaryVerdict({days:4,first:true,jump:{},ups:1,tracked:1},{kind:'month'}),'first','prima lună bate restul');
  eq(A.summaryVerdict({},{kind:'period',months:3}),'p3','trei luni');eq(A.summaryVerdict({},{kind:'period',months:6}),'p6','șase luni');
  eq(A.summaryVerdict({},{kind:'period',months:12}),'p12','un an');eq(A.summaryVerdict({},{kind:'period',months:36}),'py','anii următori');
  eq(A.summaryVerdict(null,null),'ok','fără date');

  console.log('\n── Rezumate: cu ce se compară totalul ridicat ──');
  var ck=function(l){return l.map(function(x){return x.k+':'+x.n;}).join(',');},ks=function(l){return l.map(function(x){return x.k;});};
  assert(A.LIFT_COMPS.length>=30&&A.LIFT_COMPS.length<=50,'între 30 și 50 de comparații ('+A.LIFT_COMPS.length+')');
  var seenK={};A.LIFT_COMPS.forEach(function(x,i){assert(!seenK[x.k],'cheie unică: '+x.k);seenK[x.k]=1;if(i)assert(x.kg>=A.LIFT_COMPS[i-1].kg,'lista e în ordinea greutății: '+x.k);});
  // fiecare rezumat: cel mult 5, toate „cam cât" cu cel mult 20 % greșeală, fără repetări
  [160,500,1000,5000,10000,20000,38400,60000,100000,150000,240000,420000,1e6,3e6,1e7].forEach(function(kg){
    for(var q=0;q<6;q++){
      var l=A.liftComparisons(kg,'2026-0'+(q+1)),u={};
      assert(l.length>=1&&l.length<=5,kg+' kg: între 1 și 5 comparații ('+l.length+')');
      l.forEach(function(c){assert(!u[c.k],kg+' kg: fără dubluri');u[c.k]=1;assert(c.n>=1&&c.n<=40,'între 1 și 40 de desene');assert(Math.abs(kg-c.n*c.kg)<=0.2*c.n*c.kg+1e-9,kg+' kg ≈ '+c.n+' × '+c.k);});
    }
  });
  // două rezumate vecine (luni la rând) nu repetă nicio comparație, pe totalurile obișnuite ale unei luni
  [5000,10000,20000,38400,60000,100000,150000,240000].forEach(function(kg){
    ['2026-01','2026-06','2026-11','2026-12'].forEach(function(k){
      var y=+k.slice(0,4),m=+k.slice(5),nk=m===12?(y+1)+'-01':y+'-'+('0'+(m+1)).slice(-2);
      var a1=ks(A.liftComparisons(kg,k)),a2=ks(A.liftComparisons(kg,nk));
      eq(a1.filter(function(x){return a2.indexOf(x)>=0;}).length,0,kg+' kg: '+k+' și '+nk+' au alte comparații');
    });
  });
  eq(A.liftSeq('2026-12')-A.liftSeq('2026-11'),1,'lunile la rând: numere la rând');eq(A.liftSeq('2027-01')-A.liftSeq('2026-12'),1,'și peste an');
  eq(A.liftSeq('p6')-A.liftSeq('p3'),1,'trei luni → șase luni: rezumate vecine');
  eq(ck(A.liftComparisons(38400,'2026-11')),ck(A.liftComparisons(38400,'2026-11')),'același rezumat → aceleași comparații (nu se schimbă la redeschidere)');
  eq(ck(A.liftComparisons(500,'x')),'babyel:5,moto:3,gorilla:3,sumo:3,polar:1','500 kg: pui de elefant, motociclete, gorile, luptători de sumo, un urs polar');
  var l384=A.liftComparisons(38400,'2026-10');l384.forEach(function(c){assert(Math.abs(l384[0].n-6)<=Math.abs(c.n-6),'38.400 kg: prima e cea mai grăitoare ('+l384[0].k+':'+l384[0].n+')');});
  eq(ck(A.liftComparisons(38400,'2026-10')).indexOf('car:'),-1,'nu „32 de mașini mici" când sunt destule mai potrivite');
  eq(A.liftComparisons(70).length,0,'70 kg: niciuna nu se potrivește');eq(ck(A.liftComparisons(90)),'babyel:1','90 kg: un pui de elefant nou-născut');eq(A.liftComparisons(0).length,0,'zero');eq(A.liftComparisons(null).length,0,'nimic');
  eq(A.liftComparisons(500000000).length,0,'peste orice comparație: rămâne cifra');
  A.LIFT_COMPS.forEach(function(x){assert(x.kg>0&&typeof x.k==='string','comparația '+x.k+' are greutate');});
})();


// ═══ v149 — Nutriție ușoară: reperele, zilele de cântar, drumul greutății ═══
(function(){
  console.log('\n── Nutriție: reperele ──');
  eq(A.protPortions(160),5,'160 g de proteină = cinci porții cât palma');eq(A.protPortions(150),5,'150 g tot cinci');eq(A.protPortions(96),3,'96 g = trei');
  eq(A.protPortions(40),2,'niciodată sub două');eq(A.protPortions(400),8,'nici peste opt');eq(A.protPortions(0),0,'fără țintă, fără porții');eq(A.protPortions('x'),0,'text');
  eq(A.waterGlasses(2.9),9,'2,9 litri pe zi = nouă pahare băute');eq(A.waterGlasses(2.1),7,'2,1 litri = șapte');eq(A.waterGlasses(1.5),6,'cel puțin șase');
  eq(A.navyBF(90,38,178,'N'),null,'fără sex biologic, procentul de grăsime nu se estimează');assert(A.navyBF(90,38,178,'M')>0,'cu el, da');
  eq(A.waterGlasses(4.5),12,'cel mult douăsprezece');eq(A.waterGlasses(null),8,'fără calcul: opt');

  console.log('\n── Nutriție: zilele de cântar ──');
  eq(A.scaleDays(undefined).join(','),'0,4','nealese încă: luni și vineri');eq(A.scaleDays(null).join(','),'0,4','la fel');
  eq(A.scaleDays([5,2,2,'1',9,-1]).join(','),'1,2,5','curate, fără dubluri, în ordine');eq(A.scaleDays([]).length,0,'niciuna e o alegere');
  eq(A.scaleNext([0,4],2),4,'miercuri: următoarea e vineri');eq(A.scaleNext([0,4],4),0,'vineri, după cântar: luni');eq(A.scaleNext([0,4],6),0,'duminică: luni');
  eq(A.scaleNext([3],3),3,'o singură zi: aceeași, peste o săptămână');eq(A.scaleNext([],3),null,'nicio zi aleasă');eq(A.scaleNext(undefined,5),0,'cu zilele implicite');

  console.log('\n── Nutriție: drumul greutății ──');
  var P=function(l){return l.map(function(x){return {date:x[0],weight:x[1]};});},REFN=A.parseRo('02.12.2026');
  var p=A.weightPath(P([['05.11.2026',79.6],['09.11.2026',79.4],['12.11.2026',79.5],['16.11.2026',79.1],['19.11.2026',79.0],['23.11.2026',78.9],['26.11.2026',78.6],['30.11.2026',78.4],['01.10.2026',85]]),REFN);
  eq(p.n,8,'opt cântăriri în ultimele 28 de zile (cea din octombrie nu intră)');eq(p.a.v,79.6,'prima');eq(p.z.v,78.4,'ultima');eq(p.span,25,'pe 25 de zile');
  near(p.perWeek,-0.33,0.03,'scade cam o treime de kilogram pe săptămână');eq(p.dir,-1,'în jos');eq(p.enough,true,'destule ca să spun ceva');
  p=A.weightPath(P([['20.11.2026',80],['30.11.2026',80.05],['25.11.2026',79.95]]),REFN);eq(p.dir,0,'stă pe loc');eq(p.enough,true,'trei cântăriri pe zece zile ajung');
  p=A.weightPath(P([['20.11.2026',80],['30.11.2026',80.6],['25.11.2026',80.3]]),REFN);eq(p.dir,1,'urcă');near(p.perWeek,0.42,0.02,'cam 0,4 kg pe săptămână');
  p=A.weightPath(P([['28.11.2026',80],['30.11.2026',79]]),REFN);eq(p.enough,false,'două cântăriri: încă nu spun nimic');eq(p.n,2,'dar le știu');eq(p.perWeek,null,'fără ritm');
  p=A.weightPath(P([['28.11.2026',80],['29.11.2026',79.8],['30.11.2026',79.9]]),REFN);eq(p.enough,false,'trei zile la rând nu sunt un drum');
  p=A.weightPath(P([['30.11.2026',80],['30.11.2026',79.5],['05.12.2026',70],['xx',70],['29.11.2026',0]]),REFN);eq(p.n,1,'aceeași zi o dată, viitorul și greșelile nu intră');eq(p.z.v,79.5,'ultima din zi');
  eq(A.weightPath([],REFN).n,0,'nimic');eq(A.weightPath(null,REFN).enough,false,'fără listă');
  eq(A.weightPath(P([['05.11.2026',79.6],['20.11.2026',79],['30.11.2026',78.4]]),REFN,14).n,2,'fereastra se poate scurta');

  console.log('\n── Nutriție: ce spune antrenorul despre greutate ──');
  var up={n:5,enough:true,dir:1,perWeek:0.3},dn={n:5,enough:true,dir:-1,perWeek:-0.4},st={n:5,enough:true,dir:0,perWeek:0.02},V=function(pp,g,ad){var r=A.weightVerdict(pp,g,ad);return r.code+'/'+r.ask;};
  eq(V({n:0},'masa'),'none/null','nicio cântărire');eq(V(null,'masa'),'none/null','fără drum');eq(V({n:2,enough:false},'slabit',{dir:1}),'few/null','prea puține: nu propun nimic');
  eq(V(up,'masa',null),'masa_ok/null','masă musculară și urci: bine');eq(V(st,'masa',null),'masa_more/null','stai pe loc: ar trebui să urce');eq(V(dn,'masa',{dir:1}),'masa_more/more','scazi: o gustare în plus');
  eq(V(up,'masa',{dir:1}),'masa_more/more','urci prea încet: tot o gustare în plus');eq(V(up,'masa',{dir:-1}),'masa_fast/less','urci prea repede: una mai puțin');eq(V(up,'masa',{dir:0}),'masa_ok/null','în zona bună');
  eq(V(dn,'slabit',null),'slab_ok/null','slăbit și scazi: ritmul bun');eq(V(st,'slabit',{dir:-1}),'slab_less/less','stai pe loc: o gustare mai puțin');eq(V(up,'slabit',null),'slab_less/null','urci, dar fără destule date pentru o propunere');
  eq(V(dn,'slabit',{dir:1}),'slab_fast/more','scazi prea repede: o gustare în plus');eq(V(dn,'slabit',{dir:-1}),'slab_less/less','scazi prea încet');
  eq(V(st,'recomp',{dir:-1}),'fine/null','la recompoziție nu cer mai puțin');eq(V(dn,'recomp',{dir:1}),'fine_fast/more','dar dacă scazi prea repede, spun');eq(V(up,'recomp',null),'fine/null','altfel e în regulă');
  eq(V(dn,undefined,{dir:0}),'fine/null','fără obiectiv: în regulă');
})();

// ═══════════ v150 — Prima pornire ═══════════
(function(){
  console.log('\n── Ziua sărită: cele trei reguli ──');
  // programul standard: L împins, Ma picioare, Mi pauză, J spate, V tot corpul, S–D pauză; marți 01.12.2026 sărită
  var LEG=['Cvadriceps','Fesieri & ischio'],WK=function(done){return [
    {active:true,done:!!done[0],groups:['Piept','Umeri']},{active:true,done:false,groups:LEG},{active:false,done:!!done[2],groups:done[2]||[]},
    {active:true,done:!!done[3],groups:['Spate','Biceps']},{active:true,done:!!done[4],groups:['Piept','Spate','Cvadriceps']},
    {active:false,done:false,groups:[]},{active:false,done:false,groups:[]}];};
  var ST=[{name:'Goblet squat',group:'Cvadriceps'},{name:'Îndreptări românești cu gantere',group:'Fesieri & ischio'}];
  var mp=A.missedPlan({n:'01.12.2026',ref:'02.12.2026',week:WK([1]),missedGroups:LEG,stars:ST});
  eq(mp.kind,'full','miercuri e liberă și joi e spate: toată ziua azi');eq(mp.n,'02.12.2026','chiar azi');
  mp=A.missedPlan({n:'01.12.2026',ref:'02.12.2026',week:WK([1]),missedGroups:LEG,stars:ST,todayTrained:true});
  eq(mp.kind,'full','azi s-a lucrat deja: următoarea zi liberă potrivită');eq(mp.n,'06.12.2026','sâmbăta e lipită de vineri (tot corpul), duminica nu');
  mp=A.missedPlan({n:'01.12.2026',ref:'03.12.2026',week:WK([1,0,0,0,0]),missedGroups:LEG,stars:ST});
  eq(mp.kind,'full','joi: duminica rămâne potrivită');eq(mp.n,'06.12.2026','duminică');
  var W2=WK([1]);W2[6]={active:true,done:false,groups:LEG}; // duminica devine zi de picioare
  mp=A.missedPlan({n:'01.12.2026',ref:'03.12.2026',week:W2,missedGroups:LEG,stars:ST});
  eq(mp.kind,'spread','nicio zi liberă la 48 h de alte picioare: exercițiile de bază se împart');
  eq(mp.adds.length,2,'ambele exerciții de bază');eq(mp.adds[0].n,'03.12.2026','primul azi, joi (spate: alți mușchi)');
  assert(mp.adds.every(function(a){return a.n!=='06.12.2026';}),'nu pe ziua care lucrează deja picioarele');
  // lunea următoare: duminica nu se propune dacă lunea lucrează aceiași mușchi
  mp=A.missedPlan({n:'01.12.2026',ref:'02.12.2026',week:WK([1]),missedGroups:LEG,stars:ST,todayTrained:true,next:{active:true,groups:['Piept','Umeri']}});
  eq(mp.n,'06.12.2026','lunea următoare e piept: duminica rămâne');
  mp=A.missedPlan({n:'01.12.2026',ref:'02.12.2026',week:WK([1]),missedGroups:LEG,stars:ST,todayTrained:true,next:{active:true,groups:['Cvadriceps','Piept']}});
  eq(mp.kind,'spread','lunea următoare lucrează și picioarele: fără duminică, exercițiile de bază se împart');
  mp=A.missedPlan({n:'01.12.2026',ref:'02.12.2026',week:WK([1]),missedGroups:LEG,stars:ST,todayTrained:true,next:{active:false,groups:['Cvadriceps']}});
  eq(mp.n,'06.12.2026','lunea următoare e liberă: duminica rămâne');
  mp=A.missedPlan({n:'01.12.2026',ref:'02.12.2026',week:WK([1]),missedGroups:LEG,stars:ST,deload:true});
  eq(mp.kind,'skip','săptămâna de descărcare: mergi mai departe');eq(mp.why,'deload','motivul');
  var W3=WK([1,0,0,1,1]);W3[5]={active:true,done:false,groups:LEG};W3[6]={active:true,done:false,groups:['Spate']};
  mp=A.missedPlan({n:'01.12.2026',ref:'06.12.2026',week:W3,missedGroups:LEG,stars:ST,todayTrained:true});
  eq(mp.kind,'skip','duminică, după antrenament: săptămâna s-a încheiat');eq(mp.why,'end','motivul');
  var W4=WK([1]);W4[2]={active:true,done:false,groups:['Umeri']};W4[5]={active:true,done:false,groups:['Biceps']};W4[6]={active:true,done:false,groups:LEG};
  mp=A.missedPlan({n:'01.12.2026',ref:'02.12.2026',week:W4,missedGroups:LEG,stars:ST.concat([{name:'Hip thrust',group:'Fesieri & ischio'},{name:'Leg press',group:'Cvadriceps'},{name:'Lunges',group:'Cvadriceps'}]),has:{}});
  var per={};mp.adds.forEach(function(a){per[a.n]=(per[a.n]||0)+1;});
  assert(Object.keys(per).every(function(k){return per[k]<=2;}),'cel mult două exerciții adăugate pe zi');
  mp=A.missedPlan({n:'01.12.2026',ref:'03.12.2026',week:W2,missedGroups:LEG,stars:[{name:'Goblet squat',group:'Cvadriceps'}],has:{}});
  eq(mp.adds[0].n,'03.12.2026','zilele cu alți mușchi au întâietate');
  mp=A.missedPlan({n:'01.12.2026',ref:'03.12.2026',week:W2,missedGroups:LEG,stars:[{name:'Goblet squat',group:'Cvadriceps'}],has:{20790:{'Goblet squat':1}}});
  eq(mp.adds.length,1,'un exercițiu deja în zi nu se dublează');
  mp=A.missedPlan({});eq(mp.kind,'skip','fără date: nimic de făcut');

  console.log('\n── Antrenamentul mutat în altă zi a săptămânii ──');
  var PL=['luni','marti','miercuri','joi','vineri','sambata','sambata'],TR=function(k){return k!=='miercuri'&&k!=='sambata';};
  var mv=A.weekMoves(PL,['luni',null,'marti',null,null,null,null],TR);
  eq(mv.from[1],2,'marțea făcută miercuri');eq(mv.to[2],1,'miercuri a ținut locul marții');eq(Object.keys(mv.from).length,1,'doar o mutare');
  mv=A.weekMoves(PL,['luni','marti',null,null,null,null,null],TR);eq(Object.keys(mv.from).length,0,'fiecare la ziua lui: nimic mutat');
  mv=A.weekMoves(PL,['luni','marti','marti',null,null,null,null],TR);eq(Object.keys(mv.from).length,0,'marțea făcută și marți: a doua oară nu e o mutare');
  mv=A.weekMoves(PL,['luni',null,null,null,null,'joi',null],TR);eq(mv.from[3],5,'joia făcută sâmbătă');
  mv=A.weekMoves(PL,[null,'luni',null,null,null,null,null],TR);eq(mv.from[0],1,'lunea făcută marți');eq(mv.from[1],undefined,'marțea rămâne a ei');
  mv=A.weekMoves(PL,[null,null,'vineri',null,null,null,null],TR);eq(mv.from[4],2,'vinerea făcută mai devreme, miercuri');
  mv=A.weekMoves(PL,['luni',null,'sambata',null,null,null,null],TR);eq(Object.keys(mv.from).length,0,'mișcarea ușoară nu e un antrenament mutat');
  mv=A.weekMoves(PL,[null,null,'luni',null,null,'luni',null],TR);eq(mv.from[0],2,'prima recuperare ia ziua');eq(mv.to[5],undefined,'a doua nu mai găsește zi');
  mv=A.weekMoves(null,null);eq(Object.keys(mv.from).length,0,'fără date: nimic');

  console.log('\n── Prima pornire: profilul din răspunsuri ──');
  var G=require('./generator.js');
  var p=A.startProfile({goal:'masa',equipment:'home_min',hasBara:true,days:[4,0,2,2,'x',9],experience:'intermediar'},{});
  eq(p.goal,'masa','obiectivul ales');eq(p.equipment,'home_min','echipamentul ales');eq(p.hasBara,true,'bara');eq(p.days,3,'trei zile');eq(p.dayList.join(','),'0,2,4','zilele, curate și în ordine');
  eq(p.experience,'intermediar','nivelul');eq(p.sex,'N','fără date de corp: sexul nespus');eq(p.age,30,'vârstă de mijloc');eq(p.height,170,'înălțime de mijloc');eq(p.weight,70,'greutate de mijloc');
  eq(p.bodySet,0,'Nutriția le va cere');eq(p.emphasis,'echilibrat','accent obișnuit');eq(p.morningRoutine,true,'cu rutina de dimineață');
  p=A.startProfile({goal:'slabit',equipment:'gym',hasBara:true,days:[0,1,3,4],experience:'incepator'},{sex:'F',age:'29',height:'164',weight:61.5,emphasis:'glute',morningRoutine:false,name:'Ana'});
  eq(p.sex,'F','datele de corp vechi rămân');eq(p.age,29,'vârsta veche');eq(p.height,164,'înălțimea veche');eq(p.weight,61.5,'greutatea veche');eq(p.bodySet,1,'nu se mai cer');
  eq(p.emphasis,'glute','accentul vechi rămâne');eq(p.morningRoutine,false,'alegerea despre dimineață rămâne');eq(p.hasBara,false,'bara se întreabă doar la gantere și bancă');eq(p.name,undefined,'numele nu e treaba profilului de plan');
  p=A.startProfile({goal:'recomp',equipment:'bodyweight',days:[1,5]},{sex:'M',age:38,height:178});
  eq(p.bodySet,0,'fără greutate: datele se cer');eq(p.sex,'N','și nu se amestecă jumătăți');eq(p.experience,'incepator','fără nivel: începător');
  p=A.startProfile({goal:'recomp',equipment:'gym',days:[0,2]},{sex:'M',age:38,height:178,weight:80,bodySet:0});eq(p.bodySet,0,'date puse de formă data trecută: tot de cerut');eq(p.weight,70,'și tot cele de mijloc');
  p=A.startProfile({goal:'altceva',equipment:'nimic',days:null},null);eq(p.goal,'recomp','obiectiv necunoscut: tonifiere');eq(p.equipment,'bodyweight','echipament necunoscut: doar corpul');eq(p.days,0,'fără zile');
  p=A.startProfile({goal:'masa',equipment:'gym',days:[0,2]},{sex:'M',age:12,height:178,weight:80});eq(p.bodySet,0,'vârstă în afara limitelor: se cer din nou');

  console.log('\n── Prima pornire: câte zile ──');
  eq(A.startDaysCheck(1,[2,3,4]),'few','o zi e prea puțin');eq(A.startDaysCheck(0,[2,3,4,5,6]),'few','niciuna');eq(A.startDaysCheck(4,[2,3,4]),'ok','patru, doar cu corpul');
  eq(A.startDaysCheck(5,[2,3,4]),'many','cinci, doar cu corpul: prea multe');eq(A.startDaysCheck(6,[2,3,4,5,6]),'ok','șase la sală');eq(A.startDaysCheck(7,[2,3,4,5,6]),'many','șapte: fără pauză');
  eq(A.startDaysCheck(3),'ok','fără listă: 2 până la 6');eq(A.startDaysCheck('x',[2,3]),'few','ceva ce nu e număr');

  console.log('\n── Prima pornire: generatorul primește orice combinație de răspunsuri ──');
  var bad=0,n=0,noBody=0;
  A.GOALS.forEach(function(goal){['bodyweight','home_min','gym'].forEach(function(eqp){[false,true].forEach(function(bara){['incepator','intermediar'].forEach(function(exp){
    G.allowedDays(eqp).forEach(function(cnt){
      [{},{sex:'F',age:41,height:160,weight:58},{sex:'M',age:38,height:178}].forEach(function(old){
        var days=[0,1,2,3,4,5,6].slice(0,cnt),pr=A.startProfile({goal:goal,equipment:eqp,hasBara:bara,days:days,experience:exp},old);
        if(A.startDaysCheck(pr.days,G.allowedDays(eqp))!=='ok'){bad++;return;}
        var res=G.generateProgram({sex:pr.sex,age:pr.age,height:pr.height,weight:pr.weight,experience:pr.experience,equipment:pr.equipment,hasBara:pr.hasBara,days:pr.days,goal:pr.goal,emphasis:pr.emphasis,morningRoutine:pr.morningRoutine});
        n++;if(!res||res.errors)bad++;
        else{var work=res.schedule.filter(function(k){var d=res.exercises[k];return d&&d.list&&d.list.some(function(e){return e.star;});}).length;if(work!==cnt)bad++;}
        if(pr.bodySet===0)noBody++;
      });
    });
  });});});});
  eq(bad,0,'nicio combinație respinsă, iar antrenamentele sunt câte zile s-au ales');eq(n,A.GOALS.length*(3+5+5)*2*2*3,'toate combinațiile încercate ('+n+')');
  assert(noBody>0&&noBody<n,'unele cu date de corp de cerut, altele cu cele vechi');
})();

// ── Graficele: pauzele, media, săptămânile, liniile lunilor, perioadele
console.log('▸ Graficele');
(function(){
  var P=function(d,v){return {t:A.parseRo(d),v:v,x:'k'};};
  var w=[P('06.10.2026',1),P('13.10.2026',2),P('20.10.2026',3),P('27.10.2026',4),P('17.11.2026',5),P('01.12.2026',6)];
  var g=A.chartGaps(w);
  eq(g.length,6,'o valoare pe punct');eq(g[0],false,'primul punct nu are pauză');
  eq(g[4],true,'trei săptămâni după un ritm săptămânal = pauză');eq(g[5],false,'două săptămâni (sub 2,5 × o săptămână) nu e pauză');
  eq(A.chartGaps([P('01.10.2026',1),P('03.10.2026',1),P('11.10.2026',1)])[2],false,'opt zile nu sunt pauză (pragul de jos e 10)');
  eq(A.chartGaps([P('01.10.2026',1),P('03.10.2026',1),P('05.10.2026',1),P('20.10.2026',1)])[3],true,'15 zile după cântăriri la două zile = pauză');
  eq(A.chartGaps([]).length,0,'fără puncte, fără pauze');
  var r=A.rollingMean([P('01.11.2026',80),P('03.11.2026',81),P('07.11.2026',79),P('08.11.2026',78)],7);
  near(r[0],80,0.001,'media primului punct e chiar el');near(r[2],80,0.001,'în fereastra de 7 zile intră 1, 3 și 7 noiembrie');
  near(r[3],(81+79+78)/3,0.001,'pe 8 noiembrie iese 1 noiembrie din fereastră');
  var wk=A.weeklyPoints([P('02.11.2026',10),P('04.11.2026',12),P('06.11.2026',11),P('10.11.2026',9)],'max');
  eq(wk.length,2,'două săptămâni');eq(wk[0].v,12,'cel mai bun din săptămână');eq(wk[0].x,'k','câmpurile în plus rămân');
  var wm=A.weeklyPoints([P('02.11.2026',80),P('06.11.2026',82),P('10.11.2026',79)],'mean');
  near(wm[0].v,81,0.001,'media săptămânii');eq(A.dayNum(wm[0].t),A.dayNum('06.11.2026'),'ziua ultimului punct din săptămână');eq(wm[0].n,2,'câte puncte au intrat');
  var tk=A.chartTicks(A.parseRo('06.10.2026'),A.parseRo('01.12.2026'));
  eq(tk.length,2,'noiembrie și decembrie');eq(tk[0].t.getMonth(),10,'prima linie: 1 noiembrie');
  var ty=A.chartTicks(A.parseRo('15.11.2025'),A.parseRo('01.12.2026'));
  assert(ty.length<=7,'pe un an, cel mult 7 linii ('+ty.length+')');assert(ty.some(function(x){return x.year;}),'ianuarie e marcat ca an nou');
  eq(A.chartTicks(A.parseRo('02.11.2026'),A.parseRo('20.11.2026')).length,0,'în aceeași lună, nicio linie');
  var D=function(s){return A.parseRo(s);},ref=D('03.12.2026');
  eq(A.chartRanges([D('10.11.2026'),D('20.11.2026'),D('01.12.2026')],ref).join(','),'','totul în ultima lună: fără alegere');
  eq(A.chartRanges([D('01.10.2026'),D('10.11.2026'),D('20.11.2026'),D('01.12.2026')],ref).join(','),'luna,tot','două luni de date: o lună sau tot');
  eq(A.chartRanges([D('01.03.2026'),D('01.10.2026'),D('10.11.2026'),D('20.11.2026'),D('01.12.2026')],ref).join(','),'luna,3luni,tot','date vechi: toate trei');
  eq(A.chartRanges([D('01.03.2026'),D('20.11.2026'),D('01.12.2026')],ref).join(','),'luna,tot','3 luni = luna: nu apare');
  eq(A.chartRanges([D('01.03.2026'),D('01.10.2026'),D('01.12.2026')],ref).join(','),'3luni,tot','un singur punct în ultima lună: doar 3 luni');
})();

// ── v162: barele și discurile ──
(function(){
  console.log('\n— Barele și discurile —');
  var STD=A.PLATES_DEFAULT;
  var l=A.plateLoad(42.5,20,STD);eq(l.per.join('+'),'10+1.25','42,5 pe bara de 20: 10 + 1,25 pe parte');eq(l.exact,true,'42,5 iese exact');
  l=A.plateLoad(34,20,STD);eq(l.exact,false,'34 kg nu iese cu discurile obișnuite');eq(l.kg,32.5,'cel mai aproape în jos: 32,5');
  var n=A.loadableNear(34,20,STD);eq(n.down,32.5,'34 → în jos 32,5');eq(n.up,35,'34 → în sus 35');
  eq(A.loadableNear(34,20,STD.concat([0.5])).down,34,'cu discuri de 0,5: 34 iese');
  var H=[10,5,2.5,1.25,1,0.5];
  eq(A.plateLoad(34.5,7.5,H).exact,true,'34,5 pe bara de 7,5 iese');
  eq(A.plateLoad(34.5,7.5,H).per.join('+'),'10+2.5+1','cele mai puține discuri, cele grele întâi');
  eq(A.plateLoad(15,20,STD).under,true,'sub bara goală');eq(A.plateLoad(20,20,STD).per.length,0,'bara goală: niciun disc');
  eq(A.plateLoad(8,2,[2.5,2,1.25]).exact,false,'8 kg pe mânerul de 2 nu iese fără disc de 1');
  eq(A.plateLoad(8,2,[2.5,2,1.25,1]).per.join('+'),'2+1','8 kg pe mânerul de 2: 2 + 1');
  eq(A.plateLoad(4,0,[2.5,2]).per.join('+'),'2','fără lăcomie: 4 kg = 2 pe parte, nu 2,5 + nimic');
  eq(A.loadableNear(18,20,STD).down,20,'sub bară: bara goală');eq(A.loadableNear(18,20,STD).up,20,'sub bară, în sus: bara goală');
  eq(A.loadStep(42.5,20,STD,1),45,'+ de la 42,5 → 45');eq(A.loadStep(42.5,20,STD,-1),40,'− de la 42,5 → 40');
  eq(A.loadStep(34,20,STD,1),35,'+ de la 34 (nu iese) → 35');eq(A.loadStep(34,20,STD,-1),32.5,'− de la 34 → 32,5');
  eq(A.loadStep(20,20,STD,-1),20,'− de la bara goală rămâne bara');
  eq(A.loadStep(12,2,[5,2.5,1.25,0.5],1),12.5,'ganteră cu discuri de 0,5: din 12 în 12,5');
  // invariant: orice greutate găsită se poate pune exact, iar între down și up nu e alta
  var bad=0;[[20,STD],[7.5,H],[2,[2.5,1.25]],[10,[5,2.5,1.25,0.5]]].forEach(function(c){for(var k=c[0];k<c[0]+90;k+=0.5){var q=A.loadableNear(k,c[0],c[1]);
    if(!A.plateLoad(q.down,c[0],c[1]).exact||(q.up!=null&&!A.plateLoad(q.up,c[0],c[1]).exact)||q.down>k+1e-9||(q.up!=null&&q.up<k-1e-9))bad++;}});
  eq(bad,0,'invariant: greutățile apropiate se pot pune și încadrează ținta');
  var g=A.gearClean(null,'15');eq(g.bars.length,1,'fără setări: o bară');eq(g.bars[0].kg,15,'bara veche (15) e păstrată');eq(g.handle,null,'ganterele: nu știm încă');
  eq(g.plates.join(','),STD.join(','),'discurile obișnuite');
  g=A.gearClean({bars:[{id:'a',name:'Bara mare',kg:20},{id:'ez',name:'Bara EZ',kg:'10'},{id:'x',name:'rea',kg:-3}],handle:2,plates:[0.5,'1.25',1.25,3]},null);
  eq(g.bars.length,2,'bara cu greutate greșită se scoate');eq(g.bars[1].kg,10,'greutatea ca număr');eq(g.handle,2,'mânerul de 2 kg');
  eq(g.plates.join(','),'1.25,0.5','discuri curățate, fără dubluri și fără mărimi necunoscute');
  eq(A.barFor(g,{},'Flexii cu bara EZ').id,'ez','exercițiu cu EZ → bara EZ');eq(A.barFor(g,{'Bent-over row cu bara':'ez'},'Bent-over row cu bara').id,'ez','bara aleasă pentru exercițiu');
  eq(A.barFor(g,{},'Genuflexiuni cu bara').id,'a','altfel prima bară');eq(A.barFor(g,{'X':'lipsa'},'X').id,'a','bară ștearsă → prima');
})();

// ── v207: discurile numărate (ownerul, 14 dec 2026: 2 mânere de 2 kg, 6 discuri de 5 kg; 24 kg la piept cerea 2 × 5 kg pe capăt) ──
(function(){
  console.log('\n— Discurile numărate —');
  var g=A.gearClean({handle:2,plates:[5,2,1],counts:{5:6,2:2,1:4}},null);
  eq(JSON.stringify(g.counts),JSON.stringify({'1':4,'2':2,'5':6}),'gearClean păstrează câte discuri ai');
  eq(A.gearClean({plates:[5,1],counts:{5:'x'}}).counts['5'],2,'număr greșit → 2 (o pereche)');
  eq(A.gearClean({plates:[5],counts:{5:6,20:4}}).counts['20'],undefined,'doar mărimile pe care le ai');
  eq(A.gearClean({plates:[5]}).counts,undefined,'fără numărătoare: „destule”, ca înainte');
  eq(A.gearClean({plates:[5],counts:{5:500}}).counts['5'],A.PLATE_COUNT_MAX,'cel mult '+A.PLATE_COUNT_MAX);
  eq(A.plateSpec(A.gearClean({plates:[5,1]}),4).join(','),'5,1','fără numărătoare, specificația e lista de mărimi');
  var two=A.plateSpec(g,4),one=A.plateSpec(g,2);
  eq(A.plateLoad(24,2,[5,2,1]).per.join('+'),'5+5+1','oricâte discuri: 24 kg = 5 + 5 + 1 pe capăt (ce spunea calculatorul)');
  eq(A.plateLoad(24,2,two).exact,false,'două gantere, 6 discuri de 5: 24 kg nu iese');
  var n=A.loadableNear(24,2,two);eq(n.down,14,'cel mai aproape în jos: 14 kg (5 + 1 pe capăt)');eq(n.up,null,'mai greu nu se poate');
  eq(A.loadMax(2,two),14,'cel mai greu pe două gantere: 14 kg');eq(A.loadMax(2,one),40,'pe o singură ganteră: 40 kg');
  eq(A.loadMax(2,[5,2,1]),null,'fără numărătoare nu există maxim');
  var sh=A.plateShort(24,2,two);
  eq(sh&&sh.need.length,1,'lipsește o singură mărime');eq(sh&&sh.need[0].kg,5,'… discurile de 5 kg');eq(sh&&sh.need[0].n,8,'îți trebuie 8');eq(sh&&sh.need[0].have,6,'ai 6');
  eq(sh&&sh.per.join('+'),'5+5+1','pe fiecare capăt ar fi 5 + 5 + 1');
  eq(A.plateShort(24,2,one),null,'pe o singură ganteră 24 kg iese: nu lipsește nimic');
  eq(A.plateLoad(24,2,one).per.join('+'),'5+5+1','o ganteră de 24 kg: 5 + 5 + 1 pe capăt');
  eq(A.plateShort(24,2,[5,2,1]),null,'fără numărătoare: nimic nu lipsește');
  eq(A.plateShort(24.3,2,two),null,'greutate care nu iese oricum: nu e vorba de lipsă');
  eq(A.loadStep(14,2,two,1),14,'+ la maxim rămâne pe loc');eq(A.loadStep(14,2,two,-1),12,'− de la 14 → 12 (5 + 0 pe capăt, 1 kg × 4 nu ajunge la 2 pe capăt)');
  // 8 discuri de 5: 24 kg iese pe două gantere
  var g8=A.gearClean({handle:2,plates:[5,2,1],counts:{5:8,2:2,1:4}});eq(A.plateLoad(24,2,A.plateSpec(g8,4)).exact,true,'cu 8 discuri de 5 kg: 24 kg iese pe două gantere');
  // bara: 2 discuri de 20 → doar unul pe capăt
  var gb=A.gearClean({plates:[20,10,5],counts:{20:2,10:2,5:4}});
  eq(A.loadMax(20,A.plateSpec(gb,2)),100,'bara 20 + 2 × (20 + 10 + 2 × 5) = 100');
  eq(A.plateLoad(110,20,A.plateSpec(gb,2)).exact,false,'110 kg nu iese: ai doar 2 discuri de 20');
  var sb=A.plateShort(110,20,A.plateSpec(gb,2));eq(sb&&sb.need.map(function(x){return x.kg+':'+x.n+'/'+x.have;}).join(','),'20:4/2','110 kg pe bară: îți trebuie 4 discuri de 20, ai 2 (varianta cu cele mai puține discuri)');
  // invariant: cu discurile numărate, orice greutate găsită se poate pune exact și nu cere mai multe discuri decât ai
  var bad=0,cases=[[2,g,4],[2,g,2],[20,gb,2],[2,g8,4]];
  cases.forEach(function(c){var sp=A.plateSpec(c[1],c[2]);for(var k=c[0];k<c[0]+120;k+=0.5){var q=A.loadableNear(k,c[0],sp);
    var L=A.plateLoad(q.down,c[0],sp);if(!L.exact||q.down>k+1e-9||(q.up!=null&&(q.up<k-1e-9||!A.plateLoad(q.up,c[0],sp).exact)))bad++;
    var cnt={};L.per.forEach(function(p){cnt[p]=(cnt[p]||0)+1;});Object.keys(cnt).forEach(function(p){if(cnt[p]*c[2]>c[1].counts[String(p)])bad++;});}});
  eq(bad,0,'invariant: greutățile găsite se pun exact și nu cer mai multe discuri decât ai');
})();

// ── v165: locurile ──
(function(){
  console.log('\n— Locurile —');
  var T='2026-12-03',p=A.placesClean(null);
  eq(p.list.length,1,'fără setări: doar celălalt loc obișnuit');eq(p.list[0].id,'alt','primul e „alt”');eq(p.list[0].name,'La sală','planul de acasă: celălalt loc e La sală');
  eq(p.list[0].gear.bars[0].kg,20,'sala: bara mare de 20');eq(p.list[0].gear.bars[1].kg,10,'sala: bara EZ de 10');eq(p.list[0].gear.handle,0,'sala: gantere fixe');eq(p.active,null,'nimic ales');
  var pg=A.placesClean(null,true);eq(pg.list[0].name,'Acasă','planul de sală: celălalt loc e Acasă');eq(pg.list[0].gear.bars.length,1,'acasă: o bară');eq(pg.list[0].gear.handle,null,'acasă: ganterele nu le știm');
  eq(A.placeNames(true).base,'La sală','planul de sală: locul obișnuit e La sală');eq(A.placeNames(false).base,'Acasă','altfel Acasă');
  eq(A.gearDefault(true).bars.length,2,'locul obișnuit = sala: bara mare și EZ');eq(A.gearDefault(false).bars.length,1,'acasă: o bară');
  eq(A.placeNow(p,T),'acasa','fără alegere: locul obișnuit');
  var q=A.placeChoose(p,'alt',T,1);eq(q.active.until,T,'doar azi: ține până azi');
  eq(A.placeNow(q,T),'alt','azi la sală');eq(A.placeNow(q,'2026-12-04'),'acasa','mâine revii singur');
  eq(A.placeDaysLeft(q,T),1,'o zi rămasă');
  eq(A.placeChoose(pg,'alt',T,1).list[0].name,'Acasă','alegerea nu strică numele');
  q=A.placeChoose(p,'alt','2026-12-30',7);eq(q.active.until,'2027-01-05','7 zile peste anul nou');eq(A.placeDaysLeft(q,'2027-01-01'),5,'mai sunt 5 zile');
  eq(A.placeNow(q,'2027-01-06'),'acasa','după termen: locul obișnuit');
  eq(A.placeChoose(q,'acasa',T,5).active,null,'locul obișnuit: fără termen');eq(A.placeChoose(p,'lipsa',T,1).active,null,'loc necunoscut: locul obișnuit');
  eq(A.placeChoose(p,'alt',T,500).active.until,A.isoPlus(T,59),'cel mult 60 de zile');
  var r=A.placeAdd(p,'  La Andrei ',{bars:[{id:'x',name:'Bara',kg:7.5}],handle:2,plates:[10,5,2.5]});
  eq(r.id,'l1','primul loc nou: l1');eq(A.placeById(r.places,'l1').name,'La Andrei','numele curățat');
  eq(A.placeById(r.places,'l1').gear.bars[0].kg,7.5,'echipamentul lui');eq(A.placeById(r.places,'l1').gear.handle,2,'mânerul de 2 kg');
  var r2=A.placeAdd(r.places,'',null);eq(r2.id,'l2','al doilea: l2');eq(A.placeById(r2.places,'l2').name,'Alt loc','fără nume: Alt loc');
  var c=A.placeChoose(r2.places,'l1',T,3);eq(A.placeNow(c,'2026-12-05'),'l1','la Andrei 3 zile');
  var d=A.placeDel(c,'l1');eq(A.placeById(d,'l1'),null,'locul șters');eq(d.active,null,'ales și șters → locul obișnuit');
  eq(A.placeDel(c,'alt').list[0].id,'alt','celălalt loc obișnuit nu se șterge');
  var bad=A.placesClean({list:[{id:'acasa',name:'x'},{id:'l1',name:'A'},{id:'l1',name:'B'},{id:'alt',name:'Altceva'},5],active:{id:'l9',until:T}});
  eq(bad.list.map(function(x){return x.id;}).join(','),'alt,l1','fără dubluri, fără „acasa”, „alt” primul');eq(bad.list[0].name,'La sală','„alt” își primește numele');
  eq(bad.active,null,'loc ales inexistent → nimic');
  eq(A.placesClean({active:{id:'alt',until:'mâine'}}).active,null,'dată greșită → nimic');
  var ex=A.placesClean({list:[{id:'alt',exBar:{'Ridicări':'ez','X':5}}]});eq(ex.list[0].exBar['Ridicări'],'ez','bara pe exercițiu');eq(ex.list[0].exBar.X,undefined,'valori greșite scoase');
  // ganterele fixe: pasul
  eq(A.gearClean({dbStep:2}).dbStep,2,'gantere fixe din 2 în 2');eq(A.gearClean({dbStep:3}).dbStep,null,'pas necunoscut → null');eq(A.gearClean(null).dbStep,null,'implicit: nu știm');
  // ca discuri: baza 0, „discul” = jumătate din pas
  var nr=A.loadableNear(18.5,0,[1]);eq(nr.down,18,'fixe din 2 în 2: 18,5 → 18');eq(nr.up,20,'… sau 20');
  eq(A.loadStep(18,0,[1],1),20,'+ de la 18 → 20');eq(A.loadStep(12.5,0,[1.25],-1),10,'din 2,5 în 2,5: − de la 12,5 → 10');
  eq(A.loadableNear(18.5,2,[5,2.5,1,0.5]).down,18,'mâner 2, discuri de 5, 2,5, 1, 0,5: 18,5 → 18');eq(A.loadableNear(18.5,2,[5,2.5,1,0.5]).up,19,'… sau 19');
})();

// ── v168: săptămâna ușoară după semnale
(function(){
  console.log('\n▸ v168 — săptămâna ușoară după semnale');
  var ref=A.parseRo('05.11.2026');
  function rt(d,k,v){return {date:d,type:'rating',exercise:k,note:String(v)};}
  function rq(d,ex,v,note){return {date:d,type:'rir',exercise:ex,reps:v,note:note||(v>=4?'easy':v<=0?'hard':'ok')};}
  eq(A.deloadSignal([],{ref:ref,stagnant:1}),null,'un singur exercițiu pe loc: nimic');
  eq(A.deloadSignal([rt('04.11.2026','energy',8)],{ref:ref,stagnant:2}),null,'două pe loc, energie bună: nimic');
  var d=A.deloadSignal([rt('04.11.2026','energy',5),rt('03.11.2026','energy',5)],{ref:ref,stagnant:2});
  eq(d&&d.reasons[0].kind,'energy','două pe loc + energie 5: propunem');
  d=A.deloadSignal([rt('04.11.2026','sleep',4)],{ref:ref,stagnant:2});eq(d&&d.reasons[0].kind,'sleep','… sau somn mic');
  var lim=[rq('04.11.2026','A',0),rq('03.11.2026','B',0),rq('02.11.2026','C',2),rq('30.10.2026','D',null,'hard')];
  d=A.deloadSignal(lim,{ref:ref,stagnant:2});eq(d&&d.reasons[0].kind+'|'+d.limitShare,'limit|0.75','… sau 3 din 4 răspunsuri „la limită” (și cele vechi, fără cifră)');
  eq(A.deloadSignal(lim.slice(0,3),{ref:ref,stagnant:2}),null,'sub 4 răspunsuri nu socotim');
  eq(A.deloadSignal([rq('10.10.2026','A',0),rq('11.10.2026','A',0),rq('12.10.2026','A',0),rq('13.10.2026','A',0)],{ref:ref,stagnant:2}),null,'răspunsurile mai vechi de 14 zile nu contează');
  d=A.deloadSignal([rt('04.11.2026','energy',9)],{ref:ref,stagnant:3});eq(d&&d.reasons.length,0,'trei pe loc: propunem oricum');
})();

// ── v168: începător → intermediar, accesoriile care stau pe loc
(function(){
  console.log('\n▸ v168 — nivelul și accesoriile la sfârșit de ciclu');
  var ref=A.parseRo('05.11.2026');
  var base={experience:'incepator',custom:true,first:'01.05.2026',sessions:60,cycles:3,week:8,later:true,ref:ref};
  function lv(x){return A.levelUpDue(Object.assign({},base,x));}
  assert(!!lv({}),'6 luni, 60 de antrenamente, 3 cicluri, săptămâna ușoară: propunem');
  eq(lv({}).months,6,'de cât timp (luni)');
  assert(!!lv({week:1}),'și în prima săptămână a ciclului următor');
  eq(lv({week:4}),null,'la mijloc de ciclu: nu');
  eq(lv({experience:'intermediar'}),null,'deja intermediar: nu');
  eq(lv({custom:false}),null,'programul standard: nu se atinge');
  eq(lv({first:'01.06.2026'}),null,'sub 6 luni: nu');
  eq(lv({sessions:40}),null,'sub 48 de antrenamente: nu');
  eq(lv({cycles:2}),null,'sub 3 cicluri: nu');
  eq(lv({dismissedUntil:'2026-11-20'}),null,'amânat: nu');
  assert(!!lv({dismissedUntil:'2026-11-04'}),'amânarea a trecut: da');
  // v208: „Rămân aici” doar după un platou adevărat: ≥ 6 luni la exercițiu și 12 săptămâni pe loc
  (function(){
    function series(from,to,flatFrom,kgOf){
      var out=[],d=new Date(from+'T12:00:00'),end=new Date(to+'T12:00:00'),i=0;
      while(d<=end){
        var ro=String(d.getDate()).padStart(2,'0')+'.'+String(d.getMonth()+1).padStart(2,'0')+'.'+d.getFullYear();
        var flat=d>=new Date(flatFrom+'T12:00:00');
        out.push({type:'antrenament',date:ro,exercise:'Goblet squat',set:1,reps:10,kg:flat?20:kgOf(i)});
        d.setDate(d.getDate()+7);i++;
      }
      return out;
    }
    var ref14=A.parseRo('14.12.2026');
    var up=function(i){return Math.min(19.5,10+i*0.5);};
    var r1=series('2026-03-02','2026-12-14','2026-09-01',up);
    var ho=A.holdOffer(r1,'Goblet squat',ref14);
    assert(!!ho,'9 luni la exercițiu, pe loc din septembrie (peste 12 săptămâni): se propune „Rămân aici”');
    eq(ho&&ho.weeks,12,'12 săptămâni');eq(ho&&ho.months,9,'9 luni la exercițiu');
    var r2=series('2026-03-02','2026-12-14','2026-10-20',function(i){return 10+i*0.3;});
    eq(A.holdOffer(r2,'Goblet squat',ref14),null,'pe loc doar de 8 săptămâni: încă nu (întâi intervalul nou, săptămâna ușoară)');
    var r3=series('2026-08-17','2026-12-14','2026-09-01',up);
    eq(A.holdOffer(r3,'Goblet squat',ref14),null,'4 luni la exercițiu: nu, oricât ar sta pe loc');
    var r4=series('2026-03-02','2026-11-16','2026-09-01',up);
    eq(A.holdOffer(r4,'Goblet squat',ref14),null,'nefăcut de 4 săptămâni: nu (nu e platou, e pauză)');
    eq(A.HOLD_DAYS,56,'alegerea ține un ciclu (8 săptămâni)');
    var hm={'Goblet squat':'2027-02-08'};
    eq(JSON.stringify(A.holdActive(hm,'Goblet squat',ref14)),'{"until":"2027-02-08"}','alegerea ține până la data ei');
    eq(A.holdActive(hm,'Goblet squat',A.parseRo('09.02.2027')),null,'după dată: antrenorul încearcă iar să crească');
    eq(A.holdActive(hm,'Altceva',ref14),null,'doar exercițiul ales');
    eq(A.holdActive(null,'Goblet squat',ref14),null,'fără alegeri: nimic');
  })();
  // v208: cât mai ai până la intermediar (Plan → „Nivel”)
  var lp=A.levelProgress({first:'01.08.2026',sessions:20,cycles:1,ref:ref});
  eq(lp.days,96,'zilele de la primul antrenament');eq(lp.months,3,'3 luni');
  assert(!lp.ok.days&&!lp.ok.sessions&&!lp.ok.cycles&&!lp.ready,'nimic atins încă');
  eq(lp.need.sessions,48,'pragul de antrenamente');eq(lp.need.cycles,3,'pragul de cicluri');eq(lp.need.months,6,'pragul în luni');
  lp=A.levelProgress({first:'01.05.2026',sessions:60,cycles:3,ref:ref});
  assert(lp.ready&&lp.ok.days&&lp.ok.sessions&&lp.ok.cycles,'toate trei: gata');eq(lp.months,6,'6 luni');
  eq(!!lv({}),lp.ready,'aceleași praguri ca propunerea de la capăt de ciclu');
  lp=A.levelProgress({first:'08.05.2026',sessions:48,cycles:3,ref:ref});
  eq(lp.days,181,'o zi sub prag');assert(!lp.ok.days&&!lp.ready,'181 de zile: încă nu');eq(lp.months,5,'sub prag nu spunem „6 luni”');
  lp=A.levelProgress({first:'07.05.2026',sessions:48,cycles:3,ref:ref});
  assert(lp.ok.days&&lp.ready,'182 de zile, 48, 3: gata');eq(lp.months,6,'la prag: 6 luni');
  lp=A.levelProgress({first:null,sessions:0,cycles:0,ref:ref});
  eq(lp.days,0,'fără antrenamente: 0 zile');eq(lp.months,0,'0 luni');assert(!lp.ready,'nu e gata');
  function it(n,st,idle,ch){return {name:n,dk:'luni',stag:{stagnant:st,idle:!!idle,changePct:ch}};}
  var items=[it('A',true,false,1.5),it('B',false),it('C',true,false,-3),it('D',true,true,0),it('E',true,false,0.2),it('C',true,false,-3)];
  eq(A.rotationPick(items,{week:8}).map(function(x){return x.name;}).join(','),'C,E','cel mult 2, cele mai plate întâi; fără cele nefăcute de mult și fără dubluri');
  eq(A.rotationPick(items,{week:5}).length,0,'la mijloc de ciclu: nimic');
  eq(A.rotationPick(items,{week:1,later:false}).length,0,'săpt. 1 a primului ciclu: nimic');
  eq(A.rotationPick([Object.assign(it('C',true,false,-3),{dismissed:true})],{week:8}).length,0,'amânat: nimic');
})();

// ── v172: înlocuirile
console.log('▸ Înlocuirile: cel mult două pe ciclu, variantele, greutatea de pornire');
(function(){
  function it(n,ch,alts){return {name:n,dk:'joi',alts:alts==null?2:alts,stag:{stagnant:true,idle:false,changePct:ch,recent:{kg:6,reps:13}}};}
  var items=[it('A',0),it('B',-1),it('C',0.5),it('D',-2,0),it('E',1)];
  var p=A.rotationPlan(items,{week:8,cycle:2});
  eq(p.items.map(function(x){return x.name;}).join(','),'B,A','cel mult 2, cele mai plate, doar cu variante (D n-are)');
  eq(p.id,2,'capătul ciclului 2');eq(p.items[0].kg+'×'+p.items[0].reps,'6×13','unde stă');
  p.st.B='swap';
  var again=A.rotationPlan(items,{week:8,cycle:2,saved:p});
  eq(again.items.map(function(x){return x.name;}).join(','),'B,A','a doua oară: aceleași, nu vin altele');
  eq(A.rotationPending(again).map(function(x){return x.name;}).join(','),'A','B schimbat: rămâne doar A');
  again.st.A='keep';
  eq(A.rotationPending(again).length,0,'după „Le păstrez”: nimic, deși C și E stau tot pe loc');
  eq(A.rotationPlan(items,{week:1,later:true,cycle:3,saved:again}).id,2,'săpt. 1 a ciclului 3 = același capăt');
  eq(A.rotationPending(A.rotationPlan(items,{week:1,later:true,cycle:3,saved:again})).length,0,'… deci tot nimic');
  eq(A.rotationPlan(items,{week:8,cycle:3,saved:again}).items.length,2,'ciclul următor: propuneri noi');
  eq(A.rotationPlan(items,{week:5,cycle:2}),null,'la mijloc de ciclu: nimic');
  eq(A.rotationPending(again,{A:true}).length,0,'inPlan');
  eq(A.rotationPending({items:[{name:'A'},{name:'B'}],st:{}},{B:true}).map(function(x){return x.name;}).join(','),'B','doar ce mai e în plan');
  // variantele
  var G=require('./generator.js'),DB=G.EXERCISE_DB,by=function(id){return DB.find(function(x){return x.id===id;});};
  var legacy={avail:['gantere','banca','bara'],used:{}};
  var rf=A.swapAlternatives(DB,by('db_reverse_fly'),legacy).list.map(function(x){return x.ex.name+(x.bw?'*':'');});
  eq(rf.join(' | '),'Reverse fly cu pieptul pe bancă | Y-T raises la sol* | Îngeri pe burtă*','Reverse fly: întâi varianta cu gantere, Superman nu mai e');
  assert(rf.join().indexOf('Superman')<0,'Superman nu e variantă pentru umărul din spate');
  eq(by('bw_superman').pattern,'lombar','Superman = spate jos');
  var sm=A.swapAlternatives(DB,by('bw_superman'),{avail:[],used:{}}).list.map(function(x){return x.ex.name;});
  eq(sm.join(' | '),'Y-T raises la sol | Îngeri pe burtă','Superman din programele vechi (în locul umărului din spate) se poate schimba');
  var yt=A.swapAlternatives(DB,by('bw_yt_raises'),{avail:[],used:{}}).list.map(function(x){return x.ex.name;});
  eq(yt.join(' | '),'Îngeri pe burtă','fără echipament: doar ce se face fără echipament');
  var bwFirst=A.swapAlternatives(DB,by('bw_yt_raises'),legacy).list.map(function(x){return x.ex.name;});
  eq(bwFirst[0],'Îngeri pe burtă','de la un exercițiu fără greutate: întâi tot unul fără greutate');
  eq(A.swapAlternatives(DB,by('db_reverse_fly'),{avail:['gantere','banca','bara'],used:{'Y-T raises la sol':1}}).list.length,2,'fără ce e deja în ziua aceea');
  assert(A.swapAlternatives(DB,by('db_ridicari_laterale'),legacy).list.length===0,'Ridicări laterale acasă: nicio variantă');
  // greutatea de pornire
  var R=G.LOAD_REL;
  var s1=A.swapStart({last:{kg:6,reps:13},fromRel:R.db_reverse_fly,toRel:R.db_reverse_fly_banca,min:12});
  eq(s1.kg+'×'+s1.reps,'4.5×12','Reverse fly 6×13 → pe bancă 4,5×12');
  var s2=A.swapStart({last:{kg:40,reps:9},fromRel:R.bara_bent_over_row,toRel:R.db_ramat_sprijinit,min:8});
  eq(s2.kg,15.5,'Bent-over row 40×9 → ramat sprijinit 15,5 kg pe ganteră');
  eq(A.swapStart({last:{kg:6,reps:13},fromRel:1,toBw:true,min:10}).how,'reps','spre fără greutate: repetările');
  eq(A.swapStart({last:{kg:0,reps:15},fromRel:null,toRel:1,min:10}),null,'de la fără greutate la greutate: nu se poate socoti');
  eq(A.swapStart({last:{kg:6,reps:13},fromRel:1,toRel:null,min:10}),null,'fără raport: nu');
  eq(A.swapStart(null),null,'fără istoric: nu');
  var g=A.swapStart({last:{kg:100,reps:5},fromRel:1,toRel:1,min:5});
  assert(g.kg<100,'aceeași mișcare: puțin sub (2 repetări în rezervă)');
  // aparate și cabluri: nicio socoteală (plăcile și scripeții diferă de la o sală la alta)
  eq(A.swapStart({last:{kg:40,reps:9},fromRel:1,toRel:1,min:8,fromFree:true,toFree:false}),null,'spre aparat / cablu: omul își găsește greutatea');
  eq(A.swapStart({last:{kg:40,reps:9},fromRel:1,toRel:1,min:8,fromFree:false,toFree:true}),null,'de la aparat / cablu: la fel');
  assert(A.swapStart({last:{kg:40,reps:9},fromRel:1,toRel:0.4,min:8,fromFree:true,toFree:true}).kg>0,'între greutăți libere: se socotește');
  eq(A.swapStart({last:{kg:14,reps:11},fromRel:0.35,toRel:0.4,min:10,fromFree:true,toFree:true,sameMove:false}),null,'pullover → ramat (altă mișcare): nu se socotește');
  // variantele, în ordinea mișcării (studiile: specificul exercițiului)
  var gym={avail:['gantere','banca','bara','cablu','aparate','tractiuni'],gym:true,used:{},max:99};
  var po=A.swapAlternatives(DB,by('db_pullover'),gym).list.map(function(x){return x.ex.id;});
  eq(po[0],'gym_lat_pulldown','Pullover (tras de sus): întâi tot o tragere de sus (lat pulldown), nu un ramat');
  var rdl=A.swapAlternatives(DB,by('db_rdl'),gym).list.filter(function(x){return !x.bw;}).map(function(x){return x.ex.sub;});
  eq(rdl.join(','),'hip,knee','Îndreptări românești: întâi tot din șold (deadlift), apoi leg curl');
  var tri=A.swapAlternatives(DB,by('db_extensii_triceps'),gym).list.filter(function(x){return !x.bw;}).map(function(x){return x.ex.sub;});
  eq(tri.join(','),'oh,oh,down','Triceps deasupra capului (Maeo 2023): întâi tot deasupra capului, pushdown la urmă');
  var gob=A.swapAlternatives(DB,by('db_goblet'),gym).list.filter(function(x){return !x.bw;}).map(function(x){return x.ex.id;});
  eq(gob[gob.length-1],'gym_leg_extension','Goblet squat: extensiile (doar coapsa din față) vin ultimele');
  var cr=A.swapAlternatives(DB,by('db_abdomene'),gym).list.filter(function(x){return !x.bw;}).map(function(x){return x.ex.sub;});
  eq(cr[0],'flex','Abdomene cu greutate: întâi tot o îndoire a trunchiului');
  ['pull','hinge','squat','triceps','core'].forEach(function(pt){
    DB.filter(function(x){return x.pattern===pt;}).forEach(function(x){assert(!!x.sub,pt+': '+x.name+' are felul mișcării (sub)');});
  });
})();

// ── Prima dată la un exercițiu: „Cum a fost setul?”
console.log('▸ Cum a fost setul (prima dată)');
(function(){
  var STD=[25,20,15,10,5,2.5,1.25],bar=function(k,d){return A.loadStep(k,20,STD,d);},one=function(k,d){return Math.max(0,k+d);};
  eq(A.findWeightNext(8,'ok',one),8,'Bun: rămâne');
  eq(A.findWeightNext(8,'easy',one),10,'gantere din 1 în 1: 8 ușor → 10 (≈ +20 %)');
  eq(A.findWeightNext(8,'hard',one),7,'8 greu → 7 (cel mai aproape de −15 %)');
  eq(A.findWeightNext(4,'easy',one),5,'4 ușor → 5');eq(A.findWeightNext(2,'hard',one),1,'2 greu → 1');
  eq(A.findWeightNext(1,'hard',one),0,'1 greu → 0 (nu sub zero)');eq(A.findWeightNext(0,'easy',one),0,'fără greutate: nu se schimbă');
  eq(A.findWeightNext(20,'hard',bar),20,'bara goală greu → tot bara (nu se poate mai puțin)');
  eq(A.findWeightNext(20,'easy',bar),25,'bara goală ușor → 25');eq(A.findWeightNext(40,'hard',bar),35,'40 greu → 35');
  eq(A.findWeightNext(40,'easy',bar),47.5,'40 ușor → 47,5');
  eq(A.findWeightNext(12,'easy',function(k,d){return A.loadStep(k,0,[1],d);}),14,'gantere fixe din 2 în 2: 12 ușor → 14');
  eq(A.findWeightNext(5,'easy',function(k){return k;}),5,'niciun pas posibil → rămâne');
})();

// ── v170. Motivația
console.log('▸ v170 — seria pe săptămâni');
(function(){
  var W=function(p,d,x,cur){return {p:p,d:d,x:x,cur:cur};};
  var r=A.weekStreak([W(3,3),W(3,4),W(3,2),W(3,3),W(3,3)]);
  eq(r.cur,2,'o săptămână cu mai puțin rupe seria: 2 după ea');eq(r.best,2,'cea mai lungă: 2');eq(r.run.join(','),'1,2,0,1,2','seria pe săptămâni');
  r=A.weekStreak([W(3,3),W(3,0,1),W(3,3)]);eq(r.cur,2,'săptămâna iertată (boală) nu rupe seria');
  r=A.weekStreak([W(3,3),W(0,0),W(3,3)]);eq(r.cur,2,'săptămâna fără nimic plănuit nu rupe seria');
  r=A.weekStreak([W(3,3),W(3,3),W(3,1,0,1)]);eq(r.cur,2,'săptămâna de acum, neterminată, nu rupe seria');
  r=A.weekStreak([W(3,3),W(3,3),W(3,3,0,1)]);eq(r.cur,3,'săptămâna de acum, făcută, crește seria');
  r=A.weekStreak([W(0,2)]);eq(r.cur,1,'nimic plănuit, dar ai venit: intră');
  eq(A.weekStreak([]).cur,0,'fără săptămâni: 0');
})();
console.log('▸ v170 — revenirea după pauză');
(function(){
  var rows=[set('02.11.2026','X',50,8),set('05.11.2026','X',50,8)];
  eq(A.returnInfo(rows,A.parseRo('12.11.2026')),null,'7 zile: nu e pauză lungă');
  var r=A.returnInfo(rows,A.parseRo('19.11.2026'));
  eq(r&&r.gap,14,'14 zile: pauză lungă');eq(r&&r.day,0,'azi e prima zi de după pauză');eq(r&&r.week,1,'săptămâna 1');eq(r&&r.factor,0.9,'90 %');
  rows.push(set('19.11.2026','X',45,8));
  r=A.returnInfo(rows,A.parseRo('27.11.2026'));eq(r&&r.week,2,'a doua săptămână');eq(r&&r.factor,0.95,'95 %');eq(r&&r.backIso,'2026-11-19','revenirea pe 19.11');
  rows.push(set('26.11.2026','X',48,8));eq(A.returnInfo(rows,A.parseRo('03.12.2026')),null,'după două săptămâni: gata');
  r=A.returnInfo([set('01.10.2026','X',50,8)],A.parseRo('05.11.2026'));eq(r&&r.factor,0.8,'după ≥ 28 de zile: 80 %');eq(r&&r.restart,false,'o lună: după revenire, de la greutățile de dinainte');
  eq(r&&r.backRo,'05.11.2026','data revenirii, ca în jurnal');
  r=A.returnInfo([set('01.07.2026','X',50,8)],A.parseRo('05.11.2026'));eq(r&&r.restart,true,'peste 3 luni: după revenire, de la ce faci acum');eq(r&&r.factor,0.8,'… tot 80 %');
  eq(A.returnInfo([set('08.08.2026','X',50,8)],A.parseRo('05.11.2026')).restart,false,'89 de zile: încă nu');
  eq(A.returnInfo([set('07.08.2026','X',50,8)],A.parseRo('05.11.2026')).restart,true,'90 de zile: da');
  eq(A.returnInfo(rows,A.parseRo('20.11.2026'),null,'2026-11-19'),null,'„merg direct pe greutățile vechi”: fără revenire');
  eq(A.returnInfo([],REF),null,'om nou: fără revenire');
  r=A.returnInfo([set('01.10.2026','Pași',0,5000)],A.parseRo('05.11.2026'),function(n){return n!=='Pași';});eq(r,null,'doar exercițiile de forță contează');
})();
console.log('▸ v170 — ciclul încheiat');
(function(){
  var rows=[set('05.10.2026','A',40,8),set('07.10.2026','A',40,10),set('16.11.2026','A',50,8),set('23.11.2026','A',35,8)];
  rows[3].dl=1;
  var c=A.cycleCompare(rows,A.parseRo('05.10.2026'),A.parseRo('30.11.2026'),['A','B'],function(r){return !!r.dl;});
  eq(c.length,1,'doar exercițiile cu două zile');eq(c[0].a.kg,40,'pornit de la 40');eq(c[0].z.kg,50,'ajuns la 50 (săptămâna ușoară nu se ia)');eq(c[0].up,true,'a urcat');
  var l=A.summaryList(rows,A.parseRo('05.12.2026'),null,[{n:1,from:A.parseRo('05.10.2026'),to:A.parseRo('30.11.2026')}]);
  var it=l.ready.filter(function(x){return x.kind==='cycle';})[0];
  eq(it&&it.key,'c1','rezumatul ciclului 1 e gata');eq(A.summaryVerdict({},it),'cycle','vorba antrenorului pentru ciclu');
  l=A.summaryList(rows,A.parseRo('25.11.2026'),null,[{n:1,from:A.parseRo('05.10.2026'),to:A.parseRo('30.11.2026')}]);
  eq(l.ready.filter(function(x){return x.kind==='cycle';}).length,0,'înainte de capăt: nu e gata');
})();
console.log('▸ v170 — ora obișnuită și reperele personale');
(function(){
  var rows=[];['02.11.2026','04.11.2026','06.11.2026','09.11.2026','11.11.2026'].forEach(function(d,i){
    var x=set(d,'A',40,8),p=A.parseRo(d);x.sts=new Date(p.getFullYear(),p.getMonth(),p.getDate(),18,[20,35,30,25,40][i]).getTime();rows.push(x);});
  var u=A.usualStart(rows,A.parseRo('12.11.2026'));eq(u&&u.min,18*60+30,'de obicei pe la 18:30');eq(u&&u.days,5,'din 5 zile');
  eq(A.usualStart(rows.slice(0,3),A.parseRo('12.11.2026')),null,'sub 4 zile: nu știu');
  var m=A.personalMilestones([set('01.03.2026','A',10,8),set('01.05.2026','A',18,8),set('01.06.2026','A',20,8),set('01.06.2026','F',0,4),set('01.07.2026','F',0,8),
    set('01.03.2026','Pike pe genunchi',0,8),set('01.08.2026','Pike',0,5),set('03.06.2026','A',20,8),set('05.03.2027','A',20,8)],
    {pairs:[{easy:'Pike pe genunchi',hard:'Pike'}],months:[3,6,12]});
  var k=function(kind){return m.filter(function(x){return x.kind===kind;});};
  eq(k('dbl').length,2,'dublat: greutatea la A și repetările la F');
  eq(A.roDate(A.dayNum(k('dbl').filter(function(x){return x.name==='A';})[0].date)),'01.06.2026','A dublat pe 1.06 (de la 10 la 20)');
  eq(k('var').length,1,'varianta grea, după cea ușoară');
  eq(k('time').map(function(x){return x.months+':'+A.roDate(A.dayNum(x.date));}).join(','),'3:01.06.2026,6:05.03.2027,12:05.03.2027','3, 6 și 12 luni: primul antrenament de după');
})();
console.log('▸ v174 — obiectivul „Formă și sănătate” (menținere)');
(function(){
  eq(A.GOALS.join(','),'fit,slabit,recomp,masa','cele patru obiective');
  eq(A.startProfile({goal:'fit',equipment:'gym',days:[0,2,4]},{}).goal,'fit','prima pornire primește obiectivul nou');
  eq(A.startProfile({goal:'altul',equipment:'gym',days:[0,2,4]},{}).goal,'recomp','necunoscut: rămâne tonifiere, ca până acum');
  var K=function(perDay){return A.kcalAdvice({points:wpts(80,perDay,8,3),ref:REF,goal:'fit',sex:'M',kcalMin:2400,kcalMax:2400});};
  var flat=K(0),slow=K(-0.02),down=K(-0.06),up=K(0.05);
  eq(flat&&flat.dir,0,'greutatea pe loc: nimic de schimbat');eq(slow&&slow.dir,0,'scade foarte încet (sub 0,25 % pe săptămână): tot nimic');
  eq(down&&down.dir,1,'scade limpede: o gustare în plus');eq(down&&down.kcalMin,2550,'+150 kcal');
  eq(up&&up.dir,-1,'urcă limpede: o gustare mai puțin');eq(up&&up.kcalMin,2250,'−150 kcal');
  eq(A.kcalAdvice({points:wpts(80,-0.06,4,3),ref:REF,goal:'fit',sex:'M',kcalMin:2400,kcalMax:2400}),null,'prea puține cântăriri: fără propunere');
  var upP={n:5,enough:true,dir:1,perWeek:0.3},dnP={n:5,enough:true,dir:-1,perWeek:-0.4},stP={n:5,enough:true,dir:0,perWeek:0.02},V=function(pp,ad){var r=A.weightVerdict(pp,'fit',ad);return r.code+'/'+r.ask;};
  eq(V(stP,null),'fine/null','pe loc: în regulă');eq(V(stP,{dir:0}),'fine/null','în zona de menținere: în regulă');
  eq(V(dnP,null),'fine/null','scade, dar fără destule date: nu propun nimic');eq(V(upP,{dir:0}),'fine/null','urcă puțin, în zonă: în regulă');
  eq(V(dnP,{dir:1}),'fit_down/more','scade prea mult pentru menținere');eq(V(upP,{dir:-1}),'fit_up/less','urcă prea mult pentru menținere');
  eq(V({n:2,enough:false},{dir:1}),'few/null','prea puține cântăriri');
  eq(A.stagnationCauses({rows:[],ref:REF,goal:'fit',kcalDir:1}).length,1,'pe loc + slăbești: cauza „mâncare” rămâne și la menținere');
})();
console.log('▸ v174 — măsura volumului după obiectiv');
(function(){
  var g=A.volumeMeasure('masa'),h=A.volumeMeasure('fit');
  eq(g.mode+'/'+g.lo+'/'+g.hi,'growth/10/20','masă musculară: banda 10–20 pe mușchi');
  eq(h.mode+'/'+h.unit+'/'+h.lo+'/'+h.hi+'/'+h.days,'health/family/4/null/2','formă și sănătate: 4 seturi pe familie, două zile, fără limită de sus');
  ['slabit','recomp',undefined,'altceva'].forEach(function(x){eq(A.volumeMeasure(x).mode,'health',String(x)+': măsura de sănătate');});
  eq(A.volumeStatus(9.5,g),'low','creștere: 9,5 e sub bandă');eq(A.volumeStatus(10,g),'ok','creștere: 10 e în bandă');eq(A.volumeStatus(20,g),'ok','creștere: 20 e în bandă');eq(A.volumeStatus(20.5,g),'high','creștere: peste 20');
  eq(A.volumeStatus(3.5,h),'low','sănătate: 3,5 e sub prag');eq(A.volumeStatus(4,h),'ok','sănătate: 4 e acoperit');eq(A.volumeStatus(31,h),'ok','sănătate: fără „peste”');eq(A.volumeStatus(null,h),'low','nimic = sub prag');
  var fam={'Împins':'push','Ramat':'pull','Squat':'legs','Plank':'core','Flexii':'pull'},F=function(n){return fam[n]||null;};
  var v=A.familyVolume([{name:'Împins',sets:3},{name:'Ramat',sets:1},{name:'Ramat',sets:1},{name:'Flexii',sets:2},{name:'Squat',sets:4},{name:'Plank',sets:2},{name:'Pași',sets:1},null,{name:'Squat',sets:'x'}],F);
  eq(v.push+'/'+v.pull+'/'+v.legs+'/'+v.core,'3/4/4/2','seturile pe familii; ce nu e forță nu intră');
  eq(A.familyVolume(null,F).push,0,'fără listă');
  // la împins, la tras și la picioare se numără doar exercițiile mari; cele mici se adună separat
  var small={'Flexii':1,'Gambe':1},B=function(n){return !small[n];};fam['Gambe']='legs';
  var vb=A.familyVolume([{name:'Ramat',sets:3},{name:'Flexii',sets:3},{name:'Gambe',sets:4},{name:'Squat',sets:2},{name:'Plank',sets:2},{name:'Împins',sets:4}],F,B);
  eq(vb.push+'/'+vb.pull+'/'+vb.legs+'/'+vb.core+'/'+vb.small,'4/3/2/2/7','exercițiile mici nu țin locul celor mari: 3 de biceps și 4 de gambe = 7 „mici”');
  eq(A.healthVolumeVerdict({done:vb,sessions:2}).kind+':'+A.healthVolumeVerdict({done:vb,sessions:2}).low.join('+'),'low:legs+pull','doar gambe la picioare și doar un ramat la tras = sub țintă');
  eq(A.familyVolume([{name:'Flexii',sets:3}],F).pull,3,'fără bigOf, se numără toate (ca înainte)');
  var H=function(o){var r=A.healthVolumeVerdict(o);return r.kind+(r.fam?':'+r.fam+':'+r.v+':'+r.gap:'')+(r.low?':'+r.low.join('+'):'')+(r.kind==='days'?':'+r.sessions:'');};
  eq(H({done:{push:6,pull:6,legs:8},sessions:3}),'ok','săptămână încheiată, tot acoperit');
  eq(H({done:{push:6,pull:2,legs:0},sessions:2}),'low:legs:0:4:legs+pull','cea mai în urmă familie întâi');
  eq(H({done:{push:2,pull:0,legs:0},proj:{push:6,pull:5,legs:8},sessions:1}),'ok','săptămâna în curs: se judecă proiecția, nu zilele');
  eq(H({done:{push:2,pull:0,legs:0},proj:{push:6,pull:3,legs:8},sessions:1}),'low:pull:3:1:pull','proiecția rămâne sub prag la tras');
  eq(H({done:{push:4,pull:4,legs:4},sessions:1}),'days:1','încheiată, o singură zi de forță: ținta e două');
  eq(H({done:{push:1,pull:0,legs:2},sessions:1,easy:true}),'easy','săptămâna ușoară nu se judecă');
  eq(H({}),'low:push:0:4:push+pull+legs','nimic făcut');eq(H(null).split(':')[0],'low','fără date');
  // Paza: niciun program făcut de aplicație nu e „sub țintă” pe măsura de sănătate (altfel panoul ar cere mereu ceva în plus)
  var G=require('./generator.js'),byName={},noFam=[];
  G.EXERCISE_DB.forEach(function(e){byName[e.name]=e;if(!A.MOVE_FAMILY[e.pattern])noFam.push(e.name);});
  eq(noFam.join(', '),'','fiecare mișcare din bibliotecă are o familie');
  var famOf=function(n){return byName[n]?A.MOVE_FAMILY[byName[n].pattern]:null;},bigOf=function(n){return !!(byName[n]&&byName[n].compound);},n=0,under=[];
  ['M','F','N'].forEach(function(sex){[22,47,60,78].forEach(function(age){['incepator','intermediar'].forEach(function(exp){
    [['bodyweight',false],['home_min',false],['home_min',true],['gym',false]].forEach(function(e2){G.allowedDays(e2[0]).forEach(function(days){['echilibrat','glute'].forEach(function(em){
      var r=G.generateProgram({sex:sex,age:age,height:170,weight:70,experience:exp,equipment:e2[0],hasBara:e2[1],days:days,goal:'fit',emphasis:em,morningRoutine:true});
      n++;if(!r||r.errors){under.push('eroare');return;}
      var ent=[],sess=0;
      Object.keys(r.exercises).forEach(function(k){var l=(r.exercises[k].list||[]).filter(function(x){return byName[x.name];});if(l.length)sess++;l.forEach(function(x){ent.push({name:x.name,sets:x.sets});});});
      var v=A.healthVolumeVerdict({done:A.familyVolume(ent,famOf,bigOf),sessions:sess});
      if(v.kind!=='ok')under.push([sex,age,exp,e2[0],days,em,v.kind,v.fam,v.v].join('/'));
    });});});
  });});});
  eq(under.length,0,'toate cele '+n+' de programe generate trec măsura de sănătate, doar din exercițiile mari'+(under.length?' ('+under.slice(0,5).join(' · ')+')':''));
})();

// ═══ v175 — corecturile din audit: jumătăți de set, un exercițiu o singură dată pe săptămână ═══
(function(){
  console.log('\n── v175: pulloverul pe jumătate, un exercițiu într-o singură zi ──');
  var G=require('./generator.js'),DB=G.EXERCISE_DB,by=function(id){return DB.filter(function(e){return e.id===id;})[0];};
  var info=function(n){return {Pullover:{group:'spate',pattern:'pull',half:'piept'},Ramat:{group:'spate',pattern:'pull'},Presa:{group:'piept',pattern:'push_h'}}[n];};
  var sec={pull:{biceps:.5},push_h:{triceps:.5}};
  var v=A.addVolume({},[{name:'Pullover',sets:3}],info,sec);
  eq(v.spate,1.5,'pullover 3 seturi: 1,5 la spate');eq(v.piept,1.5,'… și 1,5 la piept');
  eq(v.biceps===undefined,true,'pulloverul nu dă seturi de ajutor bicepsului (cotul stă aproape drept)');
  var v2=A.addVolume({},[{name:'Ramat',sets:3},{name:'Pullover',sets:3}],info,sec);
  eq(v2.spate,4.5,'ramat 3 + pullover 3 = 4,5 la spate');eq(v2.biceps,1.5,'bicepsul primește doar de la ramat');
  eq(by('db_pullover').half,'piept','în bibliotecă pulloverul e împărțit cu pieptul');
  // un exercițiu apare într-o singură zi pe săptămână: ce e deja în altă zi nu se oferă ca variantă
  var gym={avail:['gantere','banca','bara','aparate','cabluri','bara_tractiuni'],gym:true,used:{}};
  var all=A.swapAlternatives(DB,by('db_ramat_sprijinit'),{avail:gym.avail,gym:true,used:{},max:50});
  var oth=all.list[0].ex.name,wk={};wk[oth]='joi';
  var cut=A.swapAlternatives(DB,by('db_ramat_sprijinit'),{avail:gym.avail,gym:true,used:{},max:50,week:wk});
  eq(cut.list.filter(function(x){return x.ex.name===oth;}).length,0,'varianta din altă zi nu mai e în listă');
  eq(cut.list.length,all.list.length-1,'restul variantelor rămân');
  eq(cut.elsewhere.length,1,'… și e întoarsă separat');eq(cut.elsewhere[0].ex.name+'|'+cut.elsewhere[0].where,oth+'|joi','cu ziua în care e deja');
  eq(all.elsewhere.length,0,'fără hartă a săptămânii, nimic „în altă parte”');
  var usedDay={};usedDay[oth]=1;
  eq(A.swapAlternatives(DB,by('db_ramat_sprijinit'),{avail:gym.avail,gym:true,used:usedDay,max:50,week:wk}).elsewhere.length,0,'ce e în aceeași zi nu se anunță ca „în altă zi”');
})();

// ═══ v175 — programul adus la zi (propus la sfârșit de ciclu, cu ce se schimbă și de ce) ═══
(function(){
  console.log('\n── v175: programul adus la zi ──');
  var G=require('./generator.js'),byN={};G.EXERCISE_DB.forEach(function(e){byN[e.name]=e;});
  var info=function(n){var e=byN[n];return e?{pattern:e.pattern,sub:e.sub||null}:null;};
  var REF=new Date(2026,11,6);
  eq(A.programUpdateDue({custom:true,gen:1,curGen:2,week:8,ref:REF}),true,'program vechi, săptămâna 8: se propune');
  eq(A.programUpdateDue({custom:true,curGen:2,week:8,ref:REF}),true,'fără număr de generator = programul e dinainte');
  eq(A.programUpdateDue({custom:true,gen:1,curGen:2,week:1,later:true,ref:REF}),true,'și în prima săptămână a ciclului următor');
  eq(A.programUpdateDue({custom:true,gen:1,curGen:2,week:1,later:false,ref:REF}),false,'nu în prima săptămână a primului ciclu');
  eq(A.programUpdateDue({custom:true,gen:1,curGen:2,week:5,ref:REF}),false,'nu în mijlocul ciclului: exercițiile rămân aceleași 8 săptămâni');
  eq(A.programUpdateDue({custom:true,gen:2,curGen:2,week:8,ref:REF}),false,'programul e deja la zi');
  eq(A.programUpdateDue({custom:false,gen:1,curGen:2,week:8,ref:REF}),false,'programul standard al ownerului nu se atinge');
  eq(A.programUpdateDue({custom:true,gen:1,curGen:2,week:8,ref:REF,dismissedUntil:'2027-01-31'}),false,'amânat: tace până la dată');
  eq(A.programUpdateDue({custom:true,gen:1,curGen:2,week:8,ref:REF,dismissedUntil:'2026-12-05'}),true,'după dată, propune din nou');
  var D=function(key,label,names){return {key:key,label:label,list:names.map(function(x){var p=x.split('@');return {name:p[0],sets:3,target:p[1]||'10–15'};})};};
  // sală, 4 zile: al doilea squat → spatele coapsei; tracțiunile ca accesoriu → ramat; ramatul de vineri, mutat joi → alt ramat
  var o4=[D('luni','Piept',['Împins gantere bancă plată']),D('marti','Picioare',['Squat cu bara (back squat)','Goblet squat']),
          D('joi','Spate',['Tracțiuni la helcometru (lat pulldown)','Tracțiuni la bară']),D('vineri','Full Body',['Presă picioare (leg press)','Ramat gantere sprijinit pe bancă înclinată'])];
  var n4=[D('luni','Piept',['Împins gantere bancă plată']),D('marti','Picioare',['Squat cu bara (back squat)','Leg curl ȘEZÂND la aparat']),
          D('joi','Spate',['Tracțiuni la helcometru (lat pulldown)','Ramat gantere sprijinit pe bancă înclinată']),D('vineri','Full Body',['Presă picioare (leg press)','Ramat la cablu șezând (seated row)'])];
  ['Goblet squat','Leg curl ȘEZÂND la aparat','Tracțiuni la bară','Ramat gantere sprijinit pe bancă înclinată','Ramat la cablu șezând (seated row)','Tracțiuni la helcometru (lat pulldown)','Presă picioare (leg press)','Squat cu bara (back squat)'].forEach(function(n){assert(!!byN[n],'numele din test există în bibliotecă: '+n);});
  var d4=A.programDiff(o4,n4,info),S=function(d){return d.days.map(function(x){return x.key+(x.from?'<'+x.from:'')+':'+x.changes.map(function(c){return c.kind+'/'+(c.why||'')+(c.at?'@'+c.at:'')+'/'+c.name+(c.old?'<'+c.old:'');}).join(';');}).join(' | ');};
  eq(S(d4),'marti:swap/ham/Leg curl ȘEZÂND la aparat<Goblet squat | joi:swap/pull/Ramat gantere sprijinit pe bancă înclinată<Tracțiuni la bară | vineri:swap/once@joi/Ramat la cablu șezând (seated row)<Ramat gantere sprijinit pe bancă înclinată','4 zile la sală: cele trei schimbări, fiecare cu motivul ei');
  eq(d4.reasons.join(','),'pull,ham,once','motivele, fiecare o dată, în ordinea fixă');
  eq(d4.same,false,'programul diferă');eq(d4.days.length,3,'luni nu apare: nu s-a schimbat nimic');
  eq(A.programDiff(o4,o4,info).same,true,'același program = nimic de propus');
  eq(A.programDiff(o4,o4,info).reasons.length,0,'… și niciun motiv');
  // exercițiul era de două ori pe săptămână (aceeași mișcare în două zile)
  var oD=[D('luni','A',['Fandări în loc','Împins gantere bancă plată']),D('joi','B',['Fandări în loc'])];
  var nD=[D('luni','A',['Fandări în loc','Împins gantere bancă plată']),D('joi','B',['Step-back lunges'])];
  var dd=A.programDiff(oD,nD,info).days;
  eq(dd.length+':'+dd[0].key+':'+dd[0].changes[0].why+':'+dd[0].changes[0].at,'1:joi:once:luni','exercițiul dublat: a doua zi primește altul, cu ziua în care rămâne');
  // ținta proprie a exercițiului
  var dt=A.programDiff([D('luni','A',['Genuflexiuni bodyweight@8–12'])],[D('luni','A',['Genuflexiuni bodyweight@12–25'])],info);
  eq(dt.days[0].changes[0].kind+':'+dt.days[0].changes[0].oldTarget+'>'+dt.days[0].changes[0].target+':'+dt.reasons.join(),'target:8–12>12–25:reps','aceeași mișcare, țintă nouă');
  var ds=A.programDiff([{key:'luni',label:'A',list:[{name:'X',sets:3,target:'8–12'}]}],[{key:'luni',label:'A',list:[{name:'X',sets:4,target:'8–12'}]}]);
  eq(ds.days[0].changes[0].kind+':'+ds.days[0].changes[0].oldSets+'>'+ds.days[0].changes[0].sets,'target:3>4','și numărul de seturi se spune');
  // 5 zile: antrenamentele se reașază (picioarele de marți trec miercuri)
  var o5=[D('luni','Push',['a']),D('marti','Picioare',['b','c']),D('miercuri','Pull',['d']),D('joi','Upper',['e']),D('vineri','Lower',['f'])];
  var n5=[D('luni','Push',['a']),D('marti','Pull',['d']),D('miercuri','Picioare',['b','c']),D('joi','Upper',['e2']),D('vineri','Lower',['f'])];
  var m5=A.programDayMap(o5,n5);
  eq([m5.luni,m5.marti,m5.miercuri,m5.joi,m5.vineri].join(),'luni,miercuri,marti,joi,vineri','zilele se potrivesc după numele antrenamentului');
  var d5=A.programDiff(o5,n5);
  eq(d5.days.map(function(x){return x.key+'<'+(x.from||'')+':'+x.changes.length;}).join(' '),'marti<miercuri:0 miercuri<marti:0 joi<:1','zilele mutate apar și fără schimbări de exerciții');
  eq(d5.reasons.join(),'order,fit','motivul mutării + potrivirea');
  // iese / intră fără pereche
  var dio=A.programDiff([D('luni','A',['a','b'])],[D('luni','A',['a'])]).days[0].changes;
  eq(dio.length+':'+dio[0].kind+':'+dio[0].name,'1:out:b','un exercițiu în minus se spune');
  eq(A.programDiff([D('luni','A',['a','b'])],[D('luni','A',['a'])]).reasons.join(),'out','… cu motivul lui');
  // varianta mai grea a aceluiași exercițiu; un exercițiu mare în locul unuia mic
  var inf2=function(n){return {u:{pattern:'glute',harder:'v',big:true},v:{pattern:'glute',big:true},m:{pattern:'spate_post',big:false},r:{pattern:'pull',big:true}}[n]||null;};
  var dh=A.programDiff([D('luni','A',['u','m'])],[D('luni','A',['v','r'])],inf2);
  eq(dh.days[0].changes.map(function(c){return c.why+':'+c.name+'<'+c.old;}).join(' | ')+' · '+dh.reasons.join(),'hard:v<u | big:r<m · hard,big','varianta mai grea și exercițiul mare au motivul lor');
  var dii=A.programDiff([D('luni','A',['a'])],[D('luni','A',['a','b'])]).days[0].changes;
  eq(dii[0].kind+':'+dii[0].name,'in:b','unul nou, fără pereche, la fel');
  // perechile se fac întâi în aceeași grupă de mișcare, nu după poziție
  var dp=A.programDiff([D('luni','A',['Goblet squat','Tracțiuni la bară'])],[D('luni','A',['Ramat la cablu șezând (seated row)','Presă picioare (leg press)'])],info).days[0].changes;
  eq(dp.map(function(c){return c.name+'<'+c.old;}).join(' | '),'Ramat la cablu șezând (seated row)<Tracțiuni la bară | Presă picioare (leg press)<Goblet squat','tras cu tras, picioare cu picioare');
  // înlocuirile omului
  var nm=function(id){return {r:'Ramat la cablu șezând (seated row)',x:'Presă picioare (leg press)',q:'Altceva',z:'Ramat gantere sprijinit pe bancă înclinată'}[id];};
  var c1=A.programCarrySwaps(n4,{'luni|Împins gantere bancă plată':'q','marti|Goblet squat':'x','joi|Tracțiuni la helcometru (lat pulldown)':'z'},d4.map,nm);
  eq(JSON.stringify(c1.swaps),'{"luni|Împins gantere bancă plată":"q"}','rămâne doar înlocuirea care mai are sens');
  eq(c1.dropped.map(function(x){return x.orig;}).join(' | '),'Goblet squat | Tracțiuni la helcometru (lat pulldown)','originalul a plecat din zi, sau înlocuitorul e deja în altă zi');
  var c5=A.programCarrySwaps(n5,{'marti|b':'q'},d5.map,nm);
  eq(JSON.stringify(c5.swaps),'{"miercuri|b":"q"}','ziua mutată: înlocuirea merge cu antrenamentul ei');
  eq(JSON.stringify(A.programCarrySwaps(n5,{'b':'q','zz':'q'},d5.map,nm).swaps),'{"b":"q"}','înlocuirile vechi, fără zi, rămân cât exercițiul e în program');
  eq(JSON.stringify(A.programCarrySwaps(n5,{'marti|b':'q','joi|e2':'q'},d5.map,nm).swaps),'{"miercuri|b":"q"}','același înlocuitor nu ajunge în două zile');
  eq(A.programCarrySwaps(n5,null,d5.map).dropped.length,0,'fără înlocuiri, nimic');
})();

// ═══ v176 — formă și sănătate: minutele de mișcare, verificarea de formă, varianta scurtă, starea de bine ═══
console.log('\n── v176: mișcarea, verificarea de formă, varianta de 30 de minute, energia ──');
(function(){
  var ref=new Date(2026,11,9); // miercuri, 9 dec 2026; săptămâna = 7–13 dec
  var mv=function(d,m,ex){return {type:'miscare',date:d,exercise:ex||'min',reps:m};};
  var w0=A.moveWeek([],ref);
  eq(w0.total+'/'+w0.target+'/'+w0.left+'/'+w0.ok,'0/150/150/false','fără nimic notat: 0 din 150');
  var w1=A.moveWeek([mv('07.12.2026',30),mv('09.12.2026','45'),mv('13.12.2026',20),mv('06.12.2026',60),mv('14.12.2026',60),{type:'antrenament',date:'08.12.2026',exercise:'Goblet squat',reps:10,kg:20}],ref);
  eq(w1.days.join(),'30,0,45,0,0,0,20','minutele pe zile, doar din săptămâna cerută; forța nu se numără');
  eq(w1.total+'/'+w1.left+'/'+w1.ok,'95/55/false','totalul și cât mai e până la 150');
  eq(A.roDate(w1.mon),'07.12.2026','săptămâna începe lunea');
  var w2=A.moveWeek([mv('07.12.2026',30),mv('08.12.2026',30),mv('10.12.2026',30),mv('12.12.2026',30),mv('13.12.2026',30)],ref);
  eq(w2.total+'/'+w2.left+'/'+w2.ok,'150/0/true','cinci zile de mers de 30 de minute = ținta OMS');
  eq(A.moveWeek([mv('07.12.2026',30,'mers'),mv('07.12.2026',20,'alt')],ref).days[0],50,'două feluri în aceeași zi se adună');
  eq([A.moveMinutes('abc'),A.moveMinutes(-5),A.moveMinutes(29.6),A.moveMinutes(99999)].join(),'0,0,30,600','minutele ciudate: zero, rotunjit, plafon pe zi');
  eq(A.moveWeek([mv('07.12.2026',99999),mv('07.12.2026',50,'alt')],ref).days[0],600,'o zi nu trece de plafon');
  eq(A.MOVE_WALK*5,A.MOVE_TARGET,'cu două zile de forță, cele cinci zile de mers dau exact ținta');

  // talia față de înălțime
  eq(JSON.stringify(A.formWaist(84,175)),'{"v":84,"ratio":0.48,"limit":87.5,"st":"ok"}','talia sub jumătate din înălțime');
  eq(A.formWaist(92,175).st+'/'+A.formWaist(106,175).st,'over/high','peste jumătate / de la 0,6');
  eq(A.formWaist(87.5,175).st,'over','exact jumătate nu mai e „sub”');
  eq(A.formWaist(84,0)+'/'+A.formWaist(0,175)+'/'+A.formWaist(300,175)+'/'+A.formWaist('x',175),'null/null/null/null','fără înălțime sau cu talie imposibilă: nimic');
  // pulsul
  eq(JSON.stringify(A.formPulse(64,70)),'{"v":64,"d":-6,"st":"ok"}','pulsul față de data trecută');
  eq(JSON.stringify(A.formPulse('58')),'{"v":58,"d":null,"st":"ok"}','prima dată nu are cu ce se compara');
  eq(A.formPulse(104,90).st,'high','peste 100 în repaus = de spus medicului');
  eq(A.formPulse(20)+'/'+A.formPulse(200)+'/'+A.formPulse(''),'null/null/null','puls imposibil: nimic');
  eq(A.formBalanceAsk(49)+'/'+A.formBalanceAsk(50)+'/'+A.formBalanceAsk(undefined),'false/true/false','echilibrul se întreabă de la 50 de ani');
  // istoricul
  var fr=function(d,k,v){return {type:'forma',date:d,exercise:k,reps:v};};
  var fh=A.formHistory([fr('01.12.2026','puls',62),fr('06.10.2026','puls',68),fr('01.12.2026','echilibru',1),fr('06.10.2026','echilibru',0),fr('02.12.2026','puls',999),fr('02.12.2026','echilibru',5)],
    [{date:'01.12.2026',waist:88},{date:'06.10.2026',waist:91},{date:'03.12.2026',weight:80,waist:null}]);
  eq(fh.pulse.map(function(x){return x.v;}).join()+' · '+fh.balance.map(function(x){return x.v;}).join()+' · '+fh.waist.map(function(x){return x.v;}).join(),'68,62 · 0,1 · 91,88','de la cea mai veche; valorile imposibile nu intră');
  eq(A.roDate(fh.last),'01.12.2026','ultima zi cu ceva notat');
  eq(A.formHistory([],[]).last,null,'nimic notat');
  // când se propune
  eq(A.formCheckDue({week:8,later:false,cycle:1,ref:ref}),true,'săptămâna ușoară: se propune');
  eq(A.formCheckDue({week:1,later:true,cycle:2,ref:ref}),true,'prima săptămână a ciclului următor: tot acolo');
  eq(A.formCheckDue({week:1,later:false,cycle:1,ref:ref})+'/'+A.formCheckDue({week:5,later:true,cycle:2,ref:ref}),'false/false','nu la început și nu la mijloc de ciclu');
  eq(A.formCheckDue({week:8,cycle:1,doneId:1,ref:ref})+'/'+A.formCheckDue({week:1,later:true,cycle:2,doneId:'1',ref:ref}),'false/false','o dată pe capăt de ciclu');
  eq(A.formCheckDue({week:8,cycle:2,doneId:1,ref:ref}),true,'la capătul următor, din nou');
  eq(A.formCheckDue({week:8,cycle:1,lastN:A.dayNum(ref)-5,ref:ref})+'/'+A.formCheckDue({week:8,cycle:1,lastN:A.dayNum(ref)-20,ref:ref}),'false/true','făcută de curând din Progres: nu se mai cere');
  eq(A.formCheckDue({week:8,cycle:1,dismissedUntil:'2026-12-20',ref:ref})+'/'+A.formCheckDue({week:8,cycle:1,dismissedUntil:'2026-12-01',ref:ref}),'false/true','„Nu acum” amână');

  // varianta de 30 de minute
  var W=function(p,d,x,cur){return {p:p,d:d,x:x?1:0,cur:!!cur};};
  eq(JSON.stringify(A.shortPlanDue({weeks:[W(4,4),W(4,2),W(4,1),W(4,0,0,1)],ref:ref})),'{"p":8,"d":3}','două săptămâni încheiate sub trei sferturi');
  eq(A.shortPlanDue({weeks:[W(4,2),W(4,3),W(4,0,0,1)],ref:ref}),null,'trei din patru = exact trei sferturi, nu sub');
  eq(JSON.stringify(A.shortPlanDue({weeks:[W(3,2),W(3,2),W(3,1,0,1)],ref:ref})),'{"p":6,"d":4}','două din trei, două săptămâni la rând');
  eq(A.shortPlanDue({weeks:[W(4,1),W(4,4),W(4,0,0,1)],ref:ref})+'/'+A.shortPlanDue({weeks:[W(4,4),W(4,1),W(4,0,0,1)],ref:ref}),'null/null','o singură săptămână slabă nu ajunge');
  eq(A.shortPlanDue({weeks:[W(4,1,1),W(4,1),W(4,0,0,1)],ref:ref}),null,'săptămâna cu boală sau durere nu se pune');
  eq(A.shortPlanDue({weeks:[W(4,0),W(4,0),W(4,0,0,1)],ref:ref}),null,'două săptămâni fără niciun antrenament = pauză, nu lipsă de timp');
  eq(A.shortPlanDue({weeks:[W(4,1),W(4,1,0,1)],ref:ref}),null,'săptămâna de acum nu se judecă');
  eq(A.shortPlanDue({weeks:[W(4,1),W(4,1),W(4,0,0,1)],time:30,ref:ref}),null,'cine e deja pe 30 de minute nu mai primește propunerea');
  eq(A.shortPlanDue({weeks:[W(4,1),W(4,1),W(4,0,0,1)],dismissedUntil:'2026-12-31',ref:ref}),null,'amânată');
  eq(A.shortPlanDue({weeks:[W(1,0),W(1,0)],ref:ref})+'/'+A.shortPlanDue({}),'null/null','un singur antrenament plănuit sau nimic: nu se propune');

  // energia în zilele cu antrenament
  var rows=[],d;
  var en=function(day,v,tr){rows.push({type:'rating',date:(day<10?'0':'')+day+'.11.2026',exercise:'energy',note:String(v)});if(tr)rows.push({type:'antrenament',date:(day<10?'0':'')+day+'.11.2026',exercise:'Goblet squat',set:1,reps:10,kg:20});};
  [[2,8,1],[3,6,0],[4,7,1],[5,6,0],[6,8,1],[7,5,0],[9,7,1],[10,6,0]].forEach(function(x){en(x[0],x[1],x[2]);});
  rows.push({type:'rating',date:'11.11.2026',exercise:'sleep',note:'3'},{type:'antrenament',date:'12.11.2026',exercise:'Pași parcurși (țintă zilnică)',set:1,reps:8000,kg:0},{type:'rating',date:'12.11.2026',exercise:'energy',note:'6'},{type:'rating',date:'02.12.2026',exercise:'energy',note:'1'});
  d=A.energyByTraining(rows,new Date(2026,10,1),new Date(2026,11,1),function(n){return n.indexOf('Pași')<0;});
  eq(JSON.stringify(d),'{"trained":{"days":4,"energy":7.5},"other":{"days":5,"energy":5.8},"d":1.7,"st":"up"}','media energiei în zilele cu forță față de celelalte; pașii nu fac zi de antrenament, somnul și luna următoare nu intră');
  eq(A.energyByTraining(rows.slice(0,10),new Date(2026,10,1),new Date(2026,11,1)),null,'sub patru zile notate de un fel: nimic');
  var same=[];[[2,7,1],[3,7,0],[4,6,1],[5,7,0],[6,7,1],[7,6,0],[9,7,1],[10,7,0]].forEach(function(x){same.push({type:'rating',date:'0'+x[0]+'.11.2026'.slice(0),exercise:'energy',note:String(x[1])});if(x[2])same.push({type:'antrenament',date:'0'+x[0]+'.11.2026',exercise:'a',set:1,reps:5,kg:5});});
  same=same.map(function(r){r.date=r.date.replace(/^0(\d\d)\./,'$1.');return r;});
  eq(A.energyByTraining(same,new Date(2026,10,1),new Date(2026,11,1)).st,'same','sub o jumătate de punct = cam la fel');
  var down=rows.map(function(r){return r.type==='rating'&&r.exercise==='energy'?{type:r.type,date:r.date,exercise:r.exercise,note:String(11-(+r.note))}:r;});
  eq(A.energyByTraining(down,new Date(2026,10,1),new Date(2026,11,1),function(n){return n.indexOf('Pași')<0;}).st,'down','și invers, spus cinstit');
})();

// ═══ SUPERSETURI: ce se leagă, pauza, timpul câștigat, ordinea; plus invarianți pe programele generate și pe cel standard ═══
(function(){
  console.log('\n▸ superseturi: regulile');
  var G=require('./generator.js');
  var it=function(name,star,sets,x){
    var d=G.byName(name)||{},eq=d.equipment||[],o={name:name,pattern:d.pattern,sub:d.sub,compound:!!d.compound,star:!!star,sets:sets||3,eq:eq,plate:null,dbN:d.oneDb?1:2};
    for(var k in (x||{}))o[k]=x[k];return o;
  };
  var IMP='Împins gantere bancă orizontală 0°',RAM='Ramat un braț sprijinit pe bancă',LAT='Ridicări laterale cu gantere',SQ='Goblet squat',RDL='Îndreptări românești cu gantere',CALF='Ridicări pe vârfuri',TRI='Extensii triceps cu ganteră',BIC='Flexii biceps alternante',ROW='Bent-over row cu bara',HIP='Hip thrust cu bara pe bancă plată';
  [IMP,RAM,LAT,SQ,RDL,CALF,TRI,BIC,ROW,HIP].forEach(function(n){assert(!!G.byName(n),'exercițiul din probă există: '+n);});
  var why=function(l,o){return A.supersetBlock(l,0,l.length-1,o);};
  eq(why([it(IMP,1),it(RAM)]),'','împins + tras: se leagă');
  eq(why([it(IMP,1),it(TRI)]),'muschi','împins + triceps: același mușchi');
  eq(why([it(SQ,1),it(RDL,1)]),'muschi','genuflexiuni + îndreptări: nu');
  eq(why([it(HIP,1),it(ROW,1)]),'aparat','două exerciții cu bara: nu');
  eq(why([it(IMP),it(LAT),it(BIC)]),'','ce e între ele nu lucrează bicepsul: se poate aduce mai devreme');
  eq(why([it(IMP),it(BIC),it(RAM)]),'ordine','al doilea ar obosi mușchiul celui sărit');
  eq(why([it(IMP,0,3,{plate:'db'}),it(RAM,0,3,{plate:'db'})]),'gantere','ganterele cu discuri: trei mânere, ai două');
  eq(why([it(IMP,0,3,{plate:'db'}),it(RAM,0,3,{plate:'db'})],{db2:1}),'','cu a doua pereche: se leagă');
  eq(why([it(SQ,0,3,{plate:'db',dbN:1,need:{5:4}}),it(RAM,0,3,{plate:'db',dbN:1,need:{5:4}})],{counts:{5:6}}),'greu','genuflexiuni cu greutate + ramat: două mișcări mari care te lasă fără suflu');
  eq(why([it(IMP,0,3,{need:{5:4}}),it(RAM,0,3,{need:{5:4}})],{counts:{5:6}}),'discuri','discurile numărate nu ajung pentru amândouă');
  eq(why([it(IMP,0,3,{need:{5:4}}),it(RAM,0,3,{need:{5:2}})],{counts:{5:6}}),'','ajung la fix');
  eq(why([it(IMP),it(RAM,0,3,{first:true})]),'nou','un exercițiu nou se face întâi separat');
  eq(why([{name:'ceva scris de om',pattern:null},it(RAM)]),'necunoscut','exercițiul scris de om nu se leagă');
  eq(A.supersetRest({star:true},{})+'/'+A.supersetRest({},{})+'/'+A.supersetRest({star:true},{},60),'120/90/60','pauza: 2 minute cu un exercițiu de bază, altfel 90 s; pauza aleasă de om rămâne');
  eq(A.supersetSaved({sets:3},{sets:3}),210,'3 + 3 seturi: 6 × 90 s față de 3 × (20 + 90)');
  eq(A.supersetSaved({star:true,sets:4},{sets:3}),4*150+3*90-(3*140+150),'seturile rămase singure își păstrează pauza lor');
  eq(JSON.stringify(A.supersetOrder(5,[{a:0,b:3}])),'[0,3,1,2,4]','al doilea vine imediat după primul');
  eq(JSON.stringify(A.supersetOrder(3,[])),'[0,1,2]','fără perechi: ordinea din plan');
  eq(JSON.stringify(A.supersetPairs([]))+JSON.stringify(A.supersetPairs(null)),'[][]','nimic de legat');

  // invarianți: pe toate programele, cu gantere fixe, cu discuri și cu a doua pereche
  var n=0,withP=0,bad=[];
  ['bodyweight','home_min','gym'].forEach(function(e2){[2,3,4,5,6].forEach(function(days){['incepator','intermediar'].forEach(function(exp){['M','F'].forEach(function(sex){
    var r;try{r=G.generateProgram({sex:sex,age:35,height:175,weight:75,experience:exp,equipment:e2,hasBara:true,days:days,goal:'fit',morningRoutine:true});}catch(e){return;}
    Object.keys((r&&r.exercises)||{}).forEach(function(d){
      var l=r.exercises[d].list;if(!l.some(function(x){return x.star;}))return;
      [[0,{}],[1,{}],[1,{db2:1}],[0,{fixed:60}]].forEach(function(v){
        var L=l.map(function(x){var q=it(x.name,x.star,x.sets);if(v[0])q.plate=q.eq.indexOf('bara')>=0?'bar':q.eq.indexOf('gantere')>=0?'db':null;return q;});
        var ps=A.supersetPairs(L,v[1]),ord=A.supersetOrder(L.length,ps),used={};n++;if(ps.length)withP++;
        if(ps.length>2)bad.push('peste 2 perechi');
        if(ord.slice().sort(function(a,b){return a-b;}).join()!==L.map(function(_,i){return i;}).join())bad.push('se pierde un exercițiu');
        ps.forEach(function(p){
          if(used[p.a]||used[p.b]||p.a>=p.b)bad.push('exercițiu în două perechi');used[p.a]=used[p.b]=1;
          if(A.supersetBlock(L,p.a,p.b,v[1]))bad.push('pereche nepermisă '+L[p.a].name+' + '+L[p.b].name);
          if(L[p.a].pattern===L[p.b].pattern)bad.push('aceeași mișcare '+L[p.a].name);
          if(p.saved<60||p.saved>720)bad.push('timp câștigat ciudat '+p.saved);
          if(p.rest<60)bad.push('pauză prea scurtă');
        });
      });
    });
  });});});});
  assert(n>300&&withP>n*0.4,'am verificat destule antrenamente ('+n+', '+withP+' cu perechi)');
  assert(!bad.length,'invarianții superseturilor pe toate programele: '+bad.slice(0,5).join('; '));
})();

console.log('\n── Copia automată (v216): citirea fișierului și paza lui ──');
(function(){
  var key=function(r){return r.date+'|'+r.type+'|'+r.exercise+'|'+(r.set||'');};
  var set=function(d,x,s,ts){return {type:'antrenament',date:d,exercise:x,set:s,ts:ts||1};};
  var ck=function(o){o.key=key;return A.copyCheck(o);};
  assert(A.copyRead('').kind==='gol'&&A.copyRead('  \n').kind==='gol','fișier gol');
  assert(A.copyRead('{"a":1}').kind==='strain'&&A.copyRead('{"rows":[').kind==='strain'&&A.copyRead('null').kind==='strain','fișier străin sau tăiat');
  assert(A.copyRead('{"rows":[]}').kind==='copie','copia aplicației');
  assert(A.textSig('abc')===A.textSig('abc')&&A.textSig('abc')!==A.textSig('abd')&&A.textSig('')!==A.textSig('0'),'amprenta deosebește textele');
  var many=[];for(var i=0;i<60;i++)many.push(set('0'+(1+i%9)+'.12.2026','X'+i,1));
  var r=ck({rows:[],fileRows:many,own:true,wrote:60});
  assert(!r.ok&&r.why==='gol'&&r.sets===60&&r.last==='09.12.2026','telefon gol: nu scrie, nici în fișierul lui');
  r=ck({rows:[{type:'masuratoare',date:'10.12.2026',exercise:''}],fileRows:many});
  assert(!r.ok&&r.why==='gol','doar o cântărire pe telefon = tot fără antrenamente');
  assert(ck({rows:many,fileRows:[],wrote:0}).ok,'fișier nou: scrie');
  assert(ck({rows:many.concat(set('10.12.2026','N',1)),fileRows:many}).ok,'telefonul are tot ce e în fișier, plus ceva: scrie');
  r=ck({rows:many,fileRows:many.concat(set('10.12.2026','N',1),{type:'rir',date:'10.12.2026',exercise:'N'})});
  assert(!r.ok&&r.why==='lipsa'&&r.sets===1&&r.other===1&&r.last==='10.12.2026','un singur set de pe alt telefon oprește scrierea');
  assert(ck({rows:many,deleted:{'10.12.2026|antrenament|N|1':5},fileRows:many.concat(set('10.12.2026','N',1,3))}).ok,'un set șters pe telefon nu întreabă');
  r=ck({rows:[set('01.12.2026','A',1,5)],fileRows:[set('01.12.2026','A',1,9)]});
  assert(!r.ok&&r.why==='lipsa','o corectură mai nouă în fișier contează');
  assert(ck({rows:[set('01.12.2026','A',1,9)],fileRows:[set('01.12.2026','A',1,5)]}).ok,'corectura de pe telefon e mai nouă: scrie');
  assert(ck({rows:many.slice(A.COPY_OWN_MISS),fileRows:many,own:true}).ok,'câteva rânduri lipsă din propriul fișier nu întreabă');
  assert(!ck({rows:many.slice(A.COPY_OWN_MISS+1),fileRows:many,own:true}).ok,'multe rânduri lipsă din propriul fișier întreabă');
  assert(ck({rows:many.slice(0,20),fileRows:[],wrote:60}).why==='putin','fișier necitit și jurnal înjumătățit: întreabă');
  assert(ck({rows:many.slice(0,40),fileRows:[],wrote:60}).ok,'fișier necitit, jurnalul aproape întreg: scrie la loc');
  assert(ck({rows:[],fileRows:[]}).ok,'amândouă goale');
})();

// ── Planul te așteaptă: săptămâna fără antrenament nu se numără ──
(function(){
  console.log('── Planul te așteaptă ──');
  var AN='07.09.2026'; // luni
  function wk(k,o){var d=A.fromDayNum(A.dayNum(AN)+(k-1)*7+((o&&o.d)||0));return Object.assign({type:'antrenament',date:A.isoOfNum(A.dayNum(d)).split('-').reverse().join('.'),exercise:'X',set:1,reps:8,kg:20},o&&o.f||{});}
  function mon(k){return A.isoOfNum(A.dayNum(AN)+(k-1)*7);}
  function day(k,d){return A.fromDayNum(A.dayNum(AN)+(k-1)*7+(d||0));}
  function pos(rows,ref,o){o=o||{};var w=A.waitWeeks(AN,o.held||[],o.from||mon(1),rows,ref,null,A.returnInfo(rows,ref,null,o.skip));var c=A.cyclePos(AN,(o.held||[]).concat(w),ref);return c.cycle+'/'+c.week+(c.held?'h':'');}
  var full=[];for(var i=1;i<=10;i++)full.push(wk(i,{d:3})); // joia
  for(var k=1,ok=true;k<=10;k++){var c=A.cyclePos(AN,[],day(k,3));if(pos(full.slice(0,k),day(k,3))!==c.cycle+'/'+c.week)ok=false;}
  assert(ok,'fără săptămâni goale: numărătoarea e cea dinainte');
  // o săptămână goală (4): în a cincea din calendar ești tot în săptămâna 4
  var r=full.slice(0,3);
  eq(pos(r,day(4,3)),'1/4','în săptămâna goală încă deschisă: numărul ei');
  eq(pos(r,day(5,0)),'1/4','o săptămână goală: rămâi la 4');
  eq(JSON.stringify(A.waitBack(AN,[],A.waitWeeks(AN,[],mon(1),r,day(5,0)),r,day(5,0))),'{"weeks":1,"easy":false}','„bine ai revenit”');
  var r5=r.concat([wk(5)]);
  eq(A.waitBack(AN,[],A.waitWeeks(AN,[],mon(1),r5,day(5,0)),r5,day(5,0)).weeks,1,'… și cât faci primul antrenament');
  eq(A.waitBack(AN,[],A.waitWeeks(AN,[],mon(1),r5,day(5,2)),r5,day(5,2)),null,'… nu și la al doilea din săptămână');
  eq(pos(r5,day(6)),'1/5','săptămâna următoare: 5');
  // pauză de trei săptămâni din 4: revenirea (rv) nu se numără nici ea, apoi 4
  eq(pos(r5.slice(0,3),day(5,3)),'1/4h','ai lipsit exact 14 zile: e deja revenire');
  eq(pos(r,day(7)),'1/4h','trei săptămâni goale: tot 4, iar săptămâna de revenire nu se numără');
  var rr=r.concat([wk(7,{f:{rv:1}}),wk(8,{f:{rv:1}})]);
  eq(pos(rr,day(8)),'1/4h','a doua săptămână de revenire: tot 4');
  eq(pos(rr,day(9)),'1/4','după revenire: săptămâna 4, întreagă');
  eq(pos(rr.concat([wk(9)]),day(10)),'1/5','apoi 5');
  eq(pos(r.concat([wk(7)]),day(7,2),{skip:mon(7)}),'1/4','„merg direct pe greutățile de dinainte”: săptămâna se numără');
  eq(pos(r.concat([wk(7)]),day(8),{skip:mon(7)}),'1/5','… deci urmează 5');
  // o săptămână în care revenirea se termină la mijloc și mai e un antrenament obișnuit se numără
  eq(pos(r.concat([wk(7,{d:2,f:{rv:1}}),wk(8,{f:{rv:1}}),wk(9,{f:{rv:1}}),wk(9,{d:4})]),day(10)),'1/5','revenire + un antrenament obișnuit: se numără');
  // pauza în locul săptămânii ușoare
  var r7=full.slice(0,7);
  eq(pos(r7,day(9)),'2/1','săptămâna ușoară goală: pauza i-a ținut locul, începe ciclul 2');
  eq(JSON.stringify(A.waitBack(AN,[],A.waitWeeks(AN,[],mon(1),r7,day(9)),r7,day(9))),'{"weeks":1,"easy":true}','… și fraza spune asta');
  eq(pos(r7,day(11)),'2/1h','mai multe săptămâni goale: ciclul 2 așteaptă la săptămâna 1');
  // de la o dată încolo; trecutul rămâne
  eq(pos(r.concat([wk(5)]),day(6),{from:mon(6)}),'1/6','săptămâna goală dinainte de pornire se numără ca înainte');
  // săptămâna ținută de om și cea goală nu se numără de două ori
  eq(pos(r,day(5),{held:[mon(4)]}),'1/4','ținută de om și goală: o singură dată');
  eq(A.waitBack(AN,[mon(4)],[],r,day(5)),null,'pauza aleasă de om nu cere „bine ai revenit”');
  // de când se aplică
  eq(A.waitFrom([],day(5,2)),mon(5),'fără jurnal: săptămâna de acum');
  eq(A.waitFrom([wk(5)],day(5,2)),mon(5),'ai lucrat săptămâna asta: săptămâna de acum');
  eq(A.waitFrom([wk(4)],day(5,2)),mon(5),'ai lucrat săptămâna trecută: săptămâna de acum');
  eq(A.waitFrom([wk(2,{d:4})],day(5,2)),mon(3),'ești plecat de două săptămâni: prima goală');
  // invariant: numărul săptămânii nu scade niciodată și nu sare peste nicio săptămână, oricum ai lipsi
  var bad=0,seed=7;function rnd(){seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;}
  for(var t=0;t<200;t++){
    var rows=[],prev=0;
    for(var w=1;w<=30;w++){
      var ret=A.returnInfo(rows,day(w));
      if(rnd()<0.65)rows.push(wk(w,{f:ret?{rv:1}:{}}));
      var c2=A.cyclePos(AN,A.waitWeeks(AN,[],mon(1),rows,day(w,6),null,A.returnInfo(rows,day(w,6))),day(w,6));
      if(c2.absWeek<prev||c2.absWeek>prev+1)bad++;prev=c2.absWeek;
    }
  }
  eq(bad,0,'200 de jurnale la întâmplare: săptămâna urcă din una în una, niciodată înapoi');
})();

(function(){
  console.log('\n▸ v223 — Ganterele pe care le ai');
  var g=A.gearClean({handle:0,fixed:['8',4,4,6,-2,900,7.5],dbStep:2});
  eq(g.fixed.join(),'4,6,7.5,8','lista curată, în ordine, fără dubluri');eq(A.gearClean({handle:2,fixed:[4]}).fixed,undefined,'gantere cu discuri: fără listă');
  eq(A.gearClean({handle:0,fixed:[]}).fixed,undefined,'nimic bifat: ca înainte');
  var S={set:[4,6,7.5,8,12]};
  eq(JSON.stringify(A.loadableNear(9,0,S)),'{"down":8,"up":12}','9 kg: între 8 și 12');eq(JSON.stringify(A.loadableNear(20,0,S)),'{"down":12,"up":null}','peste cea mai grea: nimic în sus');
  eq(JSON.stringify(A.loadableNear(2,0,S)),'{"down":4,"up":4}','sub cea mai ușoară: ea');
  eq([A.loadStep(4,0,S,-1),A.loadStep(4,0,S,1),A.loadStep(8,0,S,1),A.loadStep(12,0,S,1),A.loadStep(0,0,S,1),A.loadStep(7.5,0,S,-1)].join(),'4,6,12,12,4,6','− / + sar doar între ele');
  eq(A.loadMax(0,S),12,'cea mai grea');eq(A.plateShort(9,0,S),null,'niciun disc de numărat');eq(A.plateLoad(8,0,S).exact&&!A.plateLoad(9,0,S).exact,true,'8 există, 9 nu');
  eq(A.startProfile({equipment:'home_min',flatBench:true,days:[0,2]}).flatBench+'|'+A.startProfile({equipment:'gym',flatBench:true,days:[0,2]}).flatBench,'true|false','banca dreaptă ține doar de acasă');
})();

(function(){
  console.log('\n▸ v224 — Greutatea cu care pornește un începător');
  var near=function(set){return function(k){return A.loadableNear(k,0,{set:set});};},F=function(o){var r=A.firstWeight(o);return r&&r.how+':'+r.kg;};
  eq(F({bar:20,startKg:10}),'bar:20','la bară: bara goală');eq(F({stack:true}),'stack:null','la aparat: știftul, fără cifră');
  eq(F({startKg:10,sex:'M',age:30,near:near([4,6,8,12])}),'set:8','bărbat: în jos, la ce are');eq(F({startKg:10,sex:'F',age:30,near:near([4,6,8])}),'set:6','femeie');
  eq(F({startKg:10,sex:'F',age:62,near:near([4,6,8])}),'set:4','de la 60 de ani, mai ușor');eq(F({startKg:10,sex:'N',near:near([7])}),'set:7','sex nespus: la mijloc');
  eq(F({startKg:5,sex:'F',near:near([10,20])}),'light:10','cea mai ușoară a lui e grea: o spune');eq(F({startKg:3,sex:'F',age:70}),'about:1','nu știm ce are: „cam”');
  eq(A.firstWeight({sex:'M'}),null,'exercițiu fără greutate de pornire');eq(A.firstWeight(null),null,'nimic');
})();

(function(){
  console.log('\n▸ v225, v243 — Mi s-a schimbat programul');
  var D=function(u,f,n){return A.busyDays(u,f,n).join();};
  eq(D([0,1,3,4],0,2),'0,3','cele mai depărtate zile obișnuite');eq(D([0,2,4],0,2),'0,4','trei zile');eq(D([0,1],0,2),'0,3','zile lipite: a doua se mută');
  eq(D([0,2,4],4,2),'4,6','vineri: vineri și duminică');eq(D([0,2],5,2),'5','sâmbătă: una singură');eq(D([0,2,4],2,1),'2','mai e nevoie de una');eq(D([0],6,1),'6','nicio zi obișnuită rămasă');eq(D([0,2],0,0),'','nimic de pus');
  var L=function(k){return {k:k,bw:false};},W=[L('luni'),null,L('miercuri'),null,L('vineri'),null,null];
  var P=function(o){return A.changePlan(Object.assign({mode:'short',kit:null,from:'2026-12-14',until:'2026-12-27',mon:'2026-12-14',first:0,done:0,full:0,week:function(){return W;},no:function(){return 4;}},o));};
  var S=function(p,m){var w=p.plans[m];return w?w.days.map(function(x){return x?(x.k==='~scurt'?'s':'f')+(x.bw==='g'?'g':x.bw?'b':''):'-';}).join('')+(w.hold?'|h':'')+'|'+w.from:'neschimbată';};
  var p=P({}),k=Object.keys(p.plans);
  eq([p.from,p.until,k.join(),p.n,p.days.join('')].join('|'),'2026-12-14|2026-12-27|2026-12-14,2026-12-21|4|04','două săptămâni, câte două antrenamente scurte');eq(S(p,k[0]),'s---s--|h|0','luni și vineri; nu se numără');
  eq(k.every(function(x){return A.weekPlanValid(p.plans[x],['luni','miercuri','vineri'])&&p.plans[x].busy===1;}),true,'săptămâni schimbate obișnuite');
  p=P({first:3,done:1,full:1});eq(p.from+'|'+S(p,'2026-12-14'),'2026-12-17|f-f-s--|3','miercuri, cu un antrenament făcut: mai vine unul, iar săptămâna se numără');
  p=P({first:5,until:'2027-01-03'});eq(S(p,'2026-12-14')+' '+Object.keys(p.plans).length,'neschimbată 2','sâmbătă: nicio zi nouă în weekend, doar cele două săptămâni');
  eq(S(P({first:3,done:2,full:2}),'2026-12-14'),'f-f-s--|3','două făcute, ceri de azi: vineri rămâne, scurt');
  p=P({from:'2026-12-16',until:'2026-12-23'});eq(S(p,'2026-12-14')+' '+S(p,'2026-12-21'),'f-s-s--|2 s-s-f--|0','de miercuri până miercuri: zilele ei devin scurte, niciuna nu dispare');
  p=P({until:'2026-12-14'});eq(S(p,'2026-12-14')+' '+p.n,'s-f-f--|0 1','doar azi: unul scurt, restul întreg');eq(S(P({until:'2026-12-15'}),'2026-12-14'),'s-f-f--|0','luni și marți');
  p=P({from:'2026-12-15',until:'2026-12-21'});eq(S(p,'2026-12-14')+' '+S(p,'2026-12-21')+' '+p.list.join(),'f-s-s--|1 s-f-f--|0 2026-12-16,2026-12-18,2026-12-21','de marți până luni');
  // săptămâna 8 prinsă în perioadă trece o singură dată, apoi ciclul nou așteaptă la săptămâna 1
  var C8=function(m,h){return ((8+(A.dayNum(m)-A.dayNum('2026-12-14'))/7-(h||[]).filter(function(x){return x<m;}).length-1)%8)+1;};
  p=P({until:'2027-01-10',no:C8});eq(Object.keys(p.plans).map(function(m){return p.plans[m].hold?'h':'-';}).join('')+' '+C8('2027-01-11',p.held),'-hhh 1','săptămâna ușoară nu se repetă');
  eq(S(P({first:1,done:1,full:0}),'2026-12-14'),'f-s----|h|1','cel făcut era scurt: săptămâna tot nu se numără');
  p=P({ext:function(m,d){return d===4;}});eq(S(p,'2026-12-14')+' '+p.days.join(''),'s-s----|h|0 02','vineri e cu instructorul: celelalte două');
  p=P({mode:'full',kit:'bw'});eq([S(p,'2026-12-14'),p.n,p.ch,p.held.length].join(' '),'fb-fb-fb--|h|0 6 6 2','aceleași zile, doar cu corpul; programul așteaptă');
  p=P({mode:'full',kit:'g',until:'2026-12-14'});eq(S(p,'2026-12-14'),'fg-f-f--|0','doar azi cu gantere: săptămâna se numără');eq(A.weekDayKey(p.plans['2026-12-14'].days[0]),'luni~gan','cheia variantei cu gantere');
  p=P({mode:'none',from:'2026-12-17',until:'2026-12-29'});eq([S(p,'2026-12-14'),S(p,'2026-12-21'),S(p,'2026-12-28'),p.n].join(' '),'f-f----|3 -------|h|0 --f-f--|0 0','pauză: vineri, apoi o săptămână întreagă');
  p=P({mode:'none',no:function(m){return m==='2026-12-14'?8:1;}});eq(S(p,'2026-12-14')+' '+S(p,'2026-12-21'),'-------|0 -------|h|0','pauza ține loc de săptămână ușoară');
  eq(P({mode:'full'}).ch,0,'nimic ales: nimic schimbat');eq(P({until:'2026-12-01'}).ch,0,'date pe dos: nimic');eq([A.weekBaseKey('luni~gan').k,A.weekBaseKey('luni~gan').bw,A.weekBaseKey('luni~bw').bw,A.weekBaseKey('luni').bw].join(),'luni,g,true,false','cheile se desfac la loc');
  p=P({});
  eq([!!A.busyAt(p,'2026-12-14'),!!A.busyAt(p,p.until),!!A.busyAt(p,'2026-12-13'),!!A.busyAt({from:'x'},'2026-12-14'),!!A.busyAt(null,'2026-12-14')].join(),'true,true,false,false,false','cât ține');
})();

(function(){
  console.log('\n▸ v226 — Mersul în reprize');
  var R=function(mons,per,note){var o=[];mons.forEach(function(m){for(var i=0;i<5;i++){var d=A.fromDayNum(A.dayNum(m)+i);o.push({type:'miscare',date:d.toLocaleDateString('ro-RO',{day:'2-digit',month:'2-digit',year:'numeric'}),exercise:'min',reps:per||30,note:note||''});}});return o;};
  var W=['2026-11-16','2026-11-23','2026-11-30','2026-12-07'],ref=new Date(2026,11,15),I=function(r,st){var x=A.walkIntervals(r,ref,st);return [x.can,x.done,x.ever,x.show].join();};
  eq(I(R(W)),'true,false,false,true','patru săptămâni cu 150 de minute');eq(I(R(W.slice(1))),'false,false,false,false','trei: încă nu');eq(I(R(W,25)),'false,false,false,false','patru cu 125: nu');
  eq(I(R(['2026-09-07','2026-09-14','2026-09-21','2026-09-28'])),'false,false,false,false','prea demult');
  eq(I(R(W.concat('2026-12-14'))),'true,false,false,true','săptămâna de acum nu contează la cele patru');
  eq(I(R(W).concat({type:'miscare',date:'14.12.2026',exercise:'min',reps:30,note:'iv'})),'true,true,true,false','făcut săptămâna asta: o dată pe săptămână');
  eq(I([{type:'miscare',date:'10.12.2026',exercise:'min',reps:30,note:'iv'}]),'true,false,true,true','cine l-a făcut o dată îl are în fiecare săptămână');
  eq(I(R(W),{no:1}),'true,false,false,false','refuzat: nu mai apare');eq(I(R(W),{wk:['a','b','c','d']}),'true,false,false,false','nefolosit patru săptămâni: nu mai insistă');eq(I(R(W),{wk:['a','b','c','2026-12-14']}),'true,false,false,true','rămâne toată săptămâna');
})();

(function(){
  console.log('\n▸ Aparatele de mișcare: cum e aparatul, ce se notează, ce propune antrenorul');
  var F=function(k,s){return A.cardioFields(k,s&&A.cardioSpec(k,s)).map(function(f){return f.k+(f.main?'*':'')+(f.words?'w':'');}).join();};
  var max=function(k,s,f){return A.cardioFields(k,A.cardioSpec(k,s)).filter(function(x){return x.k===f;})[0].max;};
  // fiecare combinație de răspunsuri dă un profil curat și cel puțin minutele, fără cifre pe care aparatul nu le are
  var n=0,bad=[];
  A.CARDIO_KINDS.forEach(function(k){
    (function walk(s,done){
      var q=A.cardioAsk(k,s).filter(function(x){return done.indexOf(x.k)<0;})[0];
      if(q){(q.multi?[[],q.v]:q.v).forEach(function(v){var t=JSON.parse(JSON.stringify(s));t[q.k]=v;walk(t,done.concat(q.k));});return;}
      n++;var c=A.cardioSpec(k,s),fs=A.cardioFields(k,c),ks=fs.map(function(f){return f.k;});
      if(JSON.stringify(c)!==JSON.stringify(A.cardioSpec(k,c)))bad.push('nu e stabil '+k+JSON.stringify(s));
      A.cardioAsk(k,c).forEach(function(x){if(JSON.stringify(c[x.k])!==JSON.stringify(s[x.k]))bad.push('răspuns schimbat '+k+' '+x.k+JSON.stringify(s));});
      if(ks.some(function(x,i){return ks.indexOf(x)!==i;}))bad.push('cifră de două ori '+k+JSON.stringify(s));
      if(ks.indexOf('i')>=0!==(!!c.incl&&c.incl!=='none'))bad.push('înclinare '+k+JSON.stringify(s));
      if(c.fel==='afara'&&ks.indexOf('r')>=0)bad.push('rezistență pe afară');
      // antrenorul: din orice stare rămâne în limitele aparatului, schimbă un singur lucru, cu o treaptă
      ['usor','ok','greu',null].forEach(function(f){[10,30,45].forEach(function(m){
        var c0={};fs.forEach(function(x){c0[x.k]=x.max;});var last={min:m,c:c0,f:f},r=A.cardioNext(k,c,last,{}),dif=Object.keys(r.c).filter(function(x){return r.c[x]!==c0[x];}).length+(r.min!==m?1:0);
        fs.forEach(function(x){if(r.c[x.k]!=null&&(r.c[x.k]<x.min||r.c[x.k]>x.max))bad.push('peste limită '+k+x.k);});
        if(dif>1||(!!r.ch!==!!dif))bad.push('mai multe schimbări '+k+f+m);if(f==='greu'&&r.ch&&r.ch.d>0)bad.push('crește după greu '+k);if(f!=='greu'&&r.ch&&r.ch.d<0)bad.push('scade fără motiv '+k);if(r.min>45||r.min<Math.min(m,A.cardioDur(k).lo))bad.push('durata '+k+r.min);
      });});
    })({},[]);
  });
  eq(bad.slice(0,4).join(' / '),'',n+' de feluri de aparate, toate în regulă');assert(n>900,'gamă largă de aparate ('+n+')');
  eq(F('bicicleta',{fel:'fixa',rez:'mag',trepte:8,arata:['dist']}),'r*,d','bicicletă magnetică');eq(F('bicicleta',{fel:'afara',arata:['dist']}),'d*','pe afară: doar distanța');
  eq(F('bicicleta',{fel:'spinning',rez:'mec',trepte:0,arata:[]}),'r*w','mecanică fără cifre: ușoară / medie / grea');
  eq(F('banda',{motor:'motor',vmax:14,incl:'proc',imax:12,arata:['puls']}),'v*,i*,p','bandă cu motor și înclinare');eq(F('banda',{motor:'motor',vmax:8,incl:'none',arata:[]}),'v*','bandă simplă');
  eq(F('banda',{motor:'manual',trepte:0,incl:'none',arata:['viteza']}),'v','fără motor: viteza doar dacă o arată');
  eq(F('eliptica',{rez:'electro',trepte:16,incl:'proc',imax:20,arata:['ritm','watt']}),'r*,i*,rm,w','eliptică cu motor electric');eq(F('vaslit',{rez:'apa',arata:['ritm','dist']}),'rm,d','vâslit cu apă: fără trepte');
  eq(max('bicicleta',{fel:'fixa',rez:'mag',trepte:24,arata:[]},'r')+'|'+max('banda',{motor:'motor',vmax:16,incl:'none',arata:[]},'v'),'24|16','limitele sunt ale aparatului');
  eq(F('banda'),'v*,i*,d,p','la sală: toate cifrele obișnuite');
  eq(JSON.stringify(A.cardioClean({banda:{own:1,ok:1,s:{motor:'x',vmax:99}},scari:{own:1},foo:{own:1},eliptica:5,stepper:{own:1}})),JSON.stringify({banda:{own:1,ok:1,s:A.cardioSpec('banda',{})},stepper:{own:1}}),'cheia se curăță la citire');
  eq(JSON.stringify(A.cardioVals({v:'6,5',i:'x',r:999,p:120,zz:3,d:2.456})),JSON.stringify({v:6.5,d:2.46,p:120}),'cifrele rândului se curăță');
  var N=function(k,s,last,o){var r=A.cardioNext(k,s?A.cardioSpec(k,s):null,last,o);return r.min+' '+JSON.stringify(r.c)+(r.ch?' '+r.ch.k+(r.ch.d>0?'+':'')+r.ch.d:'');},B={motor:'motor',vmax:14,incl:'proc',imax:12,arata:[]};
  eq(N('banda',B,null,{beginner:true}),'15 {"v":4.5,"i":0}','prima dată: 15 minute, la pas');eq(N('banda',B,null,{}),'20 {"v":4.5,"i":0}','cu experiență: 20');
  eq(N('banda',B,{min:20,c:{v:5,i:0},f:'ok'}),'25 {"v":5,"i":0} min+5','întâi durata');eq(N('banda',B,{min:30,c:{v:5,i:0},f:'ok'}),'30 {"v":5,"i":0}','potrivit la 30: rămâne');
  eq(N('banda',B,{min:30,c:{v:5,i:0},f:'usor'}),'30 {"v":5,"i":1} i+1','ușor, la pas: înclinarea, nu alergatul');eq(N('banda',{motor:'motor',vmax:14,incl:'none',arata:[]},{min:30,c:{v:6.5},f:'usor'}),'35 {"v":6.5} min+5','la limita mersului: durata, nu alergatul');
  eq(N('banda',B,{min:30,c:{v:9,i:0},f:'usor'}),'30 {"v":9.5,"i":0} v+0.5','cine aleargă deja: puțin mai repede');eq(N('banda',B,{min:30,c:{v:5,i:2},f:'greu'}),'30 {"v":5,"i":1} i-1','greu: o treaptă mai jos');
  eq(N('bicicleta',{fel:'fixa',rez:'mag',trepte:8,arata:[]},{min:30,c:{r:8},f:'usor'}),'35 {"r":8} min+5','ultima treaptă: durata');eq(N('bicicleta',{fel:'fixa',rez:'mag',trepte:8,arata:[]},{min:45,c:{r:8},f:'usor'}),'45 {"r":8}','nimic peste 45 de minute');
  eq(JSON.stringify(A.cardioPace('vaslit',20,5000))+JSON.stringify(A.cardioPace('banda',30,2.5)),'{"split":120,"per":500}{"v":5}','ritmul la 500 m și viteza medie');eq(A.cardioPace('banda',30,0),null,'fără distanță');
  var R=[{type:'miscare',date:'14.12.2026',exercise:'min',reps:30},{type:'miscare',date:'14.12.2026',exercise:'bicicleta',reps:20,c:{r:4},f:'ok'},{type:'miscare',date:'15.12.2026',exercise:'banda',reps:25}];
  eq(A.moveWeek(R,new Date(2026,11,15)).total,75,'minutele de pe aparat intră în cele 150');eq(A.cardioList(R).map(function(x){return x.kind+x.min;}).join(),'banda25,bicicleta20','cele mai noi întâi, fără mers');
})();

console.log('▶ v234: ce intră în cele 150 de minute, ce e o zi de antrenament');
(function(){
  var R=[{type:'miscare',date:'15.12.2026',exercise:'pilates',reps:50},{type:'miscare',date:'15.12.2026',exercise:'aerobic',reps:45},{type:'miscare',date:'14.12.2026',exercise:'min',reps:30}];
  eq(A.moveCounts(R[0]),false,'pilatesul nu ridică destul pulsul (Compendium 2024: 1,8–2,8 MET)');eq(A.moveCounts(R[1]),true,'aerobicul da');
  eq(A.moveWeek(R,new Date(2026,11,15)).total,75,'în cele 150: 45 + 30');
  var S=function(n){return n!=='Somn';};
  eq(A.sesDay({type:'miscare',exercise:'pilates',in:1},S),true,'ora condusă de instructor e o zi de antrenament');eq(A.sesDay(R[0],S),false,'cea făcută singur nu');
  eq(A.sesDay({type:'antrenament',exercise:'Squat'},S),true,'forța da');eq(A.sesDay({type:'antrenament',exercise:'Somn'},S),false,'ce nu e forță nu');eq(A.sesDay(null),false,'rând lipsă');
})();

console.log('\n── v236: câte zile, după obiectiv');
(function(){
  var G=require('./generator.js');
  ['fit','slabit','recomp','masa',undefined].forEach(function(g){['incepator','intermediar',undefined].forEach(function(x){
    var a=A.daysAdvice(g,x);
    assert(a.lo>=2&&a.lo<=a.rec&&a.rec<=a.hi&&a.hi<=4,'recomandarea e între 2 și 4 zile: '+g+' '+x);
    assert(G.allowedDays('bodyweight').indexOf(a.rec)>=0,'recomandarea merge și fără echipament: '+g+' '+x);
    assert(A.daysJudge(6,a)==='over'&&A.daysJudge(7,a)==='over'&&A.daysJudge(5,a)==='over','5, 6 și 7 zile: peste ce ajută: '+g+' '+x);
    eq(A.daysJudge(a.rec,a),'rec','chiar cât recomandăm: '+g+' '+x);
  });});
  eq(A.daysAdvice('fit','incepator').rec,3,'formă și sănătate: 3');eq(A.daysAdvice('masa','incepator').rec,3,'masă, începător: 3');eq(A.daysAdvice('masa','intermediar').rec,4,'masă, intermediar: 4');
  eq(A.daysJudge(2,A.daysAdvice('fit','incepator')),'ok','două zile ajung pentru sănătate');eq(A.daysJudge(3,A.daysAdvice('masa','intermediar')),'ok','masă, intermediar, 3 zile: bine și așa');
  eq(A.daysJudge(4,A.daysAdvice('slabit','incepator')),'over','începător, 4 zile: peste');eq(A.daysJudge(4,A.daysAdvice('slabit','intermediar')),'ok','intermediar, 4 zile: bine și așa');
  // ce spune aplicația despre 4 zile la „Masă musculară” e adevărat în programele ei: pieptul are cam 10 seturi și cu 3, și cu 4 zile, iar cu 6 nimic în plus
  var chest=function(d){var r=G.generateProgram({sex:'M',age:35,height:178,weight:80,experience:'intermediar',equipment:'gym',days:d,goal:'masa'}),n=0;Object.keys(r.exercises).forEach(function(k){(r.exercises[k].list||[]).forEach(function(e){var x=G.EXERCISE_DB.filter(function(q){return q.name===e.name;})[0];if(x&&/^Piept/.test(x.muscle))n+=parseInt(e.sets,10)||0;});});return n;};
  assert(chest(3)>=9&&chest(4)>=9&&chest(6)<=chest(4)+1,'pieptul: cam 10 seturi cu 3 și cu 4 zile, 6 zile nimic în plus: '+[chest(3),chest(4),chest(6)]);
  eq(A.daysToward([0,1,2,3,4,5],3).join(),'0,2,4','din șase rămân luni, miercuri, vineri');eq(A.daysToward([0,1,3,4],3).join(),'0,2,4','niciodată două zile la rând la tot corpul');
  eq(A.daysToward([1,3,5,6],3).join(),'1,3,5','păstrează zilele omului');eq(A.daysToward([0,2,4],4).join(),'0,2,4,5','de la 3 la 4: una în plus');eq(A.daysToward([0,3],3).join(),'0,3,5','de la 2 la 3');eq(A.daysToward([],3).join(),'0,2,4','fără zile');
})();

console.log('\n── v235: tot istoricul, pentru un AI');
(function(){
  function R(d,ex,set,reps,kg,o){var r={type:'antrenament',date:d,exercise:ex,set:set,reps:reps,kg:kg};for(var k in o||{})r[k]=o[k];return r;}
  var h=A.exportHistory([R('02.01.2027','Goblet squat',2,8,20),R('02.01.2027','Goblet squat',1,9,22.5),R('29.12.2026','Goblet squat',1,8,20,{dl:1}),R('29.12.2026','Goblet squat',2,8,20,{dl:1}),
    R('30.12.2026','Plank',1,30,''),R('30.12.2026','Plank',2,35,0),R('31.12.2026','Ramat cu banda',1,12,'',{b:2}),{type:'rir',date:'02.01.2027',exercise:'Goblet squat',reps:2},R('aiurea','Plank',1,9,9)]);
  eq(h.map(function(x){return x.name;}).join(),'Goblet squat,Plank,Ramat cu banda','fiecare exercițiu o dată, în ordinea în care a apărut');
  eq(h[0].days.map(function(d){return d.date+' '+d.txt+' '+d.tag;}).join(' | '),'29.12.2026 20 kg × 8, 8 dl | 02.01.2027 22,5 kg × 9; 20 kg × 8 ','zilele în ordine, și peste Anul Nou; seturile în ordine, strânse pe greutate');
  eq(h[1].days.length+' '+h[1].days[0].txt,'1 30, 35','fără greutate: doar cifrele; o dată stricată nu intră');eq(h[2].days[0].txt,'banda 2 × 12','banda elastică');
  eq(A.exportHistory([R('02.01.2027','Squat',1,8,40,{in:1})])[0].days[0].tag,'in','setul făcut cu instructorul');eq(A.exportHistory([]).length,0,'jurnal gol');
})();

console.log('\n▸ v244: verificarea planului după evoluție');
(function(){
  var eq=function(a,b,m){assert(JSON.stringify(a)===JSON.stringify(b),m+' → '+JSON.stringify(a));};
  var E={piept:4,spate:4},H={piept:6,spate:9};
  function W(d,miss,got,x){return {p:4,d:d,miss:miss===undefined?[]:miss,got:got===undefined?{piept:6,spate:9}:got,x:!!x};}
  function rep(n,f){var a=[];for(var i=0;i<n;i++)a.push(f(i));return a;}
  function R(o){return A.planReview(Object.assign({weeks:rep(8,function(){return W(4);}),lifts:[],enough:E,has:H,min:50},o));}
  var up=[{name:'a',st:'up'},{name:'b',st:'up'}],flat=[{name:'a',st:'flat'},{name:'b',st:'flat'},{name:'c',st:'up'}];
  eq(R({lifts:up}).kind,'ok','vine și crește');eq(R({}).att,{d:32,p:32,n:8,avg:4,need:4},'cât a venit');
  eq(R({weeks:rep(2,function(){return W(4);})}).kind,'early','două săptămâni: devreme');eq(R({weeks:[]}).kind,'early','nimic');
  eq(R({weeks:rep(8,function(i){return W(4,[],undefined,i<6);})}).kind,'early','săptămânile scuzate nu se numără');
  eq(R({off:'ret',lifts:flat}).kind,'off','după o pauză nu judecă');
  // o zi din patru care lipsește mereu e tot 75 % prezență: ziua e cauza
  var day=R({weeks:rep(8,function(){return W(3,[4]);}),lifts:flat});eq([day.kind,day.day],['day',{wd:4,miss:4,of:4,row:true}],'aceeași zi lipsește');
  // ziua e cauza doar dacă în rest vine; altfel e doar una dintre cele care lipsesc, iar săptămânile goale dintre ele se spun
  var mix=R({weeks:rep(8,function(i){return W(2,[4,i%3]);})});eq([mix.kind,mix.day.wd],['att',4],'lipsesc și altele: planul e prea mult');
  eq(R({weeks:rep(8,function(i){return i===6?W(0,[0,1,3,4]):W(3,[4]);})}).day.row,false,'o săptămână goală între ele');
  eq(R({weeks:rep(8,function(i){return W(3,[i<6?4:1]);})}).day,null,'doar două din ultimele patru: nu e un obicei');
  eq(R({weeks:rep(8,function(){return W(2,[3,4]);})}).day,null,'două zile la fel de des: nu ziua e cauza');
  eq(R({weeks:rep(8,function(){return W(3,null);})}).kind,'ok','plan schimbat între timp: nu ghicește ziua');
  var few=rep(8,function(i){return W(2,[i%4,(i+1)%4]);});
  eq([R({weeks:few,real:80}).kind,R({weeks:few,real:74}).kind,R({weeks:few}).kind],['time','att','att'],'prea lungi de la 25 de minute în plus');
  eq([R({lifts:flat}).kind,R({lifts:flat,sleep:5}).kind,R({lifts:flat,energy:5.4}).kind,R({lifts:flat,sleep:5.5}).kind],['stall','rest','rest','stall'],'pe loc: întâi odihna');
  eq([R({lifts:flat,kcal:1}).kind,R({lifts:flat,cut:true}).kind,R({lifts:flat,kcal:-1}).kind],['food','cut','stall'],'pe loc: mâncarea; scăderea în greutate');
  var down=[flat[0],{name:'b',st:'down'},up[0]];eq([R({lifts:down,cut:true}).kind,R({lifts:down}).kind,R({lifts:down}).lifts.down],['food','stall',1],'scade și forța: nu mai e „merge cum trebuie”');
  eq(R({lifts:[flat[0],up[0],up[1]]}).kind,'ok','unul singur pe loc nu e o problemă');eq(R({lifts:flat.concat([{name:'n',st:'new'}])}).lifts,{up:1,flat:2,down:0,n:3,names:['a','b']},'cele noi nu se judecă');
  var sh=R({weeks:rep(8,function(i){return W(4,[],i>4?{piept:3,spate:9}:{piept:6,spate:9});})});eq([sh.short,sh.run],[[{m:'piept',got:4.9,has:6,run:3}],3],'trei săptămâni la rând sub ce ajunge');
  eq(R({has:{piept:3,spate:9},weeks:rep(8,function(){return W(4,[],{piept:3,spate:9});})}).short,[],'unde planul însuși are puțin nu e vina prezenței');
  eq(R({weeks:rep(8,function(i){return W(4,[],i%2?null:{piept:6,spate:9});})}).short,[],'săptămânile ușoare nu se numără');
  // când o propune singur
  function D(o){return A.planReviewDue(Object.assign({edge:null,doneId:null,last:null,ref:'2026-12-26',rev:{kind:'ok',run:0}},o));}
  eq([D({}),D({edge:'3'}),D({edge:3,doneId:'3'}),D({edge:'3',doneId:'2',last:'2026-12-20'})],[null,'cycle',null,'cycle'],'o dată pe capăt de ciclu');
  eq([D({rev:{kind:'day',day:{wd:4},run:0}}),D({rev:{kind:'day',day:{wd:4},run:0},last:'2026-11-29'}),D({rev:{kind:'att',day:{wd:4},run:0},last:'2026-11-28'}),D({rev:{kind:'att',run:3}}),D({rev:{kind:'att',run:2}}),D({rev:{kind:'stall',run:0}})],['day',null,'day','short',null,null],'la un semnal, nu mai des de patru săptămâni');
  eq([D({edge:'3',rev:{kind:'off',run:3}}),D({edge:'3',rev:{kind:'early',run:3}})],[null,null],'fără după ce judeca, tace');
  // o propunere amânată („Amân”) ajunsă la termen vine și fără capăt de ciclu, dar nu când n-are după ce judeca
  eq([D({late:true}),D({late:true,edge:'3',doneId:'3'}),D({late:true,last:'2026-12-20'}),D({late:true,rev:{kind:'off',run:0}})],['later','later','later',null],'amânată, la termen');
  // în ce zi pui antrenamentul care nu-ți iese: fără trei la rând, apoi unde ai mai venit; niciodată ziua lipsă, una ocupată sau a instructorului
  function C(o){return A.dayChoices(o).map(function(x){return x.d+':'+x.run;});}
  eq(C({days:[0,1,3,4],away:4}),['5:2','6:3','2:4'],'luni, marți, joi, fără vineri: sâmbăta');
  eq(C({days:[0,2,4],away:4,got:[0,0,0,0,0,0,3]})[0],'6:2','o zi în care a mai venit, dacă nu face trei la rând');
  eq(C({days:[0,1,3,4],away:4,skip:[5]}),['6:4','2:4'],'zilele cu instructorul nu se oferă, dar se numără la rând');
  eq(C({days:[0,1,2,3,4,5,6],away:4}),[],'nicio zi liberă');
  // exercițiul mutat: numele și ținta merg cu el
  eq(A.planEditsClean({luni:{add:[{id:'x',sets:3,n:'Nume vechi',t:'8–12'},{id:'y',sets:3,n:5,t:'<b>'}]}}),{luni:{add:[{id:'x',sets:3,n:'Nume vechi',t:'8–12'},{id:'y',sets:3}]}},'ce se păstrează la mutare');
})();
console.log('\n▸ atunci și acum (v245)');
(function(){
  var eq=function(a,b,m){assert(JSON.stringify(a)===JSON.stringify(b),m+' → '+JSON.stringify(a));};
  var n=function(s){return A.dayNum(s);},L=function(a){return a.map(function(x){return {n:n(x[0]),v:x[1]};});},F='2026-11-02',T='2026-12-28',R='2026-12-26';
  function TN(a,ref){var r=A.thenNow(L(a),F,T,ref||R);return r?[r.a?r.a.v:null,r.z.v,r.d]:null;}
  eq(TN([['2026-10-20',97],['2026-11-03',96],['2026-12-20',92.5]]),[96,92.5,-3.5],'cea mai apropiată de început și ultima');
  eq(TN([['2026-10-20',97],['2026-12-20',92.5]]),[97,92.5,-4.5],'una de dinainte cu cel mult trei săptămâni');
  eq(TN([['2026-08-20',99],['2026-12-20',92.5]]),[null,92.5,null],'una veche nu e „la început”');
  eq(TN([['2026-11-29',94],['2026-12-26',92]]),[94,92,-2],'în prima jumătate, cu trei săptămâni între ele');
  eq(TN([['2026-12-10',94],['2026-12-26',92]]),[null,92,null],'din a doua jumătate: nu e început');
  eq(TN([['2026-11-03',96]]),null,'fără nimic recent: nu se spune nimic');
  eq(TN([['2026-11-03',96],['2027-02-20',90]],'2027-03-01'),null,'rezumat deschis târziu: ce e după ciclu nu contează');
  eq(TN([]),null,'fără măsurători');
})();
console.log('\n══════ REZULTAT: '+pass+' PASS · '+fail+' FAIL ══════');
if(fail)process.exit(1);
