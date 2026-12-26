// Verificările „Cuvintele grele” (v230): pe românește nu mai rămâne niciun nume englezesc sau cuvânt de sală, cu excepția rândului mic
// cu numele englezesc (lang="en"); cheile din jurnal rămân neatinse; în engleză numele nu se schimbă.
//   node test-cuvinte.js        (Playwright cu Chromium; SHOTS=dosar salvează capturi)
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările nu au rulat.');process.exit(1);}
var ROOT=__dirname,SHOTS=process.env.SHOTS||'',G=require('./generator.js');
var pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var PROF={sex:'M',age:40,height:178,weight:80,experience:'intermediar',equipment:'home_min',hasBara:true,days:4,goal:'recomp',morningRoutine:true,name:'Test',emphasis:'echilibrat'};
// Cuvinte pe care un om nou nu le știe. „Plank”, „Superman”, „Kegel” și „yoga” rămân: așa le spune toată lumea.
var GREU=/\b(squats?|hip thrust|thrust|lunges?|bridge|deadlift|curls?|press|fly|flyes|pull-?over|push-?ups?|pike|dips|crunch|pulldown|pushdown|pec deck|face pull|row|dead bug|dead hang|hinge|raises?|skull|carry|split|full body|upper|lower|push|pull|bodyweight|spotter|rack|core|tempo|bounce|kipping|foam|ischio|stretching|evaz\w*|lomb\w*|lombar\w*|excentric\w*|supinat\w*|quick flicks|preacher|hammer|RCT|EMG|pattern\w*)\b/i;
// v238 („Cuvintele clare”): expresii care sună ciudat sau se înțeleg în două feluri. „Mai rar” = de mai puține ori, nu mai încet.
var NECLAR=/slăbi|dai jos|masă slabă|masa slabă|mai rar(?!ă)|crești pe repetări|crești doar pe|capătul de sus|fără progresie|deload|menții (greut|repet|azi)|(mușchi\w*|mușchii) apăra|proiecți|sub bandă|1RM|1:1|stagn|unealtă|surplus|deficit|baseline/i;

(async function(){
  // ── fără ecran: datele ──
  G.EXERCISE_DB.forEach(function(x){
    var n=G.numeOf(x.name).ro||x.name;
    assert(!GREU.test(n),x.id+': numele de afișat e pe românește',n);
    assert(!GREU.test(x.ghid.err+' '+x.ghid.tip),x.id+': greșeala și sfatul n-au cuvinte de sală',(x.ghid.err+' '+x.ghid.tip).match(GREU));
    assert(!/—|vs|\d%/.test(x.ghid.tip),x.id+': sfatul e o propoziție, nu o notiță',x.ghid.tip);
  });
  var seen={};G.EXERCISE_DB.forEach(function(x){var n=G.numeOf(x.name).ro||x.name;assert(!seen[n],'nume folosit de două ori: '+n,[seen[n],x.id]);seen[n]=x.id;});

  var browser=await pw.chromium.launch();
  async function open(o){
    var ctx=await browser.newContext({viewport:{width:o.w||375,height:o.h||780},locale:'ro-RO',deviceScaleFactor:SHOTS?2:1,hasTouch:true,isMobile:true});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage();page.errs=[];page.on('pageerror',function(e){page.errs.push(e.message);});
    await page.clock.install({time:new Date('2026-12-14T18:00:00')});
    await page.goto('http://app.local/privacy.html');
    await page.addScriptTag({url:'http://app.local/motor.js'});await page.addScriptTag({url:'http://app.local/generator.js'});
    await page.evaluate(function(a){
      localStorage.clear();
      var prog=ProgramGenerator.generateProgram(a.prof),rows=[],ex=prog.exercises||prog.workouts||{};prog.meta=prog.meta||{};prog.meta.generatedAt='2026-11-30T08:00:00Z';
      if(!a.gol)[['30.11.2026',0],['07.12.2026',1]].forEach(function(w){Object.keys(ex).forEach(function(k,di){(ex[k].list||[]).forEach(function(e){
        var m=w[0].split('.'),d=new Date(+m[2],m[1]-1,+m[0]+di,18),s=('0'+d.getDate()).slice(-2)+'.'+('0'+(d.getMonth()+1)).slice(-2)+'.'+d.getFullYear();
        if(d<new Date(2026,11,14))for(var i=1;i<=3;i++)rows.push({date:s,day:'LUNI',type:'antrenament',exercise:e.name,set:i,reps:8+w[1],kg:10,note:'',ts:+d});});});});
      localStorage.setItem('fitness_jurnal_v1',JSON.stringify({version:1,rows:rows}));
      localStorage.setItem('user_profile',JSON.stringify(Object.assign({bodySet:1},a.prof)));
      localStorage.setItem('custom_program',JSON.stringify(prog));
      localStorage.setItem('program_cycle_start',a.gol?'2026-12-14':'2026-11-30');
      ['onboarding_done','installHintDismissed','first_tips'].forEach(function(k){localStorage.setItem(k,'1');});if(!a.gol)localStorage.setItem('kp_used','1');
      localStorage.setItem('ask_rate','0');localStorage.setItem('coach_tips','0');
      localStorage.setItem('app_lang',a.lang||'ro');localStorage.setItem('app_mode',a.mode||'light');
    },Object.assign({},o,{prof:Object.assign({},PROF,o.prof||{})}));
    await page.goto('http://app.local/index.html');
    await page.waitForFunction(function(){return typeof sessList==='function'&&document.querySelector('#azi-content .rb-say');});await page.clock.runFor(900);
    return page;
  }
  async function shot(page,n){if(SHOTS){await page.waitForTimeout(550);await page.screenshot({path:path.join(SHOTS,n+'.png')});}}
  // tot ce se vede, fără rândurile marcate ca engleză
  var vis=function(page){return page.evaluate(function(){
    var w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,null),n,o=[];
    while((n=w.nextNode())){var p=n.parentElement;if(!p||!n.nodeValue.trim()||p.closest('script,style,[lang="en"]')||(window.APP_LANG==='en'&&p.closest('[data-noi18n]'))||!p.getClientRects().length)continue;o.push(n.nodeValue.trim());}
    document.querySelectorAll('[aria-label]').forEach(function(e){if(e.getClientRects().length)o.push(e.getAttribute('aria-label'));});
    return o;});};
  var rau={},ecrane=0;
  async function verific(page,unde){ecrane++;var en=/^engleză/.test(unde);(await vis(page)).forEach(function(t){if(((en?/[ăâîșțĂÂÎȘȚ]/:GREU).test(t)||(!en&&NECLAR.test(t)))&&!rau[t])rau[t]=unde;});
    var over=await page.evaluate(function(){return document.documentElement.scrollWidth-innerWidth;});assert(over<=0,unde+': nimic nu iese din ecran',over);}
  var pr=[['acasă',{}],['sală',{equipment:'gym',days:5,goal:'masa'}],['corpul',{equipment:'bodyweight',hasBara:false,days:3,goal:'slabit',experience:'incepator'}],['kettlebell',{hasBara:false,home:['kettlebell'],kbKg:[12,16],days:3}],['doar bara',{hasBara:true,home:['bara'],days:3}],['gantere, fără bancă',{hasBara:false,home:['gantere'],days:3,experience:'incepator'}],['engleză, kettlebell',{hasBara:false,home:['kettlebell'],kbKg:[12,16],days:3},'en'],['engleză, fără bancă',{hasBara:false,home:['gantere'],days:4},'en'],['engleză',{equipment:'gym',days:5,goal:'masa'},'en'],['engleză, corpul',{equipment:'bodyweight',hasBara:false,days:3,goal:'slabit',experience:'incepator'},'en']];
  await Promise.all(pr.map(async function(q){
    var p=await open({prof:q[1],w:320,h:640,lang:q[2]||'ro'}),u=q[0];
    var run=async function(n,f,a){await p.evaluate(f,a);await p.clock.runFor(700);await verific(p,u+' / '+n);};
    await verific(p,u+' / Azi');
    await run('Azi, de ce',function(){aziToggle('why');});await run('Azi, cât de greu',function(){aziToggle('choose');});
    await run('Lista',function(){showTab('lista');});
    await run('Setul',function(){startWorkout();});
    await run('Cum se face',function(){openGuideByName(encKey(sessList()[0].name),todayExDay(),1);});await p.evaluate(function(){closeGuide();});
    await run('Pauza',function(){var c=sessCtx();sessSetVal(c,'reps',9);if(document.getElementById('ssKg'))sessSetVal(c,'kg',10);sessSave();});
    // tot antrenamentul, până la final: pauza spune ce urmează
    for(var g=0;g<30;g++){var gata=await p.evaluate(function(){sessRestGo();var c=sessCtx();if(!c)return true;sessSetVal(c,'reps',9);if(document.getElementById('ssKg'))sessSetVal(c,'kg',10);sessSave();return false;});await p.clock.runFor(500);if(gata)break;if(g%2)await verific(p,u+' / Pauza '+g);}
    await run('Finalul',function(){closeSession();});await run('Lista, la sfârșit',function(){showTab('lista');});
    await run('Durere',function(){openCarePain('pain','genunchi_st',encKey(sessList()[0].name));});await run('Spune-i antrenorului',function(){openTellCoach();});
    await p.evaluate(function(){closeAziSheet(true);});
    await run('Plan',function(){sessionOpen=false;showTab('program');});
    await run('Obiectivul',function(){planGoalSheet();});await run('Cum e făcut programul',function(){planWhySheet();});await run('Cum faci antrenamentul azi',function(){openDayModeSheet();});await p.evaluate(function(){closeAziSheet(true);});
    await run('Nutriție',function(){showTab('nutritie');});await run('Nutriție, de ce',function(){nutWhySheet();});await p.evaluate(function(){closeAziSheet(true);});
    await run('Cifrele pe larg',function(){localStorage.setItem('adv_mode','1');nutGo('vechi');var d=document.getElementById('nutScienceCard');if(d)d.open=true;});
    await run('Jurnalul',function(){nutGo('main');showTab('istoric');document.querySelectorAll('.vol-why').forEach(function(d){d.open=true;});});await run('Bilanțul',function(){showWeeklyDigest(0);});await p.evaluate(function(){document.getElementById('digestModal').classList.remove('show');});
    for(var z=0;z<7;z++)await run('Plan, ziua '+(z+1),function(z){planGo('zi',z);},z);
    var ex=await p.evaluate(function(){var o=[];Object.keys(exercises).forEach(function(k){(exercises[k].list||[]).forEach(function(e){o.push([k,e.name]);});});return o;});
    for(var i=0;i<ex.length;i++)await run('Fișa '+ex[i][1],function(a){planExSheet(a[0],encKey(a[1]));},ex[i]);
    await p.evaluate(function(){closeAziSheet(true);});
    await run('Progres',function(){showTab('progres');});for(var v of ['repere','greutate','rezumat','masuratori'])await run('Progres, '+v,function(v){progGo('main');progGo(v);},v);
    await run('Un exercițiu',function(n){progGo('ex',encKey(n));},ex[0][1]);await run('Rutina',function(){openAziSheet('x',buildMorningCard(0).replace('class="morning-card"','class="morning-card open"'));});
    var mo=await p.evaluate(function(){var o={};Object.keys(morningRoutines).forEach(function(k){(morningRoutines[k].list||[]).forEach(function(e){o[e.id]=1;});});return Object.keys(o);});for(var m of mo)await run('Dimineața '+m,function(m){openMorningGuide(m);},m);await p.evaluate(function(){closeGuide();closeAziSheet(true);});await run('Jurnal',function(){showTab('istoric');});await run('Forma',function(){showTab('progres');progGo('forma');});await run('Nutriție',function(){showTab('nutritie');});
    assert(!p.errs.length,u+': nicio eroare',p.errs);await p.context().close();
  }));
  Object.keys(rau).forEach(function(t){assert(false,(/^engleză/.test(rau[t])?'netradus, ':'cuvânt greu, ')+rau[t],t.slice(0,140));});
  assert(ecrane>100,'am trecut prin destule ecrane',ecrane);console.log(ecrane+' de ecrane citite');
  await browser.close();
  console.log('══════ REZULTAT: '+pass+' PASS · '+fail+' FAIL ══════');process.exit(fail?1:0);
})();
