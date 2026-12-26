// Verificările v209 — „Încep” la vedere pe Azi și când antrenorul are un cartonaș (ownerul, 22 dec 2026: „ok”).
//   - în zilele cu antrenament, cartonașul stă imediat sub blocul „Antrenamentul”; „Încep” se vede fără derulare;
//   - dimineața, rutina rămâne prima (hotărârea ownerului din 5 dec 2026), iar desenul lasă loc pe ecranele scunde;
//   - în zilele fără antrenament, cartonașul rămâne sub antrenor („Fac azi” aduce antrenamentul zilei).
//   node test-azi-incep.js        (are nevoie de Playwright cu Chromium; SHOTS=dosar salvează capturi)
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările nu au rulat.');process.exit(1);}
var ROOT=__dirname,SHOTS=process.env.SHOTS||'',pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
function section(t){console.log('\n▸ '+t);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};

(async function(){
  var browser=await pw.chromium.launch();
  async function open(o){
    var ctx=await browser.newContext({viewport:{width:360,height:740},locale:'ro-RO',timezoneId:'Europe/Bucharest',isMobile:true,hasTouch:true,deviceScaleFactor:SHOTS?2:1});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage(),errors=[];
    page.on('pageerror',function(e){errors.push(e.message);});
    await page.clock.install({time:new Date(o.now)});
    await page.goto('http://app.local/index.html');
    await page.evaluate(function(a){
      localStorage.clear();
      var S=function(k,v){localStorage.setItem(k,v);};
      S('onboarding_done','1');S('installHintDismissed','1');S('app_lang',a.lang||'ro');S('app_mode',a.mode||'light');S('kp_used','1');
      S('legacy_program','1');S('program_cycle_start','2026-11-02');
      S('user_profile',JSON.stringify({sex:'M',age:35,height:180,weight:83,name:'Test',bodySet:1}));
      if(a.pain)S('coach_care',JSON.stringify([Analytics.careNew(a.pain,new Date(2026,11,4),1)]));
      var KG=[22,24,20,14,18],rows=[],t=Date.now()-40*864e5,names=['Goblet squat','Sumo squat cu ganteră','Îndreptări românești cu gantere','Step-back lunges','Ridicări pe vârfuri'];
      ['03.11.2026','10.11.2026','17.11.2026','24.11.2026','01.12.2026'].forEach(function(d){names.forEach(function(n,i){
        for(var s=1;s<=3;s++){t+=150000;rows.push({type:'antrenament',date:d,day:'MARȚI',exercise:n,set:s,reps:10,kg:KG[i],note:'',ts:t,sts:t});}
      });t+=6*864e5;});
      // vineri e făcută: o singură zi sărită, nu o absență (v242, test-te-primeste.js)
      [1,2,3].forEach(function(n){rows.push({date:'04.12.2026',day:'VINERI',type:'antrenament',exercise:'Hip thrust cu bara',set:n,reps:10,kg:40,note:'',ts:Date.parse('2026-12-04T18:00:00')+n*150000,sts:Date.parse('2026-12-04T18:00:00')+n*150000});});
      if(a.pain)rows.push({type:'durere',date:'04.12.2026',day:'VINERI',exercise:a.pain.zone,set:'',reps:3,kg:'',note:'',ts:Date.parse('2026-12-04T10:00:00')});
      S('fitness_jurnal_v1',JSON.stringify({version:1,rows:rows}));
    },o);
    await page.reload();
    await page.waitForFunction(function(){return typeof sessList==='function'&&sessList().length>0;});
    await page.evaluate(function(){return document.fonts&&document.fonts.ready;});
    await page.evaluate(function(){showTab('azi');});await page.waitForTimeout(250);
    return {ctx:ctx,page:page,errors:errors};
  }
  // ordinea bucăților de pe Azi + unde se termină butonul plin
  function azi(){
    var c=document.getElementById('azi-content'),nav=document.querySelector('.nav,.tabbar,nav'),on=c.querySelector('.rb-block .rb-pill.on'),card=c.querySelector('.note');
    var ord=[].map.call(c.querySelectorAll('.rb-coach,.rb-block,.note,.rb-mem'),function(e){return e.classList.contains('rb-coach')?'antrenor':e.classList.contains('note')?'cartonas':e.classList.contains('rb-mem')?'memorie':e.classList.contains('cool')?'antrenament':(e.classList.contains('warm')||e.classList.contains('rb-mornlow'))?'dimineata':'alt';});
    return {ord:ord.join(' '),n:c.querySelectorAll('.note').length,card:card?card.innerText.replace(/\s+/g,' '):'',btn:on?Math.round(on.getBoundingClientRect().bottom+window.scrollY):-1,btnTxt:on?on.innerText:'',nav:Math.round(nav.getBoundingClientRect().top),wide:document.documentElement.scrollWidth<=window.innerWidth};
  }
  async function shot(page,n){if(SHOTS){fs.mkdirSync(SHOTS,{recursive:true});await page.screenshot({path:path.join(SHOTS,n+'.png')});}}
  // [lățime, înălțime, și dimineața?] — pe 320×568 rutina de dimineață nu mai lasă loc: acolo „Încep” se cere doar după prânz
  var SIZES=[[320,568,0],[360,640,1],[360,700,1],[360,740,1],[375,667,1],[375,740,1],[375,812,1],[390,844,1],[412,915,1]];
  async function fits(page,tag,morning){
    for(var i=0;i<SIZES.length;i++){
      var s=SIZES[i];if(morning&&!s[2])continue;
      await page.setViewportSize({width:s[0],height:s[1]});await page.waitForTimeout(120);
      var a=await page.evaluate(azi);
      assert(a.btn>0&&a.btn<=a.nav,tag+', '+s[0]+'×'+s[1]+': „Încep” se vede fără derulare',{btn:a.btn,nav:a.nav});
      assert(a.wide,tag+', '+s[0]+'×'+s[1]+': nimic nu iese în lateral');
    }
    await page.setViewportSize({width:360,height:740});await page.waitForTimeout(120);
  }

  var RUNS=[{lang:'ro',mode:'light'},{lang:'en',mode:'dark'}];
  for(var k=0;k<RUNS.length;k++){
    var L=RUNS[k],tag=L.lang,o,a;
    section('['+tag+'] seara, luni a rămas nefăcut: antrenamentul întâi, cartonașul imediat sub el');
    o=await open({now:'2026-12-08T18:40:00',lang:L.lang,mode:L.mode});
    a=await o.page.evaluate(azi);
    assert(/^antrenor antrenament cartonas/.test(a.ord),'ordinea: antrenorul, antrenamentul, cartonașul',a.ord);
    assert(a.n===1&&(tag==='ro'?/A rămas nefăcut antrenamentul de luni/:/Monday/i).test(a.card),'cartonașul e cel al zilei sărite, unul singur',a.card);
    await shot(o.page,tag+'-seara');
    await fits(o.page,'['+tag+'] seara',false);
    // butoanele cartonașului merg și din locul nou
    await o.page.evaluate(function(){document.querySelectorAll('#azi-content .note .note-btns .btn')[1].click();});await o.page.waitForTimeout(150);
    a=await o.page.evaluate(azi);
    assert(!/A rămas nefăcut/.test(a.card)&&a.btn<=a.nav,'„Sar peste” închide cartonașul',a.card);
    // oricare alt cartonaș, oricât de lung, stă în același loc
    await o.page.evaluate(function(){window.aziCoachCardHtml=function(){return '<div class="note coach-card"><strong>Probă.</strong> '+new Array(60).join('text lung ')+'</div>';};renderToday();});
    a=await o.page.evaluate(azi);
    assert(/^antrenor antrenament cartonas/.test(a.ord),'orice cartonaș vine după antrenament',a.ord);
    await fits(o.page,'['+tag+'] cartonaș lung',false);
    assert(o.errors.length===0,'fără erori în pagină',o.errors);
    await o.ctx.close();

    section('['+tag+'] dimineața: rutina rămâne prima, „Încep” al antrenamentului tot la vedere');
    o=await open({now:'2026-12-08T08:10:00',lang:L.lang,mode:L.mode});
    a=await o.page.evaluate(azi);
    assert(/^antrenor dimineata antrenament cartonas/.test(a.ord),'ordinea: antrenorul, Dimineața, antrenamentul, cartonașul',a.ord);
    await shot(o.page,tag+'-dimineata');
    await fits(o.page,'['+tag+'] dimineața',true);
    assert(o.errors.length===0,'fără erori în pagină',o.errors);
    await o.ctx.close();

    section('['+tag+'] zi fără antrenament: cartonașul rămâne sub antrenor');
    o=await open({now:'2026-12-09T18:40:00',lang:L.lang,mode:L.mode});
    a=await o.page.evaluate(azi);
    assert(/^antrenor cartonas/.test(a.ord),'cartonașul e imediat sub antrenor',a.ord);
    assert((tag==='ro'?/Fac azi/:/today/i).test(a.card),'și poate aduce antrenamentul azi',a.card);
    await shot(o.page,tag+'-zi-libera');
    // „Fac azi” → ziua devine zi de antrenament, fără cartonaș
    await o.page.evaluate(function(){document.querySelector('#azi-content .note .btn-acc').click();});await o.page.waitForTimeout(200);
    a=await o.page.evaluate(azi);
    assert(a.n===0&&/antrenament/.test(a.ord),'„Fac azi” pune antrenamentul pe azi',a.ord);
    assert(o.errors.length===0,'fără erori în pagină',o.errors);
    await o.ctx.close();
  }

  section('durere ținută minte: întrebarea stă sub antrenament, iar „Ți-a trecut?” rămâne sus');
  var o2=await open({now:'2026-12-08T18:40:00',pain:{kind:'pain',zone:'genunchi_st',lvl:2,since:'azi',dur:'zile'}});
  var p=await o2.page.evaluate(function(){var c=document.querySelector('#azi-content .rb-coach');return {coach:c.innerText.replace(/\s+/g,' '),ask:!!careAskCardHtml()};});
  var a2=await o2.page.evaluate(azi);
  assert(p.ask&&/^antrenor antrenament cartonas/.test(a2.ord),'întrebarea la termen e cartonașul de sub antrenament',{ask:p.ask,ord:a2.ord});
  assert(/Ți-a trecut/.test(p.coach),'rândul „Ți-a trecut?” e deasupra antrenamentului',p.coach);
  assert(a2.btn<=a2.nav,'„Încep” la vedere și cu durerea ținută minte',{btn:a2.btn,nav:a2.nav});
  await o2.ctx.close();

  await browser.close();
  console.log('\n'+pass+' trecute, '+fail+' FAIL');
  process.exit(fail?1:0);
})();
