// v218 — „Anul tău”: de Anul Nou, dealul crește din nou, de la primul copac până pe 31 decembrie.
//   node test-anul.js      (partea a doua are nevoie de Playwright cu Chromium; SHOTS=dosar salvează capturi; ONLY=cartonas,drum doar scenele alese)
'use strict';
var path=require('path'),fs=require('fs'),A=require('./analytics.js'),ROOT=__dirname;
var ok=0,fail=0;
function assert(c,m,x){if(c)ok++;else{fail++;console.log('  ✗ '+m+(x!==undefined?' — '+JSON.stringify(x):''));}}

// ── Jurnalul de probă: luni, marți, joi, vineri, de la `from` la `to` ──
function jurnal(from,to){
  var f=function(n){return (n<10?'0':'')+n;},rows=[],D={1:['Goblet squat','Hip thrust'],2:['Împins cu gantere pe bancă înclinată','Ridicări laterale'],4:['Sumo squat cu ganteră','Ridicări pe vârfuri'],5:['Ramat cu gantera','Goblet squat']},best={},a=new Date(from+'T18:30:00'),z=new Date(to+'T23:00:00');
  for(var d=new Date(a);d<=z;d.setDate(d.getDate()+1))(D[d.getDay()]||[]).forEach(function(n,i){
    var w=Math.floor((d-a)/6048e5),kg=10+Math.floor(w/2),pr=best[n]&&kg>best[n];best[n]=Math.max(best[n]||0,kg);
    for(var s=1;s<=3;s++){var t=+d+s*18e4+i*9e5;rows.push({type:'antrenament',date:f(d.getDate())+'.'+f(d.getMonth()+1)+'.'+d.getFullYear(),day:'',exercise:n,set:s,reps:10,kg:kg,note:pr&&s===1?'PR:1RM':'',ts:t,sts:t});}
  });
  return rows;
}
function zile(rows,y){var o={};rows.forEach(function(r){if(r.date.slice(6)===String(y))o[r.date]=1;});return Object.keys(o).length;}
function recorduri(rows,y){return rows.filter(function(r){return r.note&&r.date.slice(6)===String(y);}).length;}

// ── 1. Regulile ──
(function(){
  var T=function(){return true;},R=jurnal('2026-04-27','2026-12-31'),L=function(ref,rows){return A.summaryList(rows||R,A.parseRo(ref),T);},are=function(l){return l.filter(function(i){return i.kind==='year';}).map(function(i){return i.key;}).join();};
  assert(are(L('31.12.2026').ready)===''&&are(L('31.12.2026').next)==='a2026','în decembrie: vine',are(L('31.12.2026').next));
  assert(are(L('30.11.2026').next)==='','înainte de decembrie nu se vorbește despre el');
  assert(are(L('01.01.2027').ready)==='a2026'&&L('01.01.2027').ready[0].key==='a2026'&&are(L('01.01.2027').next)==='','de la 1 ianuarie e gata, primul din listă');
  assert(A.summaryFresh(L('01.01.2027'),{},A.parseRo('01.01.2027')).key==='a2026','el se anunță primul');
  assert(A.summaryFresh(L('01.01.2027'),{a2026:1},A.parseRo('01.01.2027')).key!=='a2026','citit = nu se mai anunță');
  assert(A.summaryFresh(L('20.01.2027'),{},A.parseRo('20.01.2027'))===null||A.summaryFresh(L('20.01.2027'),{},A.parseRo('20.01.2027')).key!=='a2026','după 14 zile nu se mai anunță');
  var s7=jurnal('2026-12-14','2026-12-25').slice(0,42),s8=jurnal('2026-12-14','2026-12-25');
  assert(zile(s7,2026)===7&&are(L('01.01.2027',s7).ready)===''&&zile(s8,2026)===8&&are(L('01.01.2027',s8).ready)==='a2026','de la opt zile de antrenament în an');
  assert(are(A.summaryList(R,A.parseRo('01.01.2027'),function(){return false;}).ready)==='','doar antrenamentele de forță');
  var S=A.yearStory(R,2026,T);
  assert(S.start&&S.days===zile(R,2026)&&S.records===recorduri(R,2026)&&S.first.getMonth()===3,'povestea: zile, recorduri, începutul',S);
  assert(S.steps.length===9&&S.steps.map(function(x){return x.m;}).join()==='3,4,5,6,7,8,9,10,11'&&S.steps[8].n===S.days,'câte un pas pe lună, ultimul = tot anul');
  assert(S.steps.every(function(x,i){return !i||x.n>=S.steps[i-1].n;}),'cifra nu scade niciodată');
  var L2=A.yearStory(jurnal('2025-09-01','2026-12-31'),2026,T);
  assert(!L2.start&&L2.steps.length===12&&L2.days===zile(jurnal('2025-09-01','2026-12-31'),2026),'al doilea an pornește din ianuarie, cu dealul de atunci');
  var sc=A.yearStory(jurnal('2026-11-30','2026-12-31'),2026,T);
  assert(sc.steps.length===5&&sc.steps[4].t.getDate()===31&&sc.steps[4].n===sc.days,'an scurt: pe săptămâni',sc.steps);
  var ul=A.yearStory(jurnal('2026-12-14','2026-12-31'),2026,T);assert(ul.steps[ul.steps.length-1].n===ul.days&&new Set(ul.steps.map(function(x){return +x.t;})).size===ul.steps.length,'niciun pas de două ori',ul.steps);
  assert(A.yearStory(R,2025,T)===null,'an fără antrenamente');
})();

// ── 2. În aplicație ──
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările din aplicație nu au rulat.');process.exit(1);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
(async function(){
  var browser=await pw.chromium.launch();
  async function open(o){
    var ctx=await browser.newContext({viewport:{width:o.w||375,height:o.h||740},locale:'ro-RO',timezoneId:'Europe/Bucharest',isMobile:true,hasTouch:true,acceptDownloads:true,reducedMotion:o.misca?'no-preference':'reduce'});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.request().url().indexOf('blob:')===0?r.continue():r.abort();});
    var page=await ctx.newPage();page.errs=[];page.on('pageerror',function(e){page.errs.push(e.message);});
    await page.clock.install({time:new Date(o.now||'2027-01-01T11:10:00+02:00')});
    await page.goto('http://app.local/index.html');
    await page.evaluate(function(o){
      localStorage.clear();var S=function(k,v){localStorage.setItem(k,v);};
      S('onboarding_done','1');S('installHintDismissed','1');S('app_lang',o.lang||'ro');S('kp_used','1');S('ask_rate','0');S('app_mode',o.dark?'dark':'light');if(o.theme)S('app_theme',o.theme);
      S('legacy_program','1');S('program_cycle_start',o.from||'2026-04-27');S('user_profile',JSON.stringify({sex:'M',age:35,height:180,weight:83,name:'Test',bodySet:1}));
      S('fitness_jurnal_v1',JSON.stringify({version:1,rows:o.rows}));
    },Object.assign({},o,{rows:jurnal(o.from||'2026-04-27',o.to||'2026-12-31')}));
    await page.reload();await gata(page);
    return page;
  }
  var gata=function(p){return p.waitForFunction(function(){return typeof sessList==='function'&&document.getElementById('azi-content').innerHTML.length>50;});};
  var azi=function(p){return p.evaluate(function(){var c=document.querySelector('#azi-content .an-card');return {card:c?c.textContent:'',tot:document.getElementById('azi-content').textContent};});};
  var pag=function(p){return p.evaluate(function(){var e=document.querySelector('.an-p');if(!e)return null;var b=e.querySelector('.rz-body'),D=anulDim(),R=e.getBoundingClientRect(),n=e.querySelector('.rz-num');return {k:e.getAttribute('data-k'),txt:b.innerText,sus:b.innerText+' '+e.querySelector('.rz-bar').innerText+' '+e.querySelector('.rz-seg').innerText,nr:n?n.textContent:'',stele:e.querySelectorAll('.an-stele circle').length,jos:Math.round(b.lastElementChild.getBoundingClientRect().bottom),deal:Math.round(R.bottom-D.jos-130*D.k),lat:document.documentElement.scrollWidth-innerWidth,der:document.documentElement.scrollHeight-innerHeight,straturi:e.querySelectorAll('.an-cam>.an-l').length,plin:e.querySelectorAll('.rb-primary').length};});};
  var linie=function(p){return p.waitForFunction(function(){var e=document.querySelector('.an-p');return e&&!e.classList.contains('an-merge')&&e.querySelectorAll('.an-cam>.an-l').length===1;},null,{timeout:25000});};
  var shot=async function(p,n){if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,n+'.png')});};
  var R=jurnal('2026-04-27','2026-12-31'),NZ=zile(R,2026),NR=recorduri(R,2026);
  var T={
    cartonas:async function(){
      var p=await open({}),r=await azi(p);
      assert(/Anul tău 2026/.test(r.card)&&/Îl văd/.test(r.card)&&/Nu acum/.test(r.card),'cartonașul de pe Azi, de la 1 ianuarie',r.card);
      assert(!/Rezumatul lunii/.test(r.tot)&&r.tot.split('Anul tău').length===2,'o singură invitație: rezumatul lunii așteaptă',r.tot.slice(0,300));
      await shot(p,'azi');await p.click('.an-card .btn-ghost');r=await azi(p);
      assert(!r.card,'„Nu acum” îl închide');
      await p.reload();await gata(p);r=await azi(p);assert(!r.card&&/Rezumatul lunii/.test(r.tot),'nu mai vine; urmează rezumatul lunii');
      var t=await p.evaluate(function(){showTab('progres');return document.getElementById('progres-content').textContent;});
      assert(/Anul tău 2026/.test(t)&&/dealul tău, tot anul/.test(t),'rămâne în Progres, la Rezumate');
      assert(!p.errs.length,'fără erori',p.errs);
    },
    cand:async function(){
      var L=await Promise.all([{now:'2026-12-31T20:00:00+02:00'},{now:'2027-01-15T10:00:00+02:00'},{from:'2026-12-22'}].map(open));
      for(var i=0;i<L.length;i++)assert(!(await azi(L[i])).card,'nu apare: '+['înainte de Anul Nou','după două săptămâni','sub opt antrenamente'][i]);
      var t=await L[0].evaluate(function(){showTab('progres');return document.getElementById('progres-content').textContent;});
      assert(/Anul tău 2026vine pe 1 ian/.test(t.replace(/\s*vine/,'vine')),'în decembrie, în Progres: vine pe 1 ianuarie',t.slice(-300));
    },
    drum:async function(){
      var p=await open({misca:1});await p.click('.an-card .btn-acc');var r=await pag(p);
      assert(r.k==='start'&&/2026/.test(r.txt)&&/Primul tău copac, pe 27 aprilie/.test(r.txt)&&r.plin===1,'începutul',r);
      await p.click('.an-p .rb-primary');
      var l=await p.evaluate(function(){return document.querySelector('.an-p').classList.contains('an-merge')&&document.querySelector('.an-luna').textContent;});
      assert(l==='Aprilie','derularea pornește din luna începutului',l);
      await p.waitForTimeout(2600);var a=await pag(p);await p.waitForTimeout(1500);var b=await pag(p);
      assert(+a.nr>0&&+a.nr<=+b.nr&&+b.nr<NZ,'cifra urcă',[a.nr,b.nr]);
      await linie(p);r=await pag(p);
      assert(+r.nr===NZ&&/ore de mișcare/.test(r.txt)&&!/Decembrie/.test(r.txt),'la sfârșit: cifra adevărată',r);
      await p.click('.an-p .rb-primary');r=await pag(p);assert(r.k==='ins'&&/insign/.test(r.txt),'insignele',r);
      await p.click('.an-p .rb-primary');await p.waitForTimeout(3600);r=await pag(p);
      assert(r.k==='rec'&&+r.nr===NR&&r.stele===NR,'câte recorduri, atâtea stele',[r.nr,r.stele,NR]);
      await p.click('.an-p .rb-primary');r=await pag(p);
      assert(r.k==='noapte'&&/La mulți ani!/.test(r.txt)&&await p.evaluate(function(){return document.querySelectorAll('.an-foc g>g').length;})===5,'miezul nopții, cu artificii',r);
      await p.waitForFunction(function(){return !document.querySelector('.an-foc');},null,{timeout:9000});await linie(p);
      await p.click('.an-p .rb-primary');assert(!(await pag(p)),'„Gata” îl închide');
      await p.evaluate(function(){showTab('azi');});assert(!(await azi(p)).card,'deschis o dată = cartonașul nu mai vine');
      assert(!p.errs.length,'fără erori',p.errs);
    },
    intrerupt:async function(){
      // la mijlocul derulării: „înapoi”, „Mai departe”, reafișare, închidere
      var p=await open({misca:1});await p.evaluate(function(){rzOpen('a2026');});
      await p.click('.an-p .rb-primary');await p.waitForTimeout(1500);await p.click('.an-p .rz-back');await p.waitForTimeout(1300);var r=await pag(p);
      assert(r.k==='start'&&r.straturi===1&&/27 aprilie/.test(r.txt),'înapoi din derulare',r);
      await p.click('.an-p .rb-primary');await p.waitForTimeout(1500);await p.click('.an-p .rb-primary');await p.waitForTimeout(1300);r=await pag(p);
      assert(r.k==='ins'&&r.straturi===1,'„Mai departe” sare peste derulare',r);
      await p.click('.an-p .rz-back');await p.waitForTimeout(900);r=await pag(p);assert(r.k==='venit'&&+r.nr===NZ,'înapoi: fără o nouă derulare',r);
      await p.click('.an-p .rz-back');await p.waitForTimeout(900);await p.click('.an-p .rb-primary');await p.waitForTimeout(1200);await p.evaluate(function(){initProgres();});r=await pag(p);
      assert(r.k==='venit'&&+r.nr===NZ&&r.straturi===1&&/ore de/.test(r.txt),'reafișat la mijloc: starea finală',r);
      await p.evaluate(function(){rzPg(-1);rzPg(1);});await p.waitForTimeout(700);await p.click('.an-p .rz-close');await p.waitForTimeout(1500);
      assert(!(await pag(p))&&!p.errs.length,'închis la mijloc, fără erori',p.errs);
      await p.evaluate(function(){rzOpen('a2026');history.back();});await p.waitForFunction(function(){return !document.querySelector('.an-p');},null,{timeout:4000}).catch(function(){});
      assert(!(await pag(p)),'butonul „înapoi” al telefonului îl închide');
    },
    imagine:async function(){
      var p=await open({});await p.evaluate(function(){rzOpen('a2026');});for(var i=0;i<4;i++)await p.click('.an-p .rb-primary');
      var d=(await Promise.all([p.waitForEvent('download'),p.click('.an-p .rb-pill')]))[0],f=await d.path(),b=fs.readFileSync(f);
      assert(d.suggestedFilename()==='anul-meu-2026.png'&&b.length>40000&&b.readUInt32BE(16)===1080&&b.readUInt32BE(20)===1620,'imaginea',[d.suggestedFilename(),b.length]);
      if(process.env.SHOTS)fs.copyFileSync(f,path.join(process.env.SHOTS,'imagine.png'));
      assert(!p.errs.length,'fără erori',p.errs);
    }
  };
  // încape pe fiecare telefon, în română și engleză, pe toate paginile; cu „mișcare redusă” totul e în starea finală din prima clipă
  [[320,568],[360,640],[375,667],[360,740],[412,915]].forEach(function(m,i){['ro','en'].forEach(function(lang){
    T['incape'+m.join('x')+lang]=async function(){
      var p=await open({w:m[0],h:m[1],lang:lang,dark:i%2,theme:['','contrast','visina','padure','liliac'][i],from:i===3?'2025-09-01':'2026-04-27'}),K=['start','venit','ins','rec','noapte'],N=i===3?zile(jurnal('2025-09-01','2026-12-31'),2026):NZ;
      await p.evaluate(function(){rzOpen('a2026');});await p.waitForFunction(function(){return document.documentElement.scrollHeight===innerHeight;},null,{timeout:3000}).catch(function(){});
      for(var j=0;j<5;j++){
        if(j)await p.click('.an-p .rb-primary');var r=await pag(p),n=m.join('×')+' '+lang+' '+K[j];
        assert(r.k===K[j]&&r.straturi===1,n+': pagina, dintr-o dată',r);
        assert(r.jos<=r.deal+10&&r.lat<=0&&r.der<=0,n+': textul stă deasupra dealului, fără derulare',r);
        if(j===1)assert(+r.nr===N,n+': cifra',r.nr);
        if(lang==='en')assert(!/[ăâîșț]/i.test(r.sus)&&!/\b(Ai|copac|pe|insigne|anul|stea)\b/.test(r.sus),n+': în engleză',r.sus);
        await shot(p,n.replace(/ /g,'-'));
      }
      assert(await p.evaluate(function(){return document.getAnimations().length;})===0,m.join('×')+': „mișcare redusă” = nimic nu mișcă');
      assert(!p.errs.length,'fără erori',p.errs);
    };
  });});
  var only=(process.env.ONLY||'').split(',').filter(Boolean),K=Object.keys(T).filter(function(k){return !only.length||only.indexOf(k)>=0;});
  var lucru=async function(){for(var k;(k=K.shift());)try{await T[k]();}catch(e){fail++;console.log('  ✗ '+k+': '+e.message.split('\n')[0]);}};
  await Promise.all([lucru(),lucru(),lucru(),lucru()]);
  await browser.close();
  console.log(ok+' PASS, '+fail+' FAIL');process.exit(fail?1:0);
})();
