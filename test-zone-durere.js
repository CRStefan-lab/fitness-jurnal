// Verificările v205, zonele de durere (ownerul, 13 dec 2026: „la durere zona abdominală nu apare”). În „Mă doare ceva” erau
// doar 8 zone (gleznă, genunchi, șold, spate, umăr, cot, încheietură, gât): lipseau abdomenul, pieptul, coapsa și gamba,
// deși programele au exerciții care le încarcă. Acum:
//   - 12 zone, pe trei rânduri de câte patru (picioarele, trunchiul, brațele și gâtul), care încap și pe 320 px, și în engleză;
//   - Abdomen: țin cont la exercițiile de abdomen, la genuflexiunile și îndreptările cu bara (îl strângi ca să ții spatele drept)
//     și la pullover; foaia spune de ce și când nu e de la mușchi („nu te antrena: mergi la medic”), și la „Ține cont de”;
//   - Coapsă: „În față” / „În spate” (genuflexiuni, fandări, extensii / îndreptări românești, leg curl);
//   - Gambă: ridicările pe vârfuri și fandările; Piept: împinsul și fluturările;
//   - „Mă doare la exercițiul ăsta” la abdomene propune abdomenul (înainte nu propunea nimic).
//   node test-zone-durere.js        (are nevoie de Playwright cu Chromium; SHOTS=dosar salvează și capturi)
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările nu au rulat.');process.exit(1);}
var ROOT=__dirname,pass=0,fail=0,SHOTS=process.env.SHOTS||'';
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
function section(t){console.log('\n▸ '+t);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var PROFILE={sex:'M',age:35,height:180,weight:83,name:'Test',bodySet:1};
var MARTI='2026-12-08T17:00:00+02:00',VINERI='2026-12-11T17:00:00+02:00';

(async function(){
  var browser=await pw.chromium.launch();
  async function open(o){
    var ctx=await browser.newContext({viewport:{width:o.w||375,height:o.h||812},locale:'ro-RO',timezoneId:'Europe/Bucharest',isMobile:true,hasTouch:true,colorScheme:o.dark?'dark':'light'});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage(),errors=[];
    page.on('pageerror',function(e){errors.push(e.message);});
    page.on('dialog',function(d){d.dismiss().catch(function(){});});
    await page.clock.install({time:new Date(o.now||MARTI)});
    await page.goto('http://app.local/index.html');
    await page.evaluate(function(a){
      localStorage.clear();
      localStorage.setItem('onboarding_done','1');localStorage.setItem('installHintDismissed','1');
      localStorage.setItem('app_lang',a.lang||'ro');localStorage.setItem('kp_used','1');
      if(a.dark)localStorage.setItem('app_mode','dark');
      localStorage.setItem('legacy_program','1');localStorage.setItem('program_cycle_start','2026-11-02');localStorage.setItem('user_profile',JSON.stringify(a.profile));
      var st={version:1,rows:[]},t=Date.now()-40*864e5;
      ['03.11.2026','10.11.2026','17.11.2026'].forEach(function(d){
        ['Goblet squat','Îndreptări românești cu gantere'].forEach(function(nm){for(var s=1;s<=3;s++){t+=150000;st.rows.push({type:'antrenament',date:d,day:'MARȚI',exercise:nm,set:s,reps:10,kg:16,note:'',ts:t,sts:t});}});
      });
      localStorage.setItem('fitness_jurnal_v1',JSON.stringify(st));
    },{lang:o.lang,profile:PROFILE,dark:o.dark});
    await page.reload();
    await page.waitForFunction(function(){return typeof sessList==='function'&&sessList().length>0;});
    await page.evaluate(function(){return document.fonts&&document.fonts.ready;});
    await page.evaluate(function(){showTab('azi');});await page.waitForTimeout(200);
    return {ctx:ctx,page:page,errors:errors};
  }
  function sheetTxt(){var s=document.getElementById('aziSheet');return s&&s.offsetHeight?document.getElementById('aziSheetBody').innerText.replace(/\s+/g,' '):'';}
  // zonele din foaie: textul, rândul (după top) și dacă textul încape în buton
  function chips(){
    return [].map.call(document.querySelectorAll('#aziSheetBody [data-k^="g:"]'),function(b){
      var r=b.getBoundingClientRect();return {k:b.getAttribute('data-k').slice(2),t:b.innerText.trim(),top:Math.round(r.top),fits:b.scrollWidth<=b.clientWidth+1&&r.right<=innerWidth,h:Math.round(r.height)};
    });
  }
  async function pick(page,g,side,lvl){
    await page.evaluate(function(a){careSet('g',a.g);if(a.side)careSet('side',a.side);if(a.lvl)careSet('lvl',String(a.lvl));},{g:g,side:side,lvl:lvl});
    await page.waitForTimeout(80);
    return page.evaluate(sheetTxt);
  }

  // ── 1. Zonele din foaie ──
  var SIZES=[[375,812,'ro'],[320,568,'ro'],[360,640,'ro'],[320,568,'en'],[412,915,'en']];
  for(var si=0;si<SIZES.length;si++){
    var S=SIZES[si];
    section('Cele 12 zone, '+S[0]+'×'+S[1]+', '+S[2]);
    var o=await open({w:S[0],h:S[1],lang:S[2],dark:si===3}),page=o.page;
    await page.evaluate(function(){openTellCoach();aziSub(null,'tell');openCarePain('pain');});await page.waitForTimeout(250);
    var c=await page.evaluate(chips);
    var ks=c.map(function(x){return x.k;}).join(',');
    assert(ks==='glezna,gamba,genunchi,coapsa,sold,abdomen,spate,piept,umar,cot,incheietura,gat','12 zone, de jos în sus: picioarele, trunchiul, brațele și gâtul',ks);
    if(S[2]==='ro')assert(c.map(function(x){return x.t;}).join(',')==='Gleznă,Gambă,Genunchi,Coapsă,Șold,Abdomen,Spate,Piept,Umăr,Cot,Încheietură,Gât','numele zonelor',c.map(function(x){return x.t;}));
    else assert(c.map(function(x){return x.t;}).join(',')==='Ankle,Calf,Knee,Thigh,Hip,Abdomen,Back,Chest,Shoulder,Elbow,Wrist,Neck','numele zonelor în engleză',c.map(function(x){return x.t;}));
    var rows={};c.forEach(function(x){rows[x.top]=(rows[x.top]||0)+1;});
    assert(Object.keys(rows).length===3&&Object.keys(rows).every(function(k){return rows[k]===4;}),'trei rânduri de câte patru',rows);
    assert(c.every(function(x){return x.fits;}),'fiecare nume încape în butonul lui',c.filter(function(x){return !x.fits;}));
    assert(c.every(function(x){return x.h>=40;}),'butoanele au cel puțin 40 px înălțime',c.map(function(x){return x.h;}));
    if(SHOTS){fs.mkdirSync(SHOTS,{recursive:true});await page.evaluate(function(){careSet('g','abdomen');});await page.waitForTimeout(100);await page.screenshot({path:path.join(SHOTS,'zone-'+S[0]+'x'+S[1]+'-'+S[2]+'.png')});}
    assert(!o.errors.length,'fără erori',o.errors);
    await o.ctx.close();
  }

  // ── 2. Marți (picioare): coapsa, gamba, abdomenul ──
  section('Marți, ziua de picioare');
  var o=await open({}),page=o.page;
  await page.evaluate(function(){openTellCoach();aziSub(null,'tell');openCarePain('pain');});await page.waitForTimeout(200);
  var t=await pick(page,'coapsa',null,4);
  var side=await page.evaluate(function(){return [].map.call(document.querySelectorAll('#aziSheetBody [data-k^="side:"]'),function(b){return b.innerText.trim()+(b.classList.contains('on')?'*':'');}).join(',');});
  assert(side==='În față,În spate*','la coapsă alegi în față sau în spate; în spate e propus (se întinde mai des)',side);
  assert(/Coapsă \(spate\): azi scot ce încarcă zona/.test(t)&&/Scot azi: Îndreptări românești cu gantere$|Scot azi: Îndreptări românești cu gantere /.test(t),'spatele coapsei, 4 din 5: scoate doar îndreptările românești',t);
  assert(!/Goblet|Sumo|lunges|vârfuri/.test(t.split('Scot azi:')[1]||''),'genuflexiunile, fandările și gambele rămân',t);
  t=await pick(page,'coapsa','fata',4);
  assert(/Coapsă \(față\)/.test(t)&&/Goblet squat/.test(t)&&/Sumo squat/.test(t)&&/Step-back lunges/.test(t)&&!/Îndreptări românești/.test(t.split('Scot azi:')[1]||''),'coapsa în față: genuflexiunile și fandările, nu îndreptările',t);
  t=await pick(page,'gamba',null,4);
  assert(/Gambă/.test(t)&&/Ridicări pe vârfuri/.test(t)&&/Step-back lunges/.test(t)&&!/Goblet/.test(t.split('Scot azi:')[1]||''),'gamba: ridicările pe vârfuri și fandările',t);
  t=await pick(page,'abdomen',null,4);
  assert(/Abdomen: antrenamentul de azi nu încarcă zona, deci rămâne/.test(t),'abdomenul, marți: genuflexiunile cu ganteră nu se scot',t);
  assert(/nu te antrena: mergi la medic/.test(t),'la abdomen foaia spune când nu e de la mușchi: mergi la medic',t);
  assert(!/genuflexiunile și îndreptările cu bara/.test(t),'fără exerciții cu bara azi, nu explică bara',t);
  t=await pick(page,'piept',null,4);
  assert(/Piept: antrenamentul de azi nu încarcă zona/.test(t)&&!/mergi la medic/.test(t),'pieptul marți: nimic de scos și fără nota de la abdomen',t);
  // Mă doare la exercițiul ăsta: la ridicări pe vârfuri e propusă gamba
  var z=await page.evaluate(function(){return [zoneForExercise('Ridicări pe vârfuri'),zoneForExercise('Goblet squat'),zoneForExercise('Împins gantere bancă înclinată 30–45°'),zoneForExercise('Abdomene cu greutate'),zoneForExercise('Plank + Ridicări picioare')].join(',');});
  assert(z==='gamba,genunchi_dr,umar_dr,abdomen,abdomen','zona propusă: gamba la ridicări pe vârfuri, genunchiul la genuflexiuni, umărul la împins, abdomenul la abdomene',z);
  assert(!o.errors.length,'fără erori',o.errors);
  await o.ctx.close();

  // ── 3. Vineri (full body, cu îndreptări cu bara și abdomene) ──
  section('Vineri: abdomenul ține cont de îndreptările cu bara și de abdomene');
  o=await open({now:VINERI});page=o.page;
  await page.evaluate(function(){openTellCoach();aziSub(null,'tell');openCarePain('pain');});await page.waitForTimeout(200);
  t=await pick(page,'abdomen',null,3);
  assert(/Abdomen: azi păstrezi greutatea de data trecută la ce încarcă zona/.test(t),'3 din 5: greutatea de data trecută la ce încarcă zona',t);
  assert(/Fără progresie azi: Deadlift cu bara \(când ești pregătit\) · Abdomene cu greutate/.test(t),'fără progresie la îndreptările cu bara și la abdomene',t);
  assert(/Abdomenul lucrează și la genuflexiunile și îndreptările cu bara: îl strângi ca să ții spatele drept\./.test(t),'spune de ce îndreptările cu bara (logic, nu pe ghicite)',t);
  t=await pick(page,'abdomen',null,4);
  assert(/Scot azi: Deadlift cu bara \(când ești pregătit\) · Abdomene cu greutate/.test(t),'4 din 5: le scoate pe amândouă',t);
  assert(!/Scot azi:[^.]*(Hip thrust|Împins|Ramat)/.test(t),'hip thrust, împinsul și ramatul rămân',t);
  if(SHOTS)await page.screenshot({path:path.join(SHOTS,'abdomen-vineri-4.png')});
  t=await pick(page,'abdomen',null,3);
  await page.evaluate(function(){careSayPain();});await page.waitForTimeout(250);
  var care=await page.evaluate(function(){return careNow().map(function(e){return e.zone+':'+e.lvl;}).join(',');});
  assert(care==='abdomen:3','antrenorul ține minte abdomenul, 3 din 5',care);
  var row=await page.evaluate(function(){return document.getElementById('azi-content').innerText.replace(/\s+/g,' ');});
  assert(/Ți-a trecut\? abdomenul/.test(row),'pe Azi: „Ți-a trecut? abdomenul”',row.slice(0,600));
  var pz=await page.evaluate(function(){return ['Deadlift cu bara (când ești pregătit)','Abdomene cu greutate','Hip thrust cu bara pe bancă plată'].map(function(n){var p=painForExercise(n);return p?p.zone:'-';}).join(',');});
  assert(pz==='abdomen,abdomen,-','antrenorul ține cont de abdomen la îndreptările cu bara și la abdomene, nu la hip thrust',pz);
  await page.evaluate(function(){var e=careNow()[0];openCare(e.id);});await page.waitForTimeout(200);
  t=await page.evaluate(sheetTxt);
  assert(/La exercițiile care încarcă zona păstrezi greutatea/.test(t)&&/nu te antrena: mergi la medic/.test(t),'„Ține cont de” abdomen: spune iar când mergi la medic',t);
  if(SHOTS)await page.screenshot({path:path.join(SHOTS,'abdomen-tine-cont.png')});
  assert(!o.errors.length,'fără erori',o.errors);
  await o.ctx.close();

  // ── 4. Engleza ──
  section('Engleza');
  o=await open({now:VINERI,lang:'en'});page=o.page;
  await page.evaluate(function(){openTellCoach();aziSub(null,'tell');openCarePain('pain');});await page.waitForTimeout(200);
  t=await pick(page,'abdomen',null,3);
  assert(/brace them to keep your back straight/.test(t)&&/don't train: see a doctor/.test(t),'abdomenul în engleză',t);
  t=await pick(page,'coapsa',null,3);
  var sideEn=await page.evaluate(function(){return [].map.call(document.querySelectorAll('#aziSheetBody [data-k^="side:"]'),function(b){return b.innerText.trim();}).join(',');});
  assert(sideEn==='Front,Back','coapsa în engleză: Front / Back',sideEn);
  assert(/Thigh \(back\)/.test(t),'„Thigh (back)”',t);
  if(SHOTS)await page.screenshot({path:path.join(SHOTS,'coapsa-en.png')});
  assert(!o.errors.length,'fără erori',o.errors);
  await o.ctx.close();

  await browser.close();
  console.log('\n══════ REZULTAT: '+pass+' PASS · '+fail+' FAIL ══════');
  process.exit(fail?1:0);
})().catch(function(e){console.error(e);process.exit(1);});
