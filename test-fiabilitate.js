// Verificările de fiabilitate (v167) — aplicația adevărată, servită de un server local mic (service worker-ul
// cere o adresă sigură, deci 127.0.0.1, nu app.local ca în celelalte verificări):
//   1. Pornirea: aplicația pornește din ce e pe telefon, imediat, și cu semnal slab, și fără internet; o versiune
//      publicată între timp NU se amestecă cu cea de pe telefon, ci vine întreagă prin „Versiune nouă".
//   2. Atingerea unei notificări deschide aplicația (mementoul de copie duce direct la Copie de siguranță).
//   3. Importul păstrează întâi ce era pe telefon („Înainte de ultima schimbare"), spune dacă fișierul e mai vechi
//      decât ce ai notat și nu mai spune „reușit" când telefonul n-a putut scrie jurnalul.
//   4. Întoarcerea la o copie făcută singură spune ce se pierde și păstrează ce era, ca să te poți întoarce.
//   5. Copia de siguranță duce și setările pauzei dintre seturi.
//   node test-fiabilitate.js            (are nevoie de Playwright cu Chromium)
var fs=require('fs'),path=require('path'),http=require('http');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările de fiabilitate nu au rulat.');process.exit(1);}
var ROOT=__dirname;
var pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
function section(t){console.log('\n▸ '+t);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var GYM={sex:'M',age:35,height:178,weight:82,experience:'intermediar',equipment:'gym',hasBara:true,days:4,goal:'masa',morningRoutine:true,name:'Test',emphasis:'echilibrat'};

// Serverul: fișierele din repo, cu „semnal slab" (DELAY) și fișiere înlocuite (OVR) = o versiune publicată între timp.
var DELAY=0,OVR={};
var srv=http.createServer(function(req,res){
  var p=decodeURIComponent(new URL(req.url,'http://x').pathname).replace(/^\//,'')||'index.html';
  setTimeout(function(){
    var f=path.join(ROOT,p),body=OVR[p]!=null?OVR[p]:(fs.existsSync(f)&&fs.statSync(f).isFile()?fs.readFileSync(f):null);
    if(body==null){res.writeHead(404);res.end();return;}
    res.writeHead(200,{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream','cache-control':'no-cache'});
    res.end(body);
  },DELAY);
});
function sleep(ms){return new Promise(function(r){setTimeout(r,ms);});}

(async function(){
  await new Promise(function(r){srv.listen(0,'127.0.0.1',r);});
  var BASE='http://127.0.0.1:'+srv.address().port+'/';
  var browser=await pw.chromium.launch();
  var errors=[];

  async function seed(page,extra){
    await page.evaluate(function(a){
      localStorage.clear();
      localStorage.setItem('user_profile',JSON.stringify(a.p));
      localStorage.setItem('custom_program',JSON.stringify(ProgramGenerator.generateProgram(a.p)));
      localStorage.setItem('onboarding_done','1');localStorage.setItem('installHintDismissed','1');
      localStorage.setItem('training_days',JSON.stringify({days:[0,1,2,3,4,5,6]}));
      localStorage.setItem('ask_rate','0');
      for(var k in a.x)localStorage.setItem(k,a.x[k]);
    },{p:GYM,x:extra||{}});
  }
  var ready=function(page){return page.waitForFunction(function(){return window.Analytics&&window.Coach&&window.ProgramGenerator&&typeof renderToday==='function';},null,{timeout:20000});};

  // ─────────────────────────── 1. Pornirea ───────────────────────────
  var ctx=await browser.newContext({viewport:{width:375,height:812},locale:'ro-RO'});
  await ctx.grantPermissions(['notifications'],{origin:BASE.replace(/\/$/,'')});
  var page=await ctx.newPage();
  page.on('pageerror',function(e){errors.push(e.message);});
  page.on('dialog',function(d){d.dismiss().catch(function(){});});
  await page.goto(BASE+'index.html');
  await ready(page);await seed(page);
  await page.reload();await ready(page);
  await page.waitForFunction(function(){return !!navigator.serviceWorker.controller;},null,{timeout:20000});
  var cacheName=await page.evaluate(function(){return caches.keys();});

  section('Pornirea cu semnal slab (fiecare fișier vine abia după 8 s)');
  DELAY=8000;
  var t0=Date.now();
  await page.reload({waitUntil:'domcontentloaded',timeout:30000});await ready(page);
  var ms=Date.now()-t0;
  assert(ms<2500,'aplicația pornește din ce e pe telefon, fără să aștepte internetul (sub 2,5 s)',ms+' ms');
  DELAY=0;

  section('Fără internet');
  await ctx.setOffline(true);
  await page.reload();await ready(page);
  assert(await page.evaluate(function(){return document.getElementById('azi-content')?document.getElementById('azi-content').innerText.length>0:document.body.innerText.length>200;}),'aplicația pornește și fără internet');
  await ctx.setOffline(false);

  section('O versiune publicată între timp nu se amestecă cu cea de pe telefon');
  var html=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
  OVR['index.html']=html.replace('<head>','<head><meta name="t-ver" content="noua">');
  await page.reload();await ready(page);
  assert(!(await page.evaluate(function(){return !!document.querySelector('meta[name="t-ver"]');})),'fără versiune nouă a service worker-ului, pagina rămâne întreagă cea de pe telefon');

  section('Versiunea nouă vine întreagă, prin „Versiune nouă"');
  var sw=fs.readFileSync(path.join(ROOT,'sw.js'),'utf8');
  OVR['sw.js']=sw.replace(/const CACHE = '([^']+)'/,"const CACHE = '$1-test'");
  await page.evaluate(function(){return navigator.serviceWorker.getRegistration().then(function(r){return r.update();});});
  await page.waitForFunction(function(){var b=document.getElementById('updateBanner');return b&&b.classList.contains('show');},null,{timeout:20000});
  assert(true,'apare „Versiune nouă"');
  await Promise.all([page.waitForNavigation({timeout:20000}),page.evaluate(function(){applyUpdate();})]);
  await ready(page);
  assert(await page.evaluate(function(){return !!document.querySelector('meta[name="t-ver"]');}),'după „Versiune nouă" pagina e cea nouă');
  var keys=await page.evaluate(function(){return caches.keys();});
  assert(keys.length===1&&/-test$/.test(keys[0]),'rămâne doar copia versiunii noi',keys);
  OVR={};

  section('Atingerea unei notificări');
  var worker=ctx.serviceWorkers()[0];
  assert(!!worker,'service worker-ul rulează');
  var hasFn=worker?await worker.evaluate(function(){return typeof self.notifOpen==='function';}):false;
  assert(hasFn,'service worker-ul știe ce să facă la atingerea unei notificări');
  await page.evaluate(function(){showTab('azi');});
  if(hasFn){
    await worker.evaluate(function(){return self.notifOpen({data:{action:'backup'},close:function(){}}).catch(function(){});});
    await page.waitForTimeout(400);
    var st=await page.evaluate(function(){var c=document.getElementById('setCopie');return {view:setSt.view,shown:!!c&&!c.hidden&&c.offsetParent!==null};});
    assert(st.view==='copie'&&st.shown,'mementoul de copie deschide direct „Copie de siguranță"',st);
    await page.evaluate(function(){showTab('azi');});
    await worker.evaluate(function(){return self.notifOpen({data:null,close:function(){}}).catch(function(){});});
    await page.waitForTimeout(300);
    assert(await page.evaluate(function(){return setSt.view!=='copie'||document.getElementById('setCopie').offsetParent===null;}),'celelalte notificări doar aduc aplicația în față');
  }
  await page.goto('about:blank');await page.goto(BASE+'index.html#copie');await ready(page);await page.waitForTimeout(400);
  assert(await page.evaluate(function(){return setSt.view==='copie'&&location.hash==='';}),'deschisă de mementoul de copie (aplicația era închisă), aplicația arată „Copie de siguranță"');
  await ctx.close();

  // ─────────────────────────── 2. Datele ───────────────────────────
  ctx=await browser.newContext({viewport:{width:375,height:812},locale:'ro-RO',serviceWorkers:'block'});
  page=await ctx.newPage();
  page.on('pageerror',function(e){errors.push(e.message);});
  var dialogs=[],accept=true;
  page.on('dialog',function(d){dialogs.push(d.message());(accept?d.accept():d.dismiss()).catch(function(){});});
  await page.goto(BASE+'index.html');await ready(page);
  await seed(page,{rest_timer_sec:'120',rest_timer_melody:'clopot',rest_timer_bg:'1',rest_timer_sound:'1',keep_screen:'1',rez_mode:'lung'});
  await page.reload();await ready(page);

  section('Copia de siguranță duce și setările pauzei');
  var set=await page.evaluate(function(){return buildBackup().settings;});
  ['rest_timer_sec','rest_timer_melody','rest_timer_bg','rest_timer_sound','keep_screen','rez_mode'].forEach(function(k){assert(set[k]!==undefined,'copia are „'+k+'"',set[k]);});

  // un jurnal: ieri un antrenament; fișierul copiei e făcut atunci; azi încă trei seturi
  var file=await page.evaluate(function(){
    var y=new Date(Date.now()-86400000).toLocaleDateString('ro-RO');
    addRow({type:'antrenament',date:y,day:'LUNI',exercise:'Test A',set:1,reps:8,kg:50,note:''});
    var f=buildBackup();
    var d=today();
    [1,2,3].forEach(function(s){addRow({type:'antrenament',date:d,day:'MARTI',exercise:'Test B',set:s,reps:10,kg:40,note:''});});
    return JSON.stringify(f);
  });
  var todayRows=function(){return page.evaluate(function(){var d=today();return loadStore().rows.filter(function(r){return r.type==='antrenament'&&r.date===d;}).length;});};
  var snapOf=function(k){return page.evaluate(function(k){return snapGetAll().then(function(a){var s=a.filter(function(x){return x.date===k;})[0];return s?{n:snapRowsCount(s.data),why:s.why||''}:null;});},k);};

  section('Importul unui fișier mai vechi decât ce ai notat');
  assert((await todayRows())===3,'azi sunt trei seturi înainte de import',await todayRows());
  dialogs=[];accept=true;
  // v191: întrebarea e o foaie a aplicației (#askDlg), nu fereastra gri a browserului
  await page.setInputFiles('#fileImport',{name:'fitness-data vechi.json',mimeType:'application/json',buffer:Buffer.from(file)});
  await page.waitForSelector('#askDlg.show',{timeout:5000});
  var askTxt=await page.evaluate(function(){return document.getElementById('askBody').innerText;});
  assert(dialogs.length===0&&/după|nu sunt în fișier|mai nou/i.test(askTxt),'înainte de import, spune (în foaia aplicației) că fișierul nu are ce ai notat după el',{d:dialogs,t:askTxt});
  // așteptăm reîncărcarea paginii, nu orice navigare: închiderea foii cu întrebarea e și ea una (înapoi în istoric) și, luată drept
  // reîncărcare, verificarea de mai jos pornea înainte ca importul să se fi făcut
  await Promise.all([page.waitForEvent('load',{timeout:15000}),page.click('#askDlg .ask-btns button:first-child')]);
  await ready(page);
  assert((await todayRows())===0,'importul a pus jurnalul din fișier',await todayRows());
  var before=await snapOf('inainte');
  assert(before&&before.n===4&&before.why==='import','ce era pe telefon e păstrat în „Înainte de ultima schimbare"',before);
  await page.evaluate(function(){setOpen('copie');});await page.waitForTimeout(300);
  var listTxt=await page.evaluate(function(){return document.getElementById('snapList').innerText;});
  assert(/Înainte de ultima schimbare/.test(listTxt)&&/import/.test(listTxt),'în Copie de siguranță apare „Înainte de ultima schimbare · înainte de import"',listTxt);
  await Promise.all([page.waitForNavigation({timeout:15000}),page.evaluate(function(){restoreSnapshotDo('inainte');})]);
  await ready(page);
  assert((await todayRows())===3,'întoarcerea la „Înainte de ultima schimbare" aduce înapoi cele trei seturi de azi',await todayRows());

  section('Importul când telefonul nu poate scrie jurnalul');
  await page.evaluate(function(){
    window._fara_reload=1;localStorage.setItem('app_theme','');
    var orig=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){if(k===STORAGE_KEY){var e=new Error('plin');e.name='QuotaExceededError';throw e;}return orig.call(this,k,v);};
  });
  var file2=JSON.parse(file);file2.settings.app_theme='mare';
  dialogs=[];accept=true;
  await page.setInputFiles('#fileImport',{name:'fitness-data.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(file2))});
  await page.waitForSelector('#askDlg.show',{timeout:5000});
  await page.click('#askDlg .ask-btns button:first-child');
  await page.waitForTimeout(1500);
  var after=await page.evaluate(function(){return {flag:window._fara_reload,theme:localStorage.getItem('app_theme'),toast:document.getElementById('toast').innerText};});
  assert(after.flag===1,'aplicația nu se reîncarcă de parcă ar fi mers',after.flag);
  assert(after.theme==='','setările din fișier nu se pun peste cele de acum',after.theme);
  assert(!/reușit/i.test(after.toast)&&/Nu am/i.test(after.toast),'mesajul spune că importul nu s-a făcut',after.toast);
  assert((await todayRows())===3,'jurnalul a rămas cum era',await todayRows());
  await page.reload();await ready(page);

  section('Întoarcerea la copia de azi');
  await page.evaluate(function(){
    return snapDb().then(function(db){return new Promise(function(r){var tx=db.transaction('snaps','readwrite');tx.objectStore('snaps').clear();tx.oncomplete=r;});});
  });
  await page.evaluate(function(){var s=loadStore();s.rows=s.rows.filter(function(r){return r.date!==today();});saveStore(s);return snapSave(todayISO());});
  await sleep(20);
  await page.evaluate(function(){var d=today();[1,2].forEach(function(s){addRow({type:'antrenament',date:d,day:'MARTI',exercise:'Test C',set:s,reps:6,kg:70,note:''});});});
  await page.evaluate(function(){restoreSnapshot(todayISO());});
  await page.waitForTimeout(400);
  var sheet=await page.evaluate(function(){var s=document.getElementById('aziSheet');return s?s.innerText:'';});
  assert(/2 seturi/.test(sheet),'foaia spune că cele două seturi notate după copie se pierd',sheet);
  await Promise.all([page.waitForNavigation({timeout:15000}),page.evaluate(function(){restoreSnapshotDo(todayISO());})]);
  await ready(page);
  assert((await todayRows())===0,'după întoarcere, seturile de după copie nu mai sunt în jurnal',await todayRows());
  var b2=await snapOf('inainte');
  assert(b2&&b2.why==='copie','ce era înainte e păstrat în „Înainte de ultima schimbare"',b2);
  await Promise.all([page.waitForNavigation({timeout:15000}),page.evaluate(function(){restoreSnapshotDo('inainte');})]);
  await ready(page);
  assert((await todayRows())===2,'și te poți întoarce la el: cele două seturi revin',await todayRows());
  var snaps=await page.evaluate(function(){return snapGetAll().then(function(a){return a.map(function(s){return s.date;});});});
  assert(snaps.indexOf(await page.evaluate(function(){return todayISO();}))>=0,'copia zilei rămâne neatinsă',snaps);

  section('Rotația păstrează „Înainte de ultima schimbare"');
  await page.evaluate(function(){
    var p=[];for(var i=1;i<=9;i++){var d=new Date(Date.now()-i*86400000);var iso=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');p.push(snapSave(iso));}
    return Promise.all(p).then(function(){return snapDb();}).then(function(db){return new Promise(function(r){var tx=db.transaction('snaps','readwrite');tx.objectStore('snaps').delete(todayISO());tx.oncomplete=r;});});
  });
  await page.evaluate(function(){maybeAutoSnapshot();});await page.waitForTimeout(800);
  var all=await page.evaluate(function(){return snapGetAll().then(function(a){return a.map(function(s){return s.date;});});});
  assert(all.indexOf('inainte')>=0&&all.filter(function(d){return /^\d{4}-/.test(d);}).length===7,'rămân 7 copii zilnice și „Înainte de ultima schimbare"',all);

  await ctx.close();
  await browser.close();srv.close();
  assert(!errors.length,'fără erori în pagină',errors);
  console.log('\n'+pass+' trecute, '+fail+' FAIL');
  process.exit(fail?1:0);
})().catch(function(e){console.error(e);process.exit(1);});
