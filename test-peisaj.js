// Verificările v213, peisajul care crește (ownerul, 23 dec 2026: „îmi place chestia asta cu copacii”, „să apară singure în timp”, „în funcție
// de sărbători”, „în funcție de luni”, „să fie și când intri… să apară și la comandă când apeși pe ecran, dar și tot timpul”). Ce se păzește:
//   - ce apare și când se socotește doar din jurnal și din calendar (peisaj.js, funcții pure); nimic nu se pierde cu timpul;
//   - fiecare lună are ceva al ei; Paștele ortodox și cel occidental cad bine; desenul e întreg pe toate culorile, zi și noapte;
//   - în aplicație: se mișcă la intrare, singur și la atingere; un ecran redesenat continuă de unde era; nu se adună mișcări;
//   - se oprește când desenul nu se vede; cu „mișcare redusă” nu pornește nimic și desenul rămâne întreg; imaginile salvate merg.
//   node test-peisaj.js          (partea a doua are nevoie de Playwright cu Chromium; SHOTS=dosar salvează capturi)
var fs=require('fs'),path=require('path'),P=require('./peisaj.js');
var pass=0,fail=0,ROOT=__dirname,SHOTS=process.env.SHOTS||'';
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
function f2(n){return (n<10?'0':'')+n;}
function ro(d){return f2(d.getDate())+'.'+f2(d.getMonth()+1)+'.'+d.getFullYear();}
function zi(y,m,d,h){return new Date(y,m-1,d,h||12);}
function rand(d,o){return Object.assign({type:'antrenament',date:ro(d),exercise:'Goblet squat',set:1,reps:8,kg:20,ts:+d,sts:+d},o||{});}
var NOW=zi(2026,12,23,18);

// ── 1. Din jurnal ──
(function(){
  var rows=[];for(var w=0;w<20;w++)[0,2,4].forEach(function(k){var d=new Date(2026,11,21,18);d.setDate(d.getDate()-7*w+k-0);if(d<=NOW)rows.push(rand(d),rand(d,{set:2}));});
  var s=P.stateOf(rows,NOW);
  assert(s.weeks===20&&s.today&&!s.fresh&&!s.back,'săptămânile și ziua de azi',s);
  assert(s.workouts===rows.length/2,'un antrenament pe zi, nu pe set',s.workouts);
  assert(P.stateOf(rows,zi(2026,12,21,20)).fresh,'primul antrenament din săptămână pune copacul');
  assert(P.stateOf(rows.concat(rand(zi(2027,1,5))),NOW).weeks===20,'rândurile din viitor nu se numără');
  assert(P.stateOf(rows,NOW,function(){return false;}).weeks===0,'recuperarea nu pune copaci');
  // luni și duminică = aceeași săptămână; duminică și luni = două
  assert(P.stateOf([rand(zi(2026,12,14)),rand(zi(2026,12,20))],NOW).weeks===1&&P.stateOf([rand(zi(2026,12,20)),rand(zi(2026,12,21))],NOW).weeks===2,'săptămâna începe luni');
  assert(P.stateOf([rand(zi(2026,3,29)),rand(zi(2026,3,30))],NOW).weeks===2,'și la schimbarea orei');
  assert(P.stateOf([rand(zi(2026,12,1)),rand(NOW)],NOW).back&&!P.stateOf([rand(zi(2026,12,10)),rand(NOW)],NOW).back,'întoarcerea: de la 14 zile');
  assert(P.stateOf([rand(zi(2026,12,23,6))],NOW).early&&P.stateOf([rand(zi(2026,12,23,21))],zi(2026,12,23,22)).late,'devreme și târziu');
  assert(!P.stateOf([rand(NOW,{ts:+zi(2026,12,25,6),sts:+zi(2026,12,25,6)})],NOW).early,'o zi notată în alt moment nu e „devreme”');
  var m=function(a,b){return P.stateOf([{type:'miscare',date:ro(zi(2026,12,14)),reps:a},{type:'miscare',date:ro(zi(2026,12,b)),reps:80}],NOW).moved;};
  assert(m(70,16)&&!m(60,16)&&!m(70,21),'150 de minute în aceeași săptămână');
  assert(P.stateOf([],NOW).weeks===0&&P.stateOf(null,NOW).workouts===0&&P.stateOf([null,{type:'antrenament',date:'x'}],NOW).weeks===0,'jurnal gol sau stricat');
  // nimic nu scade când trece timpul fără antrenament
  var a=P.stateOf(rows,NOW),b=P.stateOf(rows,zi(2028,6,1));assert(b.weeks===a.weeks&&b.workouts===a.workouts&&b.months===a.months,'nimic nu se pierde',b);
})();
// ── 2. Copacii ──
(function(){
  var prev=null;
  for(var n=0;n<=60;n++){
    var z=[];for(var i=0;i<P.TREES;i++)z.push(P.treeSize(i,n));
    assert(z.filter(Boolean).length===Math.min(16,n),'săptămâna '+n+': câți copaci');
    if(prev){var ch=z.filter(function(v,i){return v!==prev[i];}).length,dn=z.some(function(v,i){return v<prev[i];});assert(!dn&&ch===(n<=48?1:0),'săptămâna '+n+': crește exact unul',ch);}
    prev=z;
  }
})();
(function(){
  var f={};P.T.forEach(function(t){f[t[2]]=(f[t[2]]||0)+1;});
  assert(P.T.length===P.TREES&&Object.keys(f).length>=8&&P.T[0][2]==='brad'&&P.T[3][2]==='brad','opt feluri de copaci; cei cu lumini sunt brazi',f);
  assert(Object.keys(P.FLORI).every(function(m){return P.FLORI[m].length<=11;})&&['petale','flori','licurici'].every(function(m){var k={};P.FLORI[m].forEach(function(x){k[x[2]]=1;});return Object.keys(k).length>=3;}),'flori amestecate, cel mult 11');
  for(var m=1;m<=12;m++){var x=P.things({weeks:9,workouts:20,months:3},{now:zi(2027,m,12),time:'zi',md:'normal',orto:true}).x;assert(!!x.flori===(m>=3&&m<=9),'luna '+m+': flori doar din martie până în septembrie');}
})();
// ── 3. Calendarul ──
(function(){
  assert(ro(P.easter(2026,true))==='12.04.2026'&&ro(P.easter(2027,true))==='02.05.2027'&&ro(P.easter(2028,true))==='16.04.2028'&&ro(P.easter(2024,true))==='05.05.2024','Paștele ortodox');
  assert(ro(P.easter(2026,false))==='05.04.2026'&&ro(P.easter(2027,false))==='28.03.2027'&&ro(P.easter(2024,false))==='31.03.2024','Paștele occidental');
  var L={};for(var m=1;m<=12;m++)L[m]=P.calendar(zi(2027,m,12),true);
  assert([12,1,2].every(function(m){return L[m].look==='iarna';})&&[10,11].every(function(m){return L[m].look==='toamna';}),'iarna are zăpadă, toamna are frunze',L);
  assert(L[7].month==='plaja'&&L[8].month==='cort'&&L[4].look==='primavara','vacanța și primăvara',L);
  var fe=function(m,d){return P.calendar(zi(2027,m,d),true).feast;};
  assert(fe(12,24)==='craciun'&&!fe(12,27)&&fe(12,31)==='revelion'&&fe(1,1)==='revelion'&&!fe(1,2)&&fe(5,2)==='paste'&&!fe(5,4),'sărbătorile');
  var q=function(d){return P.moon(d);};assert(Math.abs(q(zi(2026,12,24))-.5)<.03&&(q(zi(2027,1,7))<.05||q(zi(2027,1,7))>.95),'luna plină și luna nouă',[q(zi(2026,12,24)),q(zi(2027,1,7))]);
})();
// ── 4. Ce se vede ──
(function(){
  var S=function(o){return Object.assign({weeks:50,workouts:120,months:9,moved:true,today:false,fresh:false,back:false,early:false,late:false},o||{});};
  var V=function(st,o){return P.things(S(st),Object.assign({now:zi(2027,5,12),time:'zi',md:'normal',orto:true},o||{}));};
  assert(!V({weeks:7}).x.cabana&&V({weeks:8}).x.cabana&&!V({weeks:23}).x.carare&&V({weeks:24}).x.carare&&!V({weeks:47}).x.banca&&V({weeks:48}).x.banca,'cabana, cărarea, banca');
  assert(!V({workouts:49}).x.balon&&V({workouts:50}).x.balon&&!V({workouts:99}).x.moara&&V({workouts:100}).x.moara,'balonul la 50, moara la 100');
  assert(!V({},{now:zi(2027,12,24)}).x.balon&&V({},{now:zi(2027,12,28)}).x.balon,'de Crăciun balonul lasă cerul saniei');
  assert(V().go.indexOf('biciclist')>=0&&V({moved:false}).go.indexOf('biciclist')<0,'biciclistul după 150 de minute');
  assert(V({},{md:'deload'}).x.lac&&!V().x.lac&&V({lake:true}).x.lac&&V({lake:true},{way:'1 dec.'}).x.lac,'lacul vine în prima săptămână ușoară și rămâne');
  // între lac și cabană, un singur musafir pe zi (v217, ownerul: „crezi că peisajul ajunge să fie prea încărcat?”)
  var mus=function(x){return [x.leagan===2,x.barca,x.caprioara,x.iepuras].filter(Boolean).length;},prea=[],vin={},schimb=[];
  for(var zz=0;zz<365;zz++)[0,1].forEach(function(rs){['normal','deload'].forEach(function(md){
    var d=new Date(2027,0,1+zz,12),L=['dimineata','zi','seara','noapte'].map(function(t){return V({lake:true},{now:d,time:t,rest:!!rs,md:md}).x;});
    L.forEach(function(x){if(mus(x)>1||(x.barca&&(x.omat||x.cort)))prea.push([ro(d),rs,md]);});
    if(['barca','caprioara','leagan'].some(function(k){return L[0][k]!==L[1][k]||L[1][k]!==L[2][k];}))schimb.push(ro(d));
    var f=V({lake:true,today:true},{now:d,time:'zi',rest:!!rs,md:md}).x;if(!!f.barca!==!!L[1].barca||f.leagan!==L[1].leagan)schimb.push('dupa '+ro(d));
    var x=L[1],k=d.getMonth()+(rs?'r':'')+(md==='deload'?'u':'');(vin[k]=vin[k]||{});if(x.barca)vin[k].b=1;if(x.caprioara)vin[k].c=1;if(x.leagan===2)vin[k].l=1;
  });});
  assert(!prea.length,'niciodată doi musafiri deodată',prea.slice(0,5));
  assert(!schimb.length,'musafirul zilei e același de dimineața până seara și după antrenament',schimb.slice(0,5));
  assert(vin['4r'].b&&vin['4r'].c&&vin['4r'].l&&vin['6r'].b&&vin['6r'].c&&vin['0r'].c&&!vin['0r'].b&&vin['4u'].b&&vin['4'].l&&!vin['4'].c,'toți își au rândul: barca, căprioara, copiii',vin);
  assert(V({},{now:zi(2027,5,2),rest:true}).x.leagan===1&&V({},{now:zi(2027,5,2),rest:true}).x.iepuras,'de Paște, iepurașul e musafirul; leagănul rămâne');
  var rw=function(n,dl){var a=[];for(var i=0;i<n;i++){var d=new Date(2027,0,4+7*i);a.push(Object.assign({type:'antrenament',exercise:'Goblet squat',date:ro(d)},dl===i?{dl:1}:{}));}return P.stateOf(a,zi(2028,1,1)).lake;};
  assert(!rw(15)&&rw(16)&&rw(9,7),'lacul: după prima săptămână ușoară sau la 16 săptămâni');
  // ce ai câștigat e acolo în fiecare lună, la orice oră
  var lip=[];for(var lu=1;lu<=12;lu++)['dimineata','zi','seara','noapte'].forEach(function(t){var x=V({lake:true},{now:zi(2027,lu,12),time:t}).x;['cabana','carare','banca','moara','lac'].forEach(function(k){if(!x[k])lip.push(k+lu+t);});});
  assert(!lip.length,'cabana, cărarea, banca, moara și lacul nu dispar',lip);
  assert(V({},{now:zi(2027,12,24),time:'noapte'}).go[0]==='sanie'&&V({},{now:zi(2027,12,24)}).go[0]==='sanie','sania, prima de Crăciun');
  assert(V({},{now:zi(2027,5,2)}).x.iepuras&&!V({},{now:zi(2027,5,2),orto:false}).x.iepuras,'iepurașul de Paște');
  assert(V({today:true},{time:'noapte'}).x.lumina&&!V({},{time:'noapte'}).x.lumina,'lumina din cabană după antrenament');
  assert(!V({},{time:'noapte'}).x.balon&&V({},{time:'noapte'}).go.indexOf('pasari')<0,'noaptea fără balon și fără păsări');
  var le=function(m,t,wk){return V({weeks:wk||20},{now:zi(2027,m,12),time:t||'zi'}).x.leagan;};
  assert(le(3)===2&&le(4)===2&&le(5,'seara')===2&&le(4,'noapte')===1&&!le(6)&&!le(2)&&!le(4,'zi',7),'leagănul lângă cabană, primăvara, cu copii în zilele de antrenament; noaptea gol');
  assert(V({},{now:zi(2027,8,12),time:'noapte'}).x.foc&&V({},{now:zi(2027,8,12),time:'seara'}).x.foc&&!V({},{now:zi(2027,8,12)}).x.foc,'focul de lângă cort, seara și noaptea');
  var w=V({},{way:'1 dec.'});assert(!w.go.length&&!w.x.moara&&!w.x.balon,'în ziua întoarcerii, pe cer e doar drumul',w);
  // nimic despre boală, durere sau kilograme în stare
  assert(Object.keys(P.stateOf([],NOW)).sort().join()==='back,early,fresh,lake,late,months,moved,today,weeks,workouts','starea are doar ce trebuie');
  // toate combinațiile se desenează întreg
  var H=['#a4b3cf','#7d93bb','#45649c'],n=0,bad=[];
  for(var m=1;m<=12;m++)['dimineata','zi','seara','noapte'].forEach(function(t){[0,1].forEach(function(dk){['normal','deload'].forEach(function(md){[1,24,31].forEach(function(d){[0,1,50].forEach(function(wk){
    var l=P.layers({h:H,dark:!!dk,con:m%5===0,time:t,md:md,way:'',tall:m%3===0,st:S({weeks:wk,today:true,early:true,late:true,fresh:wk===1,back:d===1}),now:zi(2027,m,d>28&&m===2?28:d),rest:d===24,orto:true,nou:true});
    var s=l.hills.join()+l.moon+l.sky+l.back.join('')+l.front;n++;
    if(/NaN|undefined|null|Infinity/.test(s)||(s.match(/<g[ >]/g)||[]).length!==(s.match(/<\/g>/g)||[]).length)bad.push([m,t,dk,md,d,wk]);
    (s.match(/data-l="[^"]+"/g)||[]).forEach(function(x){var q=x.slice(8,-1).split('|');if(!P.loop(q[0],q[3])||!(+q[1]>=280))bad.push(x);});
    l.things.go.forEach(function(k){if(!(P.pass(k)[0]>0)||s.indexOf('data-go="'+k+'"')<0)bad.push(k);});
  });});});});});
  assert(!bad.length&&n>500,'fiecare lună, oră și stare se desenează întreg',bad.slice(0,5));
})();

// ── 5. În aplicație ──
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările din aplicație nu au rulat.');process.exit(1);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
(async function(){
  var browser=await pw.chromium.launch();
  async function open(o){
    var ctx=await browser.newContext({viewport:{width:o.w||375,height:o.h||740},locale:'ro-RO',timezoneId:'Europe/Bucharest',isMobile:true,hasTouch:true,reducedMotion:o.reduce?'reduce':'no-preference'});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage();page.errs=[];page.on('pageerror',function(e){page.errs.push(e.message);});
    await page.clock.install({time:new Date(o.now||'2026-12-21T18:10:00+02:00')});
    await page.goto('http://app.local/index.html');
    await page.evaluate(function(o){
      localStorage.clear();var S=function(k,v){localStorage.setItem(k,v);};
      S('onboarding_done','1');S('installHintDismissed','1');S('app_lang',o.lang||'ro');S('kp_used','1');S('ask_rate','0');S('app_mode',o.dark?'dark':'light');if(o.theme)S('app_theme',o.theme);
      S('legacy_program','1');S('program_cycle_start','2026-11-23');S('user_profile',JSON.stringify({sex:'M',age:35,height:180,weight:83,name:'Test',bodySet:1}));
      var st={version:1,rows:[]},f=function(n){return (n<10?'0':'')+n;},mon=new Date(o.now||'2026-12-21T18:10:00+02:00');mon.setHours(18,30,0,0);mon.setDate(mon.getDate()-(mon.getDay()+6)%7);
      for(var w=o.weeks;w>=1;w--)[0,1,3,4].forEach(function(k){var d=new Date(mon);d.setDate(d.getDate()-7*w+k);
        ['Goblet squat','Sumo squat cu ganteră'].forEach(function(nm,i){for(var s=1;s<=3;s++)st.rows.push({type:'antrenament',date:f(d.getDate())+'.'+f(d.getMonth()+1)+'.'+d.getFullYear(),day:['LUNI','MARȚI','MIERCURI','JOI','VINERI'][k],exercise:nm,set:s,reps:9,kg:20,note:'',ts:+d+s*1e5+i*1e6,sts:+d+s*1e5+i*1e6});});});
      S('fitness_jurnal_v1',JSON.stringify(st));
    },o);
    await page.reload();await page.waitForFunction(function(){return typeof sessList==='function'&&document.getElementById('azi-content').innerHTML.length>50;});
    page.shot=async function(n){if(SHOTS){fs.mkdirSync(SHOTS,{recursive:true});await page.screenshot({path:path.join(SHOTS,n+'.png')});}};
    page.gata=async function(){var e=await page.evaluate(function(){return document.documentElement.scrollWidth-innerWidth;});assert(e<=0,'nimic nu iese din ecran',e);assert(!page.errs.length,'fără erori',page.errs);await ctx.close();};
    return page;
  }
  var stare=function(p){return p.evaluate(function(){var s=document.querySelector('#azi-content svg.pz');return {copaci:s.querySelectorAll('.pz-t').length,an:document.getAnimations().filter(function(a){return a.effect.target&&s.contains(a.effect.target)&&a.playState==='running';}).length,bucle:s.querySelectorAll('.pz-l').length,trec:[].slice.call(s.querySelectorAll('.pz-go[visibility="visible"]')).map(function(g){return g.getAttribute('data-go');}),ascunsi:s.querySelectorAll('.pz-go[visibility="hidden"]').length};});};
  var T={
    async viu(){
      var p=await open({weeks:14});await p.waitForTimeout(1500);
      var a=await stare(p);
      assert(a.copaci===14&&a.bucle>10,'Azi: câte un copac pe săptămână',a);
      assert(a.trec.join()==='sanie'&&a.an===a.bucle+1,'intri: primul trece singur, iar buclele merg',a);
      // redesenarea ecranului nu o ia de la capăt și nu adună mișcări
      var r=await p.evaluate(function(){var g=document.querySelector('.pz-go[data-go="sanie"]'),x=function(){return document.querySelector('.pz-go[data-go="sanie"]').getBoundingClientRect().left;},a=x();for(var i=0;i<5;i++)renderToday();return {d:Math.abs(x()-a),nou:!g.isConnected,n:_pz.length};});
      assert(r.nou&&r.d<25&&r.n<=1,'ecranul redesenat continuă de unde era',r);
      var b=await stare(p);assert(b.an===b.bucle+1,'mișcările nu se adună',b);
      // atingerea: copacii se leagănă; cât trece cineva nu mai vine altul peste el, ci imediat după; antrenamentul nu se deschide
      var T0=await p.evaluate(function(){return _pzNext-(_pzGo.sanie+Peisaj.pass('sanie')[0]);});
      for(var ap=0;ap<4;ap++){await p.touchscreen.tap(190,170);await p.waitForTimeout(80);}
      var c=await stare(p),T1=await p.evaluate(function(){return _pzNext-(_pzGo.sanie+Peisaj.pass('sanie')[0]);});
      assert(c.trec.join()==='sanie'&&c.an>=c.bucle+1+14,'atingi de mai multe ori: tot unul singur trece, copacii se leagănă',c);
      assert(T0>4999&&T1>0&&T1<500,'atins, următorul vine imediat după cel de pe cer',[T0,T1]);
      await p.evaluate(function(){document.getAnimations().forEach(function(x){if(x.effect.target.classList.contains('pz-go'))x.finish();});_pzGo={};});await p.touchscreen.tap(190,170);await p.waitForTimeout(250);
      var c2=await stare(p);assert(c2.trec.length===1&&c2.trec[0]!=='sanie','cerul liber: atingi și trece următorul',c2);await p.waitForTimeout(1900); // copacii se liniștesc
      assert(await p.evaluate(function(){return curTabName;})==='azi','atingerea nu duce nicăieri');
      // se oprește când nu se vede
      await p.evaluate(function(){window.scrollTo(0,0);document.querySelector('#azi-content .rb-sky').style.marginTop='-900px';});await p.waitForTimeout(300);
      var d=await stare(p);assert(d.an<=14,'când desenul nu se vede, buclele stau',d);
      await p.evaluate(function(){document.querySelector('#azi-content .rb-sky').style.marginTop='';});await p.waitForTimeout(300);
      assert((await stare(p)).an>=a.bucle,'când se vede din nou, merg');
      await p.evaluate(function(){showTab('nutritie');});await p.waitForTimeout(1500);
      assert((await stare(p)).an===0,'pe alt ecran nu merge nimic');
      await p.gata();
    },
    async mereu(){ // fără atingere, după primul vine altcineva
      var p=await open({weeks:3,now:'2027-05-17T12:10:00+03:00'});await p.waitForTimeout(1200);
      var a=await stare(p);assert(a.trec.join()==='pasari'&&a.copaci===3,'primele săptămâni: păsările',a);
      await p.evaluate(function(){PZ_GAP=100;document.getAnimations().forEach(function(x){if(x.effect.target.classList.contains('pz-go'))x.finish();});_pzGo={};_pzNext=pzNow()+50;pzPlan();});await p.waitForTimeout(400);
      var b=await stare(p);assert(b.trec.join()==='avion','apoi, singur, avionul',b);await p.gata();
    },
    async redus(){
      var p=await open({weeks:14,reduce:1});await p.waitForTimeout(900);
      var a=await stare(p);assert(a.an===0&&a.copaci===14,'mișcare redusă: desenul întreg, nimic nu se mișcă',a);
      await p.touchscreen.tap(190,170);await p.waitForTimeout(200);assert((await stare(p)).an===0,'mișcare redusă: nici la atingere');
      assert(await p.evaluate(function(){return document.querySelector('.pz-go[data-go="sanie"]').getAttribute('visibility');})===null,'mișcare redusă: sania stă pe cer');await p.gata();
    },
    async pagina(){
      var p=await open({weeks:14});
      var t=await p.evaluate(function(){showTab('progres');var b=[].slice.call(document.querySelectorAll('#progres-content .rb-rowlink')).filter(function(x){return /Peisajul tău/.test(x.textContent);})[0];var s=b&&b.textContent;b.click();return [s,document.querySelector('#progres-content').textContent,document.querySelector('.pz-pag').getBoundingClientRect().height];});
      assert(/14 săptămâni cu antrenament/.test(t[0])&&/Nimic nu se pierde/.test(t[1])&&t[2]>250,'pagina din Progres',t);
      await p.waitForTimeout(1200);await p.shot('pagina');
      await p.evaluate(function(){document.querySelector('.pz-pag .rb-back').click();});assert(await p.evaluate(function(){return progSt.view;})==='main','înapoi la Progres');await p.gata();
      var q=await open({weeks:14,lang:'en',w:320,h:568,dark:1,theme:'contrast'});
      var e=await q.evaluate(function(){showTab('progres');progGo('peisaj');return new Promise(function(k){setTimeout(function(){k(document.querySelector('#progres-content').innerText);},300);});});
      assert(/Your landscape/.test(e)&&/14 weeks with training/.test(e)&&!/[ăâîșț]/i.test(e),'engleza',e);await q.shot('pagina-en');await q.gata();
    },
    async final(){
      var p=await open({weeks:5});await p.evaluate(function(){openSession(0);});
      for(var g=0;g<90;g++){
        var s=await p.evaluate(function(){var l=sessList();return {rest:sessResting(),rir:!!rirPromptEx,left:l.reduce(function(n,e,i){return n+Math.max(0,effectiveSets(e,i)-exDoneCount(e,i));},0)};});
        if(s.left===0&&s.rir)break;
        if(s.rir)await p.evaluate(function(){saveRIR(2);});else if(s.rest)await p.evaluate(function(){sessRestGo();});
        else{await p.clock.fastForward(100000);await p.evaluate(function(){var c=sessCtx();if(!(parseFloat(c.v.kg)>0))sessInput('kg',20);sessSave(true);});}
      }
      var a=await p.evaluate(function(){saveRIR(2);var c=document.querySelector('#lista-content');return {nou:c.querySelectorAll('.pz-nou').length,copaci:c.querySelectorAll('.pz-t').length,spus:!!c.querySelector('.pz-spus'),an:c.querySelector('.pz-nou').getAnimations().length};});
      assert(a.nou===1&&a.copaci===6&&a.spus&&a.an===1,'finalul: copacul nou crește, iar regula e spusă',a);
      await p.waitForTimeout(3200);await p.shot('final');
      var im=await p.evaluate(function(){return new Promise(function(k){var i=new Image();i.onload=function(){k(i.width);};i.onerror=function(){k(0);};i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(skyHtml('noapte','normal','',peisajLa()).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="360" '));});});
      assert(im===1080,'peisajul merge și în imaginea salvată',im);await p.gata();
    },
    async mic(){
      for(var z of [[320,568,24],[360,640,72],[412,915,130]]){
        var p=await open({weeks:14,w:z[0],h:z[1]});await p.waitForTimeout(900);
        var a=await stare(p),h=await p.evaluate(function(){return document.querySelector('#azi-content .rb-sky').getBoundingClientRect().height;});
        assert(h===z[2]&&(h<50?a.an===0:a.an>5),z[0]+'×'+z[1]+': înălțimea desenului rămâne, iar în fâșia de 24 px nu se mișcă nimic',[h,a]);await p.shot('azi-'+z[0]);await p.gata();
      }
    },
    async picioare(){ // v217: pe fâșiile joase nu se taie nimeni la picioare, iar soarele și moara încap (pe un ecran lat și scund cedează cerul, nu picioarele)
      for(var z of [[360,640,'2027-05-16T12:10:00+03:00','','.sky-orb'],[430,650,'2027-04-14T12:10:00+03:00','','.sky-orb'],[375,740,'2027-05-16T12:10:00+03:00','azi-two','.sky-orb'],[360,640,'2027-08-14T22:30:00+03:00','','.sky-orb']]){
        var p=await open({weeks:52,w:z[0],h:z[1],now:z[2]});
        var a=await p.evaluate(function(cl){
          var az=document.getElementById('azi-content');if(cl)az.classList.add(cl);
          var c=az.querySelector('.rb-sky'),R=c.getBoundingClientRect(),v=c.querySelector('svg'),V=v.getBoundingClientRect(),k=V.width/390,jos=function(y){return V.top+y*k;},m=function(s){var e=c.querySelector(s);return e?e.getBoundingClientRect():null;};
          return {h:R.height,larg:Math.abs(V.width-R.width)<1&&Math.abs(V.height-V.width/3)<1.5,jos:jos(Peisaj.hillY(2,268)+4)-R.bottom,soare:m('.sky-orb circle,circle.sky-orb,.sky-orb path').top-R.top,moara:m('.pz-moara').top-R.top,pajiste:getComputedStyle(c.querySelector('.pz-jos')).display};
        },z[3]);
        assert(a.larg&&a.jos<=.5&&(z[0]>400||(a.soare>=-.5&&a.moara>=-1.5))&&a.pajiste==='none',z[0]+'×'+z[1]+' '+z[3]+': picioarele, soarele și moara sunt în fâșie',a);await p.gata();
      }
    }
  };
  var only=process.env.ONLY;
  await Promise.all(Object.keys(T).filter(function(k){return !only||only.split(',').indexOf(k)>=0;}).map(function(k){return T[k]().catch(function(e){fail++;console.log('  ✗ '+k+': '+e.message);});}));
  await browser.close();
  console.log('\n'+(fail?'✗ ':'✓ ')+pass+' verificări trecute, '+fail+' picate');
  process.exit(fail?1:0);
})();
