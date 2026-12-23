// Verificările săptămânii din program în antrenament (v194) — rulează aplicația adevărată (index.html) într-un browser fără ecran.
// Ownerul, 8 dec 2026: (1) „la Goblet squat știe că a avut 3 seturi, acum apar 4, și nu știe cât a fost data trecută”;
// (2) „în antrenament ar trebui să zică ce săptămână ești și ce se întâmplă în săptămâna asta”; (3) „ce înseamnă ciclul 5?”.
//   node test-saptamana.js            (are nevoie de Playwright cu Chromium; SHOTS=dosar salvează capturi)
// Programul standard al ownerului, azi = marți 8.12.2026 = săptămâna 1 din ciclul 5; marțea trecută a fost săptămâna ușoară
// (3 seturi de Goblet squat, după regula de dinainte de v168), cea dinainte săptămâna 7 (5 seturi, 18 kg × 12).
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările n-au rulat.');process.exit(1);}
var ROOT=__dirname,SHOTS=process.env.SHOTS||'';
var pass=0,fail=0,fails=[];
function assert(c,msg,got){if(c){pass++;}else{fail++;fails.push(msg+(got!==undefined?'  → primit: '+JSON.stringify(got):''));console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
function section(t){console.log('\n▸ '+t);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
function ro(y,m,d){return ('0'+d).slice(-2)+'.'+('0'+m).slice(-2)+'.'+y;}
function rowsOf(list){
  var a=[];
  list.forEach(function(x){for(var s=1;s<=x[2];s++)a.push(Object.assign({type:'antrenament',date:x[0],day:'MARTI',exercise:x[1],set:s,reps:x[4],kg:x[3],note:'',ts:1},x[5]||{}));});
  return a;
}
var G='Goblet squat',R='Îndreptări românești cu gantere';
var HIST=[[ro(2026,11,17),G,4,18,11],[ro(2026,11,17),R,4,18,10],
  [ro(2026,11,24),G,5,18,12],[ro(2026,11,24),R,5,18,11],
  [ro(2026,12,1),G,3,16,10,{dl:1}],[ro(2026,12,1),R,3,16,10,{dl:1}]];

(async function(){
  var browser=await pw.chromium.launch();
  async function open(o){
    var ctx=await browser.newContext({viewport:{width:o.w||375,height:o.h||812},locale:'ro-RO'});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage();page._errors=[];
    page.on('pageerror',function(e){page._errors.push(e.message);});
    page.on('dialog',function(d){d.dismiss().catch(function(){});});
    await page.clock.install({time:new Date(o.now||'2026-12-08T19:00:00')});
    await page.goto('http://app.local/index.html');
    await page.evaluate(function(o){
      localStorage.clear();
      localStorage.setItem('legacy_program','1');localStorage.setItem('onboarding_done','1');
      localStorage.setItem('user_profile',JSON.stringify({sex:'M',age:40,height:178,weight:82,experience:'intermediar',equipment:'gantere',days:4,goal:'recomp',bodySet:1}));
      localStorage.setItem('program_cycle_start',o.anchor);localStorage.setItem('cycles_completed','4');
      localStorage.setItem('fitness_jurnal_v1',JSON.stringify({version:1,rows:o.rows}));
      localStorage.setItem('kp_used','1');localStorage.setItem('ask_rate','0');localStorage.setItem('app_lang',o.lang||'ro');
      if(o.theme)localStorage.setItem('app_mode',o.theme);
    },{anchor:'2026-04-27',rows:o.rows,lang:o.lang,theme:o.mode});
    await page.reload();
    await page.waitForFunction(function(){return typeof renderSession==='function'&&typeof exercises==='object';});
    await page.waitForTimeout(300);
    page._ctx=ctx;return page;
  }
  async function shot(page,n){if(SHOTS){fs.mkdirSync(SHOTS,{recursive:true});await page.waitForTimeout(150);await page.screenshot({path:path.join(SHOTS,n+'.png')});}}
  function txt(page,sel){return page.evaluate(function(s){var e=document.querySelector(s);return e?e.innerText.replace(/\s+/g,' ').trim():null;},sel);}

  section('Plan: ce e un ciclu, spus întreg');
  var page=await open({rows:rowsOf(HIST)});
  await page.evaluate(function(){showTab('program');});
  var cap=await txt(page,'#tab-program .rb-coach .rb-cap');
  assert(cap&&cap.indexOf('al 5-lea ciclu de 8 săptămâni')>=0,'sus în Plan scrie „al 5-lea ciclu de 8 săptămâni”',cap);
  assert(cap&&!/ciclul 5/.test(cap),'nu mai scrie doar „ciclul 5”',cap);
  var wkcap=await txt(page,'.rb-wkcap');
  assert(wkcap==='Revenire: greutățile de dinainte de săptămâna ușoară','legenda săptămânii 1 din ciclul 5',wkcap);
  var ph=await page.evaluate(function(){var o=[];for(var w=1;w<=8;w++)o.push(planPhase(w,true).join(': '));return o;});
  assert(ph.every(function(x){return !/Deload|câte una în plus|Adaugi kilograme/.test(x);}),'legenda celor 8 săptămâni spune regulile de acum (fără „Deload”, „câte una în plus”, „Adaugi kilograme” după calendar)',ph);
  await shot(page,'1-plan');

  section('Lista antrenamentului: săptămâna la vedere');
  await page.evaluate(function(){showTab('lista');});
  var wl=await txt(page,'#lista-content .rb-hdrow .rb-wklink');
  assert(wl==='Săptămâna 1 din 8','sus, lângă „Înapoi la Azi”: „Săptămâna 1 din 8” (fără rând nou)',wl);
  var nLines=await page.evaluate(function(){return document.querySelectorAll('#lista-content .rb-wkln').length;});
  assert(nLines===0,'lista nu are niciun rând în plus',nLines);
  await shot(page,'2-lista');
  await page.click('#lista-content .rb-hdrow .rb-wklink');await page.waitForTimeout(200);
  var sh=await page.evaluate(function(){var m=document.getElementById('aziSheet');return {open:!!(m&&m.classList.contains('show')),t:(document.getElementById('aziSheetTtl')||{}).textContent,b:(document.getElementById('aziSheetBody')||{}).innerText};});
  assert(sh.open,'atinsă, eticheta deschide foaia săptămânii',sh);
  assert(sh.t==='Săptămâna 1 din 8','foaia se numește „Săptămâna 1 din 8”',sh.t);
  assert(/La exercițiile de bază/.test(sh.b)&&/La accesorii/.test(sh.b),'foaia spune ce faci la exercițiile de bază și la accesorii',sh.b);
  assert(/De ce azi sunt mai multe seturi/.test(sh.b)&&/Săptămâna trecută a fost cea ușoară/.test(sh.b),'după săptămâna ușoară spune de ce azi sunt mai multe seturi',sh.b);
  assert(/Săptămâna viitoare/.test(sh.b)&&/Crești/.test(sh.b),'spune ce urmează săptămâna viitoare',sh.b);
  assert(/al 5-lea ciclu de 8 săptămâni/.test(sh.b)&&/Un ciclu = cele 8 săptămâni/.test(sh.b),'explică ce e un ciclu',sh.b);
  await shot(page,'3-foaia');
  await page.evaluate(function(){closeAziSheet(true);});

  section('Exercițiul: „Ultima dată” e chiar ultima dată, cu ziua și câte seturi');
  await page.evaluate(function(){openSession(0);});await page.waitForTimeout(200);
  var top=await txt(page,'#sesiune-content .rb-shd');
  assert(top&&/Săptămâna 1 din 8/.test(top),'bara de sus a exercițiului spune săptămâna',top);
  var last=await txt(page,'#sesiune-content .rb-lastln'),lead=await txt(page,'#sesiune-content .rb-lead');
  assert(last==='Ultima dată (1 dec.): 3 seturi, 16 kg × 10','„Ultima dată” arată săptămâna ușoară: ziua, 3 seturi, 16 kg × 10',last);
  assert(/^Azi: 4 seturi de 18 kg × 12\s+Ca înainte de săptămâna ușoară\.$/.test(lead),'ținta spune că e cea de dinainte de săptămâna ușoară',lead);
  var nBox=await page.evaluate(function(){var b=document.querySelectorAll('#sesiune-content .rb-sets.big>*').length;if(b)return b;var n=document.querySelector('#sesiune-content .rb-leadn');return n?parseInt(n.textContent,10):0;});
  assert(nBox===4,'azi sunt 4 seturi (cele obișnuite)',nBox);
  await shot(page,'4-set');
  await page.click('#sesiune-content .rb-shd .rb-wklink');await page.waitForTimeout(200);
  var t2=await page.evaluate(function(){return (document.getElementById('aziSheetTtl')||{}).textContent;});
  assert(t2==='Săptămâna 1 din 8','și din exercițiu se deschide aceeași foaie',t2);
  await page.evaluate(function(){closeAziSheet(true);});
  // Pe ecranul îngust eticheta încape pe un rând, lângă „Antrenament”
  await page.setViewportSize({width:320,height:640});await page.evaluate(function(){renderSession(0);});await page.waitForTimeout(150);
  var hh=await page.evaluate(function(){var a=document.querySelector('#sesiune-content .rb-shd .rb-wklink'),b=document.querySelector('#sesiune-content .rb-shd .rb-back');var ra=a.getBoundingClientRect(),rb=b.getBoundingClientRect();return {h:Math.round(ra.height),overlap:ra.left<rb.right,right:Math.round(ra.right),w:innerWidth};});
  assert(hh.h<=24&&!hh.overlap&&hh.right<=hh.w,'la 320 px eticheta din bara de sus stă pe un rând, fără să intre peste „Antrenament”',hh);
  await shot(page,'5-set-320');
  await page.evaluate(function(){closeSession();showTab('lista');});await page.waitForTimeout(150);
  var hl=await page.evaluate(function(){var a=document.querySelector('#lista-content .rb-hdrow .rb-wklink'),b=document.querySelector('#lista-content .rb-hdrow .rb-back');var ra=a.getBoundingClientRect(),rb=b.getBoundingClientRect();return {h:Math.round(ra.height),overlap:ra.left<rb.right,right:Math.round(ra.right),w:innerWidth};});
  assert(hl.h<=24&&!hl.overlap&&hl.right<=hl.w,'la 320 px, pe listă, eticheta stă pe un rând lângă „Înapoi la Azi”',hl);
  await shot(page,'5-lista-320');
  assert(page._errors.length===0,'fără erori',page._errors);
  await page._ctx.close();

  section('O săptămână obișnuită: ținta nu pomenește alte zile');
  var H2=HIST.concat([[ro(2026,12,8),G,4,18,12],[ro(2026,12,8),R,4,18,11]]);
  page=await open({rows:rowsOf(H2),now:'2026-12-15T19:00:00'});
  await page.evaluate(function(){showTab('lista');openSession(0);});await page.waitForTimeout(200);
  last=await txt(page,'#sesiune-content .rb-lastln');lead=await txt(page,'#sesiune-content .rb-lead');
  assert(last==='Ultima dată (8 dec.): 4 seturi, 18 kg × 12','„Ultima dată (8 dec.): 4 seturi, 18 kg × 12”',last);
  assert(lead&&!/față de|ca pe|înainte de săptămâna/.test(lead),'fraza țintei e cea obișnuită',lead);
  var wl2=await page.evaluate(function(){showTab('lista');var e=document.querySelector('#lista-content .rb-hdrow .rb-wklink');return e?e.innerText.trim():null;});
  assert(wl2==='Săptămâna 2 din 8','în săptămâna 2 din ciclul 5: „Săptămâna 2 din 8”',wl2);
  await page.evaluate(function(){wkSheet();});
  var b3=await page.evaluate(function(){return document.getElementById('aziSheetBody').innerText;});
  assert(!/De ce azi sunt mai multe seturi/.test(b3),'în săptămâna 2 foaia nu mai vorbește de seturi în plus',b3);
  assert(page._errors.length===0,'fără erori',page._errors);
  await page._ctx.close();

  section('Săptămâna 3, după o zi ușoară cu 3 seturi (cazul omului din 8 dec)');
  var H3=H2.concat([[ro(2026,12,15),G,3,16,12,{lt:1}],[ro(2026,12,15),R,3,16,11,{lt:1}]]);
  page=await open({rows:rowsOf(H3),now:'2026-12-22T19:00:00'});
  await page.evaluate(function(){showTab('lista');openSession(0);});await page.waitForTimeout(200);
  last=await txt(page,'#sesiune-content .rb-lastln');lead=await txt(page,'#sesiune-content .rb-lead');top=await txt(page,'#sesiune-content .rb-shd');
  assert(/Săptămâna 3 din 8/.test(top),'bara de sus: săptămâna 3 din 8',top);
  assert(last==='Ultima dată (15 dec.): 3 seturi, 16 kg × 12 · zi ușoară','„Ultima dată” spune că a fost o zi ușoară, cu 3 seturi',last);
  assert(lead&&/8 dec\./.test(lead),'ținta spune de la ce zi obișnuită pornește',lead);
  assert(lead&&!/\.\.$/.test(lead),'fără punct dublu după dată',lead);
  nBox=await page.evaluate(function(){var b=document.querySelectorAll('#sesiune-content .rb-sets.big>*').length;if(b)return b;var n=document.querySelector('#sesiune-content .rb-leadn');return n?parseInt(n.textContent,10):0;});
  assert(nBox===4,'azi sunt iar 4 seturi',nBox);
  await shot(page,'8-zi-usoara');
  assert(page._errors.length===0,'fără erori',page._errors);
  await page._ctx.close();

  section('Săptămâna 7 și săptămâna ușoară');
  // v221: o săptămână fără antrenament nu se mai numără, deci până acolo a lucrat în fiecare săptămână
  var FULL=HIST.slice();[[2026,12,8],[2026,12,15],[2026,12,22],[2026,12,29],[2027,1,5],[2027,1,12],[2027,1,19]].forEach(function(d){FULL.push([ro(d[0],d[1],d[2]),G,4,18,12]);});
  page=await open({rows:rowsOf(FULL.slice(0,-1)),now:'2027-01-19T19:00:00'});
  var s7=await page.evaluate(function(){wkSheet();return {t:document.getElementById('aziSheetTtl').textContent,b:document.getElementById('aziSheetBody').innerText};});
  assert(s7.t==='Săptămâna 7 din 8'&&/Un set în plus la fiecare exercițiu de bază/.test(s7.b)&&/Săptămâna ușoară: jumătate din seturi/.test(s7.b),'săptămâna 7: setul în plus și, după ea, săptămâna ușoară',s7);
  await page._ctx.close();
  page=await open({rows:rowsOf(FULL),now:'2027-01-26T19:00:00'});
  var s8=await page.evaluate(function(){wkSheet();var l=document.querySelector('#lista-content .rb-wkln');return {t:document.getElementById('aziSheetTtl').textContent,b:document.getElementById('aziSheetBody').innerText};});
  assert(s8.t==='Săptămâna ușoară'&&/Începe ciclul 6/.test(s8.b)&&/Jumătate din seturi/.test(s8.b),'săptămâna 8: foaia săptămânii ușoare și ciclul următor',s8);
  await page._ctx.close();

  section('Engleza');
  page=await open({rows:rowsOf(HIST),lang:'en',mode:'dark'});
  await page.evaluate(function(){showTab('program');});
  cap=await txt(page,'#tab-program .rb-coach .rb-cap');
  assert(cap&&/cycle 5 of the 8-week program/.test(cap),'Plan în engleză: „cycle 5 of the 8-week program”',cap);
  await page.evaluate(function(){showTab('lista');});
  wl=await txt(page,'#lista-content .rb-hdrow .rb-wklink');
  assert(wl==='Week 1 of 8','lista în engleză',wl);
  await page.evaluate(function(){wkSheet();});await page.waitForTimeout(200);
  var en=await page.evaluate(function(){return document.getElementById('aziSheet').innerText;});
  assert(!/[ăâîșț]/i.test(en),'foaia săptămânii e toată în engleză',en);
  await shot(page,'6-en-foaia');
  await page.evaluate(function(){closeAziSheet(true);openSession(0);});await page.waitForTimeout(200);
  last=await txt(page,'#sesiune-content .rb-lastln');lead=await txt(page,'#sesiune-content .rb-lead');
  assert(last&&/^Last time/.test(last)&&/3 sets/.test(last),'„Last time (1 dec.): 3 sets, …”',last);
  assert(lead&&/as before the easy week/i.test(lead),'ținta în engleză',lead);
  await shot(page,'7-en-set');
  assert(page._errors.length===0,'fără erori',page._errors);
  await page._ctx.close();

  await browser.close();
  console.log('\n══════ REZULTAT: '+pass+' PASS · '+fail+' FAIL ══════');
  if(fail){fails.forEach(function(f){console.log(' - '+f);});process.exit(1);}
})().catch(function(e){console.error(e);process.exit(1);});
