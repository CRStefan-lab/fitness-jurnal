// Verificările v244 — „Verifică-mi planul” după evoluție (ownerul, 26 dec 2026: „un buton mare care să fie verificăm planul… pe baza a ce ai
// ales, a ce ai modificat, a evoluției… în anumite zile nu prea face… la cerere, dar să ți-l dea și el în anumite situații, dacă e nevoie”):
//   • cauza întâi: ziua care lipsește, antrenamente prea lungi, prea multe, odihna, mâncarea, pe loc, merge bine, devreme, pauză;
//   • antrenorul o propune singur la capăt de ciclu (doar cu ceva de schimbat) sau la un semnal, cel mult o dată la patru săptămâni;
//   • mutarea unui exercițiu în altă zi: numele, seturile, ținta, „Cum era”, „M-am răzgândit”; cel mult 5 pe zi, oricare ar fi bifele;
//   • ce a scos omul și lasă un mușchi cu prea puțin se propune înapoi; ro + en, 320 / 360 / 375 px, deschis + închis.
//   node test-verificare-evolutie.js   (Playwright cu Chromium, ~30 s; SHOTS=dosar salvează și capturi)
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
  async function check(page){await page.evaluate(function(){showTab('program');planCheckSheet();});return sheet(page);}
  async function kind(page){return page.evaluate(function(){var c=revCandidate();return [revNow().kind,c?c.why:null];});}
  async function shot(page,n){if(!SHOTS)return;await tick(page);await page.screenshot({path:path.join(SHOTS,n+'.png')});}
  async function wide(page,msg){var r=await page.evaluate(function(){var bad=[];document.querySelectorAll('#aziSheet.show *, #prog-content *, .coach-card *').forEach(function(e){var b=e.getBoundingClientRect();if(b.width&&b.right>innerWidth+1&&!/rb-bleed/.test(e.className))bad.push(e.className||e.tagName);if(e.children.length===0&&e.textContent.trim()&&b.width&&parseFloat(getComputedStyle(e).fontSize)<13)bad.push('mic: '+e.textContent);});return bad.slice(0,5);});eq(r,[],'încape și se citește: '+msg);}
  async function act(page,sel){await Promise.all([page.waitForNavigation(),page.locator(sel).first().click()]);await ready(page);await tick(page);}
  function plan(page){return page.evaluate(function(){var o={};planWorkouts().forEach(function(k){o[k]=exercises[k].list.map(function(e){return e.name+':'+e.sets+(e.star?'*':'')+' '+e.target;});});return o;});}
  async function close(page,msg){eq(page._errors,[],'fără erori: '+msg);await page._ctx.close();}
  // o scenă: deschide, spune cauza și cine o propune, textul foii
  async function scene(name,o,want,has,not){
    var p=await open(o);eq(await kind(p),want,name+': cauza și propunerea');
    var t=(await check(p)).replace(/\s+/g,' ');(has||[]).forEach(function(r){assert(r.test(t),name+': '+r,t);});(not||[]).forEach(function(r){assert(!r.test(t),name+': fără '+r,t);});
    eq(await p.evaluate(function(){return document.querySelectorAll('#aziSheet .rb-primary').length;})<=1,true,name+': cel mult un buton plin');
    await wide(p,name);await shot(p,name.replace(/[^a-z0-9]+/gi,'-'));await close(p,name);
  }
  var P=prog({}),PS=prog({goal:'slabit'}),B=prog({experience:'incepator'}),S=function(p,o){return hist(p.exercises,p.schedule,o);};
  var OK=/Planul în sine e bun așa/;

  section('cauza întâi, pe un program făcut de aplicație');
  var W=await Promise.all([
    scene('merge bine',{prog:P,rows:S(P,{weeks:8,kg:UP})},['ok',null],[/Ai venit la toate cele 21 de antrenamente și crești la toate exercițiile de bază\. Planul ți se potrivește, îl păstrăm\./,OK],[/Ce aș face eu/]),
    scene('la capat de ciclu fara nimic de schimbat',{prog:P,rows:S(P,{weeks:8,kg:UP}),cyc:'2026-11-02',now:END},['ok',null],[OK]),
    scene('ziua care lipseste',{prog:P,rows:S(P,{weeks:8,kg:UP,skip:function(w,i){return i===4&&w!==1;}})},['day','day'],[/Vinerea nu prea îți iese: antrenamentul ei a lipsit în fiecare din ultimele 4 săptămâni/,/Pun antrenamentul în altă zi/,/Piept: cam 3 seturi pe săptămână, în plan sunt 6/,OK]),
    scene('prea lungi',{prog:P,rows:S(P,{weeks:8,kg:UP,gap:480000,skip:function(w,i){return i===[0,2,4][w%3]||w===5;}})},['time','short'],[/Antrenamentele ies prea lungi/,/Antrenamente mai scurte/,/pregătește greutatea următoare/])
  ]);
  await Promise.all([
    scene('prea multe',{prog:P,rows:S(P,{weeks:8,skip:function(w,i){return i===[0,2,4][w%3]||w===5;}})},['att','short'],[/Planul cere mai mult decât ai avut când să faci/,/Mai puține zile/,/Nu schimb exercițiile care stau pe loc/],[/stau pe loc de 6 săptămâni/,/repetări, 3 săptămâni/]),
    scene('pe loc',{prog:P,rows:S(P,{weeks:8})},['stall',null],[/o parte din exerciții nu mai cresc/,/O săptămână ușoară/,/repetări, 3 săptămâni/,/Fac schimbările bifate/]),
    scene('odihna',{prog:P,rows:S(P,{weeks:8}).concat(many('rating',function(){return {exercise:'sleep',note:'4'};}))},['rest',null],[/Întâi odihna, abia apoi planul/,/somn 4,0 din 10/,/O săptămână ușoară/],[/repetări, 3 săptămâni/]),
    scene('mancarea',{prog:PS,rows:S(PS,{weeks:8}).concat(many('masuratoare',function(i){return {weight:79+5*i/28};}))},['food',null],[/Greutatea scade prea repede/,/Mâncarea/],[/repetări, 3 săptămâni/])
  ]);
  await Promise.all([
    scene('scade in greutate',{prog:PS,rows:S(PS,{weeks:8}).concat(many('masuratoare',function(i){return {weight:80+1.6*i/28};}))},['cut',null],[/Merge cum trebuie/,/forța s-a păstrat la exercițiile de bază/],[/Ce aș face eu/]),
    scene('devreme',{prog:P,rows:S(P,{weeks:2,kg:UP})},['early',null],[/Planul tău e bun pentru început\. Fă-l trei săptămâni/]),
    scene('dupa o pauza',{prog:P,rows:S(P,{weeks:6,kg:UP,last:-7}).concat(S(P,{weeks:1,last:21}))},['off',null],[/Bine ai revenit\. Planul te-a așteptat/],[/Ce aș face eu/,/Fac schimbările/]),
    scene('aglomerat',{prog:P,rows:S(P,{weeks:8,kg:UP}),ls:{busy_plan:JSON.stringify({from:'2026-12-21',until:'2027-01-03'})}},['off',null],[/Ești în perioada aglomerată/])
  ]);
  await Promise.all([
    scene('30 de minute',{prog:P,rows:S(P,{weeks:8,kg:UP}),ls:{workout_time:'30'}},['ok',null],[/Acum ai antrenamentul de 30 de minute/]),
    scene('nu mai e incepator',{prog:B,rows:S(B,{weeks:30,kg:UP}),cyc:'2026-07-13',now:END},['ok','cycle'],[/Nu mai ești începător/,/Văd planul nou/],[/Fac schimbările/])
  ]);

  section('când o propune singur');
  var DAY={prog:P,rows:S(P,{weeks:8,kg:UP,skip:function(w,i){return i===4&&w!==1;}}),now:'2026-12-28T10:00:00'};
  var p=await open(DAY),azi=await p.evaluate(function(){return document.querySelector('.coach-card').innerText;});
  assert(/Vinerea nu prea îți iese/.test(azi)&&/Văd verificarea/.test(azi),'cartonașul de pe Azi spune cauza',azi);await wide(p,'cartonașul');await shot(p,'cartonas');
  await p.evaluate(function(){[].filter.call(document.querySelectorAll('.coach-card button'),function(b){return /Nu acum/.test(b.innerText);})[0].click();});await tick(p);
  eq(await p.evaluate(function(){return [revCandidate(),JSON.parse(localStorage.getItem('plan_rev')).n,/Verificarea|lipsit/.test(document.getElementById('azi-content').innerText)];}),[null,'2026-12-28',false],'„Nu acum”: tace');
  eq(await p.evaluate(function(){var o=JSON.parse(localStorage.getItem('plan_rev')),d=function(n){o.n=n;localStorage.setItem('plan_rev',JSON.stringify(o));var c=revCandidate();return c&&c.why;};return [d('2026-12-01'),d('2026-11-30')];}),[null,'day'],'patru săptămâni de liniște');
  eq(await p.evaluate(function(){localStorage.removeItem('plan_rev');localStorage.setItem('coach_tips','0');var c=revCandidate();localStorage.removeItem('coach_tips');return [c,BACKUP_KEYS.indexOf('plan_rev')>=0];}),[null,true],'cu propunerile oprite tace; în copie');
  await check(p);eq(await p.evaluate(function(){return revCandidate();}),null,'deschisă de el din Plan: nu o mai propune');
  assert(await p.evaluate(function(){return !!document.querySelector('#aziSheet .rb-primary.rv-one');}),'un singur lucru de făcut: el e butonul plin');
  await p.locator('#aziSheet .rb-primary').click();await tick(p);var z=await p.evaluate(function(){return [planSt.view,planSt.zile.scope,planSt.zile.stAll,document.getElementById('prog-content').innerText.replace(/\s+/g,' '),[].some.call(document.querySelectorAll('#prog-content .rb-primary'),function(b){return b.disabled;})];});
  eq(z.slice(0,3),['zile','mereu',[1,0,1,0,0,0,0]],'„Pun antrenamentul în altă zi” deschide „De acum încolo”, cu vinerea scoasă');assert(/Vinerea nu prea îți iese, așa că am scos-o\./.test(z[3])&&/Alege mai sus ziua în care poți/.test(z[3])&&z[4],'spune ce să alegi și nu se poate păstra fără zi',z[3]);await shot(p,'alta-zi');
  await p.evaluate(function(){planZiSet(5,1);});await tick(p);await p.evaluate(function(){planZileSave();});await p.waitForTimeout(300);await tick(p);
  eq(await p.evaluate(function(){localStorage.removeItem('plan_rev');return [getPermPlan().days,revNow().kind,revNow().fresh,revCandidate()];}),[[0,2,5],'early',true,null],'după mutare nu acuză sâmbăta: planul e nou');
  await p.evaluate(function(){planUndo();}).catch(function(){});await p.waitForTimeout(300);await ready(p);eq(await kind(p),['day','day'],'„M-am răzgândit” aduce înapoi și judecata');
  await close(p,'propunerea');

  section('planul standard: mutarea unui exercițiu');
  var RS=hist(STD,STDS,{weeks:8,kg:UP}),LG='Step-back lunges',AB='Abdomene cu greutate';
  p=await open({rows:RS,cyc:'2026-11-02',now:END});eq(await kind(p),['ok','cycle'],'la capăt de ciclu, cu ceva de schimbat, o propune');
  await p.evaluate(function(){showTab('program');});await tick(p);
  eq(await p.evaluate(function(){return [].map.call(document.querySelectorAll('#prog-content .rb-primary'),function(b){return b.innerText;});}),['Verifică-mi planul'],'butonul mare, singurul plin din Plan');
  assert(await p.evaluate(function(){var b=document.querySelector('.rv-go').getBoundingClientRect();return b.top>0&&b.bottom<innerHeight*.5&&b.height>=44;}),'în prima jumătate a ecranului');await shot(p,'plan');
  var P0=await plan(p);await p.locator('.rv-go').click();var t=await sheet(p);await shot(p,'plan-standard');
  assert(/57 de seturi pe săptămână, acum sunt 62/.test(t.replace(/\s+/g,' ')),'57 de seturi',t);
  // orice bife: niciodată peste 5 pe zi, niciun exercițiu de două ori în săptămână, nimic pierdut
  var bad=await p.evaluate(function(){
    var S0=planSay,D0=planDone,out=[],keep=localStorage.getItem('plan_edits'),n=_pc.fixes.length;planSay=function(){};planDone=function(){};
    for(var m=1;m<(1<<n);m++){
      _pc.on=_pc.fixes.map(function(y,i){return !!(m&(1<<i));});planCheckFit();if(!_pc.on.some(Boolean))continue;
      localStorage.removeItem('plan_edits');planCheckDo();
      var d=coverModel(planEditsGet(),{}),all=[].concat.apply([],d).map(function(e){return e.name;}),want=19-_pc.fixes.filter(function(y,i){return _pc.on[i]&&y.act==='out';}).length;
      if(d.some(function(l){return l.length>5;})||new Set(all).size!==all.length||all.length!==want)out.push([m,d.map(function(l){return l.length;}),all.length,want]);
    }
    planSay=S0;planDone=D0;if(keep)localStorage.setItem('plan_edits',keep);else localStorage.removeItem('plan_edits');localStorage.removeItem('plan_undo');return out.slice(0,5);
  });
  eq(bad,[],'toate cele 63 de feluri de a bifa');
  await check(p);await act(p,'#aziSheet .rb-primary');var P1=await plan(p);
  assert(P1.vineri.some(function(x){return x.indexOf(LG+':3 8/pic')===0;})&&P1.marti.some(function(x){return x.indexOf(AB+':4')===0;})&&!P1.marti.some(function(x){return x.indexOf(LG)===0;}),'fandările vineri, abdomenele marți, cu ținta lor',P1);
  eq(await p.evaluate(function(n){return loadStore().rows.filter(function(r){return r.exercise===n;}).length;},LG),24,'jurnalul lor rămâne');
  assert(await p.evaluate(function(n){var i=exercises.vineri.list.findIndex(function(e){return e.name===n;});return !!getLastPerformance(n)&&i>=0;},LG),'antrenorul știe ce a făcut la ele data trecută');
  t=await check(p);assert(OK.test(t)&&!/seturi pe săptămână/.test(t),'a doua oară nu mai e nimic de schimbat',t);
  await p.evaluate(function(){planGo('ex');planEditsSheet();});t=await sheet(p);assert((t.match(/mutat aici din altă zi/g)||[]).length===2,'„Schimbările mele” spune mutările, câte un rând',t);await shot(p,'schimbarile-mele');
  await p.evaluate(function(n){planEditBack('vineri','move',encKey(n));},LG).catch(function(){});await p.waitForTimeout(300);await ready(p);
  P1=await plan(p);assert(P1.marti.some(function(x){return x.indexOf(LG)===0;})&&!P1.vineri.some(function(x){return x.indexOf(LG)===0;}),'„Cum era”: înapoi marți, o singură dată',P1);
  await p.evaluate(function(){planUndo();}).catch(function(){});await p.waitForTimeout(300);await ready(p);
  assert((await plan(p)).vineri.some(function(x){return x.indexOf(LG)===0;}),'„M-am răzgândit”');await close(p,'mutarea');

  section('exercițiile pe loc: alt interval, trei săptămâni');
  p=await open({prog:P,rows:S(P,{weeks:8})});await check(p);await act(p,'#aziSheet .rb-primary');
  var ov=await p.evaluate(function(){var o=JSON.parse(localStorage.getItem('target_overrides'));return Object.keys(o).map(function(k){var a=k.split('|');return [o[k].until,planItem(a[0],a[1]).target===o[k].target];});});
  eq(ov,[['2027-01-16',true],['2027-01-16',true]],'doar două, până pe 16 ianuarie');
  await p.evaluate(function(){planUndo();}).catch(function(){});await p.waitForTimeout(300);await ready(p);eq(await p.evaluate(function(){return Object.keys(getTargetOverrides()).length;}),0,'și se întoarce');await close(p,'intervalul');

  p=await open({prog:P,rows:S(P,{weeks:8})});
  for(var q4=0;q4<2;q4++){await check(p);if(q4===0)await act(p,'#aziSheet .rb-primary');}
  eq(await p.evaluate(function(){return _pc.fixes.length;}),0,'a doua oară: cel mult două deodată, cu tot cu cele deja schimbate');
  await p.evaluate(function(){planCheckSheet();[].filter.call(document.querySelectorAll('#aziSheet button'),function(b){return /O săptămână ușoară/.test(b.innerText);})[0].click();});await tick(p);
  eq(await p.evaluate(function(){return [localStorage.getItem('manual_deload_until'),/Pornesc săptămâna ușoară\?/.test(document.getElementById('askDlg').innerText)];}),[null,true],'săptămâna ușoară întreabă întâi');
  await p.evaluate(function(){appAskEnd(1);});await tick(p);t=(await check(p)).replace(/\s+/g,' ');assert(/Ești în săptămâna ușoară ține până/.test(t),'și se poate opri de aici',t);await close(p,'săptămâna ușoară');

  section('greșelile găsite la probă');
  // exercițiul pus abia acum nu se mută în aceeași verificare; cifrele din foaie sunt ale planului care iese
  p=await open({rows:RS,cyc:'2026-11-02',now:END,ls:{plan_edits:JSON.stringify({vineri:{out:[STD.vineri.list.filter(function(e){return /deadlift|Îndreptări cu bara/i.test(e.name);})[0].name]}})}});
  t=(await check(p)).replace(/\s+/g,' ');var say=t.match(/(\d+) (?:de )?seturi pe săptămână.*Împins (\d+), tras (\d+), picioare (\d+)/);await act(p,'#aziSheet .rb-primary');
  eq(await p.evaluate(function(){var s=planSums(coverDays()),n=[].concat.apply([],coverDays()).map(function(e){return e.name;});return [s.sets,s.push,s.pull,s.legs,new Set(n).size===n.length];}),say.slice(1).map(Number).concat(true),'planul care iese are cifrele din foaie, fără dubluri');await close(p,'dublat');
  // înlocuit fiindcă doare, apoi mutat: rămâne înlocuit și la „Revin la planul antrenorului”, „Cum era” îl duce acasă o singură dată
  p=await open({rows:RS,cyc:'2026-11-02',now:END,ls:{exercise_swaps:JSON.stringify({['marti|'+LG]:'bw_fandari'}),swap_why:JSON.stringify({['marti|'+LG]:{w:'doare'}})}});
  var SN=G.EXERCISE_DB.filter(function(x){return x.id==='bw_fandari';})[0].name;await check(p);
  eq(await p.evaluate(function(n){return _pc.fixes.some(function(y){return y.act==='move'&&y.name===n;});},SN),true,'mută varianta, nu originalul');await act(p,'#aziSheet .rb-primary');
  await p.evaluate(function(){planEditsSheet();});t=await sheet(p);assert(/Fandări în loc\s+vineri · mutat aici din altă zi/.test(t),'spus ca mutat',t);
  var where=function(n){return p.evaluate(function(n){return planWorkouts().filter(function(d){return !!planItem(d,n);});},n);};eq([await where(SN),await where(LG)],[['vineri'],[]],'o singură dată, vineri');
  await p.evaluate(function(n){planEditBack('vineri','move',encKey(n));},SN).catch(function(){});await p.waitForTimeout(300);await ready(p);eq([await where(SN),await where(LG)],[['marti'],[]],'„Cum era”: marți, tot înlocuit');
  await p.evaluate(function(){planUndo();}).catch(function(){});await p.waitForTimeout(300);await ready(p);await p.evaluate(function(){planEditsClear();}).catch(function(){});await p.waitForTimeout(300);await ready(p);
  eq([await where(SN),await where(LG)],[['marti'],[]],'„Revin la planul antrenorului” nu aduce înapoi ce doare');await close(p,'înlocuit și mutat');
  // „Cum era” nu trece de cinci: ziua plină dă înapoi perechea sau spune de ce nu se poate
  p=await open({rows:RS,cyc:'2026-11-02',now:END});await check(p);await act(p,'#aziSheet .rb-primary');
  await p.evaluate(function(n){planEditBack('marti','move',encKey(n));},AB).catch(function(){});await p.waitForTimeout(300);await ready(p);
  eq([await where(AB),await where(LG),await p.evaluate(function(){return Math.max.apply(null,coverDays().map(function(l){return l.length;}));})],[['vineri'],['marti'],5],'se întorc amândouă');
  await close(p,'ziua plină');
  // mutat, apoi înlocuit fiindcă doare: nici „Cum era”, nici „Revin…” nu readuc ce doare
  for(var q5=0;q5<2;q5++){
    p=await open({rows:RS,cyc:'2026-11-02',now:END});await check(p);await act(p,'#aziSheet .rb-primary');
    await p.evaluate(function(n){_swW='doare';planSt.swapAll=false;planSwapWrite('vineri',n,'bw_fandari');location.reload();},LG).catch(function(){});await p.waitForTimeout(300);await ready(p);
    eq([await where(SN),await where(LG)],[['vineri'],[]],'înlocuit vineri');
    await p.evaluate(function(a){if(a[0])planEditsClear();else planEditBack('vineri','move',encKey(a[1]));},[q5,LG]).catch(function(){});await p.waitForTimeout(300);await ready(p);
    eq([await where(SN),await where(LG)],[['marti'],[]],['„Cum era”','„Revin la planul antrenorului”'][q5]+': varianta merge cu el acasă');await close(p,'mutat și înlocuit '+q5);
  }
  // scos fiindcă doare: rămâne scos; adăugat în altă zi și pus la loc: nu apare de două ori
  p=await open({rows:RS,cyc:'2026-11-02',now:END});await p.evaluate(function(n){_outW='doare';planOutDo('marti',encKey(n));},LG).catch(function(){});await p.waitForTimeout(300);await ready(p);
  await p.evaluate(function(){planEditsClear();}).catch(function(){});await p.waitForTimeout(300);await ready(p);eq(await where(LG),[],'scos fiindcă doare: nu revine');await close(p,'scos, doare');
  p=await open({rows:RS,cyc:'2026-11-02',now:END,ls:{plan_edits:JSON.stringify({vineri:{out:[AB]},joi:{add:[{id:G.byName(AB).id,sets:3}]}})}});eq(await where(AB),['joi'],'adăugat joi');
  await p.evaluate(function(n){planEditBack('vineri','out',encKey(n));},AB).catch(function(){});await p.waitForTimeout(300);await ready(p);eq(await where(AB),['vineri'],'pus la loc: o singură dată');await close(p,'dublat la întoarcere');
  // zile schimbate înainte de actualizare; copie veche pe alt telefon; schimbate și puse la loc
  var TD=function(d,t){return JSON.stringify({days:d,ts:new Date(t).getTime()});},F=S(P,{weeks:8,kg:UP,skip:function(w,i){return i===4;}});
  p=await open({prog:P,rows:F,ls:{training_days:TD([0,2,5],'2026-12-24T10:00:00')}});eq(await p.evaluate(function(){return [revNow().kind,revCandidate()];}),['early',null],'vinerea mutată acum două zile: sâmbăta nu e acuzată');await close(p,'mutată înainte');
  p=await open({prog:P,rows:F,ls:{training_days:TD([0,2,4],'2026-10-01T10:00:00')}});eq((await kind(p))[0],'day','zilele alese demult: se judecă');
  eq(await p.evaluate(function(){var f=function(d){localStorage.setItem('training_days',JSON.stringify({days:d,ts:Date.now()}));planSigSync();return revNow().kind;};return [f([0,2,5]),f([0,2,4])];}),['early','day'],'schimbate și puse la loc: judecata rămâne');await close(p,'puse la loc');
  // rămân la mai puține zile: nu e fundătură
  p=await open({prog:prog({days:4}),rows:[]});await p.evaluate(function(){showTab('program');planOpenZile('mereu',getPermPlan().days[3]);});await tick(p);
  await p.locator('#prog-content button',{hasText:'Rămân la 3 zile'}).click();await tick(p);assert(await p.evaluate(function(){var b=[].filter.call(document.querySelectorAll('#prog-content .rb-primary'),function(b){return /Păstrez/.test(b.innerText);})[0];return b&&!b.disabled&&/3 zile pe săptămână/.test(document.getElementById('prog-content').innerText);}),'spune ce înseamnă și se poate păstra');await close(p,'mai puține');
  // răcit la capăt de ciclu: ce era de propus rămâne pentru după
  p=await open({prog:B,rows:S(B,{weeks:30,kg:UP}),cyc:'2026-07-13',now:END,ls:{coach_care:JSON.stringify([{id:'racit',kind:'racit',dur:'zile',from:'2026-12-27',ask:'2026-12-31',ts:1}])}});
  await check(p);eq(await p.evaluate(function(){return [revNow().off,localStorage.getItem('plan_rev'),!!levelUpCandidate()];}),['cold',null,true],'răcit: nimic nu se însemnează ca văzut');await close(p,'răcit');
  // nu mutăm nimic în ziua care lipsește
  p=await open({rows:hist(STD,STDS,{weeks:8,kg:UP,skip:function(w,i){return i===4;}}),cyc:'2026-11-02',now:END});await check(p);
  eq(await p.evaluate(function(){return [revNow().day.wd,_pc.fixes.some(function(y){return y.act==='move'&&y.xdk==='vineri';})];}),[4,false],'vinerea lipsește: nimic nu se mută acolo');await close(p,'ziua care lipsește');

  section('la întâmplare: cifrele din foaie, nicio dublură, cel mult cinci pe zi');
  await Promise.all([{rows:RS,cyc:'2026-11-02',now:END},{prog:prog({days:4}),rows:[]},{prog:P,rows:[]},{prog:prog({days:3,equipment:'dumbbells_bench',experience:'incepator'}),rows:[]}].map(async function(o,i){
    var p=await open(o),bad=await p.evaluate(function(seed){
      var S0=planSay,D0=planDone,out=[],R=function(n){seed=(seed*16807)%2147483647;return seed%n;},ks=coverKeys(),mv=0;planSay=function(){};planDone=function(){};
      for(var t=0;t<60;t++){
        var ed={},sw={},ids=ProgramGenerator.EXERCISE_DB;
        ks.forEach(function(dk){planBase[dk].forEach(function(e){var r=R(9),d=ed[dk]=ed[dk]||{};
          if(r===0&&(d.out||[]).length<2)(d.out=d.out||[]).push(e.name);else if(r===1)(d.sets=d.sets||{})[e.name]=1+R(5);
          else if(r===2){var b=ProgramGenerator.byName(e.name)||{},l=ids.filter(function(x){return x.pattern===b.pattern&&!coverModel(ed,sw).some(function(q){return q.some(function(z){return z.name===x.name;});});});if(l.length)sw[dk+'|'+e.name]=l[R(l.length)].id;}
        });});
        localStorage.setItem('plan_edits',JSON.stringify(Analytics.planEditsClean(ed)));localStorage.setItem('exercise_swaps',JSON.stringify(sw));
        // aplicat ca la pornire
        var M=coverModel(planEditsGet(),sw);swapOriginalByDay={};planAddBy={};planOutBy={};
        ks.forEach(function(dk,i){var e2=planEditsGet()[dk]||{};planOutBy[dk]=e2.out||[];exercises[dk].list=Analytics.planEditsApply(planBase[dk].map(function(e){return Object.assign({target:'8–12'},e);}),e2,function(){return null;}).list.map(function(e){var id=sw[dk+'|'+e.name],b=id&&exById(id);if(b){(swapOriginalByDay[dk]=swapOriginalByDay[dk]||{})[b.name]=e.name;return Object.assign({},e,{name:b.name});}return e;});});
        planCheckSheet();if(!_pc.fixes.length)continue;
        _pc.on=_pc.on.map(function(v){return R(4)?v:!v;});planCheckFit();if(!_pc.on.some(Boolean))continue;
        mv+=_pc.fixes.some(function(y,i){return _pc.on[i]&&y.act==='move';})?1:0;
        var h=planCheckHtml().split('rb-pcsum')[1].replace(/<[^>]+>/g,' ').replace(/\s+/g,' '),w=h.match(/(\d+) (?:de )?seturi pe săptămână.*Împins (\d+), tras (\d+), picioare (\d+)/),fx=JSON.stringify(_pc.fixes.filter(function(y,i){return _pc.on[i];}).map(function(y){return [y.act,y.dk,y.name,y.to||y.xdk];}));
        planCheckDo();var m=coverModel(planEditsGet(),getSwaps()),s=planSums(m),n=[].concat.apply([],m).map(function(e){return e.name;}),n0=[].concat.apply([],M).map(function(e){return e.name;});
        var dub=n.filter(function(x,i){return n.indexOf(x)!==i&&n0.filter(function(y){return y===x;}).length<2;});
        if(!w||[s.sets,s.push,s.pull,s.legs].join()!==w.slice(1).join()||dub.length||m.some(function(l,i){return l.length>planDayCap()&&l.length>M[i].length;})||JSON.stringify(m)===JSON.stringify(M))out.push([t,fx,w&&w.slice(1).join(),[s.sets,s.push,s.pull,s.legs].join(),dub]);
      }
      planSay=S0;planDone=D0;return [out.length,out.slice(0,3)];
    },1234+i*77);
    eq(bad,[0,[]],'șaizeci de planuri stricate de om, programul '+i);await close(p,'la întâmplare '+i);
  }));

  section('ce a scos omul');
  var k=P.schedule[0],SQ=P.exercises[k].list[0].name;
  for(var q=0;q<3;q++){
    var ls={},e={};if(q===0)e[k]={out:[SQ]};if(q===1)P.schedule.forEach(function(d){var x=P.exercises[d];if(x&&x.list)x.list.forEach(function(y){if(/^(squat|lunge)$/.test((G.byName(y.name)||{}).pattern))e[d]={sets:{}},e[d].sets[y.name]=1;});}); // coapsele: câte un set la fiecare
    if(q<2)ls.plan_edits=JSON.stringify(e);else{var sw={};sw[k+'|'+SQ]='bw_dead_bug';ls.exercise_swaps=JSON.stringify(sw);}
    p=await open({prog:P,rows:S(P,{weeks:8,kg:UP}),ls:ls});t=(await check(p)).replace(/\s+/g,' ');
    var u=await p.evaluate(function(){return _pc.fixes.map(function(y){return [y.act,y.kind,y.orig];});});
    eq(q===1?u.map(function(y){return y.slice(0,2);}):u,[q===1?['undo','sets']:['undo',['out','sets','swap'][q],SQ]],'propune înapoi: '+['scos','seturi puține','înlocuit'][q]);assert(/după schimbarea ta, .+ (rămân|rămâne) .+; sub \d+, rezultatele vin mai încet/.test(t),'spune de ce',t);
    if(u.length&&q!==1){await act(p,'#aziSheet .rb-primary');eq((await plan(p))[k][0].split(' ')[0].length>0&&(await p.evaluate(function(a){var x=planItem(a[0],a[1]);return x&&+x.sets;},[k,SQ])),+P.exercises[k].list[0].sets,'e la loc');}
    await close(p,'ce a scos '+q);
  }

  section('engleza, 320 px, tema închisă');
  var EN=[{rows:hist(STD,STDS,{weeks:8,gap:600000,skip:function(w,i){return i===4&&w!==1;}}),now:END},{prog:P,rows:S(P,{weeks:8}).concat(many('rating',function(){return {exercise:'sleep',note:'4'};}))},{prog:P,rows:S(P,{weeks:8})},{prog:PS,rows:S(PS,{weeks:8}).concat(many('masuratoare',function(i){return {weight:79+5*i/28};}))},
    {prog:P,rows:S(P,{weeks:8,gap:480000,skip:function(w,i){return i===[0,2,4][w%3]||w===5;}})},{prog:P,rows:[]},{prog:P,rows:S(P,{weeks:8,kg:UP}),ls:{plan_edits:JSON.stringify((function(){var e={};e[k]={out:[SQ]};return e;})())}},{prog:B,rows:S(B,{weeks:30,kg:UP}),cyc:'2026-07-13',now:END},{rows:RS,cyc:'2026-11-02',now:END},{prog:P,rows:S(P,{weeks:8}),ls:{workout_time:'30'}}];
  async function en(o,i){
    var p=await open(Object.assign({lang:'en',w:320,h:568,mode:'dark'},o)),a=await p.evaluate(function(){return (document.querySelector('.coach-card')||{innerText:''}).innerText;}),t=await check(p);
    t=a+'\n'+t+'\n'+await p.evaluate(function(){return document.getElementById('prog-content').innerText;});
    assert(!RO_LEFT.test(t)&&!/\b(seturi|zile|scot|acum|doar|pune|nu|antrenamente|somn)\b/i.test(t),'engleza '+i,t.match(/[^\n]*([ăâîșțĂÂÎȘȚ]|\b(seturi|zile|scot|acum|doar|pune|nu|antrenamente|somn)\b)[^\n]*/gi));
    await wide(p,'engleza '+i);await shot(p,'en-'+i);await close(p,'engleza '+i);
  }
  for(var x=0;x<EN.length;x+=4)await Promise.all(EN.slice(x,x+4).map(function(o,j){return en(o,x+j);}));
  await browser.close();
  console.log('\n══════ REZULTAT: '+pass+' PASS · '+fail+' FAIL ══════');process.exit(fail?1:0);
})().catch(function(e){console.log(e);process.exit(1);});
