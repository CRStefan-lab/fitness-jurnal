// Verificările „Mersul în reprize” (v226) — rulează aplicația adevărată (index.html) într-un browser fără ecran.
//   node test-reprize.js        (Playwright cu Chromium; SHOTS=dosar salvează capturi)
// După patru săptămâni cu 150 de minute: un rând sub „Mersul”, o dată pe săptămână, doar în zilele de mers; foaia cu nota despre
// medic mereu la vedere; „Am mers așa”, refuzul, foaia mișcării; nu apare cu durere, răceală, zi ușoară sau propunerile oprite.
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările nu au rulat.');process.exit(1);}
var ROOT=__dirname,SHOTS=process.env.SHOTS||'';
var pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var PROF={sex:'F',age:40,height:168,weight:70,experience:'incepator',equipment:'home_min',hasBara:false,days:3,goal:'fit',morningRoutine:false,name:'Test',emphasis:'echilibrat'};
var NOW='2026-12-15T10:00:00'; // marți, zi de mers (antrenamentele: luni, miercuri, vineri)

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
    await page.clock.install({time:new Date(NOW)});
    await page.goto('http://app.local/privacy.html');
    await page.addScriptTag({url:'http://app.local/motor.js'});await page.addScriptTag({url:'http://app.local/generator.js'});
    await page.evaluate(function(a){
      localStorage.clear();if(a.nou){localStorage.setItem('app_lang',a.lang||'ro');localStorage.setItem('app_mode',a.mode||'light');return;}
      var prog=ProgramGenerator.generateProgram(a.prof),rows=[];
      (a.hist||[]).forEach(function(h){var m=h[0].split('.');for(var s=1;s<=(h[4]||3);s++)rows.push({date:h[0],day:'LUNI',type:'antrenament',exercise:h[1],set:s,reps:h[2],kg:h[3]||0,note:'',ts:+new Date(+m[2],m[1]-1,+m[0],18)});});
      (a.mv||[]).forEach(function(m){for(var i=0;i<5;i++){var d=new Date(m);d.setDate(d.getDate()+i);rows.push({date:d.toLocaleDateString('ro-RO'),day:'LUNI',type:'miscare',exercise:'min',set:'',reps:30,kg:'',note:'',ts:+d});}});
      (a.rows||[]).forEach(function(x){rows.push(x);});
      localStorage.setItem('fitness_jurnal_v1',JSON.stringify({version:1,rows:rows}));
      localStorage.setItem('user_profile',JSON.stringify(Object.assign({bodySet:1},a.prof)));
      localStorage.setItem('custom_program',JSON.stringify(prog));
      localStorage.setItem('program_cycle_start','2026-11-23');
      ['onboarding_done','installHintDismissed','kp_used','form_base_no'].forEach(function(k){localStorage.setItem(k,'1');});
      localStorage.setItem('ask_rate','0');if(a.tipsOff)localStorage.setItem('coach_tips','0');
      localStorage.setItem('app_lang',a.lang||'ro');localStorage.setItem('app_mode',a.mode||'light');
      if(a.swaps)localStorage.setItem('exercise_swaps',JSON.stringify(a.swaps));
      if(a.gear)localStorage.setItem('gear_load',JSON.stringify(a.gear));
    },Object.assign({},o,{prof:Object.assign({},PROF,o.prof||{})}));
    await page.goto('http://app.local/index.html');await ready(page);
    return page;
  }
  async function ready(page){await page.waitForFunction(function(){return typeof sessList==='function'&&typeof ivSheet==='function'&&(document.querySelector('#azi-content .rb-say')||document.getElementById('onboarding').classList.contains('show'));});await page.clock.runFor(900);}
  async function shot(page,n){if(SHOTS){await page.waitForTimeout(550);await page.screenshot({path:path.join(SHOTS,n+'.png')});}}
  var MV=['2026-11-16T12:00','2026-11-23T12:00','2026-11-30T12:00','2026-12-07T12:00'],DB=[['07.12.2026','Goblet squat',10,8],['14.12.2026','Goblet squat',10,8]];
  var lucrat=function(page,d){return page.evaluate(function(d){addRow({date:d,day:'LUNI',type:'antrenament',exercise:'Goblet squat',set:1,reps:8,kg:10,note:''});},d);};
  var row=async function(page){await page.evaluate(function(){showTab('azi');renderToday();});await page.clock.runFor(300);return page.evaluate(function(){var r=document.querySelector('#azi-content .rb-ivrow');return r?r.innerText.replace(/\s+/g,' ').trim():'';});};
  var sheet=function(page){return page.evaluate(function(){var s=document.getElementById('aziSheet');return s.classList.contains('show')?s.innerText.replace(/\s+/g,' ').trim():'';});};
  var tap=async function(page,sel,rx){await page.evaluate(function(a){var b=[].find.call(document.querySelectorAll(a[0]+' button'),function(x){return new RegExp(a[1]).test(x.innerText);});if(!b)throw new Error('lipsește '+a[1]);b.click();},[sel,rx]);await page.clock.runFor(500);};
  var mv=function(page){return page.evaluate(function(){var r=loadStore().rows.filter(function(x){return x.type==='miscare'&&x.date==='15.12.2026';});return r.map(function(x){return x.reps+x.note;}).join();});};
  for(var o of [{},{w:320,h:568,lang:'en',mode:'dark'}]){
    var en=!!o.lang,p=await open(Object.assign({mv:MV,hist:DB},o)),t=await row(p);
    assert(t===(en?'Today you can walk in intervals 3 minutes fast, 3 easy, five times':'Azi poți merge în reprize 3 minute repede, 3 lejer, de cinci ori'),'rândul de pe Azi',t);await shot(p,en?'en-azi':'1-azi');
    t=await p.evaluate(function(){return document.querySelectorAll('#azi-content .rb-pill.on,#azi-content .rb-primary').length;});assert(t===1,'un singur buton plin',t);
    await tap(p,'#azi-content',en?'^Today you can':'^Azi poți');t=await sheet(p);
    assert(en?/ask your doctor first/.test(t)&&!/[ăâîșț]/.test(t):/^Mers în reprize .*3 minute repede vorbești doar pe bucăți 3 minute lejer îți revine respirația De cinci ori 30 de minute cu totul .*întreabă întâi medicul\. Te oprești dacă te doare pieptul sau amețești\. Am mers așa Rămân la mersul obișnuit De ce ajută/.test(t),'foaia, cu medicul la vedere',t);
    await shot(p,en?'en-foaia':'2-foaia');t=await p.evaluate(function(){var m=document.querySelector('#aziSheet .modal-content');return m.scrollWidth-m.clientWidth;});assert(t<=0,'nimic în afara foii',t);
    await tap(p,'#aziSheet',en?'^I walked this way':'^Am mers așa');t=await mv(p);assert(t==='30iv','30 de minute, însemnate',t);assert(!(await row(p)),'gata pe săptămâna asta');
    if(!en){
      await p.evaluate(function(){moveSheet();moveStep(5);});assert((await mv(p))==='35iv','minutele potrivite după rămân „în reprize”');await shot(p,'3-miscarea');
      await lucrat(p,'16.12.2026');await p.clock.setSystemTime(new Date('2026-12-17T10:00:00'));await p.goto('http://app.local/index.html');await ready(p);assert(!(await row(p)),'joi: o singură dată pe săptămână');
      await lucrat(p,'18.12.2026');await lucrat(p,'21.12.2026');await p.clock.setSystemTime(new Date('2026-12-22T10:00:00'));await p.goto('http://app.local/index.html');await ready(p);assert(!(await row(p)),'lângă un cartonaș nu apare');await tap(p,'#azi-content','^Nu acum');t=await row(p);assert(/^Mers în reprize/.test(t),'săptămâna viitoare, din nou',t);
    }
    assert(!p.errs.length,'fără erori',p.errs);await p.context().close();
  }
  // refuzul și drumul din foaia mișcării
  p=await open({mv:MV,hist:DB});await tap(p,'#azi-content','^Azi poți');await tap(p,'#aziSheet','^Rămân la');assert(!(await row(p)),'refuzat: nu mai apare');
  await p.evaluate(function(){moveQuick();moveSheet();});await tap(p,'#aziSheet','^Mers în reprize');t=await sheet(p);assert(/Plimbarea de azi a fost așa/.test(t)&&!/Rămân la/.test(t),'din foaia mișcării, și după „Am mers”',t);
  await tap(p,'#aziSheet','^Plimbarea de azi');assert((await mv(p))==='30iv','aceleași minute, însemnate',await mv(p));await p.context().close();
  // nu apare
  var T=+new Date('2026-12-15T09:00:00'),no=[[{mv:MV.slice(1)},'doar trei săptămâni'],[{mv:MV,tipsOff:1},'propunerile antrenorului oprite'],
    [{mv:MV,rows:[{date:'15.12.2026',day:'MARTI',type:'durere',exercise:'genunchi_st',set:'',reps:5,kg:'',note:'',ts:T}]},'durere'],
    [{mv:MV,rows:[{date:'15.12.2026',day:'MARTI',type:'daymode',exercise:'mod',set:'',reps:'',kg:'',note:'usor',ts:T}]},'zi ușoară']];
  no.push([{mv:MV,hist:DB.slice(0,1)},'antrenorul are deja un cartonaș (luni nefăcut)']);
  for(var n of no){p=await open(Object.assign({hist:DB},n[0]));t=await row(p);assert(!t,'nu apare: '+n[1],t);await p.context().close();}
  p=await open({mv:MV,hist:DB});await p.clock.setSystemTime(new Date('2026-12-16T10:00:00'));await p.goto('http://app.local/index.html');await ready(p);assert(!(await row(p)),'nu apare în ziua cu antrenament');await p.context().close();
  await browser.close();
  console.log('══════ REZULTAT: '+pass+' PASS · '+fail+' FAIL ══════');process.exit(fail?1:0);
})().catch(function(e){console.log(e);process.exit(1);});
