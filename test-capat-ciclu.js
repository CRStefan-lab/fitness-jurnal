// Verificările v245 — capătul celor 8 săptămâni, un singur moment (ownerul, 26 dec 2026, „Da, toate cinci, pe rând”, punctul 4): un singur
// cartonaș pe Azi, din lunea săptămânii 8, duce la rezumatul ciclului: reperele → de câte ori ai venit → atunci și acum → ce schimbă
// antrenorul și de ce (cauza întâi). Ce venea separat (verificarea de formă, rândul „Ciclul N s-a încheiat”, verificarea planului) nu mai vine.
//   node test-capat-ciclu.js   (Playwright cu Chromium, ~15 s; SHOTS=dosar salvează și capturi)
var fs=require('fs'),path=require('path');
var G=require('./generator.js'),ROOT=__dirname,SHOTS=process.env.SHOTS||'';
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright).');process.exit(1);}
var pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got).slice(0,900):''));}}
function eq(a,b,msg){assert(JSON.stringify(a)===JSON.stringify(b),msg,a);}
function section(t){console.log('\n▸ '+t);}
var HTML=fs.readFileSync(path.join(ROOT,'index.html'),'utf8'),i0=HTML.indexOf('var exercises={');
var STD=new Function(HTML.slice(i0,HTML.indexOf('};',i0)+2)+';return exercises')();
var STDS=['luni','marti','','joi','vineri','',''],DN=['LUNI','MARȚI','MIERCURI','JOI','VINERI','SÂMBĂTĂ','DUMINICĂ'];
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var RO_LEFT=/[ăâîșțĂÂÎȘȚ]/;
function ro(d){return String(d.getDate()).padStart(2,'0')+'.'+String(d.getMonth()+1).padStart(2,'0')+'.'+d.getFullYear();}
// o: {weeks, last: lunea ultimei săptămâni din dec. 2026, skip(w, zi 0–6), kg(w), gap: ms între seturi}
function hist(ex,sch,o){
  var out=[];
  for(var w=0;w<o.weeks;w++)sch.forEach(function(k,i){
    var x=ex[k];if(!x||!x.list||!x.list.some(function(e){return e.star;})||(o.skip&&o.skip(w,i)))return;
    var d=new Date(2026,11,(o.last||21)-7*(o.weeks-1-w)+i,18,0),n=0;
    x.list.forEach(function(e){for(var s=1;s<=(+e.sets||3);s++){out.push({type:'antrenament',date:ro(d),day:DN[i],exercise:e.name,set:s,reps:10,kg:o.kg?o.kg(w):12,ts:d.getTime()+n*(o.gap||150000),sts:d.getTime()+(n++)*(o.gap||150000)});}});
  });
  return out;
}
function prog(p){
  var f=Object.assign({sex:'M',age:35,height:178,weight:80,experience:'intermediar',equipment:'gym',hasBara:true,days:3,goal:'fit',emphasis:'echilibrat',morningRoutine:false},p),r=G.generateProgram(f);
  r=JSON.parse(JSON.stringify(r));r.profile=f;return r;
}
function many(type,f){var o=[];for(var i=1;i<28;i+=2)o.push(Object.assign({type:type,date:ro(new Date(2026,11,26-i)),day:'x',ts:i},f(i)));return o;}
var UP=function(w){return 10+w*2;},SAT='2026-12-26T10:00:00',END='2026-12-28T10:00:00';

(async function(){
  var browser=await pw.chromium.launch();
  async function open(o){
    var ctx=await browser.newContext({viewport:{width:o.w||375,height:o.h||780},locale:'ro-RO',deviceScaleFactor:SHOTS?2:1});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage();page._errors=[];page._ctx=ctx;page.on('pageerror',function(e){page._errors.push(e.message);});
    await page.clock.install({time:new Date(o.now||SAT)});
    await page.goto('http://app.local/privacy.html'); // aceeași origine, fără aplicație: nimic nu scrie peste starea pusă de test
    await page.evaluate(function(a){
      localStorage.clear();localStorage.setItem('onboarding_done','1');
      if(a.prog){localStorage.setItem('custom_program',JSON.stringify(a.prog));localStorage.setItem('user_profile',JSON.stringify(Object.assign({},a.prog.profile,{bodySet:1})));}
      else localStorage.setItem('legacy_program','1');
      localStorage.setItem('fitness_jurnal_v1',JSON.stringify({version:1,rows:a.rows||[]}));
      localStorage.setItem('program_cycle_start',a.cyc||'2026-12-07');
      localStorage.setItem('app_lang',a.lang||'ro');localStorage.setItem('kp_used','1');localStorage.setItem('ask_rate','0');
      if(a.mode)localStorage.setItem('app_mode',a.mode);
      Object.keys(a.ls||{}).forEach(function(k){localStorage.setItem(k,a.ls[k]);});
    },o);
    await page.goto('http://app.local/index.html');await ready(page);return page;
  }
  async function ready(page){await page.waitForFunction(function(){return typeof planCheckSheet==='function'&&document.readyState==='complete';});await page.clock.runFor(900);}
  async function tick(page){await page.clock.runFor(400);await page.waitForTimeout(40);}
  async function sheet(page){await tick(page);return page.evaluate(function(){var s=document.getElementById('aziSheet');return s.classList.contains('show')?s.innerText:'';});}
  async function kind(page){return page.evaluate(function(){var c=revCandidate();return [revNow().kind,c?c.why:null];});}
  async function shot(page,n){if(!SHOTS)return;await tick(page);await page.screenshot({path:path.join(SHOTS,n+'.png')});}
  async function wide(page,msg){var r=await page.evaluate(function(){var bad=[];document.querySelectorAll('#aziSheet.show *, #prog-content *, .coach-card *').forEach(function(e){var b=e.getBoundingClientRect();if(b.width&&b.right>innerWidth+1&&!/rb-bleed/.test(e.className))bad.push(e.className||e.tagName);if(e.children.length===0&&e.textContent.trim()&&b.width&&parseFloat(getComputedStyle(e).fontSize)<13)bad.push('mic: '+e.textContent);});return bad.slice(0,5);});eq(r,[],'încape și se citește: '+msg);}
  async function act(page,sel){await Promise.all([page.waitForNavigation(),page.locator(sel).first().click()]);await ready(page);await tick(page);}
  function plan(page){return page.evaluate(function(){var o={};planWorkouts().forEach(function(k){o[k]=exercises[k].list.map(function(e){return e.name+':'+e.sets+(e.star?'*':'')+' '+e.target;});});return o;});}
  async function close(page,msg){eq(page._errors,[],'fără erori: '+msg);await page._ctx.close();}
  var C8='2026-11-02',MON1='2026-12-28T18:00:00'; // SAT = sâmbăta săptămânii 8, MON1 = lunea ciclului următor
  function body0(){return [{type:'masuratoare',date:'03.11.2026',day:'',waist:96,weight:84,note:'',ts:1},{type:'forma',exercise:'puls',date:'03.11.2026',day:'',reps:72,ts:2},{type:'masuratoare',date:'20.12.2026',day:'',weight:81.5,note:'',ts:3}];}
  async function cards(p){await p.evaluate(function(){showTab('azi');renderToday();});await tick(p);return p.evaluate(function(){return [].map.call(document.querySelectorAll('#azi-content .coach-card'),function(e){return e.innerText;}).join('\n');});}
  async function pg(p){await tick(p);return p.evaluate(function(){var e=document.querySelector('#progres-content .rz-p');return e?e.innerText:'';});}
  async function next(p){await p.evaluate(function(){document.querySelector('.rz-bar .rb-primary').click();});return pg(p);}
  async function fits(p,msg){var r=await p.evaluate(function(){var bad=[];document.querySelectorAll('#progres-content .rz-p *').forEach(function(e){var b=e.getBoundingClientRect();if(b.width&&b.right>innerWidth+1&&!e.closest('.rz-sky,.rz-cmps'))bad.push(e.className||e.tagName);});return [bad.slice(0,3),document.querySelectorAll('.rz-p .rb-primary').length];});eq(r,[[],1],msg+': nimic în afara ecranului, un singur buton plin');}
  function NOW(r){return r.date.slice(3)!=='12.2026'||+r.date.slice(0,2)<26;} // fără antrenamente din viitor
  var P=prog({days:4}),U=P.exercises,S=P.schedule;
  var LOC={weeks:8,last:21,kg:function(){return 20;}},BUN={weeks:8,last:21,kg:UP};
  function rows(o){return body0().concat(hist(U,S,o)).filter(NOW);}
  function run(o){return Object.assign({prog:P,cyc:C8,rows:rows(BUN)},o);}
  async function openCap(p){await p.evaluate(function(){showTab('azi');rzOpen(capNow().key);});return pg(p);}
  var CARD=/Ești la capătul celor 8 săptămâni/;

  section('Azi: un singur cartonaș, din lunea săptămânii 8');
  var p=await open(run({})),t=await cards(p);
  assert(CARD.test(t),'săptămâna 8: cartonașul',t);eq((t.match(/Nu acum/g)||[]).length,1,'un singur cartonaș');
  t=await p.evaluate(function(){return document.getElementById('azi-content').innerText;});assert(!/Ciclul 1 s-a încheiat|Capătul celor 8/.test(t),'fără al doilea anunț la „Țin minte”');await shot(p,'azi');
  t=await openCap(p);assert(/Ciclul 1/.test(t),'coperta',t);await fits(p,'coperta');
  await next(p);await p.waitForTimeout(1500);await p.clock.runFor(1500);t=await pg(p);assert(/Ai venit de\s+32/.test(t)&&/În 7 din 7 săptămâni/.test(t),'întâi de câte ori ai venit',t);
  t=await next(p);assert(/Unde ești azi\?/.test(t)&&/data trecută: 96 cm/.test(t),'reperele',t);await fits(p,'reperele');await shot(p,'repere');
  await p.fill('#formWaist','20');t=await next(p);assert(/Unde ești azi/.test(t),'o talie imposibilă nu trece');
  await p.fill('#formWaist','92,5');await p.fill('#formPulse','66');t=await next(p);
  eq(await p.evaluate(function(){return loadStore().rows.filter(function(r){return r.date==='26.12.2026'&&(r.waist||r.exercise==='puls');}).map(function(r){return +(r.waist||r.reps);}).sort();}),[66,92.5],'reperele sunt scrise pe azi');
  assert(/Ai progresat peste tot/.test(t)&&/96\s*→\s*92,5 cm/.test(t)&&/72\s*→\s*66/.test(t)&&/84\s*→\s*81,5 kg/.test(t),'atunci și acum',t);await fits(p,'atunci');await p.clock.runFor(6000);await p.waitForTimeout(500);await shot(p,'atunci');
  await p.evaluate(function(){rzClose();});await tick(p);assert(CARD.test(await cards(p)),'închis la mijloc: cartonașul rămâne');
  t=await openCap(p);await next(p);t=await next(p);assert(/Atunci și acum/.test(t),'a doua oară reperele nu se mai cer',t);
  t=await next(p);assert(/Vii regulat și crești la toate/.test(t)&&/îl păstrăm/.test(t)&&/Gata/.test(t)&&!/Ce aș schimba/.test(t),'merge bine: planul rămâne',t);
  await next(p);eq(await p.evaluate(function(){return curTabName;}),'azi','„Gata” te întoarce pe Azi');
  t=await cards(p);assert(!CARD.test(t)&&!/reper|planul tău/i.test(t),'văzut: nu mai vine, nici pe bucăți',t);
  eq(await p.evaluate(function(){return [formCandidate(),!!revCandidate()];}),[null,false],'nici verificarea de formă, nici cea a planului');
  await close(p,'merge bine');

  section('Pe loc: cauza, schimbările, foaia lor');
  p=await open(run({now:MON1,rows:rows(LOC).concat(hist(U,S,LOC).filter(function(r){return !NOW(r);}))}));t=await cards(p);
  assert(CARD.test(t)&&!/stă pe loc/.test(t),'lunea ciclului nou: tot un singur cartonaș',t);
  await openCap(p);await next(p);await next(p);
  t=await next(p);assert(/Ai păstrat ce puteai la început/.test(t)&&/îți spun la sfârșit/.test(t)&&/4 din \d/.test(t),'reperele se pot sări; cinstit: n-a crescut nimic',t);
  t=await next(p);assert(/(nu mai cresc|stau pe loc)/.test(t)&&/Ce aș schimba/.test(t),'cauza, apoi schimbările',t);await fits(p,'antrenorul');await shot(p,'antrenor');
  eq(await p.evaluate(function(){return document.querySelectorAll('.cap-ch li').length<=3;}),true,'cel mult trei la vedere');
  eq(await p.evaluate(function(){return JSON.stringify(localStorage.getItem('target_overrides')||'');}),'""','nimic nu s-a schimbat încă');
  var before=await plan(p);await p.evaluate(function(){document.querySelector('.rz-bar .rb-primary').click();});await tick(p);t=await p.evaluate(function(){return document.getElementById('prog-content').innerText;});
  assert(/Verificarea planului/.test(t)&&/Văd cele \d propuneri/.test(t)&&await p.evaluate(function(){return curTabName==='program'&&planSt.view==='verif'&&!document.body.classList.contains('rz-on');}),'„Văd și hotărăsc” deschide verificarea din Plan',t);eq(await plan(p),before,'planul rămâne până hotărăști');
  await p.evaluate(function(){closeAziSheet();});await tick(p);t=await cards(p);assert(!CARD.test(t)&&!/stă pe loc|săptămână ușoară/.test(t),'apoi liniște',t);
  await p.clock.setFixedTime(new Date('2027-01-08T18:00:00'));await p.reload();await ready(p);t=await cards(p);assert(!/stă pe loc|săptămână ușoară|capăt de ciclu/i.test(t),'și în săptămâna 2',t);
  await p.evaluate(function(){showTab('progres');rzOpen('c1');rzMode('lung');});await tick(p);t=await p.evaluate(function(){return document.getElementById('progres-content').innerText;});assert(/Înapoi la Progres/.test(t),'din Progres te întorci în Progres');
  await close(p,'pe loc');

  section('Cifrele scăzute, venit rar, schimbarea din Plan spusă la fel ca în foaie');
  p=await open(run({rows:rows({weeks:8,last:21,kg:function(w){return 30-w;}})}));await openCap(p);await next(p);await next(p);t=await next(p);assert(/La ultimul antrenament ai făcut mai puțin/.test(t)&&!/Ai păstrat/.test(t),'a scăzut: nu spune că ai păstrat',t);await shot(p,'scazut');await close(p,'scăzut');
  p=await open(run({rows:rows(Object.assign({},BUN,{skip:function(w,i){return i>1;}}))}));await openCap(p);t=await next(p);assert(/Ai venit de/.test(t)&&!/În 0 din/.test(t),'venit rar: fără „0 din”',t);await close(p,'rar');
  p=await open(run({now:'2026-12-26T10:00:00',rows:rows(LOC),ls:{manual_deload_until:'2026-12-27'}}));await openCap(p);await next(p);await next(p);await next(p);t=await next(p);assert(!/Ești în săptămâna ușoară\n/.test(t),'starea de acum nu e o schimbare propusă',t);
  await p.evaluate(function(){rzMode('lung');});await tick(p);t=await p.evaluate(function(){return document.getElementById('progres-content').innerText;});assert(/Văd și hotărăsc/.test(t)&&/Înapoi la Azi/.test(t),'pe o pagină: același drum spre hotărâre',t.slice(-400));await close(p,'ușoară');

  section('„Nu acum”, propunerile oprite, prea puține antrenamente, ciclul la mijloc');
  p=await open(run({}));await p.evaluate(function(){showTab('azi');capDismiss();});t=await cards(p);assert(!CARD.test(t)&&!/reper/i.test(t),'„Nu acum”: tace',t);
  eq(await p.evaluate(function(){return rzList().ready.filter(function(x){return x.kind==='cycle';}).length;}),1,'rămâne în Rezumate');await close(p,'nu acum');
  p=await open(run({ls:{coach_tips:'0'}}));assert(!CARD.test(await cards(p)),'propunerile oprite: niciun cartonaș');await close(p,'oprite');
  p=await open(run({rows:rows(BUN).filter(function(r){return r.type!=='antrenament'||+r.date.slice(0,2)<5&&r.date.slice(3,5)==='11';})}));assert(!CARD.test(await cards(p)),'sub patru zile de antrenament: nu e ce povesti');await close(p,'puține');
  p=await open(run({now:'2026-12-15T10:00:00',rows:rows(BUN).filter(function(r){return r.date.slice(3)!=='12.2026'||+r.date.slice(0,2)<15;})}));assert(!CARD.test(await cards(p)),'săptămâna 7: încă nu');await close(p,'săpt. 7');
  p=await open(run({now:'2027-01-12T10:00:00'}));assert(!CARD.test(await cards(p)),'după două săptămâni nu mai cheamă');await close(p,'târziu');

  section('Același ciclu, o singură dată: văzut în săptămâna 8, nu mai vine luni');
  p=await open(run({now:MON1,rows:rows(BUN).concat(hist(U,S,BUN).filter(function(r){return !NOW(r);})),ls:{rez_read:JSON.stringify({c1:'2026-12-26'})}}));t=await cards(p);assert(!CARD.test(t),'nu mai vine',t);
  eq(await p.evaluate(function(){return rzList().ready.filter(function(x){return x.kind==='cycle';}).map(function(x){return x.key;});}),['c1'],'un singur rezumat al ciclului');await close(p,'o dată');

  section('Pe o singură pagină și în engleză, telefon mic, seara');
  p=await open(run({w:320,h:568,lang:'en',mode:'dark',now:MON1,rows:rows(LOC)}));t=await cards(p);assert(/end of the 8 weeks/.test(t)&&!RO_LEFT.test(t),'cartonașul în engleză',t);
  t=await openCap(p);for(var i=0;i<6;i++){assert(!RO_LEFT.test(t.replace(/Î|î/g,'')),'engleză, pagina '+i,t);await fits(p,'320 px, pagina '+i);await shot(p,'en-'+i);
    var vis=await p.evaluate(function(){var b=document.querySelector('.rz-bar .rb-primary').getBoundingClientRect();return b.bottom<=innerHeight+1&&b.height>=40;});assert(vis,'butonul la vedere, pagina '+i);
    if(await p.evaluate(function(){return !document.querySelector('.rz-seg i:not(.on)');}))break;t=await next(p);}
  await p.evaluate(function(){rzMode('lung');});await tick(p);t=await p.evaluate(function(){return document.getElementById('progres-content').innerText;});assert(/Then and now/.test(t)&&/What I would change/.test(t)&&!RO_LEFT.test(t),'pe o singură pagină',t);await shot(p,'en-lung');await close(p,'engleza');

  await browser.close();console.log('\n'+pass+' PASS, '+fail+' FAIL');process.exit(fail?1:0);
})();
