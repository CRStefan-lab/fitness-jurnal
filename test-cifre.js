// Verificările v197 — cifrele scrise la fel peste tot și Jurnalul, a treia bucată din „e prea mult scris și cifre?” (ownerul, 8 dec 2026).
// PAZA, pe ecranele mari ale aplicației (Azi, lista, setul, pauza, Jurnalul, rezumatul săptămânii, Progres, Nutriție, Plan), în română:
//   - nicio zecimală cu punct („82.4 kg”, „6.8”): zecimalele au virgulă, punctul desparte doar miile;
//   - greutatea întâi, repetările după („20 kg × 9”), nu „9×20”;
//   - nicio literă sub 13 px (în afară de textul desenat în grafice și de cifra din bulina „De ce așa?” de la set).
// Plus Jurnalul: seturile ca în rest, cu numărul setului în față; explicațiile panoului sub un singur „De ce așa?”, cu cifrele omului la vedere.
//   node test-cifre.js        (are nevoie de Playwright cu Chromium)
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările nu au rulat.');process.exit(1);}
var ROOT=__dirname,pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
function section(t){console.log('\n▸ '+t);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var GEAR={bars:[{id:'mare',name:'Bara mare',kg:20}],handle:2,plates:[20,10,5,2.5,1.25,1,0.5],dbStep:null};
var PROFILE={sex:'M',age:35,height:180,weight:82.4,name:'Test',bodySet:1};

// Textul vizibil de pe ecran, cu mărimea literei și cu ce e „suspect”: zecimale cu punct, N×N fără kg
function scan(){
  var out={small:[],dot:[],rx:[]},w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),n;
  while((n=w.nextNode())){
    var t=n.nodeValue.replace(/\s+/g,' ').trim(),el=n.parentElement;if(!t||!el)continue;
    var hid=false;for(var a=el;a&&a.nodeType===1;a=a.parentElement){var cs=getComputedStyle(a);if(cs.display==='none'||cs.visibility==='hidden'||parseFloat(cs.opacity)===0){hid=true;break;}if(a.tagName==='DETAILS'&&!a.open&&el.closest('summary')===null){hid=true;break;}}
    if(hid)continue;
    var rg=document.createRange();rg.selectNodeContents(n);var q=rg.getBoundingClientRect();if(q.width<1||q.height<1)continue;
    var fsz=parseFloat(getComputedStyle(el).fontSize),svg=!!el.closest('svg'),bullet=!!el.closest('.why-row>b');
    if(fsz<13&&!svg&&!bullet)out.small.push(fsz+'px „'+t.slice(0,40)+'”');
    // zecimală cu punct: 82.4, 6.8 (nu date „08.12.2026”, nu mii „13.182”, nu versiuni)
    if(/(^|[^\d.])\d+\.\d{1,2}(?![\d.])/.test(t)&&!/\d{1,2}\.\d{1,2}(\.\d{2,4})?\s*(–|—|-|$)/.test(t.replace(/\d+\.\d{1,2}(?![\d.])\s*(kg|cm|%|\/10)/g,'X')))out.dot.push(t.slice(0,60));
    else if(/\d\.\d{1,2}\s*(kg|cm|%)/.test(t))out.dot.push(t.slice(0,60));
    // repetări × kg pe dos sau fără unitate: „9×20”, „5× 11 kg” (seturi × repetări din Plan, „4 × 8–12”, e altceva și rămâne)
    if(/\d\s?[×x]\s?\d/.test(t)&&!/kg\s?×/.test(t)&&!/\d\s×\s\d+–\d+/.test(t)&&!/\d+ ?× ?\d+ ?(px|mm)/.test(t))out.rx.push(t.slice(0,60));
    if(/\d×\s/.test(t))out.rx.push(t.slice(0,60));
  }
  return out;
}

(async function(){
  var browser=await pw.chromium.launch();
  async function open(lang,w,h){
    var ctx=await browser.newContext({viewport:{width:w||375,height:h||812},locale:'ro-RO',timezoneId:'Europe/Bucharest',isMobile:true,hasTouch:true});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage(),errors=[];
    page.on('pageerror',function(e){errors.push(e.message);});
    page.on('dialog',function(d){d.dismiss().catch(function(){});});
    await page.clock.install({time:new Date('2026-12-08T18:40:00')});
    await page.goto('http://app.local/index.html');
    await page.evaluate(function(a){
      localStorage.clear();
      localStorage.setItem('onboarding_done','1');localStorage.setItem('installHintDismissed','1');
      localStorage.setItem('app_lang',a.lang);localStorage.setItem('kp_used','1');
      localStorage.setItem('gear_load',JSON.stringify(a.gear));
      localStorage.setItem('legacy_program','1');localStorage.setItem('program_cycle_start','2026-11-02');localStorage.setItem('user_profile',JSON.stringify(a.profile));
      // cinci săptămâni de marți (picioare) și luni (piept), cu greutăți cu zecimale; cântar și note de somn și energie cu zecimale la medie
      var st={version:1,rows:[]},t=Date.parse('2026-11-02T18:00:00');
      var MA=[['Goblet squat',4,22.5,9],['Sumo squat cu ganteră',3,24,10],['Îndreptări românești cu gantere',4,20,8],['Step-back lunges',3,12.5,8],['Ridicări pe vârfuri',3,18,15]];
      var LU=[['Împins gantere bancă înclinată 30–45°',4,17.5,9],['Ridicări laterale cu gantere',3,7.5,12],['Flotări',3,0,12]];
      for(var wk=0;wk<6;wk++){
        [[0,'LUNI',LU],[1,'MARȚI',MA]].forEach(function(dd){
          var d=new Date(2026,10,2+wk*7+dd[0]);if(d>=new Date(2026,11,8))return;
          var ro=String(d.getDate()).padStart(2,'0')+'.'+String(d.getMonth()+1).padStart(2,'0')+'.'+d.getFullYear();
          dd[2].forEach(function(x){for(var s=1;s<=x[1];s++){t+=150000;st.rows.push({type:'antrenament',date:ro,day:dd[1],exercise:x[0],set:s,reps:x[3]+Math.min(wk,2),kg:x[2],note:'',ts:t,sts:t});}
            st.rows.push({type:'rir',date:ro,day:dd[1],exercise:x[0],set:'',reps:2,kg:'',note:'ok',ts:t+20000});});
          st.rows.push({type:'rating',date:ro,day:dd[1],exercise:'sleep',set:'',reps:'',kg:'',note:String(dd[0]?7:8),ts:d.getTime()+3600000});
          st.rows.push({type:'rating',date:ro,day:dd[1],exercise:'energy',set:'',reps:'',kg:'',note:String(dd[0]?6:7),ts:d.getTime()+3700000});
          st.rows.push({type:'masuratoare',date:ro,day:'',note:'',weight:(83.2-wk*0.3-dd[0]*0.1).toFixed(1),ts:d.getTime()+3*3600000});
        });
      }
      localStorage.setItem('fitness_jurnal_v1',JSON.stringify(st));
    },{lang:lang,gear:GEAR,profile:PROFILE});
    await page.reload();
    await page.waitForFunction(function(){return typeof sessList==='function'&&sessList().length>0;});
    await page.evaluate(function(){return document.fonts&&document.fonts.ready;});
    return {ctx:ctx,page:page,errors:errors};
  }
  var o=await open('ro'),page=o.page;
  var step=async function(fn,arg){var r=await page.evaluate(fn,arg);await page.clock.runFor(500);await page.waitForTimeout(180);return r;};
  var check=async function(name,opt){
    opt=opt||{};
    var r=await page.evaluate(scan);
    assert(r.dot.length===0,name+': nicio zecimală cu punct',r.dot.slice(0,4));
    assert(r.rx.length===0,name+': greutatea întâi, repetările după (niciun „9×20”)',r.rx.slice(0,4));
    if(!opt.anySize)assert(r.small.length===0,name+': nicio literă sub 13 px',r.small.slice(0,5));
  };

  // ── Jurnalul ──
  section('Jurnalul: seturile ca în rest, virgulă la zecimale, explicațiile sub „De ce așa?”');
  await step(function(){showTab('istoric');changeWeek(-1);});
  await step(function(){var c=document.querySelectorAll('#istoric-content .hist-card.trained, .hist-card.trained');[].forEach.call(c,function(x){x.classList.add('open');});});
  var j=await page.evaluate(function(){
    var chips=[].map.call(document.querySelectorAll('.hist-set:not(.add)'),function(b){return b.innerText.replace(/\s+/g,' ').trim();});
    var notes=[].map.call(document.querySelectorAll('.hist-ex.note'),function(b){return b.innerText.replace(/\s+/g,' ').trim();});
    var p=document.getElementById('volumePanel'),d=p?p.querySelector('details.vol-why'):null;
    return {chips:chips,notes:notes,hasWhy:!!d,open:d?d.open:null,sum:d?d.querySelector('summary').innerText.trim():'',vis:p?p.innerText.replace(/\s+/g,' '):'',facts:[].map.call(p?p.querySelectorAll('.vol-facts .vol-note'):[],function(x){return x.innerText.replace(/\s+/g,' ').trim();}),
      paras:d?d.querySelectorAll('p.vol-note').length:0,loose:p?[].filter.call(p.querySelectorAll('.vol-panel>p.vol-note'),function(x){return x.offsetHeight>0;}).map(function(x){return x.className+': '+x.innerText.slice(0,90);}):null};
  });
  assert(j.chips.length>=20,'ziua deschisă are seturile ei',j.chips.length);
  assert(j.chips.indexOf('1 22,5 kg × 11')>=0&&j.chips.indexOf('1 17,5 kg × 11')>=0,'un set e scris „1 22,5 kg × 11”: numărul setului, greutatea cu virgulă, apoi repetările',j.chips.slice(0,8));
  assert(j.chips.some(function(c){return /^\d 1\d repetări$/.test(c);}),'setul fără greutate (flotări) spune „12 repetări”',j.chips.filter(function(c){return c.indexOf('kg')<0;}).slice(0,3));
  assert(!j.chips.some(function(c){return /S\d|\d×\d|\d\.\d/.test(c);}),'niciun „S1 · 9×20” și niciun punct la zecimale',j.chips.filter(function(c){return /S\d|\d×\d|\d\.\d/.test(c);}).slice(0,3));
  assert(j.notes.length>0&&j.notes.every(function(n){return !/\d\.\d/.test(n);})&&j.notes.some(function(n){return /Cântar: \d+,\d kg/.test(n);}),'cântarul din zi e scris cu virgulă',j.notes.slice(0,3));
  assert(j.hasWhy&&j.open===false&&j.sum==='De ce așa?','sub bare e un singur „De ce așa?”, închis',j);
  assert(j.loose&&j.loose.every(function(x){return /vol-warn/.test(x);})&&j.paras>=3,'explicațiile stau toate sub el; pe dinafară rămâne cel mult avertismentul (tragi mai puțin decât împingi)',{loose:j.loose,paras:j.paras});
  assert(!/OMS 2020|Iversen|Se numără exercițiile mari/.test(j.vis),'cât e închis, explicațiile nu se văd',j.vis.slice(-200));
  assert(j.facts.some(function(x){return /^Exerciții mici: \d+ (de )?seturi/.test(x);})&&j.facts.some(function(x){return /^Mișcare: \d+ din 150 de minute/.test(x);}),'cifrele tale rămân la vedere: exercițiile mici și minutele de mișcare',j.facts);
  await check('Jurnalul');
  await page.click('#volumePanel details.vol-why summary');await page.waitForTimeout(200);
  var jo=await page.evaluate(function(){var p=document.getElementById('volumePanel');return {open:p.querySelector('details').open,t:p.innerText.replace(/\s+/g,' ')};});
  assert(jo.open&&/OMS 2020/.test(jo.t)&&/Iversen 2021/.test(jo.t)&&/Se numără exercițiile mari/.test(jo.t)&&/O notezi pe Azi/.test(jo.t)&&/Exercițiile mici lucrează un singur mușchi/.test(jo.t),'atins, „De ce așa?” arată toate explicațiile, cu sursele lor',jo.t.slice(-400));
  await check('Jurnalul, cu „De ce așa?” deschis');
  await step(function(){var b=document.querySelector('.hist-set:not(.add)');b.click();});
  var ed=await page.evaluate(function(){var m=document.querySelector('.modal.show');return !!m;});
  assert(ed,'un set din Jurnal se atinge în continuare ca să-l corectezi');
  await step(function(){var m=document.querySelector('.modal.show');if(m)m.classList.remove('show');});

  // ── Rezumatul săptămânii ──
  section('rezumatul săptămânii: mediile și diferențele cu virgulă');
  await step(function(){showWeeklyDigest(-1);});
  var dg=await page.evaluate(function(){var m=document.querySelector('#digestModal .modal-content')||document.querySelector('.modal.show .modal-content');return {bars:[].map.call(m.querySelectorAll('.dg-bar b'),function(b){return b.innerText;}),deltas:[].map.call(m.querySelectorAll('.dg-row .nt-kc'),function(b){return b.innerText;}),share:''};});
  assert(dg.bars.length===2&&dg.bars.every(function(b){return /^\d+,\d$/.test(b);}),'energia și somnul: „6,5”, cu o zecimală și virgulă',dg.bars);
  assert(dg.deltas.length>=1&&dg.deltas.every(function(b){return !/\d\.\d/.test(b);}),'diferența de greutate: „−0,3 kg”',dg.deltas);
  await check('rezumatul săptămânii');
  await step(function(){var m=document.querySelector('.modal.show');closeDigest();});

  // ── Restul ecranelor mari ──
  section('celelalte ecrane: aceleași reguli');
  await step(function(){showTab('azi');});await check('Azi');
  await step(function(){showTab('progres');});await check('Progres');
  await step(function(){progGo('greutate');});await check('Progres → Greutatea');
  await step(function(){progGo('main');showTab('nutritie');});await check('Nutriție');
  await step(function(){showTab('program');});await check('Plan');
  await step(function(){showTab('lista');});await check('lista antrenamentului');
  await step(function(){startWorkout();});
  var warm=await page.evaluate(function(){var e=document.querySelector('#sesiune-content .rb-warm');return e?e.innerText.replace(/\s+/g,' ').trim():'';});
  assert(/^Încălzire: gantere foarte ușoare × 10, apoi \d+(,\d+)? kg × 5, apoi \d+(,\d+)? kg × 3, apoi seturile de lucru\.$/.test(warm),'încălzirea: „gantere foarte ușoare × 10, apoi 11 kg × 5, apoi 17 kg × 3”',warm);
  await check('setul');
  await step(function(){sessSave();});await check('pauza');
  await step(function(){sessRestGo();openGuideByName(encKey(sessList()[sessionExIdx].name),todayExDay(),1);});await check('„Cum se face”');
  await step(function(){closeGuide();sessWhy();});await check('„De ce așa?” de la set');
  assert(o.errors.length===0,'fără erori în pagină',o.errors);
  await o.ctx.close();

  // ── Engleză: punctul rămâne la zecimale, ordinea e aceeași ──
  section('în engleză');
  o=await open('en');page=o.page;
  await step(function(){showTab('istoric');changeWeek(-1);});
  await step(function(){[].forEach.call(document.querySelectorAll('.hist-card.trained'),function(x){x.classList.add('open');});});
  var je=await page.evaluate(function(){var p=document.getElementById('volumePanel'),d=p.querySelector('details');d.open=true;return {chips:[].map.call(document.querySelectorAll('.hist-set:not(.add)'),function(b){return b.innerText.replace(/\s+/g,' ').trim();}),t:p.innerText.replace(/\s+/g,' ')};});
  assert(je.chips.indexOf('1 22.5 kg × 11')>=0,'în engleză: „1 22.5 kg × 11”',je.chips.slice(0,6));
  assert(!/[ăâîșț]/i.test(je.t)&&/Why this\?/.test(je.t)&&/Small exercises work a single muscle/.test(je.t)&&/Movement means brisk walking/.test(je.t),'panoul și explicațiile lui sunt traduse',(je.t.match(/[^.]*[ăâîșț][^.]*/i)||[je.t.slice(-200)])[0]);
  await step(function(){showTab('lista');startWorkout();});
  warm=await page.evaluate(function(){var e=document.querySelector('#sesiune-content .rb-warm');return e?e.innerText.replace(/\s+/g,' ').trim():'';});
  assert(/^Warm-up: very light dumbbells × 10, then \d+(\.\d+)? kg × 5, then \d+(\.\d+)? kg × 3, then your working sets\.$/.test(warm),'încălzirea e tradusă, în aceeași ordine',warm);
  assert(o.errors.length===0,'fără erori în pagină (en)',o.errors);
  await o.ctx.close();

  await browser.close();
  console.log('\n'+pass+' trecute, '+fail+' FAIL');
  process.exit(fail?1:0);
})();
