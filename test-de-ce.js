// Verificările „De ce acesta” / „Față de al tău” (v203, ownerul pe 10 dec 2026: „de ce exercițiul acela, variantele de ce
// sunt mai bune, mai proaste, poate diferă după începător / avansat”) — datele din generator.js și aplicația adevărată
// (index.html) într-un browser fără ecran:
//   • fiecare exercițiu din bibliotecă are ce câștigi (`plus`) și ce dai (`minus`); „cea mai bună” doar unde studiile o arată;
//   • Plan → variantele: o frază cinstită sus, la fiecare variantă ce câștigi și ce dai, „cea mai bună pentru …”, „după ce prinzi tehnica”;
//   • fișa exercițiului tău: „De ce acesta” + care e cea mai bună (o găsești la variante / îți trebuie …);
//   • o variantă atinsă: „Față de <al tău>”: + / − / pentru cine;
//   • programul standard al ownerului, un program de începător cu gantere și bancă, unul fără echipament, unul de sală; ro + en.
//   node test-de-ce.js            (are nevoie de Playwright cu Chromium; SHOTS=dosar salvează și capturi)
var fs=require('fs'),path=require('path');
var G=require('./generator.js');
var ROOT=__dirname,SHOTS=process.env.SHOTS||'';
var pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got).slice(0,900):''));}}
function section(t){console.log('\n▸ '+t);}

section('datele: ce câștigi, ce dai, cea mai bună');
var BEST={db_incline_curl:'biceps',gym_preacher_curl:'biceps',gym_overhead_cablu:'triceps',db_extensii_triceps:'triceps',gym_leg_curl:'spatele coapsei'};
G.EXERCISE_DB.forEach(function(x){
  assert(x.plus&&x.minus,'„'+x.name+'” are ce câștigi și ce dai',x.id);
  assert(!/[.]$/.test(x.plus||'')&&!/[.]$/.test(x.minus||''),'„'+x.name+'”: fără punct la capăt (îl pune ecranul)',[x.plus,x.minus]);
  assert((x.plus||'').length<=60&&(x.minus||'').length<=60,'„'+x.name+'”: propoziții scurte (cel mult 60 de litere)',[x.plus,x.minus]);
  assert((x.best||'')===(BEST[x.id]||''),'„cea mai bună” doar unde studiile o arată: '+x.id,x.best);
});

var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările din aplicație nu au rulat.');console.log('\n══════ REZULTAT: '+pass+' PASS · '+fail+' FAIL ══════');process.exit(fail?1:0);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2',svg:'image/svg+xml'};
var NOW='2026-12-10T10:00:00';
function prof(o){return Object.assign({sex:'M',age:34,height:178,weight:80,experience:'intermediar',equipment:'gym',hasBara:false,days:4,goal:'fit',emphasis:'echilibrat',morningRoutine:false},o||{});}
function gen(o){var r=G.generateProgram(prof(o));r.meta.generatedAt='2026-10-12T08:00:00.000Z';return JSON.parse(JSON.stringify(r));}
var RO_LEFT=/[ăâîșțĂÂÎȘȚ]/;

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
      if(a.prog){
        localStorage.setItem('custom_program',JSON.stringify(a.prog));
        localStorage.setItem('user_profile',JSON.stringify(Object.assign({},a.prog.profile,{bodySet:1})));
        localStorage.setItem('training_days',JSON.stringify({days:a.days,ts:1}));
      }else localStorage.setItem('legacy_program','1');
      localStorage.setItem('program_cycle_start','2026-11-02');
      localStorage.setItem('app_lang',a.lang);localStorage.setItem('ask_rate','0');localStorage.setItem('kp_used','1');
    },{prog:o.prog||null,days:o.days||[0,1,3,4],lang:o.lang});
    await page.reload();
    await page.waitForFunction(function(){return typeof planExSheet==='function'&&typeof exFisaHtml==='function'&&document.readyState==='complete';});
    await page.clock.runFor(900);
    await page.evaluate(function(){showTab('program');});await page.clock.runFor(300);
    page._errors=errors;page._ctx=ctx;
    return page;
  }
  async function txt(page,sel){await page.clock.runFor(400);await page.waitForTimeout(120);return page.evaluate(function(s){var e=document.querySelector(s);return e?e.innerText:'';},sel);}
  async function shot(page,n){if(!SHOTS)return;await page.evaluate(function(){var b=document.getElementById('aziSheetBody');if(b&&b.parentNode)b.parentNode.scrollTop=0;});await page.clock.runFor(300);await page.screenshot({path:path.join(SHOTS,n+'.png')});}
  async function fisa(page,name,dk){await page.evaluate(function(a){closeAziSheet(true);openGuideByName(encodeURIComponent(a.n),a.dk);},{n:name,dk:dk});return txt(page,'#guideModal');}
  function dayOf(p,name){return Object.keys(p.exercises).filter(function(k){return p.exercises[k].list.some(function(e){return e.name===name;});})[0];}
  function noRo(t,what,en){if(en)assert(!RO_LEFT.test(t),'[en] fără text românesc rămas: '+what,(t.match(/[^\n]*[ăâîșțĂÂÎȘȚ][^\n]*/)||[''])[0]);}

  for(var li=0;li<2;li++){
    var lang=['ro','en'][li],en=lang==='en';
    function L(r,e){return en?e:r;}

    section('['+lang+'] programul standard: variantele pentru „Flexii biceps alternante”');
    var page=await open({lang:lang});
    await page.evaluate(function(){planSt.swapAll=true;planExSheet('joi',encKey('Flexii biceps alternante'),1);});
    var sh=await txt(page,'#aziSheet');
    assert(sh.indexOf(L('Diferențele sunt mici: contează mai mult să-l faci des, controlat, până jos.','The differences are small: what matters more is doing it often, with control, all the way down.'))>=0,'sus, fraza cinstită: diferențele sunt mici',sh.slice(0,700));
    assert(sh.indexOf(L('Bicepsul e întins cât lucrează, deci crește mai mult. Ridici mai puțin; nu e bun dacă te doare umărul în față.','The biceps works stretched, so it grows more. You lift less; not good if the front of your shoulder hurts.'))>=0,'bancă înclinată: ce câștigi și ce dai',sh.slice(0,900));
    assert(sh.indexOf(L('Lucrează și antebrațul. Bicepsul lucrează mai puțin.','Works the forearm too. The biceps works less.'))>=0,'hammer curl: ce câștigi și ce dai',sh.slice(0,900));
    var chips=await page.evaluate(function(){return [].slice.call(document.querySelectorAll('#aziSheetBody .rb-opt')).map(function(b){var n=b.querySelector('b');return (n?n.innerText:'')+'|'+[].slice.call(b.querySelectorAll('.rb-chip')).map(function(c){return c.innerText;}).join(',');});});
    var inc=chips.filter(function(c){return /înclinată|Incline/.test(c);})[0]||'',row=chips.filter(function(c){return /palmele spre tine|underhand/i.test(c);})[0]||'';
    assert(inc.indexOf(L('cea mai bună pentru biceps','the best for biceps'))>=0,'bancă înclinată: „cea mai bună pentru biceps”',chips);
    assert(chips.filter(function(c){return /cea mai bună|the best/.test(c);}).length===1,'doar ea are eticheta (ceilalți nu)',chips);
    assert(row.indexOf(L('după ce prinzi tehnica','once you have the technique'))>=0,'ramatul sub masă (nivel 2): „după ce prinzi tehnica”',chips);
    assert(chips.filter(function(c){return /după ce prinzi|once you have/.test(c);}).length===1,'și numai el',chips);
    noRo(sh,'variantele',en);
    await shot(page,lang+'-1-variante');

    section('['+lang+'] o variantă atinsă: „Față de” al tău');
    await page.evaluate(function(){aziSub(null,'ex');planAltView('joi',encKey('Flexii biceps alternante'),'db_incline_curl');});
    sh=await txt(page,'#aziSheet');
    assert(sh.indexOf(L('Față de Flexii biceps alternante','Compared with Alternating biceps curls'))>=0,'rubrica „Față de Flexii biceps alternante”',sh.slice(0,700));
    assert(sh.indexOf('+ '+L('Bicepsul e întins cât lucrează, deci crește mai mult.','The biceps works stretched, so it grows more.'))>=0,'+ ce câștigi',sh.slice(0,700));
    assert(sh.indexOf('− '+L('Ridici mai puțin; nu e bun dacă te doare umărul în față.','You lift less; not good if the front of your shoulder hurts.'))>=0,'− ce dai',sh.slice(0,700));
    assert(sh.indexOf(L('Pentru cine: oricine, de la început.','Who it suits: anyone, from the start.'))>=0,'pentru cine (nivel 1)',sh.slice(0,700));
    assert(sh.indexOf(L('cea mai bună pentru biceps','the best for biceps'))>=0,'eticheta și în fișa ei',sh.slice(0,700));
    assert(!/\((proximal|distal)\)/.test(sh.slice(0,400)),'cipul mușchiului fără „(proximal)”',sh.slice(0,400));
    noRo(sh,'fișa variantei',en);
    await shot(page,lang+'-3-varianta');
    await page.evaluate(function(){aziSub(null,'ex');planAltView('joi',encKey('Flexii biceps alternante'),'bw_row_supinat');});
    sh=await txt(page,'#aziSheet');
    assert(sh.indexOf(L('Pentru cine: după ce ai prins tehnica, nu în primele săptămâni.','Who it suits: once you have the technique, not in your first weeks.'))>=0,'pentru cine (nivel 2)',sh.slice(0,700));

    section('['+lang+'] fișa exercițiului tău: „De ce acesta”');
    var f=await fisa(page,'Flexii biceps alternante','joi');
    assert(f.toUpperCase().indexOf(L('De ce acesta','Why this one').toUpperCase())>=0,'rubrica „De ce acesta”',f.slice(0,500));
    assert(f.indexOf(L('Doar cu gantere, oriunde, ușor de învățat. După studii, cea mai bună pentru biceps: Flexii biceps pe bancă înclinată; o găsești la variante, în Plan.',
      'Just dumbbells, anywhere, easy to learn. According to studies, the best for biceps: Incline bench biceps curls; you will find it among the options, in Plan.'))>=0,'ce câștigi + care e cea mai bună și unde o găsești',f.slice(0,700));
    noRo(f,'fișa exercițiului',en);
    await shot(page,lang+'-2-fisa');
    f=await fisa(page,'Hip thrust cu bara pe bancă plată','vineri');
    assert(f.toUpperCase().indexOf(L('De ce acesta','Why this one').toUpperCase())>=0&&f.indexOf(L('După studii','According to studies'))<0,'unde nu e o variantă mai bună dovedită, nu pomenește niciuna',f.slice(0,600));
    assert(page._errors.length===0,'fără erori în pagină',page._errors);
    await page._ctx.close();

    section('['+lang+'] începător acasă cu gantere și bancă: flexiile pe bancă înclinată sunt deja cele mai bune');
    var pB=gen({sex:'F',age:30,height:165,weight:60,experience:'incepator',equipment:'home_min',days:3});
    // brațele nu mai au exercițiu al lor la formă și sănătate: îl pune omul (Plan → „Adaug un exercițiu”)
    pB.exercises.miercuri.list.push({star:false,name:'Flexii biceps pe bancă înclinată',sets:2,target:'10–15'});
    var dB=dayOf(pB,'Flexii biceps pe bancă înclinată');
    assert(!!dB,'programul are flexiile pe bancă înclinată',Object.keys(pB.exercises));
    page=await open({prog:pB,days:[0,2,4],lang:lang});
    f=await fisa(page,'Flexii biceps pe bancă înclinată',dB);
    assert(f.indexOf(L('Bicepsul e întins cât lucrează, deci crește mai mult. După studii, e cea mai bună pentru biceps.','The biceps works stretched, so it grows more. According to studies, it is the best for biceps.'))>=0,'„De ce acesta”: ce câștigi + e cea mai bună',f.slice(0,700));
    noRo(f,'fișa începătorului',en);
    var lst=await page.evaluate(function(d){planExSheet(d,encKey('Flexii biceps pe bancă înclinată'),1);return document.getElementById('aziSheet').innerText;},dB);
    assert(lst.indexOf(L('după ce prinzi tehnica','once you have the technique'))<0,'începătorul nu primește variante de nivel 2',lst.slice(0,900));
    assert(page._errors.length===0,'fără erori în pagină',page._errors);
    await page._ctx.close();

    section('['+lang+'] fără echipament: cea mai bună cere ce nu ai');
    var pC=gen({experience:'incepator',equipment:'bodyweight',days:3});
    pC.exercises.miercuri.list.push({star:false,name:'Flexii biceps cu prosopul (autorezistență)',sets:2,target:'10–15'});
    var dC=dayOf(pC,'Flexii biceps cu prosopul (autorezistență)');
    assert(!!dC,'programul are flexiile cu prosopul',Object.keys(pC.exercises).map(function(k){return k+': '+pC.exercises[k].list.map(function(e){return e.name;}).join(' | ');}));
    if(dC){
      page=await open({prog:pC,days:[0,2,4],lang:lang});
      f=await fisa(page,'Flexii biceps cu prosopul (autorezistență)',dC);
      assert(f.indexOf(L('După studii, cea mai bună pentru biceps: Flexii biceps pe bancă înclinată; îți trebuie gantere + bancă.','According to studies, the best for biceps: Incline bench biceps curls; you need dumbbells + bench.'))>=0,'spune ce îți trebuie pentru cea mai bună',f.slice(0,700));
      noRo(f,'fișa fără echipament',en);
      assert(page._errors.length===0,'fără erori în pagină',page._errors);
      await page._ctx.close();
    }

    section('['+lang+'] sală, 4 zile: leg curl-ul are și rostul din program, și „cea mai bună”');
    var pD=gen();
    var dD=dayOf(pD,'Leg curl ȘEZÂND la aparat');
    page=await open({prog:pD,lang:lang});
    f=await fisa(page,'Leg curl ȘEZÂND la aparat',dD);
    assert(f.indexOf(L('Spatele coapsei e lucrat în două feluri pe săptămână','The back of the thigh is worked in two ways each week'))>=0,'întâi rostul din program',f.slice(0,700));
    assert(f.indexOf(L('După studii, e cea mai bună pentru spatele coapsei.','According to studies, it is the best for the back of the thigh.'))>=0,'apoi: cea mai bună pentru spatele coapsei',f.slice(0,700));
    noRo(f,'fișa leg curl-ului',en);
    assert(page._errors.length===0,'fără erori în pagină',page._errors);
    await page._ctx.close();
  }
  await browser.close();
  console.log('\n══════ REZULTAT: '+pass+' PASS · '+fail+' FAIL ══════');
  process.exit(fail?1:0);
})();
