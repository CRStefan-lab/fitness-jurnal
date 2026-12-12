// Verificările v204, „cântarul la vedere” (ownerul, 12 dec 2026: „găsesc cam greu cântarul”).
// Înainte: cântarul stătea doar la Nutriție, sub cele trei repere (sub marginea ecranului pe un telefon obișnuit), iar Progres → Greutate
// spunea „Te cântărești la Nutriție”, fără buton. Acum:
//   - pe Azi, în zilele de cântar (`scale_days`), un singur rând „Cântarul” lângă somn și energie: „Mă cântăresc” → foaia cântarului;
//     după cântărire rândul arată cifra de azi și „Schimb”; în celelalte zile rândul nu apare; nici când te uiți la altă zi;
//   - Progres → Greutatea are „Mă cântăresc azi” sus (cât azi nu te-ai cântărit), iar fără nicio cântărire „Mă cântăresc”;
//     „Te cântărești la Nutriție” nu mai apare; eticheta „Corpul” spune „aici te și cântărești”;
//   - seara, fără cartonașe de la antrenor, „Încep” se vede fără derulare și într-o zi de cântar (rândul nou nu-l împinge sub ecran);
//   - la fel în engleză.
//   node test-cantar.js        (are nevoie de Playwright cu Chromium)
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările nu au rulat.');process.exit(1);}
var ROOT=__dirname,pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
function section(t){console.log('\n▸ '+t);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var GEAR={bars:[{id:'mare',name:'Bara mare',kg:20}],handle:2,plates:[20,10,5,2.5,1.25,1,0.5],dbStep:null};
var PROFILE={sex:'M',age:35,height:180,weight:83,name:'Test',bodySet:1};
// lunea e făcută, ca să nu apară cartonașul „a rămas nefăcut antrenamentul de luni”
var LUNI=[1,2,3].map(function(s){var t=Date.parse('2026-12-07T18:00:00')+s*150000;return {type:'antrenament',date:'07.12.2026',day:'LUNI',exercise:'Împins cu gantere pe bancă',set:s,reps:10,kg:20,note:'',ts:t,sts:t};});

(async function(){
  var browser=await pw.chromium.launch();
  // o.scale: zilele de cântar (0 = luni); o.weights: câte cântăriri vechi; o.now: ora de pe telefon (marți, 8 dec. 2026)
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
    await page.clock.install({time:new Date(o.now||'2026-12-08T18:40:00+02:00')});
    await page.goto('http://app.local/index.html');
    await page.evaluate(function(a){
      localStorage.clear();
      localStorage.setItem('onboarding_done','1');localStorage.setItem('installHintDismissed','1');
      localStorage.setItem('app_lang',a.lang||'ro');localStorage.setItem('kp_used','1');
      localStorage.setItem('gear_load',JSON.stringify(a.gear));
      localStorage.setItem('legacy_program','1');localStorage.setItem('program_cycle_start','2026-11-02');localStorage.setItem('user_profile',JSON.stringify(a.profile));
      localStorage.setItem('scale_days',JSON.stringify(a.scale));
      var KG=[22,24,20,14,18],st={version:1,rows:[]},t=Date.now()-40*864e5;
      var names=['Goblet squat','Sumo squat cu ganteră','Îndreptări românești cu gantere','Step-back lunges','Ridicări pe vârfuri'],sets=[4,3,4,3,3],lo=[8,10,8,8,15];
      ['03.11.2026','10.11.2026','17.11.2026','24.11.2026','01.12.2026'].forEach(function(d,di){names.forEach(function(nm,i){
        for(var s=1;s<=sets[i];s++){t+=150000;st.rows.push({type:'antrenament',date:d,day:'MARȚI',exercise:nm,set:s,reps:lo[i]+Math.min(di,1),kg:KG[i],note:'',ts:t,sts:t});}
        st.rows.push({type:'rir',date:d,day:'MARȚI',exercise:nm,set:'',reps:2,kg:'',note:'ok',ts:t+20000});
      });t+=7*864e5-20*150000;});
      a.luni.forEach(function(r){st.rows.push(r);});
      ['13.11.2026','17.11.2026','20.11.2026','24.11.2026','27.11.2026','01.12.2026','04.12.2026'].slice(0,a.weights).forEach(function(d,i){
        st.rows.push({type:'masuratoare',date:d,day:'',note:'',weight:(84.2-i*0.2).toFixed(1),ts:1000+i});});
      localStorage.setItem('fitness_jurnal_v1',JSON.stringify(st));
    },{lang:o.lang,gear:GEAR,profile:PROFILE,scale:o.scale,weights:o.weights==null?7:o.weights,luni:LUNI});
    await page.reload();
    await page.waitForFunction(function(){return typeof sessList==='function'&&sessList().length>0;});
    await page.evaluate(function(){return document.fonts&&document.fonts.ready;});
    await page.evaluate(function(){showTab('azi');});await page.waitForTimeout(250);
    return {ctx:ctx,page:page,errors:errors};
  }
  function row(){
    var r=document.querySelector('#azi-content .rb-scl');if(!r||!r.offsetHeight)return null;
    var b=r.querySelector('button'),coach=document.querySelector('#azi-content .rb-coach');
    return {txt:r.innerText.replace(/\s+/g,' ').trim(),btn:b&&b.innerText.trim(),inCoach:!!(coach&&coach.contains(r)),h:Math.round(r.getBoundingClientRect().height),
      bottom:Math.round(r.getBoundingClientRect().bottom),btnH:b?Math.round(b.getBoundingClientRect().height):0};
  }
  function sheet(){var s=document.getElementById('aziSheet');return s&&s.classList.contains('open')?s.innerText.replace(/\s+/g,' '):(s&&getComputedStyle(s).display!=='none'&&s.offsetHeight?s.innerText.replace(/\s+/g,' '):'');}
  function inc(){
    var c=document.getElementById('azi-content'),nav=document.querySelector('nav.bnav'),b=null;
    [].forEach.call(c.querySelectorAll('.rb-block'),function(x){if(x.querySelector('b').innerText==='Antrenamentul')b=x.querySelector('button');});
    var coach=c.querySelector('.rb-coach'),first=c.querySelector('.rb-block'),cards=0;
    if(coach&&first)cards=Math.max(0,Math.round(first.getBoundingClientRect().top-coach.getBoundingClientRect().bottom));
    return {btn:b?Math.round(b.getBoundingClientRect().bottom+scrollY):0,cards:cards,nav:nav?Math.round(nav.getBoundingClientRect().top):innerHeight};
  }
  function weightPage(){
    var c=document.getElementById('progres-content'),btn=[].filter.call(c.querySelectorAll('button'),function(b){return b.offsetHeight&&/^nutScaleOpen\(\)$/.test(b.getAttribute('onclick')||'');})[0];
    var nav=document.querySelector('nav.bnav');
    return {txt:c.innerText.replace(/\s+/g,' '),btn:btn&&btn.innerText.trim(),primary:!!(btn&&btn.classList.contains('rb-primary')),
      btnBottom:btn?Math.round(btn.getBoundingClientRect().bottom+scrollY):0,nav:nav?Math.round(nav.getBoundingClientRect().top):innerHeight};
  }

  // ── 1. Zi de cântar (marți), seara ──
  section('Azi, într-o zi de cântar: rândul „Cântarul” lângă somn și energie');
  var o=await open({scale:[1,4]}),page=o.page;
  var r=await page.evaluate(row);
  assert(r&&r.inCoach,'rândul „Cântarul” e pe Azi, în blocul antrenorului',r);
  assert(r&&/^Cântarul zi de cântar/.test(r.txt)&&r.btn==='Mă cântăresc','spune „zi de cântar” și are „Mă cântăresc”',r);
  assert(r&&r.btnH>=40,'butonul se atinge ușor (cel puțin 40 px)',r);
  await page.evaluate(function(){document.querySelector('#azi-content .rb-scl button').click();});await page.waitForTimeout(300);
  var sh=await page.evaluate(sheet);
  assert(/Cât arată cântarul\?/.test(sh)&&/Păstrez/.test(sh),'„Mă cântăresc” deschide foaia cântarului',sh.slice(0,120));
  await page.evaluate(function(){document.getElementById('nutWIn').value='82,4';nutWSave();});await page.waitForTimeout(300);
  var saved=await page.evaluate(function(){return nutWToday();});
  assert(saved===82.4,'cântărirea de azi e notată',saved);
  r=await page.evaluate(row);
  assert(r&&/82,4 kg azi/.test(r.txt)&&r.btn==='Schimb','după cântărire, rândul arată cifra de azi și „Schimb” (Azi s-a redesenat)',r);
  var dot=await page.evaluate(function(){var b=document.querySelectorAll('nav.bnav .nb')[3];return b.classList.contains('dot')||!!b.getAttribute('aria-label');});
  assert(!dot,'punctul galben de pe Nutriție a plecat după cântărire',dot);
  await page.evaluate(function(){document.querySelector('#azi-content .rb-scl button').click();});await page.waitForTimeout(300);
  sh=await page.evaluate(sheet)+' '+(await page.evaluate(function(){var i=document.getElementById('nutWIn');return i?i.value:'';}));
  assert(/Șterg cântărirea/.test(sh)&&/82,4/.test(sh),'„Schimb” redeschide foaia cu cifra de azi (și se poate șterge)',sh.slice(0,160));
  await page.evaluate(function(){closeAziSheet(true);});await page.waitForTimeout(200);

  section('Azi, altă zi aleasă sus: fără rândul cântarului');
  await page.evaluate(function(){var d=new Date();d.setDate(d.getDate()-1);aziGoDate(d.toISOString().slice(0,10));});await page.waitForTimeout(250);
  r=await page.evaluate(row);
  assert(!r,'când te uiți la altă zi, rândul nu apare',r);
  await o.ctx.close();

  section('Azi, seara, zi de cântar, fără cartonașe: „Încep” tot se vede fără derulare');
  o=await open({scale:[1]});page=o.page;
  var sizes=[[320,568],[360,640],[360,740],[375,667],[390,844],[412,915]];
  for(var i=0;i<sizes.length;i++){
    await page.setViewportSize({width:sizes[i][0],height:sizes[i][1]});await page.waitForTimeout(200);
    var z=await page.evaluate(inc),rr=await page.evaluate(row);
    assert(rr,'pe '+sizes[i].join('×')+' rândul cântarului e acolo',rr);
    assert(z.btn&&z.btn-z.cards<=z.nav,'pe '+sizes[i].join('×')+', „Încep” se vede fără derulare, cu cântarul, somnul și energia pe ecran',z);
    assert(rr&&rr.h<=56,'pe '+sizes[i].join('×')+' rândul cântarului are un singur rând (cât somnul)',rr);
  }
  assert(!o.errors.length,'fără erori în pagină',o.errors);
  await o.ctx.close();

  // ── 2. Zi fără cântar ──
  section('Azi, într-o zi fără cântar: rândul nu apare');
  o=await open({scale:[0,4]});page=o.page;
  r=await page.evaluate(row);
  assert(!r,'marțea nu e zi de cântar: rândul nu apare',r);

  // ── 3. Progres → Greutatea ──
  section('Progres → Greutatea: te cântărești chiar acolo');
  await page.evaluate(function(){showTab('progres');progGo('main');});await page.waitForTimeout(250);
  var lab=await page.evaluate(function(){return [].map.call(document.querySelectorAll('#progres-content .rb-lab'),function(l){return l.innerText.replace(/\s+/g,' ').trim();}).filter(function(t){return /^Corpul/.test(t);})[0];});
  assert(lab==='Corpul aici te și cântărești','eticheta „Corpul” spune că aici te și cântărești (nu „cântarul e la Nutriție”)',lab);
  await page.evaluate(function(){progGo('greutate');});await page.waitForTimeout(250);
  var w=await page.evaluate(weightPage);
  assert(w.btn==='Mă cântăresc azi'&&w.primary,'sus: butonul plin „Mă cântăresc azi”',w.btn);
  assert(w.btnBottom<=w.nav,'butonul se vede fără derulare',w);
  assert(w.txt.indexOf('Te cântărești la Nutriție')<0,'„Te cântărești la Nutriție” nu mai apare',w.txt.slice(0,300));
  await page.evaluate(function(){[].filter.call(document.querySelectorAll('#progres-content button'),function(b){return b.getAttribute('onclick')==='nutScaleOpen()';})[0].click();});await page.waitForTimeout(300);
  sh=await page.evaluate(sheet);
  assert(/Cât arată cântarul\?/.test(sh),'butonul deschide foaia cântarului',sh.slice(0,100));
  await page.evaluate(function(){document.getElementById('nutWIn').value='82,6';nutWSave();});await page.waitForTimeout(300);
  w=await page.evaluate(weightPage);
  assert(!w.btn,'după cântărire butonul pleacă (cifra de azi e prima în listă, se atinge ca s-o corectezi)',w.btn);
  assert(/82,6 kg/.test(w.txt)&&/Greutatea/.test(w.txt),'rămâi pe Greutatea, cu cifra nouă',w.txt.slice(0,200));
  assert(!o.errors.length,'fără erori în pagină',o.errors);
  await o.ctx.close();

  section('Progres → Greutatea fără nicio cântărire: „Mă cântăresc”');
  o=await open({scale:[0,4],weights:0});page=o.page;
  await page.evaluate(function(){showTab('progres');progGo('greutate');});await page.waitForTimeout(250);
  w=await page.evaluate(weightPage);
  assert(w.btn==='Mă cântăresc'&&w.primary,'fără cântăriri: butonul plin „Mă cântăresc” (nu „Merg la Nutriție”)',w);
  assert(w.txt.indexOf('Merg la Nutriție')<0&&w.txt.indexOf('Te cântărești la Nutriție')<0,'fără trimiterea la Nutriție',w.txt.slice(0,300));
  await o.ctx.close();

  // ── 4. Engleza ──
  section('[en] la fel în engleză');
  o=await open({scale:[1,4],lang:'en'});page=o.page;
  r=await page.evaluate(row);
  assert(r&&/The scale/.test(r.txt)&&/weigh-in day/.test(r.txt)&&r.btn==='Weigh in','pe Today: „The scale · weigh-in day · Weigh in”',r);
  await page.evaluate(function(){showTab('progres');progGo('main');});await page.waitForTimeout(250);
  var en=await page.evaluate(function(){return document.getElementById('progres-content').innerText;});
  assert(/you also weigh in here/.test(en),'Progress: „you also weigh in here”',en.slice(0,50));
  await page.evaluate(function(){progGo('greutate');});await page.waitForTimeout(250);
  w=await page.evaluate(weightPage);
  assert(w.btn==='Weigh in today','Weight: „Weigh in today”',w.btn);
  assert(!/[ăâîșțĂÂÎȘȚ]/.test(w.txt.replace(/Greutatea/g,'')),'Weight: fără cuvinte rămase în română',w.txt.slice(0,300));
  assert(!o.errors.length,'fără erori în pagină',o.errors);
  await o.ctx.close();

  await browser.close();
  console.log('\n'+pass+' trecute, '+fail+' FAIL');
  process.exit(fail?1:0);
})().catch(function(e){console.log(e);process.exit(1);});
