// Verificările v201, „Jurnalul la vedere” (ownerul, 8 dec 2026: „se găsește foarte greu jurnalul… e scris mic și nu-ți sugerează că dacă
// apeși pe el apare ceva, și sub el apare «toate antrenamentele», care te duce la aceeași fereastră”).
//   - în Progres, Jurnalul are un singur rând, cu numele lui („Jurnal”), sus, sub cifre: se vede fără derulare pe orice telefon;
//     eticheta mică „Jurnal” și rândul „Toate antrenamentele” de la capătul paginii nu mai există;
//   - rândul deschide Jurnalul, iar „Înapoi la Progres” te întoarce;
//   - Jurnalul se deschide pe săptămână și pe zilele ei: prima zi e pe primul ecran; „Ce ai lucrat” și rezumatul săptămânii vin după;
//   - v235 (ownerul, 26 dec 2026: exportul pentru AI „nu prea se observă, partea de buton nici nu arată”): „Export pentru AI” e un
//     buton cu chenar, sus în Jurnal, spus și în descrierea Jurnalului din Progres și în Setări; toate deschid aceeași foaie;
//   - la fel în engleză; fără jurnal (om nou), rândul nu apare (n-ar avea ce arăta).
//   node test-jurnal-vedere.js        (are nevoie de Playwright cu Chromium)
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările nu au rulat.');process.exit(1);}
var ROOT=__dirname,pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
function section(t){console.log('\n▸ '+t);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var GEAR={bars:[{id:'mare',name:'Bara mare',kg:20}],handle:2,plates:[20,10,5,2.5,1.25,1,0.5],dbStep:null};
var PROFILE={sex:'M',age:35,height:180,weight:83,name:'Test',bodySet:1};
var SIZES=[[320,568],[360,640],[360,740],[375,812],[412,915]];

(async function(){
  var browser=await pw.chromium.launch();
  async function open(o){
    var ctx=await browser.newContext({viewport:{width:375,height:812},locale:'ro-RO',timezoneId:'Europe/Bucharest',isMobile:true,hasTouch:true});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage(),errors=[];
    page.on('pageerror',function(e){errors.push(e.message);});
    page.on('dialog',function(d){d.dismiss().catch(function(){});});
    await page.clock.install({time:new Date('2026-12-08T18:40:00+02:00')});
    await page.goto('http://app.local/index.html');
    await page.evaluate(function(a){
      localStorage.clear();
      localStorage.setItem('onboarding_done','1');localStorage.setItem('installHintDismissed','1');
      localStorage.setItem('app_lang',a.lang||'ro');localStorage.setItem('kp_used','1');
      localStorage.setItem('gear_load',JSON.stringify(a.gear));
      localStorage.setItem('legacy_program','1');localStorage.setItem('program_cycle_start','2026-11-02');localStorage.setItem('user_profile',JSON.stringify(a.profile));
      var st={version:1,rows:[]};
      if(!a.empty){
        // cinci marți la rând și azi (marți, 8 dec.), ca săptămâna curentă din Jurnal să aibă o zi lucrată
        var KG=[22,24,20,14,18],t=Date.now()-40*864e5;
        var names=['Goblet squat','Sumo squat cu ganteră','Îndreptări românești cu gantere','Step-back lunges','Ridicări pe vârfuri'],sets=[4,3,4,3,3],lo=[8,10,8,8,15];
        ['03.11.2026','10.11.2026','17.11.2026','24.11.2026','01.12.2026','08.12.2026'].forEach(function(d,di){names.forEach(function(nm,i){
          for(var s=1;s<=sets[i];s++){t+=150000;st.rows.push({type:'antrenament',date:d,day:'MARȚI',exercise:nm,set:s,reps:lo[i]+Math.min(di,1),kg:KG[i],note:'',ts:t,sts:t});}
          st.rows.push({type:'rir',date:d,day:'MARȚI',exercise:nm,set:'',reps:2,kg:'',note:'ok',ts:t+20000});
        });t+=7*864e5-20*150000;});
      }
      localStorage.setItem('fitness_jurnal_v1',JSON.stringify(st));
    },{lang:o.lang,gear:GEAR,profile:PROFILE,empty:o.empty});
    await page.reload();
    await page.waitForFunction(function(){return typeof sessList==='function'&&typeof showTab==='function';});
    await page.evaluate(function(){return document.fonts&&document.fonts.ready;});
    return {ctx:ctx,page:page,errors:errors};
  }
  function navTop(){
    var nt=innerHeight;[].forEach.call(document.querySelectorAll('body *'),function(e){var s=getComputedStyle(e),r=e.getBoundingClientRect();if(s.position==='fixed'&&e.offsetHeight&&r.bottom>=innerHeight-2&&r.top>innerHeight/2)nt=Math.min(nt,r.top);});return Math.round(nt);
  }
  function prog(){
    var c=document.getElementById('tab-progres'),row=c.querySelector('.pg-jur'),r=row&&row.getBoundingClientRect();
    var openers=[].filter.call(c.querySelectorAll('[onclick]'),function(e){return e.offsetHeight&&/^jurOpen\(\)/.test(e.getAttribute('onclick'));});
    var labs=[].map.call(c.querySelectorAll('.rb-lab'),function(l){return l.offsetHeight?l.innerText.replace(/\s+/g,' ').trim():'';});
    var stats=c.querySelector('.rb-stats'),ex=[].filter.call(c.querySelectorAll('.rb-lab'),function(l){return l.offsetHeight;})[0];
    return {row:!!row,tag:row&&row.tagName,title:row&&row.querySelector('b').innerText.trim(),sub:row&&row.querySelector('small').innerText.replace(/\s+/g,' ').trim(),
      titlePx:row&&parseFloat(getComputedStyle(row.querySelector('b')).fontSize),h:r&&Math.round(r.height),top:r&&Math.round(r.top),bottom:r&&Math.round(r.bottom),
      chev:row?row.querySelectorAll('svg').length:0,openers:openers.length,labs:labs,all:c.innerText,
      afterStats:!!(row&&stats&&stats.getBoundingClientRect().bottom<=r.top+1),beforeEx:!!(row&&ex&&r.bottom<=ex.getBoundingClientRect().top+1)};
  }
  function jur(){
    var c=document.getElementById('tab-istoric'),top=function(sel){var e=c.querySelector(sel);return e&&e.offsetHeight?Math.round(e.getBoundingClientRect().top+scrollY):null;};
    var st=[].filter.call(c.querySelectorAll('.stitle'),function(e){return e.offsetHeight;}).map(function(e){return e.innerText.trim();});
    return {shown:c.classList.contains('act')||c.offsetHeight>0,h1:c.querySelector('h1').innerText.trim(),nav:top('.week-nav'),day:top('#hist-content .hist-card'),vol:top('#volumePanel'),ai:top('#jurAiBtn'),
      rez:(function(){var b=[].filter.call(c.querySelectorAll('button'),function(e){return /showWeeklyDigest/.test(e.getAttribute('onclick')||'');})[0];return b?Math.round(b.getBoundingClientRect().top+scrollY):null;})(),titles:st,y:scrollY};
  }

  for(var li=0;li<2;li++){
    var lang=li?'en':'ro',tag='['+lang+'] ',o=await open({lang:lang}),page=o.page;
    section(tag+'Progres: un singur rând „Jurnal”, sus, sub cifre');
    await page.evaluate(function(){showTab('progres');});await page.waitForTimeout(300);
    var p=await page.evaluate(prog);
    assert(p.row&&p.tag==='BUTTON','rândul Jurnalului e un buton',p.tag);
    if(!p.row){await o.ctx.close();continue;}
    assert(p.title===(li?'Journal':'Jurnal'),'rândul poartă numele ecranului pe care îl deschide',p.title);
    assert(p.sub===(li?'all your workouts · fix a set · export for AI':'toate antrenamentele tale · corectezi un set · export pentru AI'),'dedesubt scrie ce găsești acolo',p.sub);
    assert(p.titlePx>=18,'numele e scris mare (cel puțin 18 px)',p.titlePx);
    assert(p.h>=58,'rândul e înalt cât un buton (cel puțin 58 px)',p.h);
    assert(p.chev===2,'are semnul Jurnalului și săgeata',p.chev);
    assert(p.afterStats&&p.beforeEx,'stă sub cifre și deasupra exercițiilor',[p.afterStats,p.beforeEx]);
    assert(p.openers===1,'un singur lucru din Progres deschide Jurnalul',p.openers);
    assert(p.labs.every(function(l){return !/^(Jurnal|Journal)\b/.test(l);}),'eticheta mică „Jurnal” de la capătul paginii nu mai există',p.labs);
    assert(p.all.indexOf(li?'All workouts':'Toate antrenamentele')<0,'rândul „Toate antrenamentele” nu mai există',undefined);
    for(var i=0;i<SIZES.length;i++){
      await page.setViewportSize({width:SIZES[i][0],height:SIZES[i][1]});await page.waitForTimeout(200);
      await page.evaluate(function(){window.scrollTo(0,0);});
      var z=await page.evaluate(prog),nt=await page.evaluate(navTop);
      assert(z.top>=0&&z.bottom<=nt,'pe '+SIZES[i].join('×')+' rândul „Jurnal” se vede întreg fără derulare',{top:z.top,bottom:z.bottom,nav:nt});
    }
    await page.setViewportSize({width:375,height:812});await page.waitForTimeout(200);

    section(tag+'rândul deschide Jurnalul; Jurnalul începe cu săptămâna și zilele ei');
    await page.evaluate(function(){window.scrollTo(0,120);});
    await page.click('#tab-progres .pg-jur');await page.waitForTimeout(300);
    var j=await page.evaluate(jur);
    assert(j.shown&&j.h1===(li?'Journal':'Jurnal'),'s-a deschis Jurnalul',j.h1);
    assert(j.nav!==null&&j.day!==null&&j.vol!==null&&j.rez!==null&&j.ai!==null,'săptămâna, zilele, „Ce ai lucrat”, rezumatul și exportul sunt toate acolo',j);
    assert(j.ai<j.nav&&j.nav<j.day&&j.day<j.vol&&j.vol<j.rez,'ordinea: exportul pentru AI, săptămâna, zilele, „Ce ai lucrat”, rezumatul săptămânii',j);
    assert(j.titles.indexOf(li?'History':'Istoricul')<0,'titlul „Istoricul” nu mai e nevoie (antetul spune deja „Jurnal”)',j.titles);
    for(var k=0;k<SIZES.length;k++){
      await page.setViewportSize({width:SIZES[k][0],height:SIZES[k][1]});await page.waitForTimeout(200);
      await page.evaluate(function(){window.scrollTo(0,0);});
      var jz=await page.evaluate(jur),nt2=await page.evaluate(navTop);
      assert(jz.day!==null&&jz.day+56<=nt2,'pe '+SIZES[k].join('×')+' prima zi a săptămânii e pe primul ecran',{day:jz.day,nav:nt2});
    }
    await page.setViewportSize({width:375,height:812});await page.waitForTimeout(200);

    section(tag+'„Export pentru AI”: butonul, foaia, copierea');
    await page.evaluate(function(){window.scrollTo(0,0);window._cp='';Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:function(t){window._cp=t;return Promise.resolve();}}});});
    var XT=li?'Export for AI':'Export pentru AI';
    var xb=await page.evaluate(function(){var b=document.getElementById('jurAiBtn'),s=getComputedStyle(b);return {tag:b.tagName,t:b.querySelector('b').innerText,px:parseFloat(getComputedStyle(b.querySelector('b')).fontSize),h:b.offsetHeight,bw:parseFloat(s.borderTopWidth),fill:s.borderTopColor===getComputedStyle(b.querySelector('b')).color};});
    assert(xb.tag==='BUTTON'&&xb.t===XT&&xb.px>=17&&xb.h>=58&&xb.bw>=1&&xb.fill,'arată ca un buton: chenar în culoarea temei, nume mare',xb);
    for(var q=0;q<SIZES.length;q++){
      await page.setViewportSize({width:SIZES[q][0],height:SIZES[q][1]});
      await page.click('#jurAiBtn');await page.waitForTimeout(350);
      var sh=await page.evaluate(function(){var m=document.querySelector('#aziSheet .modal-content'),b=document.getElementById('aiCopyBtn').getBoundingClientRect(),p=document.getElementById('aiSeeBtn').getBoundingClientRect();return {t:document.getElementById('aziSheetTtl').innerText.trim(),copy:Math.round(b.bottom),see:Math.round(p.bottom),h:innerHeight,over:m.scrollWidth-m.clientWidth,plin:m.querySelectorAll('.rb-primary').length};});
      assert(sh.t===XT&&sh.copy<=sh.h&&sh.see<=sh.h&&sh.over<=0&&sh.plin===1,'pe '+SIZES[q].join('×')+' foaia arată amândouă butoanele fără derulare',sh);
      await page.evaluate(function(){closeAziSheet();});await page.waitForTimeout(250);
    }
    await page.setViewportSize({width:375,height:812});
    await page.click('#jurAiBtn');await page.waitForTimeout(300);
    await page.click('#aiSeeBtn');var bx=await page.evaluate(function(){var b=document.getElementById('exportBox');return {vis:b.offsetHeight>0,t:b.textContent};});
    assert(bx.vis&&bx.t.length>1000,'„Îl văd înainte” arată textul',bx.t.length);
    await page.click('#aiSeeBtn');assert(await page.evaluate(function(){return document.getElementById('exportBox').offsetHeight===0;}),'atins iar, îl ascunde');
    await page.click('#aiCopyBtn');await page.waitForTimeout(200);
    var cp=await page.evaluate(function(){return {t:_cp,b:document.getElementById('aiCopyBtn').innerText.trim()};});
    assert(cp.t===bx.t,'se copiază exact textul arătat',[cp.t.length,bx.t.length]);
    assert(cp.b===(li?'Copied. Now paste it into the AI':'Copiat. Acum îl lipești în AI'),'butonul spune că s-a copiat și ce urmează',cp.b);
    assert(['03.11.2026','10.11.2026','17.11.2026','24.11.2026','01.12.2026','08.12.2026'].every(function(d,i){return cp.t.indexOf(d+': 22 kg × '+(i?'9, 9, 9, 9':'8, 8, 8, 8'))>0;}),'textul are toate antrenamentele, set cu set, nu doar rezumatul');
    await page.evaluate(function(){closeAziSheet();});await page.waitForTimeout(250);
    await page.evaluate(function(){setOpen('main');});await page.waitForTimeout(300);
    var sr=await page.evaluate(function(){var b=[].filter.call(document.querySelectorAll('#set-content button'),function(e){return e.getAttribute('onclick')==='aiSheet()';});if(b.length===1)b[0].click();return [b.length,b[0]&&b[0].querySelector('span').firstChild.nodeValue,document.getElementById('aziSheet').classList.contains('show')];});
    assert(sr[0]===1&&sr[1]===XT&&sr[2],'și din Setări, cu același nume, aceeași foaie',sr);
    await page.evaluate(function(){closeAziSheet();showTab('progres');window.scrollTo(0,120);jurOpen();});await page.waitForTimeout(300);
    await page.click('#tab-istoric .rb-back');await page.waitForTimeout(300);
    var back=await page.evaluate(function(){return {tab:curTabName,y:Math.round(scrollY)};});
    assert(back.tab==='progres'&&Math.abs(back.y-120)<=2,'„Înapoi la Progres” te întoarce unde erai',back);
    assert(o.errors.length===0,'fără erori în pagină',o.errors);
    await o.ctx.close();
  }

  section('om nou, fără niciun antrenament: rândul nu apare');
  var e=await open({lang:'ro',empty:true});
  await e.page.evaluate(function(){showTab('progres');});await e.page.waitForTimeout(300);
  var pe=await e.page.evaluate(function(){return {row:!!document.querySelector('#tab-progres .pg-jur'),open:/jurOpen\(\)/.test(document.getElementById('tab-progres').innerHTML)};});
  assert(!pe.row&&!pe.open&&await e.page.evaluate(function(){setOpen('main');return !document.querySelector('#set-content [onclick="aiSheet()"]');}),'fără antrenamente, Progres nu arată un Jurnal gol',pe);
  assert(e.errors.length===0,'fără erori în pagină (om nou)',e.errors);
  await e.ctx.close();

  await browser.close();
  console.log('\n'+pass+' trecute, '+fail+' FAIL');
  process.exit(fail?1:0);
})();
