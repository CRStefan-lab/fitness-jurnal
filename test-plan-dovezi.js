// Verificările „Planul pe dovezi”: planul vine din obiectiv, „Ce nu poți face”, „Ce acoperă planul tău”, „De ce vrei să-l schimbi?”.
//   node test-plan-dovezi.js        (Playwright cu Chromium; SHOTS=dosar salvează capturi)
var fs=require('fs'),path=require('path'),G=require('./generator.js'),M=require('./motor.js');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările nu au rulat.');process.exit(1);}
var ROOT=__dirname,SHOTS=process.env.SHOTS||'',pass=0,fail=0;
function assert(c,msg,got){if(c)pass++;else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var PROF={sex:'F',age:40,height:168,weight:70,experience:'incepator',equipment:'home_min',hasBara:false,days:3,goal:'fit',morningRoutine:false,name:'Test',emphasis:'echilibrat'};
var RO=/[ăâîșț]/i;

(async function(){
  var browser=await pw.chromium.launch();
  async function open(o){
    o=o||{};
    var ctx=await browser.newContext({viewport:{width:o.w||375,height:o.h||780},locale:'ro-RO',deviceScaleFactor:SHOTS?2:1,hasTouch:true,isMobile:true});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage();page.errs=[];page.on('pageerror',function(e){page.errs.push(e.message);});
    await page.goto('http://app.local/privacy.html');
    var prof=Object.assign({},PROF,o.prof||{}),prog=o.nou?null:G.generateProgram(prof);if(prog)prog.meta.generatedAt=new Date().toISOString();
    if(prog&&o.gen){prog.meta.gen=o.gen;}
    await page.evaluate(function(a){
      localStorage.clear();localStorage.setItem('app_lang',a.lang||'ro');localStorage.setItem('app_mode',a.mode||'light');if(!a.prog)return;
      localStorage.setItem('fitness_jurnal_v1',JSON.stringify({version:1,rows:a.rows||[]}));
      localStorage.setItem('user_profile',JSON.stringify(Object.assign({bodySet:1},a.prof)));localStorage.setItem('custom_program',JSON.stringify(a.prog));
      ['onboarding_done','installHintDismissed','kp_used','first_tips'].forEach(function(k){localStorage.setItem(k,'1');});
      Object.keys(a.ls||{}).forEach(function(k){localStorage.setItem(k,a.ls[k]);});
    },{lang:o.lang,mode:o.mode,prog:prog,prof:prof,rows:o.rows,ls:o.ls});
    await page.goto('http://app.local/index.html');await ready(page);
    return page;
  }
  async function ready(page){await page.waitForFunction(function(){return typeof planCoverSheet==='function'&&(document.querySelector('#azi-content .rb-say')||document.getElementById('onboarding').classList.contains('show'));});await page.waitForTimeout(60);}
  async function shot(page,n){if(SHOTS){await page.waitForTimeout(550);await page.screenshot({path:path.join(SHOTS,n+'.png')});}}
  var sheet=function(page){return page.evaluate(function(){var s=document.getElementById('aziSheet');return s.classList.contains('show')?s.innerText.replace(/\s+/g,' ').trim():'';});};
  var ob=function(page){return page.evaluate(function(){var s=document.getElementById('onboarding');return s.classList.contains('show')?document.getElementById('wizardContent').innerText.replace(/\s+/g,' ').trim():'';});};
  async function tap(page,root,t){var ok=await page.evaluate(function(a){var b=[].slice.call(document.querySelectorAll(a[0]+' button')).filter(function(x){return x.offsetParent&&!x.disabled&&x.innerText.replace(/\s+/g,' ').indexOf(a[1])>=0;})[0];if(b)b.click();return !!b;},[root,t]);assert(ok,'butonul „'+t+'”');await page.waitForTimeout(60);}
  async function reload(page,fn,arg){await Promise.all([page.waitForNavigation(),page.evaluate(fn,arg)]);await ready(page);}
  var state=function(page){return page.evaluate(function(){var o={g:nutGoal(),n:{},ex:{},lim:myLimits(),sw:getSwaps(),why:swapWhyGet(),undo:!!localStorage.getItem('plan_undo')};planWorkouts().forEach(function(k){o.ex[k]=exercises[k].list.map(function(e){return e.name+' '+e.sets;});});var a=Motor.audit(coverDays().map(coverEx),nutGoal(),coverExp());Motor.MUSCLES.forEach(function(m){o.n[m]=a.muscles[m].sets;});o.min=planMin();return o;});};
  var over=function(page,sel){return page.evaluate(function(s){var o=[],W=innerWidth;[].forEach.call(document.querySelectorAll(s+' *'),function(e){if(e instanceof SVGElement)return;var r=e.getBoundingClientRect();if(r.width&&r.right>W+1)o.push(e.className+':'+e.textContent.slice(0,30));});return o.slice(0,3);},sel);};
  var p,r,t,a,b;

  // 1. Obiectivul reface planul; sănătate și scădere în greutate au același plan
  p=await open({prof:{experience:'intermediar',equipment:'gym',goal:'fit'}});a=await state(p);
  await p.evaluate(function(){showTab('program');planGoalSheet();});t=await sheet(p);assert(/Planul vine din obiectiv/.test(t),'foaia spune că planul vine din obiectiv',t);
  await reload(p,function(){planSetGoal('masa');});b=await state(p);
  assert(b.g==='masa'&&b.n.piept>a.n.piept&&b.n.piept>=9&&b.undo,'la masă musculară planul se reface, cu mai multe seturi',[a.n,b.n]);
  t=await p.evaluate(function(){return document.querySelector('.rb-pbox').innerText;});assert(/țintesc cam 10 seturi/.test(t),'mesajul spune ținta',t);
  await reload(p,function(){planUndo();});r=await state(p);assert(r.g==='fit'&&JSON.stringify(r.ex)===JSON.stringify(a.ex),'„M-am răzgândit” pune totul la loc',r.ex);
  await reload(p,function(){planSetGoal('slabit');});r=await state(p);assert(r.g==='slabit'&&JSON.stringify(r.ex)===JSON.stringify(a.ex),'scădere în greutate: același plan');
  assert(!p.errs.length,'fără erori',p.errs);await p.context().close();

  // 2. 30 de minute: chiar 30, iar programul păstrat rămâne întreg
  p=await open({ls:{workout_time:'30'}});r=await state(p);
  assert(Object.keys(r.ex).every(function(k){return r.ex[k].length===3;})&&r.min>=22&&r.min<=35,'30 de minute: trei exerciții, cam 30 de minute',[r.min,r.ex]);
  assert(await p.evaluate(function(){return planTimeSheet(),/Cam (3[6-9]|4\d|5\d) /.test(document.getElementById('aziSheet').innerText);}),'programul întreg își păstrează durata');
  assert(!p.errs.length,'fără erori',p.errs);await p.context().close();

  // 3. „Ce acoperă planul tău” și abaterea
  for(var L of ['ro','en']){
    var en=L==='en';
    p=await open({lang:L,w:en?320:375,h:en?568:780,mode:en?'dark':'light'});
    await p.evaluate(function(){showTab('program');planGo('ex');planCoverSheet();});t=await sheet(p);
    assert(en?/I aim for about 6 sets/.test(t)&&!RO.test(t):/țintesc cam 6 seturi/.test(t),L+': foaia',t);
    assert(!(await over(p,'#aziSheet')).length,L+': încape',await over(p,'#aziSheet'));
    assert((t.match(en?/\d+ sets?|no sets/g:/\d+ seturi?|\d+ set\b|niciun set/g)||[]).length>=8,L+': verdict la fiecare mușchi',t);
    await shot(p,L+'-acopera');
    // scot exercițiul pentru spatele coapsei: întâi „Eu l-aș păstra”, apoi abaterea și „Pun la loc”
    r=await p.evaluate(function(){var o=null;planWorkouts().forEach(function(k){exercises[k].list.forEach(function(e){var b=exDbOf(e.name);if(!o&&b.pattern==='hinge')o=[k,encKey(e.name),e.name];});});return o;});
    await p.evaluate(function(r){closeAziSheet();planOutSheet(r[0],r[1]);},r);t=await sheet(p);
    assert(en?/I would keep it/.test(t)&&/Under 4, results come more slowly/.test(t)&&!RO.test(t):/Eu l-aș păstra/.test(t)&&/spatele coapsei rămâne (cu \d set|fără niciun set)/.test(t),L+': ce pierzi dacă îl scoți',t);
    await reload(p,function(r){planOutDo(r[0],r[1]);},r);
    t=await p.evaluate(function(){return document.querySelector('#prog-content .rb-prows').innerText.replace(/\s+/g,' ');});assert(en?/after your changes, the back of the thigh/.test(t):/după schimbările tale, spatele coapsei/.test(t),L+': rândul spune abaterea',t);
    await p.evaluate(function(){planCoverSheet();});t=await sheet(p);assert(en?/After your changes/.test(t)&&/Put it back/.test(t)&&!RO.test(t):/După schimbările tale, spatele coapsei rămâne/.test(t)&&/Pun la loc/.test(t),L+': abaterea, cu reparația ei',t);
    await shot(p,L+'-abatere');
    await Promise.all([p.waitForNavigation(),tap(p,'#aziSheet',en?'Put it back':'Pun la loc')]);await ready(p);
    assert(await p.evaluate(function(){return !planGap()&&!planEditsCount();}),L+': reparat');
    assert(!p.errs.length,L+': fără erori',p.errs);await p.context().close();
  }

  // 4. „De ce vrei să-l schimbi?”
  for(L of ['ro','en']){
    en=L==='en';
    p=await open({lang:L,w:en?320:375,h:en?568:780,prof:{experience:'intermediar',home:['gantere','banca','kettlebell']}});
    r=await p.evaluate(function(){showTab('program');planGo('ex');var o=null;planWorkouts().forEach(function(k){exercises[k].list.forEach(function(e){var b=exDbOf(e.name);if(!o&&b.pattern==='push_h')o=[k,encKey(e.name),e.name];});});return o;});
    await p.evaluate(function(r){planExSheet(r[0],r[1]);},r);await shot(p,L+'-exercitiu');
    await tap(p,'#aziSheet',en?'Swap it for another':'Îl schimb cu altul');t=await sheet(p);
    assert(en?!RO.test(t)&&/It hurts when I do it/.test(t):/Mă doare când îl fac/.test(t)&&/Nu-mi place/.test(t),L+': motivele',t);await shot(p,L+'-dece');
    await tap(p,'#aziSheet',en?"I don't like it":'Nu-mi place');t=await sheet(p);
    assert(en?/I would keep it/.test(t)&&!RO.test(t):/Eu l-aș păstra/.test(t)&&/Dacă tot nu vrei, ăsta e cel mai apropiat/.test(t),L+': „nu-mi place” → ce cred eu și o variantă',t);await shot(p,L+'-nuplace');
    assert(await p.evaluate(function(){return document.querySelectorAll('#aziSheet .rb-opt').length===1&&document.querySelectorAll('#aziSheet .rb-primary').length===1;}),L+': o singură variantă, un singur buton plin');
    await p.evaluate(function(){aziSheetDismiss();});
    for(var w of en?["I don't have the equipment",'too hard','I run out of time']:['N-am cu ce','E prea greu','Nu apuc']){await tap(p,'#aziSheet',w);t=await sheet(p);assert(t.length>60&&(!en||!RO.test(t)),L+': '+w,t);await shot(p,L+'-'+w.slice(0,8));await p.evaluate(function(){aziSheetDismiss();});}
    await tap(p,'#aziSheet',en?'It hurts':'Mă doare');await tap(p,'#aziSheet',en?'A long time':'De mult');await tap(p,'#aziSheet',en?'Shoulder':'Umărul');t=await sheet(p);
    assert(en?/whole plan/.test(t)&&!RO.test(t):/în tot planul/.test(t),L+': durerea de mult: variantă + tot planul',t);await shot(p,L+'-doare');
    var id=await p.evaluate(function(){return (document.querySelector('#aziSheet .rb-opt').getAttribute('onclick').match(/'([a-z_0-9]+)'\)$/)||[])[1];});
    assert(id&&!M.avoided(id,['umar']).length,L+': varianta nu încarcă umărul',id);
    await p.evaluate(function(){document.querySelector('#aziSheet .rb-opt').click();});
    await Promise.all([p.waitForNavigation(),tap(p,'#aziSheet',en?'Put it in':'Îl pun în loc')]);await ready(p);
    a=await state(p);assert(Object.keys(a.why).length&&a.why[Object.keys(a.why)[0]].w==='doare',L+': motivul ținut minte',a.why);
    await p.evaluate(function(){planEditsSheet();});t=await sheet(p);assert(en?/because it hurts/.test(t)&&!RO.test(t):/fiindcă te doare/.test(t)&&!/Revin la planul antrenorului/.test(t),L+': „Schimbările mele” spune de ce',t);await shot(p,L+'-schimbari');
    await reload(p,function(){planEditsClear();});b=await state(p);assert(JSON.stringify(a.sw)===JSON.stringify(b.sw),L+': ce nu poți rămâne schimbat',b.sw);
    assert(!p.errs.length,L+': fără erori',p.errs);await p.context().close();
  }

  // 5. Prima pornire: „E ceva ce nu poți face?”, cu genunchii bifați
  for(L of ['ro','en']){
    en=L==='en';p=await open({nou:1,lang:L,w:en?320:375,h:en?568:740});
    await p.evaluate(function(){obNext();obSet('goal','fit');obSet('gear','bodyweight');obNext();obSet('exp','incepator');});await p.waitForTimeout(50);t=await ob(p);
    assert(en?/Is there anything you can't do/.test(t)&&/4 of 6/.test(t)&&!RO.test(t):/E ceva ce nu poți face\?/.test(t)&&/4 din 6/.test(t)&&/Nimic, sunt bine/.test(t),L+': întrebarea',t);await shot(p,L+'-limite');
    await p.evaluate(function(){obLimit('genunchi');});t=await ob(p);assert(en?/Next/.test(t):/Mai departe/.test(t),L+': bifat → Mai departe',t);
    await p.evaluate(function(){obNext();obBack();});t=await ob(p);assert(en?/anything you can't do/.test(t):/nu poți face/.test(t),L+': Înapoi duce la întrebare',t);
    await p.evaluate(function(){obNext();obNext();obSet('time',0);});await p.waitForTimeout(80);t=await ob(p);await shot(p,L+'-plan');
    assert(en?/Your whole body gets enough work|a good start/.test(t)&&!RO.test(t):/Tot corpul e lucrat destul|E un început bun/.test(t),L+': „Planul tău” spune ce acoperă',t);
    assert(!(await over(p,'#onboarding')).length,L+': încape',await over(p,'#onboarding'));
    await reload(p,function(){obDone();});r=await state(p);
    var ids=await p.evaluate(function(){var o=[];planWorkouts().forEach(function(k){exercises[k].list.forEach(function(e){o.push(exDbOf(e.name).id);});});return o;});
    assert(r.lim[0]==='genunchi'&&ids.every(function(i){return !M.avoided(i,['genunchi']).length;}),L+': planul ocolește genunchii',ids);
    await p.evaluate(function(){showTab('program');});t=await p.evaluate(function(){return document.getElementById('prog-content').innerText.replace(/\s+/g,' ');});
    assert(en?/What you can't do knees/.test(t):/Ce nu poți face genunchii/.test(t),L+': rândul din Plan');
    await p.evaluate(function(){planLimitsSheet();});await shot(p,L+'-limite-plan');t=await sheet(p);assert(!en||!RO.test(t),L+': foaia tradusă',t);
    await p.evaluate(function(){planLimitTog('genunchi');});await reload(p,function(){planLimitsSave();});r=await state(p);assert(!r.lim.length&&r.undo,L+': scoasă, planul refăcut',r.lim);
    assert(!p.errs.length,L+': fără erori',p.errs);await p.context().close();
  }

  // 6. Două zile și 30 de minute: spus cinstit; programul adus la zi are motivele noi
  p=await open({nou:1});await p.evaluate(function(){obNext();obSet('goal','masa');obSet('gear','bodyweight');obNext();obSet('exp','incepator');obNext();obSt.days=[1,0,0,1,0,0,0];obSt.dt=1;obNext();obSet('time',30);});t=await ob(p);
  assert(/E un început bun\. Mai puțin lucrat rămâne/.test(t),'două zile scurte la masă: spune ce nu încape',t);await p.context().close();

  // 7. „E prea greu”: niciodată ceva mai greu; „Încerc mai ușor” chiar coboară ținta
  p=await open({prof:{experience:'incepator',equipment:'gym',home:undefined}});
  r=await p.evaluate(function(){var bad=[];planWorkouts().forEach(function(k){exercises[k].list.forEach(function(e){var o=swapOptions(e.name,k,99,1);if(!o)return;var a=planSwapBest(o,'greu','',k,e.name);if(a&&(a.risky||(a.level||1)>1||(o.cur.level===1&&!o.cur.risky&&ProgramGenerator.stepDown(o.cur.id).indexOf(a.id)<0)))bad.push(e.name+' → '+a.name);
    ['cum','timp','place'].forEach(function(w){var q=planSwapBest(o,w,'',k,e.name);if(q&&(q.risky||ProgramGenerator.STEP_UP[o.cur.id]===q.id))bad.push(w+': '+q.name);});});});return bad;});
  assert(!r.length,'„E prea greu” și celelalte motive nu propun nimic mai greu sau riscant',r);
  r=await p.evaluate(function(){var k=planWorkouts()[0],e=exercises[k].list.filter(function(x){return !ProgramGenerator.noKg(exDbOf(x.name));})[0];
    var d=function(n){var t=new Date(Date.now()-n*864e5);return ('0'+t.getDate()).slice(-2)+'.'+('0'+(t.getMonth()+1)).slice(-2)+'.'+t.getFullYear();},st=loadStore();
    [[21,20,12],[7,12,10]].forEach(function(q){[1,2,3].forEach(function(s){st.rows.push({date:d(q[0]),day:'LUNI',type:'antrenament',exercise:e.name,set:s,reps:q[2],kg:q[1],note:'',ts:Date.now()-q[0]*864e5});});});saveStore(st);
    var was=Coach.recentBest(exRows(e.name),e.name,today());planEasier(encKey(e.name));var wk=getProgramWeek(),x=e.star?getRecommendation(e.name,3,3):getAccessoryRec(e.name,findExerciseMeta(e.name)),tg=x&&(x.target||x.targetStr)||'';return [was&&was.kg,catchSkipOf(e.name)===(was&&was.date),document.querySelector('#aziSheet').classList.contains('show'),+(tg.match(/([\d.]+)\s*kg/)||[])[1],tg,(x.whyList||[]).map(function(q){return q.text;}).join(' ')];});
  assert(r[0]===20&&r[1]&&!r[2]&&r[3]>0&&r[3]<12&&/prea greu/.test(r[5]),'„Încerc mai ușor”: antrenorul nu mai revine la cifrele de dinainte',r);
  assert(!p.errs.length,'fără erori',p.errs);await p.context().close();

  // 7b. Fără greutăți, peste 60: durerea nu dă niciodată treapta mai grea; „e singurul care lucrează direct” doar când e adevărat
  for(var pr0 of [{experience:'incepator',equipment:'bodyweight',home:undefined,age:65},{experience:'intermediar',equipment:'gym',goal:'masa',days:4}]){
    p=await open({prof:pr0});
    r=await p.evaluate(function(){var bad=[];planWorkouts().forEach(function(k){exercises[k].list.forEach(function(e){var o=swapOptions(e.name,k,99,1),c=exDbOf(e.name);if(!o)return;
      ['doare','cum','place'].forEach(function(w){var a=planSwapBest(o,w,w==='doare'?'umar':'',k,e.name);if(a&&ProgramGenerator.STEP_UP[c.id]===a.id)bad.push(w+': '+e.name+' → '+a.name);});
      planOutSheet(k,encKey(e.name));var t=document.getElementById('aziSheet').innerText,m=/E singurul din planul tău care lucrează direct (.+?)\./.exec(t.replace(/\s+/g,' '));
      if(m){var mm=Object.keys(COVER).filter(function(q){return COVER[q][1]===m[1];})[0],n=0;planWorkouts().forEach(function(q){exercises[q].list.forEach(function(z){if(Motor.volumeOf([[coverEx([z])[0]]]).direct[mm])n++;});});if(n!==1)bad.push('singurul? '+e.name+' '+m[1]+' '+n);}});});return bad;});
    assert(!r.length,'variantele la durere și „e singurul”',r);assert(!p.errs.length,'fără erori',p.errs);await p.context().close();
  }

  // 8. Exercițiul care doare iese din orice plan refăcut și se poate pune la loc; înlocuirile rămân la schimbarea echipamentului
  p=await open({prof:{experience:'intermediar',equipment:'gym',goal:'masa'}});
  r=await p.evaluate(function(){var o=null;planWorkouts().forEach(function(k){exercises[k].list.forEach(function(e){var b=exDbOf(e.name);if(!o&&b.pattern==='push_h')o=[k,encKey(e.name),e.name,b.id];});});return o;});
  await p.evaluate(function(r){showTab('program');planExSheet(r[0],r[1],0);_swW='doare';planSwapPick(r[0],r[1],'doare','umar');},r);
  await p.evaluate(function(){document.querySelector('#aziSheet .rb-opt').click();});
  await Promise.all([p.waitForNavigation(),tap(p,'#aziSheet','Îl pun în loc')]);await ready(p);
  assert(await p.evaluate(function(id){return myAvoid().indexOf(id)>=0;},r[3]),'exercițiul care doare e ținut minte');
  for(var g of ['fit','slabit','masa']){await reload(p,function(g){planSetGoal(g);},g);
    assert(await p.evaluate(function(id){return !planWorkouts().some(function(k){return exercises[k].list.some(function(e){return exDbOf(e.name).id===id;});});},r[3]),g+': exercițiul care doare nu se întoarce în plan');}
  await p.evaluate(function(){planLimitsSheet();});t=await sheet(p);assert(/te doare când îl faci/.test(t),'îl găsești la „Ce nu poți face”',t);
  await p.evaluate(function(id){planAvoidTog(id);},r[3]);await reload(p,function(){planLimitsSave();});
  assert(await p.evaluate(function(){return !myAvoid().length;}),'„te doare” se poate lua înapoi');
  assert(!p.errs.length,'fără erori',p.errs);await p.context().close();

  // 9. La masă musculară „prea puțin” începe de la pragul obiectivului; peste 60 de ani, întrebat la început
  p=await open({prof:{experience:'intermediar',equipment:'gym',goal:'masa'}});
  r=await p.evaluate(function(){var o=[];planWorkouts().forEach(function(k){exercises[k].list.forEach(function(e){var c=coverLoss(k,e.name,null);if(c.m)o.push([k,encKey(e.name),c.m,c.n]);});});return o.filter(function(x){return x[3]>=4;})[0]||null;});
  if(r){await p.evaluate(function(r){showTab('program');planOutSheet(r[0],r[1]);},r);t=await sheet(p);assert(/Eu l-aș păstra/.test(t)&&/Sub 7, rezultatele/.test(t),'masă: pragul e 7, nu 4',t);
    await reload(p,function(r){planOutDo(r[0],r[1]);},r);await p.evaluate(function(){planCheckSheet();});t=await sheet(p);assert(!/E bun așa/.test(t),'„Verifică-mi planul” nu spune „e bun” când un mușchi a rămas sub prag',t);}
  assert(!p.errs.length,'fără erori',p.errs);await p.context().close();
  p=await open({nou:1});await p.evaluate(function(){obNext();obSet('goal','fit');obSet('gear','bodyweight');obNext();obSet('exp','incepator');});await tap(p,'#onboarding','Am peste 60 de ani');
  await p.evaluate(function(){obNext();obNext();obSet('time',0);});await reload(p,function(){obDone();});
  r=await p.evaluate(function(){var q=getProfile();return [q.age,q.over60,nutBodyOk(),JSON.stringify(JSON.parse(localStorage.getItem('custom_program')).morningRoutines).indexOf('morn_echilibru')>=0,planWorkouts().some(function(k){return exercises[k].list.some(function(e){return exDbOf(e.name).id==='bw_squat_scaun';});})];});
  assert(r[0]===65&&r[1]===1&&!r[2]&&r[3]&&r[4],'peste 60: echilibru dimineața și ridicări de pe scaun; vârsta exactă o spune la Nutriție',r);await p.context().close();

  await browser.close();
  console.log('\n'+pass+' trec, '+fail+' FAIL');process.exit(fail?1:0);
})();
