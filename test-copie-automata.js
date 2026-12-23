// Verificările v216, copia automată în fișierul ales (ideea ownerului, 23 dec 2026: „când dau salvare să selectez fișierul și apoi
// noi să continuăm să salvăm tot în același loc”):
//   - alegi o dată fișierul, apoi aplicația scrie singură în el copia întreagă (jurnalul, programul, setările);
//   - după ce scrie, recitește de mai multe ori (pe Android prima citire poate da fișierul de dinainte);
//   - când browserul cere din nou voie, nu scrie; rândul „Salvez și copia” apare la finalul antrenamentului și o atingere ajunge;
//   - PAZA: un telefon gol nu scrie niciodată peste o copie plină; ce e în fișier și nu e pe telefon nu se pierde fără întrebare;
//     un fișier străin nu se atinge; „Iau totul de la capăt” lasă fișierul neschimbat;
//   - pe calculator, „Sincronizare cu un fișier” păstrează programul, setările și pozele din fișier; pe iPhone nu apare nimic nou.
// Fișierele sunt simulate cu cele private ale browserului (OPFS), cu voia și citirile întârziate puse de test.
//   node test-copie-automata.js        (are nevoie de Playwright cu Chromium; SHOTS=dosar salvează capturi; ~20 s)
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările nu au rulat.');process.exit(1);}
var ROOT=__dirname,SHOTS=process.env.SHOTS||'',pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
function section(t){console.log('▸ '+t);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var RO_WORDS=/[ăâîșț]|\b(copia|fișier|telefon|alege|salvez|scrie|browserul cere)\b/i;

// Ce pune testul în pagină: ferestrele de alegere, voia (sessionStorage t_perm) și citirile vechi (t_stale = câte)
function fake(){
  if(sessionStorage.getItem('t_noapi')){delete window.showSaveFilePicker;delete window.showOpenFilePicker;window.showSaveFilePicker=undefined;window.showOpenFilePicker=undefined;return;}
  function pick(){return navigator.storage.getDirectory().then(function(d){return d.getFileHandle(sessionStorage.getItem('t_file')||'fitness-jurnal.json',{create:true});});}
  window.showSaveFilePicker=function(){return pick();};
  window.showOpenFilePicker=function(){return pick().then(function(h){return [h];});};
  var P=window.FileSystemFileHandle&&FileSystemFileHandle.prototype;if(!P)return;
  P.queryPermission=function(){return Promise.resolve(sessionStorage.getItem('t_perm')||'granted');};
  P.requestPermission=function(){window.__asked=(window.__asked||0)+1;sessionStorage.setItem('t_perm','granted');return Promise.resolve('granted');};
  var gf=P.getFile,cw=P.createWritable;
  P.getFile=function(){
    if(sessionStorage.getItem('t_gone'))return Promise.reject(new DOMException('x','NotFoundError'));
    var n=+sessionStorage.getItem('t_stale')||0;
    if(window.__wrote&&n>0){sessionStorage.setItem('t_stale',n-1);return Promise.resolve(new File([window.__old||''],'x'));}
    return gf.call(this);
  };
  P.createWritable=function(){var me=this;return gf.call(me).then(function(f){return f.text();}).then(function(t){window.__old=t;window.__wrote=(window.__wrote||0)+1;return cw.call(me);});};
}

(async function(){
  var browser=await pw.chromium.launch();
  // o.rows: 'plin' (jurnal vechi + antrenamentul de azi făcut) | 'gol'; o.desk: calculator; o.noapi: fără alegerea fișierelor
  async function open(o){
    o=o||{};
    var ctx=await browser.newContext(o.desk?{viewport:{width:1100,height:850},locale:'ro-RO',timezoneId:'Europe/Bucharest'}
      :{viewport:{width:o.w||375,height:o.h||812},locale:'ro-RO',timezoneId:'Europe/Bucharest',isMobile:true,hasTouch:true,deviceScaleFactor:SHOTS?2:1});
    await ctx.addInitScript(fake);
    await ctx.route('https://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f)||p==='sw.js')return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!https:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage(),errors=[];
    page.on('pageerror',function(e){errors.push(e.message);});
    await page.goto('https://app.local/index.html');
    await page.evaluate(function(a){
      if(a.noapi)sessionStorage.setItem('t_noapi','1');
      localStorage.clear();
      var P={sex:'M',age:35,height:180,weight:83,experience:'intermediar',equipment:'home_min',hasBara:false,days:3,goal:'fit',morningRoutine:true,name:'Test',bodySet:1};
      var L={onboarding_done:'1',installHintDismissed:'1',app_lang:a.lang||'ro',app_mode:a.mode||'light',kp_used:'1',ask_rate:'0',user_profile:JSON.stringify(P),custom_program:JSON.stringify(ProgramGenerator.generateProgram(P)),training_days:JSON.stringify({days:[0,1,2,3,4,5,6]}),workout_time:'30'};
      for(var k in L)localStorage.setItem(k,L[k]);
      if(a.rows==='gol')return;
      var st={version:1,rows:[]},t=Date.now()-20*864e5;
      for(var i=0;i<10;i++)for(var s=1;s<=3;s++){t+=60000;var d=new Date(Date.now()-(20-i)*864e5);
        st.rows.push({type:'antrenament',date:('0'+d.getDate()).slice(-2)+'.'+('0'+(d.getMonth()+1)).slice(-2)+'.'+d.getFullYear(),day:'LUNI',exercise:'Goblet squat',set:s,reps:10,kg:16,note:'',ts:t,sts:t});}
      localStorage.setItem('fitness_jurnal_v1',JSON.stringify(st));
    },{rows:o.rows,lang:o.lang,mode:o.mode,noapi:o.noapi});
    await boot(page);
    return {ctx:ctx,page:page,errors:errors};
  }
  async function boot(page){
    await page.reload();
    await page.waitForFunction(function(){return typeof sessList==='function'&&typeof acSt==='object'&&curTabName==='azi';});
    await page.evaluate(function(){AC_WAIT=60;AC_READS=[0,40,60,80,100,120,140];return document.fonts.ready;});
    await page.waitForTimeout(250);
  }
  // citește fișierul adevărat, fără întârzierile și „dispariția” simulate
  var file=function(page,name){return page.evaluate(function(n){
    var g=sessionStorage.getItem('t_gone'),w=window.__wrote;sessionStorage.removeItem('t_gone');window.__wrote=0;
    return navigator.storage.getDirectory().then(function(d){return d.getFileHandle(n||'fitness-jurnal.json');}).then(function(h){return h.getFile();}).then(function(f){return f.text();}).catch(function(){return null;})
      .then(function(t){window.__wrote=w;if(g)sessionStorage.setItem('t_gone',g);return t;});
  },name);};
  var put=function(page,txt,name){return page.evaluate(function(a){return navigator.storage.getDirectory().then(function(d){return d.getFileHandle(a.n||'fitness-jurnal.json',{create:true});}).then(function(h){return h.createWritable();}).then(function(w){return w.write(a.t).then(function(){return w.close();});}).then(function(){window.__wrote=0;});},{t:txt,n:name});};
  // face ceva care reîncarcă aplicația și așteaptă pagina nouă
  var reloads=async function(page,act){
    await page.evaluate(function(){window.__veche=1;});await act();
    await page.waitForFunction(function(){return !window.__veche&&typeof sessList==='function'&&curTabName==='azi';},null,{timeout:15000});await page.waitForTimeout(200);
  };
  var idle=function(page){return page.waitForFunction(function(){return !acSt.busy&&!acSt.t;},null,{timeout:8000});};
  var box=function(page){return page.evaluate(function(){var b=document.getElementById('acBox');return b&&!b.hidden&&b.offsetHeight?b.innerText.replace(/\s+/g,' '):'';});};
  var sheet=function(page){return page.evaluate(function(){var s=document.getElementById('aziSheet');return s.classList.contains('show')?s.innerText.replace(/\s+/g,' '):'';});};
  var rows=function(page){return page.evaluate(function(){return loadStore().rows.length;});};
  var shot=async function(page,n){if(SHOTS){fs.mkdirSync(SHOTS,{recursive:true});await page.waitForTimeout(350);await page.screenshot({path:path.join(SHOTS,n+'.png')});}};
  var addOne=function(page,ex){return page.evaluate(function(e){addRow({type:'antrenament',date:'02.12.2026',day:'MIERCURI',exercise:e,set:1,reps:9,kg:20,note:''});},ex);} // o zi trecută: azi ar însemna „în antrenament”;
  var link=async function(page){await page.evaluate(function(){setOpen('copie');});await page.click('#acBox .rb-primary');await page.waitForFunction(function(){return acSt.h&&!acSt.busy&&(acCfg().last||acSt.ask);});};
  // Tot antrenamentul de azi, făcut
  var finish=function(page){return page.evaluate(function(){var day=schedule[getEffectiveDayIdx()].day;sessList().forEach(function(e,i){for(var s=1,n=effectiveSets(e,i);s<=n;s++)addRow({type:'antrenament',date:today(),day:day,exercise:e.name,set:s,reps:10,kg:10,note:'',sts:Date.now()});});});};
  var done=async function(p){try{assert(!p.errors.length,'fără erori JavaScript',p.errors);}finally{await p.ctx.close();}};

  async function flux(){
    section('Aleg o dată, apoi se scrie singură');
    var o=await open(),p=o.page;
    await p.evaluate(function(){setOpen('copie');});
    var t=await box(p);
    assert(/Aleg unde se salvează/.test(t)&&/alege Drive/.test(t),'Setări → Copie de siguranță: alegerea fișierului, cu explicația pentru Drive',t);
    assert(await p.evaluate(function(){return [].filter.call(document.querySelectorAll('#setCopie .rb-primary'),function(b){return b.offsetHeight;}).length;})===1,'un singur buton plin pe ecran');
    await shot(p,'1-aleg');
    await p.evaluate(function(){sessionStorage.setItem('t_stale','3');});
    await link(p);
    var f=JSON.parse(await file(p));
    assert(f.rows.length===30&&f.settings&&f.settings.custom_program&&f.settings.user_profile,'fișierul are jurnalul, programul și profilul',{n:f.rows.length});
    assert(await p.evaluate(function(){return acSt.err===''&&!acDirty();}),'primele trei citiri vechi nu înseamnă greșeală: recitește și confirmă');
    assert(/azi$/.test(await p.evaluate(function(){return setBkTxt();})),'copia automată contează ca ultima copie');
    t=await box(p);assert(/fitness-jurnal\.json \d\d:\d\d/.test(t)&&/Salvez acum/.test(t),'ecranul spune fișierul și ora',t);
    await shot(p,'2-legat');
    await addOne(p,'Test nou');await p.waitForTimeout(100);await idle(p);
    f=JSON.parse(await file(p));assert(f.rows.length===31,'un set nou ajunge singur în fișier',f.rows.length);
    // ștergerea unui set nu întreabă nimic
    await p.evaluate(function(){var s=loadStore();s.rows=s.rows.filter(function(r){var m=r.exercise==='Test nou';if(m)markDeleted(s,r);return !m;});saveStore(s);});
    await p.waitForTimeout(100);await idle(p);
    f=JSON.parse(await file(p));assert(f.rows.length===30&&!(await p.evaluate(function(){return !!acSt.ask;})),'un set șters pleacă și din copie, fără întrebări',f.rows.length);
    // o setare schimbată
    await p.evaluate(function(){localStorage.setItem('scale_days','[2]');acTick();});await p.waitForTimeout(100);await idle(p);
    f=JSON.parse(await file(p));assert(f.settings.scale_days==='[2]','și o setare schimbată ajunge în copie');
    // în antrenament: cel mult o dată la 10 minute
    var due=await p.evaluate(function(){var h=updHold;updHold=function(){return true;};var dy=schedule[getEffectiveDayIdx()].day;addRow({type:'antrenament',date:today(),day:dy,exercise:'În antrenament',set:1,reps:9,kg:20,note:''});var d=acSt.due-Date.now(),d1;addRow({type:'antrenament',date:today(),day:dy,exercise:'În antrenament',set:2,reps:9,kg:20,note:''});d1=acSt.due-Date.now();updHold=h;clearTimeout(acSt.t);acSt.t=null;return [d,d1];});
    assert(due[0]>8*60000&&due[0]<=10*60000+100&&due[1]<=due[0],'în antrenament scrie cel mult o dată la 10 minute, iar termenul nu se tot amână',due);
    // redeschidere cu voia păstrată: scrie ce a rămas
    await boot(p);await p.waitForFunction(function(){return acSt.h&&!acDirty();},null,{timeout:9000});
    f=JSON.parse(await file(p));assert(f.rows.length===32,'la redeschidere scrie singură ce a rămas nescris',f.rows.length);

    section('Browserul cere din nou voie');
    await p.evaluate(function(){sessionStorage.setItem('t_perm','prompt');});
    await boot(p);await finish(p);var before=await file(p);
    await p.waitForTimeout(400);
    assert((await file(p))===before,'fără voie nu scrie nimic');
    assert(!(await p.evaluate(function(){return window.__asked||0;})),'nu cere voie singură, fără atingerea omului');
    assert(!(await p.evaluate(function(){return document.getElementById('azi-content').innerText.indexOf('Copia automată')>=0;})),'pe Azi nu apare nimic cât copia e proaspătă');
    await boot(p);await p.evaluate(function(){showTab('lista');});
    var dt=await p.evaluate(function(){var d=document.getElementById('acDone');return d?d.innerText.replace(/\s+/g,' '):'(nu e ecranul de final)';});
    assert(/Salvez și copia/.test(dt),'la finalul antrenamentului apare rândul „Salvez și copia”',dt);
    await shot(p,'3-final');
    if(/Salvez/.test(dt)){
      await p.click('#acDone button');await p.waitForFunction(function(){return acSt.perm==='granted'&&!acSt.busy&&!acDirty();},null,{timeout:8000});
      f=JSON.parse(await file(p));assert(f.rows.length===await rows(p),'o atingere: voia e dată și copia e scrisă',f.rows.length);
      assert((await p.evaluate(function(){return document.getElementById('acDone').innerText;}))==='','după salvare rândul dispare');
    }
    // rămasă în urmă de două zile: la „Țin minte”
    await p.evaluate(function(){sessionStorage.setItem('t_perm','prompt');var c=acCfg();c.last-=3*864e5;c.d='x';acSave(c);});
    await boot(p);
    assert(await p.evaluate(function(){var m=acMemItem();return !!m&&/voie/.test(m.b);}),'după două zile fără copie, rândul e și la „Țin minte”');
    await p.evaluate(function(){setOpen('copie');});assert(/Dau voie și salvez/.test(await box(p)),'în Setări: „Dau voie și salvez”');await shot(p,'4-voie');
    await done(o);
  }

  async function telefonNou(){
    section('Telefon nou, telefon gol');
    var o=await open(),p=o.page;await link(p);var full=await file(p);await done(o);
    o=await open({rows:'gol'});p=o.page;await put(p,full);
    await p.evaluate(function(){setOpen('copie');});
    await p.click('#acBox .rb-textbtn');await p.waitForFunction(function(){return document.getElementById('aziSheet').classList.contains('show');});
    var t=await sheet(p);
    assert(/are 30 de seturi/.test(t)&&/Le aduc pe telefonul ăsta/.test(t)&&!/Scriu peste/.test(t),'telefonul gol: spune ce e în fișier și nu oferă să scrie peste',t);
    assert((await file(p))===full,'fișierul e neatins');await shot(p,'5-telefon-nou');
    await reloads(p,function(){return p.click('#aziSheet .rb-primary');});
    await p.waitForFunction(function(){return typeof sessList==='function'&&loadStore().rows.length===30;});
    assert((await rows(p))===30,'jurnalul a venit pe telefonul nou');
    await p.waitForFunction(function(){return acSt.h&&!acDirty()&&!acSt.busy;},null,{timeout:20000});
    assert(!(await p.evaluate(function(){return !!acSt.ask;})),'și copia merge mai departe în același fișier, fără altă întrebare');

    section('Jurnalul pierdut de pe telefon nu strică fișierul');
    var good=await file(p);
    await p.evaluate(function(){localStorage.setItem(STORAGE_KEY,'{stricat');_storeObj=null;});
    await p.evaluate(function(){loadStore();});await addOne(p,'După pierdere');await p.waitForTimeout(150);await idle(p);
    assert((await file(p))===good,'jurnal pierdut + un set nou: copia bună rămâne neatinsă');
    assert(await p.evaluate(function(){return acSt.ask&&acSt.ask.why==='lipsa';}),'și întreabă ce faci',await p.evaluate(function(){return acSt.ask&&acSt.ask.why;}));
    await p.evaluate(function(){acAskSheet();});t=await sheet(p);assert(/Le adaug pe telefon/.test(t),'oferă să le adauge pe telefon',t);await shot(p,'6-lipsa');
    await reloads(p,function(){return p.click('#aziSheet .rb-primary');});
    await p.waitForFunction(function(){return typeof sessList==='function';});
    assert((await rows(p))===31,'după „Le adaug pe telefon” sunt și cele vechi, și cel nou',await rows(p));

    section('„Iau totul de la capăt”');
    await p.waitForFunction(function(){return acSt.h&&!acDirty()&&!acSt.busy;},null,{timeout:20000});good=await file(p);
    await reloads(p,function(){return p.evaluate(function(){resetAllDo();});});
    await p.waitForFunction(function(){return typeof sessList==='function';});await p.waitForTimeout(500);
    assert((await rows(p))===0&&(await file(p))===good,'jurnalul e gol, fișierul a rămas cum era');
    assert(await p.evaluate(function(){return !acSt.h&&!localStorage.getItem('auto_copy');}),'copia automată e oprită');
    await done(o);
  }

  async function altele(){
    section('Alt telefon, fișier străin, fișier dispărut');
    var o=await open(),p=o.page;await link(p);
    var f=JSON.parse(await file(p));f.rows.push({type:'antrenament',date:'01.12.2026',day:'MARȚI',exercise:'De pe alt telefon',set:1,reps:8,kg:30,note:'',ts:Date.now()});
    var theirs=JSON.stringify(f);await put(p,theirs);
    await addOne(p,'Al meu');await p.waitForTimeout(100);await idle(p);
    assert((await file(p))===theirs&&await p.evaluate(function(){return acSt.ask&&acSt.ask.sets===1;}),'un singur set de pe alt telefon oprește scrierea și întreabă');
    await p.evaluate(function(){acAskSheet();});var t=await sheet(p);assert(/are 1 set care nu e pe telefon/.test(t),'la singular',t);
    await p.evaluate(function(){acOver();});await p.waitForTimeout(100);
    await p.evaluate(function(){appAskEnd(1);});await p.waitForFunction(function(){return !acSt.busy&&!acSt.ask;});
    f=JSON.parse(await file(p));assert(f.rows.length===31&&!f.rows.some(function(r){return r.exercise==='De pe alt telefon';}),'„Scriu peste”, după întrebare, scrie ce e pe telefon');
    // fișier străin
    await put(p,'{"altceva":1}','strain.json');await p.evaluate(function(){sessionStorage.setItem('t_file','strain.json');setOpen('copie');acOpen();});
    await p.waitForFunction(function(){return document.getElementById('askDlg').classList.contains('show');});
    assert((await file(p,'strain.json'))==='{"altceva":1}'&&await p.evaluate(function(){return acSt.h.name==='fitness-jurnal.json';}),'un fișier străin nu se atinge, iar cel vechi rămâne ales');
    await p.evaluate(function(){appAskEnd(0);sessionStorage.setItem('t_gone','1');});
    await addOne(p,'Fără fișier');await p.waitForTimeout(100);await idle(p);
    await p.evaluate(function(){setOpen('copie');});
    assert(/Nu mai găsesc fișierul/.test(await box(p)),'fișierul dispărut: spune și oferă să alegi din nou',await box(p));
    await p.evaluate(function(){acStop(true);});await p.waitForFunction(function(){return !acSt.h;});await p.waitForTimeout(100);
    assert(/Aleg unde se salvează/.test(await box(p)),'„Opresc” te întoarce la început');
    await done(o);
  }

  async function calculator(){
    section('Pe calculator și fără alegerea fișierelor');
    var o=await open({desk:true}),p=o.page;
    await put(p,JSON.stringify({version:1,rows:[],settings:{custom_program:'{"de":"pe telefon"}'},photos:[{dateISO:'2026-12-01'}]}));
    await p.evaluate(function(){setOpen('copie');});assert((await box(p))==='','pe calculator rămâne „Sincronizare cu un fișier”, fără a doua variantă');
    await p.evaluate(function(){fsaPick();});await p.waitForFunction(function(){return fsaState.lastSync;});
    var f=JSON.parse(await file(p));
    assert(f.rows.length===30&&f.settings.custom_program==='{"de":"pe telefon"}'&&f.photos.length===1,'sincronizarea păstrează programul, setările și pozele din fișierul telefonului');
    await done(o);
    o=await open({noapi:true});p=o.page;await p.evaluate(function(){setOpen('copie');});
    assert((await box(p))===''&&await p.evaluate(function(){return document.getElementById('bkManual').className==='rb-primary c';}),'fără alegerea fișierelor (iPhone): ecranul e cel de dinainte');
    await done(o);
  }

  async function aspect(w,lang,mode){
    var o=await open({w:w,h:640,lang:lang,mode:mode}),p=o.page,seen=[],bad=[];
    var look=async function(n,sel){
      await p.waitForTimeout(120);
      var r=await p.evaluate(function(s){var e=document.querySelector(s),b=e.getBoundingClientRect();return {t:e.innerText.replace(/„[^”]*\.json”|\S+\.json/g,'').replace(/\s+/g,' '),over:document.documentElement.scrollWidth>innerWidth+1||[].some.call(e.querySelectorAll('button,p,span'),function(x){var q=x.getBoundingClientRect();return q.width&&(q.right>innerWidth+1||q.left<-1||(x.tagName==='BUTTON'&&x.scrollWidth>x.clientWidth+1));}),mic:[].some.call(e.querySelectorAll('*'),function(x){return x.childElementCount===0&&x.textContent.trim()&&x.offsetHeight&&parseFloat(getComputedStyle(x).fontSize)<13;})};},sel);
      if(r.over)bad.push(n+' iese din ecran');if(r.mic)bad.push(n+' litere sub 13');
      if(lang==='en'&&RO_WORDS.test(r.t))seen.push(n+': '+r.t);
      if(mode==='dark'||lang==='en')await shot(p,[w,lang,mode,n].join('-'));
    };
    await p.evaluate(function(){setOpen('copie');});await look('aleg','#acBox');
    await link(p);await look('legat','#acBox');
    await p.evaluate(function(){setGo('main');});await look('setari','#set-content');await p.evaluate(function(){setGo('copie');});
    await p.evaluate(function(){acSt.perm='prompt';var c=acCfg();c.d='x';acSave(c);acRefresh();});await look('voie','#acBox');
    await p.evaluate(function(){acSt.err='lipsa';acRefresh();});await look('lipsa','#acBox');
    await p.evaluate(function(){acSt.perm='granted';acSt.err='net';acRefresh();});await look('net','#acBox');acSt=0;
    var asks=[{why:'gol',sets:812,other:3,last:'22.12.2026',obj:{rows:[]}},{why:'lipsa',sets:12,other:2,last:'22.12.2026',obj:{rows:[]}},{why:'putin',sets:0,other:0,last:''}];
    for(var i=0;i<asks.length;i++){await p.evaluate(function(a){acSt.ask=a;acRefresh();closeAziSheet(true);acAskSheet();},asks[i]);await look('foaia-'+asks[i].why,'#aziSheet .modal-content');if(!i)await p.evaluate(function(){closeAziSheet(true);});}
    assert(!bad.length,'încape la '+w+' px, '+lang+', '+mode,bad);assert(!seen.length,'engleza e întreagă la '+w+' px',seen);
    await done(o);
  }
  var acSt=0;

  var jobs=[flux,telefonNou,altele,calculator,function(){return aspect(320,'ro','dark');},function(){return aspect(360,'en','light');}];
  await Promise.all([0,1,2].map(async function(){while(jobs.length){var j=jobs.shift();try{await j();}catch(e){fail++;console.log('  ✗ a căzut: '+(e.stack||e).toString().slice(0,600));}}}));
  await browser.close();
  console.log('\n══════ REZULTAT: '+pass+' PASS · '+fail+' FAIL ══════');
  if(fail)process.exit(1);
})();
