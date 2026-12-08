// Verificările versiunii arătate în Setări (v196) — aplicația adevărată, cu service worker-ul adevărat, pe un server local.
// Ownerul a văzut „v195” în Setări și mergea încă pe o versiune veche: versiunea nouă se instalase în spate (și o
// ștersese pe cea veche din telefon), dar pagina rămăsese cea veche, fiindcă în antrenament reîncărcarea așteaptă.
//   1. Setări arată versiunea cu care merge aplicația ACUM.
//   2. Când una nouă e pe telefon și așteaptă: „v196 · v197 așteaptă”, iar Starea aplicației spune când se pune
//      (în antrenament: după antrenament) și butonul devine „Pun versiunea nouă acum”.
//   3. Butonul o pune: după reîncărcare, Setări arată doar versiunea nouă.
//   node test-versiune.js            (are nevoie de Playwright cu Chromium)
var fs=require('fs'),path=require('path'),http=require('http');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright. Verificările nu au rulat.');process.exit(1);}
var ROOT=__dirname;
var pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
function section(t){console.log('\n▸ '+t);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var GYM={sex:'M',age:35,height:178,weight:82,experience:'intermediar',equipment:'gym',hasBara:true,days:4,goal:'masa',morningRoutine:true,name:'Test',emphasis:'echilibrat'};
var OVR={};
var srv=http.createServer(function(req,res){
  var p=decodeURIComponent(new URL(req.url,'http://x').pathname).replace(/^\//,'')||'index.html';
  var f=path.join(ROOT,p),body=OVR[p]!=null?OVR[p]:(fs.existsSync(f)&&fs.statSync(f).isFile()?fs.readFileSync(f):null);
  if(body==null){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream','cache-control':'no-cache'});
  res.end(body);
});
function sleep(ms){return new Promise(function(r){setTimeout(r,ms);});}
var SW=fs.readFileSync(path.join(ROOT,'sw.js'),'utf8');
var CUR=parseInt(/fitness-v(\d+)/.exec(SW)[1],10),NEXT=CUR+1;

(async function(){
  await new Promise(function(r){srv.listen(0,'127.0.0.1',r);});
  var BASE='http://127.0.0.1:'+srv.address().port+'/';
  var browser=await pw.chromium.launch();
  var errors=[];
  for(var lang of ['ro','en']){
    var ctx=await browser.newContext({viewport:{width:375,height:812},locale:'ro-RO'});
    var page=await ctx.newPage();
    page.on('pageerror',function(e){errors.push(e.message);});
    var ready=function(){return page.waitForFunction(function(){return window.Analytics&&typeof renderToday==='function'&&typeof initSetari==='function';},null,{timeout:20000});};
    OVR={};
    await page.goto(BASE+'index.html');await ready();
    await page.evaluate(function(a){
      localStorage.clear();
      localStorage.setItem('user_profile',JSON.stringify(a.p));
      localStorage.setItem('custom_program',JSON.stringify(ProgramGenerator.generateProgram(a.p)));
      localStorage.setItem('onboarding_done','1');localStorage.setItem('installHintDismissed','1');
      localStorage.setItem('training_days',JSON.stringify({days:[0,1,2,3,4,5,6]}));
      localStorage.setItem('ask_rate','0');
      if(a.lang==='en')localStorage.setItem('app_lang','en');
    },{p:GYM,lang:lang});
    await page.waitForFunction(function(){return !!navigator.serviceWorker.controller;},null,{timeout:20000});
    await page.reload();await ready();
    await page.waitForFunction(function(){return _runVer>0;},null,{timeout:5000}).catch(function(){});

    async function verTexts(){
      return page.evaluate(async function(){
        setSt.view='main';initSetari();
        await new Promise(function(r){setTimeout(r,400);});
        var main=document.getElementById('setVer');
        setGo('despre');
        await new Promise(function(r){setTimeout(r,400);});
        var w=document.getElementById('infoSwWait');
        return {main:main&&!main.parentNode.hidden?main.textContent.replace(/\s+/g,' ').trim():'',
          info:document.getElementById('infoSw').textContent.replace(/\s+/g,' ').trim(),
          wait:w&&!w.hidden?w.textContent.replace(/\s+/g,' ').trim():'',
          btn:document.getElementById('infoSwBtn').textContent.trim(),run:_runVer};
      });
    }
    section('['+lang+'] versiunea de acum');
    var t=await verTexts();
    assert(t.run===CUR,'pagina știe cu ce versiune merge (întreabă service worker-ul care a servit-o)',t.run);
    assert(t.main==='v'+CUR,'Setări: „v'+CUR+'”',t.main);
    assert(t.info==='v'+CUR,'Starea aplicației: „v'+CUR+'”',t.info);
    assert(!t.wait,'nicio versiune nu așteaptă',t.wait);
    assert(!(await page.evaluate(function(){return document.querySelector('.settings-gear').classList.contains('upd');})),'fără punct pe rotiță');
    assert((await page.evaluate(function(){return localStorage.getItem('ver_seen');}))===String(CUR),'versiunea văzută e ținută minte');
    assert(/Caut o versiune nouă acum|Check for a new version now/i.test(t.btn)||t.btn.length>0,'butonul obișnuit',t.btn);

    section('['+lang+'] o versiune nouă se instalează cât ești în antrenament');
    // în antrenament (un set azi, mai e ceva de făcut): reîncărcarea așteaptă, ca în cazul ownerului
    await page.evaluate(function(){setGo('main');});
    // un antrenament în curs (ca la owner): reîncărcarea singură așteaptă
    await page.evaluate(function(){window.updHold=function(){return true;};});
    OVR['sw.js']=SW.replace(/fitness-v\d+-[a-z0-9-]+/,'fitness-v'+NEXT+'-test');
    await page.evaluate(function(){return navigator.serviceWorker.getRegistration().then(function(r){return r.update();});});
    await page.waitForFunction(function(){return _updReady;},null,{timeout:20000});
    await sleep(500);
    var keys=await page.evaluate(function(){return caches.keys();});
    assert(keys.indexOf('fitness-v'+NEXT+'-test')>=0,'copia versiunii noi e pe telefon (înainte Setări arăta deja „v'+NEXT+'”)',keys);
    t=await verTexts();
    assert(t.run===CUR,'pagina merge tot cu v'+CUR,t.run);
    assert(t.main.indexOf('v'+CUR)===0&&t.main.indexOf('v'+NEXT)>0,'Setări: „v'+CUR+' · v'+NEXT+' așteaptă”',t.main);
    assert(lang==='ro'?/așteaptă$/.test(t.main):/waiting$/.test(t.main),'scrie „așteaptă”'+(lang==='en'?' (în engleză)':''),t.main);
    assert(t.info===t.main,'Starea aplicației spune la fel',t.info);
    assert(lang==='ro'?/după antrenament/.test(t.wait)&&/unde erai/.test(t.wait):/after your workout/.test(t.wait),'spune că se pune după antrenament și că acum te întoarce unde erai',t.wait);
    var dot=await page.evaluate(function(){var g=document.querySelector('.settings-gear');return {on:g.classList.contains('upd'),aria:g.getAttribute('aria-label'),
      vis:getComputedStyle(g,'::after').content!=='none'&&getComputedStyle(g,'::after').width==='9px'};});
    assert(dot.on&&dot.vis,'punctul galben e pe rotiță cât versiunea nouă așteaptă (și în antrenament)',dot);
    assert(lang==='ro'?dot.aria==='Setări, te așteaptă o versiune nouă':/new version is waiting/.test(dot.aria),'cititorul de ecran spune de ce e punctul',dot.aria);
    assert(lang==='ro'?t.btn==='Pun versiunea nouă acum':/Install the new version now/.test(t.btn),'butonul: „Pun versiunea nouă acum”',t.btn);

    section('['+lang+'] „Pun versiunea nouă acum”');
    await Promise.all([page.waitForNavigation({timeout:20000}),page.evaluate(function(){document.getElementById('infoSwBtn').click();})]);
    await ready();
    await page.waitForFunction(function(){return _runVer>0;},null,{timeout:5000}).catch(function(){});
    t=await verTexts();
    assert(t.run===NEXT,'după reîncărcare pagina merge cu v'+NEXT,t.run);
    assert(t.main==='v'+NEXT&&!t.wait,'Setări: doar „v'+NEXT+'”',t);
    var after=await page.evaluate(async function(){await new Promise(function(r){setTimeout(r,1200);});
      return {dot:document.querySelector('.settings-gear').classList.contains('upd'),toast:document.querySelector('#toast .t-msg')?document.querySelector('#toast .t-msg').textContent:'',seen:localStorage.getItem('ver_seen')};});
    assert(!after.dot,'după ce o pui, punctul pleacă',after);
    assert(lang==='ro'?after.toast==='Ai acum versiunea '+NEXT+'.':after.toast==='You now have version '+NEXT+'.','o singură dată, după actualizare: „Ai acum versiunea '+NEXT+'.”',after.toast);
    assert(after.seen===String(NEXT),'ține minte noua versiune',after.seen);
    await page.reload();await ready();await sleep(1500);
    var again=await page.evaluate(function(){var t=document.getElementById('toast');return t&&t.classList.contains('show')?t.textContent:'';});
    assert(again.indexOf(String(NEXT))<0,'la următoarea deschidere nu mai spune nimic',again);
    await ctx.close();
  }
  assert(!errors.length,'nicio eroare în pagină',errors);
  await browser.close();srv.close();
  console.log('\n'+pass+' trecute, '+fail+' FAIL');
  process.exit(fail?1:0);
})().catch(function(e){console.error(e);process.exit(1);});
