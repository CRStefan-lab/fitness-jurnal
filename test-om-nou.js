// Verificările „Omul nou” (v228): ce spune aplicația în prima zi e adevărat, iar „Încep” duce la antrenament.
//   node test-om-nou.js        (Playwright cu Chromium; SHOTS=dosar salvează capturi)
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările nu au rulat.');process.exit(1);}
var ROOT=__dirname,SHOTS=process.env.SHOTS||'';
var pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var PROF={sex:'F',age:40,height:168,weight:70,experience:'incepator',equipment:'home_min',hasBara:false,days:3,goal:'fit',morningRoutine:false,name:'Test',emphasis:'echilibrat'};

(async function(){
  var browser=await pw.chromium.launch();
  // o = {prof, hist: [[dd.mm.yyyy, exercițiu, repetări, kg, seturi]], swaps, lang, mode, w, h, gear}
  async function open(o){
    var ctx=await browser.newContext({viewport:{width:o.w||375,height:o.h||780},locale:'ro-RO',deviceScaleFactor:SHOTS?2:1,hasTouch:true,isMobile:true});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage();page.errs=[];
    page.on('pageerror',function(e){page.errs.push(e.message);});
    await page.clock.install({time:new Date(o.now||'2026-12-14T18:00:00')});
    await page.goto('http://app.local/privacy.html');
    await page.addScriptTag({url:'http://app.local/motor.js'});await page.addScriptTag({url:'http://app.local/generator.js'});
    await page.evaluate(function(a){
      localStorage.clear();if(a.nou){localStorage.setItem('app_lang',a.lang||'ro');localStorage.setItem('app_mode',a.mode||'light');return;}
      var prog=ProgramGenerator.generateProgram(a.prof),rows=[];prog.meta=prog.meta||{};prog.meta.generatedAt=a.gen||new Date().toISOString();
      (a.hist||[]).forEach(function(h){var m=h[0].split('.');for(var s=1;s<=(h[4]||3);s++)rows.push({date:h[0],day:'LUNI',type:'antrenament',exercise:h[1],set:s,reps:h[2],kg:h[3]||0,note:'',ts:+new Date(+m[2],m[1]-1,+m[0],18)});});
      localStorage.setItem('fitness_jurnal_v1',JSON.stringify({version:1,rows:rows}));
      localStorage.setItem('user_profile',JSON.stringify(Object.assign({bodySet:1},a.prof)));
      localStorage.setItem('custom_program',JSON.stringify(prog));
      localStorage.setItem('program_cycle_start',a.cyc||'2026-12-14');if(a.tips)localStorage.setItem('first_tips','1');
      ['onboarding_done','installHintDismissed','kp_used'].forEach(function(k){localStorage.setItem(k,'1');});
      localStorage.setItem('ask_rate','0');localStorage.setItem('coach_tips','0');
      localStorage.setItem('app_lang',a.lang||'ro');localStorage.setItem('app_mode',a.mode||'light');
      if(a.swaps)localStorage.setItem('exercise_swaps',JSON.stringify(a.swaps));
      if(a.gear)localStorage.setItem('gear_load',JSON.stringify(a.gear));
    },Object.assign({},o,{prof:Object.assign({},PROF,o.prof||{})}));
    await page.goto('http://app.local/index.html');await ready(page);
    return page;
  }
  async function ready(page){await page.waitForFunction(function(){return typeof sessList==='function'&&typeof firstTipsSheet==='function'&&(document.querySelector('#azi-content .rb-say')||document.getElementById('onboarding').classList.contains('show'));});await page.clock.runFor(900);}
  async function shot(page,n){if(SHOTS){await page.waitForTimeout(550);await page.screenshot({path:path.join(SHOTS,n+'.png')});}}
  var sess=function(page){return page.evaluate(function(){var q=function(s){var e=document.querySelector('#sesiune-content '+s);return e?e.innerText.replace(/\s+/g,' ').trim():'';};return {open:sessionOpen,h:q('h1'),sm:q('.rb-ttl small'),lead:q('.rb-lead'),kg:q('#ssKg'),warm:q('.rb-warm')};});};
  var sheet=function(page){return page.evaluate(function(){var s=document.getElementById('aziSheet');return s.classList.contains('show')?s.innerText.replace(/\s+/g,' ').trim():'';});};
  var lista=async function(page){await page.evaluate(function(){showTab('lista');});await page.waitForTimeout(80);return page.evaluate(function(){return document.getElementById('lista-content').innerText.replace(/\s+/g,' ');});};
  async function go(page,n){await page.evaluate(function(n){openSession(sessList().findIndex(function(e){return e.name===n;}));},n);await page.clock.runFor(700);return sess(page);}
  var G={bars:[{id:'mare',name:'Bara mare',kg:20}],handle:0,fixed:[2,4,6,8],plates:[20,10,5,2.5,1.25]};

  var txt=function(page,s){return page.evaluate(function(s){var e=document.querySelector(s);return e?e.innerText.replace(/\s+/g,' ').trim():'';},s);};
  var G={bars:[{id:'mare',name:'Bara mare',kg:20}],handle:0,fixed:[3,5],plates:[20,10,5,2.5,1.25]};
  var BW={equipment:'bodyweight',hasBara:false};
  var p,r,t;

  var fw=async function(kg,reps,ans){
    await p.evaluate(function(a){openSession(sessList().findIndex(function(e){return e.name==='Goblet squat';}));},0);await p.clock.runFor(700);
    await p.evaluate(function(a){var c=sessCtx();sessSetVal(c,'kg',a[0]);sessSetVal(c,'reps',a[1]);sessSave();},[kg,reps]);await p.clock.runFor(500);
    var o=await p.evaluate(async function(ans){sessFw(ans);await new Promise(function(z){Promise.resolve().then(function(){Promise.resolve().then(z);});});var d=sessCtx(),e=document.querySelector('#sesiune-content .rb-fw');return {kg:+d.v.kg,reps:+d.v.reps,t:e?e.innerText.replace(/\s+/g,' ').trim():'',of:document.documentElement.scrollWidth-innerWidth};},ans);
    if(SHOTS)await shot(p,(await p.evaluate(function(){return window.APP_LANG||'ro';}))+'-set-'+ans+'-'+kg);
    await p.evaluate(function(){sessFwUndo();});return o;
  };
  // 1. „Cum a fost setul?” la capătul ganterelor: greutatea stă pe loc, cresc sau scad repetările, iar fraza spune asta
  for(var L of ['ro','en']){
    var en=L==='en';
    p=await open({gear:G,tips:1,lang:L});
    r=await fw(5,8,'easy');assert(r.kg===5&&r.reps===10&&(en?/^You have nothing heavier than 5 kg, so do 10 reps\./:/^Nu ai ceva mai greu de 5 kg, așa că faci 10 repetări\./).test(r.t),L+': prea ușor, la cea mai grea ganteră',r);
    r=await fw(3,8,'hard');assert(r.kg===3&&r.reps===6&&(en?/^You have nothing lighter than 3 kg, so do 6 reps\./:/^Nu ai ceva mai ușor de 3 kg, așa că faci 6 repetări\./).test(r.t),L+': prea greu, la cea mai ușoară',r);
    assert(!p.errs.length,'fără erori',p.errs);await p.context().close();
    p=await open({gear:G,tips:1,lang:L});
    r=await fw(3,8,'easy');assert(r.kg===5&&(en?/^Up to 5 kg/:/^Am urcat la 5 kg/).test(r.t),L+': când chiar urcă, spune că urcă',r);
    r=await fw(3,8,'ok');assert(r.kg===3&&r.reps===8&&(en?/^Stay at 3 kg/:/^Rămâi la 3 kg/).test(r.t),L+': bun',r);
    await p.context().close();
  }
  p=await open({gear:G,tips:1});r=await fw(5,8,'hard');assert(r.kg===3&&/^Am coborât la 3 kg/.test(r.t),'când chiar coboară, spune că coboară',r);await p.context().close();

  // 2. Întrebarea de la final promite ce chiar se întâmplă data viitoare
  for(var w of [['2026-12-14',1],['2026-12-07',2],['2026-11-30',3]]){
    p=await open({gear:G,tips:1,cyc:w[0],hist:[['07.12.2026','Goblet squat',12,5]]});
    r=await p.evaluate(function(){
      var i=sessList().findIndex(function(e){return e.star&&!isBodyweightEx(e.name);}),a=sessList().findIndex(function(e){return !e.star&&isRIRRelevant(e.name)&&!isBodyweightEx(e.name);}),o={w:getProgramWeek()};
      openSession(i);[['b',i],['a',a]].forEach(function(x){rirPromptEx=sessList()[x[1]].name;renderSession(x[1]);o[x[0]]=document.getElementById('sesiune-content').innerText.replace(/\s+/g,' ');});return o;});
    assert(r.w===w[1]&&/rămâi la aceeași greutate/.test(r.b)===(w[1]===1),'săptămâna '+w[1]+', exercițiu de bază',r.b);
    assert(!/rămâi la aceeași greutate/.test(r.a)&&/cu atât adaug mai mult/.test(r.a),'săptămâna '+w[1]+', accesoriu: crește din prima',r.a);
    if(w[1]===1){await p.evaluate(function(){rirPromptEx=sessList().filter(function(e){return e.star;})[0].name;renderSession(0);});await shot(p,'intrebarea');}
    await p.context().close();
  }

  // 3. Doar corpul: nicio frază despre greutăți, în nicio săptămână și în niciun fel de zi, ro + en
  for(L of ['ro','en'])for(var k=0;k<9;k++){
    var cyc=new Date(Date.UTC(2026,11,14-7*k)).toISOString().slice(0,10),hist=[];
    for(var q=1;q<=k;q++){var hd=new Date(Date.UTC(2026,11,14-7*q)).toISOString().slice(0,10).split('-');hist.push([hd[2]+'.'+hd[1]+'.'+hd[0],'Genuflexiuni bodyweight',14,0]);}
    p=await open({prof:BW,tips:1,cyc:cyc,hist:hist,lang:L});
    r=await p.evaluate(async function(){
      // traducerea vine imediat după desenare (MutationObserver), deci se citește abia după ea
      var o={w:getProgramWeek(),c:getCycleInfo().cycle,l:[]},add=async function(n,s){for(var i=0;i<4;i++)await Promise.resolve();var e=document.querySelector(s);if(e)o.l.push([n,e.innerText.replace(/\s+/g,' ').trim()]);};
      for(var m of ['','mentii','usor']){if(m)setDayMode(m);aziWhy=true;aziChoose=false;showTab('azi');renderToday();await add('azi '+m,'#azi-content .rb-say');await add('de ce '+m,'#azi-content .rb-panel');
        aziWhy=false;aziChoose=true;renderToday();await add('aleg '+m,'#azi-content .rb-panel');showTab('lista');await add('lista '+m,'#lista-content .rb-lead');if(m)clearDayMode();}
      wkSheet();await add('săptămâna','#aziSheetBody');closeAziSheet(true);
      showTab('program');for(var x=1;x<=8;x++){planWeek(x);await add('plan '+x,'#prog-content .rb-wkcap');await add('plan '+x,'#prog-content .rb-wkcap + .rb-pnote');}
      return o;});
    var bad=r.l.filter(function(x){return L==='ro'?/greut[ăa][țt]|greutate|\bkg\b/i.test(x[1]):/weights?\b|\bkg\b|[ăâîșț]/i.test(x[1]);});
    assert(!bad.length&&r.l.length>20,L+', săptămâna '+r.w+' (ciclul '+r.c+'): fără greutăți în fraze',bad);
    assert(!p.errs.length,'fără erori',p.errs);
    if(k===0){
      t=await lista(p);assert(L==='ro'?/Ai nevoie doar de lucruri din casă: .*o canapea sau un scaun solid.*un prosop/.test(t)&&/12–25/.test(t)&&!/Nu ai nevoie de echipament|—/.test(t):/You only need things from around the house: .*a sofa or a sturdy chair/.test(t)&&!/canapea|prosop|masă/.test(t),L+': ce-ți trebuie din casă și câte repetări',t);
      await p.clock.runFor(6000);await p.evaluate(function(){window.scrollTo(0,9999);});await shot(p,L+'-corp-lista');await p.evaluate(function(){aziChoose=false;showTab('azi');renderToday();});await shot(p,L+'-corp-azi');
    }
    await p.context().close();
  }
  // cu greutăți, frazele rămân cum erau
  p=await open({gear:G,tips:1});t=await txt(p,'#azi-content .rb-say');assert(/Azi cauți greutatea potrivită/.test(t),'cu gantere: greutatea potrivită',t);
  // 5. „De ce așa?” înainte de primul antrenament nu vorbește de somn și energie
  await p.evaluate(function(){aziWhy=true;renderToday();});t=await txt(p,'#azi-content .rb-panel');
  assert(/^Nu știu încă ce greutăți ți se potrivesc/.test(t)&&/Săptămâna 1 din 8/.test(t)&&!/somn|energie/i.test(t),'„De ce așa?” în prima zi',t);await shot(p,'de-ce');
  await p.context().close();
  p=await open({gear:G,tips:1,cyc:'2026-12-07',hist:[['07.12.2026','Goblet squat',12,5]]});await p.evaluate(function(){aziWhy=true;renderToday();});t=await txt(p,'#azi-content .rb-panel');
  assert(/somn și energie/.test(t),'după primul antrenament, ca înainte',t);await p.context().close();

  // 4. Biblioteca: orice exercițiu „fără echipament” cu un obiect în nume spune ce obiect
  var DB=require('./generator.js').EXERCISE_DB,nu=DB.filter(function(x){return !x.equipment.length&&/banc|scaun|mas[ăa]|prosop|ușă|ridicate|bulgarian|pe un picior/i.test(x.name)&&!x.casa&&x.id!=='bw_single_bridge';}).map(function(x){return x.name;});
  assert(!nu.length,'lucrurile din casă sunt scrise',nu);
  // v231: la cele cu echipament, doar unde numele chiar cere scaunul; atunci fișa spune și greutatea, și scaunul;
  // din v233 și ușa de care se prind banda sau chingile
  nu=DB.filter(function(x){var ancora=/^(elastic|chingi)$/.test(x.equipment[0])&&(x.casa||[]).join()==='usa';return x.equipment.length&&!ancora&&!!x.casa!==/scaun|^Box squat/i.test(x.name);}).map(function(x){return x.name;});assert(!nu.length,'cu echipament: lucrul din casă apare doar dacă e în nume',nu);
  p=await open({gear:G,tips:1,cyc:'2026-12-07'});t=await p.evaluate(function(){var d=document.createElement('div');return ['Ramat cu kettlebell, cu mâna pe scaun','Ramat cu o ganteră, cu mâna pe scaun'].map(function(n){d.innerHTML=exEqTxt(exDbOf(n));return d.textContent;});});
  assert(/^Un kettlebell\. Din casă: .*scaun solid\.$/.test(t[0])&&/^Gantere\. Din casă: .*scaun solid\.$/.test(t[1]),'fișa spune și greutatea, și scaunul',t);await p.context().close();

  // 6. „Încep” duce la antrenament
  for(var z of [['2026-12-14T18:00:00','lista',/Încep antrenamentul de azi/],['2026-12-15T18:00:00','azi',/Primul antrenament: miercuri\. .* Gata Mai/],['2026-12-18T18:00:00','lista',/Încep antrenamentul de azi/],['2026-12-19T18:00:00','azi',/Primul antrenament: luni\. .* Gata Mai/]]){
    p=await open({nou:1,now:z[0]});await p.clock.runFor(1000);
    await p.evaluate("obNext();obSet('goal','fit');obSet('gear','bodyweight');obNext();obNext();obNext();obSet('exp','incepator');obSet('time',0);window.vechi=1;");
    t=await p.evaluate(function(){return document.getElementById('onboarding').innerText.replace(/\s+/g,' ');});
    assert(z[2].test(t),z[0]+': butonul spune unde duce',t.slice(-260));if(SHOTS)await p.waitForTimeout(2000);await shot(p,'gata-'+z[1]);
    r=await p.evaluate(function(){return document.documentElement.scrollWidth-innerWidth;});assert(r<=0,'încape pe lățime',r);
    await p.evaluate(function(){obDone();});await p.waitForFunction(function(){return !window.vechi&&typeof openSession==='function'&&document.querySelector('#azi-content .rb-say');});await p.clock.runFor(800);
    r=await p.evaluate(function(){return {t:curTabName,s:sessionStorage.getItem('rb_tab')};});assert(r.t===z[1]&&!r.s,z[0]+': ajunge în '+z[1],r);await shot(p,'dupa-'+z[1]);
    await p.context().close();
  }
  p=await open({gear:G,tips:1});await p.evaluate(function(){window.vechi=1;obOpen('plan');});
  t=await p.evaluate(function(){for(var i=0;i<9&&!/Mai schimb ceva/.test(document.getElementById('onboarding').innerText);i++)obNext();return document.getElementById('onboarding').innerText;});
  if(/Mai schimb ceva/.test(t)){assert(/Încep\s+Mai schimb/.test(t)&&!/Primul antrenament:/.test(t),'din Plan: textul de dinainte');await p.evaluate(function(){obDone();});await p.waitForFunction(function(){return !window.vechi&&typeof openSession==='function';});await p.clock.runFor(500);assert(await p.evaluate(function(){return curTabName;})==='program','din Plan te întorci în Plan');}
  else assert(false,'ecranul final din Plan',t.slice(0,200));
  await p.context().close();

  // 2b. Prima săptămână începută vineri: Planul și insigna spun același lucru
  var first=['Goblet squat','Împins gantere bancă înclinată 30–45°'];
  for(L of ['ro','en']){
    p=await open({gear:G,tips:1,now:'2026-12-18T19:00:00',gen:'2026-12-18T09:00:00',lang:L});
    await p.evaluate(function(){showTab('program');});t=await txt(p,'#prog-content');
    assert(L==='ro'?/0 din 1 făcute/.test(t)&&(t.match(/înainte să începi/g)||[]).length===2:/0 of 1 done/.test(t)&&/before you started/.test(t),L+': vineri, înainte: 0 din 1',t.slice(-500));
    await p.evaluate(function(){sessList().forEach(function(e,i){for(var s=1;s<=e.sets;s++)addRow({date:today(),day:'VINERI',type:'antrenament',exercise:e.name,set:s,reps:10,kg:3,note:''});});preloadToday();renderToday();showTab('program');initProgram();});
    t=await txt(p,'#prog-content');assert(L==='ro'?/1 din 1 făcute/.test(t):/1 of 1 done/.test(t),L+': vineri, după: 1 din 1',t.slice(-500));await p.evaluate(function(){document.querySelector('#prog-content .rb-wks').scrollIntoView();});await shot(p,L+'-plan-vineri');
    r=await p.evaluate(function(){var a=buildAchievements().filter(function(x){return x.fam==='d'&&x.n===1;})[0];return {n:a.name,u:a.unlocked,t:I18N.T(a.sub),r:insRecent().map(function(x){return x.fam;}),sv:[].map.call(document.querySelectorAll('#hdrIns svg'),function(s){return s.textContent;}),nr:document.querySelectorAll('#hdrIns svg').length};});
    assert(r.u&&r.n==='Prima săptămână'&&(L==='ro'?/de când ai început/:/since you started/).test(r.t),L+': insigna spune ce a fost',r);
    assert(r.r[0]!=='d'&&r.nr===2&&!r.sv.join(''),L+': primul antrenament e cel mare, iar sus nu sunt două cifre 1',r);
    await p.evaluate(function(){showTab('lista');});await shot(p,L+'-final-vineri');await p.evaluate(function(){showTab('azi');});await shot(p,L+'-azi-vineri');
    assert(!p.errs.length,'fără erori',p.errs);await p.context().close();
  }
  // o săptămână plină, începută luni, rămâne „întreagă”
  p=await open({gear:G,tips:1,now:'2026-12-20T19:00:00',gen:'2026-12-14T09:00:00',cyc:'2026-12-14',hist:[['14.12.2026','Goblet squat',12,5],['16.12.2026','Goblet squat',12,5],['18.12.2026','Goblet squat',12,5]]});
  r=await p.evaluate(function(){showTab('program');return {n:buildAchievements().filter(function(x){return x.fam==='d'&&x.n===1;})[0].name,p:document.getElementById('prog-content').innerText};});
  assert(r.n==='Prima săptămână întreagă'&&/3 din 3 făcute/.test(r.p)&&!/înainte să începi/.test(r.p),'săptămâna plină',r.n);await p.context().close();
  // cineva cu jurnal vechi care își reface planul miercuri: zilele de dinainte rămân ale lui
  p=await open({gear:G,tips:1,now:'2026-12-16T19:00:00',gen:'2026-12-16T09:00:00',cyc:'2026-11-30',hist:[['30.11.2026','Goblet squat',12,5]]});
  t=await p.evaluate(function(){showTab('program');return document.getElementById('prog-content').innerText;});assert(/0 din 3 făcute/.test(t)&&!/înainte să începi/.test(t),'plan refăcut la mijlocul săptămânii',t.slice(-300));await p.context().close();

  await browser.close();
  console.log('══════ REZULTAT: '+pass+' PASS · '+fail+' FAIL ══════');process.exit(fail?1:0);
})().catch(function(e){console.log(e);process.exit(1);});
