// Verificările v190 — „Șterg setul” la vedere și exercițiile de azi deschise în pauză, fără să oprești ceasul.
// Ownerul, 8 dec 2026: „o mică iconiță să se vadă șterg setul”; „dacă timer-ul e pornit nu pot intra în antrenament
// să mai modific ceva”. Programul ownerului, marți. Aplicația adevărată într-un browser fără ecran.
//   node test-pauza-intru.js   (Playwright + Chromium)   ·   SHOTS=dosar salvează capturi
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright).');process.exit(1);}
var ROOT=__dirname,NOW='2026-12-08T10:00:00',SHOTS=process.env.SHOTS||'';
var pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
function section(t){console.log('\n▸ '+t);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var G='Goblet squat',S='Sumo squat cu ganteră';

(async function(){
  var browser=await pw.chromium.launch();
  async function run(lang,mode,w,h){
    var ctx=await browser.newContext({viewport:{width:w,height:h},locale:'ro-RO',deviceScaleFactor:SHOTS?2:1});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage(),errors=[];
    page.on('pageerror',function(e){errors.push(e.message);});
    page.on('dialog',function(d){d.accept().catch(function(){});});
    await page.clock.install({time:new Date(NOW)});
    await page.goto('http://app.local/index.html');
    await page.evaluate(function(a){
      localStorage.clear();
      localStorage.setItem('legacy_program','1');localStorage.setItem('onboarding_done','1');
      localStorage.setItem('app_lang',a.lang);localStorage.setItem('app_mode',a.mode);localStorage.setItem('ask_rate','0');localStorage.setItem('kp_used','1');
      var rows=[];[1,2,3,4].forEach(function(n){rows.push({date:'01.12.2026',day:'MARȚI',type:'antrenament',exercise:'Goblet squat',set:n,reps:10,kg:20,note:'',ts:1000+n,sts:1000+n});});
      [1,2,3].forEach(function(n){rows.push({date:'01.12.2026',day:'MARȚI',type:'antrenament',exercise:'Sumo squat cu ganteră',set:n,reps:12,kg:14,note:'',ts:1100+n,sts:1100+n});});
      localStorage.setItem('fitness_jurnal_v1',JSON.stringify({version:1,rows:rows}));
    },{lang:lang,mode:mode});
    await page.reload();
    await page.waitForFunction(function(){return typeof sessList==='function'&&sessList().length>0;});
    var en=lang==='en',tag=lang+'-'+mode+'-'+w;
    async function shot(n){if(SHOTS)await page.screenshot({path:path.join(SHOTS,tag+'-'+n+'.png')});}
    var txt=function(){return page.evaluate(function(){return document.getElementById('sesiune-content').innerText;});};
    var st=function(){return page.evaluate(function(){return {dl:restTimerState.deadline,peek:sessPeek,rest:!!document.getElementById('ssClk'),strip:!!document.getElementById('ssPeekClk'),ex:sessList()[sessionExIdx].name,edit:sessionEdit?sessionEdit.n:0};});};
    var setsOf=function(ex){return page.evaluate(function(ex){var d=getEffectiveDateRo();return loadStore().rows.filter(function(r){return r.type==='antrenament'&&r.date===d&&r.exercise===ex;}).sort(function(a,b){return a.set-b.set;}).map(function(r){return r.set+':'+r.kg+'x'+r.reps;});},ex);};
    var gi=await page.evaluate(function(G){var i=0;sessList().forEach(function(e,j){if(e.name===G)i=j;});return i;},G);
    var si=await page.evaluate(function(S){var i=0;sessList().forEach(function(e,j){if(e.name===S)i=j;});return i;},S);

    section('['+tag+'] „Șterg setul” la vedere');
    await page.evaluate(function(gi){openSession(gi);var e=sessList()[gi];setData[e.name][1]={reps:10,kg:22,savedOnServer:false};saveSet(encKey(e.name),1,gi,false);renderSession(gi);},gi);
    await page.waitForTimeout(200);
    var s0=await st();
    assert(s0.dl&&s0.rest,'după setul 1: pauza, cu ceasul',s0);
    await page.evaluate(function(){stopRestTimer();});
    await page.waitForTimeout(100);
    await page.evaluate(function(){renderSession(sessionExIdx);});
    var pen=await page.evaluate(function(){var b=document.querySelector('#sesiune-content .rb-sets.big>button.ok');return b?getComputedStyle(b,'::after').content:null;});
    assert(pen&&pen!=='none','setul salvat are creionul (atingi = corectezi sau ștergi)',pen);
    var lbl=await page.evaluate(function(){var b=document.querySelector('#sesiune-content .rb-sets.big>button.ok');return b.getAttribute('aria-label');});
    assert(lbl.indexOf(en?'correct or delete':'corectezi sau să ștergi')>=0,'cititorul de ecran spune „corectezi sau ștergi”',lbl);
    await shot('1-set-salvat');
    await page.click('#sesiune-content .rb-sets.big>button.ok');
    var del=await page.evaluate(function(){var b=document.querySelector('#sesiune-content .rb-delbtn');return b?{svg:!!b.querySelector('svg'),t:b.innerText}:null;});
    assert(del&&del.svg&&del.t.indexOf(en?'Delete set 1':'Șterg setul 1')>=0,'„Șterg setul 1” are coșul',del);
    var t1=await txt();
    if(h>700)assert(t1.indexOf(en?'or delete it':'sau șterge-l')>=0,'propoziția de corectare spune că-l poți șterge',t1);
    await shot('2-corectezi');
    await page.evaluate(function(){sessPickSet(1);});

    section('['+tag+'] în pauză: intri în exercițiu, ceasul merge');
    await page.evaluate(function(gi){var e=sessList()[gi];setData[e.name][2]={reps:10,kg:22,savedOnServer:false};saveSet(encKey(e.name),2,gi,false);renderSession(gi);},gi);
    await page.waitForTimeout(200);
    var s1=await st();
    assert(s1.rest&&s1.dl,'pauza după setul 2',s1);
    var link=await page.$('#sesiune-content button.rb-rcpt');
    assert(!!link,'rândul „setul 2 salvat” e un buton întreg (v202)');
    var go=await page.evaluate(function(){var g=document.querySelector('#sesiune-content .rb-rcgo'),r=g.getBoundingClientRect(),s=g.querySelector('svg').getBoundingClientRect();return {t:g.innerText.trim(),h:Math.round(r.height),icon:Math.round(s.width)};});
    assert(go.t===(en?'Sets':'Seturile')&&go.icon>=18&&go.h>=40,'în dreapta: creionul mare și „Seturile”',go);
    // pauza încape: „Sunt gata” la vedere
    var fit=await page.evaluate(function(){var b=[].slice.call(document.querySelectorAll('#sesiune-content .rb-primary')).pop();var r=b.getBoundingClientRect();return r.bottom<=window.innerHeight+1;});
    assert(fit,'„Sunt gata” rămâne la vedere',fit);
    await shot('3-pauza');
    await page.click('#sesiune-content button.rb-rcpt');
    await page.waitForTimeout(100);
    var fr=await page.evaluate(function(){return [].map.call(document.querySelectorAll('#aziSheetBody .rb-fixrows .rb-rowlink'),function(b){return b.innerText.replace(/\s+/g,' ').trim();});});
    assert(fr.length===2&&fr[0].indexOf(en?'See or fix your sets':'Văd sau corectez seturile')===0,'„Seturile de azi”: întâi „Văd sau corectez seturile”, apoi „Anulez setul”',fr);
    await page.click('#aziSheetBody .rb-fixrows .rb-rowlink:nth-child(1)');
    await page.waitForTimeout(150);
    var s2=await st();
    assert(!s2.rest&&s2.strip&&s2.peek&&s2.ex===G,'ecranul exercițiului, cu ceasul pauzei sus',s2);
    assert(s2.dl===s1.dl,'ceasul nu s-a oprit',[s1.dl,s2.dl]);
    var pp=await page.evaluate(function(){var b=document.querySelector('.rb-peekpill');return b?{t:b.innerText,a:b.getAttribute('aria-label')}:null;});
    assert(pp&&pp.t.indexOf(en?'Rest':'Pauză')>=0&&pp.a.indexOf(en?'Back to rest':'Înapoi la pauză')>=0,'sus, în locul lui „1 din 5”: ceasul pauzei, care te duce înapoi',pp);
    await page.clock.runFor(3000);
    var ck=await page.evaluate(function(){return document.getElementById('ssPeekClk').textContent;});
    assert(/\d:\d\d/.test(ck),'ceasul din bandă merge',ck);
    await shot('4-in-exercitiu');
    // corectezi setul 1 (fără să pornească altă pauză)
    await page.evaluate(function(){sessPickSet(1);var c=sessCtx();c.v.reps=11;sessSave();});
    await page.waitForTimeout(100);
    var s3=await st();
    assert(JSON.stringify(await setsOf(G))==='["1:22x11","2:22x10"]','setul 1 corectat',await setsOf(G));
    assert(s3.dl===s1.dl&&s3.strip&&!s3.rest,'corectarea nu atinge pauza; rămâi în exercițiu',s3);
    // ștergi setul 2
    await page.evaluate(function(){sessPickSet(2);});
    await page.click('#sesiune-content .rb-delbtn');
    var s4=await st();
    assert(JSON.stringify(await setsOf(G))==='["1:22x11"]','setul 2 șters',await setsOf(G));
    assert(s4.dl===s1.dl&&s4.strip,'ștergerea nu atinge pauza',s4);
    await page.click('#sesiune-content .rb-peekpill');
    var s5=await st();
    assert(s5.rest&&!s5.peek&&s5.dl===s1.dl,'„Înapoi la pauză” = ceasul mare, același termen',s5);

    section('['+tag+'] în pauză: din listă, în alt exercițiu');
    await page.evaluate(function(){closeSession();});
    await page.waitForTimeout(100);
    await page.evaluate(function(si){var b=[].slice.call(document.querySelectorAll('#tab-lista .rb-ex, .rb-ex')).filter(function(x){return x.getAttribute('onclick')==='sessPeekOpen('+si+')';})[0];b.click();},si);
    await page.waitForTimeout(100);
    var s6=await st();
    assert(s6.ex===S&&s6.strip&&!s6.rest&&s6.dl===s1.dl,'Sumo squat se deschide la set, pauza merge',s6);
    await page.evaluate(function(gi){document.querySelectorAll('.ss-rail button')[gi].click();},gi);
    var s7=await st();
    assert(s7.ex===G&&s7.rest&&!s7.peek,'bara de sus, exercițiul din pauză → înapoi la ceas',s7);
    await page.evaluate(function(si){document.querySelectorAll('.ss-rail button')[si].click();},si);
    var s8=await st();
    assert(s8.ex===S&&s8.peek,'bara de sus, alt exercițiu → îl deschide',s8);

    section('['+tag+'] pauza se termină cât ești în exercițiu');
    var left=await page.evaluate(function(){return restTimerState.deadline-Date.now();});
    await page.clock.runFor(left+1500);
    await page.waitForTimeout(100);
    var s9=await st();
    assert(s9.ex===S&&!s9.peek&&!s9.strip&&!s9.rest,'banda pleacă, rămâi la Sumo squat (nu te mută)',s9);

    section('['+tag+'] un set nou în exercițiul deschis din pauză');
    await page.evaluate(function(gi){var e=sessList()[gi];setData[e.name][2]={reps:10,kg:22,savedOnServer:false};openSession(gi);sessSave();},gi);
    await page.waitForTimeout(200);
    await page.evaluate(function(si){sessPeekOpen(si);},si);
    var sA=await st();
    assert(sA.peek&&sA.ex===S,'în Sumo squat, cu pauza de la Goblet squat',sA);
    await page.evaluate(function(){sessSave();});
    await page.waitForTimeout(200);
    var sB=await st();
    assert(!sB.peek&&sB.rest&&sB.ex===S,'setul nou pornește pauza lui, ca de obicei',sB);
    assert((await setsOf(S)).length===1,'setul e salvat la Sumo squat');
    await page.evaluate(function(){stopRestTimer();});
    assert(errors.length===0,'fără erori în pagină',errors);
    await ctx.close();
  }
  await run('ro','light',375,812);
  await run('en','dark',360,640);
  await run('ro','dark',320,640);
  await browser.close();
  console.log('\n'+pass+' trecute, '+fail+' FAIL');
  process.exit(fail?1:0);
})().catch(function(e){console.error(e);process.exit(1);});
