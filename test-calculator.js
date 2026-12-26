// Verificările calculatorului de discuri (v178) — rulează aplicația adevărată (index.html) într-un browser fără ecran.
// Calculatorul are un loc fix și se poate chema oricând, nu doar la primul set:
//   sub „Greutate” la FIECARE set (și când corectezi un set), în pauză sub „Urmează” (setul sau exercițiul care urmează)
//   și în Plan → Echipament (o greutate oarecare, care nu se scrie în jurnal). Foaia spune unde îl găsești.
//   node test-calculator.js        (are nevoie de Playwright cu Chromium)
// Ziua „de azi" e fixată (vineri, 4 decembrie 2026: hip thrust și împins cu bara). Cu SHOTS=dosar, salvează și capturi.
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările calculatorului nu au rulat.');process.exit(1);}
var ROOT=__dirname,NOW='2026-12-04T10:00:00',SHOTS=process.env.SHOTS||'';
var pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
function section(t){console.log('\n▸ '+t);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var GYM={sex:'M',age:35,height:178,weight:82,experience:'intermediar',equipment:'gym',hasBara:true,days:4,goal:'masa',morningRoutine:true,name:'Test',emphasis:'echilibrat'};
var HT='Hip thrust cu bara pe bancă plată',BP='Împins cu bara la bancă (bench press)';

(async function(){
  var browser=await pw.chromium.launch();
  async function run(lang,mode){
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
      var prog=ProgramGenerator.generateProgram(a.p);
      // după hip thrust, împinsul cu bara: două exerciții cu discuri la rând
      Object.keys(prog.exercises).forEach(function(k){var l=prog.exercises[k].list||[],i=l.findIndex(function(e){return e.name===a.ht;});if(i>=0)l.splice(i+1,1,{star:true,name:a.bp,sets:3,target:'8–12'});else prog.exercises[k].list=l.filter(function(e){return e.name!==a.bp;});});
      localStorage.setItem('user_profile',JSON.stringify(a.p));
      localStorage.setItem('custom_program',JSON.stringify(prog));
      localStorage.setItem('onboarding_done','1');
      localStorage.setItem('training_days',JSON.stringify({days:[0,1,2,3,4,5,6]}));
      localStorage.setItem('app_lang',a.lang);localStorage.setItem('app_mode',a.mode);
      localStorage.setItem('ask_rate','0');localStorage.setItem('kp_used','1');
    },{ht:HT,bp:BP,p:GYM,lang:lang,mode:mode});
    await page.reload();
    await page.waitForFunction(function(){return typeof sessList==='function'&&sessList().length>0;});
    // ședința trecută: hip thrust 80 kg, împins 62,5 kg
    await page.evaluate(function(a){var st=loadStore();[[a.HT,80],[a.BP,62.5]].forEach(function(x){for(var s=1;s<=3;s++)st.rows.push({type:'antrenament',date:'27.11.2026',day:'VINERI',exercise:x[0],set:s,reps:10,kg:x[1],ts:Date.now()-6e8});});saveStore(st);},{HT:HT,BP:BP});
    await page.reload();
    await page.waitForFunction(function(){return typeof sessList==='function'&&sessList().length>0;});
    var en=lang==='en';
    async function shot(n){if(SHOTS){await page.waitForTimeout(300);await page.screenshot({path:path.join(SHOTS,'calc-'+lang+'-'+mode+'-'+n+'.png')});}}
    var sheet=function(){return page.evaluate(function(){var m=document.getElementById('aziSheet');return {open:m.classList.contains('show'),ttl:document.getElementById('aziSheetTtl').innerText,txt:document.getElementById('aziSheetBody').innerText};});};
    var row=function(sel){return page.evaluate(function(s){var b=document.querySelector(s);return b?b.innerText:null;},sel);};
    var kgOf=function(name,n){return page.evaluate(function(a){var d=setData[a.n]&&setData[a.n][a.s];return d?parseFloat(d.kg):null;},{n:name,s:n});};
    var bad=en?/[ăâîșțĂÂÎȘȚ]/:null;

    section('['+lang+', '+mode+'] la fiecare set, sub „Greutate”');
    var order=await page.evaluate(function(a){return sessList().map(function(e){return e.name;}).indexOf(a);},HT);
    assert(order>=0,'hip thrust e azi în listă',order);
    await page.evaluate(function(i){openSession(i);},order);
    await page.waitForTimeout(200);
    var r1=await row('#ssPlRow');
    // v183 (ownerul: „2 + 2” nu se înțelege): discurile în cuvinte, pe fiecare capăt, și socoteala întreagă dedesubt
    assert(r1&&r1.indexOf(en?'On each end:':'La fiecare capăt:')>=0&&r1.indexOf(en?'one 25 kg plate and one 5 kg plate':'un disc de 25 kg și un disc de 5 kg')>=0,'setul 1: rândul spune discurile în cuvinte (80 kg = un disc de 25 și unul de 5 la fiecare capăt)',r1);
    assert(r1&&r1.indexOf(en?'+ plates 60 kg = 80 kg':'+ discurile 60 kg = 80 kg')>=0,'rândul arată socoteala: bara 20 + discurile 60 = 80 kg',r1);
    var gw=await page.evaluate(function(){var d=document.createElement('div');d.innerHTML=plateWordsHtml([10,10,2.5,1.25]);return d.textContent;});
    assert(gw===(en?'2 discuri de 10 kg, un disc de 2,5 kg și un disc de 1,25 kg':'2 discuri de 10 kg, un disc de 2,5 kg și un disc de 1,25 kg').replace(/,(\d)/g,en?'.$1':',$1'),'discurile se adună pe greutăți: „2 discuri de 10 kg, …”',gw);
    await shot('1-set1');
    await page.evaluate(function(){sessSave();});
    await page.waitForTimeout(150);

    section('['+lang+', '+mode+'] în pauză, sub „Urmează”');
    var rp=await row('.rb-restpl');
    assert(rp&&rp.indexOf(en?'one 25 kg plate and one 5 kg plate':'un disc de 25 kg și un disc de 5 kg')>=0,'pauza după setul 1 are rândul discurilor pentru setul 2',rp);
    var gata=await page.evaluate(function(){var b=document.querySelector('#sesiune-content .rb-primary');var r=b.getBoundingClientRect();return r.bottom<=innerHeight;});
    assert(gata,'„Sunt gata” rămâne la vedere cu rândul discurilor');
    // v178: ceasul mai mic, cu −15 s / +15 s alături: pe telefoane de 640 / 720 / 800 / 915 px graficul și „Sunt gata” încap amândouă
    for(var vh of [[360,640],[360,720],[375,812],[412,915]]){
      await page.setViewportSize({width:vh[0],height:vh[1]});await page.waitForTimeout(80);
      var lay=await page.evaluate(function(){
        var g=document.querySelector('#sesiune-content .rb-primary').getBoundingClientRect(),c=document.querySelector('.rb-restch'),cr=c&&c.offsetHeight?c.getBoundingClientRect():null,k=document.getElementById('ssClk').getBoundingClientRect();
        return {gb:Math.round(g.bottom),gt:Math.round(g.top),cb:cr?Math.round(cr.bottom):null,clk:Math.round(k.height),h:innerHeight,adj:document.querySelectorAll('.rb-clkrow .rb-clkadj').length};
      });
      assert(lay.gb<=lay.h,'„Sunt gata” la vedere pe '+vh.join('×'),lay);
      assert(lay.cb!==null&&lay.cb<=lay.gt,'graficul din pauză întreg, deasupra lui „Sunt gata”, pe '+vh.join('×'),lay);
      assert(lay.adj===2,'−15 s și +15 s stau lângă ceas',lay);
    }
    await page.setViewportSize({width:375,height:812});await page.waitForTimeout(80);
    await shot('2-pauza');
    await page.click('.rb-restpl');
    var s1=await sheet();
    assert(s1.open&&s1.ttl===(en?'Plate calculator':'Calculatorul de discuri'),'rândul din pauză deschide calculatorul',s1.ttl);
    assert(s1.txt.indexOf('80')>=0,'calculatorul pornește de la greutatea setului care urmează',s1.txt.slice(0,60));
    assert(s1.txt.indexOf(en?'Outside a workout: Plan → Equipment':'Fără antrenament: Plan → Echipament')>=0,'foaia spune unde găsești calculatorul',s1.txt);
    if(bad)assert(!bad.test(s1.txt),'calculatorul e tradus de tot',s1.txt);
    await shot('3-calc-pauza');
    await page.evaluate(function(){sessPlateStep(1);});
    assert(await kgOf(HT,2)===82.5,'+ în calculator schimbă greutatea setului 2 (82,5)',await kgOf(HT,2));
    await page.evaluate(function(){closeAziSheet();});
    await page.waitForTimeout(100);
    var nx=await page.evaluate(function(){var n=document.querySelector('.rb-next');return n?n.innerText:'';});
    assert(/82[.,]5/.test(nx),'„Urmează” arată greutatea nouă după calculator',nx);
    await page.evaluate(function(){sessRestGo();});
    await page.waitForTimeout(150);

    section('['+lang+', '+mode+'] la setul 2 rândul e tot acolo');
    var r2=await row('#ssPlRow');
    assert(r2&&r2.indexOf(en?'one 25 kg plate, one 5 kg plate and one 1.25 kg plate':'un disc de 25 kg, un disc de 5 kg și un disc de 1,25 kg')>=0,'setul 2: rândul arată discurile pentru 82,5',r2);
    await shot('4-set2');
    await page.click('#ssPlRow');
    var s2=await sheet();
    assert(s2.open&&s2.txt.indexOf('82')>=0,'rândul de la setul 2 deschide calculatorul',s2.txt.slice(0,60));
    await page.evaluate(function(){sessPlateStep(-1);closeAziSheet();});
    assert(await kgOf(HT,2)===80,'− în calculator scoate înapoi la 80',await kgOf(HT,2));
    await page.evaluate(function(){sessSave();sessRestGo();});
    await page.waitForTimeout(100);
    await page.evaluate(function(){sessPickSet(1);});
    var re=await row('#ssPlRow');
    assert(!!re,'și când corectezi un set salvat',re);
    await page.evaluate(function(){sessPickSet(1);});

    section('['+lang+', '+mode+'] pauza după ultimul set: discurile exercițiului următor');
    await page.evaluate(function(){var e=sessList()[sessionExIdx];while(firstOpenSetOf(e,sessionExIdx)){sessSave();if(firstOpenSetOf(e,sessionExIdx))sessRestGo();}});
    await page.waitForTimeout(100);
    await page.evaluate(function(){if(rirPromptEx)saveRIR(2);});
    await page.waitForTimeout(100);
    var nxt=await page.evaluate(function(){return {next:(document.querySelector('.rb-next')||{}).innerText||'',row:(document.querySelector('.rb-restpl')||{}).innerText||'',resting:sessResting()};});
    assert(nxt.resting,'după ultimul set e pauză',nxt);
    if(nxt.next.indexOf(en?'Barbell bench press':BP)>=0||nxt.next.indexOf('Împins cu bara la bancă')>=0){
      assert(nxt.row.indexOf(en?'one 20 kg plate and one 1.25 kg plate':'un disc de 20 kg și un disc de 1,25 kg')>=0,'rândul din pauză e pentru exercițiul următor (62,5 kg = 20 + 1,25)',nxt.row);
      await page.click('.rb-restpl');
      var s3=await sheet();
      assert(s3.txt.indexOf('62')>=0,'calculatorul e pentru împinsul de la bancă',s3.txt.slice(0,60));
      await page.evaluate(function(){sessPlateStep(1);closeAziSheet();});
      assert(await kgOf(BP,1)===65,'+ schimbă setul 1 al exercițiului următor (65)',await kgOf(BP,1));
      assert(await kgOf(HT,4)!==65,'și nu atinge exercițiul de acum');
    }else assert(false,'după hip thrust urmează împinsul cu bara',nxt.next);
    await shot('5-pauza-urmator');
    await page.evaluate(function(){stopRestTimer();closeSession();});

    section('['+lang+', '+mode+'] în afara antrenamentului: Plan → Echipament');
    var rowsBefore=await page.evaluate(function(){return loadStore().rows.length;});
    await page.evaluate(function(){showTab('program');});
    await page.waitForTimeout(200);
    var pl=await page.evaluate(function(){return document.getElementById('program-content')?document.getElementById('program-content').innerText:document.body.innerText;});
    assert(pl.indexOf(en?'the plate calculator':'calculatorul de discuri')>=0,'rândul „Echipament” din Plan pomenește calculatorul',pl.slice(0,400));
    await page.evaluate(function(){planGearSheet();});
    await page.waitForTimeout(100);
    await page.click('.rb-calclink');
    var s4=await sheet();
    assert(s4.open&&s4.ttl===(en?'Plate calculator':'Calculatorul de discuri'),'Plan → Echipament → Calculatorul de discuri',s4.ttl);
    await page.fill('#plFreeKg','100');
    var s5=await sheet();
    assert(s5.txt.indexOf(en?'On each end of the bar, put:':'La fiecare capăt al barei pui:')>=0&&s5.txt.indexOf(en?'one 25 kg plate and one 15 kg plate':'un disc de 25 kg și un disc de 15 kg')>=0&&s5.txt.indexOf('= 100 kg')>=0,'100 kg pe bara mare = 25 + 15 pe parte',s5.txt);
    await page.evaluate(function(){sessPlateStep(1);});
    var v=await page.evaluate(function(){return document.getElementById('plFreeKg').value;});
    assert(/102[.,]5/.test(v),'+ urcă la următoarea greutate care se poate pune',v);
    await page.fill('#plFreeKg','77');
    var s6=await sheet();
    assert(s6.txt.indexOf('75')>=0&&(s6.txt.indexOf('77,5')>=0||s6.txt.indexOf('77.5')>=0),'77 kg nu iese exact: propune 75 / 77,5',s6.txt);
    await page.evaluate(function(){var b=gearGet().bars;sessPickBar(b[b.length-1].id);});
    var s7=await sheet();
    assert(s7.txt.indexOf(en?'Bar':'Bara')>=0,'se poate alege bara',s7.txt);
    if(bad)assert(!bad.test(s7.txt),'calculatorul liber e tradus de tot',s7.txt);
    await shot('6-calc-liber');
    await page.evaluate(function(){closeAziSheet();});
    var rowsAfter=await page.evaluate(function(){return loadStore().rows.length;});
    assert(rowsAfter===rowsBefore,'calculatorul liber nu scrie nimic în jurnal',[rowsBefore,rowsAfter]);
    assert(errors.length===0,'fără erori în pagină',errors);
    await ctx.close();
  }
  // Ganterele (luni, 30 noiembrie 2026: împins cu gantere pe bancă înclinată). La sală ganterele sunt fixe din oficiu:
  // rândul spune perechea de luat la fiecare set și duce la „Barele și discurile mele”; cu discuri, devine calculatorul.
  async function dbRun(lang,mode){
    var ctx=await browser.newContext({viewport:{width:375,height:812},locale:'ro-RO',deviceScaleFactor:SHOTS?2:1});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage(),errors=[],en=lang==='en';
    page.on('pageerror',function(e){errors.push(e.message);});
    page.on('dialog',function(d){d.dismiss().catch(function(){});});
    await page.clock.install({time:new Date('2026-11-30T10:00:00')});
    await page.goto('http://app.local/index.html');
    await page.evaluate(function(a){
      localStorage.clear();
      localStorage.setItem('user_profile',JSON.stringify(a.p));
      localStorage.setItem('custom_program',JSON.stringify(ProgramGenerator.generateProgram(a.p)));
      localStorage.setItem('onboarding_done','1');
      localStorage.setItem('training_days',JSON.stringify({days:[0,1,2,3,4,5,6]}));
      localStorage.setItem('app_lang',a.lang);localStorage.setItem('app_mode',a.mode);
      localStorage.setItem('ask_rate','0');localStorage.setItem('kp_used','1');
    },{p:GYM,lang:lang,mode:mode});
    await page.reload();
    await page.waitForFunction(function(){return typeof sessList==='function'&&sessList().length>0;});
    var ix=await page.evaluate(function(){var i=-1;sessList().forEach(function(e,j){if(i<0&&isDumbbellEx(e)&&isRIRRelevant(e.name))i=j;});return i;});
    assert(ix>=0,'luni e un exercițiu cu gantere',ix);
    await page.evaluate(function(i){var e=sessList()[i],st=loadStore();for(var s=1;s<=3;s++)st.rows.push({type:'antrenament',date:'23.11.2026',day:'LUNI',exercise:e.name,set:s,reps:8,kg:24,ts:Date.now()-6e8});saveStore(st);},ix);
    await page.reload();
    await page.waitForFunction(function(){return typeof sessList==='function'&&sessList().length>0;});
    await page.evaluate(function(i){openSession(i);},ix);
    await page.waitForTimeout(150);
    var row=function(){return page.evaluate(function(){var b=document.getElementById('ssPlRow');return b?b.innerText:null;});};
    var r1=await row();
    assert(r1&&r1.indexOf(en?'Take the pair of':'Iei perechea de')>=0&&r1.indexOf(en?'fixed dumbbells':'gantere fixe')>=0&&r1.indexOf('24')>=0,'ganterele fixe: setul 1 spune perechea de 24 kg',r1);
    await page.evaluate(function(){sessSave();sessRestGo();});
    await page.waitForTimeout(150);
    var r2=await row();
    assert(r2&&r2.indexOf('24')>=0,'și la setul 2 rândul e tot acolo',r2);
    await page.evaluate(function(){sessStep('kg',1);});
    var r3=await row();
    assert(r3&&r3.indexOf('25')>=0,'+ schimbă perechea din rând',r3);
    if(SHOTS){await page.waitForTimeout(300);await page.screenshot({path:path.join(SHOTS,'calc-'+lang+'-'+mode+'-7-gantere-fixe.png')});}
    await page.click('#ssPlRow');
    var sh=await page.evaluate(function(){return document.getElementById('aziSheetBody').innerText;});
    assert(sh.indexOf(en?'With plates':'Cu discuri')>=0,'rândul duce la ganterele tale (cu discuri / fixe)',sh.slice(0,200));
    await page.evaluate(function(){gearHandle(2);});
    await page.waitForTimeout(100);
    await page.evaluate(function(){closeAziSheet();});
    await page.waitForTimeout(100);
    var r4n=await row();
    assert(r4n&&r4n.indexOf(en?"kg can't be made exactly with your plates":'kg nu iese exact cu discurile tale')>=0&&r4n.indexOf('24')>=0,'25 kg pe mânerul de 2 kg nu iese: rândul o spune și dă cele mai apropiate',r4n);
    await page.evaluate(function(){sessStep('kg',-1);});
    var r4=await row();
    if(SHOTS){await page.waitForTimeout(300);await page.screenshot({path:path.join(SHOTS,'calc-'+lang+'-gantera-rand.png')});}
    // v191: exercițiul are deja setul 1 salvat, deci rândul spune doar discurile; socoteala e la primul set și, mereu, în calculator
    assert(r4&&r4.indexOf(en?'On each end:':'La fiecare capăt:')>=0&&r4.indexOf(en?'One dumbbell:':'O ganteră:')<0,'cu mânerul de 2 kg, rândul devine calculatorul pentru ganteră (de la al doilea set, fără socoteală)',r4);
    await page.evaluate(function(){sessPlateSheet();});
    await page.waitForTimeout(150);
    var dbs=await page.evaluate(function(){return document.getElementById('aziSheetBody').textContent;});
    assert(dbs.indexOf(en?'On each end of the dumbbell, put:':'La fiecare capăt al ganterei pui:')>=0&&dbs.indexOf(en?'load the second one the same way':'a doua se încarcă la fel')>=0,'calculatorul pentru ganteră spune ce pui la fiecare capăt și că a doua se încarcă la fel',dbs.slice(0,160));
    if(SHOTS){await page.waitForTimeout(500);await page.screenshot({path:path.join(SHOTS,'calc-'+lang+'-gantera-calculator.png')});}
    await page.evaluate(function(){closeAziSheet();});
    await page.waitForTimeout(100);
    // Acasă (celălalt loc al unui plan de sală): nu știm ce gantere sunt → întrebarea stă la fiecare set, nu doar la primul
    // (ownerul, 7 dec 2026: „era selectat acasă” și la setul 4 nu apărea nimic sub greutate)
    await page.evaluate(function(){placePick('alt');renderSession(sessionExIdx);});
    await page.waitForTimeout(100);
    var q=await page.evaluate(function(){var b=document.querySelector('.rb-inp .rb-plrow');return {t:b?b.innerText:null,set:firstOpenSetOf(sessList()[sessionExIdx],sessionExIdx),pl:placeNowId()};});
    assert(q.pl==='alt'&&q.set>=2&&q.t&&q.t.indexOf(en?'Do your dumbbells take plates?':'Ganterele tale sunt cu discuri?')>=0,'Acasă, la setul '+q.set+': întrebarea despre gantere e tot acolo',q);
    assert(errors.length===0,'fără erori în pagină (gantere)',errors);
    await ctx.close();
  }
  // v207 (ownerul, 14 dec 2026: „am 2 mânere de 2 kg și 6 discuri de 5 kg; la piept cu 24 kg îmi zice 2 discuri de 5 kg
  // la fiecare capăt, iar mie îmi lipsesc 2”): discurile numărate. Luni, 30 noiembrie 2026: împins cu gantere (două gantere).
  async function countRun(lang,mode){
    var ctx=await browser.newContext({viewport:{width:375,height:812},locale:'ro-RO',deviceScaleFactor:SHOTS?2:1});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage(),errors=[],en=lang==='en';
    page.on('pageerror',function(e){errors.push(e.message);});
    page.on('dialog',function(d){d.dismiss().catch(function(){});});
    await page.clock.install({time:new Date('2026-11-30T10:00:00')});
    await page.goto('http://app.local/index.html');
    await page.evaluate(function(a){
      localStorage.clear();
      localStorage.setItem('user_profile',JSON.stringify(a.p));
      localStorage.setItem('custom_program',JSON.stringify(ProgramGenerator.generateProgram(a.p)));
      localStorage.setItem('onboarding_done','1');
      localStorage.setItem('training_days',JSON.stringify({days:[0,1,2,3,4,5,6]}));
      localStorage.setItem('app_lang',a.lang);localStorage.setItem('app_mode',a.mode);
      localStorage.setItem('ask_rate','0');localStorage.setItem('kp_used','1');
      localStorage.setItem('gear_load',JSON.stringify({bars:[{id:'mare',name:'Bara mare',kg:20}],handle:2,plates:[5,2,1],counts:{5:6,2:2,1:4}}));
    },{p:GYM,lang:lang,mode:mode});
    await page.reload();
    await page.waitForFunction(function(){return typeof sessList==='function'&&sessList().length>0;});
    var ix=await page.evaluate(function(){var i=-1;sessList().forEach(function(e,j){if(i<0&&isDumbbellEx(e)&&isRIRRelevant(e.name)&&!oneDbEx(e))i=j;});return i;});
    assert(ix>=0,'luni e un exercițiu cu două gantere',ix);
    await page.evaluate(function(i){var e=sessList()[i],st=loadStore();for(var s=1;s<=3;s++)st.rows.push({type:'antrenament',date:'23.11.2026',day:'LUNI',exercise:e.name,set:s,reps:8,kg:24,ts:Date.now()-6e8});saveStore(st);},ix);
    await page.reload();
    await page.waitForFunction(function(){return typeof sessList==='function'&&sessList().length>0;});
    section('['+lang+', '+mode+'] discurile numărate: două gantere, 6 discuri de 5 kg');
    var lb=await page.evaluate(function(i){var x=loadBaseOf(sessList()[i]);return {kind:x.kind,n:x.dbN,c:x.counted,g:loadBaseOf('Goblet squat').dbN,r:loadBaseOf('Ramat un braț sprijinit pe bancă').dbN};},ix);
    assert(lb.kind==='db'&&lb.n===2&&lb.c,'împinsul cu gantere: două gantere, discuri numărate',lb);
    assert(lb.g===1&&lb.r===1,'goblet squat și ramatul cu un braț: o singură ganteră',lb);
    await page.evaluate(function(i){openSession(i);},ix);
    await page.waitForTimeout(150);
    var k1=await page.evaluate(function(){var c=sessCtx();return parseFloat(c.v.kg);});
    assert(k1<=14,'ținta antrenorului coboară la ce se poate pune cu discurile tale (cel mult 14 kg pe două gantere)',k1);
    await page.evaluate(function(){sessWhy();});await page.waitForTimeout(100);
    var why=await page.evaluate(function(){var t=document.getElementById('aziSheetBody').innerText.replace(/\u00a0/g,' ');closeAziSheet(true);return t;});
    assert(why.indexOf(en?'on two dumbbells you need 8 plates of 5 kg and you have 6':'la două gantere îți trebuie 8 discuri de 5 kg și ai 6')>=0,'„De ce așa?” spune ce discuri lipsesc',why);
    assert(why.indexOf(en?'from here you progress by reps':'de aici adaugi repetări')>=0,'… și că, mai greu nu se poate, adaugi repetări',why);
    await page.evaluate(function(){sessPlateSheet();sessPlateSet(24);});
    await page.waitForTimeout(100);
    var cs=await page.evaluate(function(){return document.getElementById('aziSheetBody').innerText;});
    assert(cs.indexOf(en?'For 24 kg on two dumbbells you need 8 plates of 5 kg and you have 6.':'Pentru 24 kg la două gantere îți trebuie 8 discuri de 5 kg și ai 6.')>=0,'calculatorul: pentru 24 kg îți lipsesc discuri, spus pe față',cs);
    assert(cs.indexOf(en?'I counted the plates for both':'Am numărat discurile pentru amândouă')>=0,'calculatorul spune că a numărat pentru două gantere',cs);
    assert(/\b14\b/.test(cs),'propune cea mai apropiată greutate care iese (14 kg)',cs);
    if(en)assert(!/[ăâîșțĂÂÎȘȚ]/.test(cs),'calculatorul cu discuri numărate e tradus de tot',cs);
    if(SHOTS){await page.waitForTimeout(400);await page.screenshot({path:path.join(SHOTS,'calc-'+lang+'-numarate-calculator.png')});}
    await page.evaluate(function(){closeAziSheet();});
    await page.waitForTimeout(100);
    var rw=await page.evaluate(function(){var b=document.getElementById('ssPlRow');return b?b.innerText:null;});
    assert(rw&&rw.indexOf(en?"kg: you're missing":'kg: îți lipsesc')>=0&&rw.indexOf(en?'2 plates of 5 kg':'2 discuri de 5 kg')>=0,'rândul de sub „Greutate”: 24 kg, îți lipsesc 2 discuri de 5 kg',rw);
    if(SHOTS){await page.waitForTimeout(300);await page.screenshot({path:path.join(SHOTS,'calc-'+lang+'-numarate-rand.png')});}
    section('['+lang+', '+mode+'] Barele și discurile mele: câte ai din fiecare');
    await page.evaluate(function(){gearSheet();});
    await page.waitForTimeout(100);
    var gs=await page.evaluate(function(){return {t:document.getElementById('aziSheetBody').innerText,rows:document.querySelectorAll('#aziSheetBody .rb-cntrow').length};});
    assert(gs.rows===3,'un rând pentru fiecare mărime de disc',gs.rows);
    assert(gs.t.indexOf(en?'two dumbbells of 14 kg':'două gantere de 14 kg')>=0&&gs.t.indexOf(en?'one dumbbell of 40 kg':'o ganteră de 40 kg')>=0,'„Cel mai greu cu ce ai”: două gantere de 14 kg, o ganteră de 40 kg (2 + 2 × (3 × 5 + 2 + 2 × 1))',gs.t);
    if(en)assert(!/[ăâîșțĂÂÎȘȚ]/.test(gs.t.replace(/Bara mare|Big bar/g,'')),'foaia e tradusă',gs.t);
    if(SHOTS){await page.waitForTimeout(300);await page.evaluate(function(){var r=document.querySelector('#aziSheetBody .rb-cntrow');if(r)r.scrollIntoView({block:'center'});});await page.waitForTimeout(200);await page.screenshot({path:path.join(SHOTS,'calc-'+lang+'-numarate-foaia.png')});}
    await page.evaluate(function(){gearCount(5,1);gearCount(5,1);});
    var g8=await page.evaluate(function(){return {c:gearGet().counts,t:document.getElementById('aziSheetBody').innerText};});
    assert(g8.c&&g8.c['5']===8,'+ de două ori: 8 discuri de 5 kg',g8.c);
    assert(g8.t.indexOf(en?'two dumbbells of 24 kg':'două gantere de 24 kg')>=0,'cu 8 discuri de 5 kg, două gantere de 24 kg',g8.t);
    var ok24=await page.evaluate(function(){var x=loadBaseOf(sessList()[sessionExIdx]);return Analytics.plateLoad(24,x.base,x.plates).exact;});
    assert(ok24,'acum 24 kg iese pe două gantere');
    await page.evaluate(function(){gearCounts(0);});
    var gd=await page.evaluate(function(){return {c:gearGet().counts,rows:document.querySelectorAll('#aziSheetBody .rb-cntrow').length};});
    assert(!gd.c&&gd.rows===0,'„Destule”: discurile nu mai sunt numărate',gd);
    await page.evaluate(function(){gearCounts(1);});
    var gn=await page.evaluate(function(){return gearGet().counts;});
    assert(gn&&gn['5']===4&&gn['1']===4,'„Le număr” pornește de la 4 din fiecare (cu gantere cu discuri)',gn);
    await page.evaluate(function(){gearPlate(2.5);});
    var g25=await page.evaluate(function(){return gearGet().counts;});
    assert(g25&&g25['2.5']===4,'un disc nou primește și el un număr',g25);
    await page.evaluate(function(){gearHandle(3);});
    var gh=await page.evaluate(function(){return gearGet();});
    assert(gh.handle===3&&gh.counts&&gh.counts['5']===4,'schimbi mânerul: discurile numărate rămân',gh);
    assert(errors.length===0,'fără erori în pagină (discuri numărate)',errors);
    await ctx.close();
  }
  await run('ro','light');
  await run('en','dark');
  await dbRun('ro','light');
  await dbRun('en','dark');
  await countRun('ro','light');
  await countRun('en','dark');
  await browser.close();
  console.log('\n'+pass+' trecute, '+fail+' FAIL');
  process.exit(fail?1:0);
})().catch(function(e){console.error(e);process.exit(1);});
