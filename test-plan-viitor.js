// Verificările v211 — rulează aplicația adevărată (index.html) într-un browser fără ecran.
//   Plan → fiecare săptămână, fiecare zi: la fiecare exercițiu scrie ținta (niciodată „undefined”), iar la săptămânile
//   viitoare și „ținta se stabilește atunci”;
//   engleza: toate frazele antrenorului din „De ce așa?” (toate săptămânile, toate răspunsurile), pluralele, „Seturile de azi”
//   și „altă zi” ies întregi în engleză, fără bucăți în română.
//   node test-plan-viitor.js        (are nevoie de Playwright cu Chromium)
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările nu au rulat.');process.exit(1);}
var ROOT=__dirname,NOW='2026-12-23T18:00:00+02:00',pass=0,fail=0;
function assert(c,msg,got){if(c)pass++;else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got).slice(0,900):''));}}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var prof=function(eq,x,d){return {sex:'M',age:35,height:178,weight:82,experience:x,equipment:eq,hasBara:false,days:d,goal:'fit',morningRoutine:true,name:'Test',bodySet:1};};
var PROGS={standard:null,acasa:prof('home_min','incepator',3),sala:prof('gym','intermediar',4),fara:prof('bodyweight','incepator',3)};
// pluralele din aplicație: roCount(n,'unu','mulți')
var PL=[];fs.readFileSync(path.join(ROOT,'index.html'),'utf8').replace(/roCount\([^']{1,80},'([^']+)','([^']+)'\)/g,function(_,a,b){PL.push([a,b]);return _;});

(async function(){
  var browser=await pw.chromium.launch();
  async function open(lang,profile){
    var ctx=await browser.newContext({viewport:{width:375,height:740},locale:'ro-RO',timezoneId:'Europe/Bucharest',isMobile:true,hasTouch:true});
    await ctx.route('**/*',function(r){
      var u=new URL(r.request().url());if(u.host!=='app.local')return r.abort();
      var p=u.pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    var page=await ctx.newPage(),errors=[];page.on('pageerror',function(e){errors.push(e.message);});
    await page.clock.install({time:new Date(NOW)});
    await page.goto('http://app.local/index.html');
    await page.evaluate(function(a){
      var S=function(k,v){localStorage.setItem(k,typeof v==='string'?v:JSON.stringify(v));};
      localStorage.clear();S('onboarding_done','1');S('installHintDismissed','1');S('app_lang',a.lang);S('kp_used','1');S('program_cycle_start','2026-11-30');
      if(a.profile){S('user_profile',a.profile);S('custom_program',ProgramGenerator.generateProgram(a.profile));}else S('legacy_program','1');
    },{lang:lang,profile:profile});
    await page.reload();await page.waitForFunction(function(){return typeof sessList==='function';});
    return {ctx:ctx,page:page,errors:errors};
  }

  // ───────── Plan: fiecare săptămână, fiecare zi
  for(var name of Object.keys(PROGS))for(var lang of ['ro','en']){
    console.log('\n▸ Plan, zilele din toate săptămânile: '+name+' ['+lang+']');
    var o=await open(lang,PROGS[name]);
    var r=await o.page.evaluate(async function(){
      var out={cur:getProgramWeek(),bad:[],fut:0,noTgt:[],noNote:[]};showTab('program');
      for(var w=1;w<=8;w++)for(var i=0;i<7;i++){
        planSt.week=w;planDay(i);await new Promise(function(z){setTimeout(z,0);});
        var c=document.getElementById('tab-program'),t=c.innerText;
        if(/undefined|NaN|\[object/.test(t))out.bad.push([w,i,/.{0,40}\n?(undefined|NaN|\[object)/.exec(t)[0]]);
        if(w>out.cur&&isTrainingExDay(planScheduleFor(w)[i].exDay))[].forEach.call(c.querySelectorAll('.rb-ex'),function(x){
          out.fut++;if(!/\d/.test(x.querySelector('strong').innerText))out.noTgt.push([w,i,x.innerText]);
          if(x.querySelector('small span')&&/de bază|accesoriu|main|accessory/i.test(x.innerText)&&!/ținta se stabilește atunci|target is set/i.test(x.innerText))out.noNote.push([w,i,x.innerText]);
        });
      }
      return out;
    });
    assert(r.cur===4&&r.fut>30,'sunt săptămâni viitoare de verificat',r);
    assert(!r.bad.length,'nicio zi nu arată „undefined”',r.bad.slice(0,4));
    assert(!r.noTgt.length,'fiecare exercițiu viitor are ținta scrisă',r.noTgt.slice(0,3));
    assert(!r.noNote.length,'și spune că ținta se stabilește atunci',r.noNote.slice(0,3));
    assert(!o.errors.length,'fără erori',o.errors);
    await o.ctx.close();
  }

  // ───────── engleza
  console.log('\n▸ engleza: frazele antrenorului și pluralele');
  var e=await open('en',null);
  var t=await e.page.evaluate(function(PL){
    var bad=[],n=0,seen={},RX=/[ăâîșțĂÂÎȘȚ]|\b(sau|pentru|este|zile|seturi|dintre|cu|din|la|de|pe|urci|ai|iar|greutate)\b/;
    function chk(s){if(!s||seen[s])return;seen[s]=1;n++;var x=I18N.T(s);if(RX.test(x))bad.push(x.slice(0,160));}
    PL.forEach(function(q){[1,2,7,21,61].forEach(function(k){chk(roCount(k,q[0],q[1]));});});
    for(var week=1;week<=8;week++)[0,1].forEach(function(later){[null,0,1,2,3,4].forEach(function(rv){[0,3,10,22.5,40].forEach(function(kg){[4,8,11,12,13,16].forEach(function(reps){[0,1].forEach(function(old){
      var rows=[];
      for(var s=1;s<=3;s++){
        if(old)rows.push({type:'antrenament',date:'10.12.2026',exercise:'X',set:s,reps:12,kg:kg?kg+5:0,ts:1});
        rows.push({type:'antrenament',date:'17.12.2026',exercise:'X',set:s,reps:reps,kg:kg,ts:2});
      }
      if(rv!=null)rows.push({type:'rir',date:'17.12.2026',exercise:'X',reps:rv,note:'ok',ts:3});
      var x=Coach.starRec({rows:rows,name:'X',target:'8–12',week:week,plannedSets:4,today:'23.12.2026',later:!!later,manualDeload:false,equip:['gantere']});
      if(x&&x.action!=='deload'&&x.action!=='start'){var y=baseWhyRec(x,week);chk(y.pre);chk(y.body);}
    });});});});});
    return {n:n,bad:bad};
  },PL);
  assert(PL.length>50&&t.n>150,'fraze verificate',[PL.length,t.n]);
  assert(!t.bad.length,'toate ies întregi în engleză',t.bad.slice(0,8));

  console.log('\n▸ engleza: „De ce așa?”, „Seturile de azi”, altă zi');
  var RO=/[ăâîșțĂÂÎȘȚ]|\b(seturi|cu|din|la|urci)\b/;
  var w=await e.page.evaluate(async function(){
    var W=function(){return new Promise(function(z){setTimeout(z,60);});},T=function(){return document.getElementById('aziSheet').innerText.replace(/\s+/g,' ');},r={};
    _whyList=[baseWhyRec({action:'add_set',tip:'Săpt. 7: volum. Aceleași greutăți și rep-uri, dar 5 seturi în loc de 4.'},7)];openWhySheet();await W();r.why=T();closeAziSheet(true);
    setDayMode('usor');await W();_whyList=[energyWhy()];openWhySheet();await W();r.easy=T();closeAziSheet(true);setDayMode('normal');
    showTab('azi');doDayToday(0);await W();openSession(0);
    var nm=sessList()[0].name;setData[nm]={1:{reps:10,kg:20}};saveSet(encKey(nm),1,0,false,true);await W();sessFixSheet();await W();r.fix=T();closeAziSheet(true);stopRestTimer();closeSession();
    setWorkoutDate('2026-12-21');await W();r.day=document.querySelector('.override-banner').innerText;
    return r;
  });
  assert(/The program, week 7 of 8: Volume\. Same weights and reps, but 5 sets instead of 4\./.test(w.why)&&!RO.test(w.why),'săptămâna 7',w.why);
  assert(/90% of the weight and one set fewer/.test(w.easy)&&!RO.test(w.easy),'ziua ușoară',w.easy);
  assert(/20 kg × 10/.test(w.fix)&&!RO.test(w.fix),'„Seturile de azi” cu numele exercițiului în engleză',w.fix);
  assert(/the day before yesterday/.test(w.day)&&!RO.test(w.day),'altă zi',w.day);
  assert(!e.errors.length,'fără erori',e.errors);
  await browser.close();
  console.log('\n'+pass+' trec, '+fail+' pică');process.exit(fail?1:0);
})().catch(function(e){console.log('EROARE',e.stack);process.exit(1);});
