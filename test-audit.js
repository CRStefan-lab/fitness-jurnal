// Verificările v192 — cele cinci reparații din auditul din 8 dec 2026 („unde se blochează omul sau nu poate corecta ceva”).
// (1) măsurătorile și cântăririle se corectează și se șterg; (2) exercițiul „doar azi” se redenumește sau se scoate;
// (3) din Jurnal ajungi în antrenamentul unei zile trecute; (4) nicio fereastră gri a browserului: întrebările sunt foi
// ale aplicației; (5) ziua sărită are „Am făcut-o, dar n-am notat”. Programul ownerului, ziua = marți 8.12.2026.
//   node test-audit.js   (Playwright + Chromium)   ·   SHOTS=dosar salvează capturi
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright).');process.exit(1);}
var ROOT=__dirname,NOW='2026-12-08T10:00:00',SHOTS=process.env.SHOTS||'';
var pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
function section(t){console.log('\n▸ '+t);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var G='Goblet squat';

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
    var page=await ctx.newPage(),errors=[],dialogs=[];
    page.on('pageerror',function(e){errors.push(e.message);});
    page.on('dialog',function(d){dialogs.push(d.type()+': '+d.message().slice(0,60));d.dismiss().catch(function(){});});
    await page.clock.install({time:new Date(NOW)});
    await page.goto('http://app.local/index.html');
    await page.evaluate(function(a){
      localStorage.clear();
      localStorage.setItem('legacy_program','1');localStorage.setItem('onboarding_done','1');
      localStorage.setItem('app_lang',a.lang);localStorage.setItem('app_mode',a.mode);localStorage.setItem('ask_rate','0');localStorage.setItem('kp_used','1');
      var rows=[];[1,2,3,4].forEach(function(n){rows.push({date:'01.12.2026',day:'MARȚI',type:'antrenament',exercise:'Goblet squat',set:n,reps:10,kg:20,note:'',ts:1000+n,sts:1000+n});});
      [1,2,3].forEach(function(n){rows.push({date:'01.12.2026',day:'MARȚI',type:'antrenament',exercise:'Sumo squat cu ganteră',set:n,reps:12,kg:14,note:'',ts:1100+n,sts:1100+n});});
      // ziua de luni a săptămânii trecute, făcută: ca să existe un program „început” înainte de lunea asta
      rows.push({date:'30.11.2026',day:'LUNI',type:'antrenament',exercise:'Împins cu gantere pe bancă plată',set:1,reps:10,kg:20,note:'',ts:900,sts:900});
      [1,2,3].forEach(function(n){rows.push({date:'04.12.2026',day:'VINERI',type:'antrenament',exercise:'Hip thrust cu bara',set:n,reps:10,kg:40,note:'',ts:Date.parse('2026-12-04T18:00:00')+n*150000,sts:Date.parse('2026-12-04T18:00:00')+n*150000});}); // o singură zi sărită, nu o absență (v242)
      var m=function(d,o){var r={date:d,day:'',type:'masuratoare',note:'',weight:null,waist:null,neck:null,hip:null,chest:null,biceps:null,thigh:null,calf:null,ts:800};for(var k in o)r[k]=o[k];return r;};
      rows.push(m('01.12.2026',{weight:82,waist:84}),m('03.12.2026',{weight:81.5}),m('05.12.2026',{weight:81.2,waist:83.5}));
      localStorage.setItem('fitness_jurnal_v1',JSON.stringify({version:1,rows:rows}));
    },{lang:lang,mode:mode});
    await page.reload();
    await page.waitForFunction(function(){return typeof sessList==='function'&&sessList().length>0;});
    var en=lang==='en',tag=lang+'-'+mode+'-'+w;
    async function shot(n){if(SHOTS){await page.waitForTimeout(400);await page.screenshot({path:path.join(SHOTS,tag+'-'+n+'.png')});}}
    var ask=function(){return page.evaluate(function(){var m=document.getElementById('askDlg');if(!m.classList.contains('show'))return null;var r=m.querySelector('.modal-content').getBoundingClientRect();var b=[].slice.call(m.querySelectorAll('.ask-btns button')).map(function(x){var q=x.getBoundingClientRect();return {t:x.innerText.trim(),cls:x.className,vis:q.bottom<=innerHeight+1&&q.top>=0};});return {ttl:document.getElementById('askTtl').innerText,txt:m.querySelector('#askBody').innerText,btns:b,x:!!m.querySelector('.sh-x'),top:(function(){var s=[].filter.call(document.querySelectorAll('.modal.show'),function(x){return x!==m;});return s.every(function(x){return x.compareDocumentPosition(m)&Node.DOCUMENT_POSITION_FOLLOWING;});})()};});};
    var clickAsk=async function(i){await page.click('#askDlg .ask-btns button:nth-child('+(i+1)+')');await page.waitForTimeout(150);};
    var rowsOf=function(type,d){return page.evaluate(function(a){return loadStore().rows.filter(function(r){return r.type===a.t&&(!a.d||r.date===a.d);});},{t:type,d:d});};
    await page.waitForTimeout(300);

    // ── (5) Ziua sărită ──
    section('['+tag+'] ziua nefăcută: „Am făcut-o, dar n-am notat”');
    await page.evaluate(function(){resetWorkoutDay();showTab('azi');});
    await page.waitForTimeout(200);
    var mc=await page.evaluate(function(){var c=missedCandidate();var l=document.querySelector('#azi-content .note-logged');return {m:c&&c.m.date,link:!!l,vis:!!(l&&l.getClientRects().length)};});
    assert(mc.m==='07.12.2026'&&mc.link&&mc.vis,'cartonașul zilei de luni are legătura',mc);
    if(mc.link){
      await page.evaluate(function(){var l=document.querySelector('#azi-content .note-logged');l.scrollIntoView({block:'center'});});
      await shot('9-zi-sarita');
      await page.click('#azi-content .note-logged');
      await page.waitForTimeout(250);
      var ml=await page.evaluate(function(){return {tab:curTabName,d:getEffectiveDateRo(),day:schedule[getEffectiveDayIdx()].day};});
      assert(ml.tab==='lista'&&ml.d==='07.12.2026'&&ml.day==='LUNI','te duce în antrenamentul de luni, pe data lui',ml);
      // notezi un set → cartonașul pleacă
      await page.evaluate(function(){var e=sessList()[0];openSession(0);setData[e.name][1]={reps:10,kg:20,savedOnServer:false};saveSet(encKey(e.name),1,0,false,true);stopRestTimer();closeSession();resetWorkoutDay();showTab('azi');});
      await page.waitForTimeout(150);
      var gone=await page.evaluate(function(){var c=missedCandidate();return c?c.m.date:null;});
      assert(gone!=='07.12.2026','după ce notezi, ziua nu mai e „nefăcută”',gone);
    }

    // ── (4) Fereastra de întrebare a aplicației ──
    section('['+tag+'] set fără greutate în antrenament: foaia aplicației, nu fereastra gri');
    var gi=await page.evaluate(function(G){var i=0;sessList().forEach(function(e,j){if(e.name===G)i=j;});return i;},G);
    await page.evaluate(function(gi){openSession(gi);var e=sessList()[gi];setData[e.name][1]={reps:10,kg:'',savedOnServer:false,kgAsked:true};renderSession(gi);},gi);
    await page.waitForTimeout(150);
    await page.evaluate(function(){sessSave();});
    await page.waitForTimeout(200);
    var a1=await ask();
    assert(a1&&a1.ttl===(en?'Set 1 with no weight?':'Setul 1 fără greutate?'),'„Salvează” fără greutate deschide întrebarea aplicației',a1);
    assert(a1&&a1.btns.length===2&&/rb-primary/.test(a1.btns[0].cls)&&a1.btns[0].t===(en?'Enter the weight':'Scriu greutatea'),'butonul plin e „Scriu greutatea” (ce vrei de obicei)',a1&&a1.btns);
    assert(a1&&a1.btns.every(function(b){return b.vis;}),'ambele butoane încap pe ecran',a1&&a1.btns);
    assert(a1&&a1.x&&a1.top,'are × și stă deasupra celorlalte ferestre',a1);
    assert(a1&&a1.txt.indexOf('10')>=0,'spune câte repetări ai scris',a1&&a1.txt);
    await shot('1-fara-greutate');
    await clickAsk(0);
    var kp=await page.evaluate(function(){return document.getElementById('kpSheet').classList.contains('show')&&kpState&&kpState.f;});
    assert(kp==='kg','„Scriu greutatea” deschide tastatura la greutate',kp);
    assert((await rowsOf('antrenament','08.12.2026')).length===0,'nimic salvat încă');
    await page.evaluate(function(){kpClose();sessSave();});
    await page.waitForTimeout(150);
    await clickAsk(1);
    var r1=await rowsOf('antrenament','08.12.2026');
    assert(r1.length===1&&r1[0].kg===0&&r1[0].reps===10,'„Îl salvez fără greutate” salvează setul cu 0 kg',r1);
    await page.evaluate(function(){stopRestTimer();});

    section('['+tag+'] butonul „înapoi” și atingerea în afară = „nu”');
    await page.evaluate(function(){appAsk({ttl:'Test',text:['x'],yes:'Da',onYes:function(){window._askY=1;},onNo:function(){window._askN=(window._askN||0)+1;}});});
    await page.evaluate(function(){var f=navBackAction();if(f)f();});
    await page.waitForTimeout(100);
    var nb=await page.evaluate(function(){return {open:document.getElementById('askDlg').classList.contains('show'),y:window._askY||0,n:window._askN||0};});
    assert(!nb.open&&!nb.y&&nb.n===1,'„înapoi” închide întrebarea fără să facă nimic',nb);
    await page.evaluate(function(){appAsk({ttl:'Test',text:['x'],yes:'Da',onYes:function(){window._askY=1;},onNo:function(){window._askN=(window._askN||0)+1;}});});
    await page.mouse.click(w/2,8);
    await page.waitForTimeout(100);
    nb=await page.evaluate(function(){return {open:document.getElementById('askDlg').classList.contains('show'),y:window._askY||0,n:window._askN||0};});
    assert(!nb.open&&!nb.y&&nb.n===2,'atingerea în afară = „nu”',nb);

    section('['+tag+'] săptămâna ușoară, ciclul nou: întâi întrebarea, „Renunț” nu schimbă nimic');
    await page.evaluate(function(){localStorage.setItem('manual_deload_until','2026-12-13');deloadStop();});
    var a2=await ask();
    assert(a2&&a2.ttl===(en?'Stop the easy week?':'Oprești săptămâna ușoară?'),'oprirea săptămânii ușoare întreabă în foaia aplicației',a2&&a2.ttl);
    await clickAsk(1);
    assert(await page.evaluate(function(){return localStorage.getItem('manual_deload_until');})==='2026-12-13','„Rămân pe ea” păstrează săptămâna ușoară');
    await page.evaluate(function(){deloadStop();});await clickAsk(0);
    assert(await page.evaluate(function(){return localStorage.getItem('manual_deload_until');})===null,'„O opresc” o oprește');
    var cs0=await page.evaluate(function(){return localStorage.getItem('program_cycle_start');});
    await page.evaluate(function(){startNewCycle();});
    var a3=await ask();
    assert(a3&&a3.btns[0].t===(en?'Start the new cycle':'Încep ciclul nou'),'ciclul nou întreabă în foaia aplicației',a3&&a3.btns);
    await shot('2-ciclu-nou');
    await clickAsk(1);
    assert(await page.evaluate(function(){return localStorage.getItem('program_cycle_start');})===cs0,'„Renunț” nu începe ciclul');

    section('['+tag+'] „Alt motiv” la sărit: căsuță în foaie, nu fereastra gri');
    var si=await page.evaluate(function(){var i=-1;sessList().forEach(function(e,j){if(i<0&&!e.star&&e.name!=='Goblet squat'&&isRIRRelevant(e.name))i=j;});return i;});
    await page.evaluate(function(si){openSession(si);sessSkipMenu();},si);
    await page.click('#aziSheet .skip-pill:last-of-type');
    await page.waitForTimeout(150);
    var hasIn=await page.evaluate(function(){return !!document.getElementById('skipWhy');});
    assert(hasIn,'„Alt motiv” deschide o căsuță',hasIn);
    await page.fill('#skipWhy','genunchiul');
    await page.click('#aziSheet .rb-primary');
    await page.waitForTimeout(150);
    var sk=await rowsOf('skip','08.12.2026');
    assert(sk.length===1&&sk[0].note==='genunchiul','motivul scris intră la exercițiul sărit',sk);
    await page.evaluate(function(){stopRestTimer();closeSession();});

    // ── (2) Exercițiul adăugat doar azi ──
    section('['+tag+'] exercițiul „doar azi”: îi schimbi numele, îl scoți');
    await page.evaluate(function(){showTab('lista');openAddExercise();});
    await page.fill('#addExName','Flexii la bara EZ');
    await page.click('#aziSheet .rb-primary');
    await page.waitForTimeout(150);
    var ci=await page.evaluate(function(){var i=-1;sessList().forEach(function(e,j){if(e.name==='Flexii la bara EZ')i=j;});return i;});
    assert(ci>=0,'exercițiul adăugat e în listă',ci);
    await page.evaluate(function(ci){openSession(ci);var e=sessList()[ci];setData[e.name][1]={reps:10,kg:12,savedOnServer:false};saveSet(encKey(e.name),1,ci,false,true);stopRestTimer();renderSession(ci);},ci);
    await page.waitForTimeout(150);
    var lk=await page.$('#sesiune-content .rb-ttl small .rb-chlink[onclick="customExSheet()"]');
    assert(!!lk,'sub nume: „adăugat azi ›” se atinge');
    await shot('3-adaugat-azi');
    await lk.click();
    await page.waitForTimeout(150);
    var cxs=await page.evaluate(function(){var i=document.getElementById('cxName');return {v:i&&i.value,del:!!document.querySelector('#aziSheet .rb-delbtn svg'),t:document.getElementById('aziSheetBody').innerText};});
    assert(cxs.v==='Flexii la bara EZ'&&cxs.del,'foaia: numele de acum și „Îl scot” cu coș',cxs);
    await shot('4-foaia-exercitiului');
    await page.fill('#cxName','Flexii cu bara EZ');
    await page.click('#aziSheet .rb-primary');
    await page.waitForTimeout(150);
    var rn=await page.evaluate(function(){return {list:sessList().map(function(e){return e.name;}),cur:sessList()[sessionExIdx].name,rows:loadStore().rows.filter(function(r){return r.date==='08.12.2026'&&/^Flexii/.test(r.exercise);}).map(function(r){return r.type+':'+r.exercise;}),ext:localStorage.getItem('custom_extras')};});
    assert(rn.cur==='Flexii cu bara EZ'&&rn.list.indexOf('Flexii la bara EZ')<0,'numele nou e în listă și pe ecran',rn);
    assert(rn.rows.length>=1&&rn.rows.every(function(x){return x.indexOf('Flexii cu bara EZ')>0;}),'setul salvat a primit numele nou',rn.rows);
    assert(rn.ext.indexOf('Flexii cu bara EZ')>=0,'și după repornire rămâne numele nou',rn.ext);
    var t2=await page.evaluate(function(){return document.getElementById('sesiune-content').innerText;});
    assert(t2.indexOf('Flexii cu bara EZ')>=0,'ecranul exercițiului arată numele nou');
    await page.evaluate(function(){customExSheet();});
    await page.click('#aziSheet .rb-delbtn');
    await page.waitForTimeout(150);
    var a4=await ask();
    assert(a4&&a4.txt.indexOf('Flexii cu bara EZ')>=0,'cu seturi salvate, întâi întreabă',a4);
    await shot('5-scot-exercitiul');
    await clickAsk(0);
    var rm=await page.evaluate(function(){return {list:sessList().map(function(e){return e.name;}),rows:loadStore().rows.filter(function(r){return r.date==='08.12.2026'&&/^Flexii/.test(r.exercise);}).length,tab:curTabName};});
    assert(rm.list.join().indexOf('Flexii')<0&&rm.rows===0,'scos din listă, cu setul lui',rm);
    assert(rm.tab==='lista','te întorci la lista de azi',rm.tab);

    // ── (1) Măsurătorile și cântăririle ──
    section('['+tag+'] măsurătorile: atingi o zi → o corectezi sau o ștergi');
    await page.evaluate(function(){showTab('progres');progGo('masuratori');var g=document.getElementById('pgMasuratori');if(g&&!g.classList.contains('open'))g.classList.add('open');renderMeasurements();});
    await page.waitForTimeout(150);
    var mrows=await page.$$('#measHistory .rb-prw.edit');
    assert(mrows.length===2,'zilele cu măsurători au creionul (2)',mrows.length);
    var pen=await page.evaluate(function(){var b=document.querySelector('#measHistory .rb-prw.edit');return b?getComputedStyle(b,'::after').content:null;});
    assert(pen&&pen!=='none','creionul se vede',pen);
    await mrows[1].click(); // cea mai veche: 1 decembrie
    await page.waitForTimeout(150);
    var mf=await page.evaluate(function(){return {d:document.getElementById('measDate').value,waist:document.getElementById('mWaist').value,open:document.getElementById('measFormWrap').classList.contains('open'),del:!!document.querySelector('#measDelWrap .rb-delbtn')};});
    assert(mf.open&&mf.d==='2026-12-01'&&mf.waist==='84'&&mf.del,'formularul se deschide pe 1 decembrie, cu talia și „Șterg”',mf);
    await page.evaluate(function(){var b=document.querySelector('#measDelWrap .rb-delbtn');if(b)b.scrollIntoView({block:'center'});});
    await shot('6-masuratoare');
    await page.fill('#mWaist','83.8');
    await page.click('#measFormWrap .rb-primary');
    await page.waitForTimeout(150);
    var m1=(await rowsOf('masuratoare','01.12.2026'))[0];
    assert(m1&&m1.waist===83.8&&m1.weight===82,'corectura intră în ziua aceea, greutatea rămâne',m1);
    await (await page.$$('#measHistory .rb-prw.edit'))[1].click();
    await page.waitForTimeout(100);
    await page.click('#measDelWrap .rb-delbtn');
    await page.waitForTimeout(150);
    var a5=await ask();
    assert(a5&&a5.txt.indexOf('83,8')>=0||a5&&a5.txt.indexOf('83.8')>=0,'întrebarea spune ce se șterge',a5&&a5.txt);
    await clickAsk(0);
    var m2=await rowsOf('masuratoare','01.12.2026'),tomb=await page.evaluate(function(){return Object.keys(loadStore().deleted||{}).filter(function(k){return k.indexOf('01.12.2026')>=0&&/\|m$/.test(k);}).length;});
    assert(m2.length===0&&tomb===1,'ziua e ștearsă (și însemnată pentru sincronizare)',{m2:m2,tomb:tomb});
    var mf2=await page.evaluate(function(){return {open:document.getElementById('measFormWrap').classList.contains('open'),n:document.querySelectorAll('#measHistory .rb-prw.edit').length};});
    assert(!mf2.open&&mf2.n===1,'formularul se închide, rămâne o zi',mf2);

    section('['+tag+'] cântăririle din Progres → Greutatea');
    await page.evaluate(function(){progGo('greutate');});
    await page.waitForTimeout(150);
    var wr=await page.$$('#progres-content .rb-prw.edit');
    assert(wr.length===2,'cântăririle au creionul (2)',wr.length);
    await wr[wr.length-1].click(); // 3 decembrie
    await page.waitForTimeout(150);
    var ws=await page.evaluate(function(){return {ttl:document.getElementById('aziSheetTtl').innerText,v:document.getElementById('nutWIn').value,del:!!document.querySelector('#aziSheet .rb-delbtn')};});
    assert(ws.ttl.indexOf(en?'3 December':'3 decembrie')>=0&&/81[,.]5/.test(ws.v)&&ws.del,'foaia: cântărirea din 3 decembrie, cu „Șterg”',ws);
    await shot('7-cantarire');
    await page.evaluate(function(){nutWStep(0.1);nutWSave();});
    await page.waitForTimeout(150);
    var w3=(await rowsOf('masuratoare','03.12.2026'))[0],w8=await rowsOf('masuratoare','08.12.2026');
    assert(w3&&w3.weight===81.6&&w8.length===0,'corectura merge pe 3 decembrie, nu pe azi',{w3:w3,w8:w8.length});
    var tabNow=await page.evaluate(function(){return curTabName+'/'+progSt.view;});
    assert(tabNow==='progres/greutate','rămâi în Greutatea',tabNow);
    // 5 decembrie: are și talie → se șterge doar greutatea
    await (await page.$$('#progres-content .rb-prw.edit'))[0].click();
    await page.waitForTimeout(100);
    await page.click('#aziSheet .rb-delbtn');
    await page.waitForTimeout(150);
    await clickAsk(0);
    var w5=(await rowsOf('masuratoare','05.12.2026'))[0];
    assert(w5&&w5.weight==null&&w5.waist===83.5,'cântărirea pleacă, talia din ziua aceea rămâne',w5);
    await (await page.$$('#progres-content .rb-prw.edit'))[0].click();
    await page.waitForTimeout(100);
    await page.click('#aziSheet .rb-delbtn');await page.waitForTimeout(150);await clickAsk(0);
    assert((await rowsOf('masuratoare','03.12.2026')).length===0,'o zi doar cu greutate pleacă întreagă');
    var wrl=await page.evaluate(function(){return document.getElementById('progres-content').innerText;});
    assert(wrl.indexOf(en?'not logged yet':'încă nenotată')>=0,'Greutatea spune că nu mai e nimic',wrl.slice(0,80));

    // ── (3) Jurnalul ──
    section('['+tag+'] Jurnalul: drumul spre antrenamentul unei zile trecute');
    await page.evaluate(function(){showTab('istoric');currentWeekOffset=-1;renderHistoric();});
    await page.waitForTimeout(150);
    var jb=await page.evaluate(function(){var b=[].filter.call(document.querySelectorAll('#hist-content .hist-addex'),function(x){return x.getClientRects().length;});return b.map(function(x){return x.innerText;});});
    assert(jb.length>=1&&jb[0].indexOf(en?'Add another exercise':'Adaug alt exercițiu')>=0,'ziua deschisă are „Adaug alt exercițiu în ziua asta”',jb);
    var oth=await page.$('#hist-content .hist-other .rb-chlink');
    assert(!!oth,'jos: „Notez pentru altă zi”');
    await page.evaluate(function(){var b=document.querySelector('#hist-content .hist-card.open .hist-addex');if(b)b.scrollIntoView({block:'center'});});
    await shot('8-jurnal');
    // ziua deschisă e vineri, 4 decembrie; o deschidem pe cea de marți, 1 decembrie
    await page.evaluate(function(){[].forEach.call(document.querySelectorAll('#hist-content .hist-card'),function(c){var on=c.classList.contains('open'),d1=c.innerHTML.indexOf('01.12.2026')>=0;if(on!==d1)c.querySelector('.hist-card-hd').click();});});
    await page.waitForTimeout(100);
    var bt=await page.$('#hist-content .hist-card.open .hist-addex');
    await bt.click();
    await page.waitForTimeout(250);
    var jd=await page.evaluate(function(){return {tab:curTabName,d:getEffectiveDateRo(),list:sessList().map(function(e){return e.name;})};});
    assert(jd.tab==='lista'&&jd.d==='01.12.2026','te duce în antrenamentul de pe 1 decembrie',jd);
    assert(jd.list.indexOf(G)>=0&&jd.list.length>=4,'cu toate exercițiile zilei',jd.list);
    await page.evaluate(function(){resetWorkoutDay();showTab('istoric');currentWeekOffset=0;renderHistoric();});
    await page.click('#hist-content .hist-other .rb-chlink');
    await page.waitForTimeout(250);
    var dd=await page.evaluate(function(){var d=document.getElementById('dateDrawer');return {tab:curTabName,open:d&&d.classList.contains('open')};});
    assert(dd.tab==='azi'&&dd.open,'„Notez pentru altă zi” deschide alegerea datei pe Azi',dd);

    section('['+tag+'] nicio fereastră gri, nicio eroare');
    assert(dialogs.length===0,'fereastra gri a browserului n-a apărut deloc',dialogs);
    assert(errors.length===0,'fără erori JS',errors);
    await ctx.close();
  }
  await run('ro','light',375,812);
  await run('en','light',360,640);
  await run('ro','dark',320,640);
  await browser.close();
  console.log('\n'+pass+' trecute, '+fail+' FAIL');
  process.exit(fail?1:0);
})().catch(function(e){console.error(e);process.exit(1);});
