// „Câte mai puteai?” se poate schimba după (v188) — rulează aplicația adevărată (index.html) într-un browser fără ecran.
// Ownerul (7 dec 2026): „după ce se termină exercițiile și alegi, ele dispar; să le poți modifica dacă te răzgândești (mai ales că
// influențează exercițiile viitoare)”. Și: la triceps stângul nu termină repetările, dreptul da: ce trec? → partea mai slabă.
// Acum: răspunsul de azi stă sub seturi când exercițiul e terminat, în pauza de după ultimul set și pe ecranul de final; „Schimb”
// redeschide întrebarea cu răspunsul dat plin; se scrie peste rândul `rir` al zilei, deci antrenorul îl folosește pe cel nou.
//   node test-rir-schimb.js     (are nevoie de Playwright cu Chromium)
// Ziua „de azi" e fixată (luni, 30 noiembrie 2026). Cu SHOTS=dosar, salvează și capturi ale ecranului.
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările nu au rulat.');process.exit(1);}
var ROOT=__dirname,NOW='2026-11-30T10:00:00',SHOTS=process.env.SHOTS||'';
var pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
function section(t){console.log('\n▸ '+t);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var GYM={sex:'M',age:35,height:178,weight:82,experience:'intermediar',equipment:'gym',hasBara:true,days:4,goal:'fit',morningRoutine:true,name:'Test',emphasis:'echilibrat'};
var LAT='Ridicări laterale cu gantere',TRI='Extensii triceps deasupra capului la cablu';

(async function(){
  var browser=await pw.chromium.launch();
  async function run(lang,mode){
    var en=lang==='en';
    var ctx=await browser.newContext({viewport:{width:375,height:812},locale:'ro-RO',deviceScaleFactor:SHOTS?2:1});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage(),errors=[];
    page.on('pageerror',function(e){errors.push(e.message);});
    page.on('dialog',function(d){d.dismiss().catch(function(){});});
    await page.clock.install({time:new Date(NOW)});
    await page.goto('http://app.local/index.html');
    await page.evaluate(function(a){
      localStorage.clear();
      localStorage.setItem('user_profile',JSON.stringify(a.p));
      var pr=ProgramGenerator.generateProgram(a.p),ln=pr.exercises.luni.list; // ridicările laterale (pe rând cu fiecare mână) în locul ultimului accesoriu
      ln.splice(ln.length-2,2,{star:false,name:a.lat,sets:3,target:'12–15'},{star:false,name:a.tri,sets:3,target:'12–15'});
      localStorage.setItem('custom_program',JSON.stringify(pr));
      localStorage.setItem('onboarding_done','1');
      localStorage.setItem('training_days',JSON.stringify({days:[0,1,2,3,4,5,6]}));
      localStorage.setItem('app_lang',a.lang);localStorage.setItem('app_mode',a.mode);
      localStorage.setItem('ask_rate','0');localStorage.setItem('kp_used','1');
    },{p:GYM,lang:lang,mode:mode,lat:LAT,tri:TRI});
    await page.reload();
    await page.waitForFunction(function(){return typeof sessList==='function'&&sessList().length>0;});
    // istoric pentru toate exercițiile de azi (graficul din pauză apare, nu e „prima dată”)
    await page.evaluate(function(){
      var st=loadStore();
      sessList().forEach(function(e){['09.11.2026','16.11.2026','23.11.2026'].forEach(function(d,k){for(var s=1;s<=e.sets;s++)st.rows.push({type:'antrenament',date:d,day:'LUNI',exercise:e.name,set:s,reps:12,kg:8+k,note:'',ts:1});});});
      saveStore(st);
    });
    await page.reload();
    await page.waitForFunction(function(){return typeof sessList==='function'&&sessList().length>0;});
    async function shot(n){if(SHOTS){await page.waitForTimeout(300);await page.screenshot({path:path.join(SHOTS,'rir-'+lang+'-'+mode+'-'+n+'.png')});}}
    var txt=function(sel){return page.evaluate(function(s){var b=document.querySelector(s);return b?b.innerText:null;},sel);};
    var rirRows=function(name){return page.evaluate(function(n){return loadStore().rows.filter(function(r){return r.type==='rir'&&r.exercise===n&&r.date===getEffectiveDateRo();}).map(function(r){return {reps:r.reps,note:r.note};});},name);};
    var bad=en?/[ăâîșțĂÂÎȘȚ]/:null;
    // termină toate seturile unui exercițiu, ca atingerea lui „Salvează”
    async function finish(name){
      await page.evaluate(function(n){
        var l=sessList(),i=l.findIndex(function(e){return e.name===n;});openSession(i);
        var e=l[i];for(var s=1;s<=e.sets;s++){setData[n]=setData[n]||{};setData[n][s]={reps:12,kg:10,savedOnServer:false};sessionEdit=null;sessSave();}
      },name);
      await page.waitForTimeout(150);
    }

    section('['+lang+', '+mode+'] întrebarea după ultimul set, cu regula părții mai slabe');
    await finish(LAT);
    var q=await txt('#sesiune-content');
    assert(q&&!!(await page.$('#sesiune-content .rb-rir')),'după ultimul set vine „Câte mai puteai?”');
    assert(q.indexOf(en?'Did one side tire before the other?':'O parte a obosit înaintea celeilalte?')>=0,'la ridicările laterale (o parte poate ceda) apare regula părții mai slabe',q);
    assert(q.indexOf(en?'Answer for the weaker side, and log the reps that side managed.':'Răspunzi după partea mai slabă, iar la repetări treci câte a făcut ea.')>=0,'regula spune: răspunzi și treci repetările părții mai slabe',q);
    assert(q.indexOf(en?'Changed your mind? You can change it later, from the exercise.':'Dacă te răzgândești, îl schimbi după, din exercițiu.')>=0,'întrebarea spune că răspunsul se poate schimba după',q);
    if(bad)assert(!bad.test(q),'în engleză nu rămâne text în română pe ecranul întrebării',q);
    await shot('1-intrebarea');
    await page.click('#sesiune-content .rb-rir button:nth-child(3)'); // 2
    await page.waitForTimeout(150);

    section('['+lang+', '+mode+'] în pauza de după: răspunsul și „Schimb”');
    var rest=await page.evaluate(function(){return sessResting();});
    assert(rest,'după răspuns vine pauza');
    var row=await txt('#sesiune-content .rb-rirnow');
    assert(row&&row.indexOf(en?'Reps left in the last set:':'La ultimul set mai puteai:')>=0&&/\b2\b/.test(row)&&row.indexOf(en?'Sets':'Seturile')>=0,'pauza arată răspunsul (2), iar rândul („Seturile”) se atinge',row);
    for(var vh of [[360,640],[360,720],[375,812]]){
      await page.setViewportSize({width:vh[0],height:vh[1]});await page.waitForTimeout(80);
      var lay=await page.evaluate(function(){
        var g=document.querySelector('#sesiune-content .rb-primary').getBoundingClientRect(),c=document.querySelector('.rb-restch'),cr=c&&c.offsetHeight?c.getBoundingClientRect():null;
        return {gb:Math.round(g.bottom),gt:Math.round(g.top),cb:cr?Math.round(cr.bottom):null,h:innerHeight};
      });
      assert(lay.gb<=lay.h,'„Sunt gata” la vedere pe '+vh.join('×')+' cu rândul răspunsului',lay);
      assert(lay.cb===null||lay.cb<=lay.gt,'graficul din pauză întreg deasupra lui „Sunt gata” pe '+vh.join('×'),lay);
    }
    await page.setViewportSize({width:375,height:812});await page.waitForTimeout(80);
    await shot('2-pauza');
    // v191: în pauză e un singur „Schimb”; când se pot schimba două lucruri (răspunsul și setul abia salvat) deschide foaia „Ce schimbi?”
    await page.click('#sesiune-content .rb-rirnow');
    await page.waitForTimeout(120);
    var fx=await page.evaluate(function(){var s=document.getElementById('aziSheet');return {show:s.classList.contains('show'),ttl:document.getElementById('aziSheetTtl').textContent,rows:[].map.call(document.querySelectorAll('#aziSheetBody .rb-fixrows .rb-rowlink'),function(b){return b.innerText.replace(/\s+/g,' ').trim();})};});
    assert(fx.show&&fx.ttl===(en?"Today's sets":'Seturile de azi')&&fx.rows.length===3,'„Schimb” din pauză deschide foaia: corectez un set, câte mai puteai, anulez setul',fx);
    assert(fx.rows[1].indexOf(en?'Reps left':'Câte mai puteai')===0&&/\b2\b/.test(fx.rows[1]),'al doilea rând: câte mai puteai, cu răspunsul de acum (2)',fx.rows);
    assert(fx.rows[2].indexOf(en?'Undo set 3':'Anulez setul 3')===0,'al treilea rând: anulez setul abia salvat',fx.rows);
    await shot('2b-ce-schimbi');
    await page.click('#aziSheetBody .rb-fixrows .rb-rowlink:nth-child(2)');
    await page.waitForTimeout(120);
    var ed=await page.evaluate(function(){var b=[].slice.call(document.querySelectorAll('#sesiune-content .rb-rir button'));return {on:b.map(function(x){return x.classList.contains('on');}),pressed:b.map(function(x){return x.getAttribute('aria-pressed');}),t:document.getElementById('sesiune-content').innerText};});
    assert(ed.on.join()===[false,false,true,false,false].join()&&ed.pressed[2]==='true','„Schimb” redeschide întrebarea cu răspunsul dat (2) plin',ed.on);
    assert(ed.t.indexOf(en?'Keep it as it was':'Rămâne cum era')>=0&&ed.t.indexOf(en?'Skip the question':'Sar întrebarea')<0,'când schimbi: „Rămâne cum era”, nu „Sar întrebarea”',ed.t);
    assert(ed.t.indexOf(en?'Changing your answer':'Schimbi răspunsul')>=0,'titlul spune că schimbi răspunsul',ed.t);
    await shot('3-schimbi');
    // „Rămâne cum era”: nimic nu se schimbă, înapoi în pauză
    await page.click('#sesiune-content .rb-textbtn');
    await page.waitForTimeout(120);
    assert(JSON.stringify(await rirRows(LAT))===JSON.stringify([{reps:2,note:'ok'}]),'„Rămâne cum era” lasă răspunsul 2',await rirRows(LAT));
    assert(await page.evaluate(function(){return sessResting()&&!!document.querySelector('.rb-clock')&&!rirPromptEx&&!rirEdit;}),'și te întoarce în pauză');
    // schimbat pe 0
    await page.click('#sesiune-content .rb-rirnow');
    await page.waitForTimeout(100);
    await page.click('#aziSheetBody .rb-fixrows .rb-rowlink:nth-child(2)');
    await page.waitForTimeout(100);
    await page.click('#sesiune-content .rb-rir button:nth-child(1)');
    await page.waitForTimeout(150);
    var rr=await rirRows(LAT);
    assert(rr.length===1&&rr[0].reps===0&&rr[0].note==='hard','răspunsul schimbat pe 0 înlocuiește rândul zilei (unul singur, note = hard pentru versiunile vechi)',rr);
    assert(await page.evaluate(function(){return sessResting()&&!!document.querySelector('.rb-clock');}),'după schimbare rămâi în pauză (nu sare la alt exercițiu)');
    row=await txt('#sesiune-content .rb-rirnow');
    assert(row&&/\b0\b/.test(row),'pauza arată noul răspuns (0)',row);
    var toast=await page.evaluate(function(){return document.querySelector('#toast .t-msg').textContent;});
    assert(toast===(en?"Changed: 0 reps left. Next time's target takes it into account.":'Schimbat: mai puteai 0. Ținta de data viitoare ține cont de asta.'),'mesajul spune că ținta de data viitoare ține cont',toast);
    // antrenorul de data viitoare citește răspunsul nou
    var next=await page.evaluate(function(n){return Coach.lastRIRNum(loadStore().rows,n,'07.12.2026');},LAT);
    assert(next===0,'antrenorul, data viitoare, vede răspunsul nou (0)',next);

    section('['+lang+', '+mode+'] pe ecranul exercițiului terminat');
    await page.evaluate(function(n){stopRestTimer();openSession(sessList().findIndex(function(e){return e.name===n;}));},LAT);
    await page.waitForTimeout(120);
    row=await txt('#sesiune-content .rb-rirnow');
    assert(row&&/\b0\b/.test(row)&&row.indexOf(en?'Change':'Schimb')>=0,'sub seturi: răspunsul de azi și „Schimb”',row);
    await shot('4-exercitiul');
    await page.click('#sesiune-content .rb-rirnow>button');
    await page.waitForTimeout(100);
    await page.click('#sesiune-content .rb-rir button:nth-child(5)'); // 4+
    await page.waitForTimeout(150);
    row=await txt('#sesiune-content .rb-rirnow');
    assert(row&&row.indexOf('4+')>=0,'după schimbare, exercițiul arată 4+',row);
    assert(await page.evaluate(function(){return !sessResting()&&!!document.querySelector('.rb-sets.big');}),'și rămâi pe ecranul exercițiului');
    assert(JSON.stringify(await rirRows(LAT))===JSON.stringify([{reps:4,note:'easy'}]),'rândul zilei = 4 (easy)',await rirRows(LAT));
    if(bad)assert(!bad.test(row),'rândul e tradus',row);

    section('['+lang+', '+mode+'] întrebarea sărită: „Spun acum”');
    await finish(TRI);
    await page.evaluate(function(){stopRestTimer();});
    var q2=await txt('#sesiune-content');
    assert(q2.indexOf(en?'Did one side tire before the other?':'O parte a obosit înaintea celeilalte?')>=0,'și la tricepsul la cablu apare regula părții mai slabe',q2);
    await page.click('#sesiune-content .rb-textbtn'); // Sar întrebarea
    await page.waitForTimeout(150);
    await page.evaluate(function(n){stopRestTimer();openSession(sessList().findIndex(function(e){return e.name===n;}));},TRI);
    await page.waitForTimeout(120);
    row=await txt('#sesiune-content .rb-rirnow');
    assert(row&&row.indexOf(en?'Tell you now':'Spun acum')>=0,'după „Sar întrebarea”, exercițiul arată „Spun acum”',row);
    await page.click('#sesiune-content .rb-rirnow>button');
    await page.waitForTimeout(100);
    var q3=await txt('#sesiune-content');
    assert(q3.indexOf(en?'Not now':'Nu acum')>=0&&!(await page.$('#sesiune-content .rb-rir button.on')),'„Spun acum”: întrebarea fără răspuns plin, cu „Nu acum”',q3);
    await page.click('#sesiune-content .rb-rir button:nth-child(4)'); // 3
    await page.waitForTimeout(150);
    assert(JSON.stringify(await rirRows(TRI))===JSON.stringify([{reps:3,note:'ok'}]),'răspunsul dat după se scrie (3)',await rirRows(TRI));
    toast=await page.evaluate(function(){return document.querySelector('#toast .t-msg').textContent;});
    assert(toast===(en?"Noted: 3 reps left. Next time's target takes it into account.":'Notat: mai puteai 3. Ținta de data viitoare ține cont de asta.'),'răspunsul dat prima dată: „Notat”, nu „Schimbat”',toast);

    section('['+lang+', '+mode+'] pe ecranul de final');
    // termină și restul, ca să apară finalul
    var others=await page.evaluate(function(a){return sessList().map(function(e){return e.name;}).filter(function(n){return a.indexOf(n)<0;});},[LAT,TRI]);
    for(var o of others){await finish(o);await page.evaluate(function(){if(rirPromptEx)saveRIR(2);stopRestTimer();});await page.waitForTimeout(80);}
    await page.evaluate(function(){closeSession();});
    await page.waitForTimeout(200);
    // după locul în listă (în engleză și numele exercițiilor se traduc)
    var fin=await page.evaluate(function(a){var out={},l=sessList().map(function(e){return e.name;});a.forEach(function(n){var b=document.querySelector('.rb-ex[onclick="sessPeekOpen('+l.indexOf(n)+')"]');out[n]=b?b.innerText:null;});return out;},[LAT,TRI]);
    assert(fin[LAT]&&fin[LAT].indexOf(en?'4+ left':'mai puteai 4+')>=0,'finalul arată „mai puteai 4+” la ridicări',fin);
    assert(fin[TRI]&&fin[TRI].indexOf(en?'3 left':'mai puteai 3')>=0,'finalul arată „mai puteai 3” la triceps',fin[TRI]);
    await shot('5-final');

    section('['+lang+', '+mode+'] fișa exercițiului spune regula');
    await page.evaluate(function(n){var d=document.createElement('div');d.id='tLog';d.innerHTML=exLogTxt(exDbOf(n),n);document.body.appendChild(d);},TRI);
    await page.waitForTimeout(100);
    var lg=await page.evaluate(function(){var d=document.getElementById('tLog'),t=d.innerText;d.remove();return t;});
    assert(lg.indexOf(en?'If one side can\'t finish the reps':'Dacă o parte nu termină repetările')>=0,'„Ce notezi”: partea care nu termină dă repetările și răspunsul',lg);
    assert(errors.length===0,'fără erori în pagină',errors);
    await ctx.close();
  }
  for(var lm of [['ro','light'],['en','dark']])await run(lm[0],lm[1]);
  await browser.close();
  console.log('\n'+pass+' verificări trecute, '+fail+' picate');
  process.exit(fail?1:0);
})();
