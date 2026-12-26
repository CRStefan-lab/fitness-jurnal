// Verificările v195 — Azi și „Cum se face”, a doua bucată din „e prea mult scris și cifre?” (ownerul, 8 dec 2026).
//   - fraza antrenorului de pe Azi și de pe lista antrenamentului e scurtă în săptămânile în care crești; regula întreagă se spune
//     o singură dată (primul antrenament din săptămâna 3 a primului ciclu) și rămâne la „De ce așa?”;
//   - de la prânz încolo, „Dimineața” stă sub antrenament, fără fondul cald; dimineața rămâne prima;
//   - „Cum se face” deschis din antrenament începe cu pașii și clipul; deschis din altă parte, fișa e în ordinea ei obișnuită.
//   node test-azi-scurt.js        (are nevoie de Playwright cu Chromium)
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările nu au rulat.');process.exit(1);}
var ROOT=__dirname,pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
function section(t){console.log('\n▸ '+t);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var GEAR={bars:[{id:'mare',name:'Bara mare',kg:20}],handle:2,plates:[20,10,5,2.5,1.25,1,0.5],dbStep:null};
var PROFILE={sex:'M',age:35,height:180,weight:83,name:'Test',bodySet:1};
var FULL_RO='La exercițiile de bază crești după cum ți-a mers data trecută: întâi faci mai multe repetări, apoi pui mai multă greutate.',SHORT_RO='Azi crești după cum a mers data trecută.';
var FULL_EN='On your main exercises you progress based on how last time went: reps first, and at the top of the range, weight.',SHORT_EN='Today you progress based on how last time went.';

(async function(){
  var browser=await pw.chromium.launch();
  // o.now: ora de pe telefon; o.start: lunea primei săptămâni din program; o.extra: rânduri în plus în jurnal
  async function open(o){
    var ctx=await browser.newContext({viewport:{width:o.w||375,height:o.h||812},locale:'ro-RO',timezoneId:'Europe/Bucharest',isMobile:true,hasTouch:true});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage(),errors=[];
    page.on('pageerror',function(e){errors.push(e.message);});
    page.on('dialog',function(d){d.dismiss().catch(function(){});});
    await page.clock.install({time:new Date(o.now)});
    await page.goto('http://app.local/index.html');
    await page.evaluate(function(a){
      localStorage.clear();
      localStorage.setItem('onboarding_done','1');localStorage.setItem('installHintDismissed','1');
      localStorage.setItem('app_lang',a.lang||'ro');localStorage.setItem('kp_used','1');
      localStorage.setItem('gear_load',JSON.stringify(a.gear));
      localStorage.setItem('legacy_program','1');localStorage.setItem('program_cycle_start',a.start);localStorage.setItem('user_profile',JSON.stringify(a.profile));
      var KG=[22,24,20,14,18],st={version:1,rows:[]},t=Date.now()-40*864e5;
      var names=['Goblet squat','Sumo squat cu ganteră','Îndreptări românești cu gantere','Step-back lunges','Ridicări pe vârfuri'],sets=[4,3,4,3,3],lo=[8,10,8,8,15];
      a.dates.forEach(function(d,di){names.forEach(function(nm,i){
        for(var s=1;s<=sets[i];s++){t+=150000;st.rows.push({type:'antrenament',date:d,day:'MARȚI',exercise:nm,set:s,reps:lo[i]+Math.min(di,1),kg:KG[i],note:'',ts:t,sts:t});}
        st.rows.push({type:'rir',date:d,day:'MARȚI',exercise:nm,set:'',reps:2,kg:'',note:'ok',ts:t+20000});
      });t+=7*864e5-20*150000;});
      (a.extra||[]).forEach(function(r){st.rows.push(r);});
      // vinerea trecută e făcută: fără ea ar fi o săptămână de lipsă, iar fraza ar fi „Bine ai revenit” (v242)
      if(a.dates.indexOf('01.12.2026')>=0){var v=Date.parse('2026-12-04T18:00:00');[1,2,3].forEach(function(n){st.rows.push({type:'antrenament',date:'04.12.2026',day:'VINERI',exercise:'Hip thrust cu bara',set:n,reps:10,kg:40,note:'',ts:v+n*150000,sts:v+n*150000});});}
      localStorage.setItem('fitness_jurnal_v1',JSON.stringify(st));
    },{lang:o.lang,start:o.start,gear:GEAR,profile:PROFILE,dates:o.dates||['03.11.2026','10.11.2026','17.11.2026','24.11.2026','01.12.2026'],extra:o.extra});
    await page.reload();
    await page.waitForFunction(function(){return typeof sessList==='function'&&sessList().length>0;});
    await page.evaluate(function(){return document.fonts&&document.fonts.ready;});
    await page.evaluate(function(){showTab('azi');});await page.waitForTimeout(250);
    return {ctx:ctx,page:page,errors:errors};
  }
  function azi(){
    var c=document.getElementById('azi-content'),nav=document.querySelector('.nav,.tabbar,nav');
    var bl=[].map.call(c.querySelectorAll('.rb-block'),function(b){var r=b.getBoundingClientRect(),btn=b.querySelector('button');return {t:b.querySelector('b').innerText,warm:b.classList.contains('warm'),low:b.classList.contains('rb-mornlow'),btnBottom:btn?Math.round(btn.getBoundingClientRect().bottom+window.scrollY):0};});
    // din v209 cartonașele antrenorului stau sub antrenament (vezi test-azi-incep.js), deci nu se mai scade nimic la măsurat
    return {say:c.querySelector('.rb-say').innerText.replace(/\s+/g,' ').trim(),cap:c.querySelector('.rb-cap').innerText.replace(/\s+/g,' '),blocks:bl,navTop:nav?Math.round(nav.getBoundingClientRect().top):window.innerHeight};
  }
  var idx=function(a,name){for(var i=0;i<a.length;i++)if(a[i].t===name)return i;return -1;};

  // ── 1. Seara, săptămâna 6 din 8: fraza scurtă, regula la „De ce așa?”, antrenamentul întâi ──
  section('seara, săptămâna 6: fraza scurtă pe Azi, regula întreagă la „De ce așa?”');
  // lunea e făcută (altfel cartonașul „a rămas nefăcut antrenamentul de luni” apare sub antrenament)
  var LUNI=[1,2,3].map(function(s){return {type:'antrenament',date:'07.12.2026',day:'LUNI',exercise:'Împins cu gantere pe bancă',set:s,reps:10,kg:20,note:'',ts:Date.parse('2026-12-07T18:00:00')+s*150000,sts:Date.parse('2026-12-07T18:00:00')+s*150000};});
  var o=await open({now:'2026-12-08T18:40:00',start:'2026-11-02',extra:LUNI}),page=o.page;
  var a=await page.evaluate(azi);
  assert(/6 din 8/.test(a.cap),'ziua de probă e în săptămâna 6 din 8',a.cap);
  assert(a.say===SHORT_RO,'pe Azi stă fraza scurtă',a.say);
  await page.evaluate(function(){aziToggle('why');});await page.waitForTimeout(150);
  var why=await page.evaluate(function(){return document.querySelector('#azi-content .rb-panel').innerText.replace(/\s+/g,' ');});
  assert(why.indexOf(FULL_RO)>=0&&why.indexOf('Săptămâna 6 din 8.')>=0&&why.indexOf('Cât anume, scrie la fiecare exercițiu.')>=0,'„De ce așa?” păstrează regula întreagă și spune unde scrie cât',why);
  assert(why.indexOf('crești: repetări')<0,'fără prescurtarea „crești: repetări, apoi greutate”',why);
  await page.evaluate(function(){aziToggle('why');});await page.waitForTimeout(150);

  section('seara: antrenamentul întâi, „Dimineața” mai jos, fără fondul cald');
  var iA=idx(a.blocks,'Antrenamentul'),iD=idx(a.blocks,'Dimineața');
  assert(iA>=0&&iD>iA,'„Antrenamentul” vine înaintea „Dimineții”',a.blocks);
  assert(iD>=0&&a.blocks[iD].low&&!a.blocks[iD].warm,'„Dimineața” e rând simplu (fără fondul cald)',a.blocks[iD]);
  // v200: și pe 360×640 (acolo desenul de sus e mai scund)
  var sizes=[[320,568],[360,640],[360,740],[375,667],[390,844],[412,915]];
  for(var i=0;i<sizes.length;i++){
    await page.setViewportSize({width:sizes[i][0],height:sizes[i][1]});await page.waitForTimeout(200);
    var z=await page.evaluate(azi),b=z.blocks[idx(z.blocks,'Antrenamentul')];
    assert(b&&b.btnBottom<=z.navTop,'pe '+sizes[i].join('×')+', seara, butonul „Încep” al antrenamentului se vede fără derulare (cu somnul și energia pe ecran)',{btn:b&&b.btnBottom,nav:z.navTop});
  }
  await page.setViewportSize({width:375,height:812});
  await page.evaluate(function(){localStorage.setItem('morning_'+today(),JSON.stringify({}));});

  section('lista antrenamentului: aceeași frază scurtă');
  await page.evaluate(function(){showTab('lista');});await page.waitForTimeout(200);
  var lead=await page.evaluate(function(){return document.querySelector('#lista-content .rb-lead').innerText.replace(/\s+/g,' ').trim();});
  assert(lead===SHORT_RO,'pe listă stă fraza scurtă',lead);

  // ── 2. „Cum se face” ──
  section('„Cum se face” din antrenament: pașii și clipul întâi');
  var fisa=function(){
    var m=document.getElementById('guideModal'),body=document.getElementById('guideBody'),labs=[].map.call(body.querySelectorAll('.rb-lab'),function(x){return x.innerText.trim();});
    var vis=function(el){return !!(el&&el.offsetHeight>0);},ib=body.querySelector('.video-btn'),sc=m.querySelector('.modal-content');
    var how=null;[].forEach.call(body.querySelectorAll('.rb-lab'),function(x){if(!how&&/Cum se face|How to do it/.test(x.innerText))how=x;});
    return {show:m.classList.contains('show'),labs:labs,inBtn:vis(ib),inHref:ib?ib.getAttribute('href'):'',inCue:vis(body.querySelector('.video-cue')),inNote:vis(body.querySelector('.video-note')),
      stBtn:vis(document.getElementById('guideVideoBtn')),stCue:vis(document.getElementById('guideVideoCue')),stNote:vis(m.querySelector('.modal-content>.video-note')),
      btnCount:[].filter.call(m.querySelectorAll('.video-btn'),vis).length,howTop:how?Math.round(how.getBoundingClientRect().top-sc.getBoundingClientRect().top):-1,
      btnBottom:ib?Math.round(ib.getBoundingClientRect().bottom):0,vh:window.innerHeight,steps:!!body.querySelector('.rb-pasi li')||body.innerText.indexOf('Start:')>=0};
  };
  await page.evaluate(function(){startWorkout();});await page.waitForTimeout(250);
  await page.evaluate(function(){var b=[].filter.call(document.querySelectorAll('#sesiune-content .rb-two button'),function(x){return /Cum se face/.test(x.innerText);})[0];b.click();});await page.waitForTimeout(350);
  var g=await page.evaluate(fisa);
  assert(g.show&&g.labs[0]==='Cum se face'&&g.steps,'prima bucată a fișei e „Cum se face”, cu pașii',g.labs);
  assert(g.labs.indexOf('În planul tău')>0&&g.labs.indexOf('Cum crește')>0&&g.labs.indexOf('Ce notezi')>0&&g.labs.indexOf('Ce îți trebuie')>0,'restul fișei rămâne, dedesubt',g.labs);
  assert(g.inBtn&&/youtube\.com\/results\?search_query=/.test(g.inHref)&&g.inCue&&g.inNote,'clipul (cu „În clip, verifică”) stă imediat sub pași',g);
  assert(!g.stBtn&&!g.stCue&&!g.stNote&&g.btnCount===1,'butonul clipului apare o singură dată',g);
  for(var j=0;j<sizes.length;j++){
    await page.setViewportSize({width:sizes[j][0],height:sizes[j][1]});await page.waitForTimeout(200);
    var gz=await page.evaluate(fisa);
    assert(gz.howTop>=0&&gz.howTop<gz.vh*0.45,'pe '+sizes[j].join('×')+', pașii încep în prima jumătate a foii',gz.howTop);
    if(sizes[j][1]>=740)assert(gz.btnBottom<=gz.vh,'pe '+sizes[j].join('×')+', butonul clipului se vede fără derulare',{b:gz.btnBottom,vh:gz.vh});
  }
  await page.setViewportSize({width:375,height:812});
  await page.evaluate(function(){closeGuide();});await page.waitForTimeout(200);

  section('„Cum se face” din altă parte: fișa în ordinea ei obișnuită');
  await page.evaluate(function(){openGuideByName(encKey('Goblet squat'));});await page.waitForTimeout(300);
  var g2=await page.evaluate(fisa);
  assert(g2.labs[0]==='În planul tău'&&g2.labs[g2.labs.length-1]==='Cum se face','din Plan sau Progres: planul întâi, pașii la urmă',g2.labs);
  assert(!g2.inBtn&&g2.stBtn&&g2.btnCount===1,'clipul e la capătul foii, o singură dată',g2);
  await page.evaluate(function(){closeGuide();openMorningGuide(Object.keys(MORNING_GUIDES)[0]);});await page.waitForTimeout(250);
  var g3=await page.evaluate(function(){var b=document.getElementById('guideVideoBtn');return {cls:document.getElementById('guideModal').className};});
  assert(g3.cls.indexOf('how-first')<0,'ghidul rutinei de dimineață nu moștenește așezarea din antrenament',g3);
  assert(o.errors.length===0,'fără erori în pagină',o.errors);
  await o.ctx.close();

  // ── 3. Dimineața: rutina rămâne prima ──
  section('dimineața: „Dimineața” rămâne prima, cu fondul cald');
  o=await open({now:'2026-12-08T08:10:00',start:'2026-11-02'});
  a=await o.page.evaluate(azi);iA=idx(a.blocks,'Antrenamentul');iD=idx(a.blocks,'Dimineața');
  assert(iD>=0&&iD<iA&&a.blocks[iD].warm&&!a.blocks[iD].low,'înainte de prânz, ordinea zilei: Dimineața, apoi Antrenamentul',a.blocks);
  await o.ctx.close();
  o=await open({now:'2026-12-08T12:05:00',start:'2026-11-02'});
  a=await o.page.evaluate(azi);iA=idx(a.blocks,'Antrenamentul');iD=idx(a.blocks,'Dimineața');
  assert(iD>iA&&a.blocks[iD].low,'de la prânz, „Dimineața” coboară',a.blocks);
  await o.ctx.close();

  // ── 4. Prima dată: regula întreagă ──
  section('primul antrenament din săptămâna 3 a primului ciclu: regula întreagă, o singură zi');
  o=await open({now:'2026-12-08T18:40:00',start:'2026-11-23',dates:['24.11.2026','01.12.2026']});
  a=await o.page.evaluate(azi);
  assert(/3 din 8/.test(a.cap),'ziua de probă e în săptămâna 3 din 8',a.cap);
  assert(a.say===FULL_RO,'în ziua în care începi să crești, regula e spusă întreagă',a.say);
  await o.page.evaluate(function(){showTab('lista');});await o.page.waitForTimeout(200);
  lead=await o.page.evaluate(function(){return document.querySelector('#lista-content .rb-lead').innerText.replace(/\s+/g,' ').trim();});
  assert(lead===FULL_RO,'și pe listă, în aceeași zi',lead);
  await o.ctx.close();
  o=await open({now:'2026-12-10T18:40:00',start:'2026-11-23',dates:['24.11.2026','01.12.2026','08.12.2026']});
  a=await o.page.evaluate(azi);
  assert(/3 din 8/.test(a.cap)&&a.say===SHORT_RO,'la al doilea antrenament din aceeași săptămână, fraza scurtă',{cap:a.cap,say:a.say});
  await o.ctx.close();
  o=await open({now:'2026-12-08T18:40:00',start:'2026-11-23',dates:['24.11.2026','01.12.2026'],extra:[]});
  await o.page.evaluate(function(){localStorage.setItem('cycles_completed','1');renderToday();});await o.page.waitForTimeout(150);
  a=await o.page.evaluate(azi);
  assert(a.say!==FULL_RO,'într-un ciclu următor regula nu se mai spune întreagă',a.say);
  await o.ctx.close();

  // ── 5. Engleză ──
  section('în engleză');
  o=await open({now:'2026-12-08T18:40:00',start:'2026-11-02',lang:'en'});
  a=await o.page.evaluate(azi);
  assert(a.say===SHORT_EN,'fraza scurtă e tradusă',a.say);
  await o.page.evaluate(function(){aziToggle('why');});await o.page.waitForTimeout(200);
  why=await o.page.evaluate(function(){return document.querySelector('#azi-content .rb-panel').innerText.replace(/\s+/g,' ');});
  assert(why.indexOf(FULL_EN)>=0&&why.indexOf('Week 6 of 8.')>=0&&why.indexOf('How much is written on each exercise.')>=0,'„De ce așa?” e tradus întreg',why);
  await o.page.evaluate(function(){startWorkout();});await o.page.waitForTimeout(250);
  await o.page.evaluate(function(){document.querySelectorAll('#sesiune-content .rb-two button')[1].click();});await o.page.waitForTimeout(400);
  var ge=await o.page.evaluate(function(){var b=document.getElementById('guideBody');return b.innerText.replace(/\s+/g,' ');});
  assert(!/[ăâîșț]/i.test(ge.replace(/Goblet squat/g,'')),'fișa deschisă din antrenament nu are text românesc rămas',(ge.match(/[^.]*[ăâîșț][^.]*/i)||[''])[0]);
  assert(/The reference is the steps above/.test(ge),'nota de sub clip e tradusă',ge.slice(0,400));
  assert(o.errors.length===0,'fără erori în pagină (en)',o.errors);
  await o.ctx.close();

  await browser.close();
  console.log('\n'+pass+' trecute, '+fail+' FAIL');
  process.exit(fail?1:0);
})();
