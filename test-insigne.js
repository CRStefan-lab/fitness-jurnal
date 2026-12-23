// Verificările v214, insignele (ownerul, 23 dec 2026: „insigne finuțe și elegante”, cercul cu lauri, „da” la toate 30 și la locul de pe Azi;
// „să fie 2, 3, una, care ar fi mai bine”). Ce se păzește:
//   - pragurile și zilele lor ies din jurnal, inclusiv cele noi (200 / 300 / 500, 52 de săptămâni, 3 și 6 cicluri, mișcarea, forma, întoarcerea);
//   - pragurile vechi pe seturi și kilograme rămân doar la cine le avea;
//   - sus pe Azi: cel mult două (una sub 350 px), cele mai importante, două săptămâni; nu ating data sau rotița și nu înalță antetul;
//   - în Repere, o singură insignă din fiecare fel și o singură „Urmează”; povestea fiecăreia se deschide;
//   - la final, insigna zilei ține locul cerului, se aprinde o singură dată; cu „mișcare redusă” nu se mișcă nimic;
//   - tot textul are engleză.
//   node test-insigne.js        (are nevoie de Playwright cu Chromium; SHOTS=dosar salvează și capturi)
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările nu au rulat.');process.exit(1);}
var ROOT=__dirname,pass=0,fail=0,SHOTS=process.env.SHOTS||'',A=require('./analytics.js');
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};

// ── Socoteala ──
(function(){
  var m=function(d,v){return {type:'miscare',date:d,reps:v};},t=function(d,e){return {type:'antrenament',date:d,exercise:e||'X'};},iso=function(l){return l.map(A.isoOfNum).join(' ');};
  var w=A.moveWeeksOk([m('05.12.2026',45),m('30.11.2026',60),m('02.12.2026',50),m('07.12.2026',149),m('14.12.2026',200),m('15.12.2026',200)]);
  assert(iso(w)==='2026-12-05 2026-12-14','mișcarea: ziua în care s-au adunat 150 de minute, o dată pe săptămână, oricum ar fi scrise',iso(w));
  assert(A.moveWeeksOk([m('06.12.2026',100),m('07.12.2026',100)]).length===0,'mișcarea: duminica și lunea sunt săptămâni diferite');
  var r=A.returns([t('01.10.2026'),t('14.10.2026'),t('28.10.2026'),t('29.10.2026'),t('20.11.2026','plimbare')],function(e){return e==='X';});
  assert(r.length===1&&r[0].gap===14&&A.isoOfNum(r[0].n)==='2026-10-28','întoarcerea: de la 14 zile, doar antrenamentele de forță',r);
})();

(async function(){
  var browser=await pw.chromium.launch();
  // zile = câte antrenamente (luni, marți, joi, vineri), numărate înapoi de la ziua de dinainte de `now`; o.extra = rânduri în plus
  async function open(o){
    var ctx=await browser.newContext({viewport:{width:o.w||375,height:o.h||740},locale:'ro-RO',timezoneId:'Europe/Bucharest',isMobile:true,hasTouch:true,reducedMotion:o.reduce?'reduce':'no-preference'});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage();page.errs=[];page.on('pageerror',function(e){page.errs.push(e.message);});
    await page.clock.install({time:new Date(o.now||'2026-12-08T18:40:00+02:00')});
    await page.goto('http://app.local/index.html');
    await page.evaluate(function(o){
      localStorage.clear();var S=function(k,v){localStorage.setItem(k,v);};
      S('onboarding_done','1');S('installHintDismissed','1');S('app_lang',o.lang||'ro');S('kp_used','1');S('ask_rate','0');S('app_mode',o.dark?'dark':'light');if(o.theme)S('app_theme',o.theme);
      S('legacy_program','1');S('user_profile',JSON.stringify({sex:'M',age:35,height:180,weight:83,name:'Test',bodySet:1}));
      var rows=[],Z=['DUMINICĂ','LUNI','MARȚI','MIERCURI','JOI','VINERI','SÂMBĂTĂ'],D=[],d=new Date();d.setHours(18,0,0,0);
      while(D.length<o.zile){d.setDate(d.getDate()-1);if([1,2,4,5].indexOf(d.getDay())>=0)D.unshift(new Date(d));}
      D.forEach(function(x,i){for(var s=1;s<=3;s++)rows.push({type:'antrenament',date:isoToRo(isoOfDate(x)),day:Z[x.getDay()],exercise:'Goblet squat',set:s,reps:8,kg:o.kg||20,note:'',ts:+x+s*15e4,sts:+x+s*15e4});});
      S('program_cycle_start',D.length?isoOfDate(D[0]):isoOfDate(new Date()));
      (o.extra||[]).forEach(function(r){rows.push(Object.assign({day:'',exercise:'',set:'',reps:'',kg:'',note:'',ts:1},r));});
      S('fitness_jurnal_v1',JSON.stringify({version:1,rows:rows}));
    },o);
    await page.reload();
    await page.waitForFunction(function(){return typeof sessList==='function'&&document.getElementById('azi-content').innerHTML.length>50;});
    await page.evaluate(function(){
      window.mv=[];var f=Element.prototype.animate;Element.prototype.animate=function(){mv.push((this.getAttribute('class')||this.id||this.tagName)+'');return f.apply(this,arguments);};
      window.mvAre=function(x){return mv.filter(function(c){return (' '+c+' ').indexOf(' '+x+' ')>=0;}).length;};
      window.luate=function(){return buildAchievements().filter(function(a){return a.unlocked;}).map(function(a){return a.id;});};
    });
    page.shot=async function(n){if(SHOTS){fs.mkdirSync(SHOTS,{recursive:true});await page.waitForTimeout(1600);await page.screenshot({path:path.join(SHOTS,n+'.png')});}};
    page.gata=async function(n){var e=await page.evaluate(function(){return document.documentElement.scrollWidth-innerWidth;});assert(e<=0,n+': nimic nu iese din ecran',e);assert(!page.errs.length,n+': fără erori',page.errs);await ctx.close();};
    return page;
  }
  function sus(){
    var R=function(e){var r=e.getBoundingClientRect();return r.width?{l:r.left,t:r.top,r:r.right,b:r.bottom}:null;},f=function(q){return [].map.call(document.querySelectorAll(q),R).filter(Boolean);};
    return {ins:f('.hdr-ins button'),txt:f('#hdrLblText>span'),rot:f('.settings-gear')[0],hdr:f('.hdr')[0],sapt:(f('.rb-week')[0]||{}).t,rec:insRecent().map(function(a){return a.id;})};
  }
  async function pana(page){
    for(var g=0;g<90;g++){
      var s=await page.evaluate(function(){var l=sessList();return {rest:sessResting(),rir:!!rirPromptEx,left:l.reduce(function(n,e,i){return n+Math.max(0,effectiveSets(e,i)-exDoneCount(e,i));},0)};});
      if(s.left===0)return;
      if(s.rir)await page.evaluate(function(){saveRIR(2);});
      else if(s.rest)await page.evaluate(function(){sessRestGo();});
      else{await page.clock.fastForward(100000);await page.evaluate(function(){var c=sessCtx();if(!(parseFloat(c.v.kg)>0))sessInput('kg',20);sessSave(true);});}
    }
  }
  var T={
    async praguri(){
      var p=await open({now:'2029-02-13T18:40:00+02:00',zile:440,extra:[{type:'miscare',date:'06.02.2029',reps:150},{type:'forma',date:'01.02.2029',exercise:'puls',reps:60}]});
      var a=await p.evaluate(function(){var l=buildAchievements(),n=insNext(),c=l.filter(function(x){return x.id==='c:3';})[0];return {l:luate(),tot:l.length,w200:l.filter(function(x){return x.id==='w:200';})[0].date.getFullYear(),c3:c.date?c.date.getDay():-1,nx:n&&n.id,left:n&&insLeft(n),de2:buildAchievements()===l};});
      ['w:1','w:100','w:200','w:300','d:52','c:1','c:3','c:6','m:1','f:1','l:24'].forEach(function(k){assert(a.l.indexOf(k)>=0,'pragul '+k+' e atins după doi ani',a.l);});
      ['w:500','m:10','r:1','i:1'].forEach(function(k){assert(a.l.indexOf(k)<0,'pragul '+k+' nu e atins',a.l);});
      assert(a.l.every(function(k){return k[0]!=='s'&&k[0]!=='k';}),'pragurile pe seturi și kilograme nu mai vin',a.l);
      assert(a.w200===2027&&a.c3===0,'zilele lor sunt cele adevărate (ciclul se încheie duminica)',a);
      assert(a.nx==='w:500'&&a.left==='mai ai 60','„Urmează”: 500 de antrenamente, mai ai 60',a);
      assert(a.de2,'lista nu se socotește din nou degeaba');
      await p.gata('praguri');
      p=await open({zile:60});
      a=await p.evaluate(luate=>window.luate());
      assert(a.indexOf('s:100')>=0&&a.indexOf('k:10000')>=0,'cine avea pragurile vechi le păstrează',a);
      await p.gata('praguri vechi');
    },
    async azi(){
      // al 50-lea antrenament a fost ieri: și 12 săptămâni la rând, și trei luni, în ultimele două săptămâni
      var S=[[320,568],[360,640],[375,740],[390,844],[412,915]];
      for(var k=0;k<2;k++){
        var p=await open({zile:50,lang:k?'en':'ro',dark:!!k}),n=k?'en':'ro';
        for(var i=0;i<S.length;i++){
          await p.setViewportSize({width:S[i][0],height:S[i][1]});
          var a=await p.evaluate(sus),t=n+' '+S[i].join('×');
          assert(a.ins.length===(S[i][0]<350?1:2),t+': cel mult două, una pe ecranul mic',a);
          assert(a.ins.every(function(r){return r.r<=a.rot.l+1&&r.b-r.t>=44&&r.b<=a.sapt+1&&a.txt.every(function(x){return x.r<=r.l;});}),t+': nu ating data, rotița sau zilele',a);
          assert(a.hdr.b-a.hdr.t<=45,t+': antetul rămâne la fel de înalt',a.hdr);
        }
        assert(a.rec[0]==='w:50','cea mai importantă e prima',a.rec);
        a=await p.evaluate(function(){return insAzi().map(function(x){return x.id;});});
        assert(a.length===2&&a[1]==='w:50'&&a[0]!=='w:50','cea mai rară stă lângă rotiță, cea nouă în stânga ei',a);
        await p.shot('azi-'+n);await p.gata('azi '+n);
      }
      p=await open({zile:50});
      a=await p.evaluate(function(){mv=[];localStorage.removeItem('anim_seen');_anT={};renderToday();var x=mvAre('fr');mv=[];renderToday();return [x,mvAre('fr')];});
      assert(a[0]>0&&a[1]===0,'laurii se aprind doar prima dată când o vezi',a);
      a=await p.evaluate(function(){document.querySelector('.hdr-ins button').click();return document.getElementById('aziSheetBody').innerText;});
      assert(/Stă aici până pe \d+ decembrie/.test(a)&&!/cea mai rară/.test(a),'cea nouă, atinsă: până când stă',a);
      a=await p.evaluate(function(){closeAziSheet(true);document.querySelectorAll('.hdr-ins button')[1].click();return document.getElementById('aziSheetBody').innerText;});
      assert(/Ai venit de 50 de ori/.test(a)&&/cea mai rară insignă a ta/.test(a)&&!/Stă aici până/.test(a)&&/mai ai 50/.test(a),'cea mai rară, atinsă: povestea ei și că rămâne',a);
      a=await p.evaluate(function(){[].filter.call(document.querySelectorAll('#aziSheetBody button'),function(b){return /toate insignele/.test(b.textContent);})[0].click();return {tab:curTabName,v:progSt.view,foaie:document.getElementById('aziSheet').classList.contains('show')};});
      assert(a.tab==='progres'&&a.v==='repere'&&!a.foaie,'de acolo ajungi la Repere',a);
      // două săptămâni, apoi pleacă singure
      a=await p.evaluate(function(){var w=buildAchievements().filter(function(x){return x.id==='w:50';})[0],r=[];[14,15].forEach(function(z){w.date=new Date(2026,11,8-z);r.push(insRecent().some(function(x){return x.id==='w:50';}));});return r;});
      assert(a[0]&&!a[1],'cea nouă stă două săptămâni, apoi pleacă',a);
      a=await p.evaluate(function(){var o=[],L=buildAchievements();L.forEach(function(x){if(x.unlocked&&x.date)x.date=new Date(2026,9,1);});o.push(insAzi().map(function(x){return x.id;}));
        L.forEach(function(x){if(x.w>=8)x.unlocked=false;});o.push(insAzi().length);return o;});
      assert(a[0].join()==='w:50','fără nimic nou, sus rămâne doar cea mai rară',a);
      assert(a[1]===0,'la început, cât n-ai niciuna rară, nu rămâne nimic',a);
      await p.gata('azi');
      p=await open({zile:0});a=await p.evaluate(sus);assert(a.ins.length===0,'fără nimic câștigat, sus nu apare nimic',a);await p.gata('azi gol');
    },
    async repere(){
      for(var k=0;k<2;k++){
        var p=await open({zile:57,lang:k?'en':'ro',w:k?320:375,h:k?568:740,theme:k?'padure':'',extra:[{type:'miscare',date:'05.12.2026',reps:150},{type:'forma',date:'01.12.2026',exercise:'puls',reps:60}]});
        await p.evaluate(function(){showTab('progres');progGo('repere');});await p.waitForTimeout(80); // traducerea vine imediat după desen
        var a=await p.evaluate(function(){var c=document.getElementById('progres-content'),b=[].slice.call(c.querySelectorAll('.ins-grid button'));return {n:b.length,fam:progRepere().top.map(function(x){return x.fam;}),next:c.querySelectorAll('.ins-next').length,txt:c.innerText};});
        assert(a.n>=6&&a.n===a.fam.filter(function(f,i){return a.fam.indexOf(f)===i;}).length,'Repere: una singură din fiecare fel',a.fam);
        assert(a.next===1&&(k?/43 to go/:/mai ai 43/).test(a.txt),'Repere: o singură „Urmează”',a.txt);
        var foi=await p.evaluate(async function(){var o=[],g=progRepere().got;for(var i=0;i<g.length;i++){insSheet(encKey(g[i].id));await new Promise(function(r){setTimeout(r,30);});var w=document.getElementById('aziSheetBody');o.push([g[i].id,w.innerText.length>10,w.scrollWidth<=w.clientWidth+1,w.innerText]);closeAziSheet(true);}return o;});
        assert(foi.every(function(f){return f[1]&&f[2];}),'fiecare insignă își deschide povestea, fără să iasă din foaie',foi.filter(function(f){return !f[1]||!f[2];}));
        if(k){var ro=/[ăâîșț]|insign|\b(luat|până|mai ai|Frunze|Cununa|săpt)/i,tot=a.txt+foi.map(function(f){return f[3];}).join('\n');assert(!ro.test(tot),'engleza: niciun cuvânt românesc rămas',tot.split('\n').filter(function(x){return ro.test(x);}));}
        await p.shot('repere-'+(k?'en':'ro'));await p.gata('repere');
      }
    },
    async final(){
      var p=await open({zile:49,w:360,h:640});
      await p.evaluate(function(){openSession(0);});await pana(p);
      var a=await p.evaluate(function(){localStorage.removeItem('anim_seen');_anT={};mv=[];if(rirPromptEx)saveRIR(2);else{showTab('azi');mv=[];_doneImg=null;showTab('lista');}var c=document.getElementById('lista-content');return {fr:mvAre('fr'),t:(c.querySelector('.ins-fin')||{}).innerText,cer:!!c.querySelector('.rb-sky'),lant:!!c.querySelector('.rb-lant'),btn:!!c.querySelector('.rb-primary')};});
      assert(/Ai venit de 50 de ori/.test(a.t||''),'finalul: insigna zilei, cea mai importantă',a);
      assert(!a.cer&&!a.lant&&a.btn,'finalul: ține locul cerului și al seriei, butonul e acolo din prima clipă',a);
      assert(a.fr>0,'finalul: laurii se aprind',a);
      await p.evaluate(function(){showTab('azi');});await p.waitForTimeout(2600); // sus pe Azi se aprinde și ea o dată
      a=await p.evaluate(function(){mv=[];showTab('azi');showTab('lista');return mvAre('fr');});
      assert(a===0,'finalul: apoi nu se mai mișcă nimic',a);
      await p.shot('final');await p.gata('final');
      p=await open({zile:50,reduce:1});a=await p.evaluate(function(){mv=[];localStorage.removeItem('anim_seen');_anT={};renderToday();return mv.length;});
      assert(a===0,'cu „mișcare redusă” nu se mișcă nimic',a);await p.gata('redus');
    }
  };
  await Promise.all(Object.keys(T).map(function(k){return T[k]().catch(function(e){fail++;console.log('  ✗ '+k+': '+(e.stack||e.message).split('\n').slice(0,3).join(' | '));});}));
  await browser.close();
  console.log('\n'+(fail?'✗':'✓')+' insigne: '+pass+' trecute · '+fail+' FAIL');process.exit(fail?1:0);
})();
