// Verificările „Ce ai tu acasă” (v223) — rulează aplicația adevărată (index.html) într-un browser fără ecran.
//   node test-acasa.js        (Playwright cu Chromium; SHOTS=dosar salvează capturi)
// Ganterele fixe bifate una câte una (Plan → Echipament și prima pornire): antrenorul, − / + și rândul de sub „Greutate” merg doar
// pe ele; la cea mai grea: repetări, apoi coborâre rară; „Alta”, „Multe, ca la sală”; acasă fără bară nu apar bare și discuri;
// banca dreaptă: planul fără exerciții pe banca înclinată, variantele la fel, „M-am răzgândit”; 320×568, ro + en.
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
      localStorage.setItem('program_cycle_start','2026-11-23');
      ['onboarding_done','installHintDismissed','kp_used'].forEach(function(k){localStorage.setItem(k,'1');});
      localStorage.setItem('ask_rate','0');localStorage.setItem('coach_tips','0');
      localStorage.setItem('app_lang',a.lang||'ro');localStorage.setItem('app_mode',a.mode||'light');
      if(a.swaps)localStorage.setItem('exercise_swaps',JSON.stringify(a.swaps));
      if(a.gear)localStorage.setItem('gear_load',JSON.stringify(a.gear));
    },Object.assign({},o,{prof:Object.assign({},PROF,o.prof||{})}));
    await page.goto('http://app.local/index.html');await ready(page);
    return page;
  }
  async function ready(page){await page.waitForFunction(function(){return typeof sessList==='function'&&typeof gearFixHtml==='function'&&(document.querySelector('#azi-content .rb-say')||document.getElementById('onboarding').classList.contains('show'));});await page.clock.runFor(900);}
  async function shot(page,n){if(SHOTS){await page.waitForTimeout(550);await page.screenshot({path:path.join(SHOTS,n+'.png')});}}
  async function ex(page,name){
    await page.evaluate(function(n){openSession(sessList().findIndex(function(e){return e.name===n;}));},name);
    await page.clock.runFor(700);await page.waitForTimeout(400);
    return page.evaluate(function(){var q=function(s){var e=document.querySelector('#sesiune-content '+s);return e?e.innerText.replace(/\s+/g,' ').trim():'';};return {lead:q('.rb-lead'),kg:q('#ssKg'),row:q('#ssPlRow')};});
  }
  var sheet=function(page){return page.evaluate(function(){return document.getElementById('aziSheet').innerText.replace(/\s+/g,' ');});};
  async function tap(page,root,txt){
    await page.evaluate(function(a){var b=[].find.call(document.querySelectorAll(a[0]+' button'),function(x){return x.innerText.replace(/\s+/g,' ').trim()===a[1]&&x.offsetParent;});if(!b)throw new Error('lipsește butonul '+a[1]);b.click();},[root,txt]);
    await page.clock.runFor(500);
  }
  var wide=function(page,sel){return page.evaluate(function(s){return [].every.call(document.querySelectorAll(s+' button,'+s+' p'),function(b){var r=b.getBoundingClientRect();return !r.width||(r.left>=-1&&r.right<=innerWidth+1&&b.scrollWidth<=b.clientWidth+1);});},sel);};

  // 1. Plan → Echipament: bifezi ce ai
  var G0={bars:[{id:'mare',name:'Bara mare',kg:20}],handle:0,plates:[20,10,5,2.5,1.25]};
  var p=await open({gear:G0,hist:[['07.12.2026','Goblet squat',12,8]]});
  await p.evaluate(function(){showTab('program');planGearSheet();});await p.clock.runFor(500);var t=await sheet(p);
  assert(/Ce gantere ai\? Câteva Multe, ca la sală Bifează greutățile, în kg 1 2 3/.test(t),'acasă, gantere fixe: le bifezi',t.slice(0,600));
  assert(!/Barele|Discurile pe care le ai|Câte ai din fiecare/.test(t),'fără bară: nici bare, nici discuri de ales',t.slice(0,900));
  for(var k of ['4','6','8','12'])await tap(p,'#aziSheet',k);
  assert((await p.evaluate(function(){return gearHome().fixed.join();}))==='4,6,8,12','scrise în echipament');
  await p.evaluate(function(){var e=[].find.call(document.querySelectorAll('#aziSheet .rb-plh'),function(x){return /Ce gantere/.test(x.innerText);});e.scrollIntoView();});await shot(p,'1-bifate');
  await tap(p,'#aziSheet','Alta');await p.evaluate(function(){document.getElementById('fixKg').value='7,5';});await tap(p,'#aziSheet','Adaug');
  t=await p.evaluate(function(){return {f:gearHome().fixed.join(),t:document.getElementById('aziSheetTtl').innerText,on:[].map.call(document.querySelectorAll('#aziSheet .disc .on'),function(x){return x.innerText.trim();}).join('|')};});
  assert(t.f==='4,6,7.5,8,12'&&t.t==='Echipament'&&t.on==='4|6|7,5|8|12','„Alta” adaugă 7,5 și te întoarce în Echipament',t);
  await tap(p,'#aziSheet','7,5');
  await p.evaluate(function(){closeAziSheet(true);initProgram();});
  t=await p.evaluate(function(){return document.getElementById('tab-program').innerText;});
  assert(/gantere de 4, 6, 8, 12 kg/.test(t),'rândul „Echipament” spune ce ai');
  var r=await ex(p,'Goblet squat');await shot(p,'2-tinta');
  assert(/de 12 kg × \d+/.test(r.lead)&&/^Iei o ganteră de 12 kg cea mai grea pe care o ai/.test(r.row),'8 kg × 12: următoarea e chiar 12 kg, cea mai grea a lui',r);
  r=await p.evaluate(function(){var o=[];[-1,-1,-1,-1,1].forEach(function(d){sessStep('kg',d);o.push(document.getElementById('ssKg').innerText.trim());});return o.join();});
  assert(r==='8,6,4,4,6','− / + sar doar între ganterele bifate',r);
  assert(!p.errs.length,'fără erori',p.errs);await p.context().close();

  // 2. La cea mai grea: repetări în plus, apoi coborâre rară; greutatea scoasă din listă nu se mai propune
  var F=Object.assign({fixed:[4,6,8]},G0);
  p=await open({gear:F,hist:[['07.12.2026','Goblet squat',13,8]]});r=await ex(p,'Goblet squat');
  assert(/8 kg × 14/.test(r.lead),'cea mai grea, 13 repetări: încă o repetare',r);await p.context().close();
  p=await open({gear:F,hist:[['07.12.2026','Goblet squat',17,8]]});r=await ex(p,'Goblet squat');await shot(p,'3-mai-rar');
  assert(/8 kg × 17 Cobori greutatea în 3 secunde\./.test(r.lead),'17 repetări: aceleași, dar mai rar',r);
  await p.evaluate(function(){sessWhy();});await p.clock.runFor(300);t=await sheet(p);assert(/fără să cumperi nimic/.test(t),'„De ce așa?” spune de ce',t);await p.context().close();
  p=await open({gear:F,hist:[['07.12.2026','Goblet squat',9,10]]});r=await ex(p,'Goblet squat');
  assert(/de 8 kg/.test(r.lead),'10 kg nu mai e printre gantere: 8 kg',r);
  await p.evaluate(function(){sessWhy();});await p.clock.runFor(300);t=await sheet(p);assert(/10 kg nu e printre ganterele tale\. Iei 8 kg, cea mai grea pe care o ai\./.test(t),'și spune de ce',t);await p.context().close();

  // 3. „Multe, ca la sală”: din cât în cât; sala pornește așa
  p=await open({gear:F});await p.evaluate(function(){showTab('program');planGearSheet();});await p.clock.runFor(300);
  await tap(p,'#aziSheet','Multe, ca la sală');await tap(p,'#aziSheet','2 kg');
  t=await p.evaluate(function(){var g=gearHome();return [g.dbStep,g.fixed===undefined].join();});assert(t==='2,true','multe: din 2 în 2, lista se golește',t);
  await tap(p,'#aziSheet','La sală');t=await sheet(p);assert(/Barele/.test(t)&&/Din cât în cât cresc perechile/.test(t)&&!/Bifează/.test(t),'la sală: din cât în cât, cu bare și discuri');await p.context().close();

  // 4. Banca dreaptă, din Plan
  p=await open({gear:F});
  var names=function(){return p.evaluate(function(){var o=[];Object.keys(exercises).forEach(function(k){exercises[k].list.forEach(function(e){o.push(e.name);});});return o;});};
  var n0=await names();assert(n0.some(function(x){return /înclinată/.test(x);}),'înainte: exerciții pe banca înclinată');
  await p.evaluate(function(){showTab('program');planGearSheet();});await p.clock.runFor(400);await shot(p,'4-banca');
  await Promise.all([p.waitForNavigation(),p.evaluate(function(){[].find.call(document.querySelectorAll('#aziSheet button'),function(x){return /Banca mea se înclină/.test(x.innerText);}).click();})]);await p.clock.runFor(900);await p.waitForFunction(function(){return typeof exercises==='object'&&document.querySelector('#tab-program .rb-wks');});
  var n1=await names();assert(!n1.some(function(x){return /înclinată|80–90/.test(x);})&&n1.length===n0.length,'după: niciunul, și tot atâtea exerciții',n1);
  t=await p.evaluate(function(){return document.getElementById('tab-program').innerText;});assert(/Plan refăcut pentru: gantere, bancă dreaptă/.test(t)&&/M-am răzgândit/.test(t),'Planul spune ce a schimbat');
  t=await p.evaluate(function(){var bad=[];Object.keys(exercises).forEach(function(k){exercises[k].list.forEach(function(e){var o=swapOptions(e.name,k,99);(o?o.list||[]:[]).forEach(function(x){var d=x.ex||x;if(ProgramGenerator.needsIncline(d))bad.push(d.name);});});});return bad;});
  assert(!t.length,'nici la variante nu apare banca înclinată',t);
  await Promise.all([p.waitForNavigation(),p.evaluate(function(){planUndo();})]);await p.clock.runFor(900);await p.waitForFunction(function(){return typeof exercises==='object';});
  assert((await names()).join()===n0.join(),'„M-am răzgândit” pune planul la loc');assert(!p.errs.length,'fără erori',p.errs);await p.context().close();

  // 5. Prima pornire: banca și ganterele, pe un singur ecran
  for(var o of [{w:375,h:780,n:'5-pornire'},{w:320,h:568,n:'en-pornire',lang:'en',mode:'dark'}]){
    p=await open(Object.assign({nou:1},o));
    await p.evaluate(function(){obSt.goal='fit';obSt.step=2;obSt.gear='home_min';obSt.home=['gantere','banca'];obSt.inGx=true;obRender();});await p.clock.runFor(400);
    if(!o.lang){
      t=await p.evaluate(function(){return document.getElementById('wizardContent').innerText.replace(/\s+/g,' ');});assert(/Greutățile tale Banca Se înclină E dreaptă/.test(t),'prima pornire: banca și ganterele',t);
      await tap(p,'#wizardContent','E dreaptă');
      await p.evaluate(function(){obGx('handle',0);});for(k of ['5','10'])await tap(p,'#wizardContent',k);
      await tap(p,'#wizardContent','Alta');await shot(p,'6-alta');
      t=await p.evaluate(function(){var i=document.getElementById('fixKg'),r=i.getBoundingClientRect(),e=document.elementFromPoint(r.left+20,r.top+10);return e===i;});assert(t,'„Alta” se deschide deasupra întrebărilor');
      await p.evaluate(function(){document.getElementById('fixKg').value='17.5';});await tap(p,'#aziSheet','Adaug');
      await p.evaluate(function(){obGx('fixed',obSt.gx.fixed);});await p.clock.runFor(300);
      t=await p.evaluate(function(){obSt.exp='incepator';obGen();obGxSave();return {f:gearHome().fixed,flat:obSt.prof.flatBench,inc:Object.keys(obSt.res.exercises).some(function(k){return obSt.res.exercises[k].list.some(function(e){return /înclinată/.test(e.name);});})};});
      assert(t.f&&t.f.join()==='5,10,17.5'&&t.flat===true&&!t.inc,'planul și ganterele ies din răspunsuri',t);
    }else{await p.evaluate(function(){obGx('handle',0);obGx('fixed',[4,8]);});await p.clock.runFor(300);
      t=await p.evaluate(function(){return document.getElementById('wizardContent').innerText.replace(/\s+/g,' ');});
      assert(/Your weights The bench It inclines It's flat/.test(t)&&/Which dumbbells do you have\? A few Many, like at a gym Tick the weights you own, in kg/.test(t)&&!/[ăâîșț]/.test(t.replace(/Română/g,'')),'în engleză, fără nimic netradus',t);}
    assert(await wide(p,'#wizardContent'),o.w+' px: nimic nu iese din ecran');await shot(p,o.n);assert(!p.errs.length,'fără erori',p.errs);await p.context().close();
  }
  p=await open({gear:F,w:320,h:568,lang:'en',mode:'dark',hist:[['07.12.2026','Goblet squat',17,8]]});
  await p.evaluate(function(){showTab('program');planGearSheet();});await p.clock.runFor(400);t=await sheet(p);
  assert(/My bench inclines/.test(t)&&!/[ăâîșț]/.test(t),'Echipament în engleză',t);assert(await wide(p,'#aziSheetBody'),'Echipament la 320 px');
  await p.evaluate(function(){closeAziSheet(true);});r=await ex(p,'Goblet squat');assert(/Lower the weight over 3 seconds/i.test(r.lead)&&/^Take one dumbbell of 8 kg/.test(r.row),'ținta în engleză',r);await shot(p,'en-tinta');await p.context().close();
  await browser.close();
  console.log('══════ REZULTAT: '+pass+' PASS · '+fail+' FAIL ══════');process.exit(fail?1:0);
})().catch(function(e){console.log(e);process.exit(1);});
