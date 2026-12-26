// Verificările v206, ce ai spus azi antrenorului se întoarce (ownerul, 14 dec 2026: „dacă i-am spus antrenorului că astăzi mă
// simt obosit, dar între timp am apucat să mă odihnesc, nu mai pot să dau înapoi; trebuie să apăs «Aleg eu» și să dau normal”).
// Felul zilei (zi ușoară, menții, pauză) și „Am puțin timp” țin doar azi. Acum se întorc de unde le-ai spus:
//   - pe Azi, rândul de sub antrenor devine „Te simți mai bine?” / „Te antrenezi totuși?” / „Ai mai mult timp?” (sau „Ți-a
//     trecut?” lângă o durere ținută minte) și deschide foaia cu „Mă simt bine, fac normal” / „Am timp, le pun la loc”;
//   - în „Spune-i antrenorului” primul rând e „Mă simt bine acum”, iar „Am puțin timp” devine „Am timp, până la urmă”;
//   - la „Țin minte” rândurile „Felul zilei” și „Puțin timp azi” se ating;
//   - cu somnul sau energia notate jos, „Mă simt bine” rămâne Normal (nu revine „menții”); seturile făcute deja în ziua ușoară
//     rămân însemnate ușoare.
//   node test-stare-azi.js        (are nevoie de Playwright cu Chromium; SHOTS=dosar salvează și capturi)
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările nu au rulat.');process.exit(1);}
var ROOT=__dirname,pass=0,fail=0,SHOTS=process.env.SHOTS||'';
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
function section(t){console.log('\n▸ '+t);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var PROFILE={sex:'M',age:35,height:180,weight:83,name:'Test',bodySet:1};
var MARTI='2026-12-08T17:00:00+02:00';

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
      ['03.11.2026','10.11.2026','17.11.2026','01.12.2026'].forEach(function(d){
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
  function sheetTitle(){var s=document.getElementById('aziSheet');return s&&s.offsetHeight?(document.querySelector('#aziSheet h2,#aziSheet .sh-title,#aziSheetTitle')||{}).innerText||'':'';}
  // rândul de sub antrenor, pe Azi: titlul și rândul mic
  function coachRow(){var b=document.querySelector('#azi-content .rb-coach>.rb-rowlink');if(!b)return null;var r=b.getBoundingClientRect();return {t:b.innerText.replace(/\s+/g,' ').trim(),fits:b.scrollWidth<=b.clientWidth+1&&r.right<=innerWidth+1};}
  // apasă butonul vizibil cu textul dat (în foaie sau pe Azi)
  async function tap(page,sel,re){
    var ok=await page.evaluate(function(a){
      var rx=new RegExp(a.re),b=[].filter.call(document.querySelectorAll(a.sel),function(x){return x.offsetParent!==null&&rx.test(x.innerText.replace(/\s+/g,' '));})[0];
      if(!b)return false;b.click();return true;
    },{sel:sel,re:re});
    await page.waitForTimeout(220);
    return ok;
  }
  async function state(page){return page.evaluate(function(){
    var d=getEffectiveDateRo();
    return {mode:dayMode(),picked:dayModePicked(),row:loadStore().rows.filter(function(r){return r.type==='daymode'&&r.date===d;}).map(function(r){return r.note;}).join(','),
      skips:Object.keys(skipData).filter(function(k){return skipData[k]==='Fără timp';}).length,sheet:!!document.getElementById('aziSheet').offsetHeight};
  });}

  // ── 1. Obosit, apoi odihnit: totul de pe Azi ──
  section('„Sunt foarte obosit” și înapoi, din rândul de pe Azi');
  var o=await open({}),page=o.page;
  var r=await page.evaluate(coachRow);
  assert(r&&/^Spune-i antrenorului/.test(r.t),'la început: „Spune-i antrenorului”',r);
  await page.evaluate(function(){openTellCoach();});await page.waitForTimeout(200);
  assert(await tap(page,'#aziSheetBody button','^Sunt foarte obosit'),'„Sunt foarte obosit” e în foaie');
  var s=await state(page);
  assert(s.mode==='usor'&&s.row==='usor'&&!s.sheet,'ziua e ușoară și foaia s-a închis',s);
  r=await page.evaluate(coachRow);
  assert(r&&/^Te simți mai bine\? azi: zi ușoară · poți reveni la normal$/.test(r.t),'pe Azi: „Te simți mai bine? azi: zi ușoară · poți reveni la normal”',r);
  if(SHOTS){fs.mkdirSync(SHOTS,{recursive:true});await page.screenshot({path:path.join(SHOTS,'1-azi-zi-usoara.png')});}
  await tap(page,'#azi-content .rb-coach>.rb-rowlink','Te simți mai bine');
  var t=await page.evaluate(sheetTxt);
  assert(/90% din greutate și un set mai puțin la exercițiile de bază\. Nu se pune la socoteală\./.test(t),'foaia spune ce înseamnă ziua ușoară',t);
  assert(/Ține doar azi\. Dacă te-ai odihnit între timp, revii la ținta programului\./.test(t),'și că poți reveni',t);
  assert(/Mă simt bine, fac normal/.test(t)&&/Rămâne așa/.test(t),'butoanele „Mă simt bine, fac normal” și „Rămâne așa”',t);
  if(SHOTS)await page.screenshot({path:path.join(SHOTS,'2-foaia-zi-usoara.png')});
  await tap(page,'#aziSheetBody button','^Rămâne așa$');
  s=await state(page);
  assert(s.mode==='usor'&&!s.sheet,'„Rămâne așa” nu schimbă nimic',s);
  await tap(page,'#azi-content .rb-coach>.rb-rowlink','Te simți mai bine');
  await tap(page,'#aziSheetBody button','^Mă simt bine, fac normal$');
  s=await state(page);
  assert(s.mode==='normal'&&s.picked===null&&s.row==='','„Mă simt bine”: alegerea se șterge, ziua e normală',s);
  var toast=await page.evaluate(function(){var x=document.getElementById('toast')||document.querySelector('.toast');return x?x.innerText:'';});
  assert(/Azi faci ținta programului/.test(toast),'mesajul „Bine. Azi faci ținta programului.”',toast);
  r=await page.evaluate(coachRow);
  assert(r&&/^Spune-i antrenorului/.test(r.t),'rândul e iar „Spune-i antrenorului”',r);
  assert(!o.errors.length,'fără erori',o.errors);
  await o.ctx.close();

  // ── 2. Înapoi din „Spune-i antrenorului”, cu somnul notat jos ──
  section('„Mă simt bine acum” în „Spune-i antrenorului”, cu energia notată jos');
  o=await open({});page=o.page;
  await page.evaluate(function(){updateRating('energy',4);tellMode('usor');});await page.waitForTimeout(150);
  await page.evaluate(function(){openTellCoach();});await page.waitForTimeout(200);
  var items=await page.evaluate(function(){return [].map.call(document.querySelectorAll('#aziSheetBody .rb-tell'),function(b){return b.innerText.replace(/\s+/g,' ').trim();});});
  assert(/^Mă simt bine acum m-am odihnit: fac ținta programului/.test(items[0]||''),'primul rând: „Mă simt bine acum”',items);
  assert(!items.some(function(x){return /^Sunt foarte obosit/.test(x);}),'„Sunt foarte obosit” nu mai apare (e deja spus)',items);
  assert(items.some(function(x){return /^Am febră musculară/.test(x);}),'„Am febră musculară” rămâne',items);
  if(SHOTS)await page.screenshot({path:path.join(SHOTS,'3-spune-i-antrenorului.png')});
  await tap(page,'#aziSheetBody .rb-tell','^Mă simt bine acum');
  s=await state(page);
  assert(s.mode==='normal'&&s.picked==='normal'&&s.row==='normal','energia 4 ar propune „menții”: rămâne Normal, ales de tine',s);
  // febra musculară, la fel
  await page.evaluate(function(){tellMode('mentii');});await page.waitForTimeout(120);
  r=await page.evaluate(coachRow);
  assert(r&&/^Te simți mai bine\? azi: la fel ca data trecută/.test(r.t),'febra musculară: „Te simți mai bine? azi: la fel ca data trecută”',r);
  await page.evaluate(function(){openTellCoach();});await page.waitForTimeout(200);
  items=await page.evaluate(function(){return [].map.call(document.querySelectorAll('#aziSheetBody .rb-tell'),function(b){return b.innerText.replace(/\s+/g,' ').trim();});});
  assert(/^Mă simt bine acum revii la ținta programului/.test(items[0]||'')&&!items.some(function(x){return /^Am febră musculară/.test(x);})&&items.some(function(x){return /^Sunt foarte obosit/.test(x);}),'la febră: „Mă simt bine acum”, fără „Am febră musculară”, cu „Sunt foarte obosit”',items);
  await page.evaluate(function(){closeAziSheet(true);});
  assert(!o.errors.length,'fără erori',o.errors);
  await o.ctx.close();

  // ── 3. Pauza aleasă și „Am puțin timp” ──
  section('Pauza aleasă și „Am puțin timp”');
  o=await open({});page=o.page;
  await page.evaluate(function(){setDayMode('pauza');});await page.waitForTimeout(120);
  r=await page.evaluate(coachRow);
  assert(r&&/^Te antrenezi totuși\? azi: pauză/.test(r.t),'pauza: „Te antrenezi totuși? azi: pauză”',r);
  await tap(page,'#azi-content .rb-coach>.rb-rowlink','Te antrenezi');
  assert(await tap(page,'#aziSheetBody button','^Mă antrenez totuși$'),'foaia pauzei are „Mă antrenez totuși”');
  s=await state(page);
  assert(s.mode==='normal'&&s.row==='','pauza s-a întors la normal',s);
  await page.evaluate(function(){openTellCoach();});await page.waitForTimeout(200);
  await tap(page,'#aziSheetBody .rb-tell','^Am puțin timp');
  s=await state(page);
  var nSk=s.skips;
  assert(nSk>0,'„Am puțin timp” sare accesoriile',s);
  r=await page.evaluate(coachRow);
  assert(r&&/^Ai mai mult timp\? azi: doar exercițiile principale/.test(r.t),'pe Azi: „Ai mai mult timp? azi: doar exercițiile principale”',r);
  await page.evaluate(function(){openTellCoach();});await page.waitForTimeout(200);
  items=await page.evaluate(function(){return [].map.call(document.querySelectorAll('#aziSheetBody .rb-tell'),function(b){return b.innerText.replace(/\s+/g,' ').trim();});});
  assert(items.some(function(x){return /^Am timp, până la urmă pun la loc/.test(x);})&&!items.some(function(x){return /^Am puțin timp/.test(x);}),'în „Spune-i antrenorului”: „Am timp, până la urmă”',items);
  await page.evaluate(function(){closeAziSheet(true);});
  // la „Țin minte” rândul se atinge
  var mem=await page.evaluate(function(){return [].map.call(document.querySelectorAll('.rb-mem button'),function(b){return b.innerText.replace(/\s+/g,' ').trim();});});
  assert(mem.some(function(x){return /^Puțin timp azi/.test(x);}),'„Țin minte”: „Puțin timp azi” se atinge',mem);
  await tap(page,'.rb-mem button','^Puțin timp azi');
  t=await page.evaluate(sheetTxt);
  assert(/Azi faci doar exercițiile principale\. Le-am lăsat pentru data viitoare:/.test(t)&&/Am timp, le pun la loc/.test(t),'foaia spune ce s-a sărit și cum le pui la loc',t);
  if(SHOTS)await page.screenshot({path:path.join(SHOTS,'4-putin-timp.png')});
  await tap(page,'#aziSheetBody button','^Am timp, le pun la loc$');
  s=await state(page);
  var skipRows=await page.evaluate(function(){var d=getEffectiveDateRo();return loadStore().rows.filter(function(r){return r.type==='skip'&&r.date===d;}).length;});
  assert(s.skips===0&&skipRows===0,'exercițiile sărite sunt la loc (și în jurnal)',{s:s,skipRows:skipRows});
  r=await page.evaluate(coachRow);
  assert(r&&/^Spune-i antrenorului/.test(r.t),'rândul e iar „Spune-i antrenorului”',r);
  assert(!o.errors.length,'fără erori',o.errors);
  await o.ctx.close();

  // ── 4. În antrenament, după un set făcut ușor ──
  section('În antrenament: setul făcut ușor rămâne ușor, de acum ținta programului');
  o=await open({});page=o.page;
  await page.evaluate(function(){tellMode('usor');openSession(0);var e=sessList()[0];setData[e.name][1]={reps:10,kg:14.5,savedOnServer:false};saveSet(encKey(e.name),1,0,false);renderSession(0);});
  await page.waitForTimeout(250);
  await page.evaluate(function(){openTellCoach();});await page.waitForTimeout(200);
  items=await page.evaluate(function(){return [].map.call(document.querySelectorAll('#aziSheetBody .rb-tell'),function(b){return b.innerText.replace(/\s+/g,' ').trim();});});
  assert(/^Mă simt bine acum/.test(items[0]||''),'și în antrenament, primul rând e „Mă simt bine acum”',items);
  await tap(page,'#aziSheetBody .rb-tell','^Mă simt bine acum');
  s=await state(page);
  var lt=await page.evaluate(function(){var d=getEffectiveDateRo(),e=sessList()[0];return loadStore().rows.filter(function(r){return r.type==='antrenament'&&r.date===d&&r.exercise===e.name;}).map(function(r){return r.lt;}).join(',');});
  assert(s.mode==='normal','ziua e normală',s);
  assert(lt==='1','setul făcut în ziua ușoară rămâne însemnat ușor',lt);
  var open2=await page.evaluate(function(){return sessionOpen;});
  assert(open2,'rămâi în antrenament');
  // foaia, dacă e deschisă din rândul de pe Azi după un set: spune că seturile făcute rămân
  await page.evaluate(function(){tellMode('usor');closeSession&&closeSession();showTab('azi');});await page.waitForTimeout(200);
  await page.evaluate(function(){openCare();});await page.waitForTimeout(200);
  t=await page.evaluate(sheetTxt);
  assert(/Seturile făcute deja rămân cum au fost\. De acum faci ținta programului\./.test(t),'după un set: „Seturile făcute deja rămân cum au fost”',t);
  await page.evaluate(function(){closeAziSheet(true);});
  assert(!o.errors.length,'fără erori',o.errors);
  await o.ctx.close();

  // ── 5. Lângă o durere ținută minte ──
  section('Lângă o durere: „Ți-a trecut?” le arată pe amândouă');
  o=await open({});page=o.page;
  await page.evaluate(function(){openTellCoach();aziSub(null,'tell');openCarePain('pain');careSet('g','cot');careSet('lvl','2');careSayPain();});await page.waitForTimeout(200);
  await page.evaluate(function(){tellMode('usor');});await page.waitForTimeout(150);
  r=await page.evaluate(coachRow);
  assert(r&&/^Ți-a trecut\? cotul, ziua ușoară · spune-mi când trec$/.test(r.t),'„Ți-a trecut? cotul, ziua ușoară · spune-mi când trec”',r);
  await tap(page,'#azi-content .rb-coach>.rb-rowlink','Ți-a trecut');
  t=await page.evaluate(sheetTxt);
  assert(/Cot/.test(t)&&/Zi ușoară doar azi/.test(t),'„Ține cont de”: cotul și „Zi ușoară · doar azi”',t);
  await tap(page,'#aziSheetBody .rb-opt','^Zi ușoară');
  t=await page.evaluate(sheetTxt);
  assert(/Mă simt bine, fac normal/.test(t),'ziua ușoară se deschide din listă',t);
  await tap(page,'#aziSheetBody button','^Rămâne așa$');
  t=await page.evaluate(sheetTxt);
  assert(/Cot/.test(t)&&/Zi ușoară doar azi/.test(t),'„Rămâne așa” te întoarce în listă',t);
  await page.evaluate(function(){closeAziSheet(true);});
  assert(!o.errors.length,'fără erori',o.errors);
  await o.ctx.close();

  // ── 6. Telefoane mici și engleza ──
  var SIZES=[[320,568,'ro',false],[360,640,'ro',true],[375,812,'en',false],[320,568,'en',true]];
  for(var si=0;si<SIZES.length;si++){
    var S=SIZES[si];
    section('Rândul și foaia, '+S[0]+'×'+S[1]+', '+S[2]+(S[3]?', închis':''));
    o=await open({w:S[0],h:S[1],lang:S[2],dark:S[3]});page=o.page;
    await page.evaluate(function(){tellMode('usor');tellShort();});await page.waitForTimeout(200);
    r=await page.evaluate(coachRow);
    assert(r&&r.fits,'rândul încape pe ecran',r);
    if(S[2]==='en')assert(r&&/^Feeling better\? today: easy day, main exercises only · you can go back to normal$/.test(r.t),'în engleză: „Feeling better? today: easy day, main exercises only · you can go back to normal”',r);
    else assert(r&&/^Te simți mai bine\? azi: zi ușoară, doar exercițiile principale · poți reveni la normal$/.test(r.t),'amândouă în rând',r);
    await page.evaluate(function(){openCare('zi');});await page.waitForTimeout(220);
    t=await page.evaluate(sheetTxt);
    if(S[2]==='en'){
      assert(/I feel fine, normal day/.test(t)&&/It's just for today/.test(t)&&/Keep it this way/.test(t),'foaia în engleză',t);
      assert(!/[ăâîșțĂÂÎȘȚ]/.test(t),'nimic netradus în foaie',t);
    }
    var btn=await page.evaluate(function(){var b=[].filter.call(document.querySelectorAll('#aziSheetBody .rb-primary'),function(x){return x.offsetParent;})[0];if(!b)return null;var q=b.getBoundingClientRect();return {h:Math.round(q.height),bottom:Math.round(q.bottom),vh:innerHeight};});
    assert(btn&&btn.h>=44&&btn.bottom<=btn.vh,'butonul plin se vede întreg',btn);
    if(SHOTS)await page.screenshot({path:path.join(SHOTS,'6-'+S[0]+'x'+S[1]+'-'+S[2]+'.png')});
    await page.evaluate(function(){closeAziSheet(true);openTellCoach();});await page.waitForTimeout(200);
    if(S[2]==='en'){
      t=await page.evaluate(sheetTxt);
      assert(/I feel fine now/.test(t)&&/I have time after all/.test(t),'„Spune-i antrenorului” în engleză',t);
    }
    if(SHOTS)await page.screenshot({path:path.join(SHOTS,'6-spune-'+S[0]+'x'+S[1]+'-'+S[2]+'.png')});
    assert(!o.errors.length,'fără erori',o.errors);
    await o.ctx.close();
  }

  await browser.close();
  console.log('\n══════ REZULTAT: '+pass+' PASS · '+fail+' FAIL ══════');
  process.exit(fail?1:0);
})().catch(function(e){console.error(e);process.exit(1);});
