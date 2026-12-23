// Verificările întoarcerii în antrenament (v180) — rulează aplicația adevărată (index.html) într-un browser fără ecran.
// Cererea ownerului (7 dec 2026): „dacă mă plimb prin aplicație apare timerul, dar dacă vreau să mă întorc la antrenament
// trebuie să mă duc manual”; mai logic: atingi ceasul și revii la pagina cu pauza.
//   node test-revenire.js        (are nevoie de Playwright cu Chromium; SHOTS=dosar salvează și capturi)
// Verifică, pe română / engleză și deschis / închis, la 320, 375 și 412 px:
//   – ieșit din antrenament în pauză, ceasul de jos are rândul „Înapoi la antrenament” cu ce urmează, întreg în ecran,
//     deasupra barei de file, fără să acopere finalul ecranului (se poate derula pe deasupra lui);
//   – rândul, cifrele ceasului și cercul duc înapoi exact în pauză, la același exercițiu; −15 s / +15 s nu te mută;
//   – „Gata” de pe ceas oprește pauza și lasă doar rândul (bara subțire), care duce la setul următor;
//   – pauza terminată în afara antrenamentului trece și ea în bara subțire; pe Azi bara subțire nu apare
//     (acolo e „Continuă antrenamentul”); × o ascunde până la următorul set; după 30 de minute fără set dispare singură;
//   – antrenamentul terminat nu mai lasă nicio bară;
//   – butonul „înapoi” al telefonului (cererea din 7 dec 2026: în pauză te scotea din aplicație și ceasul se pierdea):
//     închide foaia deschisă, iese din antrenament (pauza continuă jos), urcă dintr-un ecran de detaliu, apoi la Azi;
//     pe Azi, cu antrenamentul început, întâi un mesaj scurt, apoi iese; fără antrenament iese din prima;
//   – pauza supraviețuiește închiderii aplicației (reîncărcare): ceasul continuă din ora de final, „Înapoi la antrenament”
//     duce în pauză; pauza terminată cât aplicația era închisă nu mai apare.
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările nu au rulat.');process.exit(1);}
var ROOT=__dirname,NOW='2026-12-03T10:00:00',SHOTS=process.env.SHOTS||'';
var pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
function section(t){console.log('\n▸ '+t);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var GYM={sex:'M',age:35,height:178,weight:82,experience:'intermediar',equipment:'home_min',hasBara:true,days:4,goal:'fit',morningRoutine:true,name:'Test',emphasis:'echilibrat'};

(async function(){
  var browser=await pw.chromium.launch();
  async function run(lang,mode,w,h){
    var ctx=await browser.newContext({viewport:{width:w,height:h},locale:'ro-RO',deviceScaleFactor:SHOTS?2:1,hasTouch:true,isMobile:true});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage(),errors=[];
    page.on('pageerror',function(e){errors.push(e.message);});
    page.on('dialog',function(d){d.dismiss().catch(function(){});});
    await page.clock.install({time:new Date(NOW)});
    await page.goto('http://app.local/index.html');
    await page.evaluate(function(a){
      localStorage.clear();
      var prog=ProgramGenerator.generateProgram(a.p);
      localStorage.setItem('user_profile',JSON.stringify(Object.assign({bodySet:1},a.p)));
      localStorage.setItem('custom_program',JSON.stringify(prog));
      localStorage.setItem('onboarding_done','1');
      localStorage.setItem('installHintDismissed','1');
      localStorage.setItem('training_days',JSON.stringify({days:[0,1,2,3,4,5,6]}));
      localStorage.setItem('app_lang',a.lang);localStorage.setItem('app_mode',a.mode);
      localStorage.setItem('ask_rate','0');localStorage.setItem('kp_used','1');
    },{p:GYM,lang:lang,mode:mode});
    await page.reload();
    await page.waitForFunction(function(){return typeof sessList==='function'&&typeof restBackToWorkout==='function';});
    // un antrenament de acum o săptămână, ca seturile de azi să vină completate (fără întrebarea de greutate)
    await page.evaluate(function(){
      var st=loadStore(),l=sessList();
      l.forEach(function(e){for(var s=1;s<=3;s++)st.rows.push({date:'26.11.2026',day:'JOI',type:'antrenament',exercise:e.name,set:s,reps:10,kg:isRIRRelevant(e.name)?20:0,note:'',ts:Date.parse('2026-11-26T10:00:00')});});
      localStorage.setItem(STORAGE_KEY,JSON.stringify(st));
    });
    await page.reload();
    await page.waitForFunction(function(){return typeof sessList==='function'&&typeof restBackToWorkout==='function';});
    await page.clock.runFor(800);
    var tag='['+lang+', '+mode+', '+w+'×'+h+']';
    async function shot(n){if(SHOTS)await page.screenshot({path:path.join(SHOTS,lang+'-'+mode+'-'+w+'-'+n+'.png')});}
    async function settle(){await page.clock.runFor(400);await page.waitForTimeout(60);}
    var bar=function(){return page.evaluate(function(){
      var el=document.getElementById('restTimer'),cs=getComputedStyle(el),r=el.getBoundingClientRect();
      var back=document.getElementById('rtBack'),br=back.getBoundingClientRect(),nav=document.querySelector('.bnav'),nr=nav?nav.getBoundingClientRect():null;
      var b=back.querySelector('b'),sub=document.getElementById('rtBackSub');
      var inside=[].slice.call(el.querySelectorAll('button,.rest-timer-info,.rt-ring')).filter(function(x){return getComputedStyle(x).display!=='none';}).every(function(x){var q=x.getBoundingClientRect();return q.left>=r.left-0.5&&q.right<=r.right+0.5&&q.top>=r.top-0.5&&q.bottom<=r.bottom+0.5;});
      return {shown:cs.display!=='none',wk:el.classList.contains('wk'),done:el.classList.contains('done'),top:r.top,bottom:r.bottom,left:r.left,right:r.right,h:r.height,vw:innerWidth,
        navTop:nr&&getComputedStyle(nav).display!=='none'?nr.top:null,
        backShown:getComputedStyle(back).display!=='none',backH:br.height,backTxt:b.textContent,backFits:b.scrollWidth<=b.clientWidth+1&&br.right<=r.right+0.5,
        sub:sub.textContent,subShown:getComputedStyle(sub).display!=='none',inside:inside,
        hideShown:getComputedStyle(document.getElementById('rtHide')).display!=='none',
        padBottom:parseFloat(getComputedStyle(document.body).paddingBottom),inSession:document.body.classList.contains('in-session'),
        resting:sessResting(),tab:curTabName,exIdx:sessionExIdx,clk:!!document.getElementById('ssClk')};
    });};
    var BACK=lang==='en'?'Back to workout':'Înapoi la antrenament';
    var NEXT=lang==='en'?'Up next':'Urmează';
    // salvează setul de acum la exercițiul i (prin butonul adevărat) și pornește pauza
    async function saveSet(i){
      await page.evaluate(function(i){openSession(i);},i);await settle();
      await page.evaluate(function(){var b=[].slice.call(document.querySelectorAll('#sesiune-content .rb-primary')).filter(function(x){return /sessSave\(\)/.test(x.getAttribute('onclick')||'');})[0];b.click();});
      await settle();
    }

    section(tag+' pauza, ieșit din antrenament');
    var ei0=await page.evaluate(function(){var l=sessList(),i=0;for(var j=0;j<l.length;j++){if(isRIRRelevant(l[j].name)){i=j;break;}}return i;});
    await saveSet(ei0);
    var s=await bar();
    assert(s.inSession&&s.resting&&s.clk,'după set ești în pauză, în antrenament',s);
    assert(!s.shown,'în antrenament ceasul de jos nu apare (pauza e pe ecran)',s.shown);
    await page.evaluate(function(){closeSession();showTab('program');});await settle();
    s=await bar();
    assert(s.shown&&!s.wk&&s.resting,'în Plan ceasul e jos, întreg',s);
    assert(s.backShown&&s.backTxt===BACK,'are rândul „'+BACK+'”',s.backTxt);
    assert(s.backFits,'rândul încape (nu e tăiat)',s);
    assert(s.backH>=44,'rândul se atinge ușor (≥ 44 px)',s.backH);
    assert(s.subShown&&s.sub.indexOf(NEXT)===0,'sub el scrie ce urmează',s.sub);
    assert(s.inside,'cifrele, butoanele și rândul stau toate în bară',s);
    assert(s.left>=0&&s.right<=s.vw,'bara e în ecran pe lățime',s);
    assert(s.navTop===null||s.bottom<=s.navTop+0.5,'bara stă deasupra filelor de jos',s);
    assert(!s.hideShown,'în pauză nu are × (pauza se oprește cu „Gata”)',s.hideShown);
    assert(s.padBottom>=s.h+70,'finalul ecranului se poate derula deasupra barei',{pad:s.padBottom,h:s.h});
    await shot('1-plan-pauza');
    // rândul duce înapoi exact în pauză
    await page.click('#rtBack');await settle();
    s=await bar();
    assert(s.inSession&&s.resting&&s.clk&&s.exIdx===ei0,'„'+BACK+'” te duce în pauză, la același exercițiu',s);
    await shot('2-inapoi-in-pauza');
    // și cifrele ceasului
    await page.evaluate(function(){closeSession();showTab('progres');});await settle();
    await page.click('#restTimerTime');await settle();
    s=await bar();
    assert(s.inSession&&s.resting&&s.clk&&s.exIdx===ei0,'și atingerea cifrelor ceasului te duce în pauză',s);
    // −15 s nu te mută
    await page.evaluate(function(){closeSession();showTab('nutritie');});await settle();
    var d0=await page.evaluate(function(){return restTimerState.deadline;});
    await page.click('#restTimer .rt-minus');await settle();
    s=await bar();var d1=await page.evaluate(function(){return restTimerState.deadline;});
    assert(!s.inSession&&s.tab==='nutritie'&&d1===d0-15000,'−15 s scurtează pauza și te lasă unde erai',{tab:s.tab,dd:d0-d1});

    section(tag+' după pauză: bara subțire');
    await page.click('#restTimer .rt-go');await settle();
    s=await bar();
    assert(s.shown&&s.wk&&!s.resting,'„Gata” oprește pauza și lasă doar rândul',s);
    assert(s.backTxt===BACK&&s.sub.indexOf(NEXT)===0&&s.backFits,'rândul spune „'+BACK+'” și ce urmează',s);
    assert(s.hideShown,'bara subțire are ×',s.hideShown);
    assert(s.navTop===null||s.bottom<=s.navTop+0.5,'stă deasupra filelor',s);
    assert(s.padBottom>=s.h+70,'finalul ecranului se poate derula deasupra ei',{pad:s.padBottom,h:s.h});
    await shot('3-nutritie-bara-subtire');
    await page.evaluate(function(){showTab('azi');});await settle();
    s=await bar();
    assert(!s.shown,'pe Azi bara subțire nu apare (acolo e „Continuă antrenamentul”)',s);
    await page.evaluate(function(){showTab('program');});await settle();
    s=await bar();
    assert(s.shown&&s.wk,'în Plan apare din nou',s);
    await page.click('#rtBack');await settle();
    s=await bar();
    assert(s.inSession&&!s.resting&&!s.clk&&s.exIdx===ei0,'bara subțire te duce la setul următor al aceluiași exercițiu',s);
    // pauza terminată în afara antrenamentului → bara subțire
    await saveSet(ei0);
    await page.evaluate(function(){closeSession();showTab('progres');});await settle();
    var left=await page.evaluate(function(){return restTimerState.deadline-Date.now();});
    await page.clock.runFor(left+600);await page.waitForTimeout(60);
    s=await bar();
    assert(s.shown&&s.done&&!s.wk,'la final ceasul spune „Gata!” câteva secunde',s);
    await page.clock.runFor(4500);await page.waitForTimeout(60);
    s=await bar();
    assert(s.shown&&s.wk&&!s.done,'apoi rămâne doar rândul',s);
    // × ascunde până la următorul set
    await page.click('#rtHide');await settle();
    s=await bar();
    assert(!s.shown,'× ascunde bara',s);
    await page.evaluate(function(){showTab('program');});await settle();
    s=await bar();
    assert(!s.shown,'și rămâne ascunsă pe alt ecran',s);
    await saveSet(ei0);
    await page.evaluate(function(){stopRestTimer();closeSession();showTab('program');});await settle();
    s=await bar();
    assert(s.shown&&s.wk,'după un set nou bara revine',s);
    // 30 de minute fără set → dispare singură
    await page.clock.runFor(31*60000);await page.waitForTimeout(60);
    s=await bar();
    assert(!s.shown,'după 30 de minute fără niciun set bara dispare singură',s);

    section(tag+' antrenamentul terminat');
    await page.evaluate(function(){
      var l=sessList(),d=getEffectiveDateRo();
      l.forEach(function(e,i){var n=effectiveSets(e,i);for(var k=1;k<=n;k++){if(!(setData[e.name]&&setData[e.name][k]&&setData[e.name][k].savedOnServer)){addRow({date:d,day:schedule[getEffectiveDayIdx()].day,type:'antrenament',exercise:e.name,set:k,reps:10,kg:isRIRRelevant(e.name)?20:0,note:''});}}});
    });
    await page.reload();
    await page.waitForFunction(function(){return typeof sessList==='function'&&typeof restBackToWorkout==='function';});
    await page.clock.runFor(800);
    await page.evaluate(function(){showTab('program');});await settle();
    s=await bar();
    var allDone=await page.evaluate(function(){return aziCurrentIdx(sessList())<0;});
    assert(allDone&&!s.shown,'cu tot antrenamentul făcut nu mai apare nicio bară',{allDone:allDone,s:s});

    assert(!errors.length,tag+' fără erori în pagină',errors);
    await ctx.close();
  }

  // ── butonul „înapoi” al telefonului și pauza care supraviețuiește închiderii ──
  async function runBack(lang,w,h){
    var ctx=await browser.newContext({viewport:{width:w,height:h},locale:'ro-RO',hasTouch:true,isMobile:true});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage(),errors=[];
    page.on('pageerror',function(e){errors.push(e.message);});
    page.on('dialog',function(d){d.dismiss().catch(function(){});});
    await page.clock.install({time:new Date(NOW)});
    await page.goto('http://app.local/index.html');
    await page.evaluate(function(a){
      localStorage.clear();
      var prog=ProgramGenerator.generateProgram(a.p);
      localStorage.setItem('user_profile',JSON.stringify(Object.assign({bodySet:1},a.p)));
      localStorage.setItem('custom_program',JSON.stringify(prog));
      localStorage.setItem('onboarding_done','1');localStorage.setItem('installHintDismissed','1');
      localStorage.setItem('training_days',JSON.stringify({days:[0,1,2,3,4,5,6]}));
      localStorage.setItem('app_lang',a.lang);localStorage.setItem('ask_rate','0');localStorage.setItem('kp_used','1');
    },{p:GYM,lang:lang});
    await page.reload();
    await page.waitForFunction(function(){return typeof sessList==='function'&&typeof navBackAction==='function';});
    await page.evaluate(function(){
      var st=loadStore(),l=sessList();
      l.forEach(function(e){for(var s=1;s<=3;s++)st.rows.push({date:'26.11.2026',day:'JOI',type:'antrenament',exercise:e.name,set:s,reps:10,kg:isRIRRelevant(e.name)?20:0,note:'',ts:Date.parse('2026-11-26T10:00:00')});});
      localStorage.setItem(STORAGE_KEY,JSON.stringify(st));
    });
    var URL0='http://app.local/index.html';
    async function boot(){await page.goto(URL0);await page.waitForFunction(function(){return typeof navBackAction==='function';});await page.clock.runFor(800);}
    async function settle(){await page.clock.runFor(400);await page.waitForTimeout(60);}
    async function back(){await page.evaluate(function(){history.back();});await page.waitForTimeout(80);await settle();}
    var st=function(){return page.evaluate(function(){
      var el=document.getElementById('restTimer'),t=document.getElementById('toast');
      return {tab:curTabName,inSession:document.body.classList.contains('in-session'),resting:sessResting(),bar:getComputedStyle(el).display!=='none',wk:el.classList.contains('wk'),
        modal:!!document.querySelector('.modal.show'),guard:!!(history.state&&history.state.fjNav),toast:t.classList.contains('show')?t.textContent:'',
        left:restTimerState.deadline?Math.round((restTimerState.deadline-Date.now())/1000):null,clk:!!document.getElementById('ssClk'),progView:progSt.view};
    });};
    var tag='['+lang+', '+w+'×'+h+', butonul „înapoi”]';
    section(tag);
    await boot();
    var s=await st();
    assert(s.tab==='azi'&&!s.guard,'pe Azi, fără antrenament: aplicația nu ține nimic în istoric („înapoi” iese)',s);
    // v216: cât pagina se reîncarcă nu se mai pune nimic în istoric (altfel, la pornire, aplicația ieșea singură din ea)
    await page.evaluate(function(){window.dispatchEvent(new Event('beforeunload'));showTab('nutritie');navSync();});
    s=await st();
    assert(!s.guard,'în timpul unei reîncărcări istoricul rămâne neatins',s);
    await page.clock.runFor(3200);s=await st();
    assert(s.guard,'dacă reîncărcarea nu are loc, „înapoi” merge din nou ca de obicei',s);
    await page.evaluate(function(){showTab('azi');});await settle();
    // o foaie deschisă → „înapoi” o închide; apoi Plan → Azi
    await page.evaluate(function(){showTab('program');});await settle();
    await page.evaluate(function(){planGoalSheet();});await settle();
    s=await st();
    assert(s.modal&&s.guard,'cu o foaie deschisă aplicația ține o intrare în istoric',s);
    await back();s=await st();
    assert(!s.modal&&s.tab==='program'&&s.guard,'„înapoi” închide foaia și rămâi în Plan',s);
    await back();s=await st();
    assert(s.tab==='azi'&&!s.guard,'încă un „înapoi” duce la Azi',s);
    // ecran de detaliu → ecranul principal al filei
    await page.evaluate(function(){showTab('progres');progGo('forma');});await settle();
    await back();s=await st();
    assert(s.tab==='progres'&&s.progView==='main','dintr-un ecran de detaliu „înapoi” urcă la ecranul filei',s);
    await back();s=await st();
    assert(s.tab==='azi','apoi la Azi',s.tab);
    // antrenamentul: „înapoi” în pauză iese din antrenament, nu din aplicație
    var ei0=await page.evaluate(function(){var l=sessList();for(var j=0;j<l.length;j++)if(isRIRRelevant(l[j].name))return j;return 0;});
    await page.evaluate(function(i){openSession(i);},ei0);await settle();
    await page.evaluate(function(){[].slice.call(document.querySelectorAll('#sesiune-content .rb-primary')).filter(function(x){return /sessSave\(\)/.test(x.getAttribute('onclick')||'');})[0].click();});await settle();
    s=await st();
    assert(s.inSession&&s.resting&&s.guard,'în pauză, în antrenament',s);
    await back();s=await st();
    assert(!s.inSession&&s.resting&&s.bar&&!s.wk&&page.url()===URL0,'„înapoi” în pauză te scoate din antrenament, nu din aplicație; ceasul e jos',s);
    while(s.tab!=='azi'){await back();s=await st();}
    assert(s.guard,'pe Azi, în pauză, aplicația mai ține o intrare (pentru întrebare)',s);
    await back();s=await st();
    assert(page.url()===URL0&&s.toast.indexOf(lang==='en'?'once more':'Încă o dată')>=0,'primul „înapoi” pe Azi doar întreabă',s.toast);
    if(SHOTS){await page.clock.runFor(300);await page.screenshot({path:path.join(SHOTS,lang+'-'+w+'-4-azi-inapoi.png')});}
    // pauza supraviețuiește închiderii aplicației
    var left0=s.left;
    await page.clock.runFor(5000);
    await boot();
    s=await st();
    assert(s.resting&&s.bar&&Math.abs(s.left-(left0-6))<=2,'după închidere și redeschidere ceasul continuă de unde era',{left0:left0,s:s});
    await page.click('#rtBack');await settle();
    s=await st();
    assert(s.inSession&&s.resting&&s.clk,'și „Înapoi la antrenament” duce în pauză',s);
    await back();
    while((await st()).tab!=='azi')await back();
    // pauza terminată cât aplicația era închisă nu mai apare
    var left1=(await st()).left;
    await page.evaluate(function(){/* ieșirea: pagina se descarcă */});
    await page.clock.runFor((left1+30)*1000);
    await boot();
    s=await st();
    assert(!s.resting&&!(s.bar&&!s.wk),'pauza terminată cât aplicația era închisă nu mai apare',s);
    var rr=await page.evaluate(function(){return localStorage.getItem('rest_run');});
    assert(rr===null,'termenul pauzei se șterge',rr);
    // al doilea „înapoi” pe Azi iese (antrenament început → întâi întrebarea)
    s=await st();
    if(s.guard){await back();}
    await page.goBack({waitUntil:'commit'}).catch(function(){});
    assert(page.url()!==URL0,'al doilea „înapoi” pe Azi iese din aplicație',page.url());
    assert(!errors.length,tag+' fără erori în pagină',errors);
    await ctx.close();
  }
  var combos=[['ro','light',412,915],['ro','dark',375,740],['ro','light',320,640],['en','light',375,740],['en','dark',320,640]];
  for(var i=0;i<combos.length;i++)await run.apply(null,combos[i]);
  await runBack('ro',375,740);
  await runBack('en',320,640);
  await browser.close();
  console.log('\n'+(fail?'✗':'✓')+' întoarcerea în antrenament: '+pass+' trecute · '+fail+' FAIL');
  process.exit(fail?1:0);
})().catch(function(e){console.error(e);process.exit(1);});
