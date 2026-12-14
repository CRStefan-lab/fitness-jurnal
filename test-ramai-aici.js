// Verificările v208 — „Rămân aici” la platou (ownerul, 14 dec 2026: „da, dar numai după o anumită perioadă, să nu
// încurajăm lumea să cedeze prea repede”). Aplicația adevărată (index.html) într-un browser fără ecran:
//   • 9 luni la exercițiu, pe loc de peste 12 săptămâni: cartonașul de pe Azi spune „12 săptămâni” și are „Rămân aici”;
//     atins → ținta rămâne cea de data trecută, cartonașul pleacă, „De ce așa?” spune până când și are „Vreau să cresc din
//     nou”, care pune creșterea la loc;
//   • pe loc de doar 7 săptămâni, sau la exercițiu de doar 4 luni: cartonașul obișnuit, FĂRĂ „Rămân aici”;
//   • ro + en.
//   node test-ramai-aici.js       (are nevoie de Playwright cu Chromium; SHOTS=dosar salvează și capturi)
var fs=require('fs'),path=require('path');
var G=require('./generator.js');
var ROOT=__dirname,SHOTS=process.env.SHOTS||'';
var pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got).slice(0,900):''));}}
function section(t){console.log('\n▸ '+t);}
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright).');process.exit(1);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2',svg:'image/svg+xml'};
var NOW='2026-12-14T10:00:00'; // luni, săptămâna 5 din 8
var RO_LEFT=/[ăâîșțĂÂÎȘȚ]/;
var EX='Împins gantere bancă înclinată 30–45°';
var DAYS=['DUMINICĂ','LUNI','MARȚI','MIERCURI','JOI','VINERI','SÂMBĂTĂ'];
var prog=(function(){
  var r=G.generateProgram({sex:'F',age:35,height:165,weight:62,experience:'intermediar',equipment:'home_min',hasBara:false,days:4,goal:'fit',emphasis:'echilibrat',morningRoutine:false});
  r.meta.generatedAt='2026-02-20T08:00:00.000Z';return JSON.parse(JSON.stringify(r));
})();
// în fiecare luni de la `from` până pe 7 dec: crește cu 0,5 kg pe săptămână până la `flatFrom`, apoi 20 kg × 10
function rows(from,flatFrom){
  var out=[],d=new Date(from+'T12:00:00'),end=new Date('2026-12-07T12:00:00'),flat=new Date(flatFrom+'T12:00:00'),i=0;
  while(d<=end){
    var ro=String(d.getDate()).padStart(2,'0')+'.'+String(d.getMonth()+1).padStart(2,'0')+'.'+d.getFullYear();
    var kg=d>=flat?20:Math.min(19.5,12+i*0.5);
    for(var s=1;s<=3;s++)out.push({type:'antrenament',date:ro,day:DAYS[d.getDay()],exercise:EX,set:s,reps:10,kg:kg,ts:d.getTime()+s});
    d.setDate(d.getDate()+7);i++;
  }
  return out;
}

(async function(){
  var browser=await pw.chromium.launch();
  async function open(o){
    var ctx=await browser.newContext({viewport:{width:375,height:812},locale:'ro-RO',deviceScaleFactor:SHOTS?2:1});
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
      localStorage.setItem('onboarding_done','1');
      localStorage.setItem('custom_program',JSON.stringify(a.prog));
      localStorage.setItem('user_profile',JSON.stringify(Object.assign({},a.prog.profile,{bodySet:1})));
      localStorage.setItem('training_days',JSON.stringify({days:[0,1,3,4],ts:1}));
      localStorage.setItem('fitness_jurnal_v1',JSON.stringify({version:1,rows:a.rows}));
      localStorage.setItem('program_cycle_start','2026-11-16');
      localStorage.setItem('cycles_completed','3');
      localStorage.setItem('app_lang',a.lang);localStorage.setItem('ask_rate','0');localStorage.setItem('kp_used','1');
    },{prog:prog,rows:o.rows,lang:o.lang});
    await page.reload();
    await page.waitForFunction(function(){return typeof holdStart==='function'&&document.readyState==='complete';});
    await page.clock.runFor(900);
    page._errors=errors;page._ctx=ctx;
    return page;
  }
  async function card(page){await page.clock.runFor(300);return page.evaluate(function(){var c=document.querySelector('#azi-content .coach-card');return c?c.innerText:'';});}
  async function rec(page){return page.evaluate(function(n){var r=getRecommendation(n,getProgramWeek(),4,true);return {target:r.target,action:r.action,why:(r.whyList||[]).map(function(w){return w.text+(w.undo?' ['+w.undo.label+']':'');}).join(' | ')};},EX);}
  async function shot(page,n){if(!SHOTS)return;await page.evaluate(function(){var c=document.querySelector('#azi-content .coach-card');if(c)c.scrollIntoView({block:'center'});});await page.clock.runFor(300);await page.screenshot({path:path.join(SHOTS,n+'.png')});}
  function noRo(t,what,en){if(en)assert(!RO_LEFT.test(t),'[en] fără text românesc rămas: '+what,(t.match(/[^\n]*[ăâîșțĂÂÎȘȚ][^\n]*/)||[''])[0]);}

  for(var li=0;li<2;li++){
    var lang=['ro','en'][li],en=lang==='en';
    function L(r,e){return en?e:r;}

    section('['+lang+'] 9 luni la exercițiu, pe loc din septembrie');
    var page=await open({rows:rows('2026-03-02','2026-09-01'),lang:lang});
    var c=await card(page);
    assert(c.indexOf(L('stă pe loc de 12 săptămâni','has been flat for 12 weeks'))>=0,'cartonașul spune 12 săptămâni',c);
    assert(c.indexOf(L('Ești la el de 9 luni.','You\'ve been doing it for 9 months.'))>=0,'și de cât timp e la el',c);
    assert(c.indexOf(L('Rămân aici','I\'ll stay here'))>=0,'are „Rămân aici”',c);
    noRo(c.replace(EX,'').replace('Incline dumbbell press 30–45°',''),'cartonașul',en);
    await shot(page,lang+'-1-cartonas');
    var r0=await rec(page);
    assert(r0.target!=='20 kg × 10 rep'&&/^2[01] kg/.test(r0.target),'înainte: antrenorul cere mai mult',r0);
    var btn=await page.evaluate(function(){var b=[].slice.call(document.querySelectorAll('#azi-content .coach-card button')).filter(function(x){return /Rămân aici|stay here/.test(x.innerText);})[0];if(b){b.click();return true;}return false;});
    assert(btn,'butonul se poate atinge');
    await page.clock.runFor(500);
    var hm=await page.evaluate(function(){return JSON.parse(localStorage.getItem('ex_hold')||'{}');});
    assert(hm[EX]==='2027-02-08','ține 8 săptămâni, până pe 8 feb.',hm);
    c=await card(page);
    assert(c.indexOf(L('Rămân aici','I\'ll stay here'))<0&&c.indexOf(L('stă pe loc','has been flat'))<0,'cartonașul pleacă',c);
    var r1=await rec(page);
    eq2(r1.target,'20 kg × 10 rep','după: aceeași greutate și repetări');
    // textele din „De ce așa?” sunt în română în date; engleza le traduce la afișare
    assert(r1.why.indexOf('Ai ales să rămâi aici')===0&&r1.why.indexOf('08.02')>=0,'„De ce așa?” spune alegerea și până când',r1.why);
    assert(r1.why.indexOf('Vreau să cresc din nou')>=0,'și „Vreau să cresc din nou”',r1.why);
    if(en){var tr=await page.evaluate(function(t){return I18N.T(t);},r1.why.split(' [')[0]);assert(!RO_LEFT.test(tr)&&tr.indexOf('08.02')>=0,'[en] „De ce așa?” tradus',tr);}
    if(SHOTS){await page.evaluate(function(n){openWhySheet&&openWhySheet(encKey(n));},EX).catch(function(){});}
    await page.evaluate(function(n){holdStop(encKey(n));},EX);await page.clock.runFor(300);
    var r2=await rec(page);
    assert(r2.target!=='20 kg × 10 rep'&&r2.why.indexOf('Ai ales să rămâi aici')<0,'„Vreau să cresc din nou” pune creșterea la loc',r2);
    assert(page._errors.length===0,'fără erori',page._errors);
    await page._ctx.close();

    section('['+lang+'] pe loc de doar 7 săptămâni');
    page=await open({rows:rows('2026-03-02','2026-10-20'),lang:lang});
    c=await card(page);
    assert(c.indexOf(L('stă pe loc de 6 săptămâni','has been flat for 6 weeks'))>=0,'cartonașul obișnuit',c);
    assert(c.indexOf(L('Rămân aici','I\'ll stay here'))<0,'fără „Rămân aici” (întâi intervalul nou, săptămâna ușoară)',c);
    await shot(page,lang+'-2-cartonas-7-sapt');
    await page._ctx.close();

    section('['+lang+'] doar 4 luni la exercițiu');
    page=await open({rows:rows('2026-08-10','2026-09-01'),lang:lang});
    c=await card(page);
    assert(c.indexOf(L('stă pe loc','has been flat'))>=0,'cartonașul de stagnare apare',c);
    assert(c.indexOf(L('Rămân aici','I\'ll stay here'))<0,'fără „Rămân aici”: în primele luni forța mai crește',c);
    await page._ctx.close();
  }
  function eq2(a,b,msg){assert(a===b,msg+' (așteptat '+JSON.stringify(b)+', primit '+JSON.stringify(a)+')');}
  await browser.close();
  console.log('\n══════ REZULTAT: '+pass+' PASS · '+fail+' FAIL ══════');
  process.exit(fail?1:0);
})().catch(function(e){console.error(e);process.exit(1);});
