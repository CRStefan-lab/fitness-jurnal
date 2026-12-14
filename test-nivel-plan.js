// Verificările v208 — „Nivelul tău” în Plan (ownerul, 14 dec 2026: „când treci de la începător la intermediar, când ne dăm
// seama și unde se află informația să te poți uita”). Aplicația adevărată (index.html) într-un browser fără ecran:
//   • începător cu program făcut de aplicație: rândul „Nivel” din „Setările tale” spune cât mai e (luni, antrenamente, cicluri);
//     foaia lui spune cele trei praguri cu cât ai din fiecare, ce se întâmplă la capăt, de ce, și „Trec la intermediar de acum”
//     (care deschide „Planul tău” cu „Am mai făcut” ales);
//   • începător cu toate pragurile atinse: „gata pentru intermediar”;
//   • intermediar: nivelul și de ce nu există altele peste el; programul standard: „programul de la început”;
//   • ro + en, 375 și 320 px.
//   node test-nivel-plan.js       (are nevoie de Playwright cu Chromium; SHOTS=dosar salvează și capturi)
var fs=require('fs'),path=require('path');
var G=require('./generator.js');
var ROOT=__dirname,SHOTS=process.env.SHOTS||'';
var pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got).slice(0,900):''));}}
function section(t){console.log('\n▸ '+t);}
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright).');process.exit(1);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2',svg:'image/svg+xml'};
var NOW='2026-12-14T10:00:00';
var RO_LEFT=/[ăâîșțĂÂÎȘȚ]/;
var DAYS=['DUMINICĂ','LUNI','MARȚI','MIERCURI','JOI','VINERI','SÂMBĂTĂ'];
function gen(exp){
  var r=G.generateProgram({sex:'F',age:35,height:165,weight:62,experience:exp,equipment:'home_min',hasBara:false,days:4,goal:'fit',emphasis:'echilibrat',morningRoutine:false});
  r.meta.generatedAt='2026-08-01T08:00:00.000Z';return JSON.parse(JSON.stringify(r));
}
// n zile cu seturi, prima pe `from`, apoi din 3 în 3 zile
function rows(from,n){
  var out=[],d=new Date(from+'T12:00:00');
  for(var i=0;i<n;i++){
    var ro=String(d.getDate()).padStart(2,'0')+'.'+String(d.getMonth()+1).padStart(2,'0')+'.'+d.getFullYear();
    out.push({type:'antrenament',date:ro,day:DAYS[d.getDay()],exercise:'Goblet squat',set:1,reps:10,kg:12,ts:d.getTime()});
    d.setDate(d.getDate()+3);
  }
  return out;
}

(async function(){
  var browser=await pw.chromium.launch();
  async function open(o){
    var ctx=await browser.newContext({viewport:{width:o.w||375,height:812},locale:'ro-RO',deviceScaleFactor:SHOTS?2:1});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage(),errors=[];
    page.on('pageerror',function(e){errors.push(e.message);});
    page.on('dialog',function(d){d.dismiss().catch(function(){});});
    await page.clock.install({time:new Date(NOW)});
    await page.goto('http://app.local/index.html');
    await page.evaluate(function(a){
      localStorage.clear();
      localStorage.setItem('onboarding_done','1');
      if(a.prog){
        localStorage.setItem('custom_program',JSON.stringify(a.prog));
        localStorage.setItem('user_profile',JSON.stringify(Object.assign({},a.prog.profile,{bodySet:1})));
        localStorage.setItem('training_days',JSON.stringify({days:[0,1,3,4],ts:1}));
      }else localStorage.setItem('legacy_program','1');
      localStorage.setItem('fitness_jurnal_v1',JSON.stringify({version:1,rows:a.rows||[]}));
      localStorage.setItem('program_cycle_start','2026-12-07');
      if(a.cycles!=null)localStorage.setItem('cycles_completed',String(a.cycles));
      if(a.tipsOff)localStorage.setItem('coach_tips','0');
      localStorage.setItem('app_lang',a.lang);localStorage.setItem('ask_rate','0');localStorage.setItem('kp_used','1');
    },{prog:o.prog||null,rows:o.rows,cycles:o.cycles,tipsOff:o.tipsOff,lang:o.lang});
    await page.reload();
    await page.waitForFunction(function(){return typeof planLevelSheet==='function'&&document.readyState==='complete';});
    await page.clock.runFor(900);
    await page.evaluate(function(){showTab('program');});await page.clock.runFor(400);
    page._errors=errors;page._ctx=ctx;
    return page;
  }
  async function txt(page,sel){await page.clock.runFor(400);await page.waitForTimeout(120);return page.evaluate(function(s){var e=document.querySelector(s);return e?e.innerText:'';},sel);}
  async function levelRow(page){return page.evaluate(function(){var b=[].slice.call(document.querySelectorAll('#program .rb-rowlink, .rb-rowlink')).filter(function(x){return /^(Nivel|Level)\b/.test(x.innerText);})[0];return b?b.innerText:'';});}
  async function shot(page,n){if(!SHOTS)return;await page.clock.runFor(300);await page.screenshot({path:path.join(SHOTS,n+'.png')});}
  async function rowShot(page,n){
    if(!SHOTS)return;
    await page.evaluate(function(){var b=[].slice.call(document.querySelectorAll('.rb-rowlink')).filter(function(x){return /^(Nivel|Level)\b/.test(x.innerText);})[0];if(b)b.scrollIntoView({block:'center'});});
    await shot(page,n);
  }
  function noRo(t,what,en){if(en)assert(!RO_LEFT.test(t),'[en] fără text românesc rămas: '+what,(t.match(/[^\n]*[ăâîșțĂÂÎȘȚ][^\n]*/)||[''])[0]);}
  var pBeg=gen('incepator'),pInt=gen('intermediar');

  for(var li=0;li<2;li++){
    var lang=['ro','en'][li],en=lang==='en';
    function L(r,e){return en?e:r;}

    section('['+lang+'] începător: 3 luni, 20 de antrenamente, un ciclu');
    var page=await open({prog:pBeg,rows:rows('2026-09-01',20),cycles:1,lang:lang});
    var r=await levelRow(page);
    assert(r.indexOf(L('începător','beginner'))>=0,'rândul spune nivelul',r);
    assert(r.indexOf(L('3 din 6 luni','3 of 6 months'))>=0&&r.indexOf(L('20 din 48 de antrenamente','20 of 48 workouts'))>=0&&r.indexOf(L('1 din 3 cicluri','1 of 3 cycles'))>=0,'rândul spune cât mai e',r);
    noRo(r,'rândul',en);
    await rowShot(page,lang+'-1-rand-incepator');
    await page.evaluate(function(){planLevelSheet();});
    var sh=await txt(page,'#aziSheet');
    assert(sh.indexOf(L('Nivelul tău','Your level'))>=0,'titlul foii',sh.slice(0,300));
    assert(sh.indexOf(L('Acum: începător.','Now: beginner.'))>=0,'nivelul de acum',sh.slice(0,300));
    assert(sh.indexOf(L('6 luni de la primul antrenament','6 months since your first workout'))>=0&&sh.indexOf('01.09.2026')>=0,'pragul de luni, cu ziua primului antrenament',sh.slice(0,900));
    assert(/3 (din|of) 6/.test(sh)&&/20 (din|of) 48/.test(sh)&&/1 (din|of) 3/.test(sh),'cât ai din fiecare prag',sh.slice(0,900));
    assert(sh.indexOf(L('un exercițiu în plus pe zi','one more exercise a day'))>=0,'ce se întâmplă la capăt',sh.slice(0,1500));
    assert(sh.indexOf('ACSM 2009')>=0&&sh.indexOf('Momma 2022')>=0,'de ce așa și de ce doar două niveluri',sh);
    assert(sh.indexOf(L('Trec la intermediar de acum','Move to intermediate now'))>=0,'trecerea de acum',sh);
    assert(sh.indexOf(L('Propunerile antrenorului sunt oprite','Coach suggestions are turned off'))<0,'cu propunerile pornite nu spune că sunt oprite',sh);
    noRo(sh,'foaia începătorului',en);
    await shot(page,lang+'-2-foaie-incepator');
    var fits=await page.evaluate(function(){var b=document.getElementById('aziSheetBody');return b?b.scrollWidth<=b.clientWidth+1:false;});
    assert(fits,'nimic nu iese în lături');
    await page.evaluate(function(){planLevelUp();});await page.clock.runFor(600);
    var ob=await page.evaluate(function(){return obSt?{exp:obSt.exp,step:obSt.step}:null;});
    assert(ob&&ob.exp==='intermediar'&&ob.step===6,'„Trec la intermediar de acum” arată „Planul tău” cu „Am mai făcut”',ob);
    assert(page._errors.length===0,'fără erori',page._errors);
    await page._ctx.close();

    section('['+lang+'] începător, 320 px, propunerile antrenorului oprite');
    page=await open({prog:pBeg,rows:rows('2026-09-01',20),cycles:1,lang:lang,w:320,tipsOff:true});
    await page.evaluate(function(){planLevelSheet();});
    sh=await txt(page,'#aziSheet');
    assert(sh.indexOf(L('Propunerile antrenorului sunt oprite','Coach suggestions are turned off'))>=0,'spune că pe Azi nu apare, fiindcă propunerile sunt oprite',sh);
    fits=await page.evaluate(function(){var b=document.getElementById('aziSheetBody');return b?b.scrollWidth<=b.clientWidth+1:false;});
    assert(fits,'320 px: nimic nu iese în lături');
    await shot(page,lang+'-3-foaie-320');
    await page._ctx.close();

    section('['+lang+'] începător cu toate trei');
    page=await open({prog:pBeg,rows:rows('2026-03-01',60),cycles:3,lang:lang});
    r=await levelRow(page);
    assert(r.indexOf(L('gata pentru intermediar','ready for intermediate'))>=0,'rândul: gata pentru intermediar',r);
    await page.evaluate(function(){planLevelSheet();});
    sh=await txt(page,'#aziSheet');
    assert(sh.indexOf(L('Le ai pe toate.','You have all three.'))>=0,'foaia: le ai pe toate',sh);
    noRo(sh,'foaia, gata',en);
    await page._ctx.close();

    section('['+lang+'] intermediar');
    page=await open({prog:pInt,rows:rows('2026-09-01',20),cycles:1,lang:lang});
    r=await levelRow(page);
    assert(r.indexOf(L('intermediar','intermediate'))>=0&&r.indexOf(L('cel mult 5 exerciții pe zi','at most 5 exercises a day'))>=0,'rândul intermediarului',r);
    await page.evaluate(function(){planLevelSheet();});
    sh=await txt(page,'#aziSheet');
    assert(sh.indexOf(L('Acum: intermediar.','Now: intermediate.'))>=0&&sh.indexOf(L('doar aceste două niveluri','only these two levels'))>=0,'foaia intermediarului',sh);
    assert(sh.indexOf(L('Trec la intermediar','Move to intermediate'))<0,'fără butonul de trecere',sh);
    noRo(sh,'foaia intermediarului',en);
    await shot(page,lang+'-4-foaie-intermediar');
    await page._ctx.close();

    section('['+lang+'] programul standard');
    page=await open({rows:rows('2026-03-01',60),lang:lang});
    r=await levelRow(page);
    assert(r.indexOf(L('programul de la început','the program from the start'))>=0,'rândul programului standard',r);
    await page.evaluate(function(){planLevelSheet();});
    sh=await txt(page,'#aziSheet');
    assert(sh.indexOf(L('Nivelul nu îl schimbă.','The level doesn\'t change it.'))>=0&&sh.indexOf(L('48 de antrenamente','48 workouts'))>=0,'foaia programului standard spune cum merge',sh);
    noRo(sh,'foaia programului standard',en);
    await rowShot(page,lang+'-5-rand-standard');
    await page.evaluate(function(){planLevelSheet();});
    await shot(page,lang+'-6-foaie-standard');
    assert(page._errors.length===0,'fără erori',page._errors);
    await page._ctx.close();
  }
  await browser.close();
  console.log('\n══════ REZULTAT: '+pass+' PASS · '+fail+' FAIL ══════');
  process.exit(fail?1:0);
})().catch(function(e){console.error(e);process.exit(1);});
