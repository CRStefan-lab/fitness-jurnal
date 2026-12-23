// Verificările actualizării în timpul antrenamentului (v189) — aplicația adevărată, într-un browser fără ecran.
// Cererea ownerului (7 dec 2026): „butonul de actualizare apare deasupra butonului de salvare exerciții și te scoate
// din exercițiu și te duce la pagina de pornire”.
//   node test-actualizare.js        (are nevoie de Playwright cu Chromium; SHOTS=dosar salvează și capturi)
// Verifică, pe română / engleză și deschis / închis, la 320, 375 și 412 px:
//   – cât antrenamentul e în curs (setul, pauza, „câte mai puteai”, pauza din afara antrenamentului, un set în ultimele
//     30 de minute), butonul „Versiune nouă” NU apare și nimic nu stă peste „Salvează” sau peste „Sunt gata”;
//   – la revenirea în aplicație nu se încarcă singură cât antrenamentul e în curs (înainte: doar cu antrenamentul deschis);
//   – la final (ecranul „Gata”) butonul apare jos, ca înainte, deasupra filelor; după 30 de minute fără set apare și singur;
//   – după o reîncărcare (actualizarea, Android care oprește aplicația, o reîncărcare de mână) aplicația se întoarce
//     în antrenament: în pauză, la același exercițiu, cu ceasul mergând; la setul la care erai, cu cifrele schimbate
//     și nesalvate; cu setul adăugat; la întrebarea „câte mai puteai”; în ziua aleasă („Fă antrenamentul ăsta azi”);
//   – antrenamentul închis de tine, cel încheiat sau unul de acum mai mult de 30 de minute nu se redeschide;
//     importul și „Iau totul de la capăt” nu duc înapoi;
//   – cu service worker-ul adevărat (server local): versiunea nouă publicată în timpul antrenamentului așteaptă, iar
//     încărcată de mână (Setări → „Caut o versiune nouă acum”) vine întreagă și te lasă în antrenament.
var fs=require('fs'),path=require('path'),http=require('http');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările nu au rulat.');process.exit(1);}
var ROOT=__dirname,NOW='2026-12-03T10:00:00',SHOTS=process.env.SHOTS||'';
var pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
function section(t){console.log('\n▸ '+t);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var GYM={sex:'M',age:35,height:178,weight:82,experience:'intermediar',equipment:'home_min',hasBara:true,days:4,goal:'fit',morningRoutine:true,name:'Test',emphasis:'echilibrat'};

function seedFn(a){
  localStorage.clear();
  var prog=ProgramGenerator.generateProgram(a.p);
  localStorage.setItem('user_profile',JSON.stringify(Object.assign({bodySet:1},a.p)));
  localStorage.setItem('custom_program',JSON.stringify(prog));
  localStorage.setItem('onboarding_done','1');localStorage.setItem('installHintDismissed','1');
  localStorage.setItem('training_days',JSON.stringify({days:[0,1,2,3,4,5,6]}));
  localStorage.setItem('app_lang',a.lang);localStorage.setItem('app_mode',a.mode);
  localStorage.setItem('ask_rate','0');localStorage.setItem('kp_used','1');
}
// un antrenament de acum o săptămână, ca seturile de azi să vină completate (fără întrebarea de greutate)
function historyFn(d){
  var st=loadStore(),l=sessList();
  l.forEach(function(e){for(var s=1;s<=3;s++)st.rows.push({date:d.date,day:d.day,type:'antrenament',exercise:e.name,set:s,reps:10,kg:isRIRRelevant(e.name)?20:0,note:'',ts:d.ts});});
  localStorage.setItem(STORAGE_KEY,JSON.stringify(st));
}

(async function(){
  var browser=await pw.chromium.launch();

  async function run(lang,mode,w,h){
    var ctx=await browser.newContext({viewport:{width:w,height:h},locale:'ro-RO',deviceScaleFactor:SHOTS?2:1,hasTouch:true,isMobile:true});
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
    var URL0='http://app.local/index.html';
    var ready=function(){return page.waitForFunction(function(){return typeof sessList==='function'&&typeof updSync==='function'&&typeof navBackAction==='function';});};
    async function boot(){await page.goto(URL0);await ready();await page.clock.runFor(800);}
    await page.goto(URL0);await ready();
    await page.evaluate(seedFn,{p:GYM,lang:lang,mode:mode});
    await page.reload();await ready();
    await page.evaluate(historyFn,{date:'26.11.2026',day:'JOI',ts:Date.parse('2026-11-26T10:00:00')});
    await boot();
    var tag='['+lang+', '+mode+', '+w+'×'+h+']';
    async function shot(n){if(SHOTS)await page.screenshot({path:path.join(SHOTS,lang+'-'+mode+'-'+w+'-'+n+'.png')});}
    async function settle(){await page.clock.runFor(400);await page.waitForTimeout(60);}
    // o versiune nouă „sosește” (ca din service worker: showUpdateBanner)
    async function updArrives(){await page.evaluate(function(){showUpdateBanner(null);});await settle();}
    var st=function(){return page.evaluate(function(){
      var b=document.getElementById('updateBanner'),bs=getComputedStyle(b),br=b.getBoundingClientRect();
      // ce se atinge în mijlocul butoanelor de lucru (Salvează, Sunt gata, „câte mai puteai”)
      var keys=[].slice.call(document.querySelectorAll('#sesiune-content .rb-primary,#sesiune-content .rb-rir button,#sesiune-content .rb-pill,#sesiune-content .rb-rnd,#sesiune-content .rb-num'));
      var covered=keys.filter(function(x){var r=x.getBoundingClientRect();if(!r.width||r.bottom<0||r.top>innerHeight)return false;var t=document.elementFromPoint(r.left+r.width/2,Math.min(innerHeight-1,r.top+r.height/2));return t&&!x.contains(t)&&!t.contains(x);}).map(function(x){return x.textContent.trim().slice(0,30);});
      return {pill:bs.display!=='none'&&br.height>0,ready:_updReady,hold:updHold(),tab:curTabName,inSession:document.body.classList.contains('in-session'),
        resting:sessResting(),clk:!!document.getElementById('ssClk'),exIdx:sessionExIdx,rir:rirPromptEx,covered:covered,
        left:restTimerState.deadline?Math.round((restTimerState.deadline-Date.now())/1000):null,
        save:!!document.querySelector('#sesiune-content .rb-primary[onclick*="sessSave"]'),
        pillTop:br.top,pillBottom:br.bottom,navTop:(function(){var n=document.querySelector('.bnav');return n&&getComputedStyle(n).display!=='none'?n.getBoundingClientRect().top:null;})()};
    });};
    async function saveSet(i){
      if(i!=null){await page.evaluate(function(i){openSession(i);},i);await settle();}
      await page.evaluate(function(){var b=[].slice.call(document.querySelectorAll('#sesiune-content .rb-primary')).filter(function(x){return /sessSave\(\)/.test(x.getAttribute('onclick')||'');})[0];b.click();});
      await settle();
    }
    async function restDone(){await page.evaluate(function(){stopRestTimer();if(sessionOpen)renderSession(sessionExIdx);});await settle();}
    var ei0=await page.evaluate(function(){var l=sessList();for(var j=0;j<l.length;j++)if(isRIRRelevant(l[j].name)&&l[j].sets>=3)return j;return 0;});

    section(tag+' versiunea nouă cât antrenamentul e în curs');
    await page.evaluate(function(i){openSession(i);},ei0);await settle();
    await updArrives();
    var s=await st();
    assert(s.ready&&s.inSession&&s.save,'versiunea nouă a sosit cât ești la set',s);
    assert(!s.pill,'în antrenament butonul „Versiune nouă” nu apare',s);
    assert(!s.covered.length,'nimic nu stă peste „Salvează”, − / + sau cifre',s.covered);
    await shot('1-set-fara-buton');
    await saveSet(null);
    s=await st();
    assert(s.inSession&&s.resting&&!s.pill&&!s.covered.length,'în pauză: fără buton, „Sunt gata” și −15 / +15 libere',s);
    await page.evaluate(function(){closeSession();showTab('program');});await settle();
    s=await st();
    assert(!s.inSession&&s.resting&&!s.pill,'ieșit în Plan în timpul pauzei: butonul tot nu apare (ceasul e jos)',s);
    await restDone();
    s=await st();
    assert(!s.resting&&s.hold&&!s.pill,'după pauză, cu antrenamentul început, butonul așteaptă',s);
    await page.evaluate(function(){showTab('azi');});await settle();
    s=await st();
    assert(!s.pill,'nici pe Azi („Continuă antrenamentul”)',s);
    // revenirea în aplicație după un minut nu mai încarcă versiunea singură cât antrenamentul e în curs
    var reloaded=await page.evaluate(function(){
      var vis='hidden';Object.defineProperty(document,'visibilityState',{configurable:true,get:function(){return vis;}});
      var hit=false,orig=window.applyUpdate;window.applyUpdate=function(){hit=true;};
      document.dispatchEvent(new Event('visibilitychange'));
      _hiddenAt=Date.now()-120000;vis='visible';document.dispatchEvent(new Event('visibilitychange'));
      window.applyUpdate=orig;delete document.visibilityState;return hit;
    });
    assert(!reloaded,'revenit în aplicație după 2 minute, cu antrenamentul început: nu se reîncarcă singură',reloaded);
    // după 30 de minute fără set, antrenamentul nu mai e „în curs”: butonul apare singur
    await page.evaluate(function(){showTab('program');});await settle();
    await page.clock.runFor(31*60000);await settle();
    s=await st();
    assert(s.pill&&!s.hold,'după 30 de minute fără set butonul apare singur',s);
    assert(s.navTop===null||s.pillBottom<=s.navTop+0.5,'și stă deasupra filelor de jos',s);
    await shot('2-plan-buton-dupa');

    section(tag+' reîncărcarea te întoarce în antrenament');
    // în pauză, în antrenament
    await saveSet(ei0);
    s=await st();var left0=s.left;
    assert(s.inSession&&s.resting,'din nou în pauză',s);
    await page.clock.runFor(3000);
    await boot();
    s=await st();
    assert(s.inSession&&s.resting&&s.clk&&s.exIdx===ei0,'după reîncărcare: în antrenament, în pauză, la același exercițiu',s);
    assert(s.left!==null&&Math.abs(s.left-(left0-4))<=2,'ceasul merge mai departe din ora de final',{left0:left0,left:s.left});
    assert(!s.pill,'și butonul de actualizare nu apare',s.pill);
    await shot('3-dupa-reincarcare-pauza');
    // la set, cu cifrele schimbate și nesalvate + un set în plus
    await restDone();
    var before=await page.evaluate(function(){
      sessStep('kg',1);sessStep('kg',1);sessStep('reps',1);
      var e=sessList()[sessionExIdx],n=firstOpenSetOf(e,sessionExIdx),d=setData[e.name][n];
      sessAddSet();
      return {kg:String(d.kg),reps:String(d.reps),n:n,sets:effectiveSets(e,sessionExIdx),ei:sessionExIdx};
    });
    await settle();
    await page.reload();await ready();await page.clock.runFor(800);
    var after=await page.evaluate(function(){
      var e=sessList()[sessionExIdx],n=firstOpenSetOf(e,sessionExIdx),d=setData[e.name][n];
      return {kg:String(d.kg),reps:String(d.reps),n:n,sets:effectiveSets(e,sessionExIdx),ei:sessionExIdx,inSession:sessionOpen,shown:(document.getElementById('ssKg')||{}).textContent};
    });
    assert(after.inSession&&after.ei===before.ei&&after.n===before.n,'după reîncărcare: la același exercițiu, la același set',{before:before,after:after});
    assert(after.kg===before.kg&&after.reps===before.reps,'cu greutatea și repetările schimbate (nesalvate)',{before:before,after:after});
    assert(after.sets===before.sets,'cu setul adăugat',{before:before,after:after});
    // „câte mai puteai” după ultimul set
    // scoatem setul în plus, apoi salvăm până la ultimul
    await page.evaluate(function(){sessDropSet();});
    await settle();
    for(var g=0;g<8;g++){
      var more=await page.evaluate(function(){var e=sessList()[sessionExIdx];return !rirPromptEx&&!exComplete(e,sessionExIdx);});
      if(!more)break;
      if(await page.evaluate(function(){return sessResting();}))await restDone();
      await saveSet(null);
    }
    s=await st();
    if(s.rir){
      await page.reload();await ready();await page.clock.runFor(800);
      s=await st();
      assert(s.inSession&&s.rir&&!s.covered.length,'după reîncărcare: înapoi la întrebarea „câte mai puteai”',s);
      await shot('4-dupa-reincarcare-rir');
      await page.evaluate(function(){saveRIR(2);});await settle();
      // v188: răspunsul se poate schimba după; reîncărcat în timp ce îl schimbi, rămâi în schimbare
      var rk=s.rir;
      await page.evaluate(function(k){rirEditOpen(encKey(k));},rk);await settle();
      await page.reload();await ready();await page.clock.runFor(800);
      var re=await page.evaluate(function(){return {rir:rirPromptEx,edit:rirEdit?{key:rirEdit.key,prev:rirEdit.prev}:null,inSession:sessionOpen};});
      assert(re.inSession&&re.rir===rk&&re.edit&&re.edit.key===rk&&re.edit.prev===2,'reîncărcat în timp ce schimbi „câte mai puteai”: tot acolo, cu răspunsul dat (2)',re);
      await page.evaluate(function(){rirEditCancel();});await settle();
    }else assert(false,'după ultimul set vine întrebarea „câte mai puteai”',s);
    // antrenamentul închis de tine nu se redeschide
    await page.evaluate(function(){stopRestTimer();closeSession();showTab('azi');});await settle();
    await page.reload();await ready();await page.clock.runFor(800);
    s=await st();
    assert(!s.inSession&&s.tab==='azi','antrenamentul închis de tine nu se redeschide (rămâi pe Azi)',s);
    // un antrenament de acum mai mult de 30 de minute nu se redeschide
    await page.evaluate(function(i){openSession(i);},ei0);await settle();
    await page.evaluate(function(){sessSnapSave();});
    await page.clock.runFor(31*60000);
    await page.evaluate(function(){var r=JSON.parse(localStorage.getItem('sess_run'));r.ts=Date.now()-31*60000;localStorage.setItem('sess_run',JSON.stringify(r));sessSnapOff=true;});
    await page.reload();await ready();await page.clock.runFor(800);
    s=await st();
    assert(!s.inSession,'după mai mult de 30 de minute pornești pe Azi',s);
    assert(!errors.length,tag+' fără erori în pagină',errors);
    await ctx.close();
  }

  // ziua aleasă, finalul, „Iau totul de la capăt”
  async function runDay(lang,w,h){
    var ctx=await browser.newContext({viewport:{width:w,height:h},locale:'ro-RO',hasTouch:true,isMobile:true,deviceScaleFactor:SHOTS?2:1});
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
    var URL0='http://app.local/index.html';
    var ready=function(){return page.waitForFunction(function(){return typeof sessList==='function'&&typeof updSync==='function';});};
    async function settle(){await page.clock.runFor(400);await page.waitForTimeout(60);}
    await page.goto(URL0);await ready();
    // zilele de antrenament: doar luni–joi (azi = joi 3.12): facem azi antrenamentul de luni
    await page.evaluate(seedFn,{p:Object.assign({},GYM,{days:4}),lang:lang,mode:'light'});
    await page.evaluate(function(){localStorage.setItem('training_days',JSON.stringify({days:[0,1,2,3]}));});
    await page.reload();await ready();
    var tag='['+lang+', '+w+'×'+h+', ziua aleasă și finalul]';
    section(tag);
    var info=await page.evaluate(function(){
      var other=-1;for(var i=0;i<7;i++){if(i!==todayIdx()&&isTrainingExDay(schedule[i].exDay)&&schedule[i].exDay!==schedule[todayIdx()].exDay){other=i;break;}}
      doDayToday(other);
      return {other:other,ex:schedule[other].exDay,list:sessList().map(function(e){return e.name;})};
    });
    await page.evaluate(function(){openSession(0);});await settle();
    await page.evaluate(function(){var b=[].slice.call(document.querySelectorAll('#sesiune-content .rb-primary')).filter(function(x){return /sessSave\(\)/.test(x.getAttribute('onclick')||'');})[0];if(b)b.click();});await settle();
    // prima dată la exercițiu: tastatura poate cere greutatea
    await page.evaluate(function(){if(typeof kpState!=='undefined'&&kpState){kpState.v='20';kpOk&&kpOk();}});await settle();
    await page.reload();await ready();await page.clock.runFor(800);
    var s=await page.evaluate(function(){return {day:currentWorkoutDay,list:sessList().map(function(e){return e.name;}),inSession:sessionOpen};});
    assert(s.day===info.other&&JSON.stringify(s.list)===JSON.stringify(info.list),'după reîncărcare: tot antrenamentul ales („Fă antrenamentul ăsta azi”)',{info:info,s:s});
    assert(s.inSession,'și tot în antrenament',s.inSession);
    // terminăm antrenamentul: totul sărit în afară de ce e făcut → ecranul „Gata”
    await page.evaluate(function(){showUpdateBanner(null);});
    await page.evaluate(function(){
      stopRestTimer();rirPromptEx=null;
      var l=sessList(),idx=getEffectiveDayIdx();
      l.forEach(function(e,i){if(!exDoneCount(e,i)){skipData[e.name]='test';addRow({date:getEffectiveDateRo(),day:schedule[idx].day,type:'skip',exercise:e.name,set:'',reps:'',kg:'',note:'test'});}});
      sessAfterFelt();
    });
    await settle();
    // butonul intră de jos (0,4 s): măsurat pe drum, ar părea peste file
    await page.evaluate(function(){return Promise.all(document.getElementById('updateBanner').getAnimations().map(function(a){return a.finished;}));});
    var d=await page.evaluate(function(){
      var b=document.getElementById('updateBanner'),br=b.getBoundingClientRect(),n=document.querySelector('.bnav'),nr=n.getBoundingClientRect();
      var back=[].slice.call(document.querySelectorAll('#lista-content .rb-primary'))[0];
      return {pill:getComputedStyle(b).display!=='none',inSession:sessionOpen,tab:curTabName,hold:updHold(),done:!!document.querySelector('#lista-content .rb-stats,#lista-content .rb-lab'),
        aboveNav:br.bottom<=nr.top+0.5,pad:parseFloat(getComputedStyle(document.body).paddingBottom),ph:br.height};
    });
    assert(!d.inSession&&d.done&&!d.hold,'antrenamentul încheiat: ecranul „Gata”, nimic nu mai așteaptă',d);
    assert(d.pill&&d.aboveNav,'butonul „Versiune nouă” apare acum, deasupra filelor de jos',d);
    assert(d.pad>=d.ph+80,'finalul ecranului se poate derula deasupra lui (nu acoperă „Înapoi la Azi”)',d);
    if(SHOTS){await page.evaluate(function(){window.scrollTo(0,document.body.scrollHeight);});await settle();await page.screenshot({path:path.join(SHOTS,lang+'-'+w+'-5-gata-versiune.png')});}
    // „Iau totul de la capăt” nu duce înapoi în antrenament
    await page.evaluate(function(){openSession(0);});await settle();
    await page.evaluate(function(){sessSnapSave();resetAllGo();});
    await page.waitForTimeout(300);await page.clock.runFor(1500);
    await page.waitForLoadState('load');await ready();await page.clock.runFor(800);
    var r=await page.evaluate(function(){return {inSession:sessionOpen,snap:localStorage.getItem('sess_run')};});
    assert(!r.inSession,'după „Iau totul de la capăt” nu te întorci în antrenament',r);
    assert(!errors.length,tag+' fără erori în pagină',errors);
    await ctx.close();
  }

  // service worker-ul adevărat, pe un server local: versiunea nouă publicată în timpul antrenamentului
  async function runSW(){
    var OVR={};
    var srv=http.createServer(function(req,res){
      var p=decodeURIComponent(new URL(req.url,'http://x').pathname).replace(/^\//,'')||'index.html';
      var f=path.join(ROOT,p),body=OVR[p]!=null?OVR[p]:(fs.existsSync(f)&&fs.statSync(f).isFile()?fs.readFileSync(f):null);
      if(body==null){res.writeHead(404);res.end();return;}
      res.writeHead(200,{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream','cache-control':'no-cache'});
      res.end(body);
    });
    await new Promise(function(r){srv.listen(0,'127.0.0.1',r);});
    var BASE='http://127.0.0.1:'+srv.address().port+'/';
    var ctx=await browser.newContext({viewport:{width:375,height:740},locale:'ro-RO',hasTouch:true,isMobile:true});
    var page=await ctx.newPage(),errors=[];
    page.on('pageerror',function(e){errors.push(e.message);});
    page.on('dialog',function(d){d.dismiss().catch(function(){});});
    var ready=function(){return page.waitForFunction(function(){return typeof sessList==='function'&&typeof updSync==='function';},null,{timeout:20000});};
    section('[service worker adevărat] versiunea nouă publicată în timpul antrenamentului');
    await page.goto(BASE+'index.html');await ready();
    await page.evaluate(seedFn,{p:GYM,lang:'ro',mode:'light'});
    await page.reload();await ready();
    var d0=new Date(),dRo=String(d0.getDate()-0).padStart(2,'0');
    await page.evaluate(historyFn,{date:'01.01.2026',day:'JOI',ts:Date.parse('2026-01-01T10:00:00')});
    await page.reload();await ready();
    await page.waitForFunction(function(){return !!navigator.serviceWorker.controller;},null,{timeout:20000});
    var ei=await page.evaluate(function(){var l=sessList();for(var j=0;j<l.length;j++)if(isRIRRelevant(l[j].name))return j;return 0;});
    await page.evaluate(function(i){openSession(i);},ei);
    await page.evaluate(function(){var b=[].slice.call(document.querySelectorAll('#sesiune-content .rb-primary')).filter(function(x){return /sessSave\(\)/.test(x.getAttribute('onclick')||'');})[0];if(b)b.click();});
    await page.waitForTimeout(300);
    await page.evaluate(function(){if(typeof kpState!=='undefined'&&kpState){kpState.v='20';kpOk();}});
    await page.waitForTimeout(300);
    var sw=fs.readFileSync(path.join(ROOT,'sw.js'),'utf8');
    OVR['sw.js']=sw.replace(/const CACHE = '([^']+)'/,"const CACHE = '$1-test-nou'");
    OVR['index.html']=fs.readFileSync(path.join(ROOT,'index.html'),'utf8').replace('<head>','<head><meta name="t-ver" content="noua">');
    await page.evaluate(function(){return navigator.serviceWorker.getRegistration().then(function(r){return r.update();});});
    await page.waitForFunction(function(){return _updReady;},null,{timeout:20000});
    var s=await page.evaluate(function(){var b=document.getElementById('updateBanner');return {pill:getComputedStyle(b).display!=='none',inSession:sessionOpen,resting:sessResting(),ex:sessionExIdx};});
    assert(s.inSession&&!s.pill,'versiunea nouă e gata, dar în antrenament butonul nu apare',s);
    // ai cerut-o tu (Setări → „Caut o versiune nouă acum”): se încarcă și te lasă în antrenament
    await Promise.all([page.waitForNavigation({timeout:20000}),page.evaluate(function(){manualUpdateCheck();})]);
    await ready();await page.waitForTimeout(500);
    var a=await page.evaluate(function(){return {ver:!!document.querySelector('meta[name="t-ver"]'),inSession:sessionOpen,ex:sessionExIdx,resting:sessResting(),caches:null};});
    var keys=await page.evaluate(function(){return caches.keys();});
    assert(a.ver&&keys.some(function(k){return /-test-nou$/.test(k);}),'versiunea nouă s-a încărcat întreagă',{a:a,keys:keys});
    assert(a.inSession&&a.ex===s.ex,'și ești tot în antrenament, la același exercițiu',{a:a,s:s});
    assert(a.resting===s.resting,'cu pauza cum era',{a:a,s:s});
    assert(!errors.length,'fără erori în pagină',errors);
    await ctx.close();srv.close();
  }

  var combos=[['ro','light',375,740],['ro','dark',320,640],['ro','light',412,915],['en','light',375,740],['en','dark',320,640]];
  for(var i=0;i<combos.length;i++)await run.apply(null,combos[i]);
  await runDay('ro',375,740);
  await runDay('en',320,640);
  await runSW();
  await browser.close();
  console.log('\n'+(fail?'✗':'✓')+' actualizarea în timpul antrenamentului: '+pass+' trecute · '+fail+' FAIL');
  process.exit(fail?1:0);
})().catch(function(e){console.error(e);process.exit(1);});
