// Verificările v219, prima impresie (ownerul, 23 dec 2026: „Da toate” la „iconița, ecranul de pornire și primii pași în același stil, cu un
// deal gol și primul copac care apare după prima săptămână”). Ce se păzește:
//   - la pornire se vede dealul în culoarea aleasă, nu o pagină goală; pleacă singur, nu apare la reîncărcările dinăuntru;
//   - omul nou nu mai vede nicio clipă ecranul Azi înainte de „Bun venit”;
//   - prima pornire: deal gol (niciun copac), soarele urcă la fiecare răspuns, nimic nu acoperă întrebările, de la 320×568;
//   - întrebările deschise din Plan rămân fără deal; primul antrenament: copacul se arată pe Azi, o singură dată, cu regula lui;
//   - cu „mișcare redusă” nu pornește nimic; iconițele au mărimile din manifest.
//   node test-prima-impresie.js        (Playwright cu Chromium; SHOTS=dosar salvează și capturi)
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările nu au rulat.');process.exit(1);}
var ROOT=__dirname,pass=0,fail=0,SHOTS=process.env.SHOTS||'';
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
(async function(){
  var browser=await pw.chromium.launch();
  async function open(o){
    o=o||{};
    var ctx=await browser.newContext({viewport:{width:o.w||375,height:o.h||740},locale:'ro-RO',timezoneId:'Europe/Bucharest',isMobile:true,hasTouch:true,reducedMotion:o.reduce?'reduce':'no-preference'});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    await ctx.addInitScript(function(a){
      if(!localStorage.getItem('pus')){localStorage.setItem('pus','1');Object.keys(a).forEach(function(k){localStorage.setItem(k,a[k]);});}
      // ce vede omul la fiecare schimbare a ferestrelor: pornirea, prima pornire
      window.vaz=[];document.addEventListener('DOMContentLoaded',function(){
        var b=document.getElementById('boot'),f=function(){var o=document.getElementById('onboarding'),x=document.getElementById('boot');window.vaz.push([!!x&&!x.classList.contains('bye'),o.classList.contains('show')]);};
        window.bootLa=b?{svg:!!b.querySelector('svg'),c:(function(){var f=[].map.call(b.querySelectorAll('[fill]'),function(e){return e.getAttribute('fill').toLowerCase();}),s=[].map.call(b.querySelectorAll('stop'),function(e){return e.getAttribute('stop-color').toLowerCase();});return [s[0],s[3]].concat(f.slice(1),s[1],s[2]);})(),h:b.getBoundingClientRect().height}:null;
        if(b)new MutationObserver(f).observe(b,{attributes:true});
      });
    },Object.assign({app_lang:o.lang||'ro',app_mode:o.dark?'dark':'light',installHintDismissed:'1'},o.ls||{}));
    var page=await ctx.newPage();page.errs=[];page.on('pageerror',function(e){page.errs.push(e.message);});
    await page.clock.install({time:new Date('2026-12-23T18:00:00+02:00')});
    await page.goto('http://app.local/index.html');
    page.shot=async function(n){if(SHOTS){fs.mkdirSync(SHOTS,{recursive:true});await page.screenshot({path:path.join(SHOTS,n+'.png')});}};
    page.gata=async function(){assert(!page.errs.length,'fără erori',page.errs);await ctx.close();};
    return page;
  }
  var OM={legacy_program:'1',onboarding_done:'1'};
  // ── 1. Pornirea ──
  var p=await open();
  var a=await p.evaluate(function(){return bootLa;});
  assert(a&&a.svg&&a.h===740&&a.c.length===8,'la prima pornire se vede dealul, pe tot ecranul',a);
  await p.clock.runFor(1000);
  a=await p.evaluate(function(){return {v:vaz,boot:!!document.getElementById('boot'),ob:document.getElementById('onboarding').classList.contains('show')};});
  assert(a.v.length&&a.v[0][1]===true&&!a.boot&&a.ob,'dealul pleacă abia când „Bun venit” e pe ecran: ecranul Azi nu se vede',a);
  await p.reload();assert(await p.evaluate(function(){return bootLa===null&&!document.getElementById('boot');}),'la o reîncărcare din aplicație nu mai apare');
  await p.gata();
  p=await open({ls:OM});await p.clock.runFor(1000);
  a=await p.evaluate(function(){var s=JSON.parse(localStorage.getItem('boot_sky'));return {b:!!document.getElementById('boot'),ob:document.getElementById('onboarding').classList.contains('show'),l:s.l.length,d:s.d.length,first:bootLa.c,s:s.l.map(function(x){return x.toLowerCase();}),bk:BACKUP_KEYS.indexOf('boot_sky')};});
  assert(!a.b&&!a.ob&&a.l===8&&a.d===8&&a.bk<0,'cine are deja aplicația: fără întrebări; culorile pornirii ținute minte doar pe telefon',a);
  assert(JSON.stringify(a.first)===JSON.stringify(a.s),'culorile puse de la început sunt chiar cele din desen (Bleumarin)',a);
  a=await p.evaluate(function(){setTheme('padure');var s=JSON.parse(localStorage.getItem('boot_sky')).l;sessionStorage.clear();return s.map(function(x){return x.toLowerCase();});});
  await p.reload();assert(JSON.stringify(await p.evaluate(function(){return bootLa&&bootLa.c;}))===JSON.stringify(a),'altă culoare aleasă → pornirea în culoarea ei');
  await p.evaluate(function(){localStorage.setItem('boot_sky','{"l":["<b>",1]}');sessionStorage.clear();});
  await p.reload();a=await p.evaluate(function(){return bootLa&&bootLa.c;});assert(a&&a.length===8&&a[0]==='#dbe1ec','o cheie stricată → culorile obișnuite',a);
  await p.gata();
  p=await open({dark:true,ls:OM});a=await p.evaluate(function(){return {c:bootLa.c,d:JSON.parse(localStorage.getItem('boot_sky')).d.map(function(x){return x.toLowerCase();})};});
  assert(JSON.stringify(a.c)===JSON.stringify(a.d),'închis: culorile închise din prima clipă',a);await p.gata();

  // ── 2. Primii pași, pe fiecare mărime ──
  var MAR=[[320,568],[360,640],[360,740],[375,740],[412,915]];
  for(var i=0;i<MAR.length;i++)for(var L=0;L<2;L++){
    var lang=L?'en':'ro',n=lang+' '+MAR[i].join('×');p=await open({w:MAR[i][0],h:MAR[i][1],lang:lang,dark:!!(i%2)});await p.clock.runFor(1500);
    var st=function(){return p.evaluate(function(){
      var ld=document.getElementById('obLand'),w=document.getElementById('wizardContent').getBoundingClientRect(),r=ld.getBoundingClientRect(),cs=getComputedStyle(ld),de=document.querySelector('.ob-deal'),bt=document.querySelector('#wizardContent .rb-primary');
      var y=74+parseFloat(cs.getPropertyValue('--sy')),x=parseFloat(cs.getPropertyValue('--sx')),k=ld.querySelector('svg').clientWidth/390;
      return {sus:Math.round(r.top-w.bottom),jos:Math.round(r.bottom-Math.max(innerHeight,document.querySelector('.onboarding-card').getBoundingClientRect().bottom)),h:Math.round(r.height),mic:ld.classList.contains('mic'),x:x,y:y,taiat:!ld.classList.contains('mic')&&r.height>150&&(130-y+20)*k>r.height,copaci:ld.querySelectorAll('.pz-t').length,go:[].map.call(ld.querySelectorAll('.pz-go'),function(g){return g.getAttribute('data-go');}).join(),
        lat:document.documentElement.scrollWidth-innerWidth,deal:!!de&&!de.hidden,btn:bt?bt.getBoundingClientRect().bottom<=innerHeight:null,txt:document.getElementById('wizardContent').textContent};});};
    var pasi=[],s=await st();pasi.push(s);await p.shot('ob-'+n+'-0');
    assert(s.btn,n+': „Începem” se vede fără derulare',s);assert(s.copaci===0&&s.go==='pasari',n+': dealul e gol, trec doar păsări',s);
    assert(s.deal===(s.h>=150),n+': despre deal se vorbește doar când se vede',s);
    if(L)assert(!/[ăâîșț]/i.test(s.txt),n+': „Bun venit” întreg în engleză',s.txt);
    var F=['obNext()',"obSet('goal','fit')","obSet('gear','gym');obNext()","obSet('exp','incepator')",'obNext()'];
    for(var f=0;f<F.length;f++){await p.evaluate(F[f]);s=await st();pasi.push(s);if(f===0)await p.shot('ob-'+n+'-1');}
    pasi.forEach(function(q,j){assert(q.sus>=0&&q.jos===0&&q.lat<=0,n+', pasul '+j+': dealul stă jos, sub întrebare, și nu iese din ecran',q);assert(!q.taiat,n+', pasul '+j+': soarele e în partea de cer care se vede',q);assert(q.mic===(q.h<56),n+', pasul '+j+': ascuns doar când n-are loc',q);});
    assert(pasi.every(function(q,j){return !j||q.x>pasi[j-1].x;})&&pasi[3].y<pasi[0].y,n+': soarele înaintează la fiecare răspuns',pasi.map(function(q){return [q.x,q.y];}));
    await p.evaluate("obNext();obSet('time',0)");await p.clock.runFor(1500);s=await st();assert(s.lat<=0&&/Gata\.|Done\./.test(s.txt),n+': „Planul tău”');
    await p.evaluate('obBack()');s=await st();assert(s.x===pasi[1].x,n+': înapoi la întrebări, soarele se întoarce',[s.x,pasi[1].x]);
    await p.gata();
  }
  // conturul de focus al ferestrei nu se mai vede ca o linie sub întrebare
  p=await open();await p.clock.runFor(1500);assert(await p.evaluate(function(){var c=document.querySelector('.onboarding-card');c.focus();return getComputedStyle(c).outlineStyle;})==='none','fără linie albastră sub întrebări');await p.gata();
  // din Plan: întrebările rămân cum erau
  p=await open({ls:OM});await p.clock.runFor(1000);
  a=await p.evaluate(function(){obOpen('plan');var l=document.getElementById('obLand');return {h:l.hidden,g:l.innerHTML,f:document.getElementById('onboarding').classList.contains('ob-first'),x:!!document.querySelector('#onboarding .sh-x')};});
  assert(a.h&&!a.g&&!a.f&&a.x,'întrebările din Plan: fără deal, cu ×',a);await p.gata();
  // mișcare redusă
  p=await open({reduce:true});await p.clock.runFor(1500);a=await p.evaluate(function(){return {n:document.getAnimations().filter(function(x){return x.playState==='running'&&x.effect.getTiming().duration>50;}).length,o:!!document.querySelector('#obLand .sky-orb')};});
  assert(a.n===0&&a.o,'„mișcare redusă”: soarele e la locul lui, nimic nu se mișcă',a);await p.gata();

  // ── 3. Primul copac ──
  p=await open();await p.clock.runFor(1000);
  await p.evaluate("obNext();obSet('goal','fit');obSet('gear','home_min');obNext();obKit('gantere');obKit('banca');obNext();obNext();obNext();obSet('exp','incepator');obSet('time',0);window.vechi=1;obDone();");
  await p.waitForFunction(function(){return !window.vechi&&typeof openSession==='function'&&(curTabName==='lista'||curTabName==='azi')&&document.querySelector('#azi-content .rb-say');});
  assert(await p.evaluate(function(){return !!bootLa;}),'după „Încep” se vede iar dealul, apoi antrenamentul de azi sau Azi (v228)');await p.clock.runFor(1000);
  a=await p.evaluate(function(){showTab('azi');return {c:document.querySelectorAll('#azi-content .pz-t').length,n:!!document.querySelector('.pz-c1')};});
  assert(a.c===0&&!a.n,'înainte de primul antrenament: niciun copac, nicio promisiune',a);
  // v224: înainte de primul antrenament, o singură dată, ce e un set și încălzirea
  await p.evaluate(function(){showTab('lista');openSession(0);document.querySelector('#aziSheet.show .rb-primary').click();});
  for(var g=0;g<90;g++){
    s=await p.evaluate(function(){var l=sessList();return {rest:sessResting(),rir:!!rirPromptEx,left:l.reduce(function(n,e,i){return n+Math.max(0,effectiveSets(e,i)-exDoneCount(e,i));},0)};});
    if(s.rir)await p.evaluate(function(){saveRIR(2);});else if(!s.left)break;else if(s.rest)await p.evaluate(function(){sessRestGo();});
    else{await p.clock.fastForward(60000);await p.evaluate(function(){var c=sessCtx();if(!(parseFloat(c.v.kg)>0))sessInput('kg',10);sessSave(true);});}
  }
  await p.clock.runFor(4000);
  a=await p.evaluate(function(){window.mv=0;var f=Element.prototype.animate;Element.prototype.animate=function(){if((this.getAttribute('class')||'').indexOf('pz-t')===0)mv++;return f.apply(this,arguments);};
    var fin=!!document.querySelector('.ins-fin');showTab('azi');var r={fin:fin,c:document.querySelectorAll('#azi-content .pz-t').length,n:!!document.querySelector('.pz-c1'),mv:mv};renderToday();r.n2=!!document.querySelector('.pz-c1');return r;});
  assert(a.fin&&a.c===1&&a.n&&a.mv>=1&&a.n2,'primul antrenament: finalul e al insignei, copacul crește pe Azi, cu regula lui',a);await p.shot('primul-copac');
  await p.clock.fastForward(3000);a=await p.evaluate(function(){mv=0;renderToday();return mv;});assert(a===0,'copacul crește o singură dată',a);
  await p.clock.setSystemTime(new Date('2026-12-25T10:00:00+02:00'));await p.reload();await p.clock.runFor(800);
  a=await p.evaluate(function(){showTab('azi');return {c:document.querySelectorAll('#azi-content .pz-t').length,n:!!document.querySelector('.pz-c1')};});
  assert(a.c===1&&!a.n,'a doua zi: copacul rămâne, propoziția nu',a);
  await p.gata();

  // ── 4. Iconițele ──
  var dim=function(f){var b=fs.readFileSync(path.join(ROOT,f));return b.readUInt32BE(16)+'x'+b.readUInt32BE(20);},M=JSON.parse(fs.readFileSync(path.join(ROOT,'manifest.json'),'utf8'));
  M.icons.forEach(function(ic){assert(dim(ic.src)===ic.sizes,'iconița '+ic.src+' are mărimea din manifest',dim(ic.src));});
  assert(M.icons.some(function(x){return x.purpose==='maskable'&&x.sizes==='512x512';}),'iconița pentru Android (maskable)');
  ['index.html','sw.js','manifest.json'].forEach(function(f){
    var L=(fs.readFileSync(path.join(ROOT,f),'utf8').match(/icons\/[\w-]+\.png/g)||[]).filter(function(x){return !fs.existsSync(path.join(ROOT,x));});
    assert(!L.length,f+': toate iconițele numite există',L);});
  await browser.close();
  console.log('\n'+pass+' PASS, '+fail+' FAIL');process.exit(fail?1:0);
})();
