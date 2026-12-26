// Verificările „Primul antrenament mai blând” (v224) — rulează aplicația adevărată (index.html) într-un browser fără ecran.
//   node test-primul.js        (Playwright cu Chromium; SHOTS=dosar salvează capturi)
// Foaia de dinaintea primului antrenament (o singură dată, doar la începători), „Încălzirea, două minute” de pe listă, greutatea
// concretă de pornire (gantere bifate, bară, aparat, fără să știm ce are), numele englezești spuse pe românește; pe mărimi, ro + en.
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
    await page.clock.install({time:new Date(NOW)});
    await page.goto('http://app.local/privacy.html');
    await page.addScriptTag({url:'http://app.local/motor.js'});await page.addScriptTag({url:'http://app.local/generator.js'});
    await page.evaluate(function(a){
      localStorage.clear();if(a.nou){localStorage.setItem('app_lang',a.lang||'ro');localStorage.setItem('app_mode',a.mode||'light');return;}
      var prog=ProgramGenerator.generateProgram(a.prof),rows=[];
      (a.hist||[]).forEach(function(h){var m=h[0].split('.');for(var s=1;s<=(h[4]||3);s++)rows.push({date:h[0],day:'LUNI',type:'antrenament',exercise:h[1],set:s,reps:h[2],kg:h[3]||0,note:'',ts:+new Date(+m[2],m[1]-1,+m[0],18)});});
      localStorage.setItem('fitness_jurnal_v1',JSON.stringify({version:1,rows:rows}));
      localStorage.setItem('user_profile',JSON.stringify(Object.assign({bodySet:1},a.prof)));
      localStorage.setItem('custom_program',JSON.stringify(prog));
      localStorage.setItem('program_cycle_start',a.cyc||'2026-12-14');if(a.tips)localStorage.setItem('first_tips','1');
      ['onboarding_done','installHintDismissed','kp_used'].forEach(function(k){localStorage.setItem(k,'1');});
      localStorage.setItem('ask_rate','0');localStorage.setItem('coach_tips','0');
      localStorage.setItem('app_lang',a.lang||'ro');localStorage.setItem('app_mode',a.mode||'light');
      if(a.swaps)localStorage.setItem('exercise_swaps',JSON.stringify(a.swaps));
      if(a.gear)localStorage.setItem('gear_load',JSON.stringify(a.gear));
    },Object.assign({},o,{prof:Object.assign({},PROF,o.prof||{})}));
    await page.goto('http://app.local/index.html');await ready(page);
    return page;
  }
  async function ready(page){await page.waitForFunction(function(){return typeof sessList==='function'&&typeof firstTipsSheet==='function'&&(document.querySelector('#azi-content .rb-say')||document.getElementById('onboarding').classList.contains('show'));});await page.clock.runFor(900);}
  async function shot(page,n){if(SHOTS){await page.waitForTimeout(550);await page.screenshot({path:path.join(SHOTS,n+'.png')});}}
  var sess=function(page){return page.evaluate(function(){var q=function(s){var e=document.querySelector('#sesiune-content '+s);return e?e.innerText.replace(/\s+/g,' ').trim():'';};return {open:sessionOpen,h:q('h1'),sm:q('.rb-ttl small'),lead:q('.rb-lead'),kg:q('#ssKg'),warm:q('.rb-warm')};});};
  var sheet=function(page){return page.evaluate(function(){var s=document.getElementById('aziSheet');return s.classList.contains('show')?s.innerText.replace(/\s+/g,' ').trim():'';});};
  var lista=async function(page){await page.evaluate(function(){showTab('lista');});await page.waitForTimeout(80);return page.evaluate(function(){return document.getElementById('lista-content').innerText.replace(/\s+/g,' ');});};
  async function go(page,n){await page.evaluate(function(n){openSession(sessList().findIndex(function(e){return e.name===n;}));},n);await page.clock.runFor(700);return sess(page);}
  var G={bars:[{id:'mare',name:'Bara mare',kg:20}],handle:0,fixed:[2,4,6,8],plates:[20,10,5,2.5,1.25]};

  // 1. Omul nou: foaia, o singură dată, pe toate mărimile
  for(var o of [{w:375,h:667,n:'1-foaia'},{w:320,h:568},{w:360,h:640,lang:'en',mode:'dark',n:'en-foaia'}]){
    var p=await open(Object.assign({gear:G},o)),t=await lista(p),en=!!o.lang;
    assert(en?/Warm-up, two minutes/.test(t):/Genuflexiuni cu ganteră 4 seturi · prima dată/.test(t)&&/Încălzirea, două minute/.test(t),'pe listă: ce înseamnă numele și încălzirea',t);
    if(!en&&o.n)await shot(p,'0-lista');
    await p.evaluate(function(){startWorkout();});await p.clock.runFor(500);t=await sheet(p);
    assert(en?/Your first workout One rep .* A set .* How hard .* Warm-up, two minutes .* I'm ready, start$/.test(t)&&!/[ăâîșț]/.test(t):/^Primul tău antrenament O repetare .* Un set .* Cât de greu .* Încălzirea, două minute .* Sunt gata, încep$/.test(t),'foaia de la început',t);
    if(o.n)await shot(p,o.n);await p.waitForTimeout(450);
    var f=await p.evaluate(function(){var m=document.querySelector('#aziSheet .modal-content'),b=m.querySelector('.rb-primary').getBoundingClientRect();return {scr:m.scrollHeight-m.clientHeight,b:Math.round(b.bottom),h:innerHeight,w:m.scrollWidth-m.clientWidth};});
    assert(f.w<=0&&(o.h<600||(f.scr<=1&&f.b<=f.h)),o.w+'×'+o.h+': încape',f);
    await p.evaluate(function(){aziSheetDismiss();});await p.clock.runFor(300);assert(!(await sess(p)).open,'× = nu a început');
    await p.evaluate(function(){startWorkout();});await p.clock.runFor(300);assert(await sheet(p),'nepornit: foaia mai vine o dată');
    await p.evaluate(function(){document.querySelector('#aziSheet .rb-primary').click();});await p.clock.runFor(700);
    var r=await sess(p);assert(r.open&&!(await sheet(p)),'„Sunt gata, încep” deschide antrenamentul',r);
    await p.evaluate(function(){closeSession();});await p.clock.runFor(300);await p.evaluate(function(){startWorkout();});await p.clock.runFor(500);
    assert((await sess(p)).open&&!(await sheet(p)),'a doua oară pornește direct');
    r=await go(p,'Goblet squat');if(o.n)await shot(p,en?'en-prima':'2-prima');
    assert(r.kg==='6'&&(en?/^First time: start with 6 kg, light on purpose\. After each set I'll ask how it went\./.test(r.lead):/^Prima dată: începi cu 6 kg, ușor intenționat\. După fiecare set te întreb cum a fost\./.test(r.lead)),'femeie, 40 de ani: 6 kg, scrise și puse',r);
    if(!en)assert(r.h==='Genuflexiuni cu ganteră'&&r.sm==='goblet squat · 4 seturi','numele pe românește, cel englezesc mic, cu câte seturi sunt',r);else assert(!/genufl/.test(r.sm),'în engleză nu apare',r);
    f=await p.evaluate(function(){var a=document.querySelector('#sesiune-content .rb-two').getBoundingClientRect(),b=document.querySelector('#sesiune-content .rb-dock,#sesiune-content .rb-panel,#ssKg').getBoundingClientRect();return a.bottom<b.top;});assert(f,'butoanele nu stau sub panou');
    await p.evaluate(function(){sessSave();});await p.clock.runFor(500);await p.evaluate(function(){sessRestGo();});await p.clock.runFor(500);r=await sess(p);
    assert(en?/adjust the weight/.test(r.lead):/după fiecare set îți potrivesc greutatea/.test(r.lead),'după primul set, fraza nu mai spune greutatea de pornire',r);
    assert(!p.errs.length,'fără erori',p.errs);await p.context().close();
  }

  // 2. Lista: încălzirea rămâne la îndemână în primul ciclu, dispare după
  p=await open({gear:G,tips:1,hist:[['07.12.2026','Goblet squat',12,6]],cyc:'2026-12-07'});t=await lista(p);assert(/Încălzirea, două minute/.test(t),'al doilea antrenament: încălzirea e pe listă',t);
  await p.evaluate(function(){document.querySelector('.rb-warml').click();});await p.clock.runFor(300);t=await sheet(p);assert(/^Încălzirea și cuvintele/.test(t)&&/Gata$/.test(t)&&!/încep/.test(t),'foaia, fără „încep”',t);
  await p.evaluate(function(){closeAziSheet(true);});r=await go(p,'Goblet squat');assert(!/genuflexiune/.test(r.sm)&&/^Azi:/.test(r.lead),'cunoscut deja: fără nume pe românește, ținta obișnuită',r);
  await p.evaluate(function(){openGuideByName(encodeURIComponent('Goblet squat'),todayExDay(),1);});t=await p.evaluate(function(){return document.getElementById('guideBody').innerText.replace(/\s+/g,' ');});
  assert(/^În engleză: goblet squat/.test(t),'în fișă numele englezesc rămâne mereu',t.slice(0,200));await p.context().close();
  p=await open({gear:G,hist:['12.10','19.10','26.10','02.11','09.11','16.11','23.11','30.11'].map(function(d){return [d+'.2026','Goblet squat',12,6];}),cyc:'2026-10-12'});t=await lista(p);assert(!/Încălzirea, două/.test(t),'din al doilea ciclu nu mai apare');await p.context().close();

  // 3. Cu experiență: nimic din toate astea
  p=await open({gear:G,prof:{experience:'intermediar'}});t=await lista(p);assert(!/Încălzirea, două/.test(t),'intermediar: fără rândul încălzirii');
  await p.evaluate(function(){startWorkout();});await p.clock.runFor(500);r=await sess(p);assert(r.open&&!(await sheet(p)),'intermediar: pornește direct');
  r=await go(p,'Goblet squat');assert(r.kg!=='6'&&/Pune o greutate pe care ai ridica-o lejer de 8 ori/.test(r.lead),'intermediar: își alege greutatea',r);await p.context().close();

  // 4. Greutatea de pornire după ce are omul
  var W=async function(o,n){var p=await open(Object.assign({tips:1},o));if(n==null)n=await p.evaluate(function(rx){return sessList().filter(function(e){return new RegExp(rx).test(exDbOf(e.name).equipment.join());})[0].name;},o.rx);var r=await go(p,n);await p.context().close();return r;};
  r=await W({gear:Object.assign({},G,{fixed:[10,20]})},'Goblet squat');assert(r.kg==='10'&&/cea mai ușoară ganteră a ta, 10 kg\. Dacă e grea, te oprești mai devreme/.test(r.lead),'cea mai ușoară a lui e mai grea: o spune',r);
  r=await W({},'Goblet squat');assert(r.kg==='0'&&/ia o ganteră de cam 6 kg/.test(r.lead),'nu știm ce are: „cam 6 kg”, fără cifră pusă',r);
  r=await W({gear:G,prof:{sex:'M',age:65}},'Goblet squat');assert(r.kg==='6','bărbat, 65 de ani: 6 kg',r);
  r=await W({gear:G,prof:{sex:'M',age:30}},'Goblet squat');assert(r.kg==='8','bărbat, 30 de ani, gantere până la 8: 8 kg',r);
  r=await W({prof:{equipment:'gym',hasBara:true},rx:'aparate|cablu'});assert(/pune știftul la a doua greutate de sus/.test(r.lead)&&r.kg==='0','la aparat: știftul',r);
  p=await open({tips:1,prof:{equipment:'bodyweight',hasBara:false}});r=await p.evaluate(function(){return sessList()[0].name;});r=await go(p,r);
  assert(/Lucrează încet și oprește-te când mai poți 2/.test(r.lead)&&!r.warm,'fără greutate: o singură dată spus',r);await shot(p,'3-corp');await p.context().close();
  await browser.close();
  console.log('══════ REZULTAT: '+pass+' PASS · '+fail+' FAIL ══════');process.exit(fail?1:0);
})().catch(function(e){console.log(e);process.exit(1);});
