// v215 — „Un rând pentru tine”: îl scrii la începutul ciclului, îl deschizi când începe următorul.
//   node test-rand.js      (partea a doua are nevoie de Playwright cu Chromium; SHOTS=dosar salvează capturi)
'use strict';
var path=require('path'),fs=require('fs'),A=require('./analytics.js'),P=require('./peisaj.js'),ROOT=__dirname;
var ok=0,fail=0;
function assert(c,m,x){if(c)ok++;else{fail++;console.log('  ✗ '+m+(x!==undefined?' — '+JSON.stringify(x):''));}}

// ── 1. Regulile ──
(function(){
  var N=function(id,w,o,r){return {id:id,w:w,o:o,t:'ceva',r:r||''};};
  assert(A.noteList(null).length===0&&A.noteList({}).length===0&&A.noteList([null,{id:'a'},N("x');alert(1)//",'2026-12-23','2027-02-01'),N('a','ieri','2027-02-01'),Object.assign(N('b','2026-12-23','2027-02-01'),{t:'  '}),N('c','2026-12-23','2027-02-01')]).length===1,'rândurile stricate se lasă deoparte');
  var L=[N('a','2026-10-01','2026-11-01','2026-11-02'),N('b','2026-11-02','2027-01-01'),N('c','2026-08-01','2026-09-01','2026-09-01')],s=A.noteState(L,'2026-12-31');
  assert(!s.due&&s.wait[0].id==='b'&&s.read.map(function(x){return x.id;}).join()==='a,c','înainte de zi: așteaptă; cele deschise, cele mai noi primele',s);
  assert(A.noteState(L,'2027-01-01').due.id==='b'&&A.noteState(L,'2027-05-01').due.id==='b','se deschide din ziua lui și rămâne de deschis');
  var O=function(o){return A.noteOffer(Object.assign({list:[],today:'2026-12-23',next:'2027-02-01',workouts:12},o||{}));};
  assert(O()==='2027-02-01'&&O({next:'2027-01-13'})==='2027-01-13'&&O({next:'2027-01-12'})===''&&O({next:''})===''&&O({workouts:2})===''&&O({list:L})===''&&O({list:[L[0]]})==='2027-02-01','când se poate scrie');
  var R=function(d,e){return {type:'antrenament',date:d,exercise:e||'Goblet squat'};};
  assert(A.noteCame([R('23.12.2026'),R('24.12.2026'),R('24.12.2026'),R('28.12.2026'),R('29.12.2026','Mers'),R('02.02.2027'),{type:'miscare',date:'30.12.2026'}],'2026-12-23','2027-02-01',function(n){return n!=='Mers';})===2,'câte zile ai venit de când ai scris');
  var st={weeks:9,workouts:20,months:3},V=function(c){return P.things(st,{now:new Date(2027,4,12),time:'zi',md:'normal',orto:true,cutie:c}).x.cutie;};
  assert(!V(0)&&V(1)===1&&V(2)===2,'cutia poștală doar cât ai un rând pus deoparte');
})();

// ── 2. În aplicație ──
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările din aplicație nu au rulat.');process.exit(1);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var TXT='Să urc până la etajul patru <b>fără</b> să "gâfâi" & să-l iau în brațe.';
(async function(){
  var browser=await pw.chromium.launch();
  async function open(o){
    var ctx=await browser.newContext({viewport:{width:o.w||375,height:o.h||740},locale:'ro-RO',timezoneId:'Europe/Bucharest',isMobile:true,hasTouch:true,reducedMotion:'reduce'});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage();page.errs=[];page.on('pageerror',function(e){page.errs.push(e.message);});
    await page.clock.install({time:new Date(o.now||'2026-12-23T18:10:00+02:00')});
    await page.goto('http://app.local/index.html');
    await page.evaluate(function(o){
      localStorage.clear();var S=function(k,v){localStorage.setItem(k,v);};
      S('onboarding_done','1');S('installHintDismissed','1');S('app_lang',o.lang||'ro');S('kp_used','1');S('ask_rate','0');S('app_mode',o.dark?'dark':'light');
      S('legacy_program','1');S('program_cycle_start','2026-12-07');S('user_profile',JSON.stringify({sex:'M',age:35,height:180,weight:83,name:'Test',bodySet:1}));
      S('plan_rev',JSON.stringify({id:'',n:'2026-12-22'})); // v244: jurnalul de probă are un singur exercițiu; verificarea planului a fost deja văzută
      if(o.randuri)S('randuri',typeof o.randuri==='string'?o.randuri:JSON.stringify(o.randuri));if(o.tips===0)S('coach_tips','0');if(o.vaz)S('rand_vaz',o.vaz);
      var st={version:1,rows:[]},f=function(n){return (n<10?'0':'')+n;},now=new Date(o.now||'2026-12-23T18:10:00+02:00'),mon=new Date(now);mon.setHours(18,30,0,0);mon.setDate(mon.getDate()-(mon.getDay()+6)%7);
      for(var w=o.weeks===undefined?10:o.weeks;w>=0;w--)[0,1,3,4].forEach(function(k){
        var d=new Date(mon);d.setDate(d.getDate()-7*w+k);if(d>new Date(now).setHours(0,0,0,0)||!o.weeks&&o.weeks!==undefined)return;
        ['Goblet squat','Sumo squat cu ganteră'].forEach(function(nm,i){for(var s=1;s<=3;s++)st.rows.push({type:'antrenament',date:f(d.getDate())+'.'+f(d.getMonth()+1)+'.'+d.getFullYear(),day:['LUNI','MARȚI','MIERCURI','JOI','VINERI'][k],exercise:nm,set:s,reps:9,kg:10+(10-w),note:'',ts:+d+(i*3+s)*150000});});
      });
      S('fitness_jurnal_v1',JSON.stringify(st));
    },o);
    await page.reload();
    await page.waitForFunction(function(){return typeof sessList==='function'&&document.getElementById('azi-content').innerHTML.length>50;});
    return page;
  }
  var X=function(p){return p.evaluate(function(){var c=document.querySelector('#azi-content .coach-card'),b=document.getElementById('aziSheetBody'),s=document.getElementById('aziSheet').classList.contains('show');return {card:c?c.textContent:'',sheet:s?b.textContent:'',list:randList()};});};
  var shot=async function(p,n){if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,n+'.png')});};
  var T={
    scriu:async function(){
      var p=await open({}),r=await X(p);
      assert(/Lasă-ți un rând pentru 1 februarie\./.test(r.card),'cartonașul cu ziua în care se deschide',r.card);
      await p.click('#azi-content .coach-card .btn-acc');
      await p.click('#aziSheet .rb-primary');r=await X(p);
      assert(!r.list.length&&/mai ușor pe 1 februarie/.test(r.sheet),'gol nu se pune deoparte',r);
      // ce ai scris rămâne dacă închizi foaia fără să vrei
      await p.fill('#randTxt',TXT);await p.evaluate(function(){aziSheetDismiss();randWrite();});
      assert(await p.inputValue('#randTxt')===TXT,'textul neterminat rămâne când închizi foaia');
      await shot(p,'scriu');await p.click('#aziSheet .rb-primary');r=await X(p);
      assert(r.list.length===1&&r.list[0].t===TXT&&r.list[0].o==='2027-02-01'&&r.list[0].w==='2026-12-23'&&!r.list[0].r&&/E pus deoparte/.test(r.sheet)&&r.sheet.indexOf('etajul')<0,'pus deoparte',r);
      await shot(p,'pus');await p.click('#aziSheet .rb-primary');r=await X(p);
      assert(!r.sheet&&!/rând/.test(r.card),'după aceea cartonașul nu mai vine',r.card);
      var b=await p.evaluate(function(){var f=function(c){var l=peisajLa();l.cutie=c;return skyHtml('zi','normal','',l);};return {bk:buildBackup().settings.randuri,vad:f(1).length>f(0).length&&document.querySelector('#azi-content .rb-sky').innerHTML.length>0,cut:peisajLa().cutie,img:peisajLa(new Date()).cutie};});
      assert(b.bk&&JSON.parse(b.bk)[0].t===TXT&&b.cut===1&&b.vad&&!b.img,'intră în copie; cutia poștală în desen, nu și în imaginile rezumatului',b);
      await p.evaluate(function(){showTab('progres');progGo('peisaj');});
      var t=await p.evaluate(function(){return document.getElementById('progres-content').textContent;});
      assert(/Pus deoparte/.test(t)&&t.indexOf('etajul')<0&&!/Îmi scriu/.test(t),'în Progres: pus deoparte, fără text',t.slice(-200));
      await p.click('#progres-content .rb-prows .rb-rowlink');r=await X(p);
      assert(/Se deschide pe 1 februarie/.test(r.sheet)&&r.sheet.indexOf('etajul')<0,'nu se citește înainte de ziua lui',r.sheet);
      await p.click('#aziSheet .rb-textbtn');await p.click('#askDlg .rb-primary');
      assert((await X(p)).list.length===1,'„Îl păstrez” nu șterge nimic');
      await p.click('#aziSheet .rb-textbtn');await p.click('#askDlg .rb-delbtn');
      assert((await X(p)).list.length===0,'șters doar după confirmare');
      assert(!p.errs.length,'fără erori',p.errs);
    },
    nu:async function(){
      var p=await open({});await p.click('#azi-content .coach-card .btn-ghost');var r=await X(p);
      assert(!/rând/.test(r.card),'„Nu acum” închide cartonașul');
      await p.reload();await p.waitForFunction(function(){return document.getElementById('azi-content').innerHTML.length>50;});
      assert(!/Lasă-ți/.test((await X(p)).card),'și nu mai întreabă în ciclul acesta');
      var t=await p.evaluate(function(){showTab('progres');progGo('peisaj');return document.getElementById('progres-content').textContent;});
      assert(/Îmi scriu un rând/.test(t),'din Progres se poate scrie oricând');
      // neatins: se vede în trei zile, apoi rămâne doar în Progres; la ciclul următor vine din nou
      var v=await open({}),zile=0;
      for(var i=0;i<9;i++){if(/Lasă-ți/.test((await X(v)).card))zile++;await v.evaluate(function(){renderToday();});await v.clock.fastForward(86400000);await v.evaluate(function(){renderToday();});}
      assert(zile===3&&await v.evaluate(function(){return randOffer()===''&&!!randCan();}),'neatins, cartonașul se vede în trei zile, nu mai mult',zile);
      var c=await open({now:'2027-02-03T18:10:00+02:00',vaz:'2027-02-01|2026-12-10|3'});
      assert(await c.evaluate(function(){return randOffer();})==='2027-03-29','la ciclul următor întreabă din nou');
      var n=await open({weeks:0});assert(!/rând/.test((await X(n)).card),'omul nou nu e întrebat');
      var s=await open({tips:0});assert(!/rând/.test((await X(s)).card),'cu sfaturile oprite nu întreabă');
    },
    deschid:async function(){
      var L=[{id:'ra',w:'2026-12-23',o:'2027-02-01',t:TXT,r:''},{id:'rb',w:'2026-10-10',o:'2026-12-07',t:'Vreau să dorm mai bine.',r:'2026-12-08'}];
      var p=await open({now:'2027-02-03T18:10:00+02:00',randuri:L,tips:0}),r=await X(p);
      assert(/Ai un rând de la tine\. L-ai scris pe 23 decembrie\./.test(r.card)&&r.card.indexOf('etajul')<0,'cartonașul de deschis, și cu sfaturile oprite',r.card);
      assert(await p.evaluate(function(){return peisajLa().cutie;})===2,'steagul cutiei e ridicat');
      await p.click('#azi-content .coach-card .btn-acc');r=await X(p);
      assert(r.sheet.indexOf(TXT)>=0&&/Scris de tine pe 23 decembrie/.test(r.sheet)&&/De atunci ai venit de \d+ de ori|De atunci ai venit de \d+ ori/.test(r.sheet)&&/Îmi scriu altul/.test(r.sheet),'textul întreg, așa cum a fost scris',r.sheet);
      assert(await p.evaluate(function(){return !document.querySelector('.rd-scris b')&&document.querySelectorAll('#aziSheet .rb-primary').length===1;}),'textul nu devine cod; un singur buton plin');
      assert(r.list[0].r==='2027-02-03','ținut minte ca deschis');await shot(p,'deschis');
      await p.click('#aziSheet .rb-primary');r=await X(p);assert(/mai ușor pe 29 martie/.test(r.sheet),'altul, pentru ciclul următor',r.sheet);
      await p.evaluate(function(){aziSheetDismiss();});assert(!/Ai un rând/.test((await X(p)).card),'cartonașul nu mai vine');
      var t=await p.evaluate(function(){showTab('progres');progGo('peisaj');return document.getElementById('progres-content').textContent;});
      assert(t.indexOf('etajul')>0&&t.indexOf('dorm mai bine')>0&&t.indexOf('etajul')<t.indexOf('dorm mai bine'),'cele deschise rămân în Progres');
      assert(!p.errs.length,'fără erori',p.errs);
      var q=await open({randuri:'{stricat'});assert(!q.errs.length&&/Lasă-ți/.test((await X(q)).card),'o cheie stricată nu blochează nimic',q.errs);
    },
    incape:async function(){
      var L=[{id:'ra',w:'2026-12-23',o:'2027-02-01',t:new Array(9).join('Supercalifragilisticexpialidocious '),r:''}];
      await Promise.all([[320,568],[360,640],[390,844]].map(async function(z,i){
        var p=await open({now:'2027-02-03T18:10:00+02:00',randuri:L,lang:'en',dark:i%2,w:z[0],h:z[1]});
        var M=function(){return p.evaluate(function(){var mc=document.querySelector('#aziSheet .modal-content'),b=mc.querySelector('.rb-primary').getBoundingClientRect();return {w:mc.scrollWidth<=mc.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth,b:b.height>=44,t:mc.textContent};});};
        await p.click('#azi-content .coach-card .btn-acc');var m=await M();
        assert(m.w&&m.b&&!/[ăâîșț]/i.test(m.t),z.join('×')+': foaia deschisă încape, în engleză',m);
        await p.click('#aziSheet .rb-primary');m=await M();
        assert(m.w&&m.b&&!/[ăâîșț]/i.test(m.t),z.join('×')+': foaia de scris încape, în engleză',m);
      }));
    }
  };
  await Promise.all(Object.keys(T).map(function(k){return T[k]().catch(function(e){fail++;console.log('  ✗ '+k+': '+e.message);});}));
  console.log('\n'+(fail?'✗':'✓')+' '+ok+' verificări trecute, '+fail+' picate');
  process.exit(fail?1:0);
})();
