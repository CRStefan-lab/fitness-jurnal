// Verificările v212, animațiile (ownerul, 23 dec 2026: „să adăugăm și ceva animații?”, „când faci un PR să apară ceva frumos”, apoi
// „Toate nouă” și „dacă mai avem unde le introduce e super”). Ce se păzește:
//   - fiecare moment mare pornește o singură dată: finalul, recordul (o dată pe exercițiu), întoarcerea după pauză, seria, rezumatul;
//   - niciodată două mari deodată: la antrenamentul care încheie săptămâna se mișcă seria, nu și cerul;
//   - nimic nu întârzie: pauza pornește odată cu salvarea, ecranul are de la început butoanele, foaia e închisă din prima clipă;
//   - la sfârșit rămân cifrele adevărate și nimic în plus pe ecran; cu „mișcare redusă” nu pornește nicio animație;
//   - ce e nou pe ecran: drumul de pe cerul de pe Azi (doar în ziua întoarcerii) și rândul seriei de pe ecranul de final.
//   node test-animatii.js        (are nevoie de Playwright cu Chromium; SHOTS=dosar salvează și capturi)
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările nu au rulat.');process.exit(1);}
var ROOT=__dirname,pass=0,fail=0,SHOTS=process.env.SHOTS||'';
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var PROFILE={sex:'M',age:35,height:180,weight:83,name:'Test',bodySet:1};
var MARTI='2026-12-08T18:40:00+02:00',NOI=['02','03','05','09','10','12','16','17','19','23','24','26'];

(async function(){
  var browser=await pw.chromium.launch();
  // zile = [['dd.mm.yyyy', 'LUNI'…, nota]] cu câte trei seturi, peste cele cinci marți cu Goblet squat și îndreptări
  async function open(o){
    var ctx=await browser.newContext({viewport:{width:o.w||375,height:o.h||740},locale:'ro-RO',timezoneId:'Europe/Bucharest',isMobile:true,hasTouch:true,reducedMotion:o.reduce?'reduce':'no-preference'});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage();page.errs=[];
    page.on('pageerror',function(e){page.errs.push(e.message);});
    await page.clock.install({time:new Date(o.now||MARTI)});
    await page.goto('http://app.local/index.html');
    await page.evaluate(function(a){
      localStorage.clear();
      var S=function(k,v){localStorage.setItem(k,v);},o=a.o;
      S('onboarding_done','1');S('installHintDismissed','1');S('app_lang',o.lang||'ro');S('kp_used','1');S('ask_rate','0');
      S('app_mode',o.dark?'dark':'light');if(o.theme)S('app_theme',o.theme);
      S('legacy_program','1');S('program_cycle_start',o.cycle||'2026-11-02');S('user_profile',JSON.stringify(a.profile));
      var st={version:1,rows:[]};
      var add=function(d,day,ex,kg,reps,note){var p=d.split('.'),t=+new Date(+p[2],p[1]-1,+p[0],18,30);for(var s=1;s<=3;s++){t+=150000;st.rows.push({type:'antrenament',date:d,day:day,exercise:ex,set:s,reps:reps,kg:kg,note:s===1&&note||'',ts:t,sts:t});}};
      ['03.11.2026','10.11.2026','17.11.2026','24.11.2026','01.12.2026'].forEach(function(d,i){
        ['Goblet squat','Sumo squat cu ganteră','Îndreptări românești cu gantere','Step-back lunges','Ridicări pe vârfuri'].forEach(function(nm){add(d,'MARȚI',nm,12+2*i,9,i===3?'PR:kg':'');});
      });
      (o.zile||[]).forEach(function(z){add(z[0],z[1],'Împins înclinat cu gantere',20,9);});
      if(o.cantar)[2,6,9,13,16,20,23,27,30].forEach(function(z,i){st.rows.push({type:'masuratoare',date:(z<10?'0':'')+z+'.11.2026',day:'',note:'',weight:84-i*0.2,ts:+new Date(2026,10,z)});});
      S('fitness_jurnal_v1',JSON.stringify(st));
    },{o:o,profile:PROFILE});
    await page.reload();
    await page.waitForFunction(function(){return typeof sessList==='function'&&document.getElementById('azi-content').innerHTML.length>50;});
    // ține minte ce s-a mișcat: clasa elementului, la fiecare pornire
    await page.evaluate(function(){
      window.mv=[];var f=Element.prototype.animate;
      Element.prototype.animate=function(){mv.push((this.getAttribute('class')||this.id||this.tagName)+'');return f.apply(this,arguments);};
      window.mvAre=function(x){return mv.filter(function(c){return (' '+c+' ').indexOf(' '+x+' ')>=0;}).length;};
    });
    page.shot=async function(n){if(SHOTS){fs.mkdirSync(SHOTS,{recursive:true});await page.screenshot({path:path.join(SHOTS,n+'.png')});}};
    page.gata=async function(){var e=await page.evaluate(function(){return document.documentElement.scrollWidth-innerWidth;});assert(e<=0,'nimic nu iese din ecran',e);assert(!page.errs.length,'fără erori',page.errs);await ctx.close();};
    return page;
  }
  // face tot antrenamentul; se oprește la ultima întrebare „câte mai puteai”
  async function pana(page){
    for(var g=0;g<90;g++){
      var s=await page.evaluate(function(){var l=sessList();return {rest:sessResting(),rir:!!rirPromptEx,left:l.reduce(function(n,e,i){return n+Math.max(0,effectiveSets(e,i)-exDoneCount(e,i));},0)};});
      if(s.left===0&&s.rir)return;
      if(s.rir)await page.evaluate(function(){saveRIR(2);});
      else if(s.rest)await page.evaluate(function(){sessRestGo();});
      else{await page.clock.fastForward(100000);await page.evaluate(function(){var c=sessCtx();if(!(parseFloat(c.v.kg)>0))sessInput('kg',20);sessSave(true);});}
    }
  }
  var T={
    async final(){
      var p=await open({now:'2026-12-08T21:40:00+02:00'});
      // v214: în ziua cu insignă nouă, ea ține locul cerului (test-insigne.js); aici se verifică o zi obișnuită
      await p.evaluate(function(){window.insDayHtml=function(){return '';};});
      await p.evaluate(function(){openSession(0);});await pana(p);
      var a=await p.evaluate(function(){mv=[];saveRIR(2);var b=[].slice.call(document.querySelectorAll('#lista-content .rb-stats b'));return {tab:curTabName,luna:mvAre('sky-orb'),stele:mvAre('sky-st'),rec:mvAre('rec'),b0:b.map(function(x){return x.textContent;}),btn:!!document.querySelector('#lista-content .rb-primary'),sec:mvAre('sec'),lant:!!document.querySelector('.rb-lant'),nrec:document.querySelectorAll('.rb-ex.rec').length};});
      assert(a.tab==='lista'&&a.btn,'finalul: ecranul și butonul sunt acolo din prima clipă',a);
      assert(a.luna===1&&a.stele===10,'finalul: luna urcă, stelele se aprind',a);
      assert(a.b0[0]==='0'&&a.b0[2]==='0','finalul: cifrele pornesc de la zero',a.b0);
      assert(a.nrec>0&&a.rec===Math.min(4,a.nrec),'finalul: recordurile lucesc',a);
      assert(!a.lant,'finalul: fără rândul seriei cât săptămâna nu e încheiată');
      await p.waitForTimeout(3000);
      var z=await p.evaluate(function(){var n=0,k=0;getRowsForDate(getEffectiveDateRo()).forEach(function(r){if(r.type==='antrenament'){n++;k+=r.kg*r.reps;}});var b=[].slice.call(document.querySelectorAll('#lista-content .rb-stats b')).map(function(x){return x.textContent;});mv=[];showTab('azi');showTab('lista');return {b:b,n:n,k:Math.round(k).toLocaleString('ro-RO'),luna:mvAre('sky-orb'),an:document.getAnimations().length};});
      assert(z.b[0]===String(z.n)&&z.b[2]===z.k,'finalul: rămân cifrele adevărate',z);
      assert(z.luna===0,'finalul: a doua oară nu se mai mișcă',z);
      await p.shot('final');await p.gata();
    },
    async record(){
      var p=await open({});
      await p.evaluate(function(){openSession(0);sessInput('kg',30);mv=[];});
      var a=await p.evaluate(function(){sessSave(true);return {rest:sessResting(),sec:restTimerState.total,go:!!document.querySelector('#sesiune-content .rb-primary'),end:(function(c){return c&&c.getAttribute('style');})(document.querySelector('.rb-restch .ch-end'))};});
      assert(a.rest&&a.go,'recordul: pauza merge și „Sunt gata” e acolo din prima clipă',a);
      assert(/--sun/.test(a.end||''),'recordul: punctul de azi din grafic e auriu',a.end);
      await p.waitForTimeout(60);
      var b=await p.evaluate(function(){return {rcpt:mvAre('rb-rcpt'),zbor:document.querySelectorAll('.an-zbor').length,raze:document.querySelectorAll('.an-raze').length};});
      assert(b.rcpt===1&&b.zbor===1&&b.raze===1,'recordul: cifra urcă, rândul se face auriu, medalia are raze',b);
      await p.waitForTimeout(2300);
      var c=await p.evaluate(function(){var e=document.querySelector('.rb-restch .ch-end'),s=[].slice.call(document.querySelectorAll('.rb-restch .ch-draw>path')).pop().getAttribute('d').match(/-?[\d.]+/g);return {rest:document.querySelectorAll('.an-zbor,.an-raze').length,y:e.getAttribute('cy'),s:s[3],t:document.querySelector('.rb-rc1').textContent};});
      assert(c.rest===0,'recordul: nu rămâne nimic pe ecran după',c);
      assert(c.y===c.s&&/30 kg × /.test(c.t),'recordul: graficul și chitanța au cifrele adevărate',c);
      await p.shot('record');
      await p.evaluate(function(){sessRestGo();sessInput('kg',32);mv=[];sessSave(true);});await p.waitForTimeout(80);
      var d=await p.evaluate(function(){return {rec:rbSetIsRecord('Goblet squat',2),rcpt:mvAre('rb-rcpt'),zbor:mvAre('an-zbor'),raze:document.querySelectorAll('.an-raze').length};});
      assert(d.rec&&d.rcpt===0&&d.raze===0&&d.zbor===1,'recordul: o singură sărbătoare pe exercițiu, cifra urcă la fiecare set',d);
      await p.gata();
    },
    async serie(){
      var Z=[['07.12.2026','LUNI'],['08.12.2026','MARȚI'],['09.12.2026','MIERCURI']];
      ['02','05','06','09','12','13','16','19','20','23','26','27','30'].forEach(function(d){Z.push([d+'.11.2026','LUNI']);});Z.push(['03.12.2026','JOI'],['04.12.2026','VINERI']);
      var p=await open({now:'2026-12-11T18:40:00+02:00',zile:Z});
      await p.evaluate(function(){openSession(0);});await pana(p);
      var a=await p.evaluate(function(){mv=[];saveRIR(2);var L=document.querySelector('.rb-lant');return {n:weekStreakInfo().cur,are:!!L,buline:L?L.querySelectorAll('.l>b').length:0,luna:mvAre('sky-orb'),nou:mvAre('nou')};});
      assert(a.n>=2&&a.are&&a.buline===Math.min(6,a.n),'seria: rândul apare la antrenamentul care încheie săptămâna',a);
      assert(a.nou===1&&a.luna===0,'seria: se mișcă ea, nu și luna (niciodată două mari deodată)',a);
      await p.waitForTimeout(3000);
      var b=await p.evaluate(function(){var L=document.querySelector('.rb-lant'),g=L.querySelectorAll('.l>b.nou').length,r=L.textContent,sus=!!document.querySelector('.rb-wk');mv=[];showTab('azi');showTab('lista');return {t:r,g:g,sus:sus,nou:mvAre('nou'),are:!!document.querySelector('.rb-lant')};});
      assert(b.t===a.n+' săptămâni la rând','seria: textul',b.t);
      assert(b.g===1&&!b.sus,'seria: ține locul bulinelor săptămânii, să rămână ecranul aerisit',b);
      assert(b.are&&b.nou===0,'seria: rândul rămâne, fără să se mai miște',b);
      await p.shot('serie');await p.gata();
    },
    async intors(){
      var p=await open({now:'2026-12-22T18:00:00+02:00',cycle:'2026-11-30'});
      var a=await p.evaluate(function(){var g=document.querySelector('#azi-content .sky-way');return {are:!!g,t:g&&g.textContent,say:document.querySelector('#azi-content .rb-say').textContent,seen:localStorage.getItem('anim_seen')};});
      assert(a.are&&/^1 dec\.azi$/.test(a.t),'întoarcerea: drumul spune ultimul antrenament și „azi”',a);
      assert(/Bine ai revenit|Ai făcut o pauză/.test(a.say),'întoarcerea: fraza antrenorului îl explică',a.say);
      assert(/"int":\["2026-12-01"\]/.test(a.seen||''),'întoarcerea: ținută minte ca văzută',a.seen);
      await p.waitForTimeout(2400);await p.shot('intoarcere');
      var b=await p.evaluate(function(){mv=[];showTab('progres');showTab('azi');var r={m:mvAre('sky-orb'),clip:document.querySelectorAll('.sky-way [clip-path]').length};setDayMode('usor');r.usor=!!document.querySelector('#azi-content .sky-way');return r;});
      assert(b.m===0&&b.clip===0&&!b.usor,'întoarcerea: o singură dată; fără drum când fraza vorbește despre altceva',b);
      await p.gata();
      var q=await open({});
      assert(await q.evaluate(function(){return !document.querySelector('.sky-way')&&!!document.querySelector('.sky-birds');}),'fără pauză, cerul e cel obișnuit');
      await q.gata();
    },
    async rezumat(){
      var p=await open({zile:NOI.map(function(d){return [d+'.11.2026','LUNI'];})});
      await p.evaluate(function(){rzOpen('2026-11');});await p.waitForTimeout(400);
      var a=await p.evaluate(function(){mv=[];rzPg(1);return {z:mvAre('on'),n:document.querySelector('.rz-num').textContent,ok:document.querySelectorAll('.rz-cal>.on').length};});
      assert(a.z===a.ok&&a.ok>5&&a.n==='0','rezumatul: zilele se fac aurii pe rând, cifra pornește de la zero',a);
      await p.waitForTimeout(2600);
      var b=await p.evaluate(function(){var n=document.querySelector('.rz-num').textContent,s=String(rzData(rzItem('2026-11')).days);mv=[];rzPg(-1);rzPg(1);var z=mvAre('on'),l=rzPages(rzItem('2026-11'),rzData(rzItem('2026-11')));return {n:n,s:s,z:z,l:l};});
      assert(b.n===b.s,'rezumatul: rămâne cifra adevărată',b);assert(b.z===0,'rezumatul: o singură dată',b.z);
      for(var i=2;i<b.l.length;i++){
        var c=await p.evaluate(function(){rzPg(1);return {tot:(document.querySelector('.rz-p.warm .rz-num')||{}).textContent,g:document.querySelectorAll('.rz-p.gold .rb-rec').length};});
        await p.waitForTimeout(1700);
        var d=await p.evaluate(function(){var e=document.querySelector('.rz-p.warm .rz-num'),s=rzData(rzItem('2026-11'));return {tot:e&&e.textContent,k:s.kg.toLocaleString('ro-RO')+' kg'};});
        if(c.tot!==undefined)assert(c.tot==='0 kg'&&d.tot===d.k,'rezumatul: totalul crește până la cifra adevărată',[c,d]);
        await p.shot('rezumat-'+b.l[i]);
      }
      assert(b.l.indexOf('rec')>0&&b.l.indexOf('total')>0,'rezumatul: au fost verificate și recordurile, și totalul',b.l);
      await p.gata();
    },
    async mici(){
      var p=await open({cantar:1,zile:[['30.11.2026','LUNI']]});
      var a=await p.evaluate(async function(){var r={},w=function(ms){return new Promise(function(k){setTimeout(k,ms);});},x=function(){var m=/translateX\((-?\d+)/.exec(JSON.stringify((document.querySelector('.sec.act')._an||{effect:{getKeyframes:function(){return '';}}}).effect.getKeyframes()));return m?+m[1]:0;};
        showTab('lista');await w(30);r.inainte=x();await w(250);showTab('azi');await w(30);r.inapoi=x();await w(250);
        mv=[];showTab('program');await w(30);r.fila=mvAre('sec');
        planGearSheet();await w(350);var sh=document.getElementById('aziSheet');closeAziSheet();r.inchisa=!sh.classList.contains('show')&&!document.getElementById('app').hasAttribute('inert')||'inert';await w(40);r.bye=sh.classList.contains('bye');await w(300);r.dupa=getComputedStyle(sh).display;
        planGearSheet();closeAziSheet();await w(20);planGearSheet();await w(600);r.redeschisa=sh.classList.contains('show')&&!sh.classList.contains('bye')&&getComputedStyle(sh.querySelector('.modal-content')).transform;closeAziSheet();await w(300);
        showTab('nutritie');await w(50);mv=[];nutDot(2);r.buline=mv.length;r.pline=document.querySelectorAll('#nutDots button.on').length;
        showTab('progres');mv=[];progEx(encodeURIComponent('Goblet squat'));await w(30);r.grafic=mvAre('ch-end');r.clip=document.querySelectorAll('#progres-content [clip-path]').length;await w(1200);r.clip2=document.querySelectorAll('#progres-content [clip-path]').length;
        progGo('main');progGo('greutate');await w(1200);mv=[];nutScaleOpen();document.getElementById('nutWIn').value='81,2';nutWSave();r.cantar=mvAre('ch-end');await w(1300);r.y=document.querySelector('#progres-content .ch-end').getAttribute('cy');initProgres();r.y2=document.querySelector('#progres-content .ch-end').getAttribute('cy');
        showTab('dimineata');var l=morningRoutines[schedule[getEffectiveDayIdx()].exDay].list;mv=[];l.forEach(function(m,i){mornToggle(m.id);if(i===l.length-2)r.bife=mv.length;});r.toate=mv.length;mornToggle(l[0].id);mv=[];mornToggle(l[0].id);r.iar=mv.length;
        return r;});
      assert(a.inainte===28&&a.inapoi===-28,'ecranele: înainte din dreapta, înapoi din stânga',a);assert(a.fila===0,'filele de jos se schimbă pe loc',a.fila);
      assert(a.inchisa&&a.bye&&a.dupa==='none','foaia: închisă din prima clipă, coboară, apoi dispare',a);assert(a.redeschisa==='none','foaia redeschisă imediat e întreagă',a.redeschisa);
      assert(a.buline===3&&a.pline===3,'bulinele se umplu',a);
      assert(a.grafic===1&&a.clip===2&&a.clip2===0,'graficul se desenează, apoi e întreg',a);
      assert(a.cantar===1&&a.y===a.y2,'cântarul: punctul nou ajunge la locul lui',a);
      assert(a.toate-a.bife===4&&a.iar===2,'dimineața: soarele răsare o dată, la ultima bifă',a);
      await p.gata();
      // mersul: segmentul nou se umple; prima pornire: soarele și zilele
      var q=await open({now:'2026-12-12T12:10:00+02:00'});
      var b=await q.evaluate(function(){var r={};mv=[];moveQuick();r.mers=mvAre('on');obOpen('first');mv=[];obSt.an0=0;obRender();r.start=mvAre('sky-orb');mv=[];obRender();r.start2=mv.length;return r;});
      assert(b.mers===1,'mersul: se umple doar bucata nouă',b);assert(b.start===1&&b.start2===0,'prima pornire: soarele răsare o dată',b);
      await q.gata();
    },
    async redusa(){
      var p=await open({reduce:1,cantar:1});
      await p.evaluate(function(){mv=[];openSession(0);sessInput('kg',30);sessSave(true);});await p.waitForTimeout(100);
      var c=await p.evaluate(function(){return document.querySelector('.rb-rc1').textContent;});assert(/30 kg/.test(c),'mișcare redusă: chitanța e întreagă',c);
      await p.evaluate(function(){sessRestGo();});await pana(p);
      var a=await p.evaluate(async function(){saveRIR(2);var n=document.querySelector('.rb-stats b').textContent;planGearSheet();closeAziSheet();var bye=document.querySelectorAll('.bye').length;showTab('nutritie');nutDot(1);progEx(encodeURIComponent('Goblet squat'));rzOpen('2026-11');rzPg(1);var z=document.querySelector('.rz-num').textContent;await new Promise(function(k){setTimeout(k,60);});return {mv:mv,n:n,z:z,bye:bye,clip:document.querySelectorAll('[clip-path]').length};});
      assert(a.mv.length===0&&a.clip===0&&a.bye===0,'mișcare redusă: nicio animație',a);assert(+a.n>0&&+a.z>0,'mișcare redusă: cifrele apar direct',a);
      await p.gata();
      var q=await open({reduce:1,now:'2026-12-22T18:00:00+02:00',cycle:'2026-11-30'});
      assert(await q.evaluate(function(){return document.querySelectorAll('.sky-way').length===1&&!document.getAnimations().length;}),'mișcare redusă: drumul e desenat, fără mișcare');
      await q.gata();
    },
    async aspect(){
      // drumul și seria pe toate culorile, 320 și 412 px, în engleză; la 24 px de cer drumul lipsește
      var CUL=['','mare','padure','maslin','pamant','visina','liliac','ardezie','contrast'];
      var p=await open({w:320,h:640,lang:'en',now:'2026-12-22T18:00:00+02:00',cycle:'2026-11-30'});await p.waitForTimeout(2300);
      var t=await p.evaluate(function(){return document.querySelector('.sky-way').textContent;});assert(/^1 Dec\.?today$/i.test(t),'engleza: drumul',t);
      var k=await p.evaluate(function(cul){
        var L=function(h){var c=[1,3,5].map(function(i){var v=parseInt(h.substr(i,2),16)/255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);});return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2];},out=[];
        cul.forEach(function(id){[0,1].forEach(function(dk){['dimineata','zi','seara','noapte'].forEach(function(tm){
          var s=SKY.scene(id,!!dk,dk?themeById(id).dbg:themeById(id).bg,tm,'normal','1 dec.'),m=/class="w-t1"[^>]*fill="(#\w+)" stroke="(#\w+)"/.exec(s),a=L(m[1]),b=L(m[2]),r=(Math.max(a,b)+0.05)/(Math.min(a,b)+0.05);if(r<4.5)out.push([id,dk,tm,Math.round(r*10)/10]);
        });});});return out;},CUL);
      assert(!k.length,'textul de pe drum se citește pe toate culorile (4,5:1)',k);
      await p.shot('drum-320-en');
      var o=await p.evaluate(function(){
        var c={dateOverride:false,isRecovery:false,setsToday:5},v=weekStreakInfo,r=[];
        [2,6,7,23].forEach(function(n){weekStreakInfo=function(){return {cur:n,weeks:[{cur:true,p:4,d:4,run:n,mon:20794}]};};var d=document.createElement('div');d.style.width='280px';d.innerHTML=doneStreakHtml(c);document.querySelector('#azi-content').appendChild(d);I18N.tree(d);r.push([d.querySelector('.rb-lant>span').textContent,d.querySelectorAll('.l b').length,d.querySelectorAll('.mai').length,d.scrollWidth]);d.remove();});
        weekStreakInfo=function(){return {cur:1,weeks:[{cur:true,p:4,d:4,run:1,mon:1}]};};r.push(doneStreakHtml(c));
        weekStreakInfo=function(){return {cur:3,weeks:[{cur:true,p:4,d:3,run:3,mon:1}]};};r.push(doneStreakHtml(c));weekStreakInfo=v;return r;});
      assert(o[0][0]==='2 weeks in a row'&&o[3][0].indexOf('23 weeks in a row')===0,'engleza: seria',o);
      assert(o[1][1]===6&&!o[1][2]&&o[2][1]===6&&o[2][2]===1,'seria: cel mult șase buline, apoi lanțul continuă',o);
      assert(o.slice(0,4).every(function(x){return x[3]<=280;}),'seria încape la 320 px',o);assert(o[4]===''&&o[5]==='','seria: nu la prima săptămână și nu înainte de ultimul antrenament',o);
      await p.gata();
      var q=await open({w:320,h:568,now:'2026-12-22T18:00:00+02:00',cycle:'2026-11-30'});
      assert(await q.evaluate(function(){return getComputedStyle(document.querySelector('.sky-way')).display;})==='none','320×568: cerul e o fâșie, drumul nu apare');
      await q.gata();
    }
  };
  var only=process.env.ONLY;
  await Promise.all(Object.keys(T).filter(function(k){return !only||only.split(',').indexOf(k)>=0;}).map(function(k){return T[k]().catch(function(e){fail++;console.log('  ✗ '+k+': '+e.message);});}));
  await browser.close();
  console.log('\n'+(fail?'✗ ':'✓ ')+pass+' verificări trecute, '+fail+' picate');
  process.exit(fail?1:0);
})();
