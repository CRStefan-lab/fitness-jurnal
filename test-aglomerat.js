// Verificările „Perioadă aglomerată” (v225) — rulează aplicația adevărată (index.html) într-un browser fără ecran.
//   node test-aglomerat.js        (Playwright cu Chromium; SHOTS=dosar salvează capturi)
// Din Plan: 2 / 4 / 8 săptămâni cu două antrenamente scurte; țintele stau pe loc, programul așteaptă la săptămâna lui, se termină
// singură, „Revin de luni”, „M-am răzgândit”; PAZA: antrenamentele scurte trec măsura de sănătate pe toate felurile de program.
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

  // 1. Pornirea, din Plan
  for(var o of [{},{w:320,h:568,lang:'en',mode:'dark'}]){
    var en=!!o.lang,p=await open(Object.assign({gear:GEAR,hist:H()},o)),t=await plan(p),a0=await azi(p);
    assert(en?/Busy period two short workouts, while life is busy/.test(t):/Perioadă aglomerată două antrenamente scurte, cât ai multe pe cap/.test(t),'rândul din Plan',t.slice(0,700));
    await plan(p);await tapBtn(p,en?'^Busy period':'^Perioadă aglomerată');t=await sheet(p);
    assert(en?/^Busy period .* waits for you at week 4 For how long 2 weeks 4 weeks 8 weeks Starts now and lasts until Sunday, 27\.12\. Usually Monday, Friday\. Start Why it's enough$/.test(t)&&!/[ăâîșț]/.test(t):/te așteaptă la săptămâna 4 Pentru cât timp 2 săptămâni 4 săptămâni 8 săptămâni Începe acum și ține până duminică, 27\.12\. De obicei luni, vineri\. Pornesc De ce ajunge$/.test(t),'foaia',t);
    await shot(p,en?'en-foaia':'1-foaia');
    var f=await p.evaluate(function(){var m=document.querySelector('#aziSheet .modal-content');return m.scrollWidth-m.clientWidth;});assert(f<=0,'nimic în afara foii',f);
    await tapBtn(p,en?'^4 weeks':'^4 săptămâni');t=await sheet(p);assert(/10\.01/.test(t),'4 săptămâni: până pe 10 ianuarie',t);
    await tapBtn(p,en?'^Start$':'^Pornesc$');t=await plan(p);
    assert(en?/I changed my mind/i.test(t)&&/two short workouts, until Sunday, 10\.01/.test(t)&&!/Perioad|scurte/.test(t):/M-am răzgândit/.test(t)&&/două antrenamente scurte, până duminică, 10\.01/.test(t)&&/Săptămâna asta nu se numără/.test(t),'Planul spune ce s-a schimbat',t.slice(0,1500));
    await shot(p,en?'en-plan':'2-plan');
    var a=await azi(p);assert(a.w===4&&a.k==='~scurt,-,-,-,~scurt,-,-','luni și vineri, scurt; tot săptămâna 4',a);
    assert(a.ex.length>=3&&a.ex.length<=4&&a.ex.every(function(x){return /:[123]$/.test(x);}),'cel mult 4 exerciții, cel mult 3 seturi',a.ex);
    assert(en?/^Busy period: a short workout, with the same weights/.test(a.say):/^Perioadă aglomerată: antrenament scurt, cu aceleași greutăți/.test(a.say),'fraza de pe Azi',a.say);await shot(p,en?'en-azi':'3-azi');
    if(!en){
      t=await p.evaluate(function(){var e=sessList().filter(function(x){return x.name==='Goblet squat';})[0];openSession(sessList().indexOf(e));var l=document.querySelector('#sesiune-content .rb-lead').innerText.replace(/\s+/g,' ');sessWhy();return l+'|'+document.getElementById('aziSheet').innerText.replace(/\s+/g,' ');});
      assert(/^Azi: 3 seturi de 8 kg × 9 La fel ca data trecută\.\|.*Perioadă aglomerată: aceleași greutăți/.test(t),'ținta stă pe loc, cu motivul ei',t);await p.evaluate(function(){closeAziSheet(true);});await p.clock.runFor(300);await shot(p,'4-tinta');
      await p.evaluate(function(){closeSession();wkSheet();});await p.clock.runFor(300);t=await sheet(p);assert(/Aceleași greutăți și repetări ca data trecută, în două/.test(t)&&/Tot două antrenamente scurte\. Programul te așteaptă la săptămâna 4/.test(t),'foaia săptămânii',t);await p.evaluate(function(){closeAziSheet(true);});
      // „M-am răzgândit”
      await plan(p);await p.evaluate(function(){planUndo();});await p.waitForTimeout(150);await p.waitForFunction(function(){return typeof schedule==='object'&&document.querySelector('#azi-content .rb-say');});
      a=await azi(p);assert(a.k===a0.k&&a.say===a0.say&&!(await p.evaluate(function(){return localStorage.getItem('busy_plan')||localStorage.getItem('week_plans');})),'„M-am răzgândit” pune totul la loc',a);
    }
    assert(!p.errs.length,'fără erori',p.errs);await p.context().close();
  }

  // 2. Cât ține și după ea: programul continuă de unde a rămas; exercițiile nu ies „pe loc”
  p=await open({gear:GEAR,hist:H()});
  await p.evaluate(function(){_bsW=2;busyStart();
    // antrenamentele scurte făcute, cu aceleași greutăți
    var s=loadStore();['14.12.2026','18.12.2026','21.12.2026','25.12.2026'].forEach(function(d){exercises['~scurt'].list.forEach(function(e){for(var i=1;i<=3;i++)s.rows.push({date:d,day:'LUNI',type:'antrenament',exercise:e.name,set:i,reps:9,kg:8,note:'',ts:1});});});saveStore(s);});
  await at(p,'2026-12-24T18:00:00');a=await azi(p);assert(a.w===4&&a.k==='~scurt,-,-,-,~scurt,-,-','a doua săptămână: la fel, tot 4',a);
  await at(p,'2026-12-28T18:00:00');a=await azi(p);assert(a.w===4&&!/scurt/.test(a.k),'după două săptămâni: singur la planul întreg, tot săptămâna 4',a);
  assert(/^Perioada aglomerată s-a încheiat\. Continuăm cu săptămâna 4\./.test(a.say),'fraza de întoarcere',a.say);
  t=await p.evaluate(function(){return {stk:weekStreakInfo().cur,stag:!!stagCandidate(),sh:!!shortCandidate(),r:getRecommendation('Goblet squat',4,4).action};});
  assert(t.stk>=2&&!t.stag&&!t.sh&&/add/.test(t.r),'seria ține, nimic „pe loc”, iar ținta crește din nou',t);
  t=await plan(p);assert(/Perioadă aglomerată două antrenamente scurte, cât ai multe pe cap/.test(t),'rândul din Plan e din nou liber');assert(!p.errs.length,'fără erori',p.errs);await p.context().close();

  // 3. „Revin de luni”: săptămâna asta rămâne scurtă, restul întregi
  p=await open({gear:GEAR,hist:H()});await p.evaluate(function(){_bsW=8;busyStart();});await plan(p);await tapBtn(p,'^Perioadă aglomerată');t=await sheet(p);
  assert(/Ține până duminică, 07\.02\. Apoi revii singur la planul întreg\. Revin de luni la planul întreg/.test(t),'pornită: până când și cum o oprești',t);await shot(p,'5-pornita');await tapBtn(p,'^Revin de luni');
  a=await azi(p);t=await p.evaluate(function(){return {n:Object.keys(getWeekPlans()).length,b:busyGet()};});assert(/scurt/.test(a.k)&&t.n===1&&t.b.until==='2026-12-20','rămâne doar săptămâna asta',t);await p.context().close();

  // 4. În săptămâna ușoară pornește de lunea viitoare și se poate opri înainte
  p=await open({gear:GEAR,hist:H(),cyc:'2026-10-26'});await p.evaluate(function(){localStorage.setItem('plan_wait_from','2026-12-14');location.reload();});await p.waitForTimeout(200);await ready(p);
  assert((await azi(p)).w===8,'săptămâna 8');await p.evaluate(function(){busySheet();});t=await sheet(p);assert(/te așteaptă la săptămâna 1/.test(t)&&/Începe de luni și ține până duminică, 03\.01/.test(t),'începe de luni',t);
  await p.evaluate(function(){busyStart();});a=await azi(p);assert(a.w===8&&!/scurt/.test(a.k)&&!/aglomerat/.test(a.say),'săptămâna ușoară rămâne',a);
  await p.evaluate(function(){busySheet();});t=await sheet(p);assert(/Pornește luni, 21\.12\. Ține până/.test(t)&&/Renunț la ea/.test(t),'se vede că vine',t);await tapBtn(p,'^Renunț la ea');
  assert(!(await p.evaluate(function(){return localStorage.getItem('busy_plan')||localStorage.getItem('week_plans');})),'renunțat: nimic rămas');await p.context().close();

  // 5. PAZA: pe toate felurile de program, două antrenamente scurte trec măsura de sănătate
  p=await open({});
  t=await p.evaluate(function(){
    var bad=[],n=0,keep=exercises;
    ['incepator','intermediar'].forEach(function(xp){[['bodyweight',false],['home_min',false],['home_min',true],['gym',true]].forEach(function(q){ProgramGenerator.allowedDays(q[0]).forEach(function(d){[[30,'M'],[66,'F']].forEach(function(g){['','30'].forEach(function(w){
      var pr=ProgramGenerator.generateProgram({sex:g[1],age:g[0],height:170,weight:70,experience:xp,equipment:q[0],hasBara:q[1],days:d,goal:'fit',emphasis:'echilibrat',morningRoutine:false});
      if(w)localStorage.setItem('workout_time',w);else localStorage.removeItem('workout_time');
      exercises=pr.exercises;delete exercises['~scurt'];buildSynthWorkouts();n++;
      var s=exercises['~scurt'],F={},sets=0;
      if(!s){bad.push([xp,q[0],d,'lipsește'].join('/'));return;}
      s.list.forEach(function(e){var db=exDbOf(e.name),f=volFamilyOf(e.name);sets+=+e.sets;if(volBigOf(e.name))F[f]=(F[f]||0)+2*e.sets;});
      if(s.list.length>4||sets>12||!(F.impins>=4||F.push>=4)||!(F.tras>=4||F.pull>=4)||!(F.picioare>=4||F.legs>=4))bad.push([xp,q[0],q[1],d,g[0],w,JSON.stringify(F),s.list.map(function(e){return e.name;}).join(';')].join('/'));
    });});});});});
    exercises=keep;return {n:n,bad:bad.slice(0,4),nb:bad.length};});
  assert(!t.nb,'două zile, cel puțin 4 seturi la împins, la tras și la picioare, pe '+t.n+' de programe',t);await p.context().close();
  await browser.close();
  console.log('══════ REZULTAT: '+pass+' PASS · '+fail+' FAIL ══════');process.exit(fail?1:0);
})().catch(function(e){console.log(e);process.exit(1);});
