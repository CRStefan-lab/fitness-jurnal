// Verificările „Exercițiul pe măsura ta” (v222) — rulează aplicația adevărată (index.html) într-un browser fără ecran.
//   node test-masura.js        (Playwright cu Chromium; SHOTS=dosar salvează capturi)
// Fără greutăți, potrivești exercițiul: „Trec la <varianta mai ușoară>” când ies prea puține repetări (data trecută, azi la
// primul set sau de două ori la rând), „Trec la <varianta mai grea>” când ies ușor; o atingere, te întorci la același exercițiu
// în antrenament, cu istoricul fiecăruia al lui, și se întoarce din Plan; varianta care e deja în altă zi nu se oferă; butonul
// încape de la 320×568; la goblet squat saltul de greutate ține cont și de corp; ro + en.
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările nu au rulat.');process.exit(1);}
var ROOT=__dirname,SHOTS=process.env.SHOTS||'';
var pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var PROF={sex:'F',age:40,height:168,weight:70,experience:'incepator',equipment:'bodyweight',hasBara:false,days:3,goal:'fit',morningRoutine:false,name:'Test',emphasis:'echilibrat'};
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
      localStorage.clear();
      var prog=ProgramGenerator.generateProgram(a.prof),rows=[];
      (a.hist||[]).forEach(function(h){var m=h[0].split('.');for(var s=1;s<=(h[4]||3);s++)rows.push({date:h[0],day:'LUNI',type:'antrenament',exercise:h[1],set:s,reps:h[2],kg:h[3]||0,note:'',ts:+new Date(+m[2],m[1]-1,+m[0],18)});});
      localStorage.setItem('fitness_jurnal_v1',JSON.stringify({version:1,rows:rows}));
      localStorage.setItem('user_profile',JSON.stringify(Object.assign({bodySet:1},a.prof)));
      localStorage.setItem('custom_program',JSON.stringify(prog));
      localStorage.setItem('program_cycle_start','2026-11-23');
      ['onboarding_done','installHintDismissed','kp_used'].forEach(function(k){localStorage.setItem(k,'1');});
      localStorage.setItem('first_tips','1');localStorage.setItem('ask_rate','0');localStorage.setItem('coach_tips','0');
      localStorage.setItem('app_lang',a.lang||'ro');localStorage.setItem('app_mode',a.mode||'light');
      if(a.swaps)localStorage.setItem('exercise_swaps',JSON.stringify(a.swaps));
      if(a.gear)localStorage.setItem('gear_load',JSON.stringify(a.gear));
    },Object.assign({},o,{prof:Object.assign({},PROF,o.prof||{})}));
    await page.goto('http://app.local/index.html');await ready(page);
    return page;
  }
  async function ready(page){await page.waitForFunction(function(){return typeof sessList==='function'&&typeof bwStepFor==='function'&&document.querySelector('#azi-content .rb-say');});await page.clock.runFor(900);}
  async function shot(page,n){if(SHOTS){await page.waitForTimeout(550);await page.screenshot({path:path.join(SHOTS,n+'.png')});}}
  // deschide exercițiul din antrenamentul de azi și spune ce se vede
  async function ex(page,name){
    await page.evaluate(function(n){var i=sessList().findIndex(function(e){return e.name===n;});openSession(i);},name);
    await page.clock.runFor(700);await page.waitForTimeout(400);return see(page);
  }
  async function see(page){return page.evaluate(function(){
    var q=function(s){var e=document.querySelector('#sesiune-content '+s);return e?e.innerText.replace(/\s+/g,' ').trim():'';},b=document.querySelector('.rb-var .rb-pill'),p=document.querySelector('#sesiune-content .rb-inp');
    return {open:sessionOpen,h:q('h1'),lead:q('.rb-lead'),btn:q('.rb-var .rb-pill'),line:q('.rb-coachline'),cue:q('.rb-cue'),fits:!b||(b.getBoundingClientRect().bottom<=p.getBoundingClientRect().top+1&&b.getBoundingClientRect().height>=40&&b.getBoundingClientRect().right<=innerWidth&&b.scrollWidth<=b.clientWidth+1)};});}
  async function go(page){await Promise.all([page.waitForNavigation(),page.evaluate(function(){document.querySelector('.rb-var .rb-pill').click();})]);await ready(page);return see(page);}

  // 1. Data trecută 3 flotări din 6–10 → varianta ușoară, dintr-o atingere, fără să ieși din antrenament
  var INT={experience:'intermediar'},few=[['07.12.2026','Flotări clasice',3,0]];
  var p=await open({prof:INT,hist:few}),r=await ex(p,'Flotări clasice');await shot(p,'1-usoara-inainte');
  assert(r.btn==='Trec la Flotări cu mâinile pe bancă'&&r.fits,'3 din 6–10: butonul spre varianta ușoară, la vedere',r);
  assert(/varianta mai ușoară îți ies toate/.test(r.line)&&!r.cue,'o singură propoziție, în locul sfatului',r);
  r=await go(p);await shot(p,'2-usoara-dupa');
  assert(r.open&&r.h==='Flotări cu mâinile pe bancă','după atingere: același loc din antrenament, exercițiul nou',r);
  assert(/^În locul lui Flotări clasice\. Te răzgândești\? Îl pui la loc din Plan\.$/.test(r.line)&&!r.btn,'spune ce s-a schimbat și de unde se întoarce',r);
  var u=await p.evaluate(function(){var o=planUndoGet();return {msg:o&&o.msg.replace(/<[^>]+>/g,''),sw:getSwaps(),rows:loadStore().rows.length};});
  assert(/Flotări clasice a devenit Flotări cu mâinile pe bancă/.test(u.msg)&&u.rows===3,'Planul ține minte schimbul, jurnalul e neatins',u);
  await Promise.all([p.waitForNavigation(),p.evaluate(function(){planUndo();})]);await ready(p);
  assert(await p.evaluate(function(){return sessList().some(function(e){return e.name==='Flotări clasice';})&&!Object.keys(getSwaps()).length;}),'„M-am răzgândit” pune totul la loc');
  assert(!p.errs.length,'fără erori',p.errs);await p.context().close();

  // 2. O dată 5 din 6: nimic; de două ori la rând sub minim: butonul
  p=await open({prof:INT,hist:[['07.12.2026','Flotări clasice',5,0]]});r=await ex(p,'Flotări clasice');
  assert(!r.btn&&!!r.cue,'o singură dată puțin sub minim: sfatul obișnuit, fără buton',r);await p.context().close();
  p=await open({prof:INT,hist:[['07.12.2026','Flotări clasice',5,0],['30.11.2026','Flotări clasice',4,0]]});r=await ex(p,'Flotări clasice');
  assert(/^Trec la/.test(r.btn),'sub minim de două ori la rând: butonul',r);await p.context().close();

  // 3. Azi, la primul set: 2 repetări → după pauză, butonul; setul rămâne în jurnal
  p=await open({prof:INT});r=await ex(p,'Flotări clasice');assert(!r.btn,'prima dată: niciun buton înainte de primul set',r);
  await p.evaluate(function(){var c=sessCtx();c.v.reps='2';c.v.touched=true;sessSave();});await p.clock.runFor(600);
  await p.evaluate(function(){restBackToWorkout&&0;var b=[].find.call(document.querySelectorAll('#sesiune-content button'),function(x){return /Sunt gata/.test(x.innerText);});if(b)b.click();});await p.clock.runFor(600);
  r=await see(p);assert(/^Trec la Flotări cu mâinile/.test(r.btn)&&r.fits,'2 repetări azi: la setul 2, butonul',r);
  r=await go(p);assert(r.open&&r.h==='Flotări cu mâinile pe bancă','și de aici rămâi în antrenament',r);
  assert(await p.evaluate(function(){return loadStore().rows.filter(function(x){return x.exercise==='Flotări clasice';}).length;})===1,'setul făcut rămâne în jurnal, pe numele lui');
  await p.context().close();

  // 4. Varianta ușoară iese ușor → flotări clasice; e singura care se oferă, iar cea din altă zi nu
  p=await open({hist:[['07.12.2026','Flotări cu mâinile pe bancă',23,0]]});r=await ex(p,'Flotări cu mâinile pe bancă');await shot(p,'3-grea');
  assert(r.btn==='Trec la Flotări clasice'&&/varianta mai grea: Flotări clasice/.test(r.lead)&&r.fits,'23 din 10–20: butonul spre flotări clasice',r);
  r=await go(p);assert(r.h==='Flotări clasice'&&r.open,'trecut la flotări clasice',r);
  await p.context().close();
  p=await open({hist:[['01.12.2026','Flotări cu mâinile pe bancă',23,0],['07.12.2026','Flotări clasice',3,0]]});r=await ex(p,'Flotări cu mâinile pe bancă');
  assert(!r.btn&&/23/.test(r.lead),'s-a întors de la flotări clasice: reia de la 23, nu e trimis înapoi',r);await p.context().close();
  p=await open({prof:{days:4},hist:[['07.12.2026','Flotări cu mâinile pe bancă',23,0]]});
  r=await p.evaluate(function(){var o={};Object.keys(exercises).forEach(function(k){exercises[k].list.forEach(function(e){o[e.name]=1;});});return Object.keys(o);});
  assert(r.indexOf('Flotări cu mâinile pe bancă')>=0&&r.indexOf('Flotări pe genunchi')>=0&&r.indexOf('Flotări clasice')<0,'4 zile, începător: două flotări ușoare',r);
  await p.context().close();
  p=await open({prof:{days:4,experience:'intermediar'},swaps:{'vineri|Hip thrust pe un picior':'bw_flotari_banca'},hist:few});
  r=await ex(p,'Flotări clasice');assert(r.btn==='Trec la Flotări pe genunchi','varianta care e deja vineri nu se oferă: vine cealaltă',r);await p.context().close();

  // 5. De la 60 de ani: ridicări de pe scaun, cu fișa lor
  p=await open({prof:{age:66}});r=await ex(p,'Ridicări de pe scaun');assert(r.h==='Ridicări de pe scaun','66 de ani: ridicări de pe scaun',r);
  r=await p.evaluate(function(){openGuideByName(encKey('Ridicări de pe scaun'),todayExDay(),1);return document.getElementById('guideModal').innerText;});
  assert(/Te ridici|te ridici în picioare, fără mâini/.test(r)&&/varianta mai grea: Genuflexiuni/.test(r),'fișa spune cum se face și care e varianta mai grea');await p.context().close();

  // 6. Goblet squat cu gantere din 2 în 2 kg: 8 kg × 12 → 10 kg
  p=await open({prof:{equipment:'home_min'},gear:{bars:[{id:'b1',name:'Bara mare',kg:20}],handle:0,plates:[10,5,2.5,1.25],dbStep:2},hist:[['07.12.2026','Goblet squat',12,8]]});
  r=await ex(p,'Goblet squat');assert(/de 10 kg × 1[01]/.test(r.lead),'8 kg × 12 → 10 kg, fiindcă ridici și corpul',r);await p.context().close();

  // 7. Încape pe telefoane mici, în engleză, pe tema închisă
  for(var sz of [[320,568],[360,640],[375,667],[412,915]]){
    p=await open({prof:INT,hist:few,w:sz[0],h:sz[1],lang:'en',mode:'dark'});r=await ex(p,'Flotări clasice');await shot(p,'en-'+sz[0]+'x'+sz[1]);
    assert(r.btn==='Switch to Incline push-ups (hands on a bench)'&&r.fits&&/^With the easier version/.test(r.line),sz.join('×')+': în engleză, întreg pe ecran',r);
    if(sz[0]===360){r=await go(p);assert(/^Instead of Classic push-ups\. Changed your mind\? Put it back from Plan\.$/.test(r.line),'propoziția de după, în engleză',r);}
    assert(!p.errs.length,'fără erori '+sz,p.errs);await p.context().close();
  }
  await browser.close();
  console.log('══════ REZULTAT: '+pass+' PASS · '+fail+' FAIL ══════');process.exit(fail?1:0);
})().catch(function(e){console.log(e);process.exit(1);});
