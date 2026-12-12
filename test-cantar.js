// Verificările v204, cântarul în Progres (ownerul, 12 dec 2026: „găsesc cam greu cântarul”; apoi: „nu l-aș vrea pe Azi… te forțează
// să te cântărești și psihologic ai o vină”). Înainte, cântarul stătea doar la Nutriție, iar Progres → Greutatea spunea „Te cântărești
// la Nutriție”, fără buton. Acum:
//   - Progres → Greutatea are „Mă cântăresc” sus (un buton cu chenar, nu plin; cât azi nu te-ai cântărit), iar fără nicio cântărire
//     „Mă cântăresc”; „Te cântărești la Nutriție” / „Merg la Nutriție” nu mai apar; eticheta „Corpul” spune „aici te și cântărești”;
//   - după cântărirea din Progres, punctul galben de pe Nutriție se stinge;
//   - PAZA: pe Azi nu apare nimic despre cântar, nici în zilele de cântar (alegerea ownerului: fără vină);
//   - Nutriția își păstrează cântarul; la fel în engleză.
//   node test-cantar.js        (are nevoie de Playwright cu Chromium)
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările nu au rulat.');process.exit(1);}
var ROOT=__dirname,pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
function section(t){console.log('\n▸ '+t);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var GEAR={bars:[{id:'mare',name:'Bara mare',kg:20}],handle:2,plates:[20,10,5,2.5,1.25,1,0.5],dbStep:null};
var PROFILE={sex:'M',age:35,height:180,weight:83,name:'Test',bodySet:1};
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
  function sheet(){var s=document.getElementById('aziSheet');return s&&s.offsetHeight?s.innerText.replace(/\s+/g,' '):'';}
  function weightPage(){
    var c=document.getElementById('progres-content'),btn=[].filter.call(c.querySelectorAll('button'),function(b){return b.offsetHeight&&/^nutScaleOpen\(\)$/.test(b.getAttribute('onclick')||'');})[0];
    var nav=document.querySelector('nav.bnav');
    return {txt:c.innerText.replace(/\s+/g,' '),btn:btn&&btn.innerText.trim(),primary:!!(btn&&btn.classList.contains('rb-primary')),
      btnBottom:btn?Math.round(btn.getBoundingClientRect().bottom+scrollY):0,nav:nav?Math.round(nav.getBoundingClientRect().top):innerHeight};
  }

  // ── 1. Zi de cântar (marți): pe Azi nimic despre cântar ──
  section('Azi, într-o zi de cântar: nimic despre cântar (fără vină)');
  var o=await open({scale:[1,4]}),page=o.page;
  var azi=await page.evaluate(function(){return document.getElementById('azi-content').innerText;});
  assert(!/[Cc]ântar|cântăr/.test(azi),'pe Azi nu scrie nimic despre cântar',azi.slice(0,300));
  var nut=await page.evaluate(function(){showTab('nutritie');return document.querySelector('#nut-content .rb-nscale button').innerText.trim();});
  assert(nut==='Mă cântăresc','Nutriția își păstrează cântarul',nut);
  await o.ctx.close();

  // ── 2. Punctul galben ──
  section('Ziua de cântar: punctul galben de pe Nutriție, ca înainte');
  o=await open({scale:[1,4]});page=o.page;
  var dot0=await page.evaluate(function(){return document.querySelectorAll('nav.bnav .nb')[3].classList.contains('dot');});
  assert(dot0,'în ziua de cântar, punctul galben de pe Nutriție e aprins (ca înainte)',dot0);

  // ── 3. Progres → Greutatea ──
  section('Progres → Greutatea: te cântărești chiar acolo');
  await page.evaluate(function(){showTab('progres');progGo('main');});await page.waitForTimeout(250);
  var lab=await page.evaluate(function(){return [].map.call(document.querySelectorAll('#progres-content .rb-lab'),function(l){return l.innerText.replace(/\s+/g,' ').trim();}).filter(function(t){return /^Corpul/.test(t);})[0];});
  assert(lab==='Corpul aici te și cântărești','eticheta „Corpul” spune că aici te și cântărești (nu „cântarul e la Nutriție”)',lab);
  await page.evaluate(function(){progGo('greutate');});await page.waitForTimeout(250);
  var w=await page.evaluate(weightPage);
  assert(w.btn==='Mă cântăresc'&&!w.primary,'sus: butonul cu chenar „Mă cântăresc” (nu plin, nu te împinge)',w);
  assert(w.btnBottom<=w.nav,'butonul se vede fără derulare',w);
  assert(w.txt.indexOf('Te cântărești la Nutriție')<0,'„Te cântărești la Nutriție” nu mai apare',w.txt.slice(0,300));
  await page.evaluate(function(){[].filter.call(document.querySelectorAll('#progres-content button'),function(b){return b.getAttribute('onclick')==='nutScaleOpen()';})[0].click();});await page.waitForTimeout(300);
  sh=await page.evaluate(sheet);
  assert(/Cât arată cântarul\?/.test(sh),'butonul deschide foaia cântarului',sh.slice(0,100));
  await page.evaluate(function(){document.getElementById('nutWIn').value='82,6';nutWSave();});await page.waitForTimeout(300);
  w=await page.evaluate(weightPage);
  var dot=await page.evaluate(function(){return document.querySelectorAll('nav.bnav .nb')[3].classList.contains('dot');});
  assert(!dot,'după cântărirea din Progres, punctul galben de pe Nutriție se stinge',dot);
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
  var enAzi=await page.evaluate(function(){return document.getElementById('azi-content').innerText;});
  assert(!/scale|[Ww]eigh/.test(enAzi),'Today: nothing about the scale',enAzi.slice(0,200));
  await page.evaluate(function(){showTab('progres');progGo('main');});await page.waitForTimeout(250);
  var en=await page.evaluate(function(){return document.getElementById('progres-content').innerText;});
  assert(/you also weigh in here/.test(en),'Progress: „you also weigh in here”',en.slice(0,50));
  await page.evaluate(function(){progGo('greutate');});await page.waitForTimeout(250);
  w=await page.evaluate(weightPage);
  assert(w.btn==='Weigh in','Weight: „Weigh in”',w.btn);
  assert(!/[ăâîșțĂÂÎȘȚ]/.test(w.txt.replace(/Greutatea/g,'')),'Weight: fără cuvinte rămase în română',w.txt.slice(0,300));
  assert(!o.errors.length,'fără erori în pagină',o.errors);
  await o.ctx.close();

  await browser.close();
  console.log('\n'+pass+' trecute, '+fail+' FAIL');
  process.exit(fail?1:0);
})().catch(function(e){console.log(e);process.exit(1);});
