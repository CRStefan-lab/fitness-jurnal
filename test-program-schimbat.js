// Verificările „Mi s-a schimbat programul” (v225, v243) — rulează aplicația adevărată (index.html) într-un browser fără ecran.
//   node test-program-schimbat.js        (Playwright cu Chromium; SHOTS=dosar salvează capturi)
// O singură foaie, din Plan și din „Spune-i antrenorului”: de când până când, câte antrenamente poți, ce ai la îndemână; planul se
// potrivește, programul așteaptă, totul revine singur; schimbarea, oprirea, „M-am răzgândit”; PAZA: antrenamentele scurte trec măsura
// de sănătate pe toate felurile de program, iar variantele cu gantere cer doar gantere.
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările nu au rulat.');process.exit(1);}
var ROOT=__dirname,SHOTS=process.env.SHOTS||'';
var pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var PROF={sex:'F',age:40,height:168,weight:70,experience:'incepator',equipment:'home_min',hasBara:false,days:3,goal:'fit',morningRoutine:false,name:'Test',emphasis:'echilibrat'};
var NOW='2026-12-14T18:00:00'; // luni

(async function(){
  var browser=await pw.chromium.launch();
  // o = {prof, hist: [[dd.mm.yyyy, exercițiu, repetări, kg, seturi]], swaps, lang, mode, w, h, gear}
  async function open(o){
    var ctx=await browser.newContext({viewport:{width:o.w||375,height:o.h||780},locale:'ro-RO',deviceScaleFactor:SHOTS?2:1,hasTouch:true,isMobile:true});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage();page.errs=[];
    page.on('pageerror',function(e){page.errs.push(e.message);});
    await page.clock.install({time:new Date(o.now||NOW)});
    await page.goto('http://app.local/privacy.html');
    await page.addScriptTag({url:'http://app.local/motor.js'});await page.addScriptTag({url:'http://app.local/generator.js'});
    await page.evaluate(function(a){
      localStorage.clear();if(a.nou){localStorage.setItem('app_lang',a.lang||'ro');localStorage.setItem('app_mode',a.mode||'light');return;}
      var prog=ProgramGenerator.generateProgram(a.prof),rows=[];
      (a.hist||[]).forEach(function(h){var m=h[0].split('.');for(var s=1;s<=(h[4]||3);s++)rows.push({date:h[0],day:'LUNI',type:'antrenament',exercise:h[1],set:s,reps:h[2],kg:h[3]||0,note:'',ts:+new Date(+m[2],m[1]-1,+m[0],18)});});
      localStorage.setItem('fitness_jurnal_v1',JSON.stringify({version:1,rows:rows}));
      localStorage.setItem('user_profile',JSON.stringify(Object.assign({bodySet:1},a.prof)));
      localStorage.setItem('custom_program',JSON.stringify(prog));
      localStorage.setItem('program_cycle_start',a.cyc||'2026-11-23');localStorage.setItem('first_tips','1');
      ['onboarding_done','installHintDismissed','kp_used'].forEach(function(k){localStorage.setItem(k,'1');});
      localStorage.setItem('ask_rate','0');localStorage.setItem('coach_tips','0');
      localStorage.setItem('app_lang',a.lang||'ro');localStorage.setItem('app_mode',a.mode||'light');
      if(a.swaps)localStorage.setItem('exercise_swaps',JSON.stringify(a.swaps));
      if(a.gear)localStorage.setItem('gear_load',JSON.stringify(a.gear));
    },Object.assign({},o,{prof:Object.assign({},PROF,o.prof||{})}));
    await page.goto('http://app.local/index.html');await ready(page);
    return page;
  }
  async function ready(page){await page.waitForFunction(function(){return typeof sessList==='function'&&typeof busySheet==='function'&&(document.querySelector('#azi-content .rb-say')||document.getElementById('onboarding').classList.contains('show'));});await page.clock.runFor(900);}
  async function shot(page,n){if(SHOTS){await page.waitForTimeout(550);await page.screenshot({path:path.join(SHOTS,n+'.png')});}}
  var sheet=function(page){return page.evaluate(function(){var s=document.getElementById('aziSheet');return s.classList.contains('show')?s.innerText.replace(/\s+/g,' ').trim():'';});};
  var plan=async function(page){await page.evaluate(function(){showTab('program');});await page.clock.runFor(300);return page.evaluate(function(){return document.getElementById('tab-program').innerText.replace(/\s+/g,' ');});};
  var azi=async function(page){await page.evaluate(function(){showTab('azi');renderToday();});await page.clock.runFor(300);return page.evaluate(function(){var s=document.querySelector('#azi-content .rb-say');return {say:s?s.innerText.trim():'',w:getProgramWeek(),k:schedule.map(function(x){return isTrainingExDay(x.exDay)?x.exDay:'-';}).join(),ex:sessList().map(function(e){return e.name+':'+(e.sets||'');})};});};
  var tapBtn=async function(page,rx){await page.evaluate(function(rx){var b=[].find.call(document.querySelectorAll('#aziSheet button,#tab-program button'),function(x){return x.offsetParent&&new RegExp(rx).test(x.innerText);});if(!b)throw new Error('lipsește '+rx);b.click();},rx);await page.clock.runFor(500);};
  var GEAR={bars:[{id:'mare',name:'Bara mare',kg:20}],handle:0,fixed:[4,6,8,10,12],plates:[20,10,5]};
  // istoric: săptămânile 1–3 din program, cu un exercițiu care ar crește azi
  var H=function(){var o=[];['23.11.2026','30.11.2026','07.12.2026'].forEach(function(d){[['Goblet squat',9,8],['Împins gantere bancă înclinată 30–45°',9,6],['Ramat gantere sprijinit pe bancă înclinată',9,8]].forEach(function(x){o.push([d,x[0],x[1],x[2]]);});});return o;};
  var at=async function(page,iso){await page.clock.setSystemTime(new Date(iso));await page.goto('http://app.local/index.html');await ready(page);};

  var go=function(page){return tapBtn(page,'^(Pornesc|Start|Păstrez)$');};
  var st=function(page){return page.evaluate(function(){return {b:localStorage.getItem('busy_plan'),w:Object.keys(getWeekPlans()).sort(),h:planHeld().sort()};});};
  var set=async function(page,k,v){await page.evaluate(function(a){chSet(a[0],a[1]);},[k,v]);await page.clock.runFor(200);return sheet(page);};
  var over=function(page){return page.evaluate(function(){var m=document.querySelector('#aziSheet .modal-content');return m.scrollWidth-m.clientWidth;});};

  // 1. Două antrenamente scurte, din Plan
  for(var o of [{},{w:320,h:568,lang:'en',mode:'dark'}]){
    var en=!!o.lang,p=await open(Object.assign({gear:GEAR,hist:H()},o)),t=await plan(p),a0=await azi(p);
    assert(en?/My schedule changed you're away, busy, or without your equipment/.test(t):/Mi s-a schimbat programul pleci, ai mult de lucru sau n-ai echipamentul/.test(t),'rândul din Plan',t.slice(0,700));
    await plan(p);await tapBtn(p,en?'^My schedule':'^Mi s-a schimbat');t=await sheet(p);
    assert(en?/^My schedule changed Tell me once\..* How long .* How many workouts you can do .* What you have at hand .* Workouts Monday, Friday Duration about 25 minutes, whole body .* waits for you at week 4 Full plan returns Monday, 28\.12 Start Why it's enough$/.test(t)&&!/[ăâîșț]/.test(t):/^Mi s-a schimbat programul Îmi spui o singură dată\..* Antrenamentele luni, vineri Durata cam 25 de minute, tot corpul Greutățile rămân cele de acum Planul te așteaptă la săptămâna 4 Planul întreg revine luni, 28\.12 Pornesc De ce ajunge$/.test(t),'foaia',t);
    await shot(p,en?'en-foaia':'1-foaia');assert(await over(p)<=0,'nimic în afara foii');
    await tapBtn(p,en?'^4 weeks':'^4 săptămâni');t=await sheet(p);assert(/11\.01/.test(t),'4 săptămâni: întreg din 11 ianuarie',t);
    await go(p);t=await plan(p);
    assert(en?/I changed my mind/i.test(t)&&/Short workouts, until 10\.01/.test(t)&&/short workouts, until Sunday, 10\.01/.test(t)&&!/scurte|până/.test(t):/Antrenamente scurte, până pe 10\.01\. Apoi revii singur la planul întreg/.test(t)&&/M-am răzgândit/.test(t)&&/antrenamente scurte, până duminică, 10\.01/.test(t)&&/Săptămâna asta nu se numără/.test(t),'Planul spune ce s-a schimbat',t.slice(0,1500));
    await shot(p,en?'en-plan':'2-plan');
    var a=await azi(p);assert(a.w===4&&a.k==='~scurt,-,-,-,~scurt,-,-','luni și vineri, scurt; tot săptămâna 4',a);
    assert(a.ex.length>=3&&a.ex.length<=4&&a.ex.every(function(x){return /:[123]$/.test(x);}),'cel mult 4 exerciții, cel mult 3 seturi',a.ex);
    assert(en?/^A short workout, with the same weights/.test(a.say):/^Antrenament scurt, cu aceleași greutăți/.test(a.say),'fraza de pe Azi',a.say);await shot(p,en?'en-azi':'3-azi');
    t=await p.evaluate(function(){return document.querySelector('#azi-content .rb-mem').innerText.replace(/\s+/g,' ');});assert(en?/Schedule changed short workouts, until/.test(t):/Program schimbat antrenamente scurte, până duminică, 10\.01/.test(t),'„Țin minte”',t);
    if(!en){
      t=await p.evaluate(function(){var e=sessList().filter(function(x){return x.name==='Goblet squat';})[0];openSession(sessList().indexOf(e));var l=document.querySelector('#sesiune-content .rb-lead').innerText.replace(/\s+/g,' ');sessWhy();return l+'|'+document.getElementById('aziSheet').innerText.replace(/\s+/g,' ');});
      assert(/^Azi: 3 seturi de 8 kg × 9 La fel ca data trecută\.\|.*Două antrenamente scurte pe săptămână: aceleași greutăți/.test(t),'ținta stă pe loc, cu motivul ei',t);await p.evaluate(function(){closeAziSheet(true);});await p.clock.runFor(300);
      await p.evaluate(function(){closeSession();wkSheet();});await p.clock.runFor(300);t=await sheet(p);assert(/Aceleași greutăți și repetări ca data trecută, în două/.test(t)&&/Tot două antrenamente scurte\. Planul te așteaptă\./.test(t),'foaia săptămânii',t);await p.evaluate(function(){closeAziSheet(true);});
      await plan(p);await p.evaluate(function(){planUndo();});await p.waitForTimeout(150);await p.waitForFunction(function(){return typeof schedule==='object'&&document.querySelector('#azi-content .rb-say');});
      a=await azi(p);assert(a.k===a0.k&&a.say===a0.say&&!(await p.evaluate(function(){return localStorage.getItem('busy_plan')||localStorage.getItem('week_plans');})),'„M-am răzgândit” pune totul la loc',a);
    }
    assert(!p.errs.length,'fără erori',p.errs);await p.context().close();
  }

  // 2. Cât ține și după ea: programul continuă de unde a rămas; exercițiile nu ies „pe loc”
  p=await open({gear:GEAR,hist:H()});
  await p.evaluate(function(){busySheet();busyStart();
    var s=loadStore();['14.12.2026','18.12.2026','21.12.2026','25.12.2026'].forEach(function(d){exercises['~scurt'].list.forEach(function(e){for(var i=1;i<=3;i++)s.rows.push({date:d,day:'LUNI',type:'antrenament',exercise:e.name,set:i,reps:9,kg:8,note:'',ts:1});});});saveStore(s);});
  await at(p,'2026-12-24T18:00:00');a=await azi(p);assert(a.w===4&&a.k==='~scurt,-,-,-,~scurt,-,-','a doua săptămână: la fel, tot 4',a);
  await at(p,'2026-12-28T18:00:00');a=await azi(p);assert(a.w===4&&!/scurt/.test(a.k),'după două săptămâni: singur la planul întreg, tot săptămâna 4',a);
  assert(/^Bine ai revenit la planul întreg\. Continuăm cu săptămâna 4\./.test(a.say),'fraza de întoarcere',a.say);
  t=await p.evaluate(function(){return {stk:weekStreakInfo().cur,stag:!!stagCandidate(),sh:!!shortCandidate(),r:getRecommendation('Goblet squat',4,4).action};});
  assert(t.stk>=2&&!t.stag&&!t.sh&&/add/.test(t.r),'seria ține, nimic „pe loc”, iar ținta crește din nou',t);
  t=await plan(p);assert(/Mi s-a schimbat programul pleci, ai mult/.test(t),'rândul din Plan e din nou liber');assert(!p.errs.length,'fără erori',p.errs);await p.context().close();

  // 3. „Revin de luni”: săptămâna asta rămâne scurtă, restul întregi; „Schimb ceva” pornește de la ce e ales
  p=await open({gear:GEAR,hist:H()});await p.evaluate(function(){busySheet();chSet('until','2027-02-07');busyStart();});await plan(p);await tapBtn(p,'^Mi s-a schimbat');t=await sheet(p);
  assert(/Ține până duminică, 07\.02\. Apoi revii singur la planul întreg\. Antrenamentele luni, vineri .*săptămâna 4 Schimb ceva Revin de luni la planul întreg/.test(t),'pornită: până când și cum o oprești',t);await shot(p,'5-pornita');
  await tapBtn(p,'^Schimb ceva');t=await set(p,'kit','bw');assert(/Exercițiile doar cu corpul/.test(t)&&/revine luni, 08\.02 Păstrez/.test(t),'schimbată: aceleași date',t);await go(p);
  a=await azi(p);assert(a.k==='~scurt~bw,-,-,-,~scurt~bw,-,-'&&a.say==='Antrenament scurt, doar cu corpul.'&&a.w===4,'scurte, doar cu corpul',a);
  await p.evaluate(function(){busySheet();});await p.clock.runFor(300);await tapBtn(p,'^Revin de luni');
  a=await azi(p);t=await st(p);assert(/scurt/.test(a.k)&&t.w.length===1&&JSON.parse(t.b).until==='2026-12-20','rămâne doar săptămâna asta',t);await p.context().close();

  // 4. În săptămâna ușoară pornește de lunea viitoare și se poate opri înainte
  p=await open({gear:GEAR,hist:H(),cyc:'2026-10-26'});await p.evaluate(function(){localStorage.setItem('plan_wait_from','2026-12-14');location.reload();});await p.waitForTimeout(200);await ready(p);
  assert((await azi(p)).w===8,'săptămâna 8');await p.evaluate(function(){busySheet();});t=await sheet(p);assert(/te așteaptă la săptămâna 1 Planul întreg revine luni, 04\.01/.test(t),'începe de luni',t);
  await p.evaluate(function(){busyStart();});a=await azi(p);assert(a.w===8&&!/scurt/.test(a.k)&&/ușoară/.test(a.say),'săptămâna ușoară rămâne',a);
  await p.evaluate(function(){busySheet();});t=await sheet(p);assert(/Pornește luni, 21\.12\. Ține până/.test(t)&&/Renunț la ea/.test(t),'se vede că vine',t);await tapBtn(p,'^Renunț la ea');
  assert(!(await p.evaluate(function(){return localStorage.getItem('busy_plan')||localStorage.getItem('week_plans');})),'renunțat: nimic rămas');
  // pauza în săptămâna ușoară ține loc de ea
  await p.evaluate(function(){busySheet();chSet('mode','none');chSet('from','2026-12-14');});t=await sheet(p);assert(/te așteaptă la săptămâna 1/.test(t),'pauza ține loc de săptămâna ușoară',t);await p.context().close();

  // 5. Din „Spune-i antrenorului”: fără echipament, doar azi; apoi doar cu gantere, o săptămână plecat
  p=await open({gear:GEAR,hist:H()});await p.evaluate(function(){openTellCoach();});await p.clock.runFor(300);t=await sheet(p);assert(/Mi s-a schimbat programul/.test(t)&&!/Nu am echipamentul/.test(t),'un singur rând',t);
  await tapBtn(p,'^Mi s-a schimbat');t=await sheet(p);assert(/Antrenamentul cel obișnuit Exercițiile doar cu corpul Planul întreg revine marți, 15\.12 Pornesc Înapoi$/.test(t),'doar azi, doar cu corpul',t);await shot(p,'6-doar-azi');
  await tapBtn(p,'^Înapoi');assert(/^Spune-i antrenorului/.test(await sheet(p)),'„Înapoi” duce în foaia dinainte');await tapBtn(p,'^Mi s-a schimbat');await go(p);
  a=await azi(p);t=await st(p);assert(a.k==='luni~bw,-,miercuri,-,vineri,-,-'&&a.say==='Azi lucrezi doar cu corpul. Restul rămâne la fel.'&&!t.h.length,'azi cu corpul, restul săptămânii întreg',[a,t]);
  t=await p.evaluate(function(){return sessList().filter(function(e){return rbNeedsEq(e.name);}).map(function(e){return e.name;});});assert(!t.length,'nimic cu echipament',t);
  await at(p,'2026-12-15T09:00:00');a=await azi(p);assert(!/corpul/.test(a.say),'a doua zi nimic',a.say);
  await p.evaluate(function(){busySheet();});await p.clock.runFor(300);t=await sheet(p);assert(!/Doar azi/.test(t),'marți n-ai antrenament: fără „Doar azi”',t);
  await set(p,'mode','full');t=await sheet(p);assert(/Alege ce se schimbă/.test(t)&&!/Pornesc/.test(t),'nimic ales: fără buton',t);
  await set(p,'from','2026-12-22');await set(p,'until','2026-12-29');t=await set(p,'kit','g');assert(/Exercițiile doar cu gantere/.test(t)&&/revine miercuri, 30\.12/.test(t),'plecat din 22 până în 29',t);await go(p);
  t=await plan(p);assert(/Antrenamente doar cu gantere, din 22\.12 până pe 29\.12\./.test(t),'Planul o spune',t.slice(0,500));
  await p.evaluate(function(){var s=loadStore();s.rows.push({date:'18.12.2026',day:'VINERI',type:'antrenament',exercise:'Goblet squat',set:1,reps:9,kg:8,note:'',ts:1});saveStore(s);});
  await at(p,'2026-12-23T18:00:00');a=await azi(p);assert(a.k==='luni,-,miercuri~gan,-,vineri~gan,-,-'&&a.say==='Azi lucrezi doar cu gantere. Restul rămâne la fel.','miercuri și vineri cu gantere',a);await shot(p,'7-gantere');
  t=await p.evaluate(function(){openSession(0);return document.querySelector('#sesiune-content').innerText.length>50;});assert(t,'exercițiul se deschide');
  await at(p,'2026-12-30T18:00:00');a=await azi(p);assert(!/~/.test(a.k.split(',').slice(2).join()),'apoi singur înapoi',a);assert(!p.errs.length,'fără erori',p.errs);await p.context().close();

  // 6. Pauză: fără antrenamente, fără „ziua sărită”, programul așteaptă; întoarcerea din timp
  p=await open({gear:GEAR,hist:H()});await p.evaluate(function(){localStorage.removeItem('coach_tips');busySheet();chSet('mode','none');});t=await sheet(p);assert(/O pauză de câteva săptămâni nu strică/.test(t)&&!/Ce ai la îndemână/.test(t),'cinstit',t);
  t=await set(p,'dur','4');t=await set(p,'until','2027-01-20');assert(/După vreo patru săptămâni/.test(t),'peste patru săptămâni: ce pierzi',t);await shot(p,'8-pauza');await set(p,'dur','2');await go(p);
  a=await azi(p);assert(a.k==='-,-,-,-,-,-,-'&&/^Pauză până duminică, 27\.12\. Planul te așteaptă\.$/.test(a.say),'Azi',a);await shot(p,'9-pauza-azi');
  await at(p,'2026-12-23T18:00:00');t=await p.evaluate(function(){return {m:!!missedCandidate(),c:document.querySelectorAll('#azi-content .note').length,w:getProgramWeek()};});assert(!t.m&&!t.c&&t.w===4,'fără „ai sărit” și fără alte propuneri, tot săptămâna 4',t);
  await p.evaluate(function(){busySheet();});await p.clock.runFor(300);await tapBtn(p,'^Revin la planul întreg');a=await azi(p);t=await st(p);
  assert(a.k==='-,-,miercuri,-,vineri,-,-'&&a.w===4&&JSON.parse(t.b).until==='2026-12-22','miercuri te-ai întors: miercuri și vineri revin',[a,t]);
  assert(!p.errs.length,'fără erori',p.errs);await p.context().close();

  // 7. Program doar cu corpul: fără „Ce ai la îndemână”; datele greșite nu trec
  p=await open({prof:{equipment:'bodyweight'}});await p.evaluate(function(){busySheet();});t=await sheet(p);assert(!/Ce ai la îndemână/.test(t)&&/Repetările rămân/.test(t),'fără greutăți',t);
  t=await p.evaluate(function(){chSet('until','2020-01-01');var a=_ch.from+_ch.until;chSet('from','');chSet('until','2028-01-01');return [a,_ch.from,_ch.until];});assert(t[0]==='2026-12-142026-12-14'&&t[2]==='2027-02-07','cel mult opt săptămâni, niciodată în urmă',t);await p.context().close();

  // 8. Cazurile găsite la verificare
  var wk=function(page){return page.evaluate(function(){return weekScheduleRaw(thisMondayIso()).map(function(x){return isTrainingExDay(x.exDay)?x.exDay:'-';}).join();});};
  var done=function(page,d,k){return page.evaluate(function(a){var s=loadStore();exercises[a[1]].list.forEach(function(e){for(var i=1;i<=2;i++)s.rows.push({date:a[0],day:'LUNI',type:'antrenament',exercise:e.name,set:i,reps:9,kg:8,note:'',ts:1});});saveStore(s);},[d,k]);};
  // doar azi, unul scurt; a doua zi totul e la loc
  p=await open({gear:GEAR,hist:H()});await p.evaluate(function(){busySheet();chSet('dur','azi');});t=await sheet(p);assert(/Antrenamentul luni Durata cam 25/.test(t)&&/revine marți, 15\.12 Pornesc$/.test(t),'doar azi: unul scurt',t);await go(p);assert(await wk(p)==='~scurt,-,miercuri,-,vineri,-,-','azi scurt, restul întreg',await wk(p));
  // cel scurt nu ține loc de antrenament întreg: după „Schimb ceva”, săptămâna tot așteaptă
  await p.evaluate(function(){planUndo();});await p.waitForTimeout(150);await ready(p);await p.evaluate(function(){busySheet();busyStart();});await done(p,'14.12.2026','~scurt');await at(p,'2026-12-15T18:00:00');
  await p.evaluate(function(){busySheet();chEdit();chSet('kit','bw');busyStart();});await at(p,'2026-12-28T18:00:00');a=await azi(p);assert(a.w===4,'tot săptămâna 4 după ce ai schimbat ceva pe la jumătate',a);await p.context().close();
  // săptămâna 8 în perioadă: ușoară o singură dată
  p=await open({gear:GEAR,hist:H(),cyc:'2026-11-02'});await p.evaluate(function(){localStorage.setItem('plan_wait_from','2026-12-14');location.reload();});await p.waitForTimeout(200);await ready(p);
  await p.evaluate(function(){busySheet();chSet('dur','4');});t=await sheet(p);assert((await azi(p)).w===7&&/te așteaptă la săptămâna 7/.test(t),'pornită în săptămâna 7: așteaptă la 7',t);await p.evaluate(function(){closeAziSheet(true);busySheet();chSet('from','2026-12-21');chSet('until','2027-01-17');});t=await sheet(p);assert(/te așteaptă la săptămâna 1/.test(t),'pornită din săptămâna 8: apoi ciclul nou',t);await go(p);await done(p,'14.12.2026','luni');
  await at(p,'2026-12-21T18:00:00');t=await p.evaluate(function(){return [getProgramWeek(),deloadNow(),schedule[0].exDay].join();});assert(t==='8,true,~scurt','săptămâna ușoară, cu antrenamente scurte',t);
  await at(p,'2026-12-28T18:00:00');t=await p.evaluate(function(){return [getProgramWeek(),deloadNow(),schedule[0].exDay].join();});assert(t==='1,false,~scurt','nu se repetă',t);await at(p,'2027-01-18T18:00:00');assert((await azi(p)).w===1,'după ea: săptămâna 1');await p.context().close();
  // săptămâna aranjată de om înainte se întoarce așa cum era; mutată în timpul perioadei, rămâne cu gantere
  p=await open({gear:GEAR,hist:H()});await p.evaluate(function(){planSt.week=5;planOpenZile();[[0,0],[1,1]].forEach(function(x){planZiSet(x[0],x[1]);});planZileSave();});
  var mine=await p.evaluate(function(){return JSON.stringify(weekPlanOf('2026-12-21').days);});await p.evaluate(function(){busySheet();chSet('mode','full');chSet('kit','g');busyStart();});
  t=await p.evaluate(function(){return weekPlanOf('2026-12-21').days.map(function(x){return Analytics.weekDayKey(x)||'-';}).join();});assert(/^-,\w+~gan,/.test(t),'peste săptămâna aranjată de om',t);
  await p.evaluate(function(){planSt.week=4;planOpenZile();planZiSet(2,0);planZiSet(3,1);planZileSave();});t=await wk(p);assert(/^luni~gan,-,-,miercuri~gan,vineri~gan/.test(t),'miercuri mutat joi: tot cu gantere',t);
  t=await p.evaluate(function(){wkSheet();return document.getElementById('aziSheet').innerText.replace(/\s+/g,' ');});assert(!/două antrenamente scurte/i.test(t),'foaia săptămânii nu vorbește de scurte',t);await p.evaluate(function(){closeAziSheet(true);busySheet();});await p.clock.runFor(300);await tapBtn(p,'^Revin la planul întreg');
  t=await p.evaluate(function(){return JSON.stringify(weekPlanOf('2026-12-21').days);});assert(t===mine,'săptămâna aranjată de om s-a întors',[t,mine]);assert(await wk(p)==='luni,-,miercuri,-,vineri,-,-','și cea de acum',await wk(p));
  // altă dată deschisă pe Azi: foaia și Planul vorbesc de azi
  await p.evaluate(function(){busySheet();busyStart();setWorkoutDate('2026-12-09');});t=await p.evaluate(function(){busySheet();return document.getElementById('aziSheet').innerText.replace(/\s+/g,' ')+'|'+busyRowSub().replace(/<[^>]+>/g,'');});assert(/Ține până duminică, 27\.12/.test(t)&&/\|antrenamente scurte, până/.test(t),'altă dată pe Azi',t);assert(!p.errs.length,'fără erori',p.errs);await p.context().close();
  // doar cu corpul: fără „aceleași greutăți”, repetările cresc ca de obicei
  p=await open({gear:GEAR,hist:H()});await p.evaluate(function(){busySheet();chSet('kit','bw');});t=await sheet(p);assert(/Cât ajută/.test(t)&&!/De ce ajunge/.test(t),'fără greutăți: spus cinstit',t);await go(p);t=await p.evaluate(function(){wkSheet();return [!!busyHold(),document.getElementById('aziSheet').innerText.replace(/\s+/g,' '),aziWhyHtml(aziCtx()).replace(/<[^>]+>/g,''),planWeekNote(thisMondayIso(),4)].join('|');});assert(/^false\|/.test(t)&&/Oprește-te când mai poți două sau trei/.test(t)&&/lucrezi doar cu corpul, iar planul/.test(t)&&/de tot corpul, doar cu corpul/.test(t)&&!/aceleași greutăți/i.test(t),'nicăieri „aceleași greutăți”',t);await p.context().close();

  // a doua verificare: întoarcerea din timp în săptămâna 8, „Schimb ceva” duminica, zilele cu corpul nu ajung „întregi” după două schimbări
  p=await open({gear:GEAR,hist:H(),cyc:'2026-10-26'});await p.evaluate(function(){localStorage.setItem('plan_wait_from','2026-12-14');location.reload();});await p.waitForTimeout(200);await ready(p);
  await p.evaluate(function(){busySheet();chSet('mode','none');chSet('from','2026-12-14');chSet('until','2026-12-20');busyStart();wkSheet();});t=await sheet(p);assert(/Pauză\. Planul te așteaptă/.test(t),'pauză în săptămâna ușoară: foaia o spune',t);
  await at(p,'2026-12-19T18:00:00');await p.evaluate(function(){closeAziSheet(true);busySheet();busyStop();});await at(p,'2026-12-21T18:00:00');assert((await azi(p)).w===1,'întors sâmbătă: săptămâna ușoară nu se repetă');await p.context().close();
  p=await open({gear:GEAR,hist:H()});await p.evaluate(function(){busySheet();chSet('mode','none');busyStart();});await at(p,'2026-12-20T18:00:00');
  await p.evaluate(function(){busySheet();chEdit();chSet('until','2027-01-03');});t=await sheet(p);assert(/te așteaptă la săptămâna 4/.test(t),'prelungită duminică: tot la 4',t);await go(p);await at(p,'2027-01-04T18:00:00');assert((await azi(p)).w===4,'și chiar la 4');await p.context().close();
  p=await open({gear:GEAR,hist:H()});await p.evaluate(function(){busySheet();chSet('mode','full');chSet('kit','bw');busyStart();});await done(p,'14.12.2026','luni~bw');await done(p,'16.12.2026','miercuri~bw');await at(p,'2026-12-17T18:00:00');
  for(var u2 of ['2027-01-03','2026-12-27'])await p.evaluate(function(u){busySheet();chEdit();chSet('until',u);busyStart();},u2);
  await at(p,'2026-12-28T18:00:00');assert((await azi(p)).w===4,'doar cu corpul, schimbată de două ori: tot săptămâna 4');await p.context().close();
  // mutată de om după ce perioada s-a încheiat: a lui rămâne
  p=await open({gear:GEAR,hist:H()});await p.evaluate(function(){busySheet();chSet('mode','none');chSet('until','2026-12-15');busyStart();});await at(p,'2026-12-16T09:00:00');
  await p.evaluate(function(){planSt.week=4;planOpenZile();planZiSet(4,0);planZiSet(5,1);planZileSave();busySheet();chSet('mode','none');chSet('from','2027-01-11');chSet('until','2027-01-17');busyStart();});t=await wk(p);assert(/^-,-,miercuri,-,-,vineri,-$/.test(t),'vineri mutat sâmbătă rămâne așa',t);await p.context().close();
  // la fel când a mutat-o cât ținea încă
  p=await open({gear:GEAR,hist:H()});await p.evaluate(function(){busySheet();chSet('mode','none');chSet('until','2026-12-15');busyStart();planSt.week=4;planOpenZile();planZiSet(4,0);planZiSet(5,1);planZileSave();});t=await wk(p);await at(p,'2026-12-16T09:00:00');
  await p.evaluate(function(){busySheet();chSet('mode','none');chSet('from','2027-01-11');chSet('until','2027-01-17');busyStart();});assert(await wk(p)===t&&/,-,\w+,-$/.test(t),'și mutată în timpul pauzei',[t,await wk(p)]);await p.context().close();

  // 9. PAZA: pe toate felurile de program, două antrenamente scurte trec măsura de sănătate
  p=await open({});
  t=await p.evaluate(function(){
    var bad=[],n=0,keep=exercises;
    ['incepator','intermediar'].forEach(function(xp){[['bodyweight',false],['home_min',false],['home_min',true],['gym',true]].forEach(function(q){ProgramGenerator.allowedDays(q[0]).forEach(function(d){[[30,'M'],[66,'F']].forEach(function(g){['','30'].forEach(function(w){
      var pr=ProgramGenerator.generateProgram({sex:g[1],age:g[0],height:170,weight:70,experience:xp,equipment:q[0],hasBara:q[1],days:d,goal:'fit',emphasis:'echilibrat',morningRoutine:false});
      if(w)localStorage.setItem('workout_time',w);else localStorage.removeItem('workout_time');
      exercises=pr.exercises;synthKeys.forEach(function(k){delete exercises[k];});buildSynthWorkouts();n++;
      var s=exercises['~scurt'],F={},sets=0;
      if(!s){bad.push([xp,q[0],d,'lipsește'].join('/'));return;}
      s.list.forEach(function(e){var db=exDbOf(e.name),f=volFamilyOf(e.name);sets+=+e.sets;if(volBigOf(e.name))F[f]=(F[f]||0)+2*e.sets;});
      Object.keys(pr.exercises).concat('~scurt').forEach(function(k){var g=exercises[k+'~gan'];if(!g)return;g.list.forEach(function(e){var d=exDbOf(e.name);if(isRIRRelevant(e.name)&&d&&!rbGanOk(d))bad.push('gantere: '+e.name);});if(g.list.length>exercises[k].list.length||new Set(g.list.map(function(e){return e.name;})).size!==g.list.length)bad.push('gantere: '+k);});
      if(s.list.length>4||sets>12||!(F.impins>=4||F.push>=4)||!(F.tras>=4||F.pull>=4)||!(F.picioare>=4||F.legs>=4))bad.push([xp,q[0],q[1],d,g[0],w,JSON.stringify(F),s.list.map(function(e){return e.name;}).join(';')].join('/'));
    });});});});});
    exercises=keep;return {n:n,bad:bad.slice(0,4),nb:bad.length};});
  assert(!t.nb,'două zile, cel puțin 4 seturi la împins, la tras și la picioare, pe '+t.n+' de programe',t);await p.context().close();
  await browser.close();
  console.log('══════ REZULTAT: '+pass+' PASS · '+fail+' FAIL ══════');process.exit(fail?1:0);
})().catch(function(e){console.log(e);process.exit(1);});
