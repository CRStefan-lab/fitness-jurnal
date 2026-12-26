// Verificările v236 (ownerul, 26 dec 2026: „să îi sugerăm noi pe baza obiectivelor care ar fi științific optim numărul de zile, iar dacă el
// poate mai puține, să ajustăm pe mai puțin, dar dacă poate mai multe, să-i spunem că nu este optim științific”). Ce se păzește:
//   - prima pornire: întâi nivelul, apoi zilele; zilele recomandate vin bifate, cu motivul lor după obiectiv; ce alege omul rămâne;
//   - mai puține: merge și îi spune ce înseamnă; mai multe: merge, dar îi spune că nu e mai bine și „Las 3 zile” le reface;
//   - Plan → Obiectiv: întreabă de zile doar când noul obiectiv o cere; „Trec pe 4 zile”, „Rămân la 3 zile”, „M-am răzgândit”;
//   - Plan → Zilele mele → De acum încolo: aceeași vorbă; cu instructor, nicio recomandare; ro + en, 320×568–375×740.
//   node test-zile-obiectiv.js        (Playwright cu Chromium; SHOTS=dosar salvează și capturi)
var fs=require('fs'),path=require('path'),G=require('./generator.js');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările nu au rulat.');process.exit(1);}
var ROOT=__dirname,pass=0,fail=0,SHOTS=process.env.SHOTS||'';
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
(async function(){
  var browser=await pw.chromium.launch();
  async function open(o){
    var ctx=await browser.newContext({viewport:{width:o.w||375,height:o.h||740},locale:'ro-RO',timezoneId:'Europe/Bucharest',isMobile:true,hasTouch:true,reducedMotion:'reduce'});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var ls={app_lang:o.lang||'ro',app_mode:o.dark?'dark':'light',installHintDismissed:'1'};
    if(o.days){
      var prof={sex:'M',age:35,height:178,weight:80,experience:o.exp,equipment:'gym',days:o.days.length,goal:o.goal,emphasis:'echilibrat',morningRoutine:false};
      Object.assign(ls,{onboarding_done:'1',custom_program:JSON.stringify(G.generateProgram(prof)),user_profile:JSON.stringify(Object.assign({bodySet:1},prof)),training_days:JSON.stringify({days:o.days,ts:1}),program_cycle_start:'2026-12-21'},o.ls||{});
    }
    await ctx.addInitScript(function(a){if(!localStorage.getItem('pus')){localStorage.setItem('pus','1');Object.keys(a).forEach(function(k){localStorage.setItem(k,a[k]);});}},ls);
    var p=await ctx.newPage();p.errs=[];p.on('pageerror',function(e){p.errs.push(e.message);});
    await p.clock.install({time:new Date('2026-12-23T18:00:00+02:00')});
    await p.goto('http://app.local/index.html');await p.waitForFunction(function(){return typeof planGoalSheet==='function'&&document.readyState==='complete';});await p.clock.runFor(1500);
    p.t=async function(sel){await p.clock.runFor(400);await p.waitForTimeout(60);return p.evaluate(function(s){return document.querySelector(s).innerText.replace(/\s+/g,' ');},sel);};
    p.shot=async function(n){if(SHOTS){fs.mkdirSync(SHOTS,{recursive:true});await p.clock.runFor(400);await p.screenshot({path:path.join(SHOTS,n+'.png')});}};
    p.gata=async function(){assert(!p.errs.length,'fără erori',p.errs);await ctx.close();};
    return p;
  }
  var days=function(p){return p.evaluate(function(){return obDayList().join();});},OB='#wizardContent';
  async function first(o,goal,exp){var p=await open(o);await p.evaluate(function(a){obNext();obSet('goal',a[0]);obSet('gear','gym');obNext();},[goal,exp]);return p;}
  var RO=/[ăâîșț]|zile|pentru/i,p,t;

  // ── prima pornire, începător, formă și sănătate ──
  p=await first({},'fit');t=await p.t(OB);
  assert(/3 din 6/.test(t)&&/Ai mai făcut antrenamente/.test(t),'întâi nivelul',t);
  await p.evaluate(function(){obSet('exp','incepator');});t=await p.t(OB);assert(/4 din 6/.test(t)&&/E ceva ce nu poți face\?/.test(t),'apoi ce nu poate face',t);
  await p.evaluate(function(){obNext();});t=await p.t(OB);
  assert(/5 din 6/.test(t)&&/În ce zile poți\? Îți recomand 3 zile pe săptămână\. Două sunt minimul pentru sănătate \(OMS 2020\)/.test(t)&&/Exact cât îți recomand/.test(t),'recomandarea cu motivul ei',t);
  assert(await days(p)==='0,2,4','luni, miercuri, vineri sunt bifate');await p.shot('1-recomandarea');
  await p.evaluate(function(){obDay(2);});t=await p.t(OB);assert(/Două zile.*E minimul recomandat de OMS și e destul/.test(t)&&!/Las 3 zile/.test(t),'mai puține: merge',t);
  await p.evaluate(function(){obDay(0);});t=await p.t(OB);assert(/Alege măcar două zile: e minimul pentru sănătate/.test(t),'o zi: prea puțin',t);
  await p.evaluate(function(){[0,1,2,3,5].forEach(obDay);});t=await p.t(OB);
  assert(await days(p)==='0,1,2,3,4,5'&&/Șase zile.*Poți, dar după studii nu e mai bine: peste trei zile.*te ajută mai mult mersul/.test(t),'șase zile: nu e mai bine',t);
  assert(await p.evaluate(function(){return !document.querySelector('#wizardContent .rb-primary').disabled;}),'dar omul poate merge mai departe');await p.shot('2-sase-zile');
  // „Înapoi” și din nou: ce a ales omul rămâne
  await p.evaluate(function(){obBack();obBack();obSet('exp','incepator');obNext();});assert(await days(p)==='0,1,2,3,4,5','alegerea lui rămâne la întoarcere');
  await p.evaluate(function(){obDay(6);});t=await p.t(OB);assert(/Cel mult șase zile/.test(t)&&/Las 3 zile/.test(t),'șapte zile: nu, cu ieșirea la vedere',t);
  await p.evaluate(function(){[].filter.call(document.querySelectorAll('#wizardContent .rb-textbtn'),function(b){return /Las 3/.test(b.innerText);})[0].click();});
  assert(await days(p)==='0,2,4','„Las 3 zile” lasă luni, miercuri, vineri',await days(p));
  await p.evaluate(function(){obNext();obSet('time',0);});t=await p.t(OB);assert(/Gata\..*3 zile pe săptămână/.test(t),'planul pe 3 zile',t);await p.gata();

  // ── masă musculară: 3 la început, 4 după; alegerea nivelului schimbă zilele propuse cât omul nu le-a atins ──
  p=await first({},'masa');await p.evaluate(function(){obSet('exp','intermediar');obNext();});t=await p.t(OB);
  assert(/Îți recomand 4 zile.*10 seturi pe săptămână/.test(t)&&await days(p)==='0,1,3,4','intermediar, masă: 4 zile',t);await p.shot('3-masa');
  await p.evaluate(function(){obDay(1);});t=await p.t(OB);assert(/mușchii mari primesc destul, doar că antrenamentele sunt mai lungi/.test(t),'masă cu 3 zile: e bine și așa, cu ce pierzi',t);
  await p.evaluate(function(){obDay(0);});t=await p.t(OB);assert(/Crești și așa, doar ceva mai încet/.test(t),'masă cu 2 zile: mai încet',t);await p.gata();
  p=await first({},'masa');await p.evaluate(function(){obSet('exp','intermediar');obNext();obBack();obBack();obSet('exp','incepator');obNext();});t=await p.t(OB);assert(/Îți recomand 3 zile/.test(t)&&await days(p)==='0,2,4','începător, masă: 3 zile',t);await p.gata();

  // ── Plan → Obiectiv ──
  var goal=function(p,g){return p.evaluate(function(g){showTab('program');planGoalSheet();planSetGoal(g);},g);},SH='#aziSheet';
  var st=function(p){return p.evaluate(function(){return {g:nutGoal(),n:dayPlanCount(),d:getPermPlan().days.join(),pg:JSON.parse(localStorage.custom_program).meta.goal,sheet:document.getElementById('aziSheet').classList.contains('show')};});};
  var tap=async function(p,rx,load){await p.evaluate(function(r){[].filter.call(document.querySelectorAll('#aziSheet button, #tab-program button, .rb-undo'),function(b){return new RegExp(r).test(b.innerText);})[0].click();},rx);if(load){await p.waitForTimeout(500);await p.waitForFunction(function(){return typeof planGoalSheet==='function'&&document.readyState==='complete';});}await p.clock.runFor(1200);};
  p=await open({days:[0,3],exp:'intermediar',goal:'fit'});await goal(p,'masa');t=await p.t(SH);
  assert(/Câte zile pe săptămână\?.*Îți recomand 4 zile.*Trec pe 4 zile recomandat · luni, marți, joi, sâmbătă Rămân la 2 zile crești și așa, doar ceva mai încet/.test(t),'masă: propune 4',t);
  assert((await st(p)).g==='fit','până alegi, nimic nu se schimbă');await p.shot('4-obiectiv-masa');
  await tap(p,'Trec pe 4',1);var s=await st(p);assert(s.g==='masa'&&s.pg==='masa'&&s.n===4&&s.d==='0,1,3,5','obiectivul și zilele s-au schimbat',s);
  t=await p.t('body');assert(/Obiectiv nou: masă musculară\. Plan refăcut pe 4 zile/.test(t),'Planul spune ce s-a schimbat');
  await tap(p,'răzgândit',1);s=await st(p);assert(s.g==='fit'&&s.n===2&&s.d==='0,3','„M-am răzgândit” întoarce tot',s);
  await goal(p,'masa');await tap(p,'Rămân la 2',1);s=await st(p);assert(s.g==='masa'&&s.n===2,'„Rămân” schimbă doar obiectivul',s);await p.gata();
  p=await open({days:[0,2,4],exp:'incepator',goal:'fit'});await p.evaluate(function(){showTab('program');planGoalSheet();planSetGoal('slabit');});await p.waitForTimeout(500);await p.waitForFunction(function(){return typeof nutGoal==='function'&&document.readyState==='complete';});s=await st(p);
  assert(s.g==='slabit'&&s.n===3&&!s.sheet,'zilele se potrivesc: nicio întrebare',s);await p.gata();
  p=await open({days:[0,1,2,3,4,5],exp:'incepator',goal:'masa'});await goal(p,'fit');t=await p.t(SH);assert(/Trec pe 3 zile recomandat · luni, miercuri, vineri Rămân la 6 zile.*peste trei zile/.test(t),'6 zile: propune 3',t);
  // × te întoarce la obiective
  await p.evaluate(function(){aziSheetDismiss();});t=await p.t(SH);assert(/Pentru ce te antrenezi/.test(t),'× duce înapoi la obiective',t);await p.gata();

  // ── Zilele mele → De acum încolo ──
  p=await open({days:[0,2,4],exp:'incepator',goal:'fit'});
  await p.evaluate(function(){showTab('program');planOpenZile();planZiScope('mereu');planZiSet(1,1);planZiSet(3,1);planZiSet(5,1);});t=await p.t('body');assert(/refac programul întreg.*peste trei zile câștigi tot mai puțin/.test(t),'Zilele mele: aceeași vorbă',t.slice(0,900));await p.shot('5-zilele-mele');await p.gata();
  // ── cu instructor: nicio recomandare ──
  p=await open({days:[0,2,4],exp:'intermediar',goal:'fit',ls:{instr:JSON.stringify({on:1,days:[1],own:1,from:'2026-12-21',hist:[],list:{},x:{}})}});
  assert(await p.evaluate(function(){return ptOn();}),'are instructor');await p.evaluate(function(){showTab('program');obOpen('plan');obSt.step=4;obRender();});t=await p.t(OB);assert(!/recomand/.test(t)&&/În ce zile poți/.test(t),'cu instructor nu recomandăm',t);await p.gata();

  // ── engleza și telefoanele mici ──
  for(var c of [[320,568,'en',1],[360,640,'ro',0],[320,568,'ro',0]]){
    p=await first({w:c[0],h:c[1],lang:c[2],dark:c[3]},'slabit');
    for(var ex of ['incepator','intermediar'])for(var g of ['fit','slabit','recomp','masa']){
      for(var n of [0,1,2,3,4,5,6,7]){
        t=await p.evaluate(function(a){obSt.step=4;obSt.dt=1;obSt.goal=a[1];obSt.exp=a[0];obSt.days=[0,0,0,0,0,0,0].map(function(_,i){return i<a[2]?1:0;});obRender();return null;},[ex,g,n]);
        t=await p.t(OB);if(c[2]==='en')assert(!RO.test(t),'engleză întreagă '+[ex,g,n],t);
        assert(!/undefined|null/.test(t)&&await p.evaluate(function(){return document.documentElement.scrollWidth<=innerWidth;}),'încape '+c+[ex,g,n]);
      }
    }
    await p.evaluate(function(){obSt.days=[1,1,1,1,1,1,0];obRender();});await p.shot('6-'+c.slice(0,3).join('-'));
    await p.gata();
  }
  p=await open({days:[0,3],exp:'intermediar',goal:'fit',lang:'en',w:320,h:568});await goal(p,'masa');t=await p.t(SH);assert(!RO.test(t)&&/Switch to 4 days recommended · Monday, Tuesday, Thursday, Saturday/i.test(t),'engleza: foaia',t);await p.shot('7-en-foaia');
  await tap(p,'Switch to 4',1);t=await p.t('body');assert(/New goal: muscle gain\. Plan rebuilt for 4 days a week/.test(t),'engleza: mesajul',t.slice(0,500));await p.gata();
  await browser.close();
  console.log('\n'+pass+' PASS, '+fail+' FAIL');process.exit(fail?1:0);
})();
