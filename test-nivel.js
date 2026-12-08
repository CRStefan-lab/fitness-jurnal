// Verificările v199 (revii la nivelul din ultimele 8 săptămâni) — rulează aplicația adevărată (index.html) într-un browser fără ecran.
// Ownerul, 8 dec 2026: o utilizatoare făcea 7 kg × 20 la ridicări pe vârfuri, dar antrenorul îi cerea 6 kg × 17. O versiune veche
// luase săptămâna ușoară (5 kg × 20) drept ședință obișnuită și o coborâse la 6 kg × 15; de acolo antrenorul urca o repetare pe ședință.
//   node test-nivel.js            (are nevoie de Playwright cu Chromium; SHOTS=dosar salvează capturi)
// Un program făcut de aplicație (acasă, gantere și bancă, 4 zile, începător), azi = marți 8.12.2026 = săptămâna 3 din ciclul 5.
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările n-au rulat.');process.exit(1);}
var ROOT=__dirname,SHOTS=process.env.SHOTS||'';
var pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
function section(t){console.log('\n▸ '+t);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
function rowsOf(list){
  var a=[];
  list.forEach(function(x){for(var s=1;s<=x[2];s++)a.push(Object.assign({type:'antrenament',date:x[0],day:'MARTI',exercise:x[1],set:s,reps:x[4],kg:x[3],note:'',ts:1},x[5]||{}));});
  return a;
}
var G='Goblet squat',V='Ridicări pe vârfuri cu gantere';
var HIST=[['03.11.2026',G,4,10,8],['03.11.2026',V,3,7,20],
  ['17.11.2026',G,3,8,8,{dl:1}],['17.11.2026',V,2,5,20,{dl:1}],
  ['24.11.2026',G,4,8,8],['24.11.2026',V,3,6,15],
  ['01.12.2026',G,4,8,12],['01.12.2026',V,3,6,16]];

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
    await page.clock.install({time:new Date('2026-12-08T18:00:00')});
    await page.goto('http://app.local/index.html');
    await page.evaluate(function(o){
      localStorage.clear();
      localStorage.setItem('onboarding_done','1');
      var prof={sex:'F',age:35,height:165,weight:58,experience:'incepator',equipment:'home_min',hasBara:true,days:4,goal:'recomp',emphasis:'echilibrat',morningRoutine:true};
      localStorage.setItem('custom_program',JSON.stringify(ProgramGenerator.generateProgram(prof)));
      prof.bodySet=1;localStorage.setItem('user_profile',JSON.stringify(prof));
      localStorage.setItem('program_cycle_start','2026-04-13');localStorage.setItem('cycles_completed','4');
      localStorage.setItem('gear_load',JSON.stringify({bars:[{id:'mare',name:'Bara mare',kg:7.5}],handle:2,plates:[5,2,1,0.5],dbStep:null}));
      localStorage.setItem('fitness_jurnal_v1',JSON.stringify({version:1,rows:o.rows}));
      localStorage.setItem('kp_used','1');localStorage.setItem('ask_rate','0');localStorage.setItem('app_lang',o.lang||'ro');
    },{rows:rowsOf(HIST),lang:o.lang});
    await page.reload();
    await page.waitForFunction(function(){return typeof renderSession==='function'&&typeof exercises==='object';});
    await page.waitForTimeout(300);
    return page;
  }
  async function shot(page,n){if(SHOTS){fs.mkdirSync(SHOTS,{recursive:true});await page.waitForTimeout(150);await page.screenshot({path:path.join(SHOTS,n+'.png')});}}
  function txt(page,sel){return page.evaluate(function(s){var e=document.querySelector(s);return e?e.innerText.replace(/\s+/g,' ').trim():null;},sel);}
  function idx(page,name){return page.evaluate(function(n){return exercises[todayExDay()].list.findIndex(function(e){return e.name===n;});},name);}

  var page=await open({});
  section('Lista: ținta revine, cu diferența față de data trecută');
  await page.evaluate(function(){showTab('lista');});await page.waitForTimeout(200);
  await shot(page,'1-lista');
  var lst=await txt(page,'#lista-content');
  assert(/\+1 kg/.test(lst),'ridicările pe vârfuri: „+1 kg” în listă',lst);

  section('Accesoriu: 6 kg × 16 data trecută, 7 kg × 20 pe 3 nov. → 7 kg × 20');
  var vi=await idx(page,V);
  await page.evaluate(function(i){openSession(i);},vi);await page.waitForTimeout(250);
  var lead=await txt(page,'#sesiune-content .rb-lead'),last=await txt(page,'#sesiune-content .rb-lastln');
  assert(lead&&/7 kg × 20/.test(lead),'ținta de azi: 7 kg × 20',lead);
  assert(lead&&/Cât ai făcut pe 3 nov\./.test(lead),'dedesubt: „Cât ai făcut pe 3 nov.”',lead);
  assert(last&&/6 kg × 16/.test(last),'„Ultima dată” rămâne 6 kg × 16',last);
  await shot(page,'2-varfuri-set');
  await page.evaluate(function(){sessWhy();});await page.waitForTimeout(200);
  var why=await page.evaluate(function(){return document.getElementById('aziSheetBody').innerText;});
  assert(/Revii la nivelul tău: în ultimele săptămâni ai făcut 7 kg × 20/.test(why),'„De ce așa?” spune de unde vine',why);
  assert(/Pornesc de la data trecută/.test(why),'și are „Pornesc de la data trecută”',why);
  await shot(page,'3-varfuri-de-ce');
  await page.evaluate(function(){var b=[].slice.call(document.querySelectorAll('#aziSheetBody button')).find(function(x){return /Pornesc de la data trecută/.test(x.textContent);});b.click();});
  await page.waitForTimeout(250);
  lead=await txt(page,'#sesiune-content .rb-lead');
  assert(lead&&/6 kg × 17/.test(lead)&&!/Cât ai făcut/.test(lead),'după „Pornesc de la data trecută”: 6 kg × 17, ca înainte',lead);
  var sk=await page.evaluate(function(){return JSON.parse(localStorage.getItem('catch_skip')||'{}');});
  assert(sk[V]==='03.11.2026','alegerea e ținută minte (catch_skip), pe ședința de atunci',sk);
  var inBk=await page.evaluate(function(){return BACKUP_KEYS.indexOf('catch_skip')>=0;});
  assert(inBk,'și intră în copia de siguranță');

  section('Exercițiu de bază: 8 kg × 12 data trecută, 10 kg × 8 pe 3 nov. → 10 kg × 8');
  await page.evaluate(function(){closeSession&&closeSession();});
  var gi=await idx(page,G);
  await page.evaluate(function(i){openSession(i);},gi);await page.waitForTimeout(250);
  lead=await txt(page,'#sesiune-content .rb-lead');
  assert(lead&&/10 kg × 8/.test(lead)&&/Cât ai făcut pe 3 nov\./.test(lead),'Goblet squat: 10 kg × 8, „Cât ai făcut pe 3 nov.”',lead);
  await shot(page,'4-goblet-set');
  await page.evaluate(function(){sessWhy();});await page.waitForTimeout(200);
  why=await page.evaluate(function(){return document.getElementById('aziSheetBody').innerText;});
  assert(/În ultimele săptămâni ai făcut 10 kg × 8, iar data trecută 8 kg × 12/.test(why),'„De ce așa?” spune ambele',why);
  assert(page._errors.length===0,'fără erori în pagină',page._errors);

  section('Engleza');
  var en=await open({lang:'en'});
  vi=await idx(en,V);
  await en.evaluate(function(i){openSession(i);},vi);await en.waitForTimeout(400);
  lead=await txt(en,'#sesiune-content .rb-lead');
  assert(lead&&/What you did on/i.test(lead)&&/7 kg × 20/.test(lead),'„what you did on”',lead);
  await en.evaluate(function(){sessWhy();});await en.waitForTimeout(400);
  why=await en.evaluate(function(){return document.getElementById('aziSheetBody').innerText;});
  assert(/Back to your level/.test(why)&&/Start from last time/.test(why),'„De ce așa?” în engleză',why);
  await shot(en,'5-en');
  assert(en._errors.length===0,'fără erori în pagină (en)',en._errors);

  await browser.close();
  console.log('\n══════ REZULTAT: '+pass+' PASS · '+fail+' FAIL ══════');
  process.exit(fail?1:0);
})().catch(function(e){console.error(e);process.exit(1);});
