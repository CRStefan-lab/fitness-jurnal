// Verificările cartonașului de după o schimbare din Plan (v239) — rulează aplicația adevărată (index.html) într-un browser fără ecran.
//   node test-cartonas-plan.js        (Playwright cu Chromium; SHOTS=dosar salvează capturi)
// „E bine așa” îl închide și păstrează schimbarea; „M-am răzgândit” o întoarce; termenul scris e cel adevărat; după 48 de ore dispare singur.
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările nu au rulat.');process.exit(1);}
var ROOT=__dirname,SHOTS=process.env.SHOTS||'';
var pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};

(async function(){
  var browser=await pw.chromium.launch();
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
    await page.clock.install({time:new Date('2026-12-25T06:12:00')}); // vineri
    await page.goto('http://app.local/privacy.html');
    // programul standard, ca la owner: schimbarea obiectivului nu reîncarcă pagina
    await page.evaluate(function(a){
      localStorage.clear();
      localStorage.setItem('fitness_jurnal_v1',JSON.stringify({version:1,rows:[{date:'22.12.2026',day:'MARȚI',type:'antrenament',exercise:'Goblet squat',set:1,reps:12,kg:16,note:'',ts:+new Date(2026,11,22,18)}]}));
      localStorage.setItem('user_profile',JSON.stringify({sex:'M',age:35,height:180,weight:95,name:'Test',bodySet:1,goal:'masa',goalPicked:true}));
      localStorage.setItem('program_cycle_start','2026-12-07');
      ['legacy_program','onboarding_done','installHintDismissed','kp_used','first_tips'].forEach(function(k){localStorage.setItem(k,'1');});
      localStorage.setItem('ask_rate','0');localStorage.setItem('coach_tips','0');
      localStorage.setItem('app_lang',a.lang||'ro');localStorage.setItem('app_mode',a.mode||'light');
    },o);
    await load(page);
    return page;
  }
  async function load(page){
    await page.goto('http://app.local/index.html');
    await page.waitForFunction(function(){return typeof planSetGoal==='function'&&document.querySelector('#azi-content .rb-say');});await page.clock.runFor(900);
    await plan(page);
  }
  async function plan(page){await page.evaluate(function(){showTab('program');});await page.clock.runFor(500);}
  var box=function(page){return page.evaluate(function(){var b=document.querySelector('#prog-content .rb-pbox');if(!b)return null;
    return {t:b.innerText.replace(/\s+/g,' ').trim(),btn:[].map.call(b.querySelectorAll('button'),function(x){var r=x.getBoundingClientRect();return {t:x.innerText,h:r.height,y:Math.round(r.top)};}),over:document.documentElement.scrollWidth-window.innerWidth};});};
  var goal=function(page){return page.evaluate(function(){return nutGoal();});};
  var set=async function(page,g){await page.evaluate(function(g){planSetGoal(g);},g);await page.clock.runFor(600);};
  async function tap(page,t){await page.locator('#prog-content .rb-pbact button',{hasText:t}).click();await page.clock.runFor(600);}
  async function shot(page,n){if(SHOTS){await page.waitForTimeout(300);await page.screenshot({path:path.join(SHOTS,n+'.png')});}}

  for(var o of [{},{w:320,h:568,lang:'en',mode:'dark'}]){
    var en=!!o.lang,n=en?'en-':'',p=await open(o),yes=en?'Keep it':'E bine așa',back=en?'I changed my mind':'M-am răzgândit';
    assert(await box(p)===null,'fără nicio schimbare, niciun cartonaș');
    await set(p,'recomp');var b=await box(p);await shot(p,n+'1-cartonas');
    assert(b&&(en?/change your mind until Sunday at 06:12\. Then this message goes away and the plan stays\./.test(b.t)&&!/[ăâîșț]/.test(b.t):/Te poți răzgândi până duminică, la 06:12\. Apoi mesajul dispare, iar planul rămâne\./.test(b.t)),'termenul: duminică, la 06:12',b);
    assert(b&&b.btn.length===2&&b.btn[0].t===back&&b.btn[1].t===yes,'două răspunsuri',b);
    assert(b&&b.btn.every(function(x){return x.h>=44;})&&b.btn[0].y===b.btn[1].y&&b.over<=0,'butoanele pe un rând, ușor de atins, nimic în afara ecranului',b);
    await tap(p,yes);await shot(p,n+'2-inchis');
    assert(await box(p)===null&&await goal(p)==='recomp','„E bine așa”: dispare, obiectivul rămâne',await goal(p));
    await load(p);assert(await box(p)===null&&await goal(p)==='recomp','nu revine la redeschidere');

    await set(p,'fit');assert(await box(p)!==null,'o schimbare nouă aduce cartonașul ei');
    await Promise.all([p.waitForNavigation(),tap(p,back).catch(function(){})]);
    await p.waitForFunction(function(){return typeof planSetGoal==='function'&&document.querySelector('#prog-content .rb-pbox');});await p.clock.runFor(900);
    b=await box(p);await shot(p,n+'3-inapoi');
    assert(await goal(p)==='recomp','„M-am răzgândit” întoarce schimbarea',await goal(p));
    assert(b&&b.btn.length===1&&b.btn[0].t===(en?'Got it':'Am înțeles')&&!/singur|itself/.test(b.t),'vestea are doar „Am înțeles”',b);
    await tap(p,en?'Got it':'Am înțeles');assert(await box(p)===null,'„Am înțeles” o închide');

    // termenul scris e cel la care chiar dispare; și în „Exercițiile mele”
    await set(p,'fit');
    await p.evaluate(function(){planGo('ex');});await p.clock.runFor(500);b=await box(p);
    assert(b&&b.btn.length===2,'același cartonaș în „Exercițiile mele”',b);await tap(p,yes);
    assert(await box(p)===null&&await p.evaluate(function(){return planSt.view;})==='ex','se închide și acolo, rămâi pe ecran');
    await p.evaluate(function(){planGo('main');});await set(p,'recomp');
    var ts=await p.evaluate(function(){return JSON.parse(localStorage.getItem('plan_undo')).ts;});
    await p.clock.setSystemTime(new Date(ts+48*3600000-60000));await load(p);assert(await box(p)!==null,'cu un minut înainte de termen e încă acolo');
    await p.clock.setSystemTime(new Date(ts+48*3600000+60000));await load(p);assert(await box(p)===null&&await goal(p)==='recomp','după termen dispare singur, schimbarea rămâne');
    assert(!p.errs.length,'fără erori',p.errs);await p.context().close();
  }
  await browser.close();
  console.log('══════ REZULTAT: '+pass+' PASS · '+fail+' FAIL ══════');process.exit(fail?1:0);
})().catch(function(e){console.log(e);process.exit(1);});
