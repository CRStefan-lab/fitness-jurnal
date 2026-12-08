// Verificările „Am notat la exercițiul greșit” (v190) — aplicația adevărată (index.html) într-un browser fără ecran.
// Programul ownerului, marți (Goblet squat și Sumo squat cu ganteră în aceeași zi): seturile de Goblet squat salvate
// la Sumo squat trec dintr-o atingere la exercițiul bun, cu „câte mai puteai”; „Pune-le la loc” readuce totul exact;
// pe ecranul obișnuit nu apare niciun buton nou (doar în corectare); ceasul pauzei nu se oprește; în Jurnal, la o zi
// trecută, din fereastra setului.
//   node test-muta.js   (Playwright + Chromium)   ·   SHOTS=dosar salvează capturi, W=320 lățimea
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright).');process.exit(1);}
var ROOT=__dirname,NOW='2026-12-08T10:00:00',SHOTS=process.env.SHOTS||'',W=+process.env.W||0;
var pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
function section(t){console.log('\n▸ '+t);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var G='Goblet squat',S='Sumo squat cu ganteră';

(async function(){
  var browser=await pw.chromium.launch();
  async function run(lang,mode,width){
    var ctx=await browser.newContext({viewport:{width:width,height:width<360?640:812},locale:'ro-RO',deviceScaleFactor:SHOTS?2:1});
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
      localStorage.setItem('app_lang',a.lang);localStorage.setItem('app_mode',a.mode);localStorage.setItem('ask_rate','0');
      var rows=[],mk=function(d,ex,n,kg,reps,ts){rows.push({date:d,day:'MARȚI',type:'antrenament',exercise:ex,set:n,reps:reps,kg:kg,note:'',ts:ts,sts:ts});};
      // istoric: o săptămână în urmă (24.11) ambele exerciții; marțea trecută (01.12) Goblet squat notat greșit la Sumo
      [1,2,3,4].forEach(function(n){mk('24.11.2026','Goblet squat',n,20,10,1000+n);});
      [1,2,3].forEach(function(n){mk('24.11.2026','Sumo squat cu ganteră',n,14,12,1100+n);});
      [1,2,3,4].forEach(function(n){mk('01.12.2026','Sumo squat cu ganteră',n,22,10,2000+n);});
      rows.push({date:'01.12.2026',day:'MARȚI',type:'rir',exercise:'Sumo squat cu ganteră',set:'',reps:2,kg:'',note:'ok',ts:2010});
      localStorage.setItem('fitness_jurnal_v1',JSON.stringify({version:1,rows:rows}));
    },{lang:lang,mode:mode});
    await page.reload();
    await page.waitForFunction(function(){return typeof sessList==='function'&&sessList().length>0;});
    var en=lang==='en',tag=lang+'-'+mode+'-'+width;
    async function shot(n){if(SHOTS)await page.screenshot({path:path.join(SHOTS,tag+'-'+n+'.png')});}
    var rowsOf=function(d,ex){return page.evaluate(function(a){return loadStore().rows.filter(function(r){return r.type==='antrenament'&&r.date===a.d&&r.exercise===a.ex;}).sort(function(x,y){return x.set-y.set;}).map(function(r){return r.set+':'+r.kg+'x'+r.reps;});},{d:d,ex:ex});};
    var rirOf=function(d,ex){return page.evaluate(function(a){var r=loadStore().rows.filter(function(r){return r.type==='rir'&&r.date===a.d&&r.exercise===a.ex;})[0];return r?r.reps:null;},{d:d,ex:ex});};
    var txt=function(){return page.evaluate(function(){return document.getElementById('sesiune-content').innerText;});};
    var tombs=function(){return page.evaluate(function(){var st=loadStore(),bad=0;st.rows.forEach(function(r){var k=rowKey(r);if(st.deleted&&st.deleted[k]&&st.deleted[k]>=r.ts)bad++;});return bad;});};
    var D='08.12.2026';

    section('['+tag+'] ziua: Goblet squat și Sumo squat în același antrenament');
    var names=await page.evaluate(function(){return sessList().map(function(e){return e.name;});});
    assert(names.indexOf(G)>=0&&names.indexOf(S)>=0,'marți, programul ownerului are amândouă',names);

    section('['+tag+'] seturile de Goblet squat salvate la Sumo squat');
    await page.evaluate(function(S){
      var l=sessList(),si=0;l.forEach(function(e,i){if(e.name===S)si=i;});openSession(si);
      for(var n=1;n<=3;n++){setData[S][n]={reps:10,kg:22,savedOnServer:false};saveSet(encKey(S),n,si,false);stopRestTimer();}
      rirPromptEx=null;addRow({date:getEffectiveDateRo(),day:'MARȚI',type:'rir',exercise:S,set:'',reps:3,kg:'',note:'easy'});
      renderSession(si);
    },S);
    await page.waitForTimeout(300);
    await page.evaluate(function(){stopRestTimer();rirPromptEx=null;rirEdit=null;renderSession(sessionExIdx);});
    var t0=await txt();
    assert(t0.indexOf(en?'I logged it under the wrong exercise':'Am notat la exercițiul greșit')<0,'pe ecranul obișnuit nu apare niciun buton nou',t0);
    assert((await rowsOf(D,S)).length===3,'trei seturi la Sumo squat');
    await page.evaluate(function(){sessPickSet(1);});
    var t1=await txt();
    assert(t1.indexOf(en?'I logged it under the wrong exercise':'Am notat la exercițiul greșit')>=0,'la corectare apare „Am notat la exercițiul greșit”',t1);
    await shot('1-corectezi');
    await page.click('#sesiune-content .rb-mvbtn');
    await page.waitForTimeout(250);
    var sh=await page.evaluate(function(){var m=document.getElementById('aziSheet');return {open:m&&m.classList.contains('show'),t:m?m.innerText:''};});
    assert(sh.open,'se deschide foaia');
    assert(sh.t.indexOf(G)>=0,'Goblet squat e în lista zilei',sh.t);
    assert(sh.t.indexOf(en?'3 sets':'3 seturi')>=0,'spune câte seturi mută',sh.t);
    assert(sh.t.indexOf(en?'Another exercise from the plan':'Alt exercițiu din plan')>=0,'restul planului e după „Alt exercițiu din plan”',sh.t);
    assert(sh.t.indexOf('Împins gantere bancă înclinată')<0,'exercițiile din alte zile nu umplu foaia de la început',sh.t);
    await shot('2-foaia');
    // ceasul pornit de dinainte nu se oprește
    await page.evaluate(function(){startRestTimer(true,120);});
    var dl0=await page.evaluate(function(){return restTimerState.deadline;});
    await page.click('#aziSheet .rb-opt:has-text("'+G+'")');
    await page.waitForTimeout(250);
    var dl1=await page.evaluate(function(){return restTimerState.deadline;});
    assert(dl0&&dl0===dl1,'ceasul pauzei nu se oprește și nu repornește',[dl0,dl1]);
    await page.evaluate(function(){stopRestTimer();renderSession(sessionExIdx);});
    assert(JSON.stringify(await rowsOf(D,G))==='["1:22x10","2:22x10","3:22x10"]','seturile sunt la Goblet squat',await rowsOf(D,G));
    assert((await rowsOf(D,S)).length===0,'la Sumo squat nu mai e nimic azi');
    assert(await rirOf(D,G)===3&&await rirOf(D,S)===null,'„câte mai puteai” merge cu seturile');
    var cur=await page.evaluate(function(){return sessList()[sessionExIdx].name;});
    assert(cur===G,'ecranul trece la Goblet squat, unde se văd seturile',cur);
    var t2=await txt();
    assert(t2.indexOf(en?'Put them back':'Pune-le la loc')>=0&&t2.indexOf('Sumo squat')>=0,'„Mutate aici de la Sumo squat” + „Pune-le la loc”',t2);
    assert(await tombs()===0,'rândurile noi sunt mai noi decât urmele ștergerii (sincronizarea nu le scoate)');
    await shot('3-mutate');
    var mem=await page.evaluate(function(a){return {g:Object.keys(setData[a.G]||{}).filter(function(k){return setData[a.G][k].savedOnServer;}).length,s:Object.keys(setData[a.S]||{}).filter(function(k){return setData[a.S][k].savedOnServer;}).length};},{G:G,S:S});
    assert(mem.g===3&&mem.s===0,'ecranul știe imediat (fără reîncărcare)',mem);

    section('['+tag+'] „Pune-le la loc”');
    await page.click('#sesiune-content .rb-mvund button');
    await page.waitForTimeout(150);
    assert(JSON.stringify(await rowsOf(D,S))==='["1:22x10","2:22x10","3:22x10"]','seturile sunt iar la Sumo squat',await rowsOf(D,S));
    assert((await rowsOf(D,G)).length===0&&await rirOf(D,S)===3&&await rirOf(D,G)===null,'Goblet squat gol, răspunsul înapoi');
    assert(await tombs()===0,'rândurile puse la loc nu sunt scoase de sincronizare');
    var cur2=await page.evaluate(function(){return sessList()[sessionExIdx].name;});
    assert(cur2===S,'ecranul se întoarce la Sumo squat',cur2);

    section('['+tag+'] Goblet squat are deja seturi: cele mutate vin la rând');
    await page.evaluate(function(a){
      var l=sessList(),gi=0;l.forEach(function(e,i){if(e.name===a.G)gi=i;});
      // două seturi de Goblet squat salvate DUPĂ cele de la Sumo squat
      openSession(gi);
      for(var n=1;n<=2;n++){setData[a.G][n]={reps:12,kg:22,savedOnServer:false};saveSet(encKey(a.G),n,gi,false);stopRestTimer();}
      rirPromptEx=null;
    },{G:G,S:S});
    await page.waitForTimeout(300);
    await page.evaluate(function(a){stopRestTimer();rirPromptEx=null;rirEdit=null;var l=sessList(),si=0;l.forEach(function(e,i){if(e.name===a.S)si=i;});openSession(si);sessPickSet(1);},{G:G,S:S});
    await page.click('#sesiune-content .rb-mvbtn');
    await page.waitForTimeout(200);
    var sh2=await page.evaluate(function(){return document.getElementById('aziSheet').innerText;});
    assert(sh2.indexOf(en?'already has 2 sets':'are deja 2 seturi')>=0,'foaia spune că Goblet squat are deja 2 seturi',sh2);
    await page.click('#aziSheet .rb-opt:has-text("'+G+'")');
    await page.waitForTimeout(200);
    assert(JSON.stringify(await rowsOf(D,G))==='["1:22x10","2:22x10","3:22x10","4:22x12","5:22x12"]','toate cinci, în ordinea în care au fost salvate',await rowsOf(D,G));
    var t3=await page.evaluate(function(){var e=sessList()[sessionExIdx];return effectiveSets(e,sessionExIdx);});
    assert(t3===5,'pe ecran se văd toate cele cinci',t3);
    await shot('4-la-rand');
    await page.evaluate(function(a){var e=sessList()[sessionExIdx];setData[a.G][6]={reps:10,kg:22,savedOnServer:false};sessAddSet();sessSave();},{G:G});
    await page.waitForTimeout(300);
    await page.evaluate(function(){stopRestTimer();rirPromptEx=null;rirEdit=null;renderSession(sessionExIdx);});
    var t4=await txt();
    assert(t4.indexOf(en?'Put them back':'Pune-le la loc')<0,'după un set nou salvat, „Pune-le la loc” dispare',t4);

    section('['+tag+'] Jurnal: o zi trecută');
    await page.evaluate(function(){closeSession();showTab('istoric');currentWeekOffset=-1;renderHistoric();});
    await page.waitForTimeout(150);
    await page.evaluate(function(){startRestTimer(true,120);});
    var dl2=await page.evaluate(function(){return restTimerState.deadline;});
    await page.evaluate(function(){var b=[].slice.call(document.querySelectorAll('.hist-card'));b.forEach(function(c){if(c.innerText.indexOf('Sumo')>=0)c.classList.add('open');});});
    var btn=await page.$('.hist-card.open .hist-set[aria-label]');
    await page.evaluate(function(S){openEdit(encKey('01.12.2026'),encKey(S),1);},S);
    await page.waitForTimeout(150);
    var mv=await page.evaluate(function(){var b=document.getElementById('editMove');return b&&getComputedStyle(b).display!=='none';});
    assert(mv,'fereastra setului are „Am notat la exercițiul greșit”');
    await shot('5-jurnal-set');
    await page.click('#editMove');
    await page.waitForTimeout(250);
    var sh3=await page.evaluate(function(){return document.getElementById('aziSheet').innerText;});
    assert(sh3.indexOf(G)>=0&&sh3.indexOf(en?'4 sets':'4 seturi')>=0,'aceeași foaie, cu ziua aceea',sh3);
    assert(sh3.indexOf(en?'reps left':'câte mai puteai')>=0,'spune că merge și răspunsul',sh3);
    await shot('6-jurnal-foaia');
    await page.click('#aziSheet .rb-opt:has-text("'+G+'")');
    await page.waitForTimeout(250);
    assert(JSON.stringify(await rowsOf('01.12.2026',G))==='["1:22x10","2:22x10","3:22x10","4:22x10"]','seturile zilei trecute sunt la Goblet squat',await rowsOf('01.12.2026',G));
    assert(await rirOf('01.12.2026',G)===2,'răspunsul zilei trecute la fel');
    var pr=await page.evaluate(function(G){return loadStore().rows.filter(function(r){return r.type==='antrenament'&&r.date==='01.12.2026'&&r.exercise===G;}).map(function(r){return r.note;});},G);
    assert(pr[0]==='PR:kg','recordul se socotește față de Goblet squat (22 kg > 20 kg)',pr);
    var dl3=await page.evaluate(function(){return restTimerState.deadline;});
    assert(dl2===dl3,'ceasul pauzei merge mai departe',[dl2,dl3]);
    var hj=await page.evaluate(function(){return document.getElementById('hist-content').innerText;});
    assert(hj.indexOf(en?'Put them back':'Pune-le la loc')>=0,'Jurnalul arată „Pune-le la loc” în ziua aceea',hj);
    await page.evaluate(function(){var b=document.querySelector('#hist-content .rb-mvund');if(b)b.scrollIntoView({block:'start'});window.scrollBy(0,-120);});
    await page.waitForTimeout(3500);
    await shot('7-jurnal-mutate');
    await page.click('#hist-content .rb-mvund button');
    await page.waitForTimeout(150);
    assert(JSON.stringify(await rowsOf('01.12.2026',S))==='["1:22x10","2:22x10","3:22x10","4:22x10"]'&&(await rowsOf('01.12.2026',G)).length===0,'și în Jurnal totul revine');
    await page.evaluate(function(S){openAddSet(encKey('01.12.2026'),encKey(S),5);},S);
    var mv2=await page.evaluate(function(){return getComputedStyle(document.getElementById('editMove')).display;});
    assert(mv2==='none','la „+ set” (set nou) rândul nu apare',mv2);
    await page.evaluate(function(){closeEdit();stopRestTimer();});
    assert(errors.length===0,'fără erori în pagină',errors);
    await ctx.close();
  }
  await run('ro','light',W||375);
  await run('en','dark',W||320);
  await browser.close();
  console.log('\n'+pass+' trecute, '+fail+' FAIL');
  process.exit(fail?1:0);
})().catch(function(e){console.error(e);process.exit(1);});
