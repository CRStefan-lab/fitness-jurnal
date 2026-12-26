/* Teste pentru coach.js (regulile antrenorului) — rulează cu: node test-coach.js
   Funcții pure, date fixe; ziua de referință e joi, 3.12.2026. Verificarea cap-coadă în aplicația adevărată
   e test-antrenor.js (Playwright). Aici: fiecare regulă pe rând + invarianți pe toate combinațiile. */
var C=require('./coach.js');
var G=require('./generator.js');
var pass=0,fail=0;
function assert(cond,msg){if(cond){pass++;}else{fail++;console.error('  ❌ FAIL: '+msg);}}
function eq(a,b,msg){assert(a===b,msg+' (așteptat '+JSON.stringify(b)+', primit '+JSON.stringify(a)+')');}
var TODAY='03.12.2026';
function ro(daysAgo){var d=new Date(2026,11,3-daysAgo);return ('0'+d.getDate()).slice(-2)+'.'+('0'+(d.getMonth()+1)).slice(-2)+'.'+d.getFullYear();}
// n seturi egale ale exercițiului, acum daysAgo zile
function sets(ex,daysAgo,kg,reps,n,extra){
  var out=[];for(var i=1;i<=(n||3);i++){var r={date:ro(daysAgo),day:'',type:'antrenament',exercise:ex,set:i,reps:reps,kg:kg,note:''};
    if(extra)for(var k in extra)r[k]=extra[k];out.push(r);}
  return out;
}
function rir(ex,daysAgo,note){return {date:ro(daysAgo),type:'rir',exercise:ex,note:note};}
var DB=ARR(G.EXERCISE_DB);function ARR(a){return a;}
function equipOf(name){var d=DB.find(function(x){return x.name===name;});return d?d.equipment:null;}

var GANT='Împins gantere bancă înclinată 30–45°';   // gantere
var BARA='Împins cu bara la bancă (bench press)';    // bară
var APARAT='Chest press la aparat';                   // aparat
var CABLU='Tracțiuni la helcometru (lat pulldown)';   // cablu
var LAT_C='Ridicări laterale la cablu';               // accesoriu la cablu
var LAT_G='Ridicări laterale cu gantere';             // accesoriu cu gantere (nume fără echipament în DB)

function star(name,week,rows,opt){
  opt=opt||{};
  return C.starRec({rows:rows,name:name,target:opt.target||'6-10',week:week,plannedSets:opt.sets===undefined?4:opt.sets,today:TODAY,
    later:!!opt.later,manualDeload:!!opt.manual,equip:opt.equip!==undefined?opt.equip:equipOf(name),catchSkip:opt.catchSkip});
}
function acc(name,rows,opt){
  opt=opt||{};
  return C.accessoryRec({rows:rows,name:name,target:opt.target||'10-15',sets:opt.sets||3,today:TODAY,week:opt.week||4,
    manualDeload:!!opt.manual,equip:opt.equip!==undefined?opt.equip:equipOf(name),catchSkip:opt.catchSkip});
}

console.log('══════ TESTE ANTRENOR (coach.js) ══════\n');

// ── 1. Datele de bază
console.log('▸ Jurnalul');
eq(C.parseRo('03.12.2026').getDate(),3,'parseRo dd.mm.yyyy');
eq(C.parseRo('2026-12-03').getMonth(),11,'parseRo yyyy-mm-dd');
eq(C.parseRo(''),null,'parseRo gol');
assert(C.isDlRow({dl:1})&&C.isDlRow({lt:true})&&!C.isDlRow({}),'rândurile din săptămâna ușoară și ziua ușoară se recunosc');
(function(){
  var rows=[].concat(sets(GANT,7,20,10),sets(GANT,3,16,10,3,{dl:1}),sets(GANT,0,30,10));
  var lp=C.lastPerformance(rows,GANT,TODAY);
  eq(lp.kg,20,'ultima ședință: fără azi și fără săptămâna ușoară');eq(lp.sessions,1,'o singură ședință obișnuită');
  var mix=[{date:ro(2),type:'antrenament',exercise:GANT,set:1,kg:20,reps:10},{date:ro(2),type:'antrenament',exercise:GANT,set:2,kg:22,reps:8},{date:ro(2),type:'antrenament',exercise:GANT,set:3,kg:22,reps:7}];
  lp=C.lastPerformance(mix,GANT,TODAY);eq(lp.kg,22,'greutatea cea mai mare din ședință');eq(lp.reps,8,'media repetărilor la greutatea aceea, rotunjită (7,5 → 8)');
  eq(C.lastPerformance(sets(GANT,-2,20,10),GANT,TODAY),null,'zilele de după azi nu contează');
  eq(C.lastPerformance([],GANT,TODAY),null,'fără jurnal: nimic');
  var r=[].concat(sets(GANT,5,20,10),[rir(GANT,5,'easy'),rir(GANT,0,'hard')]);
  eq(C.lastRIR(r,GANT,TODAY),'easy','„cât de greu" fără cel de azi');
  r=[].concat(sets(GANT,2,16,10,3,{dl:1}),[rir(GANT,2,'hard'),rir(GANT,9,'ok')]);
  eq(C.lastRIR(r,GANT,TODAY),'ok','„cât de greu" din săptămâna ușoară nu contează');
})();
assert(!C.isRIRRelevant('Pași 8000')&&!C.isRIRRelevant('Plank')&&C.isRIRRelevant(GANT),'„cât de greu" doar la exercițiile cu progres');

// ── 2. Pasul de greutate
console.log('▸ Pasul de greutate');
eq(C.kgIncrement(GANT,equipOf(GANT)),1,'gantere: 1 kg');
eq(C.kgIncrement(BARA,equipOf(BARA)),2.5,'bară: 2,5 kg');
eq(C.kgIncrement(APARAT,equipOf(APARAT)),2.5,'aparat: 2,5 kg');
eq(C.kgIncrement(CABLU,equipOf(CABLU)),2.5,'cablu: 2,5 kg');
eq(C.kgIncrement('Goblet squat cu kettlebell',['kettlebell'])+'|'+C.accessoryIncrement('Flexii biceps cu kettlebell',12,['kettlebell']),'4|4','kettlebell: 4 kg');
eq(C.kgIncrement('Presă la aparatul meu',null),2.5,'exercițiu adăugat de om, „aparat" în nume: 2,5 kg');
eq(C.kgIncrement('Pulldown priză îngustă',null),2.5,'exercițiu adăugat de om, „pulldown" în nume: 2,5 kg');
eq(C.kgIncrement('Împins gantere pe minge',null),1,'exercițiu adăugat de om, cu gantere: 1 kg');
eq(C.kgIncrement('Fandări cu aparat de gantere?',['gantere']),1,'echipamentul din bibliotecă are prioritate peste nume');
eq(C.accessoryIncrement(LAT_C,15,equipOf(LAT_C)),2.5,'laterale la cablu: 2,5 kg (nu 0,5)');
eq(C.accessoryIncrement('Ridicări laterale',15,['gantere']),0.5,'laterale cu gantere: 0,5 kg');
eq(C.accessoryIncrement('Fluturări la aparat (pec deck)',15,['aparate']),2.5,'pec deck: 2,5 kg');
eq(C.accessoryIncrement('Extensii triceps la cablu (pushdown)',15,['cablu']),2.5,'pushdown: 2,5 kg');
eq(C.accessoryIncrement('Flexii biceps cu gantere',12,['gantere']),1,'biceps cu gantere: 1 kg');
// toată biblioteca: aparatele și cablul urcă cu 2,5; ganterele (fără bară) cu cel mult 1 kg pe ganteră
(function(){
  var bad=[];
  DB.forEach(function(x){
    var m=x.equipment.indexOf('aparate')>=0||x.equipment.indexOf('cablu')>=0;
    var s=C.kgIncrement(x.name,x.equipment),a=C.accessoryIncrement(x.name,12,x.equipment);
    if(m&&(s!==2.5||a!==2.5))bad.push(x.name);
    // hip thrust: 2,5 kg din v-urile vechi (și cu o singură ganteră)
    if(!m&&x.equipment.indexOf('gantere')>=0&&x.equipment.indexOf('bara')<0&&s>1&&!/hip thrust/i.test(x.name))bad.push(x.name);
    // după nume (exercițiile adăugate de om): aparatele și cablul se recunosc; banca preacher poate fi și cu gantere
    if(m!==C.isMachine(x.name,null)&&!/preacher/i.test(x.name))bad.push('nume: '+x.name);
  });
  eq(bad.join(' | '),'','fiecare exercițiu din bibliotecă are pasul potrivit, și după nume');
})();

// ── 3. Exercițiile de bază, săptămână cu săptămână (6–10 repetări)
// v168: în săpt. 3–6 crești după cum îți merge: repetări până la capătul de sus, apoi greutate (cu repetările care ies)
console.log('▸ Exercițiile de bază');
function rirN(ex,daysAgo,v){return {date:ro(daysAgo),type:'rir',exercise:ex,note:C.rirNote(v),reps:v};}
(function(){
  var r=star(GANT,1,[]);eq(r.action,'start','prima dată: găsești greutatea');
  var h=sets(GANT,3,20,8);
  r=star(GANT,1,h);eq(r.action+'|'+r.target,'stabilize|20 kg × 8 rep (consolidează)','săpt. 1: aceeași greutate');
  r=star(GANT,2,h);eq(r.action,'stabilize','săpt. 2: aceeași greutate');
  [3,4,5,6].forEach(function(w){
    r=star(GANT,w,h);eq(r.action+'|'+r.target,'add_rep|20 kg × 10 rep','săpt. '+w+': +2 repetări până la capătul de sus (nu după calendar)');
    r=star(GANT,w,sets(GANT,3,20,10));eq(r.action+'|'+r.target,'add_kg|21 kg × 8 rep','săpt. '+w+' la capătul de sus: +1 kg, cu repetările care ies (Epley), nu automat 6');
  });
  r=star(GANT,4,sets(GANT,3,20,9));eq(r.target,'20 kg × 10 rep','aproape de capăt: doar până la 10');
  r=star(GANT,5,h.concat([rir(GANT,3,'easy')]));eq(r.target,'20 kg × 10 rep','„ușor” vechi (4+): +3, dar nu peste capătul de sus');
  r=star(GANT,5,sets(GANT,3,20,6).concat([rirN(GANT,3,4)]));eq(r.target,'20 kg × 9 rep','4+ în rezervă: +3 repetări');
  r=star(GANT,5,h.concat([rir(GANT,3,'hard')]));eq(r.action+'|'+r.target,'add_rep|20 kg × 9 rep','la limită, cu repetările în interval: o repetare în plus, nu pe loc');
  r=star(GANT,5,h.concat([rirN(GANT,3,1)]));eq(r.target,'20 kg × 9 rep','1 în rezervă: +1');
  r=star(GANT,5,h.concat([rirN(GANT,3,2)]));eq(r.target,'20 kg × 10 rep','2 în rezervă: +2');
  r=star(GANT,5,sets(GANT,3,20,10).concat([rirN(GANT,3,0)]));eq(r.action,'add_kg','la limită la capătul de sus: urci în greutate');
  r=star(GANT,7,h);eq(r.action+'|'+r.target,'add_set|se adaugă 1 set → 8 rep × 20 kg × 5 seturi','săpt. 7: un set în plus');
  r=star(GANT,7,h,{sets:0});eq(r.action,'hold','săpt. 7 fără numărul de seturi: menții');
  r=star(GANT,8,h);eq(r.action+'|'+r.target,'deload|18 kg × 8 rep · fă doar 2 din 4 seturi','săpt. 8: jumătate din seturi, 90% din greutate');
  r=star(GANT,8,h,{sets:3});eq(r.target,'18 kg × 8 rep · fă doar 2 din 3 seturi','săpt. 8 cu 3 seturi: 2');
  r=star(GANT,4,h,{manual:true});eq(r.action+'|'+r.target,'deload|18 kg × 8 rep · fă doar 2 din 4 seturi','săptămâna ușoară cerută are prioritate');
  r=star(GANT,1,h,{later:true});eq(r.action+'|'+r.tag,'stabilize|REVENIRE','ciclul 2, săpt. 1: revenire');
  r=star(GANT,2,h,{later:true});eq(r.action,'add_rep','ciclul 2, săpt. 2: crește deja');
  // aparat, cablu, bară: pașii de 2,5 kg; repetările după saltul mic
  r=star(APARAT,5,sets(APARAT,3,40,10));eq(r.target,'42.5 kg × 8 rep','aparat la capăt: +2,5 kg');
  r=star(CABLU,4,sets(CABLU,3,45,10));eq(r.target,'47.5 kg × 8 rep','cablu la capăt: +2,5 kg');
  r=star(BARA,5,sets(BARA,3,60,10));eq(r.target,'62.5 kg × 8 rep','bară la capăt: +2,5 kg');
  r=star(APARAT,5,sets(APARAT,3,40,8));eq(r.target,'40 kg × 10 rep','aparat în interval: repetări');
})();

// ── 3b. Saltul de greutate (v168): când pasul e mare față de greutate
console.log('▸ Saltul de greutate');
(function(){
  var fix2=function(k){return {down:Math.floor(k/2+1e-9)*2,up:Math.ceil(k/2-1e-9)*2};};
  var jp=C.jumpPlan(20,10,1,6,10,null);eq(jp.jump+'|'+jp.kg+'|'+jp.reps,'true|21|8','salt mic (5%): urci, cu 8 repetări');
  jp=C.jumpPlan(6,15,0.5,12,15,fix2);eq(jp.jump+'|'+jp.kg+'|'+jp.reps+'|'+jp.pct,'false|8|16|33','gantere fixe 6 → 8 kg (+33%): rămâi la 6, o repetare peste interval');
  jp=C.jumpPlan(6,19,0.5,12,15,fix2);eq(jp.jump,false,'tot peste interval la 19');
  jp=C.jumpPlan(6,20,0.5,12,15,fix2);eq(jp.jump+'|'+jp.forced+'|'+jp.kg+'|'+jp.reps,'true|true|8|8','la capătul de sus + 5: urci oricum, cu repetările care ies');
  jp=C.jumpPlan(40,12,2.5,8,12,null);eq(jp.jump+'|'+jp.reps,'true|10','40 → 42,5 kg la 12 repetări: cu ea ies 10');
  jp=C.jumpPlan(10,12,2.5,8,12,null);eq(jp.jump+'|'+jp.reps,'false|13','10 → 12,5 kg (+25%) la 12 repetări: ar ieși 4, deci încă o repetare la 10');
  jp=C.jumpPlan(20,10,1,6,10,function(){return {down:20,up:null};});eq(jp.jump+'|'+jp.top+'|'+jp.reps,'false|true|11','nicio greutate mai mare: repetări');
  var a=acc(LAT_G,sets(LAT_G,2,6,15),{equip:['gantere'],target:'12-15'});
  eq(a.type+'|'+a.targetStr,'at_max|12 rep × 6.5 kg','fără ganterele omului (pas 0,5 kg): urci, 12 repetări');
  a=C.accessoryRec({rows:sets(LAT_G,2,6,15),name:LAT_G,target:'12-15',sets:3,today:TODAY,week:4,equip:['gantere'],nearOf:fix2});
  eq(a.type+'|'+a.targetStr,'over_top|16 rep × 6 kg','gantere fixe din 2 în 2: 16 repetări la 6 kg, nu 8 kg × 12');
  a=C.accessoryRec({rows:sets(LAT_G,2,6,20),name:LAT_G,target:'12-15',sets:3,today:TODAY,week:4,equip:['gantere'],nearOf:fix2});
  eq(a.type+'|'+a.targetStr+'|'+a.loadFrom,'at_max|8 rep × 8 kg|6.5','după 20 de repetări: 8 kg × 8, cu greutatea rotunjită spusă');
  a=C.accessoryRec({rows:sets(LAT_G,2,8,8),name:LAT_G,target:'12-15',sets:3,today:TODAY,week:4,equip:['gantere'],nearOf:fix2});
  eq(a.type+'|'+a.targetStr,'below_min|10 rep × 8 kg','după salt, sub minim: urci câte 2 spre 12, nu direct 12');
  var r=star(GANT,5,sets(GANT,3,8,10),{equip:['gantere']});
  r=C.starRec({rows:sets(GANT,3,8,10),name:GANT,target:'6-10',week:5,plannedSets:4,today:TODAY,equip:['gantere'],nearOf:fix2});
  eq(r.action+'|'+r.target,'over_top|8 kg × 11 rep','de bază, 8 → 10 kg (+25%): o repetare peste interval');
  r=C.starRec({rows:sets(GANT,3,8,15),name:GANT,target:'6-10',week:5,plannedSets:4,today:TODAY,equip:['gantere'],nearOf:fix2});
  eq(r.action+'|'+r.target,'add_kg|10 kg × 6 rep','la 15 repetări: 10 kg × 6');
  eq(r.loadFrom,9,'9 kg rotunjit în sus la 10 (spus la „De ce așa?”)');
})();

// ── 3c. „Câte mai puteai?” (v168)
console.log('▸ Câte mai puteai');
(function(){
  eq(C.rirValue({note:'easy'}),4,'răspuns vechi „ușor” = 4');eq(C.rirValue({note:'ok'}),2,'„potrivit” = 2');eq(C.rirValue({note:'hard'}),0,'„la limită” = 0');
  eq(C.rirValue({note:'hard',reps:1}),1,'cifra are prioritate');eq(C.rirValue({note:'easy',reps:'7'}),4,'peste 4 = 4');
  eq(C.rirValue({note:'ok',reps:''}),2,'fără cifră: din notă');eq(C.rirValue({note:'x'}),null,'necunoscut: nimic');
  eq([0,1,2,3,4].map(C.rirNote).join(','),'hard,ok,ok,ok,easy','nota pentru versiunile vechi');
  var rows=[rirN(GANT,9,4),rir(GANT,5,'hard'),rirN(GANT,0,3)];
  eq(C.lastRIRNum(rows,GANT,TODAY),0,'ultimul răspuns, fără azi');
  eq(C.lastRIRNum([],GANT,TODAY),null,'fără răspuns: nimic');
  eq(C.repStep(null,2)+','+C.repStep(0,2)+','+C.repStep(1,2)+','+C.repStep(2,2)+','+C.repStep(4,2),'2,1,1,2,3','pasul de repetări');
  eq([1,2,3,4,5,6].map(C.deloadSets).join(','),'1,1,2,2,3,3','săptămâna ușoară: jumătate din seturi');
})();

// ── 4. Sub minimul de repetări: aceeași greutate până îl atingi
console.log('▸ Sub minimul de repetări');
(function(){
  var low=sets(APARAT,3,40,3);   // 40 kg × 3 la 6–10
  [3,4,5,6].forEach(function(w){
    var r=star(APARAT,w,low);
    eq(r.action+'|'+r.target,'below_min|40 kg × 5 rep','săpt. '+w+': 40 × 3 → rămâi la 40 kg, +2 repetări spre minim');
  });
  var r=star(APARAT,5,low);
  eq(r.tag,'MINIM','eticheta');
  eq(r.tip,'Data trecută ai făcut 3 repetări, sub minimul de 6. Rămâi la 40 kg până ajungi la 6 repetări, apoi crești.','textul pentru om');
  r=star(APARAT,5,low.concat([rir(APARAT,3,'easy')]));eq(r.action,'below_min','„ușor" nu urcă greutatea dacă repetările au fost sub minim');
  r=star(APARAT,5,low.concat([rir(APARAT,3,'hard')]));eq(r.action+'|'+r.target,'below_min|40 kg × 4 rep','„la limită" sub minim: aceeași greutate, o repetare în plus');
  r=star(APARAT,5,sets(APARAT,3,40,5));eq(r.target,'40 kg × 6 rep','la 5 repetări: ținta e minimul');
  r=star(APARAT,2,low,{later:true});eq(r.action,'below_min','ciclul 2, săpt. 2');
  r=star(APARAT,1,low);eq(r.action,'stabilize','săpt. 1–2 rămân „consolidează"');
  r=star(APARAT,7,low);eq(r.action,'add_set','săpt. 7 rămâne setul în plus');
  r=star(APARAT,8,low);eq(r.action,'deload','săpt. 8 rămâne săptămâna ușoară');
  r=star(APARAT,5,sets(APARAT,3,40,6));eq(r.action+'|'+r.target,'add_rep|40 kg × 8 rep','fix la minim (6): repetări');
})();

// ── 5. Fără greutate (repetări)
console.log('▸ Fără greutate');
(function(){
  var bw='Flotări';
  var b=function(w,rows,o){o=o||{};return C.starRec({rows:rows,name:bw,target:'8-12',week:w,plannedSets:3,today:TODAY,later:!!o.later,manualDeload:false,equip:[]});};
  var h=sets(bw,3,0,10);
  eq(b(3,h).target,'12 rep','+2 repetări');
  eq(b(3,h.concat([rir(bw,3,'easy')])).target,'13 rep','ușor: +3 repetări');
  eq(b(3,h.concat([rir(bw,3,'hard')])).action+'|'+b(3,h.concat([rir(bw,3,'hard')])).target,'add_rep|11 rep','la limită: +1, nu pe loc');
  eq(b(5,sets(bw,3,0,15)).action,'harder','peste interval: varianta mai grea');
  // v184: varianta mai grea e numită, fără „vezi ghidul” (nu mai există niciun buton „ghid”)
  var hv=C.starRec({rows:sets(bw,3,0,15),name:bw,target:'8-12',week:5,plannedSets:3,today:TODAY,later:false,manualDeload:false,equip:[],harder:'Flotări cu picioarele ridicate'});
  eq(hv.tip.indexOf('Varianta mai grea: Flotări cu picioarele ridicate.')>=0,true,'varianta mai grea numită în sfat');
  eq(/ghid/i.test(hv.tip+hv.target)||/ghid/i.test(b(5,sets(bw,3,0,15)).tip),false,'nicio trimitere la „ghid”');
  eq(b(8,h).target,'8 rep · fă doar 2 din 3 seturi','săpt. 8: jumătate din seturi');
  eq(b(1,h).action,'stabilize','săpt. 1: consolidezi');
  // v175: efortul vine din repetări
  eq(b(1,h.concat([rir(bw,3,'easy')])).action+'|'+b(1,h.concat([rir(bw,3,'easy')])).target,'add_rep|13 rep','săpt. 1, „mai puteam 4+”: nu mai stai pe loc, +3');
  eq(b(2,h.concat([rir(bw,3,'ok')])).action,'stabilize','săpt. 2, „mai puteam 2”: consolidezi, ca înainte');
  eq(b(1,sets(bw,3,0,15)).action,'harder','săpt. 1, peste interval: varianta mai grea din prima săptămână');
  eq(b(1,sets(bw,3,0,15),{later:true}).action,'stabilize','săpt. 1 din ciclul 2: revenirea rămâne revenire');
  eq(b(7,sets(bw,3,0,15)).action,'add_set','săpt. 7: setul în plus rămâne');
  // accesoriile fără greutate: înainte nu aveau țintă deloc
  var YT='Y-T raises la sol';
  var ac=function(rows,o){o=o||{};return C.accessoryRec({rows:rows,name:YT,target:o.target||'12-15',sets:3,today:TODAY,week:o.week||4,manualDeload:!!o.manual,equip:[],bw:o.bw!==false});};
  var y=sets(YT,3,0,12);
  eq(ac(y,{bw:false}),null,'fără semnul „fără greutate”: ca înainte, nicio țintă');
  var a1=ac(y);eq(a1.type+'|'+a1.targetStr+'|'+a1.lastStr+'|'+a1.bw+'|'+a1.lastReps,'in_range|13 rep|12 rep|true|12','accesoriu fără greutate: +1 repetare');
  eq(ac(y.concat([rir(YT,3,'easy')])).targetStr,'14 rep','„mai puteam 4+”: +2');
  eq(a1.why,'o repetare în plus față de data trecută','… cu motivul spus simplu');
  eq(ac(y.concat([rir(YT,3,'easy')])).why,'2 repetări în plus, fiindcă data trecută mai puteai cel puțin 4','„mai puteam 4+”: spune de ce urcă mai mult');
  eq(ac(y.concat([rir(YT,3,'hard')])).why,'o singură repetare în plus, fiindcă data trecută ai fost aproape de limită','la limită: spune de ce doar una');
  eq(ac(sets(YT,3,0,18)).why,'faci ușor mai mult decât cere ținta, așa că treci la varianta mai grea','peste interval: spune să treacă la varianta mai grea');
  eq(ac(y.concat([rir(YT,3,'hard')])).targetStr,'13 rep','la limită: tot +1, nu pe loc');
  eq(ac(sets(YT,3,0,9)).targetStr,'10 rep','sub interval: urci spre el, câte una');
  eq(ac(sets(YT,3,0,18)).type,'harder','cu 3 peste capătul de sus: varianta mai grea');
  eq(ac(sets(YT,3,0,17)).type,'in_range','cu 2 peste: încă o repetare');
  eq(ac(y,{week:8}).targetStr,'10 rep · 2 din 3 seturi','săptămâna ușoară: 80 % din repetări, jumătate din seturi');
  eq(ac(sets('Fandări în loc',3,0,8).map(function(r){r.exercise=YT;return r;}),{target:'8/picior'}).targetStr,'9 rep','ținta cu un singur număr: tot pe repetări');
  eq(ac(sets(YT,3,5,12)).targetStr,'13 rep × 5 kg','cu greutate în plus: progresia obișnuită');
  // straturile de după știu că nu au kilograme
  var ph=C.painAdjustAcc(ac(y),{level:'hold'},'umăr');eq(ph.type+'|'+ph.targetStr,'hold|12 rep','durere: aceleași repetări');
  eq(C.energyAdjustAcc(ac(y),'usor').targetStr,'11 rep','zi ușoară: mai puține repetări');
  eq(C.energyAdjustAcc(ac(y),'mentii').targetStr,'12 rep','menții: aceleași repetări');
  eq(C.returnAdjustAcc(ac(y),{factor:0.8}).targetStr,'10 rep','revenire: 80 % din repetări');
  eq(C.loadAdjustTarget(ac(y).targetStr,function(){return {down:1,up:2};},'in_range'),null,'nimic de rotunjit');
})();

// ── 6. Accesoriile (progresie dublă)
console.log('▸ Accesoriile');
(function(){
  var a=acc(LAT_G,sets(LAT_G,2,6,12),{equip:['gantere']});eq(a.type+'|'+a.targetStr,'in_range|13 rep × 6 kg','în interval: +1 repetare');
  a=acc(LAT_G,sets(LAT_G,2,6,15),{equip:['gantere']});eq(a.targetStr,'12 rep × 6.5 kg','la maxim, gantere: +0,5 kg, cu repetările care ies');
  a=acc(LAT_C,sets(LAT_C,2,20,15));eq(a.type+'|'+a.targetStr,'at_max|10 rep × 22.5 kg','la maxim, cablu 20 kg: +2,5 kg');
  a=acc(LAT_C,sets(LAT_C,2,5,15));eq(a.type+'|'+a.targetStr,'over_top|16 rep × 5 kg','la maxim, cablu 5 kg: +2,5 kg ar fi +50%, deci încă o repetare');
  a=acc(LAT_C,sets(LAT_C,2,5,8));eq(a.type+'|'+a.targetStr,'below_min|10 rep × 5 kg','sub minim: aceeași greutate');
  a=acc(LAT_C,sets(LAT_C,2,5,12).concat([rir(LAT_C,2,'hard')]));eq(a.type+'|'+a.targetStr,'in_range|13 rep × 5 kg','la limită: tot +1 repetare, nu pe loc');
  a=acc(LAT_C,sets(LAT_C,2,20,15).concat([rir(LAT_C,2,'hard')]));eq(a.type,'at_max','la limită la capăt: urci');
  a=acc(LAT_C,sets(LAT_C,2,5,12).concat([rir(LAT_C,2,'easy')]));eq(a.targetStr,'14 rep × 5 kg','ușor: +2 repetări');
  a=acc(LAT_C,sets(LAT_C,2,5,12),{week:8});eq(a.type+'|'+a.targetStr,'deload|12 rep × 4.5 kg · 2 din 3 seturi','săpt. 8: 90%, jumătate din seturi');
  eq(acc(LAT_C,[]),null,'fără istoric: nimic');
  eq(acc('Plank',sets('Plank',2,0,30)),null,'plank: fără țintă');
  a=C.accessoryRec({rows:sets('Fandări bulgărești',2,20,11),name:'Fandări bulgărești',target:'8/picior',sets:3,today:TODAY,week:4,equip:['gantere']});
  eq(a.type+'|'+a.targetStr,'at_max|8 rep × 21.5 kg','un singur număr = repetări fixe; după câteva repetări peste, urci');
  a=C.accessoryRec({rows:sets('Fandări bulgărești',2,10,8),name:'Fandări bulgărești',target:'8/picior',sets:3,today:TODAY,week:4,equip:['gantere']});
  eq(a.type+'|'+a.targetStr,'over_top|9 rep × 10 kg','repetări fixe, pas de 10%: întâi repetări');
  eq(C.energyAdjustAcc(acc(LAT_C,sets(LAT_C,2,5,15)),'mentii',false).type,'hold','menții: și peste interval rămâi la fel');
})();

// ── 7. Durerea și felul zilei, peste recomandare
console.log('▸ Durerea și felul zilei');
(function(){
  var h=sets(GANT,3,20,10),r=star(GANT,5,h);
  var p=C.painAdjustRec(r,{level:'hold',zone:'umar_dr'},'tip');eq(p.action+'|'+p.target,'pain_hold|20 kg × 10 rep (ca data trecută)','durere: fără progresie');
  p=C.painAdjustRec(star(GANT,5,h),{level:'watch'},'tip');eq(p.action,'add_kg','durere ușoară: nimic schimbat');
  var e=C.energyAdjustRec(star(GANT,5,h),4,'usor',true);eq(e.action+'|'+e.target,'light|18 kg × 10 rep · fă doar 3 din 4 seturi','zi ușoară: 90%');
  e=C.energyAdjustRec(star(GANT,5,h),4,'mentii',false);eq(e.action,'energy_hold','energie mică: menții');
  e=C.energyAdjustRec(star(GANT,5,h),4,'normal',false);eq(e.action,'add_kg','zi obișnuită: nimic schimbat');
  var a=acc(LAT_C,sets(LAT_C,2,5,15));
  eq(C.painAdjustAcc(a,{level:'hold'},'umărul').targetStr,'15 rep × 5 kg','accesoriu cu durere: aceeași greutate');
  eq(C.energyAdjustAcc(acc(LAT_C,sets(LAT_C,2,10,12)),'usor',true).targetStr,'12 rep × 9 kg','accesoriu, zi ușoară: 90%');
})();

// ── 8. Stagnarea
console.log('▸ Stagnarea');
(function(){
  var wk=function(){return 4;},lt=function(){return false;};
  var rows=[].concat(sets(GANT,10,20,8),sets(GANT,6,20,8),sets(GANT,2,20,8));
  var s=C.stagnation(rows,GANT,TODAY,wk,lt);assert(s&&s.lastKg===20,'două ședințe la fel într-o săptămână de progres: pe loc');
  eq(C.stagnation(rows,GANT,TODAY,function(){return 7;},lt),null,'săpt. 7 (repeți după plan): nu e stagnare');
  eq(C.stagnation([].concat(sets(GANT,6,20,8),sets(GANT,2,20,9)),GANT,TODAY,wk,lt),null,'o repetare în plus: nu e stagnare');
})();

// ── 9. Invarianți pe toate combinațiile
console.log('▸ Invarianți');
(function(){
  var n=0,bad=[];
  ['6-10','8-12','3-5','10-15'].forEach(function(t){
    var mn=parseInt(t);
    [GANT,BARA,APARAT,CABLU].forEach(function(name){
      [1,2,3,4,5,6,7,8].forEach(function(w){
        [false,true].forEach(function(later){
          [null,'easy','ok','hard'].forEach(function(note){
            for(var reps=1;reps<=16;reps++){
              var rows=sets(name,3,40,reps);if(note)rows.push(rir(name,3,note));
              var r=star(name,w,rows,{target:t,later:later});n++;
              var kg=parseFloat(String(r.target).match(/([\d.]+)\s*kg/)[1]);
              if(r.action==='deload'){if(!(kg<40))bad.push('deload fără scădere '+name+' s'+w);continue;}
              if(kg<40)bad.push('scade greutatea '+name+' s'+w+' '+reps);
              if(reps<mn&&w<=6&&kg>40)bad.push('crește sub minim '+name+' s'+w+' '+reps+' '+t+' '+note+' '+later);
              if(kg>40){var step=kg-40,inc=C.kgIncrement(name,equipOf(name));if(step!==inc)bad.push('pas ciudat '+name+' '+step);}
              if(r.action==='add_kg'){var tr=parseInt(String(r.target).match(/(\d+)\s*rep/)[1],10),mx=parseInt(t.split('-')[1],10);
                if(tr<mn||tr>mx)bad.push('după salt, repetările în afara intervalului '+name+' '+t+' '+tr);
                if(reps<mx)bad.push('urcă înainte de capătul de sus '+name+' '+reps+' '+t);}
              if(w>=3&&w<=6&&!(r.action==='add_kg'||r.action==='add_rep'||r.action==='below_min'||r.action==='over_top'||(w===2&&later)))bad.push('fără progres în 3–6 '+name+' s'+w+' '+r.action);
              if(!r.tip||!r.tag)bad.push('fără text '+name+' s'+w);
            }
          });
        });
      });
    });
  });
  eq(bad.slice(0,5).join(' | '),'','în '+n+' situații: săptămâna ușoară scade, altfel greutatea nu scade, nu crește sub minim, crește doar cu pasul exercițiului');
})();

// ── v162: ținta doar în greutăți care se pot pune ──
(function(){
  console.log('\n— Greutăți care se pot pune —');
  var N={down:32.5,up:35};
  eq(C.roundToLoad(34,N,'deload'),32.5,'săptămâna ușoară: în jos');eq(C.roundToLoad(34,N,'light'),32.5,'zi ușoară: în jos');
  eq(C.roundToLoad(34,N,'add_kg'),35,'creștere: în sus');eq(C.roundToLoad(34,N,'at_max'),35,'accesoriu la maxim: în sus');
  eq(C.roundToLoad(34,N,'hold'),35,'altfel cea mai apropiată (34 → 35)');eq(C.roundToLoad(33.75,N,'hold'),32.5,'la egalitate: în jos');
  eq(C.roundToLoad(42.5,{down:42.5,up:42.5},'add_kg'),42.5,'se poate pune: rămâne');
  eq(C.roundToLoad(70,{down:65,up:null},'add_kg'),65,'nimic mai sus: rămâne cea de jos');
  var nearOf=function(k){return {down:Math.floor(k/2.5)*2.5,up:Math.ceil(k/2.5)*2.5};};
  var a=C.loadAdjustTarget('34 kg × 8 rep',nearOf,'deload');eq(a&&a.target,'32.5 kg × 8 rep','ținta scrisă de bază, schimbată');eq(a&&a.from,34,'de la 34');
  a=C.loadAdjustTarget('8 rep × 34 kg',nearOf,'light');eq(a&&a.target,'8 rep × 32.5 kg','ținta accesoriului, schimbată');
  eq(C.loadAdjustTarget('42.5 kg × 10 rep',nearOf,'add_kg'),null,'se poate pune: nimic de schimbat');
  eq(C.loadAdjustTarget('12 rep',nearOf,'add_rep'),null,'fără greutate: nimic');
  var bad=0;for(var k=20.5;k<120;k+=0.5)['deload','add_kg','hold','light','at_max'].forEach(function(ac){var r=C.roundToLoad(k,nearOf(k),ac);
    if(r%2.5!==0||(ac==='deload'&&r>k)||(ac==='add_kg'&&r<k))bad++;});
  eq(bad,0,'invariant: rezultatul se poate pune, ușor ≤ ținta, creșterea ≥ ținta');
})();

// ── v170. Revenirea după o pauză lungă
console.log('▸ Revenirea după pauză');
(function(){
  var pre=sets(BARA,30,60,8);
  var base=star(BARA,5,pre);
  var r=C.returnAdjustRec(base,{factor:0.9,week:1});
  eq(r.action,'return','revenire');eq(r.target,'54 kg × 8 rep','90 % din 60 kg, aceleași repetări');
  eq(C.returnAdjustRec(base,{factor:0.8}).target,'48 kg × 8 rep','80 % după o pauză foarte lungă');
  eq(C.returnAdjustRec(base,null),base,'fără pauză: neschimbat');
  // seturile din revenire nu intră în calcule: ținta următoare pornește tot de la 60
  var rows=pre.concat(sets(BARA,2,54,8,3,{rv:1}));
  eq(star(BARA,5,rows).last.kg,60,'după revenire: ținta pornește de la greutatea de dinainte');
  assert(C.isDlRow({rv:1}),'rândurile din revenire se recunosc');
  var light={action:'light',last:{kg:60,reps:8},target:'54 kg × 8 rep'};eq(C.returnAdjustRec(light,{factor:0.9}),light,'ziua ușoară rămâne cum e');
  var a=C.returnAdjustAcc({type:'add_rep',lastStr:'12×20',targetStr:'13 rep × 20 kg'},{factor:0.9});eq(a.targetStr,'12 rep × 18 kg','accesoriu: 90 % din greutate');
  a=C.returnAdjustAcc({type:'add_rep',lastStr:'20×0',targetStr:'21 rep'},{factor:0.8});eq(a.targetStr,'16 rep','fără greutate: mai puține repetări');
  eq(C.roundToLoad(54,{down:52.5,up:55},'return'),52.5,'revenirea se rotunjește în jos');
  // după peste 3 luni seturile din revenire (rv:2) intră în calcule; procentul se ia tot din ședința de dinainte (prev)
  rows=pre.concat(sets(BARA,2,48,8,3,{rv:2}));
  assert(!C.isDlRow({rv:2}),'rv:2 intră în calcule');
  var b2=star(BARA,5,rows);eq(b2.last.kg,48,'ultima ședință = cea din revenire');
  eq(C.returnAdjustRec(b2,{factor:0.9,prev:{kg:60,reps:8}}).target,'54 kg × 8 rep','săptămâna 2: 90 % din 60, nu din 48');
  eq(C.returnAdjustAcc({type:'add_rep',lastStr:'12×16',targetStr:'13 rep × 16 kg'},{factor:0.9,prev:{kg:20,reps:12}}).targetStr,'12 rep × 18 kg','accesoriu: tot din greutatea de dinainte');
})();

console.log('▸ Textul spune exact ținta (v187)');
(function(){
  // cazul raportat de owner (7 dec 2026): împins cu gantere deasupra capului, de două ori 3 kg × 10, interval 8–12
  var OHP='Împins cu gantere deasupra capului';
  var h=sets(OHP,10,3,10).concat(sets(OHP,3,3,10));
  var r=C.starRec({rows:h,name:OHP,target:'8-12',week:4,plannedSets:3,today:TODAY});
  eq(r.action+'|'+r.target+'|'+r.tag,'add_rep|3 kg × 12 rep|+2 REP','3 kg × 10 → 3 kg × 12: pasul obișnuit la exercițiile de bază e de două repetări');
  var ch=C.targetChange(r.action,r.last,3,12);
  eq(C.changeText(ch,r.action),'două repetări în plus','textul spune „două repetări în plus”, nu „o repetare în plus”');
  eq(C.changeNote(ch),'+2 repetări','eticheta din listă: +2 repetări');
  assert(r.tip.indexOf('două repetări')>=0&&r.tip.indexOf('ca de obicei')>=0,'„De ce așa?” spune câte și de ce: '+r.tip);
  // „câte mai puteai” schimbă pasul, iar textul îl urmează
  r=C.starRec({rows:h.concat([rirN(OHP,3,1)]),name:OHP,target:'8-12',week:4,plannedSets:3,today:TODAY});
  eq(r.target+'|'+C.changeText(C.targetChange(r.action,r.last,3,11),r.action),'3 kg × 11 rep|o repetare în plus','aproape de limită: o repetare, și textul spune una');
  r=C.starRec({rows:sets(OHP,3,3,8).concat([rirN(OHP,3,4)]),name:OHP,target:'8-12',week:4,plannedSets:3,today:TODAY});
  eq(r.target+'|'+C.changeText(C.targetChange(r.action,r.last,3,11),r.action),'3 kg × 11 rep|trei repetări în plus','mai puteai 4+: trei repetări');
  assert(r.tip.indexOf('trei repetări')>=0,'… și „De ce așa?” spune trei: '+r.tip);
  r=C.starRec({rows:sets(OHP,3,3,11),name:OHP,target:'8-12',week:4,plannedSets:3,today:TODAY});
  eq(r.target+'|'+r.tag,'3 kg × 12 rep|+1 REP','la o repetare de capăt: doar una');
  assert(r.tip.indexOf('o repetare, până la 12. Data viitoare crești greutatea.')>=0,'… și spune de ce doar una: '+r.tip);
  // celelalte schimbări, socotite din cifre
  var L={kg:20,reps:8};
  eq(C.changeText(C.targetChange('add_kg',L,22.5,8),'add_kg'),'cu 2,5 kg mai greu','greutate în plus, cu virgulă');
  eq(C.changeNote(C.targetChange('add_kg',L,22.5,8)),'+2,5 kg','eticheta: +2,5 kg');
  eq(C.changeText(C.targetChange('hold',L,20,8),'hold'),'la fel ca data trecută','aceleași cifre');
  eq(C.changeText(C.targetChange('pain_hold',L,20,8),'pain_hold'),'la fel ca data trecută','durere: aceleași cifre');
  eq(C.changeText(C.targetChange('deload',L,18,8),'deload'),'săptămâna ușoară','săptămâna ușoară');
  eq(C.changeText(C.targetChange('add_set',L,20,8),'add_set'),'un set în plus','setul în plus');
  eq(C.changeText(C.targetChange('below_min',{kg:40,reps:3},40,5),'below_min'),'două repetări în plus, spre minimul de repetări','sub minim');
  eq(C.changeText(C.targetChange('more_reps',{kg:3,reps:12},3,13),'more_reps'),'o repetare în plus','peste capătul de sus');
  eq(C.changeText(C.targetChange('add_rep',{kg:0,reps:12},0,13),'add_rep'),'o repetare în plus','fără greutate');
  eq(C.targetChange('add_rep',null,3,12),null,'fără istoric: nimic');
  // invariant: la exercițiile de bază, eticheta +N REP, textul și „De ce așa?” spun același N ca cifrele
  var bad=[],n=0;
  ['6-10','8-12','10-15'].forEach(function(t){
    [null,0,1,2,3,4].forEach(function(v){
      for(var reps=1;reps<=16;reps++){
        var rows=sets(GANT,3,20,reps);if(v!=null)rows.push(rirN(GANT,3,v));
        [3,4,5,6].forEach(function(w){
          var x=star(GANT,w,rows,{target:t});if(x.action!=='add_rep')return;n++;
          var tr=parseInt(String(x.target).match(/(\d+)\s*rep/)[1],10),d=tr-x.last.reps,txt=C.changeText(C.targetChange(x.action,x.last,20,tr),x.action);
          if(x.tag!=='+'+d+' REP')bad.push('eticheta '+x.tag+' ≠ +'+d);
          if(txt!==C.repWords(d)+' în plus')bad.push('textul „'+txt+'” ≠ '+d);
          if(d===1?!/o repetare|una singură|o singură repetare/.test(x.tip):x.tip.indexOf(C.repWords(d))<0)bad.push('„De ce așa?” nu spune '+d+': '+x.tip);
        });
      }
    });
  });
  assert(n>50,'invariantul a văzut destule cazuri ('+n+')');
  eq(bad.slice(0,3).join(' | '),'','textul, eticheta și „De ce așa?” spun câte repetări arată cifrele');
})();

// ── v199. Revii la ce ai făcut în ultimele 8 săptămâni (nu adaugi câte o repetare de la o ședință mult mai slabă)
console.log('▸ Revii la nivelul recent (v199)');
(function(){
  var CALF='Ridicări pe vârfuri cu gantere',GOB='Goblet squat';
  // cazul utilizatoarei: 7 kg × 20, săptămâna ușoară 5 × 20, apoi (din greșeală) 6 × 15, 6 × 16
  var rows=sets(CALF,30,7,20).concat(sets(CALF,16,5,20,2,{dl:1}),sets(CALF,9,6,15),sets(CALF,2,6,16));
  var a=acc(CALF,rows,{target:'15–20',week:3});
  eq(a.type,'catch_up','accesoriu: revine la nivelul recent');eq(a.targetStr,'20 rep × 7 kg','ținta = 7 kg × 20, ce a făcut');
  eq(a.catchUp&&a.catchUp.date,ro(30),'spune ziua de atunci');
  assert(/7 kg × 20/.test(a.why),'motivul spune 7 kg × 20');
  eq(acc(CALF,rows,{target:'15–20',week:3,catchSkip:ro(30)}).type,'in_range','„pornesc de la data trecută”: o repetare în plus, ca înainte');
  eq(acc(CALF,rows,{target:'15–20',week:8}).type,'deload','săptămâna ușoară rămâne săptămâna ușoară');
  // ședința ușoară nu e niciodată „cea mai bună”
  var rows2=sets(CALF,16,9,20,2,{dl:1}).concat(sets(CALF,9,6,15),sets(CALF,2,6,16));
  eq(acc(CALF,rows2,{target:'15–20'}).type,'in_range','seturile din săptămâna ușoară nu contează');
  // o zi proastă (sub 3 repetări diferență) nu schimbă nimic
  var rows3=sets(GANT,9,20,10).concat(sets(GANT,2,20,8));
  eq(acc(GANT,rows3,{target:'8-12'}).type,'in_range','o zi puțin mai slabă: regula obișnuită');
  // mai vechi de 8 săptămâni: nu
  var rows4=sets(CALF,60,7,20).concat(sets(CALF,9,6,15),sets(CALF,2,6,16));
  eq(acc(CALF,rows4,{target:'15–20'}).type,'in_range','peste 8 săptămâni: nu mai contează');
  // greutatea nu coboară niciodată: o ședință mai ușoară cu multe repetări nu trage în jos
  var rows5=sets(CALF,20,5,30).concat(sets(CALF,2,7,15));
  eq(acc(CALF,rows5,{target:'15–20'}).type,'in_range','nu coboară greutatea');
  // aceeași greutate, mai multe repetări înainte
  var rows6=sets(CALF,20,6,20).concat(sets(CALF,2,6,15));
  eq(acc(CALF,rows6,{target:'15–20'}).targetStr,'20 rep × 6 kg','aceeași greutate: revine la repetările de atunci');
  // felul zilei „menții” ține pe loc și revenirea
  eq(C.energyAdjustAcc(a,'mentii').type,'hold','energie mică: menții, nu sari');
  // exercițiu de bază: 10 kg × 8, săptămâna ușoară, apoi 8 kg × 8 → 8 kg × 13
  var g=sets(GOB,35,10,8,4).concat(sets(GOB,21,8,8,3,{dl:1}),sets(GOB,14,8,8,4),sets(GOB,7,8,12,4),sets(GOB,1,8,13,4));
  var r=star(GOB,3,g,{target:'8-12',later:true});
  eq(r.action,'catch_up','de bază: revine');eq(r.target,'10 kg × 8 rep','10 kg × 8');eq(r.tag,'REVII','eticheta');
  assert(/10 kg × 8/.test(r.tip)&&/8 kg × 13/.test(r.tip),'tip-ul spune ce a făcut atunci și data trecută');
  eq(star(GOB,1,g,{target:'8-12',later:true}).action,'catch_up','și în săptămâna 1 (revenire)');
  var r7=star(GOB,7,g,{target:'8-12',later:true,sets:4});
  eq(r7.action,'add_set','săptămâna 7: setul în plus rămâne');assert(/10 kg × 5 seturi/.test(r7.target),'… la 10 kg ('+r7.target+')');
  eq(star(GOB,8,g,{target:'8-12',later:true}).action,'deload','săptămâna 8: săptămâna ușoară');
  eq(star(GOB,3,g,{target:'8-12',later:true,catchSkip:ro(35)}).action,'add_kg','„pornesc de la data trecută”: regula obișnuită');
  // invariant: o istorie care doar crește nu revine niciodată; când revine, ținta e o ședință făcută, în ultimele 8 săptămâni
  var bad=[],n=0;
  [GANT,BARA,CALF].forEach(function(name){
    for(var k0=10;k0<=40;k0+=10)for(var r0=6;r0<=14;r0+=2)for(var d=0;d<=3;d++){
      var h=[];for(var i=0;i<6;i++)h=h.concat(sets(name,42-i*7,k0+(i>2?2.5:0),r0+(i%3)));
      [1,3,5,7].forEach(function(w){n++;var x=star(name,w,h,{target:'6-10',later:true});if(x.action==='catch_up')bad.push('crește dar revine '+name+' '+k0+' '+r0);});
      var low=h.concat(sets(name,1,k0-d*2.5>0?k0-d*2.5:k0,Math.max(1,r0-4)));
      [3,5].forEach(function(w){n++;var y=star(name,w,low,{target:'6-10',later:true});
        if(y.action==='catch_up'){var kg=y.catchUp.kg,mx=Math.max.apply(null,low.filter(function(z){return C.parseRo(z.date)>=C.parseRo(ro(56));}).map(function(z){return z.kg;}));
          if(kg>mx||!low.some(function(z){return z.date===y.catchUp.date&&z.kg===kg;}))bad.push('revine la ceva nefăcut '+name);}});
    }
  });
  eq(bad.slice(0,3).join(' | '),'','în '+n+' situații: istoria care crește nu revine; revenirea e mereu la o ședință făcută');
})();

// ── v208: „Rămân aici”: ținta nu mai crește cât ține alegerea
(function(){
  console.log('\n▸ v208 — „Rămân aici”');
  var last={kg:20,reps:10};
  var h={until:'2027-02-08'};
  var up=C.holdAdjustRec({action:'add_rep',tag:'+2 REP',last:last,target:'20 kg × 12 rep'},h);
  eq(up.action,'hold','creșterea de repetări devine menținere');eq(up.target,'20 kg × 10 rep','aceeași greutate și repetări');
  eq(C.holdAdjustRec({action:'add_kg',last:last,target:'22 kg × 8 rep'},h).target,'20 kg × 10 rep','creșterea de greutate la fel');
  eq(C.holdAdjustRec({action:'over_top',last:last,target:'20 kg × 13 rep'},h).target,'20 kg × 10 rep','repetarea peste interval la fel');
  eq(C.holdAdjustRec({action:'harder',last:{kg:0,reps:20},target:'varianta grea'},h).target,'20 rep','fără greutate: aceleași repetări');
  ['deload','add_set','catch_up','start','stabilize','below_min','light'].forEach(function(a){
    var r={action:a,last:last,target:'x'};eq(C.holdAdjustRec(r,h),r,a+': rămâne a lui');
  });
  var r0={action:'add_rep',last:last,target:'20 kg × 12 rep'};
  eq(C.holdAdjustRec(r0,null),r0,'fără alegere: nimic nu se schimbă');
  // pe toate țintele care cresc: niciodată mai mult decât data trecută
  var bad=0;
  C.HOLD_UP.forEach(function(a){[[0,15],[12.5,8],[40,6]].forEach(function(x){
    var o=C.holdAdjustRec({action:a,last:{kg:x[0],reps:x[1]},target:'?'},h),m=/([\d.]+) kg × (\d+)/.exec(o.target),mr=/^(\d+) rep/.exec(o.target);
    if(m?(+m[1]!==x[0]||+m[2]!==x[1]):(!mr||+mr[1]!==x[1]))bad++;
  });});
  eq(bad,0,'nicio țintă peste data trecută cât ține alegerea');
})();

(function(){
  console.log('\n▸ v222 — Exercițiul pe măsura ta');
  var gob={pattern:'squat',sub:'sq',equipment:['gantere']};
  // corpul care se mișcă odată cu greutatea
  eq(C.bodyLoad(gob,70),53,'goblet squat la 70 kg: trei sferturi din corp');eq(C.bodyLoad(gob,0),45,'fără greutatea corpului: 60 kg');
  eq(C.bodyLoad({pattern:'squat',sub:'sq',equipment:['aparate']},70),0,'presa: împingi plăcile, nu corpul');
  eq(C.bodyLoad({pattern:'squat',sub:'iso',equipment:['gantere']},70)+C.bodyLoad({pattern:'hinge',sub:'knee',equipment:['gantere']},70)+C.bodyLoad({pattern:'push_h',equipment:['gantere']},70)+C.bodyLoad(null,70),0,'la izolări și la partea de sus: nimic');
  var fix=function(k){return {down:Math.floor(k/2)*2,up:Math.ceil(k/2)*2};};
  var a=C.jumpPlan(8,12,1,8,12,fix),b=C.jumpPlan(8,12,1,8,12,fix,53);
  eq(a.jump,false,'fără corp, 8 → 10 kg la goblet părea prea mult');eq(b.jump+'|'+b.kg+'|'+b.reps,'true|10|11','cu el, 8 → 10 kg: urci, cu 11 repetări');
  var bad=0;[4,6,8,12,20,40].forEach(function(k){[8,10,12,15].forEach(function(r){[0,20,50,90].forEach(function(m){
    var x=C.jumpPlan(k,r,2,8,12,null,m),y=C.jumpPlan(k,r,2,8,12,null,0);if(x.jump&&(x.reps>12||x.reps>r))bad++;if(y.jump&&!x.jump)bad++;});});});
  eq(bad,0,'corpul doar ușurează saltul; ținta de după salt nu trece de repetările de acum sau de interval');
  // prea puține repetări → varianta mai ușoară
  function R(d,n,reps,kg,x){return Object.assign({type:'antrenament',date:d,exercise:n,set:1,reps:reps,kg:kg||0},x||{});}
  function due(rows,o){return C.easierDue(Object.assign({rows:rows,name:'Flotări',target:'8–12',today:'20.12.2026',easier:['Ușoare']},o||{}));}
  eq(due([]),null,'fără istoric: nimic');
  eq(due([R('18.12.2026','Flotări',3)]).why,'putin','3 din 8: varianta mai ușoară');
  eq(due([R('18.12.2026','Flotări',6)]),null,'6 din 8, o dată: încă o încercare');
  eq(due([R('15.12.2026','Flotări',6),R('18.12.2026','Flotări',7)]).why,'doua','sub minim de două ori la rând');
  eq(due([R('15.12.2026','Flotări',6),R('18.12.2026','Flotări',8)]),null,'a ajuns la minim: rămâne');
  eq(due([R('18.12.2026','Flotări',3,10)]),null,'cu greutate în plus: nu, scoate greutatea');
  eq(due([R('18.12.2026','Flotări',3,0,{dl:1}),R('15.12.2026','Flotări',9)]),null,'săptămâna ușoară nu se judecă');
  eq(due([R('10.12.2026','Flotări',3),R('17.12.2026','Ușoare',20)]),null,'s-a întors de la varianta ușoară: primește întâi o zi');
  eq(due([],{todayReps:3}).why,'azi','azi, la primul set');eq(due([R('18.12.2026','Flotări',3)],{todayReps:7}),null,'azi iese mai bine: nimic');
  eq(due([R('18.12.2026','Flotări',3)],{target:'30–45 sec',name:'x'}),null,'alt exercițiu: nimic');
  // s-a întors de la varianta grea
  var back=[R('01.12.2026','Ușoare',23),R('10.12.2026','Flotări',3)];
  eq(C.steppedDown(back,'Ușoare','Flotări','20.12.2026'),true,'varianta grea a fost mai de curând');
  eq(C.steppedDown(back,'Flotări','Declinate','20.12.2026')||C.steppedDown([R('10.12.2026','Ușoare',23)],'Ușoare','Flotări','20.12.2026'),false,'altfel nu');
  [1,3,5].forEach(function(w){var r=C.bwRec({week:w,last:{kg:0,reps:23},minRep:10,maxRep:20,later:false,steppedDown:true});
    eq(r.action+'|'+r.target,'stabilize|23 rep','săpt. '+w+': reia repetările, nu e trimis imediat înapoi');
    eq(C.bwRec({week:w,last:{kg:0,reps:23},minRep:10,maxRep:20,later:false}).action,'harder','săpt. '+w+': altfel, varianta mai grea');});
  var acc={rows:[R('18.12.2026','Ușoare',23)],name:'Ușoare',target:'10–20',today:'20.12.2026',week:4,bw:true};
  eq(C.accessoryRec(acc).type,'harder','accesoriu: varianta mai grea');eq(C.accessoryRec(Object.assign({steppedDown:true},acc)).targetStr,'23 rep','accesoriu: reia');
})();

(function(){
  console.log('\n▸ v223 — Cea mai grea ganteră pe care o ai');
  var top=function(k){return {down:Math.min(k,10),up:k>10?null:Math.ceil(k)};};
  var R=function(reps){return [1,2,3].map(function(i){return {type:'antrenament',date:'10.12.2026',exercise:'Goblet squat',set:i,reps:reps,kg:10};});};
  var go=function(reps){return C.starRec({rows:R(reps),name:'Goblet squat',target:'8–12',week:4,today:'17.12.2026',equip:['gantere'],nearOf:top,body:45});};
  eq(go(12).target,'10 kg × 13 rep','la 12: încă o repetare, nu o ganteră pe care n-o ai');eq(!!go(12).slow,false,'încă nu mai rar');
  eq(go(17).target+'|'+go(17).slow,'10 kg × 17 rep|true','la 17: aceleași repetări, coborâte rar');
  eq(/cumperi/.test(go(17).tip),true,'motivul e spus');
  var a=C.accessoryRec({rows:R(17),name:'Goblet squat',target:'8–12',week:4,today:'17.12.2026',equip:['gantere'],nearOf:top});
  eq(a.type+'|'+a.slow+'|'+a.targetStr,'over_top|true|17 rep × 10 kg','la fel la accesorii');
})();

(function(){
  console.log('\n▸ v225 — Perioadă aglomerată: nimic nu crește, nimic nu scade');
  var L={reps:10,kg:20};['add_rep','add_kg','over_top','harder','add_set'].forEach(function(a){var r=C.busyAdjustRec({action:a,last:L,target:'x'});eq(r.action+'|'+r.target,'hold|20 kg × 10 rep',a+' → pe loc');});
  ['start','deload','below_min','catch_up'].forEach(function(a){var r={action:a,last:L};eq(C.busyAdjustRec(r)===r,true,a+' rămâne');});eq(C.busyAdjustRec(null),null,'nimic');
  eq(/Două antrenamente scurte/.test(C.busyAdjustRec({action:'add_kg',last:L}).tip),true,'motivul lui, nu „Ai ales să rămâi aici”');
  var x=C.busyAdjustAcc({type:'at_max',lastStr:'12×8',targetStr:'8 rep × 10 kg'});eq(x.type+'|'+x.targetStr+'|'+x.why,'hold|12 rep × 8 kg|antrenament scurt, rămâi la fel','accesoriu');
  var d={type:'deload'};eq(C.busyAdjustAcc(d)===d,true,'săptămâna ușoară rămâne');
})();

// v241: „E prea greu”: o singură dată mai puțin, pe ce se poate pune; fără greutate mai mică → mai puține repetări
(function(){
  var near=function(k){var l=[4,6,8,10,12,14,16],d=null,u=null;l.forEach(function(x){if(x<=k)d=x;if(u==null&&x>=k)u=x;});return {down:d,up:u};};
  eq(JSON.stringify(C.easeOf(12,10,near)),'{"kg":10,"reps":10}','12 kg → 10 kg');eq(JSON.stringify(C.easeOf(4,10,near)),'{"kg":4,"reps":7}','cea mai ușoară gantera → 7 repetări');eq(C.easeOf(0,15).reps,11,'fără greutate: 15 → 11');
  eq(C.easeAdjustRec({action:'add_kg',last:{kg:20,reps:8},target:'22 kg × 8 rep'}).target,'17 kg × 8 rep','la bază');eq(C.easeAdjustRec({action:'deload',last:{kg:20,reps:8}}).action,'deload','săptămâna ușoară rămâne');
  var a=C.easeAdjustAcc({type:'add_rep',lastStr:'12×8',targetStr:'14 rep × 8 kg'},near);eq(a.type+'|'+a.targetStr,'ease|12 rep × 6 kg','la accesorii');
  eq(C.changeNote(C.targetChange('ease',{kg:12,reps:10},10,10)),'mai ușor','eticheta din listă');
})();

console.log('\n══════ REZULTAT: '+pass+' PASS · '+fail+' FAIL ══════');
if(fail)process.exit(1);
