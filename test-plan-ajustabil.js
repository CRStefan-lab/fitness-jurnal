// Verificările v237 și v240 — planul ajustat de om și „Verifică-mi planul” (ownerul, 26 dec 2026: „să pot eu să intru în plan și să mi le
// modific de acolo… sau un buton în care să-i dau antrenorului să mai analizeze”, fără să se schimbe programul altora):
//   • regulile pure (planEditsClean, planEditsApply, planCheck, realMinutes);
//   • PAZA: pe programele făcute de aplicație verificarea nu găsește nimic (antrenorul nu-și contrazice generatorul), iar fără
//     plan_edits niciun program nu se schimbă;
//   • Plan → „Exercițiile mele”: scot, pun la loc, alte seturi, adaug, „M-am răzgândit”, plafoanele, 30 de minute, planul refăcut;
//   • „Verifică-mi planul” pe programul standard; ro + en, 375 / 320 px, deschis + închis.
//   node test-plan-ajustabil.js   (Playwright cu Chromium; ONLY=reguli doar regulile; SHOTS=dosar salvează și capturi)
var fs=require('fs'),path=require('path');
var G=require('./generator.js'),A=require('./analytics.js'),M=require('./motor.js');
var ROOT=__dirname,SHOTS=process.env.SHOTS||'';
var pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got).slice(0,900):''));}}
function eq(a,b,msg){assert(JSON.stringify(a)===JSON.stringify(b),msg,a);}
function section(t){console.log('\n▸ '+t);}
function info(ex){return Object.keys(ex).filter(function(k){return ex[k].list.some(function(e){return e.star;});}).map(function(k){return {dk:k,items:ex[k].list.map(function(e){var d=G.byName(e.name)||{};return {name:e.name,sets:+e.sets,star:!!e.star,pattern:d.pattern,sub:d.sub,big:!!d.compound,half:d.half,risky:!!d.risky};})};});}
var HTML=fs.readFileSync(path.join(ROOT,'index.html'),'utf8'),i0=HTML.indexOf('var exercises={');
var STD=new Function(HTML.slice(i0,HTML.indexOf('};',i0)+2)+';return exercises')();

section('regulile: schimbările omului');
(function(){
  eq(A.planEditsClean(null),{},'nimic');eq(A.planEditsClean([1]),{},'listă în loc de obiect');
  eq(A.planEditsClean({luni:{out:['A','A',3],sets:{B:9,C:2},add:[{id:'x'},{id:'x'},null]},marti:{}}),{luni:{out:['A'],sets:{C:2},add:[{id:'x',sets:3}]}},'curățate');
  var L=[{star:true,name:'A',sets:4,target:'8–12'},{name:'B',sets:3,target:'10–15'}],mk=function(id){return id==='n'?{name:'N',target:'10–15'}:null;};
  var r=A.planEditsApply(L,{out:['A'],add:[{id:'n',sets:3},{id:'lipsa',sets:3}]},mk);
  eq(r.list.map(function(e){return [e.name,!!e.star];}),[['B',true],['N',false]],'fără exercițiul de bază, primul rămas îi ia locul');eq(r.ds,-1,'4 seturi scoase, 3 adăugate');
  eq(L[0].name+L[1].star,'Aundefined','lista programului nu se atinge');
  eq(A.planEditsApply(L,{out:['A','B']},mk).list.length,1,'ziua nu rămâne goală');
  r=A.planEditsApply(L,{sets:{A:3}},mk);eq([r.list[0].sets,r.list[0].sets0,r.ds],[3,4,-1],'alte seturi');
  eq(A.planEditsApply(L,{out:['Z']},mk).list.length,2,'un nume care nu e în program nu schimbă nimic');
  eq([A.planEditsDuration('~50 min',-3),A.planEditsDuration('~50 min',0)],['~41 min','~50 min'],'durata');
  var R=[];[1,2,3].forEach(function(d){for(var k=0;k<10;k++)R.push({type:'antrenament',date:'0'+d+'.12.2026',sts:1e12+d*864e5+k*(d*300000)});});
  eq(A.realMinutes(R),90,'cât a ținut de fapt: mediana din 45, 90 și 135');
  eq(A.realMinutes(R.slice(0,20)),null,'sub trei antrenamente nu spun nimic');
})();

// Ce primește verificarea din motor (v244): ce lucrează fiecare exercițiu, durata, țintele, ziua din săptămână
function mot(goal,exp,idx){var T=M.targetsFor(goal,exp);return {load:function(n){return M.loadOf(G.byName(n));},minutes:function(l){return M.minutesOf(l.map(function(e){return {ex:G.byName(e.name),sets:e.sets,star:e.star};}));},max:T.minutes,small:T.small,idx:idx};}
var IX={luni:0,marti:1,joi:3,vineri:4};
var KNEE=function(){return {id:'bw_sliding_leg_curl',name:'Leg curl cu prosop pe podea'};};
section('regulile: verificarea');
(function(){
  var n=0,bad={};
  ['incepator','intermediar'].forEach(function(exp){[['bodyweight',false],['home_min',false],['home_min',true],['gym',true],['gantere'],['bara'],['kettlebell'],['elastic'],['minge','chingi']].forEach(function(g){
    var gear=typeof g[1]==='boolean'?{equipment:g[0],hasBara:g[1]}:G.homeProfile(g);
    [2,3,4,5,6].forEach(function(days){['fit','slabit','recomp','masa'].forEach(function(goal){[30,65].forEach(function(age){['M','F'].forEach(function(sex){['echilibrat','glute'].forEach(function(emph){
      var r=G.generateProgram(Object.assign({sex:sex,age:age,height:170,weight:75,experience:exp,days:days,goal:goal,emphasis:emph,morningRoutine:false},gear));if(r.errors)return;n++;
      var ix={};r.schedule.forEach(function(k,i){if(ix[k]==null)ix[k]=i;});
      var c=A.planCheck(Object.assign({days:info(r.exercises),mode:A.volumeMeasure(goal).mode,exp:exp!=='incepator',knee:KNEE},mot(goal,exp,ix)));
      if(c.fixes.length||c.low.length)bad[exp+'/'+g+'/'+days+'/'+emph+': '+c.fixes.map(function(f){return f.why+' '+f.name+(f.x?' ~ '+f.x:'');}).join(', ')+' '+c.low]=1;
    });});});});});
  });});
  assert(n>1500,'programe verificate',n);eq(Object.keys(bad),[],'antrenorul nu-și contrazice generatorul');
  var D=info(STD),SM=mot('recomp','intermediar',IX),CK=function(o){return A.planCheck(Object.assign({days:D},SM,o));},c=CK({});
  eq(c.fixes.map(function(f){return f.name+':'+f.why;}),['Sumo squat cu ganteră:same','Fluturări gantere bancă înclinată:many','Deadlift cu bara (când ești pregătit):twice','Step-back lunges:once'],'programul standard, fără istoric');
  eq([c.before.sets,c.after.sets,c.after.push,c.after.pull,c.after.legs],[62,52,10,7,14],'seturile');
  var PAINF=function(f){return f.why==='pain';};
  c=CK({pain:{'Pullover cu ganteră pe bancă plată':{date:'05.11.2026',lvl:3,n:2}}});
  eq(c.fixes.filter(PAINF).map(function(f){return [f.act,f.why,f.soft];}),[['out','pain',true]],'durerea ușoară: spusă, nebifată');
  eq([[6,1],[6,2]].map(function(x){return CK({pain:{'Pullover cu ganteră pe bancă plată':{date:'05.11.2026',lvl:x[0],n:x[1]}}}).fixes.filter(PAINF)[0].soft;}),[true,false],'notată o singură dată: nebifată; de două ori: bifată');
  c=CK({mode:'growth'});eq(c.fixes.map(function(f){return f.why;}),['twice','once'],'la „Masă musculară” nu scoate doar fiindcă sunt multe');
  c=CK({hist:{trained:{luni:5,marti:2},done:{'Împins gantere bancă înclinată':5}}});
  assert(c.fixes.some(function(f){return f.why==='notdone'&&f.dk==='luni';})&&!c.fixes.some(function(f){return f.why==='notdone'&&f.dk==='marti';}),'„nu l-ai mai făcut” doar în ziua făcută de cel puțin trei ori',c.fixes);
  assert(Math.min(c.after.push,c.after.pull,c.after.legs)>=4,'nicio familie sub 4 seturi',c.after);
  D.forEach(function(d){assert(d.items.length-c.fixes.filter(function(f){return f.dk===d.dk&&f.act==='out';}).length>=3,'ziua rămâne cu cel puțin trei: '+d.dk);});
  // planul întreg al ownerului (17 exerciții, 57 de seturi): ce lipsește vine din ce s-a scos, iar coapsele și spatele coapsei au două zile
  c=CK({exp:true,knee:KNEE});
  eq(c.fixes.map(function(f){return [f.dk,f.name,f.act,f.act==='knee'?f.to+' '+f.toSets:f.act==='move'?f.xdk+' / '+f.back.name+' / '+f.less.name+' '+f.less.to:f.to||0];}),[['marti','Sumo squat cu ganteră','out',0],['luni','Fluturări gantere bancă înclinată','out',0],['vineri','Deadlift cu bara (când ești pregătit)','knee','Leg curl cu prosop pe podea 3'],['marti','Step-back lunges','move','vineri / Abdomene cu greutate / Hip thrust cu bara pe bancă plată 3'],['marti','Ridicări pe vârfuri','sets',4],['marti','Abdomene cu greutate','sets',4]],'ce propune cuiva cu experiență');
  eq(c.after,{ex:17,sets:57,push:10,pull:7,legs:17},'57 de seturi');
  eq(CK({exp:true}).fixes.map(function(f){return f.act;}),['out','out','out','move','sets'],'fără exercițiu potrivit: îndreptările doar ies');
  eq(CK({exp:true,mode:'growth',knee:KNEE}).fixes.map(function(f){return f.act;}),['out','move'],'„Masă musculară”: nu umple nimic');
  eq(CK({exp:true,knee:KNEE,pain:{'Abdomene cu greutate':{date:'05.12.2026',lvl:6,n:2}}}).fixes.filter(function(f){return f.name==='Abdomene cu greutate';}).length,0,'unde doare des nu cere seturi în plus');
  eq(A.planCheck({days:D,exp:true,knee:KNEE}).fixes.map(function(f){return f.act;}).indexOf('move'),-1,'fără motor nu mută nimic');
  // ce pierzi când scoți
  var W=function(n,l){var q=null;(l||D).forEach(function(d){d.items.forEach(function(e){if(e.name===n)q=A.planOutAdvice(l||D,d.dk,n);});});return [q.kind,q.keep,q.left];};
  eq([W('Ridicări pe vârfuri'),W('Bent-over row cu bara'),W('Sumo squat cu ganteră'),W('Fluturări gantere bancă înclinată'),W('Împins gantere deasupra capului (bancă 80–90°)'),W('Flexii biceps alternante')],[['only',true,0],['fam',true,3],['same',false,7],['ok',false,7],['low',true,3],['help',false,0]],'ce spune la scos');
  var D2=D.map(function(d){return {dk:d.dk,items:d.items.filter(function(e){return e.name!=='Sumo squat cu ganteră';}).concat(d.dk==='marti'?[{name:'Leg curl',sets:3,pattern:'hinge',sub:'knee',big:true}]:[])};});
  eq([W('Leg curl',D2),W('Goblet squat',D2)],[['knee',true,11],['low',true,3]],'singurul pentru spatele coapsei din genunchi; genuflexiunea fără dublura ei');
  eq(A.planOutAdvice(D,'luni','Nu există'),null,'necunoscut');
  // orice istoric: niciodată sub 4 seturi, niciodată sub trei exerciții
  var worst=9;for(var m=0;m<64;m++){var tr={},dn={};D.forEach(function(d,i){tr[d.dk]=4;d.items.forEach(function(e,j){if((m*7+i*5+j*3)%4)dn[e.name]=1;});});var q=CK({hist:{trained:tr,done:dn}});worst=Math.min(worst,q.after.push,q.after.pull,q.after.legs);D.forEach(function(d){worst=Math.min(worst,d.items.length-q.fixes.filter(function(f){return f.dk===d.dk&&f.act==='out';}).length+1);});}
  assert(worst>=4,'paza, pe 64 de istorice',worst);
  var h=A.planHistory([{type:'antrenament',date:'01.12.2026',exercise:'A'},{type:'antrenament',date:'01.12.2026',exercise:'B'},{type:'antrenament',date:'01.01.2026',exercise:'C'},{type:'durere',date:'02.12.2026',exercise:'umar',ex:'A',reps:'5'},{type:'durere',date:'03.12.2026',exercise:'umar',ex:'',reps:'5'}],[{dk:'luni',names:['A','B','C']}],A.dayNum('26.12.2026'),0);
  eq(h,{hist:{trained:{luni:1},done:{A:1,B:1}},pain:{A:{date:'02.12.2026',lvl:5,n:1}}},'istoricul');
  var PZ=function(l){return Object.keys(A.planHistory(l.map(function(x){return {type:'durere',date:x[0]+'.12.2026',exercise:x[1],ex:x[2],reps:x[3]};}),[],A.dayNum('26.12.2026'),0).pain);};
  eq([PZ([['11','sold','A','3'],['14','sold','','0']]),PZ([['11','sold','A','3'],['14','umar_st','','0']]),PZ([['11','sold','A','3'],['12','sold','A','4'],['14','sold','','0']]),PZ([['10','sold','','0'],['11','sold','A','3']])],[[],['A'],['A'],['A']],'o durere notată o dată și trecută de atunci nu mai contează');
})();
function done(){console.log('\n══════ REZULTAT: '+pass+' PASS · '+fail+' FAIL ══════');process.exit(fail?1:0);}
if(process.env.ONLY==='reguli')done();

var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright).');process.exit(1);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var NOW='2026-12-26T10:00:00',RO_LEFT=/[ăâîșțĂÂÎȘȚ]/;
var SUMO='Sumo squat cu ganteră',FLUT='Fluturări gantere bancă înclinată',PULL='Pullover cu ganteră pe bancă plată',DEAD='Deadlift cu bara (când ești pregătit)',ABD='Abdomene cu greutate';
// Patru săptămâni pe programul standard, seturi la 9 minute; fără deadlift; durere la pullover (3) și la abdomene (6)
function hist(){
  var out=[],K={luni:0,marti:1,joi:3,vineri:4},N=['LUNI','MARȚI','MIERCURI','JOI','VINERI'];
  for(var w=0;w<4;w++)Object.keys(K).forEach(function(dk){
    var d=new Date(2026,10,23+w*7+K[dk],18,0),ro=String(d.getDate()).padStart(2,'0')+'.'+String(d.getMonth()+1).padStart(2,'0')+'.'+d.getFullYear(),k=0;
    STD[dk].list.forEach(function(e){if(e.name===DEAD)return;for(var s=1;s<=e.sets;s++)out.push({type:'antrenament',date:ro,day:N[K[dk]],exercise:e.name,set:s,reps:12,kg:10,ts:d.getTime()+k*540000,sts:d.getTime()+(k++)*540000});});
  });
  out.push({type:'durere',date:'26.11.2026',day:'JOI',exercise:'umar_st',reps:'3',note:'',ex:PULL,ts:1},{type:'durere',date:'11.12.2026',day:'VINERI',exercise:'sold',reps:'6',note:'',ex:ABD,ts:2},{type:'durere',date:'18.12.2026',day:'VINERI',exercise:'sold',reps:'4',note:'',ex:ABD,ts:3});
  return out;
}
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
    var page=await ctx.newPage();page._errors=[];page._ctx=ctx;
    page.on('pageerror',function(e){page._errors.push(e.message);});
    await page.clock.install({time:new Date(NOW)});
    await page.goto('http://app.local/index.html');
    await page.evaluate(function(a){
      localStorage.clear();localStorage.setItem('onboarding_done','1');
      if(a.prog){localStorage.setItem('custom_program',JSON.stringify(a.prog));localStorage.setItem('user_profile',JSON.stringify(Object.assign({},a.prog.profile,{bodySet:1})));}
      else localStorage.setItem('legacy_program','1');
      localStorage.setItem('fitness_jurnal_v1',JSON.stringify({version:1,rows:a.rows||[]}));
      localStorage.setItem('program_cycle_start','2026-12-07');
      localStorage.setItem('app_lang',a.lang||'ro');localStorage.setItem('ask_rate','0');localStorage.setItem('kp_used','1');
      if(a.mode)localStorage.setItem('app_mode',a.mode);
      Object.keys(a.ls||{}).forEach(function(k){localStorage.setItem(k,a.ls[k]);});
    },o);
    await page.reload();await ready(page);await ex(page);
    return page;
  }
  async function ready(page){await page.waitForFunction(function(){return typeof planCheckSheet==='function'&&document.readyState==='complete';});await page.clock.runFor(900);}
  async function ex(page){await page.evaluate(function(){showTab('program');planGo('ex');});await tick(page);}
  async function tick(page){await page.clock.runFor(400);await page.waitForTimeout(60);}
  // o acțiune care reîncarcă pagina
  async function act(page,sel,txt){var l=page.locator(sel,txt?{hasText:txt}:{}).first();await Promise.all([page.waitForNavigation(),l.click()]);await ready(page);await tick(page);}
  async function tap(page,sel,txt){await page.locator(sel,txt?{hasText:txt}:{}).first().click();await tick(page);}
  function plan(page){return page.evaluate(function(){var o={};['luni','marti','joi','vineri'].forEach(function(k){o[k]=exercises[k].list.map(function(e){return e.name+':'+e.sets+(e.star?'*':'');});});return o;});}
  async function sheet(page){await tick(page);return page.evaluate(function(){var s=document.getElementById('aziSheet');return s.classList.contains('show')?s.innerText:'';});}
  // verificarea planului, de la verdict la săptămâna de la sfârșit; pick(cheia, răspunsul propus) = răspunsul (implicit cel propus: „da”, la o durere ușoară „nu”)
  var DO='#prog-content .vf-a .rb-primary';
  async function prog0(page){await tick(page);return page.evaluate(function(){return document.getElementById('prog-content').innerText;});}
  async function check(page,pick){
    await page.evaluate(function(){showTab('program');planCheckSheet();});var t=await prog0(page),st;
    for(var g=0;g<20;g++){
      st=await page.evaluate(function(){if(_vf.pg==='v')vfStep(1);var i=vfCur();return _vf.pg==='z'||!i?null:[i.k,i.y&&i.y.soft?'nu':'da'];});t+='\n'+await prog0(page);
      if(!st)return t;await page.evaluate(function(a){vfAnswer(a);},pick?pick(st[0],st[1]):st[1]);
    }
    return t;
  }
  async function body(page){return page.evaluate(function(){return document.getElementById('prog-content').innerText;});}
  async function wide(page,msg){var r=await page.evaluate(function(){var w=innerWidth,bad=[];document.querySelectorAll('#aziSheet.show *, #prog-content *').forEach(function(e){var b=e.getBoundingClientRect();if(b.width&&b.right>w+1&&!/rb-bleed/.test(e.className))bad.push(e.className||e.tagName);if(e.children.length===0&&e.textContent.trim()&&b.width&&parseFloat(getComputedStyle(e).fontSize)<13)bad.push('mic: '+e.textContent.slice(0,30));});return bad;});eq(r,[],msg+': încape, nicio literă sub 13 px');}
  async function shot(page,n){if(!SHOTS)return;await tick(page);await page.screenshot({path:path.join(SHOTS,n+'.png')});}
  var enc=function(n){return encodeURIComponent(n).replace(/'/g,'%27');};
  async function exSheet(page,dk,n){await page.evaluate(function(a){planExSheet(a[0],a[1]);},[dk,enc(n)]);return sheet(page);}

  section('fără schimbări: programul standard e exact cel scris');
  var p=await open({rows:hist()}),P0=await plan(p);
  Object.keys(P0).forEach(function(k){eq(P0[k],STD[k].list.map(function(e){return e.name+':'+e.sets+(e.star?'*':'');}),k);});
  var t=await body(p);assert(!/Verifică-mi planul/.test(t)&&!/Schimbările mele/.test(t)&&(t.match(/Adaug un exercițiu/g)||[]).length===4,'rândurile noi',t.slice(0,500));
  await p.evaluate(function(){planGo('main');});await tick(p);eq(await p.evaluate(function(){return [].map.call(document.querySelectorAll('#prog-content .rb-primary'),function(b){return b.innerText;});}),['Verifică-mi planul'],'butonul mare e în Plan, singurul plin');await p.evaluate(function(){planGo('ex');});await tick(p);
  await shot(p,'1-exercitiile-mele');

  section('îl scot, îl pun la loc');
  t=await exSheet(p,'marti',SUMO);assert(/Câte seturi/.test(t)&&/acum 3 seturi/.test(t)&&/Îl scot din plan/.test(t),'foaia exercițiului',t);await shot(p,'2-foaia-exercitiului');
  await tap(p,'#aziSheet .rb-opt','Îl scot din plan');t=await sheet(p);
  assert(/Poți să-l scoți\. Aceeași mișcare o ai și la .*Marți rămâi cu 4 exerciții\./.test(t.replace(/\s+/g,' ')),'ce urmează',t);await shot(p,'3-il-scot');
  await p.evaluate(function(){aziSheetDismiss();});t=await sheet(p);assert(/Câte seturi/.test(t),'× duce înapoi în foaia exercițiului');
  await tap(p,'#aziSheet .rb-opt','Îl scot din plan');await act(p,'#aziSheet .rb-primary');
  var P=await plan(p);assert(P.marti.length===4&&P.marti.join().indexOf(SUMO)<0,'a plecat',P.marti);eq([P.luni,P.joi,P.vineri],[P0.luni,P0.joi,P0.vineri],'celelalte zile neatinse');
  eq(await p.evaluate(function(){return [exercises.marti.duration,localStorage.getItem('custom_program'),loadStore().rows.filter(function(r){return r.exercise==='Sumo squat cu ganteră';}).length];}),['~36 min',null,12],'durata, programul nerescris, jurnalul întreg');
  t=await body(p);assert(/Am scos din plan:/.test(t)&&/M-am răzgândit/.test(t)&&/Schimbările mele/.test(t),'mesajul',t.slice(0,400));await shot(p,'4-dupa');
  await act(p,'.rb-undo','M-am răzgândit');eq(await plan(p),P0,'„M-am răzgândit”');
  await exSheet(p,'marti',SUMO);await tap(p,'#aziSheet .rb-opt','Îl scot din plan');await act(p,'#aziSheet .rb-primary');
  await tap(p,'#prog-content .rb-rowlink','Schimbările mele');t=await sheet(p);assert(/marți · scos/.test(t),'lista',t);await shot(p,'5-schimbarile-mele');
  await act(p,'#aziSheet .rb-undo','Pun la loc');eq(await plan(p),P0,'„Pun la loc”');eq(await p.evaluate(function(){return localStorage.getItem('plan_edits');}),null,'nu rămâne nimic scris');

  section('câte seturi');
  await exSheet(p,'luni','Triceps cu gantere (deasupra capului)').catch(function(){});
  var first=P0.luni[0].split(':')[0];await exSheet(p,'luni',first);await tap(p,'#aziSheet .rb-opt','Câte seturi');await shot(p,'6-cate-seturi');
  await act(p,'#aziSheet .rb-setn .rb-pill','3');P=await plan(p);eq(P.luni[0],first+':3*','trei în loc de patru');t=await body(p);assert(/4 seturi în program/.test(t),'spus în listă');
  eq(await p.evaluate(function(){return effectiveSets(exercises.luni.list[0],0);}),3,'și în antrenament');

  section('adaug');
  await p.evaluate(function(){planAddSheet('luni');});t=await sheet(p);assert(/deja 5 exerciții/.test(t)&&!/Biceps/.test(t),'la cinci nu mai încape',t);
  await p.evaluate(function(){closeAziSheet(true);planAddSheet('joi');});t=await sheet(p);assert(/Gambe\s+3 seturi pe săptămână/.test(t),'grupele, cu ce ai deja',t);await shot(p,'7-adaug');
  await tap(p,'#aziSheet .rb-opt','Fesieri');t=await sheet(p);assert(/Nu apar aici:/.test(t),'ce ai în altă zi',t);await wide(p,'lista');await shot(p,'8-adaug-lista');
  var nm=await p.evaluate(function(){return document.querySelector('#aziSheet .rb-opt b').textContent;});
  await tap(p,'#aziSheet .rb-opt');t=await sheet(p);assert(t.indexOf(nm)>=0&&/Îl adaug/.test(t)&&/joi · 3 seturi ×/.test(t),'fișa lui',t.slice(-300));
  await act(p,'#aziSheet .rb-primary');P=await plan(p);assert(P.joi.length===P0.joi.length+1&&/:3$/.test(P.joi.slice(-1)[0]),'e în plan',P.joi);
  t=await body(p);assert(/adăugat de tine/.test(t),'însemnat');
  // un exercițiu adăugat se poate înlocui și scoate
  var ad=P.joi.slice(-1)[0].replace(/:3$/,'');await p.evaluate(function(n){var o=swapOptions(n,'joi',3);planSwapWrite('joi',n,o.alts[0].id);},ad);await p.reload();await ready(p);await ex(p);
  P=await plan(p);assert(P.joi.length===P0.joi.length+1&&P.joi.slice(-1)[0].indexOf(ad)<0,'înlocuit',P.joi);
  await exSheet(p,'joi',P.joi.slice(-1)[0].replace(/:3$/,''));await tap(p,'#aziSheet .rb-opt','Îl scot din plan');await act(p,'#aziSheet .rb-primary');P=await plan(p);eq(P.joi,P0.joi,'scos cu totul');
  eq(await p.evaluate(function(){return localStorage.getItem('exercise_swaps');}),'{}','fără înlocuire rămasă');
  await tap(p,'#prog-content .rb-rowlink','Schimbările mele');await act(p,'#aziSheet .sh-done1');eq(await plan(p),P0,'„Revin la programul întreg”');
  eq(p._errors,[],'fără erori');await p._ctx.close();

  section('planul recomandat, dintr-o atingere');
  p=await open({rows:hist().filter(function(r){return r.type!=='durere'||r.date==='26.11.2026';}).concat([{type:'durere',date:'27.11.2026',day:'VINERI',exercise:'umar_st',reps:'0',note:'',ex:'',ts:9}]),w:360,h:640});
  P0=await plan(p);t=await check(p);await shot(p,'20-recomandat');await wide(p,'planul recomandat');
  assert(await p.evaluate(function(){return _pc.fixes.length;})===6&&/57 de seturi pe săptămână, acum sunt 62/.test(t.replace(/\s+/g,' '))&&!/durere/.test(t),'șase lucruri, fără durerea trecută',t);
  assert(/Ridicări pe vârfuri\s+mai multe seturi, acum 3\s+4 seturi/.test(t)&&/faci 3 seturi, ca ziua să nu se lungească/.test(t),'seturile spuse',t);
  await act(p,DO);P=await plan(p);await shot(p,'21-planul-nou');
  eq(P.marti,['Goblet squat:4*','Îndreptări românești cu gantere:4*','Ridicări pe vârfuri:4',ABD+':4'],'marți');
  eq([P.luni.length,P.joi.length],[4,4],'celelalte zile');eq(P.vineri,['Hip thrust cu bara pe bancă plată:3*','Împins gantere bancă orizontală 0°:3*','Ramat un braț sprijinit pe bancă:3','Step-back lunges:3','Leg curl cu prosop pe podea:3'],'vineri');
  eq(await p.evaluate(function(){return [planItem('vineri','Step-back lunges').target,planItem('marti','Abdomene cu greutate').target];}),[STD.marti.list.filter(function(e){return e.name==='Step-back lunges';})[0].target,STD.vineri.list.filter(function(e){return e.name===ABD;})[0].target],'ținta merge cu exercițiul mutat');
  eq(await p.evaluate(function(){return exercises.vineri.list[4].target;}),'10–15','ținta exercițiului nou');
  t=await check(p);assert(/Planul tău rămâne așa/.test(t)&&await p.evaluate(function(){return planSums(coverDays()).sets;})===57,'a doua oară e bun',t);await p.evaluate(function(){planGo('ex');});
  section('la scos: ce pierzi, apoi „nu pot să-l fac”');
  await exSheet(p,'marti','Goblet squat');await tap(p,'#aziSheet .rb-opt','Îl scot din plan');t=await sheet(p);await shot(p,'22-l-as-pastra');await wide(p,'l-aș păstra');
  assert(/Eu l-aș păstra/.test(t)&&/coapsele rămân cu 3 seturi pe săptămână\. Sub 4, rezultatele vin mai încet/.test(t)&&/Îl scot totuși/.test(t),'spune ce pierzi',t);
  eq(await p.evaluate(function(){return [].map.call(document.querySelectorAll('#aziSheet .rb-primary'),function(b){return b.innerText;});}),['Îl păstrez'],'butonul plin e păstrarea');
  await tap(p,'#aziSheet .rb-primary');assert(await p.evaluate(function(){return !document.getElementById('aziSheet').classList.contains('show')&&planItem('marti','Goblet squat');}),'păstrat: foaia se închide, exercițiul rămâne');
  await exSheet(p,'marti','Ridicări pe vârfuri');await tap(p,'#aziSheet .rb-opt','Îl scot din plan');t=await sheet(p);assert(/lucrează direct gambele/.test(t.replace(/\s+/g,' ')),'gambele',t);
  if(/Nu pot să-l fac/.test(t)){await tap(p,'#aziSheet .btn-ghost','Nu pot să-l fac');t=await sheet(p);assert(/De ce vrei să-l schimbi\?/.test(t),'întâi motivul (v241)',t);
    await p.evaluate(function(){closeAziSheet(true);planExSheet('marti',encKey('Ridicări pe vârfuri'),1);});t=await sheet(p);assert(/Variante pentru gambe/i.test(t.replace(/\s+/g,' ')),'variantele',t);
    eq(await p.evaluate(function(){var b=document.getElementById('exAlts').getBoundingClientRect();return b.top>0&&b.top<innerHeight;}),true,'variantele se văd');await shot(p,'23-variante');}else assert(false,'are variante',t);
  await exSheet(p,'marti','Ridicări pe vârfuri');await tap(p,'#aziSheet .rb-opt','Îl scot din plan');await act(p,'#aziSheet .rb-primary','Îl scot');P=await plan(p);eq(P.marti.length,3,'scos dacă vrea');
  eq(p._errors,[],'fără erori');await p._ctx.close();

  section('verifică-mi planul');
  p=await open({rows:hist()});t=await check(p);await shot(p,'9-verificare');await wide(p,'verificarea');
  eq(await p.evaluate(function(){return _pc.fixes.length;}),7,'șapte lucruri');assert(/56 de seturi pe săptămână, acum sunt 62/.test(t.replace(/\s+/g,' ')),'seturile',t);
  assert(/cam 1\d\d de minute, planul e făcut pentru 50/.test(t.replace(/\s+/g,' ')),'cât țin de fapt',t);
  eq(await p.evaluate(function(){return _pc.fixes.map(function(f,i){return f.name+'|'+f.act+'|'+f.why+'|'+_pc.on[i];}).sort();}),[FLUT+'|out|many|true',SUMO+'|out|same|true','Step-back lunges|move|once|true','Ridicări pe vârfuri|sets|few|true',PULL+'|out|pain|false',DEAD+'|knee|notdone|true',ABD+'|swap|pain|true'].sort(),'ce propune; la durerea ușoară antrenorul lasă cum e');
  eq(await p.evaluate(function(){return document.querySelectorAll('#prog-content .rb-primary').length;}),1,'un singur buton plin');
  t=await check(p,function(k,v){return k.indexOf(FLUT)>=0?'nu':v;});assert(/59 de seturi pe săptămână/.test(t),'socoteala urmează răspunsurile',t);
  await p.evaluate(function(){localStorage.removeItem('plan_rev');});t=await check(p,function(){return 'da';});assert(/53 de seturi/.test(t),'cu tot cu pullover: 53',t);
  await act(p,DO);P=await plan(p);
  eq([P.luni.length,P.marti.length,P.joi.length,P.vineri.length],[4,4,3,5],'planul promis');assert(/Plank/.test(P.marti.join())&&P.marti.join().indexOf(ABD)<0,'plank în locul abdomenelor, în ziua nouă',P.marti);
  eq(await p.evaluate(function(){return loadStore().rows.length;}),hist().length,'jurnalul întreg');
  t=await body(p);assert(/Am făcut 8 schimbări/.test(t),'mesajul: șapte la exerciții și perechile');await shot(p,'10-dupa-verificare');
  t=await check(p);assert(/Planul tău rămâne așa/.test(t)&&await p.evaluate(function(){return planSums(coverDays()).sets;})===53,'a doua oară nu mai e nimic',t);await shot(p,'11-e-bun');
  await p.evaluate(function(){planGo('main');});await act(p,'.rb-undo','M-am răzgândit');eq(await plan(p),P0,'înapoi, dintr-o atingere');
  // antrenamentul merge pe planul scurtat, iar copia îl duce
  eq(await p.evaluate(function(){return [BACKUP_KEYS.indexOf('plan_edits')>=0,PLAN_KEYS.indexOf('plan_edits')>=0];}),[true,true],'în copie și în „M-am răzgândit”');
  eq(p._errors,[],'fără erori');await p._ctx.close();

  section('30 de minute, programul făcut de aplicație, planul refăcut');
  p=await open({ls:{workout_time:'30',plan_edits:JSON.stringify({marti:{out:[SUMO]}})}});t=await body(p);assert(!/Adaug un exercițiu|Verifică-mi/.test(t)&&/30 de minute/.test(t),'la 30 de minute: spus de ce lipsesc',t.slice(0,400));
  t=await exSheet(p,'marti','Goblet squat');assert(!/Îl scot din plan/.test(t),'nici în foaie');await p._ctx.close();
  var g=JSON.parse(JSON.stringify(G.generateProgram({sex:'F',age:35,height:165,weight:62,experience:'incepator',equipment:'home_min',hasBara:false,days:3,goal:'fit',emphasis:'echilibrat',morningRoutine:false})));
  p=await open({prog:g});t=await check(p);assert(/Planul tău e bun pentru început/.test(t),'program nou: e bun',t);
  var k0=await p.evaluate(function(){return planWorkouts()[0];});
  await p.evaluate(function(k){closeAziSheet(true);planAddSheet(k);},k0);t=await sheet(p);assert(/deja 4 exerciții/.test(t),'începător: patru',t);
  await p.evaluate(function(k){closeAziSheet(true);planOutDo(k,encKey(exercises[k].list[1].name));},k0).catch(function(){});await p.waitForTimeout(300);await ready(p);
  eq(await p.evaluate(function(k){return [exercises[k].list.length,JSON.parse(localStorage.getItem('custom_program')).exercises[k].list.length];},k0),[3,4],'programul păstrat nu e rescris');
  await p.evaluate(function(){planSetGear('bodyweight');}).catch(function(){});await p.waitForTimeout(300);await ready(p);
  t=await p.evaluate(function(){showTab('program');return document.getElementById('prog-content').innerText+localStorage.getItem('plan_edits');});assert(/pentru planul vechi/.test(t)&&/null$/.test(t),'plan refăcut: schimbările pleacă și o spune',t.slice(0,600));
  eq(p._errors,[],'fără erori');await p._ctx.close();

  section('engleza, 320 px, tema închisă');
  p=await open({rows:hist(),lang:'en',w:320,h:568,mode:'dark'});t=await body(p);var names=/.^/;assert(!RO_LEFT.test(t),'lista',t.match(/[^\n]*[ăâîșțĂÂÎȘȚ][^\n]*/g));await wide(p,'lista');
  async function en(msg){var s=await sheet(p);assert(s&&!RO_LEFT.test(s)&&!/\b(seturi|pentru|la|cu|minute|zile|scot|acum|deja|rămâi|exerciții)\b/.test(s.replace(/minutes?/g,'')),msg,s);await wide(p,msg);}
  await exSheet(p,'marti',SUMO);await en('foaia');await shot(p,'en-1');
  await p.evaluate(function(n){planOutSheet('marti',n);},enc(SUMO));await en('îl scot');
  await p.evaluate(function(n){planSetsSheet('marti',n);},enc(SUMO));await en('câte seturi');
  await p.evaluate(function(){planAddSheet('luni');});await en('plin');
  await p.evaluate(function(){planAddSheet('joi');});await en('adaug');
  for(var i=0;i<10;i++){await p.evaluate(function(k){planAddList('joi',k);},i);await en('grupa '+i);}
  await p.evaluate(function(){closeAziSheet(true);});t=await check(p,function(){return 'da';});assert(!RO_LEFT.test(t),'verificarea',t.match(/[^\n]*[ăâîșțĂÂÎȘȚ][^\n]*/g));await wide(p,'verificarea');await shot(p,'en-2');
  await act(p,DO);t=await body(p);assert(!RO_LEFT.test(t),'după',t.match(/[^\n]*[ăâîșțĂÂÎȘȚ][^\n]*/g));
  await p.evaluate(function(){planGo('main');});t=await body(p);assert(!RO_LEFT.test(t)&&/swap, remove, add/.test(t),'Planul',t.match(/[^\n]*[ăâîșțĂÂÎȘȚ][^\n]*/g));await p.evaluate(function(){planGo('ex');});
  await p.evaluate(function(){planEditsSheet();});await en('schimbările mele');t=await check(p);assert(!RO_LEFT.test(t),'e bun',t);
  eq(p._errors,[],'fără erori');await p._ctx.close();
  await browser.close();done();
})().catch(function(e){console.log(e);process.exit(1);});
