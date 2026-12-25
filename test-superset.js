// Verificările superseturilor (opționale) — rulează aplicația adevărată (index.html) într-un browser fără ecran.
//   oprite implicit și neschimbate atunci; pornite din Plan → „Timp pe antrenament”, cu „M-am răzgândit”;
//   în antrenament: setul la primul → direct al doilea (fără pauză) → o singură pauză → iar primul; în pauză vezi amândouă;
//   seturile rămase singure, corectarea, „Azi le fac separat”, „Vreau să termin mai repede” (doar azi), exercițiul sărit;
//   niciodată în săptămâna ușoară, într-o zi ușoară, la revenirea după pauză, pentru altă zi sau cu un exercițiu nou;
//   durata e aceeași pe Azi, pe listă și în Plan; ecranele perechii încap pe 12 mărimi de telefon; ro + en.
//   node test-superset.js        (are nevoie de Playwright cu Chromium)
// Ziua „de azi" e fixată (marți, 8 decembrie 2026, programul standard). Cu SHOTS=dosar, salvează și capturi.
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările superseturilor nu au rulat.');process.exit(1);}
var ROOT=__dirname,NOW='2026-12-08T18:40:00',SHOTS=process.env.SHOTS||'';
var pass=0,fail=0;
function assertAll(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
function section(t){console.log('\n▸ '+t);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
// telefoanele obișnuite: Android mic și mediu (360 lat), iPhone SE / 8 (375×667), iPhone 12–15 (390), Android mare (412)
var SIZES=[[320,568],[360,640],[360,700],[360,720],[360,740],[360,780],[375,667],[375,812],[390,763],[390,844],[412,800],[412,915]];
var GEAR={bars:[{id:'mare',name:'Bara mare',kg:20}],handle:2,plates:[20,10,5,2.5,1.25,1,0.5],dbStep:null};
var PROFILE={sex:'M',age:35,height:180,weight:83,name:'Test',bodySet:1};
var GYM={sex:'M',age:35,height:178,weight:82,experience:'intermediar',equipment:'gym',hasBara:true,days:4,goal:'masa',morningRoutine:true,name:'Test',emphasis:'echilibrat'};

// Ce se vede pe ecranul de exercițiu, măsurat din afară (nu cu funcțiile aplicației)
function layout(){
  window.scrollTo(0,0);
  var c=document.getElementById('sesiune-content'),VH=window.innerHeight,r={cls:c.className,vh:VH,w:window.innerWidth};
  var vis=function(el){return !!(el&&el.offsetHeight>0);};
  if(document.body.classList.contains('ss-full')){
    var b=null;[].forEach.call(c.children,function(x){if(x.classList.contains('rb-primary'))b=x;});
    if(!b){r.err='fără butonul mare';return r;}
    var br=b.getBoundingClientRect(),ch=c.querySelector('.rb-restch');
    r.rest=true;r.btnTop=Math.round(br.top);r.btnBottom=Math.round(br.bottom);r.btnOk=br.top>=0&&br.bottom<=VH+0.5;
    r.chart=vis(ch);r.chartOk=!r.chart||ch.getBoundingClientRect().bottom<=br.top+0.5;
    r.plates=vis(c.querySelector('.rb-restpl'));r.sum=vis(c.querySelector('.rb-restpl small'));r.trend=vis(c.querySelector('.rb-chtrend'));
    return r;
  }
  var dock=c.querySelector('.rb-inp'),foot=c.querySelector('.rb-foot2');
  if(!dock||!foot){r.err='fără panou';return r;}
  var dr=dock.getBoundingClientRect(),bad=[],w=document.createTreeWalker(c,NodeFilter.SHOW_TEXT),n;
  while((n=w.nextNode())){
    var t=n.nodeValue.replace(/\s+/g,' ').trim(),el=n.parentElement;if(!t||dock.contains(el)||foot.contains(el))continue;
    var rg=document.createRange();rg.selectNodeContents(n);var q=rg.getBoundingClientRect();
    if(q.width<1||q.height<1)continue;
    var cs=getComputedStyle(el);if(cs.visibility==='hidden'||cs.display==='none')continue;
    if(q.bottom>dr.top+1)bad.push(t.slice(0,36));
  }
  var save=dock.querySelector('.rb-primary'),sr=save?save.getBoundingClientRect():null;
  r.bad=bad;r.saveOk=!!(sr&&sr.top>=dr.top&&sr.bottom<=VH+0.5);r.footOk=foot.getBoundingClientRect().bottom<=VH+0.5;
  r.sets=vis(c.querySelector('.rb-sets'));r.warm=vis(c.querySelector('.rb-warm'));r.tip=vis(c.querySelector('.rb-focus .rb-cue'));
  r.sum=vis(c.querySelector('#ssPlRow small'));r.plates=vis(document.getElementById('ssPlRow'));r.link=vis(c.querySelector('.rb-ttlk'));
  r.last=vis(c.querySelector('.rb-lastln'));r.lead=vis(c.querySelector('.rb-lead'));
  return r;
}

(async function(){
  var browser=await pw.chromium.launch();
  async function open(lang,mode,seed,now,ls){
    var ctx=await browser.newContext({viewport:{width:375,height:812},locale:'ro-RO',timezoneId:'Europe/Bucharest',deviceScaleFactor:SHOTS?2:1,isMobile:true,hasTouch:true});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage(),errors=[];
    page.on('pageerror',function(e){errors.push(e.message);});
    page.on('dialog',function(d){d.dismiss().catch(function(){});});
    await page.clock.install({time:new Date(now||NOW)});
    await page.goto('http://app.local/index.html');
    await page.evaluate(function(a){
      localStorage.clear();
      localStorage.setItem('onboarding_done','1');localStorage.setItem('installHintDismissed','1');
      localStorage.setItem('app_lang',a.lang);localStorage.setItem('app_mode',a.mode);
      localStorage.setItem('ask_rate','0');localStorage.setItem('kp_used','1');
      localStorage.setItem('gear_load',JSON.stringify(a.gear));
      if(a.seed==='owner'){localStorage.setItem('legacy_program','1');localStorage.setItem('program_cycle_start','2026-11-02');localStorage.setItem('user_profile',JSON.stringify(a.profile));}
      else{localStorage.setItem('user_profile',JSON.stringify(a.gym));localStorage.setItem('custom_program',JSON.stringify(ProgramGenerator.generateProgram(a.gym)));localStorage.setItem('training_days',JSON.stringify({days:[0,1,2,3,4,5,6]}));}
      Object.keys(a.ls||{}).forEach(function(k){localStorage.setItem(k,a.ls[k]);});
    },{lang:lang,mode:mode,seed:seed,gear:GEAR,profile:PROFILE,gym:GYM,ls:ls||{}});
    if(seed==='owner'){
      // cinci marți la rând
      await page.evaluate(function(){
        var KG=[22,24,20,14,18],DATES=['03.11.2026','10.11.2026','17.11.2026','24.11.2026','01.12.2026'],st={version:1,rows:[]},t=Date.now()-40*864e5;
        var names=['Goblet squat','Sumo squat cu ganteră','Îndreptări românești cu gantere','Step-back lunges','Ridicări pe vârfuri'],sets=[4,3,4,3,3],lo=[8,10,8,8,15];
        DATES.forEach(function(d,di){names.forEach(function(nm,i){
          for(var s=1;s<=sets[i];s++){t+=150000;st.rows.push({type:'antrenament',date:d,day:'MARȚI',exercise:nm,set:s,reps:lo[i]+Math.min(di,1)-(s>=3?1:0),kg:KG[i],note:'',ts:t,sts:t});}
          st.rows.push({type:'rir',date:d,day:'MARȚI',exercise:nm,set:'',reps:2,kg:'',note:'ok',ts:t+20000});
        });t+=7*864e5-20*150000;});
        localStorage.setItem('fitness_jurnal_v1',JSON.stringify(st));
      });
    }
    await page.reload();
    await page.waitForFunction(function(){return typeof sessList==='function'&&sessList().length>0;});
    await page.evaluate(function(){return document.fonts&&document.fonts.ready;});
    return {ctx:ctx,page:page,errors:errors};
  }


  var IT={A:'Step-back lunges',B:'Ridicări pe vârfuri'}; IT.RO='Fandări în spate';
  async function run(lang,mode){
    var en=lang==='en',assert=function(c,m,g){assertAll(c,'['+lang+'] '+m,g);},tag='['+lang+', '+mode+'] ',o,page;
    var ev=async function(fn,arg){var r=await page.evaluate(fn,arg);await page.waitForTimeout(170);return r;};
    var shot=async function(n,full){if(SHOTS){await page.waitForTimeout(300);await page.screenshot({path:path.join(SHOTS,'ss-'+lang+'-'+mode+'-'+n+'.png'),fullPage:!!full});}};
    // unde sunt: exercițiul de pe ecran, setul, pauza
    var st=function(){return page.evaluate(function(){
      var c=document.getElementById('sesiune-content'),l=sessList(),t=function(q){var x=c.querySelector(q);return x?x.innerText.replace(/\s+/g,' ').trim():'';};
      return {ex:l[sessionExIdx].name,rest:sessResting(),secs:sessResting()?Math.round((restTimerState.deadline-Date.now())/1000):0,rir:!!rirPromptEx,done:l.map(function(e,i){return exDoneCount(e,i);}).join(','),
        next:t('.rb-next'),nx2:t('.rb-nx2'),line:t('.rb-ssln'),save:t('.rb-inp .rb-primary'),all:c.innerText.replace(/\s+/g,' '),open:sessionOpen,tab:curTabName};});};
    var save=async function(){await page.click('#sesiune-content .rb-inp .rb-primary');await page.waitForTimeout(170);};
    var go=async function(){await page.click('#sesiune-content > .rb-primary');await page.waitForTimeout(170);};
    var rir=async function(){await ev(function(){saveRIR(2);});};
    // lunges (3) și vârfuri (4) sunt ultimele două de marți; primele trei le notez de-a gata
    var skipFirst=async function(){
      await Promise.all([page.waitForNavigation(),page.evaluate(function(){
        var store=loadStore();[0,1,2].forEach(function(i){var e=sessList()[i];for(var s=1;s<=effectiveSets(e,i);s++){var t=Date.now()-3600000+i*600000+s*120000;store.rows.push({type:'antrenament',date:today(),day:'MARȚI',exercise:e.name,set:s,reps:10,kg:20,note:'',ts:t,sts:t});}});
        localStorage.setItem('fitness_jurnal_v1',JSON.stringify(store));location.reload();
      })]);
      await page.waitForFunction(function(){return typeof sessList==='function'&&sessList().length>0;});await page.waitForTimeout(300);
    };

    // ───────── oprite: nimic nu se schimbă
    section(tag+'oprite implicit');
    o=await open(lang,mode,'owner');page=o.page;
    var off=await ev(function(){showTab('lista');var c=document.getElementById('lista-content')||document.body;return {on:ssSetting(),pairs:ssPairs().length,t:c.innerText,ord:ssOrder(sessList()).join(),dur:planDurTxt(todayExDay())};});
    assert(!off.on&&!off.pairs&&!/Superset/.test(off.t)&&off.ord==='0,1,2,3,4','fără superseturi lista arată ca înainte',off.ord);
    var durOff=off.dur;

    // ───────── Plan → Timp pe antrenament → Superseturi
    section(tag+'se pornesc din Plan');
    await ev(function(){showTab('program');planTimeSheet();});
    var ts=await ev(function(){return document.getElementById('aziSheet').innerText;});
    assert((en?/Supersets[\s\S]*Off[\s\S]*two exercises in turn/:/Superseturi[\s\S]*Oprite[\s\S]*două exerciții pe rând/).test(ts),'opțiunea e la „Timp pe antrenament”, oprită',ts);
    await page.locator('#aziSheet .rb-opt, #aziSheet button').filter({hasText:en?'two exercises in turn':'două exerciții pe rând'}).first().click();await page.waitForTimeout(250);
    var sh=await ev(function(){return document.getElementById('aziSheet').innerText.replace(/\s+/g,' ');});
    assert(sh.indexOf(en?'Your pairs':'Perechile tale')>=0&&sh.indexOf(' + ')>=0,'foaia arată perechile fiecărei zile',sh);
    assert(/Burke 2025/.test(sh),'și spune de ce merge',sh);
    assert(sh.indexOf(en?'second pair of dumbbells':'a doua pereche de gantere')>=0,'întreabă de a doua pereche de gantere (ganterele cu discuri)',sh);
    await shot('1-plan');
    var y0=await ev(function(){var c=document.querySelector('#aziSheet .modal-content');c.scrollTop=150;return c.scrollTop;});
    await ev(function(){ssSetDb2(1);});
    var d2=await ev(function(){return {y:document.querySelector('#aziSheet .modal-content').scrollTop,n:planWorkouts().filter(function(k){return ssPairsOf(k,{first:1}).length;}).length};});
    assert(d2.n===4&&d2.y===y0,'cu a doua pereche, toate cele 4 zile au pereche, iar foaia nu sare',[d2,y0]);
    await ev(function(){ssSetDb2(0);});
    await page.locator('#aziSheet .rb-primary').filter({hasText:en?'Turn on supersets':'Pornesc superseturile'}).click();await page.waitForTimeout(250);
    var on=await ev(function(){return {on:localStorage.getItem('supersets'),open:document.getElementById('aziSheet').classList.contains('show'),t:document.getElementById('tab-program').innerText,undo:!!localStorage.getItem('plan_undo'),cl:planDurTxt(todayExDay())};});
    assert(on.on==='1'&&!on.open&&on.undo,'pornite, foaia se închide, se poate întoarce',on);
    assert(on.t.indexOf(en?'Supersets on':'Superseturi pornite')>=0&&on.t.indexOf(en?'with supersets':'cu superseturi')>=0,'antrenorul spune ce s-a schimbat, iar rândul din Plan la fel',on.t.slice(0,400));
    await shot('2-plan-pornite');

    // ───────── lista și durata
    section(tag+'lista și durata');
    await ev(function(){showTab('lista');});
    var li=await ev(function(){var p=document.querySelector('.rb-sspair');return {n:document.querySelectorAll('.rb-sspair').length,ex:p?[].map.call(p.querySelectorAll('.rb-ex'),function(x){return x.innerText.replace(/\s+/g,' ');}):[],lab:p?p.querySelector('.rb-sslab').innerText.replace(/\s+/g,' '):'',h:p?p.querySelector('.rb-sslab').offsetHeight:0,over:document.documentElement.scrollWidth-innerWidth,ctx:aziCtx().durTxt,plan:planDurTxt(todayExDay()),notif:notifBody?1:0,t:document.body.innerText};});
    assert(li.n===1&&li.ex.length===2,'o pereche, cele două exerciții una sub alta',li.ex);
    assert(li.lab.indexOf(en?'no rest between them':'fără pauză între ele')>=0&&li.h>=44&&li.over<=0,'eticheta spune ce e și se poate atinge',li);
    assert(parseInt(/\d+/.exec(li.plan))<parseInt(/\d+/.exec(durOff))&&Math.abs(/\d+/.exec(li.plan)[0]-/\d+/.exec(li.ctx)[0])<=2,'durata e mai mică și aceeași pe Azi, pe listă și în Plan (Planul rotunjește la 5)',[durOff,li.plan,li.ctx]);
    await shot('3-lista',true);
    await page.click('.rb-sslab');await page.waitForTimeout(250);
    var ps=await ev(function(){return document.getElementById('aziSheet').innerText.replace(/\s+/g,' ');});
    assert(ps.indexOf(en?'then rest':'apoi iei pauza')>=0&&ps.indexOf(en?'Do them separately today':'Azi le fac separat')>=0,'foaia perechii: ce faci și cum le desparți azi',ps);
    await shot('4-foaia-perechii');
    await ev(function(){closeAziSheet(true);});

    // ───────── antrenamentul
    section(tag+'setul la primul, direct al doilea, o singură pauză');
    await skipFirst();
    await ev(function(){startWorkout();});
    var a=await st();
    assert(a.ex===IT.A&&a.line.indexOf(en?'then straight to':'apoi direct')>=0&&a.save.indexOf(en?'then the second':'apoi al doilea')>=0,'la primul exercițiu scrie că urmează direct al doilea',a);
    await shot('5-set-primul');
    await save();a=await st();
    assert(a.ex===IT.B&&!a.rest,'după „Salvează” ești direct la al doilea, fără pauză',a);
    assert(a.save.indexOf(en?'then rest':'apoi pauză')>=0&&a.line.indexOf(en?'after':'după')>=0,'la al doilea scrie „apoi pauză”',[a.save,a.line]);
    await shot('6-set-al-doilea');
    await save();a=await st();
    assert(a.rest&&a.secs>=88&&a.secs<=90,'după al doilea vine pauza (90 s, cea din Setări)',a.secs);
    assert((en||a.next.indexOf(IT.RO)>=0)&&/2/.test(a.next),'„Urmează” = setul 2 la primul',a.next);
    assert(a.nx2.indexOf(en?'then straight to':'apoi direct')>=0&&/18 kg/.test(a.nx2),'și ce faci imediat după, cu greutatea lui',a.nx2);
    await shot('7-pauza');
    // foaia „Seturile de azi" duce și la pereche
    await page.click('.rb-rcbtn');await page.waitForTimeout(250);
    var fx=await ev(function(){return document.getElementById('aziSheet').innerText.replace(/\s+/g,' ');});
    assert(fx.indexOf(en?"Its partner's sets":'Seturile de la perechea lui')>=0,'din pauză ajungi și la seturile celuilalt',fx);
    await ev(function(){closeAziSheet(true);});
    // reîncărcarea în pauză: aceeași pauză, aceeași pereche
    await page.reload();await page.waitForFunction(function(){return typeof sessList==='function'&&sessList().length>0;});await page.waitForTimeout(400);
    a=await st();
    assert(a.rest&&a.open&&(en||a.next.indexOf(IT.RO)>=0),'după reîncărcare pauza și perechea continuă',a);
    await go();a=await st();
    assert(a.ex===IT.A&&!a.rest&&a.done==='4,3,4,1,1','„Sunt gata” te duce la primul, setul 2',a);
    await save();await save();a=await st();
    assert(a.rest&&a.done==='4,3,4,2,2','runda 2 la fel',a);
    // pauza se termină singură
    await page.clock.fastForward(92000);await page.waitForTimeout(400);a=await st();
    assert(a.ex===IT.A&&!a.rest,'la sfârșitul pauzei ești la primul',a);
    // corectarea: atingi un set salvat și îl salvezi la loc, nu te mută
    await ev(function(){sessPickSet(1);});
    await save();a=await st();
    assert(a.ex===IT.A&&a.done==='4,3,4,2,2','corectarea unui set nu te mută la pereche',a);
    await ev(function(){stopRestTimer();renderSession(sessionExIdx);});
    await save();a=await st();
    assert(a.rir||a.ex===IT.B,'ultimul set la primul: „Câte mai puteai?” sau direct al doilea',a);
    if(a.rir){await rir();a=await st();}
    assert(a.ex===IT.B&&!a.rest,'după răspuns, direct al doilea',a);
    await save();a=await st();if(a.rir)await rir();a=await st();
    assert(a.done==='4,3,4,3,3'&&!a.rest,'la capăt nu mai e pauză: finalul',a);
    var rows=await ev(function(){return loadStore().rows.filter(function(r){return r.type==='antrenament'&&r.date===today();}).map(function(r){return Object.keys(r).join();}).filter(function(k,i,x){return x.indexOf(k)===i;});});
    assert(!rows.some(function(k){return /ss|super|pair/i.test(k);}),'în jurnal nu se scrie nimic în plus',rows);
    assert(o.errors.length===0,'fără erori',o.errors);
    await o.ctx.close();

    // ───────── despărțite azi, sărit, doar azi
    section(tag+'azi separat, sărit, doar pentru azi');
    o=await open(lang,mode,'owner',null,{supersets:'1'});page=o.page;
    await ev(function(){showTab('lista');ssSplit(3);});
    var sp=await ev(function(){return {n:document.querySelectorAll('.rb-sspair').length,t:document.querySelector('.rb-inl')?document.querySelector('.rb-inl').innerText:'',d:planDurTxt(todayExDay())};});
    assert(sp.n===0&&sp.t===(en?'Pair them again':'O leg la loc')&&sp.d===durOff,'„Azi le fac separat” desparte perechea și spune cum o legi la loc',sp);
    await page.click('.rb-inl');await page.waitForTimeout(200);
    assert(await ev(function(){return document.querySelectorAll('.rb-sspair').length;})===1,'„O leg la loc”');
    await skipFirst();await ev(function(){startWorkout();});await save();
    await ev(function(){skipExercise?skipExercise(encKey(sessList()[4].name),'Fără timp'):0;});
    var k=await ev(function(){return {skip:Object.keys(skipData),p:ssPairs().length};});
    if(k.skip.length)assert(k.p===0,'cu al doilea sărit, primul se face ca de obicei',k);
    await o.ctx.close();
    o=await open(lang,mode,'owner');page=o.page;
    await ev(function(){showTab('lista');openTellCoach();});
    var tl=await ev(function(){return document.getElementById('aziSheet').innerText;});
    assert(tl.indexOf(en?'I want to finish faster':'Vreau să termin mai repede')>=0,'în „Spune-i antrenorului”: „Vreau să termin mai repede”',tl);
    await ev(function(){ssToday(1);});
    var td=await ev(function(){return {n:document.querySelectorAll('.rb-sspair').length,s:localStorage.getItem('supersets'),d:JSON.parse(localStorage.getItem('superset_day')||'null')};});
    assert(td.n===1&&td.s===null&&td.d&&td.d.on===1,'doar pentru azi, setarea rămâne oprită',td);
    await ev(function(){openTellCoach();});
    assert((await ev(function(){return document.getElementById('aziSheet').innerText;})).indexOf(en?'No supersets today':'Azi fără superseturi')>=0,'și se întoarce de unde ai spus-o');
    await ev(function(){ssToday(0);});
    assert(await ev(function(){return localStorage.getItem('superset_day');})===null,'întors = nimic ținut minte');
    // cronometrul oprit: se trece direct și înapoi
    await ev(function(){localStorage.setItem('supersets','1');localStorage.setItem('rest_timer_enabled','0');});
    await skipFirst();await ev(function(){startWorkout();});
    await save();var c1=await st();await save();var c2=await st();
    assert(c1.ex===IT.B&&c2.ex===IT.A&&!c2.rest,'cu cronometrul oprit te duce direct la al doilea și înapoi',[c1.ex,c2.ex,c2.rest]);
    // pauza „alege antrenorul"
    await ev(function(){localStorage.setItem('rest_timer_enabled','1');localStorage.setItem('rest_timer_sec','auto');renderSession(sessionExIdx);});
    await save();await save();a=await st();
    assert(a.rest&&a.secs>=88&&a.secs<=90,'„alege antrenorul”: 90 s la o pereche fără exercițiu de bază',a.secs);
    await o.ctx.close();

    // ───────── când nu
    section(tag+'când nu se leagă');
    var cases=[['săptămâna ușoară',{program_cycle_start:'2026-10-19'},null,/refacere|recovery/],
      ['zi ușoară',{},function(){setDayMode('usor');},/refacere|recovery/],
      ['altă zi',{},function(){setWorkoutDate('2026-12-01');},null]];
    for(var ci=0;ci<cases.length;ci++){
      var q=cases[ci];o=await open(lang,mode,'owner',null,Object.assign({supersets:'1'},q[1]));page=o.page;
      if(q[1].program_cycle_start)await ev(function(d){localStorage.setItem('program_cycle_start',d);location.reload();},q[1].program_cycle_start),await page.waitForFunction(function(){return typeof sessList==='function'&&sessList().length>0;});
      if(q[2])await ev(q[2]);
      await ev(function(){showTab('lista');});
      var r=await ev(function(){return {p:ssPairs().length,dl:aziDeloadDay,lt:aziLightDay,t:document.body.innerText,b:isBackdated()};});
      assert(r.p===0&&(!q[3]||q[3].test(r.t)),q[0]+': separat, și scrie de ce',[r.p,r.dl,r.lt,r.b]);
      await o.ctx.close();
    }
    o=await open(lang,mode,'owner',null,{supersets:'1'});page=o.page;
    await ev(function(){var s=JSON.parse(localStorage.getItem('fitness_jurnal_v1'));s.rows=s.rows.filter(function(r){return r.exercise!=='Ridicări pe vârfuri';});localStorage.setItem('fitness_jurnal_v1',JSON.stringify(s));location.reload();});
    await page.waitForFunction(function(){return typeof sessList==='function'&&sessList().length>0;});
    await ev(function(){showTab('lista');});
    var nw=await ev(function(){return {p:ssPairs().length,t:document.body.innerText};});
    assert(nw.p===0&&nw.t.indexOf(en?'a new exercise':'un exercițiu nou')>=0,'exercițiul nou se face întâi separat, și scrie de ce',nw.p);
    await o.ctx.close();

    // ───────── „M-am răzgândit"
    o=await open(lang,mode,'owner');page=o.page;
    await ev(function(){showTab('program');ssSet(1);});
    await Promise.all([page.waitForNavigation(),page.evaluate(function(){planUndo();})]);
    await page.waitForFunction(function(){return typeof sessList==='function'&&sessList().length>0;});
    assert(await ev(function(){return localStorage.getItem('supersets');})===null,'„M-am răzgândit” le oprește');
    assert(await ev(function(){return BACKUP_KEYS.indexOf('supersets')>=0&&BACKUP_KEYS.indexOf('superset_db2')>=0;}),'setarea intră în copia de siguranță');
    await o.ctx.close();

    // ───────── încape
    section(tag+'încape pe toate mărimile');
    o=await open(lang,mode,'owner',null,{supersets:'1'});page=o.page;
    await skipFirst();await ev(function(){startWorkout();});
    var sizes=async function(nm,chk){for(var i=0;i<SIZES.length;i++){var z=SIZES[i];await page.setViewportSize({width:z[0],height:z[1]});await page.waitForTimeout(260);var L=await page.evaluate(layout);chk(L,nm+' pe '+z.join('×'),z);
      if(SHOTS&&(z[1]===568||z[1]===640||z[1]===720))await page.screenshot({path:path.join(SHOTS,'ss-'+lang+'-'+mode+'-fit-'+nm.replace(/[^a-z0-9]+/gi,'-')+'-'+z.join('x')+'.png')});}
      await page.setViewportSize({width:375,height:812});await page.waitForTimeout(260);};
    var setOk=function(L,nm){assert(!L.err&&!L.bad.length&&L.saveOk&&L.footOk,nm+': nimic sub panou',L);assert(L.last&&L.lead&&(L.plates||/^al doilea/.test(nm)),nm+': ținta, „Ultima dată” și discurile rămân',L);};
    var restOk=function(L,nm){assert(!L.err&&L.btnOk&&L.chartOk,nm+': „Sunt gata” întreg',L);assert(L.plates,nm+': rândul cu discurile rămâne',L);};
    await sizes('primul',setOk);await save();await sizes('al doilea',setOk);await save();await sizes('pauza',restOk);
    await go();await save();await save();await go();await sizes('primul setul 3',setOk);
    await save();if((await st()).rir)await rir();await sizes('al doilea setul 3',setOk);
    assert(o.errors.length===0,'fără erori',o.errors);
    await o.ctx.close();
  }
  // Antrenamente întregi, de la primul la ultimul set, pe programe diferite: niciun set pierdut sau făcut de două ori, runde în ordine
  async function whole(name,prof,ls){
    var P=Object.assign({},GYM,prof),o=await open('ro','light','new',null,Object.assign({supersets:'1',superset_db2:'1',user_profile:JSON.stringify(P)},ls||{})),page=o.page;
    var ready=function(){return page.waitForFunction(function(){return typeof sessList==='function'&&sessList().length>0;});};
    var days=await page.evaluate(function(p){
      localStorage.setItem('custom_program',JSON.stringify(ProgramGenerator.generateProgram(p)));localStorage.removeItem('training_days');localStorage.setItem('program_cycle_start','2026-11-16');
      var pr=JSON.parse(localStorage.getItem('custom_program')),st={version:1,rows:[]},t=Date.now()-8*864e5;
      Object.keys(pr.exercises).forEach(function(k){pr.exercises[k].list.forEach(function(e){for(var s=1;s<=2;s++){t+=1000;st.rows.push({type:'antrenament',date:'01.12.2026',day:'MARȚI',exercise:e.name,set:s,reps:10,kg:20,note:'',ts:t,sts:t});}});});
      localStorage.setItem('fitness_jurnal_v1',JSON.stringify(st));location.reload();return 1;
    },P);
    await page.waitForTimeout(300);await ready();
    var n=await page.evaluate(function(){return planWorkouts();}),tot=0;
    for(var i=0;i<n.length;i++){
      var r=await page.evaluate(function(k){
        currentWorkoutDay=null;var idx=schedule.findIndex(function(d){return d.exDay===k;});
        var st=loadStore();st.rows=st.rows.filter(function(r){return r.date!==today();});localStorage.setItem('fitness_jurnal_v1',JSON.stringify(st));
        if(typeof _storeVer==='number')_storeVer++;
        currentWorkoutDay=idx;setData={};skipData={};rirPromptEx=null;
        var l=sessList(),ps=ssPairs(),log=[],g=0,rests=0;startWorkout();
        while(g++<200){
          if(rirPromptEx){saveRIR(2);continue;}
          if(sessResting()){rests++;sessRestGo();continue;}
          var c=sessCtx();if(!c)break;
          if(l.every(function(e,i){return exComplete(e,i);}))break;
          if(!(parseFloat(c.v.kg)>0))sessSetVal(c,'kg',20);if(!(parseFloat(c.v.reps)>0))sessSetVal(c,'reps',10);
          log.push(sessionExIdx);sessSave(true);
        }
        return {k:k,ps:ps,log:log,rests:rests,need:l.map(function(e,i){return effectiveSets(e,i);}),done:l.map(function(e,i){return exDoneCount(e,i);})};
      },n[i]);
      tot+=r.ps.length;
      var cnt=r.need.map(function(_,x){return r.log.filter(function(y){return y===x;}).length;});
      assertAll(r.done.join()===r.need.join()&&cnt.join()===r.need.join(),name+' '+r.k+': fiecare set exact o dată',r);
      r.ps.forEach(function(p){
        var seq=r.log.filter(function(x){return x===p.a||x===p.b;}),m=Math.min(r.need[p.a],r.need[p.b]),ok=true;
        for(var j=0;j<2*m;j++)if(seq[j]!==(j%2?p.b:p.a))ok=false;
        var f=r.log.indexOf(p.a);if(r.log.slice(f,f+seq.length).join()!==seq.join())ok=false;
        assertAll(ok,name+' '+r.k+': pe rând, unul după altul, până se termină amândouă',[p,r.log.join('')]);
      });
    }
    if(!(ls&&ls.workout_time))assertAll(tot>0,name+': are perechi',tot); // la 30 de minute rămân doar cele de bază, care se fac separat
    assertAll(!o.errors.length,name+': fără erori',o.errors);
    await o.ctx.close();
  }
  await Promise.all([run('ro','light'),run('en','dark'),
    whole('sală 4 zile',{days:4}).then(function(){return whole('acasă 3 zile',{days:3,equipment:'home_min'});}),
    whole('fără echipament',{days:3,equipment:'bodyweight',experience:'incepator'}).then(function(){return whole('30 de minute',{days:4},{workout_time:'30'});})]);
  await browser.close();
  console.log('\n'+pass+' verificări trecute, '+fail+' FAIL');
  process.exit(fail?1:0);
})().catch(function(e){console.error(e);process.exit(1);});
