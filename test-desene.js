// Verificările „Omulețul” (v229): fiecare exercițiu are desen, cele de începător au trei pași simpli, iar „Cum se face” începe cu ele.
//   node test-desene.js        (Playwright cu Chromium; SHOTS=dosar salvează capturi)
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

  var D=require('./desene.js'),G=require('./generator.js'),p,r,L,EX=G.EXERCISE_DB;
  // 1. Fiecare exercițiu din bibliotecă are desen, corect făcut
  EX.forEach(function(x){
    var d=D.desen(x.id);if(!d){assert(false,x.name+': fără desen');return;}
    assert(!/NaN|undefined|Infinity/.test(d.a+d.b)&&(d.b||x.id==='bw_plank'),x.name+': desen întreg');
    assert(d.dep<4,x.name+': mâna sau talpa e prea departe de corp',d.dep);
  });
  Object.keys(D.D).concat(Object.keys(D.PASI)).forEach(function(k){assert(EX.some(function(x){return x.id===k;}),k+': nu e în bibliotecă');});
  // 2. Tot ce poate primi un începător are și pașii scriși, în amândouă limbile
  global.window={};(0,eval)(fs.readFileSync(path.join(ROOT,'i18n-en.js'),'utf8'));var T=window.I18N_EN,nume={};
  ['bodyweight','home_min','gym'].forEach(function(eq){['M','F'].forEach(function(sex){[2,3,4,5,6].forEach(function(d){[30,65].forEach(function(age){['fit','slabit','recomp','masa'].forEach(function(goal){['echilibrat','glute'].forEach(function(em){[false,true].forEach(function(fb){
    var q=G.generateProgram({sex:sex,age:age,height:170,weight:75,experience:'incepator',equipment:eq,hasBara:eq==='gym',days:d,goal:goal,morningRoutine:false,emphasis:em,flatBench:fb});
    if(!q.errors)Object.keys(q.exercises).forEach(function(k){q.exercises[k].list.forEach(function(e){nume[e.name]=1;});});
  });});});});});});});
  [['kettlebell'],['bara'],['gantere'],['gantere','banca'],['kettlebell','gantere'],['bara','gantere','kettlebell']].forEach(function(home){['M','F'].forEach(function(sex){[2,3,4].forEach(function(d){[30,65].forEach(function(age){['echilibrat','glute'].forEach(function(em){
    var q=G.generateProgram({sex:sex,age:age,height:170,weight:75,experience:'incepator',equipment:G.homeProfile(home).equipment,hasBara:home.indexOf('bara')>=0,home:home,days:d,goal:'fit',morningRoutine:false,emphasis:em});
    assert(!q.errors,home.join(' + ')+': program făcut',q.errors);if(!q.errors)Object.keys(q.exercises).forEach(function(k){q.exercises[k].list.forEach(function(e){nume[e.name]=1;});});
  });});});});});
  var fp=Object.keys(nume).filter(function(n){var x=G.byName(n);return n!=='Plank + Dead bug'&&!(x&&D.pasi(x.id));});assert(!fp.length,'începător: exerciții fără pași',fp);
  Object.keys(D.PASI).forEach(function(k){assert(D.PASI[k].length===3,k+': trei pași');D.PASI[k].forEach(function(s){assert(T[s]&&s.length<=170&&!/—|bodyweight|core\b|tempo|flex(ezi|ie)|evazat|excentric/i.test(s),k+': pas scurt, simplu și tradus',s);});});

  // 3. În aplicație: „Cum se face” începe cu desenul, apoi pașii; pe mărimi, ro + en, deschis + închis
  var fisa=function(){return p.evaluate(function(){var b=document.getElementById('guideBody'),m=document.querySelector('#guideModal .modal-content'),o=b.querySelector('.rb-om'),s=b.querySelector('.rb-om svg'),q=b.querySelector('.rb-pasi'),t=b.innerText.replace(/\s+/g,' ');
    var fill=s?getComputedStyle(s.querySelector('.f')).fill:'',bg=getComputedStyle(m).backgroundColor;
    return {n:b.querySelectorAll('.rb-om svg').length,li:b.querySelectorAll('.rb-pasi li').length,t:t,ob:o?Math.round(o.getBoundingClientRect().bottom):0,h:innerHeight,w:m.scrollWidth-m.clientWidth,ord:!!(o&&q&&o.compareDocumentPosition(q)&4),fill:fill,bg:bg};});};
  for(var z of [{w:375,h:780},{w:320,h:568,lang:'en',mode:'dark'},{w:360,h:640,mode:'dark'},{w:390,h:844,lang:'en'}]){
    var en=z.lang==='en';p=await open(Object.assign({tips:1},z));
    for(var nm of ['Goblet squat','Împins gantere bancă înclinată 30–45°']){
      await p.evaluate(function(n){closeSession();openGuideByName(encodeURIComponent(n),todayExDay(),1);},nm);await p.clock.runFor(400);r=await fisa();
      assert(r.n===2&&r.li===3&&r.ord&&(en?/Start like this Get here/:/Începi așa Ajungi aici/).test(r.t)&&r.w<=0,z.w+' '+(z.lang||'ro')+': '+nm,r);
      assert(r.ob<=r.h||z.h<600,'desenul se vede fără derulare',r);assert(r.fill&&r.fill!==r.bg,'omulețul se vede pe fundal',[r.fill,r.bg]);
      if(en)assert(!/Începi|Ajungi|Cobori|Împingi/.test(r.t),'tradus',r.t.slice(0,400));
      if(nm==='Goblet squat')await shot(p,'fisa-'+z.w+(en?'-en':''));
    }
    assert(!p.errs.length,'fără erori',p.errs);await p.context().close();
  }
  p=await open({tips:1});
  await p.evaluate(function(){openGuideByName(encodeURIComponent('Goblet squat'),todayExDay());});await p.clock.runFor(300);r=await fisa();
  assert(r.n===2&&r.li===3,'fișa din Plan: desenul sus, pașii la „Cum se face”',r.t.slice(0,200));await shot(p,'fisa-plan');
  await p.evaluate(function(){openGuideByName(encodeURIComponent('Plank + Dead bug'),'marti',1);});await p.clock.runFor(300);r=await fisa();
  assert(r.n===3&&r.li===6&&/Prima mișcare Stai așa/.test(r.t)&&/A doua mișcare Începi așa/.test(r.t),'două mișcări, două desene',r.t.slice(0,300));await shot(p,'plank-dead-bug');
  await p.evaluate(function(){openGuideByName(encodeURIComponent('Fluturări gantere bancă plată'),null,1);});await p.clock.runFor(300);r=await fisa();assert(/Văzut de sus/.test(r.t),'desenul de sus spune că e de sus');
  // un exercițiu pus de om, fără desen: ca înainte
  await p.evaluate(function(){openGuideByName(encodeURIComponent('Exercițiul meu'),null,1);});await p.clock.runFor(300);r=await fisa();assert(r.n===0&&/Controlat, încet/.test(r.t),'fără desen: textul de dinainte',r.t);
  assert(!p.errs.length,'fără erori',p.errs);await p.context().close();

  await browser.close();
  console.log('══════ REZULTAT: '+pass+' PASS · '+fail+' FAIL ══════');process.exit(fail?1:0);
})().catch(function(e){console.log(e);process.exit(1);});
