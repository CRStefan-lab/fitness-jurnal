// Verificările completărilor pentru „formă și sănătate” (v176) — rulează aplicația adevărată (index.html) într-un browser fără ecran:
//   • ziua de mers: orice zi fără antrenament spune „Zi de mers”, are „Am mers” (30 de minute dintr-o atingere) și un singur
//     buton plin; foaia „Mișcarea săptămânii” (alte minute, altă zi, zilele viitoare închise); în zilele cu antrenament un singur
//     rând „Mișcare: X din 150”; antrenamentele cu greutăți NU se numără la minute; nota din Jurnal; „Pași parcurși” nu mai apare;
//   • programul standard al ownerului: zilele de antrenament neatinse, ziua liberă = zi de mers;
//   • verificarea de formă: cartonașul doar la capăt de ciclu, foaia (talie, puls, echilibru de la 50 de ani), ce se scrie în
//     jurnal, pagina „Forma ta” din Progres, o singură dată pe capăt de ciclu, „Nu acum”;
//   • varianta de 30 de minute: propusă după două săptămâni încheiate sub trei sferturi din plan, cu „M-am răzgândit”;
//   • echilibrul: de la 60 de ani în rutina de dimineață (program nou: din generator; program vechi: cartonaș + „M-am răzgândit”);
//   • rezumatul lunii: pagina „Cum te-ai simțit” (energia în zilele cu antrenament față de celelalte);
//   • copia de siguranță duce cheile și rândurile noi; totul și în engleză, fără text românesc rămas.
//   node test-forma.js            (are nevoie de Playwright cu Chromium; SHOTS=dosar salvează și capturi, W=320 MODE=dark le fac pe telefon mic, cu tema închisă)
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările de formă și sănătate nu au rulat.');process.exit(1);}
var G=require('./generator.js');
var ROOT=__dirname,SHOTS=process.env.SHOTS||'',W=parseInt(process.env.W,10)||375,MODE=process.env.MODE||'';
var pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got).slice(0,900):''));}}
function section(t){console.log('\n▸ '+t);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
// Ciclul începe luni 12.10.2026: săptămâna 4 = 2–8 noiembrie, săptămâna 8 = 30 noiembrie – 6 decembrie
var WED='2026-11-04T10:00:00',THU='2026-11-05T10:00:00',MON5='2026-11-09T10:00:00',END='2026-12-03T10:00:00';
var DAYS4=[0,1,3,4];
function prof(o){return Object.assign({sex:'M',age:34,height:178,weight:80,experience:'intermediar',equipment:'gym',hasBara:false,days:4,goal:'fit',emphasis:'echilibrat',morningRoutine:true},o||{});}
function gen(o){var r=G.generateProgram(prof(o));r.meta.generatedAt='2026-10-12T08:00:00.000Z';return JSON.parse(JSON.stringify(r));}
function ro(d){return ('0'+d.getDate()).slice(-2)+'.'+('0'+(d.getMonth()+1)).slice(-2)+'.'+d.getFullYear();}
function addDays(iso,n){var p=iso.split('-'),d=new Date(+p[0],+p[1]-1,+p[2]+n,12,0,0);return d;}

(async function(){
  var browser=await pw.chromium.launch();
  // o: {prog (null = programul standard al ownerului), profile, rows, lang, extra, now}
  async function open(o){
    var ctx=await browser.newContext({viewport:{width:W,height:812},locale:'ro-RO',deviceScaleFactor:SHOTS?2:1});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage(),errors=[];
    page.on('pageerror',function(e){errors.push(e.message);});
    page.on('dialog',function(d){d.dismiss().catch(function(){});});
    await page.clock.install({time:new Date(o.now)});
    await page.goto('http://app.local/index.html');
    await page.evaluate(function(a){
      localStorage.clear();
      localStorage.setItem('fitness_jurnal_v1',JSON.stringify({version:1,rows:a.rows||[]}));
      localStorage.setItem('onboarding_done','1');
      if(a.prog){
        localStorage.setItem('custom_program',JSON.stringify(a.prog));
        localStorage.setItem('user_profile',JSON.stringify(Object.assign({},a.prog.profile,{bodySet:1},a.profile||{})));
        localStorage.setItem('training_days',JSON.stringify({days:[0,1,3,4],ts:1}));
      }else{localStorage.setItem('legacy_program','1');if(a.profile)localStorage.setItem('user_profile',JSON.stringify(a.profile));}
      localStorage.setItem('program_cycle_start','2026-10-12');
      localStorage.setItem('app_lang',a.lang||'ro');localStorage.setItem('ask_rate','0');localStorage.setItem('kp_used','1');
      if(a.mode)localStorage.setItem('app_mode',a.mode);
      Object.keys(a.extra||{}).forEach(function(k){localStorage.setItem(k,a.extra[k]);});
    },{prog:o.prog||null,rows:o.rows||[],lang:o.lang,extra:o.extra,mode:MODE,profile:o.profile||null});
    await page.reload();
    await ready(page);
    page._errors=errors;
    return page;
  }
  async function ready(page){await page.waitForFunction(function(){return typeof formCandidate==='function'&&typeof sessList==='function'&&document.readyState==='complete';});await page.clock.runFor(900);}
  async function reload(page){await page.reload();await ready(page);}
  async function txt(page,sel){await page.clock.runFor(400);await page.waitForTimeout(120);return page.evaluate(function(s){var e=document.querySelector(s);if(!e)return '';/* v196: explicațiile din panoul săptămânii stau sub „De ce așa?”; le deschidem ca să le citim */[].forEach.call(e.querySelectorAll('details'),function(d){d.open=true;});return e.innerText;},sel);}
  async function shot(page,n,sel){
    if(!SHOTS)return;
    await page.clock.runFor(700);await page.waitForTimeout(150);
    if(sel){var el=await page.$(sel);if(el){await el.scrollIntoViewIfNeeded();await page.clock.runFor(300);await page.waitForTimeout(100);}}
    await page.screenshot({path:path.join(SHOTS,n+'.png')});
  }
  // Scrie în jurnal antrenamentele programului de acum: săptămânile `weeks` (numărate de la începutul ciclului, 0 = 12.10),
  // în fiecare doar zilele din `only` (indexul zilei, 0 = luni; lipsă = toate). Greutatea urcă de la o săptămână la alta.
  async function fill(page,weeks,only){
    await page.evaluate(function(a){
      var DNs=['DUMINICĂ','LUNI','MARȚI','MIERCURI','JOI','VINERI','SÂMBĂTĂ'],st=loadStore(),now=new Date();
      a.weeks.forEach(function(w){
        for(var i=0;i<7;i++){
          var sc=schedule[i];if(!sc||!isTrainingExDay(sc.exDay))continue;
          if(a.only&&a.only.indexOf(i)<0)continue;
          var d=new Date(2026,9,12+w*7+i,18,0,0);if(d>=now)continue;
          var dr=('0'+d.getDate()).slice(-2)+'.'+('0'+(d.getMonth()+1)).slice(-2)+'.'+d.getFullYear();
          exercises[sc.exDay].list.forEach(function(e){
            for(var s=1;s<=e.sets;s++)st.rows.push({type:'antrenament',date:dr,day:DNs[d.getDay()],exercise:e.name,set:s,reps:10,kg:isBodyweightEx(e.name)?0:10+w*2.5,note:'',ts:d.getTime()+s*1000,sts:d.getTime()+s*1000});
          });
        }
      });
      saveStore(st);
    },{weeks:weeks,only:only||null});
    await reload(page);
  }
  async function card(page){await page.evaluate(function(){showTab('azi');renderToday();});return txt(page,'#azi-content .coach-card');}
  var RO_LEFT=/[ăâîșțĂÂÎȘȚ]/;
  function noRo(t,what,en){if(en)assert(!RO_LEFT.test(t),'[en] fără text românesc rămas: '+what,(t.match(/[^\n]*[ăâîșțĂÂÎȘȚ][^\n]*/)||[''])[0]);}

  for(var li=0;li<2;li++){
    var lang=['ro','en'][li],en=lang==='en';
    var L=function(r,e){return en?e:r;};

    // ─────────────────────────────────────────────────────────────
    section('['+lang+'] ziua de mers, program făcut de aplicație (miercuri, zi fără antrenament)');
    var pNew=gen();
    var page=await open({prog:pNew,lang:lang,now:WED});
    await fill(page,[0,1,2,3]);
    var azi=await txt(page,'#azi-content');
    assert(azi.indexOf(L('Azi e zi de mers','Today is a walking day'))>=0,'ziua fără antrenament se numește „Zi de mers”',azi.slice(0,300));
    assert(azi.indexOf(L('Azi e zi de mers: 30 de minute în pas alert','Today is a walking day: 30 minutes at a brisk pace'))>=0,'antrenorul spune ce e de făcut: 30 de minute în pas alert',azi.slice(0,400));
    assert(!/Zi de recuperare|Recovery day/.test(azi),'nu mai scrie „Zi de recuperare”',azi.slice(0,300));
    var st0=await page.evaluate(function(){
      var walk=[],recStar=0;
      Object.keys(exercises).forEach(function(k){(exercises[k].list||[]).forEach(function(e){if(/^Pași/.test(e.name))walk.push(k);});});
      return {walk:walk,total:moveWeekNow().total,filled:document.querySelectorAll('#azi-content .rb-pill.on, #azi-content .rb-primary').length,
        btn:(document.querySelector('#azi-content .rb-pill.on')||{}).innerText||''};
    });
    assert(st0.walk.length===0,'„Pași parcurși” nu mai e o activitate de bifat în nicio zi',st0.walk);
    assert(st0.total===0,'antrenamentele cu greutăți NU se numără la minutele de mișcare (trei săptămâni făcute, 0 minute)',st0.total);
    assert(st0.filled===1&&st0.btn===L('Am mers','I walked'),'un singur buton plin pe Azi: „Am mers”',st0);
    noRo(azi,'Azi, zi de mers',en);
    await shot(page,lang+'-1-zi-de-mers');
    // o atingere = 30 de minute pe azi
    await page.evaluate(function(){moveQuick();});
    azi=await txt(page,'#azi-content');
    var st1=await page.evaluate(function(){
      var r=loadStore().rows.filter(function(x){return x.type==='miscare';});
      return {rows:r.map(function(x){return [x.date,x.exercise,x.reps,x.day];}),total:moveWeekNow().total,filled:document.querySelectorAll('#azi-content .rb-pill.on, #azi-content .rb-primary').length};
    });
    assert(st1.rows.length===1&&st1.rows[0][0]==='04.11.2026'&&st1.rows[0][2]===30,'„Am mers” scrie un rând: 30 de minute pe azi',st1.rows);
    assert(azi.indexOf(L('30 din 150 de minute săptămâna asta','30 of 150 minutes this week'))>=0,'blocul spune „30 din 150 de minute săptămâna asta”',azi.slice(0,500));
    assert(/Mersul de azi e făcut|Today's walk is done/.test(azi),'propoziția antrenorului se schimbă: mersul e făcut',azi.slice(0,300));
    assert(st1.filled<=1,'tot cel mult un buton plin după ce ai mers',st1.filled);
    noRo(azi,'Azi, mersul făcut',en);
    await shot(page,lang+'-2-mers-facut');
    // foaia: alte minute, altă zi
    await page.evaluate(function(){moveSheet();});
    var sh=await txt(page,'#aziSheet');
    assert(sh.indexOf(L('Mișcarea săptămânii','This week\'s movement'))>=0&&sh.indexOf(L('din 150 de minute','of 150 minutes'))>=0,'foaia „Mișcarea săptămânii” arată totalul din 150',sh.slice(0,200));
    assert(sh.indexOf(L('De ce 150?','Why 150?'))>=0&&sh.indexOf('Momma 2022')>=0,'foaia explică de ce 150 (OMS, Momma 2022)',sh.slice(-500));
    assert(sh.indexOf(L('Antrenamentele cu greutăți se numără separat, în Jurnal.','Strength workouts are counted separately, in the Journal.'))>=0,'foaia spune că forța se numără separat',sh.slice(-300));
    noRo(sh,'foaia mișcării',en);
    await shot(page,lang+'-3-foaia-miscarii');
    await page.evaluate(function(){moveStep(10);moveDay(0);moveStep(30);moveStep(-5);});
    var st2=await page.evaluate(function(){
      var w=moveWeekNow(),dis=[].map.call(document.querySelectorAll('#aziSheet .rb-mvd'),function(b){return b.disabled?1:0;});
      return {days:w.days,total:w.total,dis:dis,rows:loadStore().rows.filter(function(x){return x.type==='miscare';}).map(function(x){return x.date+':'+x.reps;}).sort()};
    });
    assert(st2.days[2]===40&&st2.days[0]===25&&st2.total===65,'minutele se potrivesc din foaie, și pe o zi trecută (luni 25, azi 40)',st2);
    assert(st2.rows.join()==='02.11.2026:25,04.11.2026:40','câte un rând pe zi, pe data zilei',st2.rows);
    assert(st2.dis.join('')==='0001111','zilele care n-au venit încă nu se pot atinge',st2.dis);
    await page.evaluate(function(){moveStep(-25);});
    var st3=await page.evaluate(function(){return loadStore().rows.filter(function(x){return x.type==='miscare';}).map(function(x){return x.date+':'+x.reps;});});
    assert(st3.join()==='04.11.2026:40','coborât la zero, rândul zilei dispare',st3);
    // 150 = destul
    await page.evaluate(function(){moveDay(0);moveStep(30);moveStep(30);moveDay(1);moveStep(30);moveStep(30);closeAziSheet();});
    azi=await txt(page,'#azi-content');
    assert(new RegExp(L('160 de minute săptămâna asta\\s*·\\s*destul','160 minutes this week\\s*·\\s*covered')).test(azi),'de la 150 în sus: „destul”',azi.slice(0,500));
    // Jurnalul spune și el minutele, separat de forță
    var pn=await page.evaluate(function(){showTab('istoric');currentWeekOffset=0;renderVolumePanel();return document.getElementById('volumePanel').innerText;});
    await page.clock.runFor(400);pn=await txt(page,'#volumePanel');
    assert(pn.indexOf(L('Mișcare:','Movement:'))>=0&&pn.indexOf(L('160 din 150 de minute','160 of 150 minutes'))>=0,'Jurnalul are rândul „Mișcare: 160 din 150 de minute”',pn.slice(-500));
    assert(pn.indexOf(L('Se numără separat de forță (OMS 2020).','It is counted separately from strength (WHO 2020).'))>=0,'și spune că se numără separat de forță',pn.slice(-300));
    noRo(pn,'Jurnalul, „Ce ai lucrat”',en);
    assert(page._errors.length===0,'nicio eroare de script',page._errors);
    await page.close();

    // ─────────────────────────────────────────────────────────────
    section('['+lang+'] zi cu antrenament: un singur rând „Mișcare”');
    page=await open({prog:pNew,lang:lang,now:THU,rows:[{type:'miscare',date:'04.11.2026',day:'MIERCURI',exercise:'min',reps:30,ts:1}]});
    await fill(page,[0,1,2,3]);
    var mv=await txt(page,'#azi-content .rb-move');
    assert(mv.indexOf(L('Mișcare','Movement'))>=0&&mv.indexOf(L('30 din 150 de minute săptămâna asta','30 of 150 minutes this week'))>=0,'în ziua cu antrenament: rândul „Mișcare · 30 din 150 de minute săptămâna asta”',mv);
    var st4=await page.evaluate(function(){return {blocks:document.querySelectorAll('#azi-content .rb-move').length,walk:/Am mers|I walked/.test(document.getElementById('azi-content').innerText),ex:exercises[schedule[todayIdx()].exDay].list.length};});
    assert(st4.blocks===1&&!st4.walk,'un singur rând, fără „Am mers”: ziua de antrenament nu primește nimic în plus',st4);
    assert(st4.ex<=5,'antrenamentul zilei are cel mult 5 exerciții',st4.ex);
    noRo(mv,'rândul Mișcare',en);
    await shot(page,lang+'-4-zi-cu-antrenament','#azi-content .rb-move');
    await page.close();

    // ─────────────────────────────────────────────────────────────
    section('['+lang+'] programul standard al ownerului: zilele de antrenament neatinse, ziua liberă = zi de mers');
    page=await open({lang:lang,now:WED});
    await fill(page,[0,1,2,3]);
    azi=await txt(page,'#azi-content');
    var ow=await page.evaluate(function(){
      var o={};Object.keys(exercises).forEach(function(k){o[k]=exercises[k].list.map(function(e){return e.name;});});
      return {luni:o.luni,n:[o.luni.length,o.marti.length,o.joi.length,o.vineri.length],walk:JSON.stringify(o).indexOf('Pași')>=0,legacy:!isCustomProgram,bal:!!balCandidate()};
    });
    assert(ow.legacy&&ow.n.join()==='5,5,4,5','zilele de antrenament ale programului standard au aceleași exerciții (5, 5, 4, 5)',ow.n);
    assert(ow.luni[0]==='Împins gantere bancă înclinată 30–45°','primul exercițiu de luni e cel dintotdeauna',ow.luni);
    assert(!ow.walk,'„Pași parcurși” nu mai apare nici aici',ow.walk);
    assert(azi.indexOf(L('Azi e zi de mers','Today is a walking day'))>=0&&azi.indexOf(L('Am mers','I walked'))>=0,'miercuri = zi de mers, cu „Am mers”',azi.slice(0,300));
    assert(!ow.bal,'fără propunerea de echilibru (sub 60 de ani)',ow.bal);
    noRo(azi,'Azi, programul standard',en);
    await page.close();

    // ─────────────────────────────────────────────────────────────
    section('['+lang+'] verificarea de formă: la capăt de ciclu, 52 de ani');
    var p52=gen({age:52});
    page=await open({prog:p52,lang:lang,now:END,rows:[{type:'masuratoare',date:'03.12.2026',day:'',weight:80,waist:null,neck:38,hip:null,chest:null,biceps:null,thigh:null,calf:null,note:'dimineața',ts:5}]});
    await fill(page,[0,1,2,3,4,5,6,7]);
    assert(/capătul celor 8 săptămâni|end of the 8 weeks/.test(await card(page)),'în săptămâna 8 un singur cartonaș; reperele se cer în rezumat (v245, test-capat-ciclu.js)');
    await page.evaluate(function(){window.capNow=function(){return null;};}); // cum arată singur, când ciclul n-are ce povesti
    var cd=await card(page);
    assert(cd.indexOf(L('Verificarea de formă.','Fitness check.'))>=0,'în săptămâna 8 apare cartonașul „Verificarea de formă”',cd);
    assert(cd.indexOf(L('talia, pulsul de dimineață și echilibrul','waist, morning heart rate and balance'))>=0,'la 52 de ani cuprinde și echilibrul',cd);
    noRo(cd,'cartonașul verificării',en);
    await shot(page,lang+'-5-cartonas-forma','#azi-content .coach-card');
    await page.evaluate(function(){formDismiss();});
    cd=await card(page);
    var fd=await page.evaluate(function(){return localStorage.getItem('form_dismiss');});
    assert(cd.indexOf(L('Verificarea de formă','Fitness check'))<0&&fd==='2026-12-10','„Nu acum” o amână o săptămână',{cd:cd,fd:fd});
    await page.evaluate(function(){localStorage.removeItem('form_dismiss');renderToday();formOpen();});
    sh=await txt(page,'#aziSheet');
    assert(sh.indexOf(L('Trei repere de sănătate','Three health markers'))>=0&&sh.indexOf(L('Echilibrul','Balance'))>=0,'foaia are trei repere: talia, pulsul, echilibrul',sh.slice(0,300));
    assert(sh.indexOf(L('La tine, sub','For you, under'))>=0&&sh.indexOf('89')>=0,'foaia spune reperul omului: sub 89 cm la 178 cm',sh.slice(0,500));
    assert(sh.indexOf(L('numeri bătăile 30 de secunde și înmulțești cu doi','count the beats for 30 seconds and double it'))>=0,'și cum se măsoară pulsul',sh.slice(0,900));
    noRo(sh,'foaia verificării',en);
    // o valoare imposibilă nu se păstrează
    await page.fill('#formWaist','300');await page.evaluate(function(){formSave();});
    var bad=await page.evaluate(function(){return {open:!!formSt,rows:loadStore().rows.filter(function(r){return r.type==='forma';}).length};});
    assert(bad.open&&bad.rows===0,'talia de 300 cm nu se păstrează, foaia rămâne deschisă',bad);
    await page.fill('#formWaist','91,5');await page.fill('#formPulse','64');
    await page.evaluate(function(){formBal(1);});
    var keep=await page.evaluate(function(){return [document.getElementById('formWaist').value,document.getElementById('formPulse').value];});
    assert(keep.join('|')==='91,5|64','alegerea de la echilibru nu șterge ce ai scris',keep);
    await shot(page,lang+'-6-foaia-forma');
    await page.evaluate(function(){formSave();});
    var fs1=await page.evaluate(function(){
      var rows=loadStore().rows,m=rows.filter(function(r){return r.type==='masuratoare'&&r.date==='03.12.2026';}),f=rows.filter(function(r){return r.type==='forma';});
      return {m:m.map(function(r){return [r.waist,r.weight,r.neck,r.note];}),f:f.map(function(r){return r.date+'|'+r.exercise+'|'+r.reps;}).sort(),done:localStorage.getItem('form_done'),edge:String(formEdgeId()),cand:!!formCandidate(),tab:curTabName,view:progSt.view};
    });
    assert(fs1.m.length===1&&fs1.m[0].join('|')==='91.5|80|38|dimineața','talia intră în măsurătoarea zilei, fără să șteargă greutatea, gâtul și nota',fs1.m);
    assert(fs1.f.join()==='03.12.2026|echilibru|1,03.12.2026|puls|64','pulsul și echilibrul = două rânduri noi în jurnal',fs1.f);
    assert(fs1.done===fs1.edge&&!fs1.cand,'verificarea e însemnată ca făcută la acest capăt de ciclu și nu mai e propusă',fs1);
    assert(fs1.tab==='progres'&&fs1.view==='forma','după „Păstrez” ajungi la „Forma ta”',fs1);
    var ft=await txt(page,'#progres-content');
    assert(ft.indexOf(L('Forma ta','Your fitness'))>=0&&ft.indexOf(L('peste jumătate din înălțime','over half your height'))>=0&&ft.indexOf(L('91,5','91.5'))>=0,'„Forma ta”: talia de 91,5 e peste jumătate din înălțime (178 cm)',ft.slice(0,500));
    assert(ft.indexOf('NICE 2022')>=0&&ft.indexOf('Zhang 2016')>=0&&ft.indexOf('Araujo 2022')>=0,'fiecare reper își spune sursa',ft);
    assert(ft.indexOf(L('prima măsurătoare','first measurement'))>=0,'prima dată: „prima măsurătoare”',ft.slice(0,600));
    assert(!/medic|doctor/.test(ft),'fără trimitere la medic la valori obișnuite',ft);
    noRo(ft,'pagina „Forma ta”',en);
    await shot(page,lang+'-7-forma-ta');
    await page.evaluate(function(){progGo('main');});
    var pm=await txt(page,'#progres-content');
    assert(new RegExp(L('Forma ta\\s*\\n?\\s*talie 91,5 cm · puls 64','Your fitness\\s*\\n?\\s*waist 91\\.5 cm · heart rate 64')).test(pm),'Progres are rândul „Forma ta” cu ultimele valori',(pm.match(/(Forma ta|Your fitness)[^\n]*\n[^\n]*/)||[''])[0]);
    cd=await card(page);
    assert(cd.indexOf(L('Verificarea de formă','Fitness check'))<0,'cartonașul nu mai apare după verificare',cd);
    assert(page._errors.length===0,'nicio eroare de script',page._errors);
    await page.close();

    // a doua verificare: se vede drumul; valorile de spus medicului
    page=await open({prog:p52,lang:lang,now:END,rows:[
      {type:'forma',date:'06.10.2026',day:'',exercise:'puls',reps:71,ts:1},{type:'forma',date:'06.10.2026',day:'',exercise:'echilibru',reps:0,ts:1},
      {type:'masuratoare',date:'06.10.2026',day:'',weight:82,waist:94,neck:null,hip:null,chest:null,biceps:null,thigh:null,calf:null,note:'',ts:1},
      {type:'forma',date:'03.12.2026',day:'',exercise:'puls',reps:64,ts:2},{type:'forma',date:'03.12.2026',day:'',exercise:'echilibru',reps:1,ts:2},
      {type:'masuratoare',date:'03.12.2026',day:'',weight:80,waist:88,neck:null,hip:null,chest:null,biceps:null,thigh:null,calf:null,note:'',ts:2}]});
    await fill(page,[0,1,2,3,4,5,6,7]);
    cd=await card(page);
    assert(cd.indexOf(L('Verificarea de formă','Fitness check'))<0,'cu o verificare făcută în ultimele două săptămâni, cartonașul nu apare',cd);
    await page.evaluate(function(){showTab('progres');progGo('forma');});
    ft=await txt(page,'#progres-content');
    assert(ft.indexOf(L('sub jumătate din înălțime','under half your height'))>=0&&ft.indexOf(L('cu 6 cm mai puțin decât data trecută','6 cm less than last time'))>=0,'talia: sub jumătate din înălțime, cu 6 cm mai puțin decât data trecută',ft.slice(0,500));
    assert(ft.indexOf(L('cu 7 mai puțin decât data trecută','7 fewer than last time'))>=0,'pulsul: cu 7 mai puțin decât data trecută',ft.slice(0,900));
    assert(ft.indexOf(L('Verificările tale','Your checks'))>=0&&ft.indexOf(L('talie 94 · puls 71 · echilibru încă nu','waist 94 · heart rate 71 · balance not yet'))>=0,'verificările dinainte se văd, cele mai noi sus',ft.slice(-600));
    noRo(ft,'„Forma ta” cu istoric',en);
    await shot(page,lang+'-8-forma-ta-istoric','#progres-content .rb-primary');
    var wide=await page.evaluate(function(){return document.documentElement.scrollWidth<=window.innerWidth;});
    assert(wide,'pagina nu iese din ecran pe lățime',wide);
    await page.close();

    section('['+lang+'] verificarea de formă: sub 50 de ani, la mijloc de ciclu, programul ownerului');
    var p40=gen({age:40});
    page=await open({prog:p40,lang:lang,now:END});
    await fill(page,[0,1,2,3,4,5,6,7]);
    await page.evaluate(function(){window.capNow=function(){return null;};});
    cd=await card(page);
    assert(cd.indexOf(L('talia și pulsul de dimineață','waist and morning heart rate'))>=0&&!/echilibrul|balance/.test(cd),'la 40 de ani: doar talia și pulsul',cd);
    await page.evaluate(function(){formOpen();});
    sh=await txt(page,'#aziSheet');
    assert(sh.indexOf(L('Două repere de sănătate','Two health markers'))>=0&&!/Echilibrul|Balance/.test(sh),'foaia are două repere, fără echilibru',sh.slice(0,200));
    await page.close();
    page=await open({prog:p40,lang:lang,now:WED});
    await fill(page,[0,1,2,3]);
    var mid=await page.evaluate(function(){return {c:!!formCandidate(),w:getProgramWeek()};});
    assert(!mid.c&&mid.w===4,'la mijloc de ciclu (săptămâna 4) nu se propune',mid);
    await page.evaluate(function(){showTab('progres');progGo('forma');});
    ft=await txt(page,'#progres-content');
    assert(ft.indexOf(L('Fac prima verificare','Do the first check'))>=0&&ft.indexOf(L('încă nenotat','not logged yet'))>=0,'dar o poți face oricând din Progres → „Forma ta”',ft.slice(0,400));
    noRo(ft,'„Forma ta” goală',en);
    await page.close();
    page=await open({lang:lang,now:END});
    await fill(page,[0,1,2,3,4,5,6,7]);
    await page.evaluate(function(){window.capNow=function(){return null;};});
    await page.evaluate(function(){if(revCandidate())revDismiss();}); // v244: întâi verificarea planului, dacă are ceva de spus
    cd=await card(page);
    assert(cd.indexOf(L('Verificarea de formă.','Fitness check.'))>=0,'și programul standard primește verificarea la capăt de ciclu',cd);
    await page.close();

    // ─────────────────────────────────────────────────────────────
    section('['+lang+'] varianta de 30 de minute: după două săptămâni sub trei sferturi din plan');
    page=await open({prog:pNew,lang:lang,now:MON5});
    // vineri a venit: după o săptămână de lipsă întâi e „Bine ai revenit”, iar propunerea vine abia apoi (v242)
    await fill(page,[0,1]);await fill(page,[2],[0]);await fill(page,[3],[4]);
    cd=await card(page);
    var wk=await page.evaluate(function(){return weekStreakInfo().weeks.map(function(w){return w.d+'/'+w.p+(w.cur?'*':'');});});
    assert(wk.join()==='4/4,4/4,1/4,1/4,0/4*','jurnalul de probă: două săptămâni întregi, apoi două cu 1 din 4',wk);
    assert(cd.indexOf(L('Două săptămâni la rând planul n-a ieșit întreg.','Two weeks in a row the plan didn\'t get done in full.'))>=0,'antrenorul propune singur varianta scurtă',cd);
    assert(cd.indexOf(L('rămân exercițiile de bază, iar forța crește și așa','the main exercises stay, and strength still grows that way'))>=0&&cd.indexOf(L('Revii oricând la programul întreg.','You can go back to the full program anytime.'))>=0,'spune ce rămâne și că te poți întoarce',cd);
    assert(!/ratat|missed|vinov|guilt/i.test(cd),'fără vorbe de vinovăție',cd);
    noRo(cd,'cartonașul de 30 de minute',en);
    await shot(page,lang+'-9-cartonas-30-min','#azi-content .coach-card');
    await page.evaluate(function(){shortAccept();});await ready(page);
    var sa=await page.evaluate(function(){return {t:localStorage.getItem('workout_time'),undo:!!planUndoGet(),tab:curTabName,c:!!shortCandidate()};});
    assert(sa.t==='30'&&sa.undo&&!sa.c,'„Trec pe 30 de minute” pune varianta scurtă, cu „M-am răzgândit”',sa);
    var pl=await txt(page,'#tab-'+sa.tab);
    assert(pl.indexOf(L('Antrenamente de cam 30 de minute: rămân exercițiile de bază.','Workouts of about 30 minutes: the main exercises stay.'))>=0&&pl.indexOf(L('M-am răzgândit','I changed my mind'))>=0,'Planul spune ce s-a schimbat și cum te întorci',pl.slice(0,500));
    noRo(pl,'Planul după varianta scurtă',en);
    await page.evaluate(function(){planUndo();});await ready(page);
    var su=await page.evaluate(function(){return {t:localStorage.getItem('workout_time'),c:!!shortCandidate()};});
    assert(su.t!=='30'&&!su.c,'„M-am răzgândit” pune la loc programul întreg, iar propunerea nu revine imediat',su);
    await page.close();
    // când NU se propune
    page=await open({prog:pNew,lang:lang,now:MON5});
    await fill(page,[0,1]);await fill(page,[2],[0]);await fill(page,[3],[0,1,3]);
    var no1=await page.evaluate(function(){return !!shortCandidate();});
    assert(!no1,'o singură săptămână slabă (apoi 3 din 4) nu ajunge',no1);
    await page.evaluate(function(){var st=loadStore();st.rows=st.rows.filter(function(r){return r.date!=='05.11.2026';});saveStore(st);});
    var no2=await page.evaluate(function(){_wkS=null;return {c:!!shortCandidate(),w:weekStreakInfo().weeks.map(function(w){return w.d+'/'+w.p;})};});
    assert(no2.c,'cu 1 din 4 și 2 din 4 se propune (ambele sub trei sferturi)',no2);
    await page.evaluate(function(){localStorage.setItem('workout_time','30');});
    var no3=await page.evaluate(function(){return !!shortCandidate();});
    assert(!no3,'cine e deja pe 30 de minute nu mai e întrebat',no3);
    await page.evaluate(function(){localStorage.removeItem('workout_time');shortDismiss();});
    var no4=await page.evaluate(function(){return {c:!!shortCandidate(),d:localStorage.getItem('short_dismiss')};});
    assert(!no4.c&&no4.d==='2026-12-07','„Rămân cum sunt” = liniște patru săptămâni',no4);
    await page.close();

    // ─────────────────────────────────────────────────────────────
    section('['+lang+'] echilibrul de la 60 de ani');
    var p63=gen({age:63,sex:'F',height:165,weight:68});
    var has63=Object.keys(p63.morningRoutines).every(function(k){var l=p63.morningRoutines[k].list;return l[l.length-1].id==='morn_echilibru';});
    assert(has63,'programul nou făcut la 63 de ani are „Stat într-un picior” la sfârșitul fiecărei dimineți',Object.keys(p63.morningRoutines).map(function(k){return p63.morningRoutines[k].list.map(function(x){return x.id;}).join(' ');})[0]);
    page=await open({prog:p63,lang:lang,now:WED});
    await fill(page,[0,1,2,3]);
    var b0=await page.evaluate(function(){return {c:!!balCandidate(),has:balHas()};});
    assert(b0.has&&!b0.c,'la programul nou nu mai e nimic de propus',b0);
    await page.evaluate(function(){openMorningGuide('morn_echilibru');});
    var gd=await txt(page,'#guideModal');
    assert(gd.indexOf(L('Stat într-un picior','Single-leg stand'))>=0&&gd.indexOf('Sherrington 2019')>=0,'ghidul mișcării spune cum se face și de ce (Sherrington 2019)',gd.slice(0,400));
    assert(gd.indexOf(L('În clip, verifică:','In the clip, check:'))>=0,'are și rândul „În clip, verifică”',gd);
    noRo(gd,'ghidul echilibrului',en);
    await page.evaluate(function(){closeGuide();});
    await page.close();
    // program făcut înainte: fără mișcarea de echilibru → o propune antrenorul
    var pOld=JSON.parse(JSON.stringify(p63));
    Object.keys(pOld.morningRoutines).forEach(function(k){pOld.morningRoutines[k].list=pOld.morningRoutines[k].list.filter(function(x){return x.id!=='morn_echilibru';});});
    page=await open({prog:pOld,lang:lang,now:WED});
    await fill(page,[0,1,2,3]);
    cd=await card(page);
    assert(cd.indexOf(L('Un minut de echilibru, dimineața.','One minute of balance, in the morning.'))>=0&&cd.indexOf('Sherrington 2019')>=0,'la programul făcut înainte, antrenorul propune minutul de echilibru și spune de ce',cd);
    noRo(cd,'cartonașul de echilibru',en);
    await shot(page,lang+'-10-cartonas-echilibru','#azi-content .coach-card');
    var n0=await page.evaluate(function(){return morningRoutines[Object.keys(morningRoutines)[0]].list.length;});
    await page.evaluate(function(){balAccept();});await ready(page);
    var b1=await page.evaluate(function(){var k=Object.keys(morningRoutines)[0],l=morningRoutines[k].list;return {n:l.length,last:l[l.length-1].id,all:balHas(),extra:localStorage.getItem('morning_extra'),undo:!!planUndoGet(),c:!!balCandidate(),stored:JSON.parse(localStorage.getItem('custom_program')).morningRoutines[k].list.length};});
    assert(b1.n===n0+1&&b1.last==='morn_echilibru'&&b1.undo&&!b1.c,'„Adaug” pune mișcarea la sfârșitul rutinei, cu „M-am răzgândit”',b1);
    assert(b1.stored===n0,'programul păstrat nu e rescris: mișcarea stă lângă el',b1);
    await page.evaluate(function(){showTab('azi');showTab('dimineata');});
    var dm=await txt(page,'#tab-dimineata');
    assert(dm.indexOf(L('Stat într-un picior','Single-leg stand'))>=0&&dm.indexOf(L('30 sec/picior','30 sec/leg'))>=0,'rutina de dimineață o arată: „Stat într-un picior · 30 sec/picior”',dm.slice(0,600));
    noRo(dm,'Dimineața',en);
    await shot(page,lang+'-11-dimineata-cu-echilibru');
    await page.evaluate(function(){planUndo();});await ready(page);
    var b2=await page.evaluate(function(){return {has:balHas(),c:!!balCandidate(),extra:localStorage.getItem('morning_extra')};});
    assert(!b2.has&&!b2.c,'„M-am răzgândit” o scoate, iar propunerea nu revine imediat',b2);
    await page.evaluate(function(){localStorage.removeItem('bal_dismiss');localStorage.setItem('show_morning','0');});
    var b3=await page.evaluate(function(){return !!balCandidate();});
    assert(!b3,'cine a ascuns Dimineața nu e întrebat',b3);
    await page.close();
    var p59=gen({age:59});
    var none59=Object.keys(p59.morningRoutines).every(function(k){return !p59.morningRoutines[k].list.some(function(x){return x.id==='morn_echilibru';});});
    page=await open({prog:p59,lang:lang,now:WED});
    await fill(page,[0,1,2,3]);
    var b4=await page.evaluate(function(){return !!balCandidate();});
    assert(none59&&!b4,'la 59 de ani: nici în program, nici propunere',{none59:none59,c:b4});
    await page.close();

    // ─────────────────────────────────────────────────────────────
    section('['+lang+'] rezumatul lunii: „Cum te-ai simțit”');
    var rt=[];
    for(var i=0;i<30;i++){var d=addDays('2026-11-01',i),wd=(d.getDay()+6)%7,tr=DAYS4.indexOf(wd)>=0;if(i%3===2)continue;rt.push({type:'rating',date:ro(d),day:'',exercise:'energy',note:String(tr?(7+i%2):(5+i%2)),ts:d.getTime()});}
    page=await open({prog:pNew,lang:lang,now:END,rows:rt});
    await fill(page,[0,1,2,3,4,5,6,7]);
    var rz=await page.evaluate(function(){rzOpen('2026-11');var it=rzItem('2026-11'),s=rzData(it),pg=rzPages(it,s);rzSt.pg=pg.indexOf('feel');initProgres();return {pg:pg,feel:s.feel};});
    assert(rz.pg.indexOf('feel')>0&&rz.pg.indexOf('feel')===rz.pg.indexOf('coach')-1,'rezumatul lunii are pagina „Cum te-ai simțit”, înaintea vorbei antrenorului',rz.pg);
    assert(rz.feel&&rz.feel.st==='up'&&rz.feel.trained.days>=4&&rz.feel.other.days>=4,'energia: zilele cu antrenament față de celelalte, cel puțin 4 zile notate de fiecare fel',rz.feel);
    var rp=await txt(page,'#progres-content');
    assert(rp.indexOf(L('În zilele cu antrenament ai avut mai multă energie.','On workout days you had more energy.'))>=0&&rp.indexOf('Singh 2023')>=0,'pagina o spune într-o propoziție, cu sursa',rp);
    assert(rp.indexOf(L('Energia notată de tine','Energy as you rated it'))>=0&&rp.indexOf(L('media, din 10','average, out of 10'))>=0,'și spune ce sunt cifrele: energia notată de om, media din 10',rp);
    noRo(rp,'pagina „Cum te-ai simțit”',en);
    await shot(page,lang+'-12-rezumat-cum-te-ai-simtit');
    await page.evaluate(function(){rzMode('lung');});
    rp=await txt(page,'#progres-content');
    assert(rp.indexOf(L('Cum te-ai simțit','How you felt'))>=0&&rp.indexOf(L('În zilele cu antrenament ai avut mai multă energie.','On workout days you had more energy.'))>=0,'apare și în varianta pe o singură pagină',rp.slice(0,300));
    noRo(rp,'rezumatul pe o pagină',en);
    await page.evaluate(function(){document.body.classList.remove('rz-on');});
    await page.close();
    page=await open({prog:pNew,lang:lang,now:END,rows:rt.slice(0,5)});
    await fill(page,[0,1,2,3,4,5,6,7]);
    var rz2=await page.evaluate(function(){var it=rzItem('2026-11'),s=rzData(it);return {pg:rzPages(it,s),feel:s.feel};});
    assert(!rz2.feel&&rz2.pg.indexOf('feel')<0,'cu prea puține zile notate, pagina nu apare (nu tragem concluzii din trei zile)',rz2);
    await page.close();

    // ─────────────────────────────────────────────────────────────
    section('['+lang+'] copia de siguranță duce cheile și rândurile noi');
    page=await open({prog:pNew,lang:lang,now:WED,extra:{form_done:'3',form_dismiss:'2026-11-20',short_dismiss:'2026-11-25',bal_dismiss:'2026-12-30',morning_extra:'["morn_echilibru"]'},
      rows:[{type:'miscare',date:'03.11.2026',day:'MARȚI',exercise:'min',reps:30,ts:1},{type:'forma',date:'03.11.2026',day:'',exercise:'puls',reps:66,ts:1}]});
    var bk=await page.evaluate(function(){
      var b=buildBackup(),s=b.settings||{};
      var clean=sanitizeRows([{type:'miscare',date:'03.11.2026',exercise:'min',reps:'45'},{type:'forma',date:'03.11.2026',exercise:'puls',reps:'61'},{type:'miscare',date:'3 nov',exercise:'min',reps:30}]);
      return {keys:['form_done','form_dismiss','short_dismiss','bal_dismiss','morning_extra'].filter(function(k){return s[k]!=null;}),rows:b.rows.filter(function(r){return r.type==='miscare'||r.type==='forma';}).length,
        clean:clean.map(function(r){return r.type+':'+r.reps+':'+typeof r.reps;}),plan:PLAN_KEYS.indexOf('morning_extra')>=0};
    });
    assert(bk.keys.length===5,'copia duce cele cinci setări noi',bk.keys);
    assert(bk.rows===2,'și rândurile de mișcare și de formă',bk.rows);
    assert(bk.clean.join()==='miscare:45:number,forma:61:number','rândurile venite din afară: cifrele ca cifre, data greșită e aruncată',bk.clean);
    assert(bk.plan,'minutul de echilibru se poate întoarce cu „M-am răzgândit” (e printre cheile Planului)',bk.plan);
    // același rând nu se dublează
    var dd=await page.evaluate(function(){moveSet('03.11.2026',50);moveSet('03.11.2026',55);return loadStore().rows.filter(function(r){return r.type==='miscare';}).map(function(r){return r.date+':'+r.reps;});});
    assert(dd.join()==='03.11.2026:55','un singur rând de mișcare pe zi: cel nou îl înlocuiește pe cel vechi',dd);
    await page.close();
  }
  await browser.close();
  console.log('\n'+(fail?'✗':'✓')+' formă și sănătate: '+pass+' trecute · '+fail+' FAIL');
  process.exit(fail?1:0);
})().catch(function(e){console.error(e);process.exit(1);});
