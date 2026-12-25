// Verificările de încăpere și ale ecranelor aerisite (v191) — rulează aplicația adevărată (index.html) într-un browser fără ecran.
// PAZA: pe telefoanele obișnuite (de la 360×640 în sus), în antrenament
//   - la set, nimic nu stă sub panoul de jos (nici ascuns, nici tăiat) și butonul „Salvează” e la vedere;
//   - în pauză, „Sunt gata” se vede întreg fără derulare, cu graficul întreg deasupra lui;
//   - iar ce contează rămâne pe ecran: încălzirea, chenarele seturilor, discurile, sfatul (de la o înălțime în sus).
// Plus regula „întreg când e nou, strâns când se repetă”:
//   chenarele seturilor apar după primul set (numărul lor îl spune ținta: „Azi: 4 seturi de 22 kg × 11”, cu schimbarea pe rândul
//   de dedesubt, v193), recordul se spune o dată (în pauză;
//   la set doar dacă pauza e oprită), socoteala discurilor doar la primul set al exercițiului, „Completat din…” nu mai apare,
//   chitanța din pauză are un singur rând și un singur buton (din v202 tot rândul, „Seturile”, deschide „Seturile de azi”; înainte „Schimb” când erau două lucruri),
//   „Sună când se termină.” doar în primul antrenament, finalul are o singură listă cu recordul ca semn pe rând.
//   node test-incape.js        (are nevoie de Playwright cu Chromium)
// Ziua „de azi" e fixată (marți, 8 decembrie 2026, programul standard, gantere cu discuri). Cu SHOTS=dosar, salvează și capturi.
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările de încăpere nu au rulat.');process.exit(1);}
var ROOT=__dirname,NOW='2026-12-08T18:40:00',SHOTS=process.env.SHOTS||'';
var pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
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
      // cinci marți la rând, câte o repetare în plus de fiecare dată: azi ținta urcă, deci primul set salvat e record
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

  async function run(lang,mode){
    var o=await open(lang,mode,'owner'),page=o.page,en=lang==='en',tag='['+lang+', '+mode+'] ';
    var step=async function(fn,arg){var r=await page.evaluate(fn,arg);await page.waitForTimeout(160);return r;};
    var shot=async function(n){if(SHOTS){await page.waitForTimeout(250);await page.screenshot({path:path.join(SHOTS,'incape-'+lang+'-'+n+'.png')});}};
    // aceeași stare, pe toate mărimile: după fiecare schimbare de mărime ecranul se așază din nou (sessFit la „resize”)
    var onSizes=async function(name,check){
      for(var i=0;i<SIZES.length;i++){
        var z=SIZES[i];
        await page.setViewportSize({width:z[0],height:z[1]});await page.waitForTimeout(260);
        var L=await page.evaluate(layout);
        check(L,z,name+' pe '+z.join('×'));
        if(SHOTS&&(z[1]===640||z[1]===740||z[1]===844))await page.screenshot({path:path.join(SHOTS,'incape-'+lang+'-'+name.replace(/[^a-z0-9]+/gi,'-')+'-'+z.join('x')+'.png')});
      }
      await page.setViewportSize({width:375,height:812});await page.waitForTimeout(260);
    };
    var setOk=function(L,z,nm){
      assert(!L.err&&L.bad.length===0,tag+nm+': nimic sub panoul de jos',L.err||L.bad);
      assert(L.saveOk&&L.footOk,tag+nm+': „Salvează” și rândul de jos la vedere',L);
      assert(L.last&&L.lead&&L.plates,tag+nm+': „Ultima dată”, ținta și rândul cu discurile rămân',L);
    };
    var restOk=function(L,z,nm){
      assert(!L.err&&L.btnOk,tag+nm+': „Sunt gata” se vede întreg',L);
      assert(L.chartOk,tag+nm+': graficul e întreg deasupra lui „Sunt gata”',L);
      // v200: pe ecranele sub 620 px înălțime graficul din pauză e ascuns cu bună știință (regula @media din index.html); rândul cu discurile rămâne
      if(z[1]>620)assert(L.chart&&L.plates,tag+nm+': graficul și rândul cu discurile rămân pe ecran',L);
      else assert(L.plates,tag+nm+': rândul cu discurile rămâne pe ecran (graficul e ascuns pe ecranele foarte scunde)',L);
    };

    section(tag+'primul set: fără chenare goale, numărul de seturi lângă ținta de azi, încălzirea, socoteala discurilor');
    await step(function(){showTab('lista');startWorkout();});
    var s1=await page.evaluate(function(){var c=document.getElementById('sesiune-content');return {sets:!!c.querySelector('.rb-sets'),sub:c.querySelector('.rb-ttl small').innerText.replace(/\s+/g,' '),lead:c.querySelector('.rb-lead').innerText,ch:(c.querySelector('.rb-leadch')||{}).innerText,warm:!!c.querySelector('.rb-warm'),row:document.getElementById('ssPlRow').innerText,dock:c.querySelector('.rb-inp').innerText,key:sessList()[sessionExIdx].name,eff:effectiveSets(sessList()[sessionExIdx],sessionExIdx)};});
    assert(s1.key==='Goblet squat'&&s1.eff===4,'marți începe cu goblet squat, 4 seturi',s1);
    assert(!s1.sets,'înainte de primul set nu sunt chenare goale',s1.sets);
    assert(/^(Azi|Today): (4 seturi de|4 sets of) 22 kg × \d+/.test(s1.lead)&&!/seturi|sets/.test(s1.sub),'numărul de seturi stă lângă ținta de azi („Azi: 4 seturi de 22 kg × 11”), nu în subtitlu',[s1.lead,s1.sub]);
    assert(s1.ch&&/^(Două repetări în plus|Two more reps|O repetare în plus|One more rep)\.$/.test(s1.ch.trim()),'dedesubt, pe rândul lui, ce se schimbă față de ultima dată',s1.ch);
    assert(s1.warm,'încălzirea e pe ecran la primul set al exercițiului de bază');
    assert(s1.row.indexOf(en?'On each end:':'La fiecare capăt:')>=0&&s1.row.indexOf(en?'One dumbbell: handle 2 kg + plates':'O ganteră: mânerul 2 kg + discurile')>=0,'la primul set rândul cu discurile are și socoteala',s1.row);
    assert(!/Completat din|Filled in from/.test(s1.dock),'„Completat din…” nu mai apare în panou',s1.dock);
    await shot('1-set1');
    await onSizes('set1',function(L,z,nm){
      setOk(L,z,nm);
      assert(L.warm,tag+nm+': încălzirea se vede',L);
      if(z[1]>=720)assert(L.sum,tag+nm+': socoteala discurilor se vede',L);
      if(z[1]>=740&&!en)assert(L.tip,tag+nm+': și sfatul se vede',L);
    });

    section(tag+'pauza de după primul set: un rând, recordul spus aici, „Anulează setul”');
    await step(function(){sessSave();});
    var p1=await page.evaluate(function(){var c=document.getElementById('sesiune-content'),r=c.querySelector('.rb-rcpt');return {rest:sessResting(),saved:c.querySelectorAll('.rb-saved').length,t:r?r.innerText.replace(/\s+/g,' '):'',rc2:(c.querySelector('.rb-rc2')||{}).innerText,btn:r&&r.tagName==='BUTTON'?[r.querySelector('.rb-rcgo').innerText.trim()]:[],coach:c.querySelectorAll('.rb-coachline').length,all:c.innerText};});
    assert(p1.rest&&p1.saved===1,'după set vine pauza, cu un singur rând sus',p1);
    assert(p1.t.indexOf(en?'set 1 saved':'setul 1 salvat')>=0&&/22 kg × \d+/.test(p1.t),'rândul spune ce ai salvat',p1.t);
    assert(p1.rc2&&p1.rc2.indexOf(en?'Personal record':'Record personal')>=0&&p1.coach===0,'recordul e în același rând, nu pe unul separat',p1);
    assert(p1.btn.length===1&&p1.btn[0]===(en?'Sets':'Seturile'),'v202: tot rândul e un singur buton, cu „Seturile” la vedere',p1.btn);
    assert(/(Setul 2 din 4|Set 2 of 4)/.test(p1.all)&&!/seturi de|sets of/.test(p1.all),'între seturile aceluiași exercițiu rămâne „Setul 2 din 4”, fără alt număr de seturi',p1.all.slice(-200));
    assert(!/Sună când se termină|It rings when/.test(p1.all),'„Sună când se termină.” nu mai apare după primul antrenament',p1.all.slice(-120));
    await shot('2-pauza1');
    await onSizes('pauza de după setul 1',restOk);

    section(tag+'setul 2: chenarele apar, recordul nu se repetă, discurile fără socoteală (nici la − / +)');
    await step(function(){sessRestGo();});
    var s2=await page.evaluate(function(){var c=document.getElementById('sesiune-content'),b=c.querySelectorAll('.rb-sets>*');return {n:b.length,ok:b.length?b[0].classList.contains('ok'):false,cur:b.length>1?b[1].classList.contains('cur'):false,lead:c.querySelector('.rb-lead').innerText,focus:(c.querySelector('.rb-focus')||{}).innerText,cue:!!c.querySelector('.rb-focus .rb-cue'),sm:!!document.querySelector('#ssPlRow small'),row:document.getElementById('ssPlRow').innerText};});
    assert(s2.n===4&&s2.ok&&s2.cur,'după primul set apar toate chenarele: setul 1 plin, setul 2 „acum”, restul goale',s2);
    assert(/(4 seturi de|4 sets of) 22 kg/.test(s2.lead),'ținta rămâne aceeași propoziție și la setul 2',s2.lead);
    assert(s2.cue&&!/Record personal|Personal record/.test(s2.focus||''),'la set rămâne doar sfatul: recordul l-a spus pauza',s2.focus);
    assert(!s2.sm&&s2.row.indexOf(en?'On each end:':'La fiecare capăt:')>=0,'rândul cu discurile rămâne, fără socoteală',s2.row);
    await step(function(){sessStep('kg',1);});
    var s2b=await page.evaluate(function(){return {sm:!!document.querySelector('#ssPlRow small'),row:document.getElementById('ssPlRow').innerText,kg:sessCtx().v.kg};});
    assert(!s2b.sm&&s2b.kg>22&&s2b.row.indexOf(en?'On each end:':'La fiecare capăt:')>=0,'la „+” rândul arată discurile noii greutăți, dar socoteala nu reapare (n-ar face decât să împingă butoanele de sub deget)',s2b);
    await step(function(){sessStep('kg',-1);});
    await shot('3-set2');
    await onSizes('set2',function(L,z,nm){
      setOk(L,z,nm);
      assert(L.sets,tag+nm+': chenarele seturilor se văd',L);
      if(z[1]>=700&&!en)assert(L.tip,tag+nm+': sfatul se vede',L);
    });

    section(tag+'pauza dintre exerciții: record + „mai puteai” într-un rând, un singur „Schimb”');
    await step(function(){sessSave();});await step(function(){sessRestGo();});
    await step(function(){sessSave();});await step(function(){sessRestGo();});
    await step(function(){sessSave();});
    assert(await page.evaluate(function(){return rirPromptEx==='Goblet squat';}),'după ultimul set vine „câte mai puteai”');
    await step(function(){saveRIR(2);});
    var p2=await page.evaluate(function(){var c=document.getElementById('sesiune-content'),r=c.querySelector('.rb-rcpt');return {rest:sessResting(),saved:c.querySelectorAll('.rb-saved').length,t:r?r.innerText.replace(/\s+/g,' '):'',rc2:(c.querySelector('.rb-rc2')||{}).innerText,btn:r&&r.tagName==='BUTTON'?[r.querySelector('.rb-rcgo').innerText.trim()]:[],next:(c.querySelector('.rb-next')||{}).innerText,pl:(c.querySelector('.rb-restpl')||{}).innerText};});
    assert(p2.rest&&p2.saved===1&&p2.t.indexOf(en?'set 4 saved':'setul 4 salvat')>=0,'un singur rând sus și în pauza dintre exerciții',p2);
    assert(p2.rc2&&p2.rc2.indexOf(en?'Personal record':'Record personal')>=0&&p2.rc2.indexOf(en?'2 left':'mai puteai 2')>=0,'recordul și „mai puteai 2” în același rând',p2.rc2);
    assert(p2.btn.length===1&&p2.btn[0]===(en?'Sets':'Seturile'),'un singur buton: tot rândul, cu „Seturile”',p2.btn);
    assert(p2.next.indexOf(en?'Sumo squat':'Genuflexiuni sumo')>=0&&p2.pl&&p2.pl.indexOf(en?'One dumbbell: handle 2 kg + plates':'O ganteră: mânerul 2 kg + discurile')>=0,'pentru exercițiul care urmează (greutate nouă) discurile vin cu socoteala',p2.pl);
    assert(/(3 seturi de|3 sets of)\s*24 kg × \d+/.test(p2.next),'v193: pauza spune și câte seturi are exercițiul care urmează („3 seturi de 24 kg × …”)',p2.next);
    await shot('4-pauza-intre-exercitii');
    await onSizes('pauza dintre exerciții',restOk);
    await page.click('#sesiune-content .rb-rcpt');await page.waitForTimeout(150);
    var fx=await page.evaluate(function(){var s=document.getElementById('aziSheet');return {show:s.classList.contains('show'),ttl:document.getElementById('aziSheetTtl').textContent,rows:[].map.call(document.querySelectorAll('#aziSheetBody .rb-fixrows .rb-rowlink'),function(b){return b.innerText.replace(/\s+/g,' ').trim();})};});
    assert(fx.show&&fx.ttl===(en?"Today's sets":'Seturile de azi')&&fx.rows.length===3&&fx.rows[0].indexOf(en?'See or fix your sets':'Văd sau corectez seturile')===0,'rândul deschide „Seturile de azi” cu trei rânduri, întâi „Văd sau corectez seturile”',fx);
    await shot('5-ce-schimbi');
    await page.click('#aziSheetBody .rb-fixrows .rb-rowlink:nth-child(3)');await page.waitForTimeout(200);
    var un=await page.evaluate(function(){var d=setData['Goblet squat'];return {open:document.getElementById('aziSheet').classList.contains('show'),s4:!!(d[4]&&d[4].savedOnServer),s3:!!(d[3]&&d[3].savedOnServer),rest:sessResting(),rows:loadStore().rows.filter(function(r){return r.type==='antrenament'&&r.date===getEffectiveDateRo()&&r.exercise==='Goblet squat';}).length};});
    assert(!un.open&&!un.s4&&un.s3&&un.rows===3&&!un.rest,'„Anulez setul 4” îl scoate din jurnal (rămân 3) și oprește pauza',un);
    await step(function(){if(!sessionOpen)openSession(0);});
    await step(function(){sessSave();});
    await step(function(){if(rirPromptEx)saveRIR(2);});
    assert(await page.evaluate(function(){var d=setData['Goblet squat'];return !!(d[4]&&d[4].savedOnServer)&&sessResting();}),'setul 4 se poate salva din nou, cu pauza lui');

    section(tag+'al doilea exercițiu, primul set: „3 seturi de …”, socoteala pentru greutatea nouă, sfatul');
    await step(function(){sessRestGo();});
    var e2=await page.evaluate(function(){var c=document.getElementById('sesiune-content');return {key:sessList()[sessionExIdx].name,sets:!!c.querySelector('.rb-sets'),lead:c.querySelector('.rb-lead').innerText,sm:!!document.querySelector('#ssPlRow small')};});
    assert(e2.key==='Sumo squat cu ganteră'&&!e2.sets&&/(3 seturi de|3 sets of) 24 kg/.test(e2.lead)&&e2.sm,'exercițiul 2 pornește la fel: fără chenare goale, „3 seturi de …” în țintă, cu socoteala',e2);
    await shot('6-exercitiul2');
    await onSizes('exercițiul 2, set1',function(L,z,nm){
      setOk(L,z,nm);
      if(z[1]>=720)assert(L.sum,tag+nm+': socoteala discurilor se vede',L);
      if(z[1]>=700&&!en)assert(L.tip,tag+nm+': sfatul se vede',L);
    });

    section(tag+'pauza înaintea unui exercițiu început deja: „încă 2 seturi de …”');
    await step(function(){sessSave();});await step(function(){sessRestGo();});
    await step(function(){var l=sessList(),i=l.length-1,g=0;openSession(i);while(exDoneCount(l[i],i)<effectiveSets(l[i],i)-1&&g++<8){sessSave();stopRestTimer();}});
    await step(function(){sessSave();});
    await step(function(){if(rirPromptEx)saveRIR(2);});
    var p3=await page.evaluate(function(){var c=document.getElementById('sesiune-content');return {rest:sessResting(),next:(c.querySelector('.rb-next')||{}).innerText};});
    assert(p3.rest&&p3.next&&/Sumo squat|Genuflexiuni sumo/.test(p3.next)&&/(încă 2 seturi de|2 more sets of)\s*24 kg/.test(p3.next),'din exercițiul început rămân două seturi și pauza o spune',p3);
    await onSizes('pauza înaintea unui exercițiu început',restOk);
    await step(function(){sessRestGo();});

    section(tag+'finalul: o singură listă, recordul ca semn pe rândul exercițiului');
    await step(function(){
      var l=sessList();
      for(var i=0;i<l.length;i++){var g=0;while(!exComplete(l[i],i)&&g++<8){openSession(i);if(!sessCtx())break;sessSave();stopRestTimer();if(rirPromptEx)saveRIR(2);}}
    });
    await step(function(){if(rirPromptEx)saveRIR(2);if(sessResting())sessRestGo();});
    await step(function(){if(sessionOpen)closeSession();});
    var fin=await page.evaluate(function(){var c=document.getElementById('lista-content');return {say:(c.querySelector('.rb-say')||{}).innerText,old:c.querySelectorAll('.rb-rec').length,ex:c.querySelectorAll('.rb-ex').length,rec:[].map.call(c.querySelectorAll('.rb-ex.rec'),function(b){return b.innerText.replace(/\s+/g,' ');}),medals:c.querySelectorAll('.rb-ex.rec .rb-recm svg').length};});
    var nrec=fin.say?parseInt((fin.say.match(/\d+/)||[fin.say.match(/Un record|One record/)?'1':'0'])[0],10):0;
    assert(fin.say&&/Gata|Done/.test(fin.say)&&nrec>=1,'finalul spune câte recorduri ai făcut',fin.say);
    assert(fin.old===0,'recordurile nu mai au lista lor separată',fin.old);
    assert(fin.ex===5&&fin.rec.length===nrec&&fin.medals===nrec,'fiecare record e un semn pe rândul exercițiului lui (atâtea cât spune fraza)',fin);
    assert(fin.rec.every(function(t){return t.indexOf(en?'personal record':'record personal')>=0&&/\d+ kg × \d+/.test(t);}),'rândul cu record spune „record personal” și păstrează cifrele',fin.rec);
    await page.evaluate(function(){window.scrollTo(0,0);});
    await shot('7-final');
    assert(o.errors.length===0,tag+'fără erori în pagină',o.errors);
    await o.ctx.close();
  }

  // Pauza oprită din Setări: recordul nu are cine să-l spună în pauză, deci rămâne la set (o dată)
  async function noRest(lang){
    var o=await open(lang,'light','owner',null,{rest_timer_enabled:'0'}),page=o.page,en=lang==='en';
    section('['+lang+'] cu pauza oprită, recordul se spune la set');
    await page.evaluate(function(){showTab('lista');startWorkout();});await page.waitForTimeout(150);
    await page.evaluate(function(){sessSave();});await page.waitForTimeout(200);
    var s=await page.evaluate(function(){var c=document.getElementById('sesiune-content');return {rest:sessResting(),line:(c.querySelector('.rb-focus .rb-coachline')||{}).innerText,sets:c.querySelectorAll('.rb-sets>*').length};});
    assert(!s.rest&&s.sets===4,'fără pauză, rămâi la set, cu chenarele',s);
    assert(s.line&&s.line.indexOf(en?'Personal record: 22 kg ×':'Record personal: 22 kg ×')===0,'recordul e spus la set',s.line);
    var L=await page.evaluate(layout);
    assert(L.bad.length===0&&L.saveOk,'și cu vorba despre record, nimic sub panou pe 375×812',L);
    assert(o.errors.length===0,'fără erori în pagină (pauza oprită)',o.errors);
    await o.ctx.close();
  }

  // Primul antrenament din jurnal: „Sună când se termină.” se spune; cu sunetul oprit, se spune mereu că e oprit
  async function firstDay(lang){
    var en=lang==='en';
    section('['+lang+'] primul antrenament: „Sună când se termină.”; sunetul oprit se spune mereu');
    var o=await open(lang,'light','new','2026-12-04T10:00:00'),page=o.page;
    await page.evaluate(function(){showTab('lista');startWorkout();});await page.waitForTimeout(150);
    // la un exercițiu făcut prima dată, pauzele dintre seturi întreabă „Cum a fost setul?”; nota de sunet e în pauza de după ultimul set
    await page.evaluate(function(){
      var e=sessList()[sessionExIdx],g=0;
      while(!exComplete(e,sessionExIdx)&&g++<8){var c=sessCtx();if(!c)break;if(!(parseFloat(c.v.kg)>0))sessSetVal(c,'kg',40);if(!(parseFloat(c.v.reps)>0))sessSetVal(c,'reps',8);sessSave();if(!exComplete(e,sessionExIdx))sessRestGo();}
    });await page.waitForTimeout(250);
    await page.evaluate(function(){if(rirPromptEx)saveRIR(2);});await page.waitForTimeout(250);
    var a=await page.evaluate(function(){var c=document.getElementById('sesiune-content');return {rest:sessResting(),snd:(c.querySelector('.rb-snd')||{}).innerText,t:c.innerText.slice(0,160)};});
    assert(a.rest&&a.snd===(en?'It rings when the time is up.':'Sună când se termină.'),'în primul antrenament pauza spune că sună la sfârșit',a);
    await o.ctx.close();
    o=await open(lang,'light','owner',null,{rest_timer_sound:'0'});page=o.page;
    await page.evaluate(function(){showTab('lista');startWorkout();});await page.waitForTimeout(150);
    await page.evaluate(function(){sessSave();});await page.waitForTimeout(200);
    var b=await page.evaluate(function(){var c=document.getElementById('sesiune-content');return {rest:sessResting(),snd:(c.querySelector('.rb-snd')||{}).innerText};});
    assert(b.rest&&b.snd===(en?'Sound is off: keep an eye on the clock.':'Sunetul e oprit: te uiți la ceas.'),'cu sunetul oprit, pauza o spune și după primul antrenament',b);
    assert(o.errors.length===0,'fără erori în pagină (sunet)',o.errors);
    await o.ctx.close();
  }

  await run('ro','light');
  await run('en','dark');
  await noRest('ro');
  await noRest('en');
  await firstDay('ro');
  await firstDay('en');
  await browser.close();
  console.log('\n'+pass+' trecute, '+fail+' FAIL');
  process.exit(fail?1:0);
})().catch(function(e){console.error(e);process.exit(1);});
