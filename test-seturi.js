// Verificările seturilor din antrenament (v161) — rulează aplicația adevărată (index.html) într-un browser fără ecran:
// „+ set" / „− set" (setul adăugat în plus se scoate cât e gol), „Șterg setul" la un set salvat (seturile de după
// coboară cu un loc, „cât de greu" pleacă dacă nu mai rămâne niciun set) și „Pune-l la loc" (totul revine exact).
//   node test-seturi.js            (are nevoie de Playwright cu Chromium)
// Ziua „de azi" e fixată (joi, 3 decembrie 2026). Cu SHOTS=dosar, salvează și capturi ale ecranului.
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările seturilor nu au rulat.');process.exit(1);}
var ROOT=__dirname,NOW='2026-12-03T10:00:00',SHOTS=process.env.SHOTS||'';
var pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
function section(t){console.log('\n▸ '+t);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var GYM={sex:'M',age:35,height:178,weight:82,experience:'intermediar',equipment:'gym',hasBara:true,days:4,goal:'masa',morningRoutine:true,name:'Test',emphasis:'echilibrat'};

(async function(){
  var browser=await pw.chromium.launch();
  async function run(lang,mode){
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
      var prog=ProgramGenerator.generateProgram(a.p);
      localStorage.setItem('user_profile',JSON.stringify(a.p));
      localStorage.setItem('custom_program',JSON.stringify(prog));
      localStorage.setItem('onboarding_done','1');
      localStorage.setItem('training_days',JSON.stringify({days:[0,1,2,3,4,5,6]}));
      localStorage.setItem('app_lang',a.lang);localStorage.setItem('app_mode',a.mode);
      localStorage.setItem('ask_rate','0');
    },{p:GYM,lang:lang,mode:mode});
    await page.reload();
    await page.waitForFunction(function(){return typeof sessList==='function'&&sessList().length>0;});
    await page.evaluate(function(){var l=sessList(),i=0;l.forEach(function(e,j){if(e.star&&!i)i=j;});openSession(i);});
    await page.waitForTimeout(300);
    var st=function(){return page.evaluate(function(){
      var e=sessList()[sessionExIdx],d=getEffectiveDateRo();
      var rows=loadStore().rows.filter(function(r){return r.type==='antrenament'&&r.date===d&&r.exercise===e.name;}).sort(function(a,b){return a.set-b.set;});
      return {name:e.name,planned:plannedSets(e,sessionExIdx),eff:effectiveSets(e,sessionExIdx),
        rows:rows.map(function(r){return r.set+':'+r.kg+'x'+r.reps;}),
        rir:loadStore().rows.some(function(r){return r.type==='rir'&&r.date===d&&r.exercise===e.name;}),
        drop:!!document.querySelector('#sesiune-content button[onclick="sessDropSet()"]'),
        txt:document.getElementById('sesiune-content').innerText};
    });};
    async function shot(n){if(SHOTS)await page.screenshot({path:path.join(SHOTS,lang+'-'+mode+'-'+n+'.png')});}
    var en=lang==='en';

    section('['+lang+', '+mode+'] „+ set" și „− set"');
    var s0=await st();
    assert(!s0.drop,'fără set adăugat nu apare „− set"',s0.drop);
    // v162: setul în plus nu se oferă cât mai sunt seturi din plan; apare abia după ultimul, ca alegere
    assert(!(await page.evaluate(function(){return !!document.querySelector('#sesiune-content button[onclick="sessAddSet()"]');})),'cât mai sunt seturi din plan, nu se oferă setul în plus');
    await page.evaluate(function(){sessAddSet();sessAddSet();sessAddSet();});
    var s1=await st();
    assert(s1.eff===s0.planned+3,'trei apăsări pe „+ set" → trei seturi în plus',[s0.planned,s1.eff]);
    assert(s1.drop,'apare „− set"');
    assert(s1.txt.indexOf(en?'Skip the extra set':'Renunț la setul în plus')>=0,'setul adăugat se scoate cu „Renunț la setul în plus"',s1.txt);
    await shot('1-trei-in-plus');
    await page.click('#sesiune-content button[onclick="sessDropSet()"]');
    await page.click('#sesiune-content button[onclick="sessDropSet()"]');
    var s2=await st();
    assert(s2.eff===s0.planned+1,'două apăsări pe „− set" → rămâne unul în plus',s2.eff);
    await page.click('#sesiune-content button[onclick="sessDropSet()"]');
    var s3=await st();
    assert(s3.eff===s0.planned&&!s3.drop,'înapoi la seturile din plan, „− set" dispare',[s3.eff,s3.drop]);
    assert(await page.evaluate(function(){var e=sessList()[sessionExIdx];sessDropSet();return effectiveSets(e,sessionExIdx);})===s0.planned,'„− set" nu scoate seturi din plan');

    section('['+lang+', '+mode+'] seturile salvate nu se scot cu „− set"');
    var N=s0.planned+1;
    await page.evaluate(function(n){
      var e=sessList()[sessionExIdx];sessAddSet();
      for(var i=1;i<=n;i++){setData[e.name][i]={reps:8+i,kg:20+i,savedOnServer:false};saveSet(encKey(e.name),i,sessionExIdx,false);}
    },N);
    await page.waitForTimeout(100);
    await page.evaluate(function(){stopRestTimer();rirPromptEx=null;renderSession(sessionExIdx);});
    var s4=await st();
    assert(s4.rows.length===N,'toate seturile salvate, inclusiv cel în plus',s4.rows);
    assert(!s4.drop,'setul în plus salvat nu se scoate cu „− set"');
    assert(await page.evaluate(function(){return !!document.querySelector('#sesiune-content button[onclick="sessAddSet()"]');}),'după ultimul set se oferă setul în plus');
    assert(s4.txt.indexOf(en?'I want one more set':'Vreau încă un set')>=0&&s4.txt.indexOf(en?'optional, beyond the plan':'opțional, peste plan')>=0,'setul în plus spune că e opțional',s4.txt);
    await shot('2-gata');
    await page.evaluate(function(){addRow({date:getEffectiveDateRo(),day:'JOI',type:'rir',exercise:sessList()[sessionExIdx].name,set:'',reps:'',kg:'',note:'ok'});});

    section('['+lang+', '+mode+'] „Șterg setul" la corectare');
    await page.evaluate(function(){sessPickSet(2);});
    var t=(await st()).txt;
    assert(t.indexOf(en?'Delete set 2':'Șterg setul 2')>=0,'corectarea setului 2 arată „Șterg setul 2"',t);
    await shot('2-corectezi');
    await page.click('#sesiune-content button[onclick="sessDelSet(2)"]');
    var s5=await st();
    var exp=s4.rows.filter(function(r,i){return i!==1;}).map(function(r,i){return (i+1)+r.slice(r.indexOf(':'));});
    assert(JSON.stringify(s5.rows)===JSON.stringify(exp),'setul 2 șters, cele de după coboară cu un loc',[s5.rows,exp]);
    assert(s5.eff===N-1,'un set mai puțin pe ecran (setul șters era în plus)',s5.eff);
    assert(s5.txt.indexOf(en?'Put it back':'Pune-l la loc')>=0,'apare „Pune-l la loc"',s5.txt);
    assert(s5.rir,'„cât de greu" rămâne cât mai sunt seturi');
    await shot('3-sters');
    await page.click('#sesiune-content button[onclick="sessDelSetUndo()"]');
    var s6=await st();
    assert(JSON.stringify(s6.rows)===JSON.stringify(s4.rows),'„Pune-l la loc" readuce seturile exact',[s6.rows,s4.rows]);
    assert(s6.eff===N,'și numărul de seturi',s6.eff);
    var ts=await page.evaluate(function(){var e=sessList()[sessionExIdx],st=loadStore(),bad=0;st.rows.forEach(function(r){if(r.type==='antrenament'&&r.exercise===e.name){var k=rowKey(r);if(st.deleted&&st.deleted[k]&&st.deleted[k]>=r.ts)bad++;}});return bad;});
    assert(ts===0,'rândurile puse la loc sunt mai noi decât urmele ștergerii (sincronizarea nu le scoate)',ts);

    section('['+lang+', '+mode+'] ultimul set șters ia cu el și „cât de greu"');
    for(var i=N;i>=1;i--){await page.evaluate(function(n){sessPickSet(n);sessDelSet(n);},i);}
    var s7=await st();
    assert(s7.rows.length===0,'niciun set rămas',s7.rows);
    assert(!s7.rir,'„cât de greu" de azi a plecat');
    assert(s7.eff===s0.planned,'rămân seturile din plan',s7.eff);
    await page.evaluate(function(){sessDelSetUndo();});
    var s8=await st();
    assert(s8.rows.length===1&&s8.rir,'„Pune-l la loc" readuce setul și „cât de greu"',[s8.rows,s8.rir]);
    await page.evaluate(function(){sessPickSet(1);sessDelSet(1);});
    await page.evaluate(function(){var e=sessList()[sessionExIdx];setData[e.name][1]={reps:10,kg:30,savedOnServer:false};sessSave();});
    await page.waitForTimeout(100);
    await page.evaluate(function(){stopRestTimer();rirPromptEx=null;renderSession(sessionExIdx);});
    var s9=await st();
    assert(s9.txt.indexOf(en?'Put it back':'Pune-l la loc')<0,'după un set salvat, „Pune-l la loc" dispare');
    assert(errors.length===0,'fără erori în pagină',errors);
    await ctx.close();
  }
  await run('ro','light');
  await run('en','dark');
  await browser.close();
  console.log('\n'+pass+' trecute, '+fail+' FAIL');
  process.exit(fail?1:0);
})().catch(function(e){console.error(e);process.exit(1);});
