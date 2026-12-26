// Verificările obiectivului și ale măsurii de volum (v174) — rulează aplicația adevărată (index.html) într-un browser fără ecran:
//   • prima pornire: patru obiective, „Formă și sănătate” primul; ales → plan cu mâncare de menținere (fără deficit);
//   • Jurnalul, cu alt obiectiv decât „Masă musculară”: „Ce ai lucrat” = împins / tras / picioare cu pragul de 4 seturi,
//     fără banda 10–20 și fără „încă N seturi” la un program făcut întreg;
//   • cu „Masă musculară”: panoul pe mușchi cu banda 10–20, ca înainte;
//   • săptămâna cu o singură zi făcută: spune ce a rămas sub țintă; săptămâna ușoară: nu se judecă;
//   • bilanțul săptămânii urmează aceeași măsură;
//   • programul standard al ownerului: schimbarea obiectivului din Plan schimbă măsura, iar „M-am răzgândit” o întoarce;
//   • greutatea la menținere: scade limpede → „adaugă o gustare”, cu cuvintele menținerii;
//   • v232: ținta de proteină (1,6 g/kg) și la programele făcute înainte; țintele puse de mână rămân;
//   • totul și în engleză.
//   node test-obiectiv.js            (are nevoie de Playwright cu Chromium; SHOTS=dosar salvează și capturi)
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările obiectivului nu au rulat.');process.exit(1);}
var ROOT=__dirname,SHOTS=process.env.SHOTS||'';
var pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got).slice(0,700):''));}}
function section(t){console.log('\n▸ '+t);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var NOW='2026-12-09T10:00:00'; // miercuri; săptămâna trecută = 30.11–6.12.2026

// Programul ownerului (luni, marți, joi, vineri)
var P={
  1:[['Împins gantere bancă înclinată 30–45°',20,8],['Împins gantere deasupra capului (bancă 80–90°)',14,9],['Ridicări laterale cu gantere',6,13],['Fluturări gantere bancă înclinată',8,12],['Extensii triceps cu ganteră',10,12]],
  2:[['Goblet squat',24,10],['Sumo squat cu ganteră',24,11],['Îndreptări românești cu gantere',22,10],['Step-back lunges',10,8],['Ridicări pe vârfuri',0,18]],
  4:[['Bent-over row cu bara',40,9],['Pullover cu ganteră pe bancă plată',14,11],['Reverse fly cu gantere',6,13],['Flexii biceps alternante',10,11]],
  5:[['Hip thrust cu bara pe bancă plată',60,10],['Împins gantere bancă orizontală 0°',20,9],['Ramat un braț sprijinit pe bancă',18,10],['Abdomene cu greutate',8,15]]
};
var DN=['DUMINICĂ','LUNI','MARȚI','MIERCURI','JOI','VINERI','SÂMBĂTĂ'];
function ro(d){return ('0'+d.getDate()).slice(-2)+'.'+('0'+(d.getMonth()+1)).slice(-2)+'.'+d.getFullYear();}
function ownerRows(now){
  var rows=[],t=new Date(now);t.setHours(0,0,0,0);
  for(var w=3;w>=0;w--)Object.keys(P).forEach(function(k){
    var d=new Date(t);d.setDate(d.getDate()-((t.getDay()+6)%7)-7*w+(+k-1));
    if(d>=t)return;
    P[k].forEach(function(x){for(var s=1;s<=3;s++)rows.push({type:'antrenament',date:ro(d),day:DN[d.getDay()],exercise:x[0],set:s,reps:x[2],kg:x[1],note:'',ts:d.getTime()});});
  });
  return rows;
}

(async function(){
  var browser=await pw.chromium.launch();
  async function ctxPage(now){
    var ctx=await browser.newContext({viewport:{width:375,height:740},locale:'ro-RO',deviceScaleFactor:SHOTS?2:1});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage(),errors=[];
    page.on('pageerror',function(e){errors.push(e.message);});
    page.on('dialog',function(d){d.dismiss().catch(function(){});});
    await page.clock.install({time:new Date(now)});
    await page.goto('http://app.local/index.html');
    page._errors=errors;page._ctx=ctx;
    return page;
  }
  async function ready(page){await page.waitForFunction(function(){return typeof renderVolumePanel==='function'&&typeof obOpen==='function'&&document.readyState==='complete';});await page.clock.runFor(900);}
  async function reload(page){await page.reload();await ready(page);}
  // Aplicația se reîncarcă singură (plan nou, „M-am răzgândit”): așteptăm chiar pagina nouă, altfel următoarea
  // reîncărcare a testului pornește peste ea și pagina rămâne blocată.
  async function reloads(page,fn){
    await page.evaluate(function(){window._veche=1;});
    await page.evaluate(fn).catch(function(){});
    for(var i=0;i<100;i++){
      if(await page.evaluate(function(){return !window._veche&&document.readyState==='complete';}).catch(function(){return false;}))break;
      await page.waitForTimeout(100);
    }
    await ready(page);
  }
  async function txt(page,sel){await page.clock.runFor(400);await page.waitForTimeout(120);return page.evaluate(function(s){var e=document.querySelector(s);if(!e)return '';/* v196: explicațiile din panoul săptămânii stau sub „De ce așa?”; le deschidem ca să le citim */[].forEach.call(e.querySelectorAll('details'),function(d){d.open=true;});return e.innerText;},sel);}
  async function shot(page,n,sel){
    if(!SHOTS)return;
    await page.clock.runFor(900);await page.waitForTimeout(150);
    if(sel){var el=await page.$(sel);if(el){await el.scrollIntoViewIfNeeded();await page.clock.runFor(300);await page.waitForTimeout(100);}}
    await page.screenshot({path:path.join(SHOTS,n+'.png')});
  }
  // Om nou, trecut prin întrebările de la început. goal: ce alege; întoarce pagina după reîncărcarea de la final.
  async function newPerson(lang,goal,gear,exp){
    var page=await ctxPage(NOW);
    await page.evaluate(function(l){localStorage.clear();localStorage.setItem('app_lang',l);localStorage.setItem('kp_used','1');},lang);
    await reload(page);
    return page;
  }
  async function finishStart(page,goal,gear,exp){
    await page.evaluate(function(a){obSet('goal',a.goal);obSet('gear',a.gear);if(a.gear==='home_min'){obNext();obKit('gantere');obKit('banca');obNext();}obNext();obNext();obSet('exp',a.exp);obNext();},{goal:goal,gear:gear,exp:exp});
    await page.clock.runFor(300);
    await page.evaluate(function(){obSet('time',0);});
    await page.clock.runFor(300);
  }
  // Scrie în jurnal antrenamentele programului de acum pentru săptămâna care începe luni = mondayISO.
  // only = doar zilele astea (0 = luni); half = jumătate din seturi, marcate ca săptămână ușoară
  async function fillWeek(page,mondayISO,only,half){
    await page.evaluate(function(a){
      var DNs=['DUMINICĂ','LUNI','MARȚI','MIERCURI','JOI','VINERI','SÂMBĂTĂ'],st=loadStore(),p=a.mon.split('-'),n=0;
      for(var i=0;i<7;i++){
        var sc=schedule[i];if(!sc||!isTrainingExDay(sc.exDay))continue;
        if(a.only&&a.only.indexOf(i)<0)continue;
        var d=new Date(+p[0],+p[1]-1,+p[2]+i,18,0,0),dr=('0'+d.getDate()).slice(-2)+'.'+('0'+(d.getMonth()+1)).slice(-2)+'.'+d.getFullYear();
        exercises[sc.exDay].list.forEach(function(e){
          var sets=a.half?Coach.deloadSets(e.sets):e.sets;
          for(var s=1;s<=sets;s++){var r={type:'antrenament',date:dr,day:DNs[d.getDay()],exercise:e.name,set:s,reps:10,kg:isBodyweightEx(e.name)?0:10,note:'',ts:d.getTime()+s*1000,sts:d.getTime()+s*1000};if(a.half)r.dl=1;st.rows.push(r);n++;}
        });
      }
      saveStore(st);return n;
    },{mon:mondayISO,only:only||null,half:!!half});
  }
  async function panel(page,off){
    await page.evaluate(function(o){showTab('istoric');currentWeekOffset=0;if(o)changeWeek(o);else renderVolumePanel();},off||0);
    return txt(page,'#volumePanel');
  }

  for(var li=0;li<2;li++){
    var lang=['ro','en'][li],en=lang==='en',L=function(r,e){return en?e:r;};

    // ───────────────────────────────────────────────────────────
    section('['+lang+'] prima pornire: patru obiective, „Formă și sănătate” primul');
    var page=await newPerson(lang);
    var shown=await page.evaluate(function(){return document.getElementById('onboarding').classList.contains('show');});
    assert(shown,'omul nou vede întrebările de la început');
    await page.evaluate(function(){obNext();});
    var q=await txt(page,'#wizardContent');
    var names=await page.evaluate(function(){return Array.prototype.map.call(document.querySelectorAll('#wizardContent .rb-opt b'),function(b){return b.textContent;});});
    assert(names.length===4,'patru alegeri',names);
    assert(names[0]===L('Formă și sănătate','Fitness and health'),'prima e „Formă și sănătate”',names);
    assert(names.indexOf(L('Masă musculară','Muscle gain'))>=0&&names.indexOf(L('Scădere în greutate','Fat loss'))>=0&&names.indexOf(L('Tonifiere','Toning'))>=0,'celelalte trei au rămas',names);
    assert(q.indexOf(L('rămâi în formă, la greutatea de acum','stay in shape, at your current weight'))>=0,'cu explicația ei',q);
    assert(q.indexOf(L('Nu ești sigur? Alege Formă și sănătate.','Not sure? Pick Fitness and health.'))>=0,'cine nu e sigur e trimis spre ea',q);
    var fits=await page.evaluate(function(){var b=document.querySelector('#wizardContent .rb-pnote');return b?b.getBoundingClientRect().bottom<=window.innerHeight:false;});
    assert(fits,'cele patru alegeri și nota încap pe ecran fără derulare (375 × 740)');
    await shot(page,lang+'-1-prima-pornire');
    await finishStart(page,'fit','gym','incepator');
    var done=await txt(page,'#wizardContent');
    assert(done.indexOf(L('Gata. Formă și sănătate, 3 zile pe săptămână','Done. Fitness and health, 3 days a week'))>=0,'„Planul tău” spune obiectivul ales',done.slice(0,300));
    await shot(page,lang+'-2-planul-tau');
    await reloads(page,function(){obDone();});
    var st=await page.evaluate(function(){var c=JSON.parse(localStorage.getItem('custom_program')),p=JSON.parse(localStorage.getItem('user_profile'));
      return {goal:c.meta.goal,pg:p.goal,kcal:c.nutrition.kcal,tdee:c.nutrition.tdee,prot:c.nutrition.protein,w:p.weight,ng:nutGoal(),mode:volMeasure().mode,days:Object.keys(c.exercises).filter(function(k){return (c.exercises[k].list||[]).some(function(e){return e.star;});}).length};});
    assert(st.goal==='fit'&&st.pg==='fit'&&st.ng==='fit','obiectivul e ținut minte în plan și în profil',st);
    assert(Math.abs(st.kcal-st.tdee)<=5,'mâncare de menținere: caloriile = consumul, fără deficit',st);
    assert(st.prot===Math.round(st.w*1.6),'proteină 1,6 g pe kilogram',st);
    assert(st.mode==='health'&&st.days===3,'măsura de sănătate, trei zile de antrenament',st);

    section('['+lang+'] Nutriția și Planul vorbesc despre obiectivul ales');
    // datele de corp se cer o dată, în Nutriție: le punem ca omul care le-a completat
    await page.evaluate(function(){var p=JSON.parse(localStorage.getItem('user_profile'));p.sex='F';p.age=41;p.height=166;p.weight=64;p.bodySet=1;localStorage.setItem('user_profile',JSON.stringify(p));
      var c=JSON.parse(localStorage.getItem('custom_program'));c.nutrition=ProgramGenerator.calcNutrition({sex:'F',age:41,height:166,weight:64,days:3,goal:'fit'});localStorage.setItem('custom_program',JSON.stringify(c));});
    await reload(page);
    await page.evaluate(function(){showTab('nutritie');initNutritie();});
    var nut=await txt(page,'#nut-content');
    assert(nut.toLowerCase().indexOf(L('pentru formă și sănătate','for fitness and health'))>=0,'Nutriția: „pentru formă și sănătate”',nut.slice(0,300));
    await page.evaluate(function(){nutWhySheet();});
    var why=await txt(page,'#aziSheet');
    assert(why.indexOf(L('Pentru formă și sănătate, proteina contează cel mai mult','For fitness and health, protein matters most'))>=0,'„De ce așa?” spune obiectivul',why.slice(0,300));
    assert(/1[,.]6 g/.test(why),'și cifra de 1,6 g pe kilogram',why.slice(0,300));
    await page.evaluate(function(){closeAziSheet(true);localStorage.setItem('adv_mode','1');nutGo('vechi');});
    var old=await txt(page,'#tab-nutritie');
    assert(old.indexOf(L('Mănânci cam cât consumi.','You eat about what you burn.'))>=0,'cifrele pe larg: principiul menținerii',old.slice(0,1200));
    assert(!/Cântărește mâncarea|Weigh your food|fereastra de fasting|fasting window|Deficit/.test(old),'fără regulile de slăbit: cântăritul mâncării, postul, deficitul',old.slice(0,1500));
    if(en)assert(!/[ăâîșț]/i.test(old),'în engleză cifrele pe larg nu au text românesc',old.split('\n').filter(function(l){return /[ăâîșț]/i.test(l);}));
    await page.evaluate(function(){localStorage.removeItem('adv_mode');nutGo('main');});
    await page.evaluate(function(){showTab('program');initProgram();planGoalSheet();});
    var gs=await txt(page,'#aziSheet');
    assert(gs.indexOf(L('Formă și sănătate','Fitness and health'))>=0&&gs.indexOf(L('la tonifiere și, mai ales, la masă musculară faci mai multe seturi, deci îl refac','need more sets, so I rebuild it'))>=0,'foaia obiectivului din Plan: patru alegeri și nota despre seturi',gs);
    var on=await page.evaluate(function(){var b=document.querySelector('#aziSheet .rb-opt[aria-pressed="true"] b');return b?b.textContent:'';});
    assert(on===L('Formă și sănătate','Fitness and health'),'e bifată alegerea de acum',on);
    await shot(page,lang+'-3-plan-obiectiv');
    await page.evaluate(function(){closeAziSheet(true);});

    // ───────────────────────────────────────────────────────────
    section('['+lang+'] Jurnalul, „Formă și sănătate”: săptămâna trecută făcută întreagă');
    await fillWeek(page,'2026-11-30');await reload(page);
    var pn=await panel(page,-1);
    assert(pn.indexOf(L('Ce ai lucrat','What you trained'))>=0,'panoul se numește „Ce ai lucrat”',pn.slice(0,200));
    var rows=await page.evaluate(function(){return Array.prototype.map.call(document.querySelectorAll('#volumePanel .vol-row'),function(r){var n=r.querySelector('.vol-name'),s=r.querySelector('.vol-status');return n.textContent+'|'+(s?s.textContent:'');});});
    assert(rows.slice(0,3).join(';')===L('Împins|destul;Tras|destul;Picioare|destul','Push|covered;Pull|covered;Legs|covered'),'trei rânduri: împins, tras, picioare, toate „destul”',rows);
    assert(rows.length<=4,'fără cele nouă rânduri pe mușchi (modul avansat e oprit)',rows);
    assert(!/10–20|sub țintă|below target|Încă|more sets? of/i.test(pn),'fără banda 10–20, fără „sub țintă”, fără „încă N seturi”',pn);
    assert(pn.indexOf(L('Pentru sănătate și formă, e destul.','For health and fitness, that is enough.'))>=0,'vorba: e destul',pn);
    assert(pn.indexOf(L('OMS 2020','WHO 2020'))>=0&&pn.indexOf('Iversen 2021')>=0,'nota spune de unde vine măsura',pn);
    assert(!/Tras \/ împins|Pull \/ push/.test(pn),'raportul tras / împins nu apare cât e în regulă (cifrele lui nu numără brațele)',pn);
    // la „acoperit” se numără doar exercițiile mari; cele mici se văd într-un rând al lor
    var bg=await page.evaluate(function(){
      var d=buildWeeklyVolume(-1),big=0,small=0,all=0;
      getRowsForWeek(-1).forEach(function(r){if(r.type!=='antrenament')return;var f=volFamilyOf(r.exercise);if(!f||f==='core')return;all++;var x=exDbOf(r.exercise);if(x&&!x.compound)small++;else big++;});
      return {fam:d.fam.done,big:big,small:small,all:all};
    });
    assert(bg.small>0&&bg.fam.small===bg.small&&bg.fam.push+bg.fam.pull+bg.fam.legs===bg.big,'cele trei rânduri numără doar exercițiile mari; cele mici stau separat',bg);
    assert(new RegExp(L('Exerciții mici: '+bg.small+' (de )?seturi','Small exercises: '+bg.small+' sets')).test(pn)&&pn.indexOf(L('Exercițiile mici lucrează un singur mușchi, cum sunt cele pentru brațe, umeri sau gambe. Ajută, dar nu intră în cele trei rânduri de sus.','Small exercises work a single muscle, such as those for arms, shoulders or calves. They help, but do not count in the three rows above.'))>=0,'panoul spune câte seturi sunt la exerciții mici și (la „De ce așa?”) că nu intră în țintă',pn);
    assert(pn.indexOf(L('Se numără exercițiile mari, cele care lucrează mai mulți mușchi odată','Only the big exercises count, the ones that work several muscles at once'))>=0,'nota explică ce se numără',pn);
    if(en)assert(!/[ăâîșț]/i.test(pn),'în engleză panoul nu are text românesc',pn);
    await shot(page,lang+'-4-jurnal-sanatate','#volumePanel');
    // doar exerciții mici la picioare și la tras (gambe, biceps): nu acoperă picioarele și trasul
    var onlySmall=await page.evaluate(function(){
      var st=loadStore(),keep=st.rows.slice();
      st.rows=st.rows.filter(function(r){if(r.type!=='antrenament')return true;var f=volFamilyOf(r.exercise);if(f!=='legs'&&f!=='pull')return true;var x=exDbOf(r.exercise);return !!(x&&!x.compound);});
      saveStore(st);var d=buildWeeklyVolume(-1),v=Analytics.healthVolumeVerdict({done:d.fam.done,sessions:d.sessions});
      st.rows=keep;saveStore(st);return {v:v,fam:d.fam.done};
    });
    assert(onlySmall.v.kind==='low'&&onlySmall.fam.legs===0&&onlySmall.fam.pull===0&&onlySmall.fam.small>0,'doar gambe și biceps: picioarele și trasul rămân „sub țintă”',onlySmall);
    var ex=await page.evaluate(function(){return buildVolumePerGroup(-1);});
    assert(/Măsura: sănătate și formă \(obiectiv: formă și sănătate\)/.test(ex)&&/Împins: \d+ sets \[acoperit ✓\]/.test(ex)&&/Zile de forță: 3/.test(ex),'exportul spune măsura, familiile și zilele de forță',ex);
    assert(!/SUB banda|ÎN banda|PESTE banda/.test(ex),'exportul nu mai judecă mușchii după banda 10–20',ex);
    await page.evaluate(function(){showTab('program');planGo('ex');planWhySheet();});
    var gh=await txt(page,'#aziSheetBody');
    assert(gh.indexOf(L('Cât e destul','How much is enough'))>=0&&gh.indexOf(L('cam 6 pe săptămână la fiecare mușchi mare, la tonifiere 8, la masă musculară 10','about 6 a week per big muscle, for toning 8, for muscle growth 10'))>=0,'„Cum e făcut programul”: „Cât e destul”, cu țintele după obiectiv',gh.slice(0,900));
    assert(!/Programul tău e calibrat în acest interval/.test(gh),'ghidul nu mai spune că programul e calibrat pe 10–20',gh.slice(0,900));
    await page.evaluate(function(){closeAziSheet(true);showTab('istoric');showWeeklyDigest(-1);});
    var dg=await txt(page,'#digestBody');
    assert(dg.indexOf(L('Grupe sub țintă','Groups below target'))>=0&&/(niciuna|none)/i.test(dg),'bilanțul: nicio grupă sub țintă',dg.slice(-500));
    assert(!/Pune 2–4 seturi|Add 2–4 extra sets/.test(dg),'bilanțul nu mai cere seturi în plus',dg.slice(-300));
    await page.evaluate(function(){closeDigest();});

    section('['+lang+'] modul avansat: mușchii unul câte unul, fără țintă');
    await page.evaluate(function(){localStorage.setItem('adv_mode','1');});
    pn=await panel(page,-1);
    assert(pn.indexOf(L('Pe mușchi','Per muscle'))>=0&&pn.indexOf(L('fără țintă','no target'))>=0,'apare „Pe mușchi · fără țintă”',pn);
    var chips=await page.evaluate(function(){return document.querySelectorAll('#volumePanel .vol-status').length;});
    assert(chips===3,'etichete doar pe cele trei familii',chips);
    await page.evaluate(function(){localStorage.removeItem('adv_mode');});

    section('['+lang+'] același jurnal, obiectivul „Masă musculară”: banda 10–20 pe mușchi');
    await page.evaluate(function(){showTab('program');initProgram();planSetGoal('masa');});
    await page.waitForTimeout(200);await ready(page);
    var g2=await page.evaluate(function(){return {g:nutGoal(),mode:volMeasure().mode};});
    assert(g2.g==='masa'&&g2.mode==='growth','obiectivul schimbat din Plan schimbă măsura',g2);
    pn=await panel(page,-1);
    assert(pn.indexOf(L('Seturi pe mușchi','Sets per muscle'))>=0&&/\n0\n8\n20\n/.test(pn),'panoul pe mușchi, cu ținta planului (8 cât ești la început) și 20',pn.slice(0,200));
    assert(pn.indexOf(L('destul','covered'))>=0&&pn.indexOf(L('Mușchii mari au destule seturi ca să crească.','The big muscles have enough sets to grow.'))>=0,'între prag și țintă e „destul”: planul făcut întreg nu e certat',pn);
    // un mușchi cu prea puțin: fără împins, pieptul rămâne în urmă și vorba spune cât lipsește
    var keepS=await page.evaluate(function(){var k=localStorage.getItem('fitness_jurnal_v1'),st=loadStore(),n=0;st.rows=st.rows.filter(function(r){return !(r.type==='antrenament'&&/^Împins gantere bancă/.test(r.exercise)&&n++>1);});saveStore(st);return k;});
    pn=await panel(page,-1);
    assert(pn.indexOf(L('cam puțin','a bit low'))>=0,'mușchiul cu prea puține seturi: „cam puțin”',pn);
    assert(new RegExp(L('Încă \\d+ seturi de|Încă un set de','\\d+ more sets of|One more set of')).test(pn)&&pn.indexOf(L('ar fi de ajuns.','would be enough.'))>=0,'și vorba cere seturile care lipsesc până la țintă',pn);
    await page.evaluate(function(k){localStorage.setItem('fitness_jurnal_v1',k);location.reload();},keepS);await page.waitForTimeout(300);await ready(page);pn=await panel(page,-1);
    assert(pn.indexOf(L('Tras / împins:','Pull / push:'))>=0,'raportul tras / împins rămâne aici',pn);
    ex=await page.evaluate(function(){return buildVolumePerGroup(-1);});
    assert(/LA țintă/.test(ex)&&/destul, sub țintă \(8\)/.test(ex)&&!/Măsura: sănătate/.test(ex),'exportul: aceleași ținte ca panoul',ex);
    assert(pn.indexOf(L('Măsura asta e pentru obiectivul „Masă musculară”','This measure is for the “Muscle gain” goal'))>=0,'și spune pentru ce obiectiv e măsura',pn.slice(-400));
    if(en)assert(!/[ăâîșț]/i.test(pn),'în engleză panoul nu are text românesc',pn);
    await shot(page,lang+'-5-jurnal-masa','#volumePanel');
    await reloads(page,function(){showTab('program');initProgram();planUndo();});
    g2=await page.evaluate(function(){return {g:nutGoal(),mode:volMeasure().mode};});
    assert(g2.g==='fit'&&g2.mode==='health','„M-am răzgândit” întoarce obiectivul și măsura',g2);
    assert(page._errors.length===0,'fără erori în pagină',page._errors);
    await page._ctx.close();

    // ───────────────────────────────────────────────────────────
    section('['+lang+'] o săptămână cu o singură zi făcută');
    page=await newPerson(lang);await page.evaluate(function(){obNext();});
    await finishStart(page,'recomp','home_min','incepator');
    await reloads(page,function(){obDone();});
    await fillWeek(page,'2026-11-30',[0]);await reload(page);
    pn=await panel(page,-1);
    var low=await page.evaluate(function(){var d=buildWeeklyVolume(-1);return {v:Analytics.healthVolumeVerdict({done:d.fam.done,proj:d.fam.proj,sessions:d.sessions}),fam:d.fam.done,ses:d.sessions};});
    assert(low.v.kind==='low'&&low.ses===1,'o singură zi: ceva rămâne sub prag',low);
    assert(pn.indexOf(L('sub țintă','below target'))>=0,'rândul spune „sub țintă”',pn);
    assert(new RegExp(L('a avut \\d din 4 seturi, cât e ținta pe săptămână pentru sănătate și formă','had \\d of the 4 sets that make the weekly target for health and fitness')).test(pn),'vorba spune cât a avut din cele 4 seturi',pn);
    assert(!/Încă|more sets? of/i.test(pn),'la o săptămână încheiată nu cere seturi în plus',pn);
    if(en)assert(!/[ăâîșț]/i.test(pn),'în engleză panoul nu are text românesc',pn);
    await shot(page,lang+'-6-jurnal-o-zi','#volumePanel');
    await page.evaluate(function(){showWeeklyDigest(-1);});
    dg=await txt(page,'#digestBody');
    assert(dg.indexOf(L('Grupe sub țintă','Groups below target'))>=0&&dg.indexOf(L(low.v.fam==='push'?'Împins':(low.v.fam==='pull'?'Tras':'Picioare'),low.v.fam==='push'?'Push':(low.v.fam==='pull'?'Pull':'Legs')))>=0,'bilanțul numește familia rămasă în urmă',dg.slice(-500));
    await page.evaluate(function(){closeDigest();});

    section('['+lang+'] bilanțul: toate zilele făcute, dar fără împins');
    await page.evaluate(function(){var st=loadStore();st.rows=st.rows.filter(function(r){return r.type!=='antrenament';});saveStore(st);});
    await fillWeek(page,'2026-11-30');
    await page.evaluate(function(){var st=loadStore();st.rows=st.rows.filter(function(r){return r.type!=='antrenament'||volFamilyOf(r.exercise)!=='push';});saveStore(st);});
    await reload(page);
    await page.evaluate(function(){showTab('istoric');showWeeklyDigest(-1);});
    dg=await txt(page,'#digestBody');
    assert(dg.indexOf(L('Fă cel puțin 4 seturi de împins sau flotări.','Do at least 4 sets of presses or push-ups.'))>=0,'bilanțul: „fă cel puțin 4 seturi de împins”, nu „2–4 seturi în plus”',dg.slice(-400));
    if(en)assert(!/[ăâîșț]/i.test(dg.slice(dg.indexOf('Groups below target'))),'în engleză bilanțul nu are text românesc',dg.slice(-400));
    await page.evaluate(function(){closeDigest();});
    pn=await panel(page,-1);
    assert(pn.indexOf(L('a avut 0 din 4 seturi','had 0 of the 4 sets'))>=0,'panoul: împinsul a avut 0 din 4',pn);
    await page.evaluate(function(){var st=loadStore();st.rows=st.rows.filter(function(r){return r.type!=='antrenament';});saveStore(st);});
    await fillWeek(page,'2026-11-30',[0]);

    section('['+lang+'] săptămâna în curs: proiecția');
    await fillWeek(page,'2026-12-07',[0]);await reload(page);
    pn=await panel(page,0);
    assert(pn.indexOf(L('săptămâna în curs','current week'))>=0&&pn.indexOf(L('până duminică: destul','by Sunday: covered'))>=0,'în curs: „destul” până duminică, cu ce mai e programat',pn);
    assert(pn.indexOf(L('ajung fiecare la cel puțin 4 seturi','each reach at least 4 sets'))>=0,'vorba: cu ce mai ai programat, ajungi',pn);
    if(en)assert(!/[ăâîșț]/i.test(pn),'în engleză panoul nu are text românesc',pn);

    section('['+lang+'] săptămâna ușoară nu se judecă');
    await page.evaluate(function(){var st=loadStore();st.rows=st.rows.filter(function(r){return r.type!=='antrenament';});saveStore(st);});
    await fillWeek(page,'2026-11-30',null,true);await reload(page);
    pn=await panel(page,-1);
    chips=await page.evaluate(function(){return document.querySelectorAll('#volumePanel .vol-status').length;});
    assert(chips===0,'fără etichete pe rânduri',chips);
    assert(pn.indexOf(L('Săptămâna ușoară: jumătate din seturi, așa e planul.','Easy week: half the sets, as planned.'))>=0,'vorba: săptămâna ușoară, nu socotesc seturile',pn);
    await page.evaluate(function(){showWeeklyDigest(-1);});
    dg=await txt(page,'#digestBody');
    assert(/(Grupe sub țintă|Groups below target)\s*(niciuna|none)/i.test(dg.replace(/\n/g,' ')),'bilanțul: nicio grupă sub țintă în săptămâna ușoară',dg.slice(-500));
    assert(page._errors.length===0,'fără erori în pagină',page._errors);
    await page._ctx.close();

    // ───────────────────────────────────────────────────────────
    section('['+lang+'] programul standard al ownerului');
    page=await ctxPage(NOW);
    await page.evaluate(function(a){
      localStorage.clear();
      localStorage.setItem('fitness_jurnal_v1',JSON.stringify({version:1,rows:a.rows}));
      localStorage.setItem('legacy_program','1');localStorage.setItem('onboarding_done','1');
      localStorage.setItem('program_cycle_start','2026-11-16');localStorage.setItem('cycles_completed','2');localStorage.setItem('first_cycle_done','2026-06-01');
      localStorage.setItem('app_lang',a.lang);localStorage.setItem('ask_rate','0');localStorage.setItem('kp_used','1');
    },{rows:ownerRows(NOW),lang:lang});
    await reload(page);
    var o1=await page.evaluate(function(){return {custom:isCustomProgram,g:nutGoal(),mode:volMeasure().mode,ex:Object.keys(exercises).length};});
    assert(!o1.custom&&o1.g==='recomp'&&o1.mode==='health','programul standard: fără obiectiv ales = tonifiere, măsura de sănătate',o1);
    pn=await panel(page,-1);
    assert(pn.indexOf(L('Ce ai lucrat','What you trained'))>=0&&!/sub țintă|below target/.test(pn),'programul ownerului, făcut întreg: tot acoperit',pn);
    await shot(page,lang+'-7-owner-sanatate','#volumePanel');
    await page.evaluate(function(){showTab('program');initProgram();planGoalSheet();});
    gs=await txt(page,'#aziSheet');
    assert(gs.indexOf(L('Antrenamentele rămân aceleași.','The workouts stay the same.'))>=0,'foaia spune că antrenamentele rămân',gs);
    await page.evaluate(function(){planSetGoal('masa');});
    await page.clock.runFor(500);
    var o2=await page.evaluate(function(){var p=JSON.parse(localStorage.getItem('user_profile')||'{}');return {g:nutGoal(),mode:volMeasure().mode,picked:p.goalPicked,legacy:localStorage.getItem('legacy_program'),custom:!!localStorage.getItem('custom_program'),ex:Object.keys(exercises).length};});
    assert(o2.g==='masa'&&o2.mode==='growth'&&o2.picked===true,'„Masă musculară” ales din Plan: măsura pe mușchi',o2);
    assert(o2.legacy==='1'&&!o2.custom&&o2.ex===o1.ex,'programul standard rămâne neatins',o2);
    pn=await panel(page,-1);
    assert(pn.indexOf(L('Seturi pe mușchi','Sets per muscle'))>=0&&/\n0\n10\n20\n/.test(pn),'panoul pe mușchi, cu ținta 10–20',pn.slice(0,200));
    await page.evaluate(function(){showTab('program');initProgram();planSetGoal('fit');});
    await page.clock.runFor(500);
    var say=await txt(page,'#tab-program');
    assert(say.indexOf(L('Obiectiv nou: formă și sănătate.','New goal: fitness and health.'))>=0,'antrenorul confirmă obiectivul nou',say.slice(0,400));
    o2=await page.evaluate(function(){return {g:nutGoal(),mode:volMeasure().mode};});
    assert(o2.g==='fit'&&o2.mode==='health','„Formă și sănătate” pe programul standard: măsura de sănătate',o2);
    await reloads(page,function(){planUndo();});
    o2=await page.evaluate(function(){return {g:nutGoal()};});
    assert(o2.g==='masa','„M-am răzgândit” întoarce alegerea dinainte',o2);
    assert(page._errors.length===0,'fără erori în pagină',page._errors);
    await page._ctx.close();

    // ───────────────────────────────────────────────────────────
    section('['+lang+'] greutatea la menținere');
    page=await newPerson(lang);await page.evaluate(function(){obNext();});
    await finishStart(page,'fit','gym','incepator');
    await reloads(page,function(){obDone();});
    async function weights(perDay){
      await page.evaluate(function(pd){
        var st=loadStore();st.rows=st.rows.filter(function(r){return r.type!=='masuratoare';});
        for(var i=0;i<9;i++){var d=new Date(2026,11,9-24+i*3),dr=('0'+d.getDate()).slice(-2)+'.'+('0'+(d.getMonth()+1)).slice(-2)+'.'+d.getFullYear();
          st.rows.push({type:'masuratoare',date:dr,weight:Math.round((80+pd*i*3)*10)/10,ts:d.getTime()});}
        saveStore(st);
        var p=JSON.parse(localStorage.getItem('user_profile'));p.sex='M';p.age=38;p.height=178;p.weight=80;p.bodySet=1;localStorage.setItem('user_profile',JSON.stringify(p));
        localStorage.removeItem('kcal_advice_until');localStorage.removeItem('kcal_advice_last');
      },perDay);
      await reload(page);
      return page.evaluate(function(){var v=nutVerdict();return v?{t:I18N.T(v.t),ask:v.ask}:null;});
    }
    var wv=await weights(-0.07);
    assert(wv&&wv.ask==='more'&&wv.t.indexOf(L('Ca să rămâi la greutatea de acum, adaugă o gustare pe zi.','To stay at your current weight, add one snack a day.'))>=0,'scazi limpede: „ca să rămâi la greutatea de acum, adaugă o gustare”',wv);
    await page.evaluate(function(){showTab('nutritie');initNutritie();});
    await shot(page,lang+'-8-nutritie-mentinere');
    wv=await weights(0.06);
    assert(wv&&wv.ask==='less'&&wv.t.indexOf(L('Ca să rămâi la greutatea de acum, renunță la o gustare pe zi.','To stay at your current weight, drop one snack a day.'))>=0,'urci limpede: „scoate o gustare”',wv);
    wv=await weights(-0.01);
    assert(wv&&wv.ask===null&&wv.t.indexOf(L('Pentru ce ți-ai propus, e în regulă.',"For what you set out to do, that's fine."))>=0,'aproape pe loc: e în regulă, nu propun nimic',wv);

    section('['+lang+'] v232: programul făcut înainte primește ținta de proteină de acum');
    await page.evaluate(function(){
      var c=JSON.parse(localStorage.getItem('custom_program')),n=c.nutrition,st=loadStore();
      c.meta.goal='slabit';delete n.protKg;n.kcal=1900;n.protein=172;n.fat=70;n.carbs=146;n.principles[1]='Proteine la fiecare masă — 2.2 g/kg corp = 172 g/zi.';
      c.checklist.forEach(function(x){if(x.id==='proteine')x.lbl='172g proteine';});
      localStorage.setItem('custom_program',JSON.stringify(c));
      var p=JSON.parse(localStorage.getItem('user_profile'));p.goal='slabit';p.sex='M';p.age=30;p.height=178;p.weight=78;p.bodySet=1;localStorage.setItem('user_profile',JSON.stringify(p));
      st.rows=st.rows.filter(function(r){return r.type!=='masuratoare';});saveStore(st);localStorage.removeItem('nutrition_targets');
    });
    await reload(page);
    var prot=function(){return page.evaluate(function(){var n=nutNums(),c=checkItems.filter(function(x){return x.id==='proteine';})[0];return {p:n.prot,k:n.kmin,por:n.por,c:c&&c.lbl,sum:n.prot*4+n.carb*4+n.fat*9};});};
    var pr=await prot();
    assert(pr.p===125&&pr.por===4&&pr.k===1900&&Math.abs(pr.sum-1900)<=10&&/125/.test(pr.c),'78 kg la slăbit: 125 g, 4 porții, aceleași calorii',pr);
    await page.evaluate(function(){showTab('nutritie');initNutritie();});
    assert(new RegExp(L('4 porții','4 portions')).test(await txt(page,'#nut-content')),'Nutriția arată 4 porții');
    await shot(page,lang+'-9-proteina');
    await page.evaluate(function(){nutWhySheet();});
    why=await txt(page,'#aziSheet');
    assert(/1[,.]6 g.*125 g/.test(why)&&why.indexOf(L('Mai multă proteină de atât nu mai aduce mușchi în plus.','More protein than that adds no extra muscle.'))>=0,'„De ce așa?”: cifra și de ce ajunge',why);
    if(en)assert(!/[ăâîșț]/i.test(why),'în engleză fără text românesc',why);
    await shot(page,lang+'-10-proteina-de-ce');
    await page.evaluate(function(){closeAziSheet(true);localStorage.setItem('adv_mode','1');nutGo('vechi');});
    await page.evaluate(function(){var d=document.getElementById('nutScienceCard');if(d)d.open=true;});
    var sci=await txt(page,'#nutScienceCard');
    assert(new RegExp(L('cam 1,6 g pe kilogram de corp','about 1.6 g per kilogram of body weight')).test(sci)&&!/2[.,]2/.test(sci)&&(!en||!/[ăâîșț]/i.test(sci)),'„Știința din spatele țintelor” spune la fel',sci.slice(0,700));
    // țintele luate cu „Așa fac" (doar caloriile) coboară și ele, cele puse de mână nu
    await page.evaluate(function(){localStorage.removeItem('adv_mode');localStorage.setItem('nutrition_targets',JSON.stringify({kcalMin:1750,kcalMax:1750,meals:4,regime:'none',protMin:172,protMax:172}));});
    await reload(page);pr=await prot();assert(pr.p===125&&pr.k===1750,'după „Așa fac”: 125 g, caloriile alese rămân',pr);
    await page.evaluate(function(){localStorage.setItem('nutrition_targets',JSON.stringify({kcalMin:1750,kcalMax:1750,meals:4,regime:'none',protMin:160,protMax:180}));});
    await reload(page);pr=await prot();assert(pr.p===170,'țintele puse de mână rămân',pr);
    // peste IMC 30 nu mai spune „pe kilogram de corp": cifra e pe o greutate de referință
    await page.evaluate(function(){localStorage.removeItem('nutrition_targets');nutSt.body={sex:'M',age:30,cm:178,kg:120,edit:true};});
    await page.evaluate(function(){var c=JSON.parse(localStorage.getItem('custom_program')),p=JSON.parse(localStorage.getItem('user_profile'));p.weight=120;c.nutrition=ProgramGenerator.calcNutrition({sex:'M',age:30,height:178,weight:120,days:3,goal:'slabit'});localStorage.setItem('user_profile',JSON.stringify(p));localStorage.setItem('custom_program',JSON.stringify(c));});
    await reload(page);await page.evaluate(function(){nutWhySheet();});why=await txt(page,'#aziSheet');
    assert(/152 g/.test(why)&&!/kilogram/i.test(why),'120 kg: „cam 152 g pe zi”, fără o socoteală care nu iese',why);
    assert(page._errors.length===0,'fără erori în pagină',page._errors);
    await page._ctx.close();
  }
  await browser.close();
  console.log('\n══════ REZULTAT: '+pass+' PASS · '+fail+' FAIL ══════');
  process.exit(fail?1:0);
})().catch(function(e){console.error(e);process.exit(1);});
