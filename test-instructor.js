// Verificările „Am instructor” (v234) — regulile pure (instructor.js) + aplicația adevărată într-un browser fără ecran.
//   node test-instructor.js        (Playwright cu Chromium; SHOTS=dosar salvează capturi; ONLY=reguli doar partea fără browser)
// Ce păzește: listă fixă, listă care se schimbă sau amândouă; ce înțelege aplicația dintr-un mesaj lipit; cu instructorul antrenorul
// tace (nicio țintă schimbată, nicio propunere); planul omului așteaptă; aerobicul intră în cele 150 de minute, pilatesul nu.
var fs=require('fs'),path=require('path'),I=require('./instructor.js'),A=require('./analytics.js'),G=require('./generator.js');
var ROOT=__dirname,SHOTS=process.env.SHOTS||'',pass=0,fail=0;
function assert(c,msg,got){if(c)pass++;else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
function eq(a,b,msg){assert(JSON.stringify(a)===JSON.stringify(b),msg,a);}
function end(){console.log('\n══════ REZULTAT: '+pass+' PASS · '+fail+' FAIL ══════');process.exit(fail?1:0);}

console.log('▶ Ce înțelege dintr-un rând');
var L=function(t){var r=I.parseLine(t);return r&&(r.kind?[r.kind,r.min,r.k||'']:[r.name,r.sets,r.target,r.kg]);};
eq(L('Presă 4x12 60 kg'),['Presă',4,'12',60],'4x12 60 kg');
eq(L('1. Ramat la cablu 3 serii de 10'),['Ramat la cablu',3,'10',null],'„3 serii de 10”, cu număr în față');
eq(L('Flotări 12-10-8'),['Flotări',3,'12, 10, 8',null],'repetări diferite la fiecare set');
eq(L('Plank 3x1 min'),['Plank',3,'60 sec',null],'minutele devin secunde');
eq(L('trei seturi de zece genuflexiuni cu 12,5 kg'),['Genuflexiuni',3,'10',12.5],'dictat, cu cuvinte și virgulă');
eq(L('Pilates 30 min'),['pilates',30,''],'pilates');
eq(L('zumba 45 minute'),['aerobic',45,'dans'],'zumba = aerobic, dans');
eq(L('Bicicletă 20 min'),['bicicleta',20,''],'bicicletă');
// sporturile din v233: recunoscute, fără să le încurce cu exercițiile care le poartă numele
[['Sărit coarda 5 min','coarda',5],['box 20 min','box',20],['sac de box 15 min','box',15],['înot 30 min','inot',30],['bandă 20 min','banda',20],['Fotbal 60 min','sport',60],['Aparat de schi 10 min','schi',10]].forEach(function(x){
  assert(JSON.stringify(L(x[0]))===JSON.stringify([x[1],x[2],'']),'„'+x[0]+'” e mișcare');
});
['Extensii triceps la cablu cu coarda 3x12','Box jump 4x8','Ramat cu bandă elastică 3x15'].forEach(function(x){assert(typeof L(x)[2]==='string'&&L(x)[1]>2,'„'+x+'” rămâne exercițiu');});
assert(I.parseLine('Ziua 1:')===null&&I.parseLine('')===null,'titlul și rândul gol nu sunt exerciții');
var P=I.parse('Marți:\nPresă 4x12 60 kg\nPresă 4x12 60 kg\n\nPilates 30 min');
eq([P.l.length,P.c.length],[1,1],'lista: fără dubluri, fără titlu, clasa separat');
eq([I.repsAt('12, 10, 8',2),I.repsAt('12, 10, 8',5),I.repsAt('8–12',1),I.repsAt('cât poți',1)],[10,8,8,0],'repetările setului N');

console.log('▶ Numele de sală');
var E=G.EXERCISE_DB.map(function(x){return {key:x.name,alt:[x.name,x.nume||''].concat(I.ALIAS[x.name]||[]),used:0};});
Object.keys(I.ALIAS).forEach(function(k){assert(!!G.byName(k),'ALIAS: „'+k+'” există în bibliotecă');});
[['leg press','Presă picioare (leg press)'],['presa','Presă picioare (leg press)'],['Lat pulldown','Tracțiuni la helcometru (lat pulldown)'],['Ridicari laterale','Ridicări laterale cu gantere']].forEach(function(x){var r=I.exact(x[0],E);eq(r&&r.key,x[1],'„'+x[0]+'” se leagă singur');});
assert(I.exact('presă înclinată ciudată',E)===null,'un nume necunoscut nu se leagă singur (istoricul nu se amestecă)');
eq([I.guess('Presă înclinată').group,I.guess('Ramat T').group,I.guess('Împins cu presa pentru piept').group,I.guess('Bulgărească la perete')],['cvadriceps','spate','piept',null],'ce lucrează un exercițiu din afara bibliotecii');

console.log('▶ Săptămâna: fix, variat, amândouă');
var base=[1,0,1,0,1,0,0].map(function(t,i){return {train:!!t,full:i!==4};}),MON='2026-12-14';
var st=function(o){return I.clean(Object.assign({on:1,own:1,days:[1,3],from:'2026-12-01'},o));};
eq(I.week(base,st({}),MON),['base','instr','base','instr','base','base','base'],'zilele lui, lângă planul meu');
eq(I.week(base,st({days:[0]}),MON),['instr','base','base','base','short','base','base'],'peste o zi din plan: cele fără tot corpul devin scurte');
eq(I.week(base,st({own:0}),MON),['rest','instr','rest','instr','rest','base','base'],'doar cu el: planul meu stă');
eq(I.week(base,st({x:{'2026-12-16':1,'2026-12-15':0}}),MON).slice(0,4),['base','short','instr','instr'],'„azi sunt cu el” și „azi sunt singur”');
assert(I.heldWeeks(st({own:0,from:'2026-11-30'}),'2026-12-15').length===3&&!I.heldWeeks(st({}),'2026-12-15').length,'planul așteaptă doar cât mă antrenez numai cu el');
var ch=I.change(st({}),{on:1,own:0,days:[2],list:{}},'2026-12-15');
assert(ch.own===0&&ch.from==='2026-12-15'&&ch.hist.length===1&&ch.hist[0].to==='2026-12-14'&&I.isDay(ch,'2026-12-08',1)&&!I.isDay(ch,'2026-12-22',1),'schimbarea nu rescrie trecutul',ch);
var off=I.change(ch,{on:0,own:1,days:[],list:{}},'2026-12-20');
assert(!off.on&&!I.isDay(off,'2026-12-23',2)&&I.isDay(off,'2026-12-16',2),'„Nu mai am instructor”: trecutul rămâne');
eq(I.clean({on:1,days:[9,'x',2,2],from:'azi',x:{a:1},list:{8:{},1:{l:[{name:''}]}}}),{on:0,own:0,days:[2],from:'',hist:[],list:{},x:{}},'date stricate: curățate');

console.log('▶ Pilatesul nu intră în cele 150 de minute (sub 3 MET), aerobicul da');
var mv=A.moveWeek([{type:'miscare',date:'15.12.2026',exercise:'pilates',reps:50},{type:'miscare',date:'15.12.2026',exercise:'aerobic',reps:45}],new Date(2026,11,16));
eq(mv.total,45,'săptămâna: doar aerobicul');
if(process.env.ONLY==='reguli')end();

var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările din browser nu au rulat.');process.exit(1);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var PROF={sex:'F',age:40,height:168,weight:70,experience:'incepator',equipment:'home_min',hasBara:false,days:3,goal:'fit',morningRoutine:false,name:'Test'};
var NOW='2026-12-15T18:00:00'; // marți
(async function(){
  var browser=await pw.chromium.launch();
  async function open(o){
    o=o||{};
    var ctx=await browser.newContext({viewport:{width:o.w||375,height:o.h||780},locale:'ro-RO',deviceScaleFactor:SHOTS?2:1,hasTouch:true,isMobile:true});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage();page.on('pageerror',function(e){assert(false,'eroare în pagină',e.message);});
    await page.clock.install({time:new Date(o.now||NOW)});
    await page.goto('http://app.local/privacy.html');await page.addScriptTag({url:'http://app.local/motor.js'});await page.addScriptTag({url:'http://app.local/generator.js'});
    await page.evaluate(function(a){
      localStorage.clear();
      var rows=[];(a.hist||[]).forEach(function(h){var m=h[0].split('.'),d=new Date(+m[2],m[1]-1,+m[0],18);for(var s=1;s<=(h[4]||3);s++){var r={date:h[0],day:['LUNI','MARȚI','MIERCURI','JOI','VINERI','SÂMBĂTĂ','DUMINICĂ'][(d.getDay()+6)%7],type:'antrenament',exercise:h[1],set:s,reps:h[2],kg:h[3]||0,note:'',ts:+d};if(h[5])r.in=1;rows.push(r);}});
      localStorage.setItem('fitness_jurnal_v1',JSON.stringify({version:1,rows:rows.concat(a.rows||[])}));
      localStorage.setItem('user_profile',JSON.stringify(Object.assign({bodySet:1},a.prof)));
      localStorage.setItem('custom_program',JSON.stringify(ProgramGenerator.generateProgram(a.prof)));localStorage.setItem('program_cycle_start','2026-11-23');
      ['onboarding_done','installHintDismissed','kp_used','first_tips'].forEach(function(k){localStorage.setItem(k,'1');});localStorage.setItem('ask_rate','0');
      localStorage.setItem('app_lang',a.lang||'ro');localStorage.setItem('app_mode',a.mode||'light');
      if(a.instr)localStorage.setItem('instr',JSON.stringify(a.instr));
    },Object.assign({},o,{prof:PROF}));
    await page.goto('http://app.local/index.html');
    await page.waitForFunction(function(){return typeof ptGet==='function'&&document.querySelector('#azi-content .rb-say');});await page.clock.runFor(900);
    return page;
  }
  var run=async function(p,f,a){var r=await p.evaluate(f,a);await p.clock.runFor(600);return r;};
  var txt=function(p,s){return p.evaluate(function(s){var e=document.querySelector(s);return e?e.innerText.replace(/\s+/g,' ').trim():'';},s);};
  var tap=function(p,root,t){return run(p,function(a){var b=[].filter.call(document.querySelectorAll(a[0]+' button'),function(x){return x.offsetParent&&x.innerText.replace(/\s+/g,' ').trim().indexOf(a[1])===0;})[0];if(!b)throw new Error('lipsește butonul „'+a[1]+'” în '+a[0]);b.click();},[root,t]);};
  async function shot(p,n){if(SHOTS){await p.waitForTimeout(500);await p.screenshot({path:path.join(SHOTS,n+'.png')});}}
  var keys=function(p){return p.evaluate(function(){return schedule.map(function(x){return x.exDay;});});};
  var IN=function(o){return Object.assign({on:1,own:1,days:[1,3],from:'2026-12-01',list:{},hist:[],x:{}},o);};

  console.log('▶ Plan → „Am instructor”: zile, lista fixă lipită, „M-am răzgândit”');
  var p=await open({hist:[['10.12.2026','Goblet squat',10,12]]});
  await run(p,function(){showTab('program');});await tap(p,'#prog-content','Am instructor');
  await run(p,function(){ptPlanDay(1);ptPlanDay(3);});
  await tap(p,'#prog-content','Joi');await tap(p,'#aziSheet','Lipesc sau dictez');
  await p.fill('#ptTx','Leg press 4x12 60 kg\nBulgărească la perete 3x8\nPilates 30 min');await tap(p,'#aziSheet','Mai departe');
  var t=await txt(p,'#aziSheetBody');assert(/Presă pentru picioare/.test(t)&&/4 × 12 · 60 kg/.test(t)&&/Pilates 30 de minute/.test(t),'arată ce a înțeles înainte să pună',t);await shot(p,'plan-lista');
  await tap(p,'#aziSheet','Pun pe listă');t=await txt(p,'#aziSheet');assert(/^× ?Joi, cu instructorul|Joi, cu instructorul/.test(t)&&/O găsești gata în fiecare zi de joi/.test(t),'te întoarce la lista zilei',t.slice(0,120));
  assert(!(await p.evaluate(function(){return localStorage.getItem('instr');})),'nimic scris înainte de „Păstrez”');
  await tap(p,'#aziSheet','Gata');t=await txt(p,'#prog-content');assert(/Marți se schimbă de fiecare dată/.test(t)&&/Joi mereu la fel: 2 exerciții, pilates/.test(t),'și variat, și fix, în aceeași săptămână',t.slice(0,600));await shot(p,'plan');
  await tap(p,'#prog-content','Păstrez');var k=await keys(p);assert(k[1]==='~instr1'&&k[3]==='~instr3'&&k[0]!=='~instr0','zilele lui sunt în săptămână, ale mele rămân',k);
  t=await txt(p,'#prog-content');assert(/Cu instructorul: marți, joi\. Te poți răzgândi până joi, la 18:00\. Apoi mesajul dispare, iar planul rămâne\. M-am răzgândit/.test(t),'se poate întoarce',t.slice(0,300));
  assert(await p.evaluate(function(){return BACKUP_KEYS.indexOf('instr')>=0&&PLAN_KEYS.indexOf('instr')>=0;}),'intră în copia de siguranță');

  console.log('▶ Ziua care se schimbă: cauți, scrii tot, notezi');
  await run(p,function(){showTab('azi');});t=await txt(p,'#azi-content');
  assert(/Azi ești cu instructorul/.test(t)&&!/De ce așa|Cât de greu azi|Antrenorul propune/.test(t),'pe Azi antrenorul tace',t.slice(0,300));
  await tap(p,'#azi-content','Încep');t=await txt(p,'#lista-content');assert(/Forță Cardio Aerobic Pilates/.test(t),'cele patru categorii mari',t);await shot(p,'zi-goala');
  await tap(p,'#lista-content','Forță');await p.fill('#ptQ','genuflexiuni cu gantera 4x12 14');await p.clock.runFor(200);
  await run(p,function(){ptEnter();});await p.fill('#ptQ','Bulgărească la perete');await run(p,function(){ptEnter();});await run(p,function(){aziSheetDismiss();});
  eq(await p.evaluate(function(){return sessList().map(function(e){return [e.name,e.sets,e.target,e.kg];});}),[['Goblet squat',4,'12',14],['Bulgărească la perete',3,'',null]],'pus pe listă din două mișcări, cu cifrele lui');
  await tap(p,'#lista-content','Începe');t=await txt(p,'#sesiune-content');
  assert(/Instructorul: 4 seturi de 14 kg × 12/.test(t)&&/Ultima dată/.test(t)&&!/De ce așa|în plus|Trec la/.test(t),'ținta e a lui, spusă ca atare',t.slice(0,300));await shot(p,'set');
  await run(p,function(){sessSave();});var r=await p.evaluate(function(){var x=loadStore().rows.filter(function(r){return r.date==='15.12.2026';})[0];return [x.exercise,x.kg,x.reps,x.in,x.dl,x.lt];});
  eq(r,['Goblet squat',14,12,1,null,null],'setul poartă semnul „cu instructorul” și nimic altceva');
  for(var q=0;q<2;q++)await run(p,function(){stopRestTimer();openSession(0);sessSave();});await run(p,function(){stopRestTimer();});
  await p.reload();await p.waitForFunction(function(){return typeof ptGet==='function'&&document.querySelector('#azi-content .rb-say');});await p.clock.runFor(900);
  eq(await p.evaluate(function(){return ptList().map(function(e){return e.name+' '+e.sets;});}),['Goblet squat 4','Bulgărească la perete 3'],'lista rămâne după redeschidere');
  await run(p,function(){openSession(0);});await tap(p,'#sesiune-content','Gata cu exercițiul');
  assert(await p.evaluate(function(){return exComplete(sessList()[0],0)&&sessionExIdx===1;}),'„Gata cu exercițiul”: câte ai făcut, atâtea au fost, apoi următorul');
  await run(p,function(){sessSave();closeSession();clsSheet('pilates',today());});await tap(p,'#aziSheet','Salvează');
  await tap(p,'#lista-content','Am terminat');t=await txt(p,'#lista-content');assert(/Ce ai făcut/.test(t)&&/Pilates/.test(t)&&/Mai adaug ceva/.test(t),'finalul arată și pilatesul',t.slice(0,400));await shot(p,'final');
  assert(await p.evaluate(function(){return !wkInProgress()&&moveWeekNow().total===0;}),'gata = gata; pilatesul nu intră în cele 150');
  await run(p,function(){ptMoreGo();clsSheet('aerobic',today());clsSubSet('step');clsSave();});
  assert(await p.evaluate(function(){var x=loadStore().rows.filter(function(r){return r.exercise==='aerobic';})[0];return x.in===1&&x.k==='step'&&moveWeekNow().total===45;}),'aerobicul intră în cele 150');
  await run(p,function(){showTab('istoric');});t=await txt(p,'#hist-content');assert(/Cu instructorul/.test(t)&&/Pilates/.test(t)&&/Aerobic/.test(t),'Jurnalul le arată',t.slice(0,300));
  await run(p,function(){ptFinish();showTab('program');planDay(1);});t=await txt(p,'#prog-content');assert(/Uite ce ai lucrat/.test(t)&&/Pilates/.test(t),'Planul la fel',t);

  console.log('▶ Un antrenament dinainte, lista fixă, singur azi');
  p=await open({hist:[['08.12.2026','Goblet squat',12,16,4,1],['08.12.2026','Hip thrust cu ganteră',10,20,3,1]],instr:IN({list:{3:{l:[{name:'Goblet squat',sets:3,target:'12, 10, 8',kg:18}],c:[{kind:'pilates',min:30}]}}})});
  await run(p,function(){showTab('lista');});await tap(p,'#lista-content','Repet un antrenament');await run(p,function(){ptPrevGo(0);});
  eq(await p.evaluate(function(){return sessList().map(function(e){return [e.name,e.sets,rbPlanOf(e,0).nums];});}),[['Goblet squat',4,{kg:16,reps:12}],['Hip thrust cu ganteră',3,{kg:20,reps:10}]],'cu greutățile de data trecută, fără nimic adăugat');
  await run(p,function(){ptX(0);});k=await keys(p);assert(k[1]!=='~instr1','„Azi sunt fără instructor”: primește antrenamentul lui',k);
  await run(p,function(){ptX(1);});k=await keys(p);assert(k[1]==='~instr1','și înapoi',k);
  p=await open({now:'2026-12-17T18:00:00',instr:IN({list:{3:{l:[{name:'Goblet squat',sets:3,target:'12, 10, 8',kg:18}],c:[{kind:'pilates',min:30}]}}})});
  await run(p,function(){openSession(0);});eq(await p.evaluate(function(){return [1,2,3].map(function(n){return Instructor.repsAt(sessList()[0].target,n);});}),[12,10,8],'lista fixă e gata');
  await run(p,function(){sessSave();});await run(p,function(){stopRestTimer();openSession(0);});eq(await p.evaluate(function(){return String(sessCtx().v.reps);}),'10','al doilea set vine cu repetările lui');
  await run(p,function(){closeSession();ptEi=0;ptEdit(0);});await p.fill('#ptK','20');await tap(p,'#aziSheet','Păstrez');
  eq(await p.evaluate(function(){return [sessList()[0].kg,ptGet().list[3].l[0].kg];}),[20,18],'schimbarea de azi nu schimbă lista fixă');

  console.log('▶ Doar cu el: planul așteaptă');
  p=await open({instr:IN({own:0,from:'2026-12-14'}),hist:[['10.12.2026','Goblet squat',10,12]]});
  var w0=await p.evaluate(function(){return getProgramWeek();});await run(p,function(){showTab('program');});t=await txt(p,'#prog-content');
  assert(/Te antrenezi cu instructorul: marți, joi/.test(t)&&!/Mi s-a schimbat programul|Zilele mele|Unde ești/.test(t),'Planul arată doar ce contează',t.slice(0,400));
  p=await open({now:'2027-01-05T18:00:00',instr:IN({own:0,from:'2026-12-14'}),hist:[['10.12.2026','Goblet squat',10,12]]});
  eq(await p.evaluate(function(){return getProgramWeek();}),w0,'după trei săptămâni, aceeași săptămână a planului');

  console.log('▶ Doar aerobic și pilates cu el: Progres, calendarul și rezumatele spun același lucru');
  var CL=[['03.11.2026','aerobic',45],['05.11.2026','pilates',50],['10.11.2026','aerobic',50],['12.11.2026','pilates',50],['08.12.2026','aerobic',50],['10.12.2026','pilates',50]].map(function(x){return {date:x[0],type:'miscare',exercise:x[1],reps:x[2],in:1,note:''};});
  p=await open({rows:CL,instr:IN({own:0,days:[1,3],from:'2026-11-02'})});
  await run(p,function(){showTab('progres');});t=await txt(p,'#progres-content');
  assert(/Ai fost de 6 ori la instructor/.test(t)&&/295\s*minute/.test(t)&&!/Primul antrenament îl pornește|încă nefăcut|recorduri/.test(t),'Progres numără zilele cu instructorul',t.slice(0,300));
  eq(await p.evaluate(function(){return document.querySelectorAll('#progres-content .rb-cal .on').length;}),2,'zilele de aerobic și de pilates cu el sunt pline în calendar');
  eq(await p.evaluate(function(){var it=rzList().ready[0],s=rzData(it);return [it.key,s.days,s.minutes,s.sets,s.kg];}),['2026-11',4,195,0,0],'rezumatul lunii: zilele și minutele lor');
  await run(p,function(){showWeeklyDigest(-1);});t=await txt(p,'#digestBody');
  assert(/Minute cu instructorul\s*100/.test(t)&&/2\s*\/2/.test(t)&&/2 din 2/.test(t)&&/exerciții de forță, în două zile/.test(t)&&!/0 seturi|echilibrată/.test(t),'rezumatul săptămânii: minutele, 2 din 2, forța lipsește',t);
  eq(await p.evaluate(function(){return peisajLa().st.weeks;}),3,'peisajul crește și din săptămânile lor');

  console.log('▶ Nu atinge pe nimeni altcineva');
  p=await open({rows:[{date:'10.12.2026',type:'miscare',exercise:'pilates',reps:50,note:''}]});
  eq(await p.evaluate(function(){return [progTotals().workouts,peisajLa().st.weeks];}),[0,0],'o oră făcută singur rămâne mișcare, nu antrenament');
  p=await open({hist:[['10.12.2026','Goblet squat',10,12]]});k=await keys(p);assert(!/instr/.test(k.join()),'fără instructor, săptămâna e ca înainte',k);
  t=await txt(p,'#azi-content');assert(!/instructor/i.test(t),'pe Azi nu apare nimic nou',t.slice(0,200));

  console.log('▶ Încape: 320×568 și 360×640, ro + en, deschis + închis');
  var LONG={1:{l:[{name:'Goblet squat',sets:4,target:'12, 10, 8, 8',kg:14},{name:'Tracțiuni la helcometru cu priză neutră îngustă',sets:3,target:'10',kg:35}],c:[{kind:'aerobic',min:30}]}};
  for(var z of [[320,568,'ro','light'],[320,568,'en','light'],[360,640,'ro','dark']]){
    p=await open({w:z[0],h:z[1],lang:z[2],mode:z[3],hist:[['08.12.2026','Goblet squat',12,16,4,1]],instr:IN({list:LONG})});var nm=z.slice(0,3).join('-');
    var wide=function(){return p.evaluate(function(){var o=[];document.getAnimations().forEach(function(a){try{a.finish();}catch(e){}});[].forEach.call(document.querySelectorAll('.sec.active *, .modal.show *, #sesiune-content *'),function(e){if(!e.children.length&&e.innerText&&e.getClientRects().length){var r=e.getBoundingClientRect();if(r.right>innerWidth+1||r.left<-1)o.push(e.innerText.slice(0,40));if(parseFloat(getComputedStyle(e).fontSize)<12.5&&!e.closest('svg,.rb-spark'))o.push('mic: '+e.innerText.slice(0,40));}});return o;});};
    var steps=[['lista',function(){showTab('lista');}],['set',function(){openSession(0);}],['caut',function(){closeSession();ptAddSheet();}],['lipesc',function(){ptPasteSheet();}],['clasa',function(){closeAziSheet(true);clsSheet('aerobic',today());}],['schimb',function(){closeAziSheet(true);ptEdit(0);}],['plan',function(){closeAziSheet(true);showTab('program');ptPlanOpen();}],['zi',function(){ptDayOpen(1);}]];
    for(var s of steps){
      await run(p,s[1]);eq(await wide(),[],nm+': '+s[0]);await shot(p,nm+'-'+s[0]);
      if(z[2]==='en'){var ro=await p.evaluate(function(){var o=[],w=document.createTreeWalker(document.body,4);while(w.nextNode()){var n=w.currentNode,e=n.parentElement;if(/^(SCRIPT|STYLE)$/.test(e.tagName)||e.closest('[data-noi18n]')||!e.getClientRects().length)continue;if(/[ăâîșț]/i.test(n.nodeValue))o.push(n.nodeValue.trim().slice(0,60));}return o;});eq(ro,[],'engleza, '+s[0]);}
    }
  }
  await browser.close();end();
})().catch(function(e){console.log('OPRIT:',e.message);process.exit(1);});
