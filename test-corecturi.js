// Verificările corecturilor din audit (v175) — rulează aplicația adevărată (index.html) într-un browser fără ecran:
//   • program nou, sală, 4 zile: niciun exercițiu în două zile, o tragere de sus + una spre tine, spatele coapsei în a doua
//     zi de picioare; fișa spune de ce e fiecare în plan;
//   • variantele din Plan nu oferă ce e deja în altă zi și spun de ce; tracțiunile puse în loc vin cu ținta lor (5–10);
//   • fără echipament: ținte mai lungi (12–25) cu explicația lor; accesoriul fără greutate crește după „câte mai puteai”;
//   • programul făcut înainte (fără `meta.gen`): la sfârșit de ciclu un cartonaș, foaia cu ce se schimbă și de ce,
//     „Rămân la programul meu”, „Trec pe programul adus la zi” + „M-am răzgândit”; la mijloc de ciclu, nimic;
//     înlocuirile omului rămân unde mai au sens; programul identic e doar însemnat ca adus la zi;
//   • programul standard al ownerului: fără propunere; pulloverul = jumătate spate, jumătate piept; numele vechi au fișă;
//   • totul și în engleză, fără text românesc rămas.
//   node test-corecturi.js            (are nevoie de Playwright cu Chromium; SHOTS=dosar salvează și capturi, W=320 MODE=dark le fac pe telefon mic, cu tema închisă)
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările corecturilor nu au rulat.');process.exit(1);}
var G=require('./generator.js');
var ROOT=__dirname,SHOTS=process.env.SHOTS||'',W=parseInt(process.env.W,10)||375,MODE=process.env.MODE||''; // W=320 și MODE=dark pentru capturi pe telefon mic / temă închisă
var pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got).slice(0,900):''));}}
function section(t){console.log('\n▸ '+t);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var NOW='2026-12-06T10:00:00'; // duminică, săptămâna 8 a ciclului început pe 12.10.2026
var MID='2026-11-08T10:00:00'; // săptămâna 4 a aceluiași ciclu
var DN=['DUMINICĂ','LUNI','MARȚI','MIERCURI','JOI','VINERI','SÂMBĂTĂ'];
var DAYS={2:[0,3],3:[0,2,4],4:[0,1,3,4],5:[0,1,2,3,4],6:[0,1,2,3,4,5]};
function ro(d){return ('0'+d.getDate()).slice(-2)+'.'+('0'+(d.getMonth()+1)).slice(-2)+'.'+d.getFullYear();}
function prof(o){return Object.assign({sex:'M',age:34,height:178,weight:80,experience:'intermediar',equipment:'gym',hasBara:false,days:4,goal:'fit',emphasis:'echilibrat',morningRoutine:true},o||{});}
function gen(o){var r=G.generateProgram(prof(o));r.meta.generatedAt='2026-10-12T08:00:00.000Z';return JSON.parse(JSON.stringify(r));}
function names(p,k){return p.exercises[k].list.map(function(e){return e.name;});}
// Programele făcute de aplicație înainte de antrenorul pe dovezi (generatorul 2, v175–v240), păstrate ca atare
var V2=JSON.parse(require('fs').readFileSync(require('path').join(__dirname,'test-programe-v2.json'),'utf8'));
function genV2(k){return JSON.parse(JSON.stringify(V2[k]));}
// Programul de sală, 4 zile, cum îl făcea aplicația înainte de corecturi: a doua genuflexiune marți, tracțiunile ca accesoriu
// joi (două trageri de sus în aceeași zi), ramatul cu gantere vineri. Fără `meta.gen`.
function oldGym4(){
  var p=genV2('sala4');delete p.meta.gen;
  function put(k,from,to,target){var l=p.exercises[k].list,i=names(p,k).indexOf(from);if(i<0)throw new Error('lipsește '+from+' în '+k+': '+names(p,k).join(' | '));var e=G.byName(to);l[i]={star:l[i].star,name:e.name,sets:l[i].sets,target:target||l[i].target,exId:e.id,risky:!!e.risky};}
  put('marti','Leg curl ȘEZÂND la aparat','Goblet squat','10–12');
  put('vineri','Ramat la cablu șezând (seated row)','Ramat gantere sprijinit pe bancă înclinată');
  put('joi','Ramat gantere sprijinit pe bancă înclinată','Tracțiuni la bară','10–15');
  return p;
}
// Jurnalul: programul dat, făcut în ultimele `weeks` săptămâni (fără ziua de azi); kg 0 la exercițiile fără echipament
function rowsFor(p,days,now,weeks,reps){
  var rows=[],t=new Date(now);t.setHours(0,0,0,0);
  var keys=[];p.schedule.forEach(function(k){if(keys.indexOf(k)<0&&p.exercises[k].list.some(function(e){return e.star;}))keys.push(k);});
  for(var w=weeks;w>=0;w--)keys.forEach(function(k,i){
    var d=new Date(t);d.setDate(d.getDate()-((t.getDay()+6)%7)-7*w+days[i]);
    if(d>=t)return;
    p.exercises[k].list.forEach(function(x){
      var db=G.byName(x.name),bw=!db||!db.equipment.length;
      for(var s=1;s<=3;s++)rows.push({type:'antrenament',date:ro(d),day:DN[d.getDay()],exercise:x.name,set:s,reps:(reps&&reps[x.name])||10,kg:bw?0:20,note:'',ts:d.getTime()});
    });
  });
  return rows;
}

(async function(){
  var browser=await pw.chromium.launch();
  // o: {prog (null = programul standard al ownerului), profile, days, rows, lang, extra, now}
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
    await page.clock.install({time:new Date(o.now||NOW)});
    await page.goto('http://app.local/index.html');
    await page.evaluate(function(a){
      localStorage.clear();
      localStorage.setItem('fitness_jurnal_v1',JSON.stringify({version:1,rows:a.rows||[]}));
      localStorage.setItem('onboarding_done','1');
      if(a.prog){
        localStorage.setItem('custom_program',JSON.stringify(a.prog));
        localStorage.setItem('user_profile',JSON.stringify(Object.assign({},a.prog.profile,{bodySet:1})));
        localStorage.setItem('training_days',JSON.stringify({days:a.days,ts:1}));
      }else localStorage.setItem('legacy_program','1');
      localStorage.setItem('program_cycle_start','2026-10-12');
      localStorage.setItem('app_lang',a.lang||'ro');localStorage.setItem('ask_rate','0');localStorage.setItem('kp_used','1');
      if(a.mode)localStorage.setItem('app_mode',a.mode);
      Object.keys(a.extra||{}).forEach(function(k){localStorage.setItem(k,a.extra[k]);});
    },{prog:o.prog||null,days:o.days||DAYS[4],rows:o.rows||[],lang:o.lang,extra:o.extra,mode:MODE});
    await page.reload();
    await ready(page);
    page._errors=errors;page._ctx=ctx;
    return page;
  }
  async function ready(page){await page.waitForFunction(function(){return typeof progUpdCandidate==='function'&&typeof sessList==='function'&&document.readyState==='complete';});await page.clock.runFor(900);}
  async function txt(page,sel){await page.clock.runFor(400);await page.waitForTimeout(150);return page.evaluate(function(s){var e=document.querySelector(s);return e?e.innerText:'';},sel);}
  async function shot(page,n){if(!SHOTS)return;await page.clock.runFor(600);await page.waitForTimeout(150);await page.screenshot({path:path.join(SHOTS,n+'.png')});}
  async function fisa(page,name,dk){
    await page.evaluate(function(a){closeAziSheet(true);openGuideByName(encodeURIComponent(a.n),a.dk);},{n:name,dk:dk});
    var t=await txt(page,'#guideModal');
    return t;
  }
  async function closeAll(page){await page.evaluate(function(){try{closeGuide();}catch(e){}try{closeAziSheet(true);}catch(e){}});await page.clock.runFor(300);}
  var RO_LEFT=/[ăâîșțĂÂÎȘȚ]/;
  function noRo(t,what,en){if(en)assert(!RO_LEFT.test(t),'[en] fără text românesc rămas: '+what,(t.match(/[^\n]*[ăâîșțĂÂÎȘȚ][^\n]*/)||[''])[0]);}

  for(var li=0;li<2;li++){
    var lang=['ro','en'][li],en=lang==='en';
    var L=function(r,e){return en?e:r;};

    // ─────────────────────────────────────────────────────────────
    section('['+lang+'] program nou, sală, 4 zile: zilele, fișa, variantele');
    var pNew=gen();
    var page=await open({prog:pNew,lang:lang,now:MID,rows:rowsFor(pNew,DAYS[4],MID,3)});
    var st=await page.evaluate(function(){
      var seen={},dup=[],subs={};
      Object.keys(exercises).forEach(function(k){(exercises[k].list||[]).forEach(function(e){
        if(!e.star&&!exDbOf(e.name))return;
        if(seen[e.name])dup.push(e.name);seen[e.name]=k;
        var d=exDbOf(e.name);if(d&&d.pattern==='pull'&&d.sub)(subs[k]=subs[k]||[]).push(d.sub);
      });});
      return {dup:dup,subs:subs,marti:exercises.marti.list.map(function(e){return e.name;}),vineri:exercises.vineri.list.map(function(e){return e.name;}),gen:customMeta&&customMeta.gen,card:!!progUpdCandidate()};
    });
    assert(st.dup.length===0,'niciun exercițiu în două zile',st.dup);
    assert(st.marti.indexOf('Îndreptări românești cu gantere')>=0&&st.vineri.indexOf('Leg curl ȘEZÂND la aparat')>=0&&st.marti.indexOf('Goblet squat')<0,'spatele coapsei: marți din șold, vineri îndoind genunchiul',st);
    assert((st.subs.luni||[]).join()==='v'&&(st.subs.joi||[]).join()==='h','spatele de două ori: luni de sus, joi spre tine',st.subs);
    assert(st.gen===3&&!st.card,'programul nou e la zi: nicio propunere',st);
    var f=await fisa(page,'Leg curl ȘEZÂND la aparat','vineri');
    // v203: rubrica se numește „De ce acesta” și o are orice exercițiu din plan; rostul din program vine primul
    assert(f.toUpperCase().indexOf(L('De ce acesta','Why this one').toUpperCase())>=0,'fișa: „De ce acesta”',f.slice(0,400));
    assert(f.indexOf(L('Spatele coapsei e lucrat în două feluri pe săptămână','The back of the thigh is worked in two ways each week'))>=0,'fișa leg curl-ului spune de ce e acolo',f.slice(0,600));
    noRo(f,'fișa leg curl-ului',en);
    await shot(page,lang+'-1-fisa-leg-curl');
    f=await fisa(page,'Ramat gantere sprijinit pe bancă înclinată','joi');
    assert(f.indexOf(L('Asta e cea spre tine: lucrează mai mult mijlocul spatelui.','This is the one toward you: it works the middle of the back more.'))>=0,'fișa ramatului: tragerea spre tine',f.slice(0,600));
    f=await fisa(page,'Tracțiuni la helcometru (lat pulldown)','luni');
    assert(f.indexOf(L('Asta e cea de sus: lucrează mai mult spatele lat.','This is the one from above: it works the lats more.'))>=0,'fișa helcometrului: tragerea de sus',f.slice(0,600));
    f=await fisa(page,'Squat cu bara (back squat)','marti');
    // v203: exercițiile fără un rost anume în program au tot „De ce acesta”, doar cu ce câștigi cu ele
    assert(f.indexOf(L('A doua zi de picioare','The second leg day'))<0&&f.indexOf(L('Cele mai mari greutăți la picioare','The heaviest weights for the legs'))>=0,'exercițiile fără un rost anume: doar ce câștigi cu ele',f.slice(0,600));
    await closeAll(page);

    // variantele pentru ramatul de joi: fără ce e deja în altă zi, cu explicația
    var sw=await page.evaluate(function(){
      var o=swapOptions('Ramat gantere sprijinit pe bancă înclinată','joi',99),other={};
      Object.keys(exercises).forEach(function(k){if(k!=='joi')(exercises[k].list||[]).forEach(function(e){other[e.name]=k;});});
      return {alts:o.alts.map(function(a){return a.name;}),clash:o.alts.filter(function(a){return other[a.name];}).map(function(a){return a.name;}),elsewhere:(o.elsewhere||[]).map(function(x){return x.ex.name+'@'+x.dk;})};
    });
    assert(sw.alts.length>0&&sw.clash.length===0,'variantele nu oferă ce e deja în altă zi',sw);
    assert(sw.elsewhere.indexOf('Tracțiuni la helcometru (lat pulldown)@luni')>=0,'… și știu unde e fiecare',sw.elsewhere);
    await page.evaluate(function(){planSt.swapAll=false;planExSheet('joi',encodeURIComponent('Ramat gantere sprijinit pe bancă înclinată'),1);});
    var sh=await txt(page,'#aziSheet');
    assert(sh.indexOf(L('Nu apar aici:','Not shown here:'))>=0&&sh.indexOf(L('Tracțiuni la helcometru (îl ai luni)','(you have it on Monday)'))>=0,'foaia spune ce lipsește și în ce zi e',sh.slice(-500));
    assert(sh.indexOf(L('De obicei un exercițiu stă într-o singură zi pe săptămână, ca să-i pot urmări creșterea.','Usually an exercise stays on one day a week, so I can track its progress.'))>=0,'… și de ce',sh.slice(-400));
    noRo(sh,'foaia cu variante',en);
    await page.evaluate(function(){var n=document.querySelectorAll('#aziSheetBody .rb-pnote');if(n.length)n[n.length-1].scrollIntoView({block:'end'});});
    await shot(page,lang+'-2-variante-nu-apar-aici');
    await closeAll(page);

    // tracțiunile puse în locul helcometrului: ținta lor, 5–10, cu explicația
    await page.evaluate(function(){planSt.swapAll=false;planExSheet('luni',encodeURIComponent('Tracțiuni la helcometru (lat pulldown)'),1);});
    sh=await txt(page,'#aziSheet');
    assert(/Tracțiuni la bară|Pull-ups/.test(sh)&&/3 × 5–10/.test(sh),'varianta „Tracțiuni la bară” arată 3 × 5–10',sh.slice(0,700));
    await page.evaluate(function(){planSwap('luni',encodeURIComponent('Tracțiuni la helcometru (lat pulldown)'),'bw_tractiuni');});
    await ready(page);
    var tg=await page.evaluate(function(){var e=exercises.luni.list.filter(function(x){return x.name==='Tracțiuni la bară';})[0];return e?e.sets+'×'+e.target+'|'+e.slotTarget:null;});
    assert(tg==='3×5–10|8–12','după înlocuire, tracțiunile au ținta lor (iar locul își ține minte intervalul)',tg);
    f=await fisa(page,'Tracțiuni la bară','luni');
    assert(f.indexOf(L('Ținta e mai scurtă decât la alte exerciții: îți ridici tot corpul, deci e greu de la prima repetare.','The target is shorter than for other exercises: you lift your whole body, so it is hard from the first rep.'))>=0,'fișa tracțiunilor spune de ce 5–10',f.slice(0,500));
    noRo(f,'fișa tracțiunilor',en);
    await shot(page,lang+'-3-fisa-tractiuni');
    assert(page._errors.length===0,'fără erori JS',page._errors);
    await page._ctx.close();

    // ─────────────────────────────────────────────────────────────
    section('['+lang+'] fără echipament: ținte mai lungi, accesoriul crește după „câte mai puteai”');
    var pBw=gen({equipment:'bodyweight',days:3,experience:'incepator'});
    var acc=null;['luni','miercuri','vineri'].forEach(function(k){pBw.exercises[k].list.forEach(function(e){var d=G.byName(e.name);if(!acc&&!e.star&&d&&!d.equipment.length&&!d.timeBased&&d.pattern!=='core')acc={name:e.name,dk:k,target:e.target};});});
    var rws=rowsFor(pBw,DAYS[3],MID,3,(function(){var m={};m[acc.name]=12;m['Genuflexiuni bodyweight']=14;return m;})());
    // la ultima ședință a accesoriului: „mai puteam 4 sau mai multe”
    var lastAcc=rws.filter(function(r){return r.exercise===acc.name;}).pop();
    rws.push({type:'rir',date:lastAcc.date,day:lastAcc.day,exercise:acc.name,note:'easy',reps:4,ts:lastAcc.ts+1});
    page=await open({prog:pBw,days:DAYS[3],lang:lang,now:MID,rows:rws});
    var sq=await page.evaluate(function(){var e=exercises.luni.list.filter(function(x){return x.name==='Genuflexiuni bodyweight';})[0];return e?e.target:null;});
    assert(sq==='12–25','genuflexiunile fără greutate: 12–25',sq);
    f=await fisa(page,'Genuflexiuni bodyweight','luni');
    assert(f.indexOf(L('Ținta e mai lungă decât la exercițiile cu greutate: primele repetări sunt ușoare, iar efortul care contează vine abia spre sfârșit.','The target is longer than for weighted exercises: the first reps are easy, and the effort that counts only comes near the end.'))>=0,'fișa spune de ce ținta e mai lungă',f.slice(0,500));
    assert(f.indexOf(L('Dacă ținta iese ușor, mergi mai departe până când mai puteai două sau trei: fără greutate, de acolo vine efortul.','If the target feels easy, keep going until you had two or three left: with no weight, that is where the effort comes from.'))>=0,'„Cum crește” spune să mergi până aproape de limită',f.slice(0,900));
    noRo(f,'fișa genuflexiunilor',en);
    await shot(page,lang+'-4-fisa-fara-greutate');
    await closeAll(page);
    var ar=await page.evaluate(function(a){
      var it=exercises[a.dk].list.filter(function(x){return x.name===a.name;})[0],r=getAccessoryRec(a.name,it);
      _whyList=r.whyList;openWhySheet('');
      return {t:r.targetStr,type:r.type,bw:r.bw,why:r.whyList[0].text};
    },acc);
    assert(ar.bw===true&&ar.t==='14 rep','accesoriul fără greutate ('+acc.name+'): 12 → 14 repetări după „mai puteam 4+”',ar);
    assert(/^Fără greutate crești numărul de repetări: 2 repetări în plus, fiindcă data trecută mai puteai cel puțin 4\. Dacă ținta iese ușor, mergi mai departe/.test(ar.why),'motivul, în cuvinte',ar.why);
    sh=await txt(page,'#aziSheet');
    assert(sh.indexOf(L('Fără greutate crești numărul de repetări: 2 repetări în plus, fiindcă data trecută mai puteai cel puțin 4.','With no weight you progress in reps: 2 more reps, since last time you had at least 4 left.'))>=0,'„De ce această țintă” îl arată',sh.slice(0,500));
    noRo(sh,'„De ce această țintă”',en);
    await shot(page,lang+'-5-de-ce-fara-greutate');
    assert(page._errors.length===0,'fără erori JS',page._errors);
    await page._ctx.close();

    // ─────────────────────────────────────────────────────────────
    section('['+lang+'] programul făcut înainte, sfârșit de ciclu: cartonașul și foaia');
    var pOld=oldGym4();
    var oldRows=rowsFor(pOld,DAYS[4],NOW,7);
    page=await open({prog:pOld,lang:lang,rows:oldRows});
    var azi=await txt(page,'#azi-content');
    // v244: la capăt de ciclu e un singur cartonaș despre plan; planul nou se deschide din verificare
    assert(azi.indexOf(L('Ești la capătul celor 8 săptămâni.','You\'ve reached the end of the 8 weeks.'))>=0,'Azi: un singur cartonaș, al capătului de ciclu',azi.slice(0,700));
    await page.evaluate(function(){planCheckSheet();});
    var ver=await txt(page,'#prog-content');await page.evaluate(function(){vfStep(1);});ver+='\n'+await txt(page,'#prog-content');
    assert(ver.indexOf(L('Văd planul nou','See the new plan'))>=0&&await page.evaluate(function(){return _vf.items.length===1&&_vf.items[0].kind==='remake';}),'verificarea duce la planul nou, fără schimbări mărunte',ver.slice(0,600));
    noRo(ver,'verificarea',en);
    assert(ver.indexOf(L('Am o împărțire mai bună pentru planul tău.','I have a better split for your plan.'))>=0,'verificarea: planul nou',ver.slice(0,700));
    assert(ver.replace(/\s+/g,' ').indexOf(L('doar o zi pe săptămână: spatele coapsei.','just one day a week: the back of the thigh.'))>=0,'… cu mușchii care primesc prea puțin',ver.slice(0,700));
    assert(!/stă pe loc de 6 săptămâni|stau pe loc de 6 săptămâni|in place for 6 weeks/.test(azi),'cât e de hotărât programul, cartonașul accesoriilor nu apare',azi.slice(0,500));
    noRo(azi,'ecranul Azi',en);
    await shot(page,lang+'-6-azi-cartonas');
    await page.evaluate(function(){progUpdOpen();});await shot(page,lang+'-7-planul-nou');
    await page.evaluate(function(){document.querySelectorAll('#aziSheet details').forEach(function(d){d.open=true;});});
    sh=await txt(page,'#aziSheet');
    var one1=sh.replace(/\s+/g,' '),up=one1.toUpperCase();
    assert(up.indexOf(L('ȚI-AM ÎMPĂRȚIT PLANUL MAI BINE.','I HAVE BALANCED YOUR PLAN BETTER.'))>=0&&one1.indexOf(L('Un antrenament 45 de minute 35 de minute','One workout 45 minutes 35 minutes'))>=0,'foaia: mușchii mari și durata, înainte și după',one1.slice(0,900));
    var cmp=await page.evaluate(function(){var o={};document.querySelectorAll('#aziSheet .rb-cmp>div').forEach(function(d){var s=d.querySelectorAll('span');if(s.length>2&&d.querySelector('b'))o[d.querySelector('b').textContent]=d.lastChild.innerText.replace(/\s+/g,' ');});return o;});
    assert(Object.keys(cmp).length===5&&Object.keys(cmp).every(function(k){return /\d/.test(cmp[k])&&(en?/2 days/:/2 zile/).test(cmp[k]);}),'planul nou: fiecare mușchi mare în două zile',cmp);
    assert(up.indexOf(L('LUNI · PARTEA DE SUS A','MONDAY · UPPER A'))>=0&&up.indexOf(L('VINERI · PARTEA DE JOS B','FRIDAY · LOWER B'))>=0,'… și planul întreg, pe zile',one1.slice(600,1600));
    assert(one1.indexOf(L('nou în planul tău','new in your plan'))>=0&&up.indexOf(L('NU MAI SUNT ÎN PLAN','NO LONGER IN THE PLAN'))>=0&&/Goblet squat|Genuflexiuni cu ganteră/.test(one1),'ce e nou și ce iese',one1.slice(-1300));
    assert(one1.indexOf(L('Seturile vin acum din obiectivul tău','The sets now come from your goal'))>=0&&one1.indexOf('ACSM 2026')>=0,'motivele, cu sursa',one1.slice(0,1200));
    assert(sh.indexOf(L('Te poți întoarce 48 de ore, din Plan, cu „M-am răzgândit”.','You can go back for 48 hours, from Plan, with “I changed my mind”.'))>=0,'spune că te poți întoarce',sh.slice(-300));
    var btn=await page.evaluate(function(){return document.querySelectorAll('#aziSheet .rb-primary').length;});
    assert(btn===1,'un singur buton plin în foaie',btn);
    noRo(sh,'foaia „Programul adus la zi”',en);
    await shot(page,lang+'-7-foaia-sus');
    await page.evaluate(function(){var p=document.querySelector('#aziSheet .rb-primary');if(p)p.scrollIntoView({block:'end'});});
    await shot(page,lang+'-8-foaia-jos');

    // „Rămân la programul meu”: nimic nu se schimbă, cartonașul pleacă până la ciclul următor
    await page.evaluate(function(){progUpdKeep();});
    var toast=await txt(page,'#toast');
    assert(toast.indexOf(L('Rămâne programul tău. Îți propun din nou la sfârșitul ciclului următor.','Your program stays. I will suggest it again at the end of the next cycle.'))>=0,'spune că rămâne și când întreabă din nou',toast);
    var keep=await page.evaluate(function(){var p=JSON.parse(localStorage.getItem('custom_program'));return {gen:p.meta.gen||null,marti:p.exercises.marti.list.map(function(e){return e.name;}),dm:localStorage.getItem('prog_update_dismiss'),card:!!progUpdCandidate()};});
    assert(keep.gen===null&&keep.marti.indexOf('Goblet squat')>=0&&!keep.card&&/^2027-01-31$/.test(keep.dm||''),'programul a rămas neschimbat, propunerea e amânată 8 săptămâni',keep);
    azi=await txt(page,'#azi-content');
    assert(azi.indexOf(L('Am o împărțire mai bună pentru planul tău.','I have a better split for your plan.'))<0,'cartonașul nu mai apare',azi.slice(0,300));

    // din Plan: rândul propunerii → „Trec pe programul adus la zi” → „M-am răzgândit”
    await page.evaluate(function(){localStorage.removeItem('prog_update_dismiss');showTab('program');planSt.view='main';initProgram();});
    var plan=await txt(page,'#tab-program');
    assert(plan.indexOf(L('Planul nou','The new plan'))>=0&&plan.indexOf(L('făcut după studiile de acum','built on current studies'))>=0,'Plan: rândul „Planul nou”',plan.slice(0,600));
    noRo(plan,'Planul',en);
    await shot(page,lang+'-9-plan-propunere');
    await page.evaluate(function(){progUpdOpen();document.querySelectorAll('#aziSheet details').forEach(function(d){d.open=true;});});await page.clock.runFor(300);
    await page.evaluate(function(){progUpdAccept();});
    await ready(page);
    var aft=await page.evaluate(function(){var p=JSON.parse(localStorage.getItem('custom_program'));return {gen:p.meta.gen,marti:exercises.marti.list.map(function(e){return e.name;}),joi:exercises.joi.list.map(function(e){return e.name;}),vineri:exercises.vineri.list.map(function(e){return e.name;}),card:!!progUpdCandidate(),undo:!!localStorage.getItem('plan_undo'),rows:loadStore().rows.length,tab:curTabName};});
    assert(aft.gen===3&&aft.vineri.indexOf('Leg curl ȘEZÂND la aparat')>=0&&aft.joi.indexOf('Tracțiuni la bară')<0&&aft.joi.indexOf('Ramat gantere sprijinit pe bancă înclinată')>=0,'programul e cel adus la zi',aft);
    assert(!aft.card&&aft.undo&&aft.rows===oldRows.length,'propunerea a plecat, se poate întoarce, jurnalul e neatins',aft);
    plan=await txt(page,'#tab-program');
    assert(plan.indexOf(L('Ai planul nou, făcut după studiile de acum. Ce ai notat până acum rămâne.','You have the new plan, built on current studies. Everything you logged so far stays.'))>=0,'Plan: antrenorul spune ce a făcut',plan.slice(0,500));
    assert(plan.indexOf(L('M-am răzgândit','I changed my mind'))>=0,'… cu „M-am răzgândit”',plan.slice(0,500));
    noRo(plan,'Planul după schimbare',en);
    await shot(page,lang+'-10-plan-dupa');
    await page.evaluate(function(){planUndo();});
    await ready(page);
    var und=await page.evaluate(function(){var p=JSON.parse(localStorage.getItem('custom_program'));return {gen:p.meta.gen||null,marti:exercises.marti.list.map(function(e){return e.name;}),joi:exercises.joi.list.map(function(e){return e.name;})};});
    assert(und.gen===null&&und.marti.indexOf('Goblet squat')>=0&&und.joi.indexOf('Tracțiuni la bară')>=0,'„M-am răzgândit” aduce programul de dinainte',und);
    var qt=await page.evaluate(function(){return {card:!!progUpdCandidate(),dm:localStorage.getItem('prog_update_dismiss')};});
    assert(!qt.card&&qt.dm==='2027-01-31','după „M-am răzgândit” propunerea nu sare iar imediat: revine la sfârșitul ciclului următor',qt);
    assert(page._errors.length===0,'fără erori JS',page._errors);
    await page._ctx.close();

    if(!en){
      // ─────────────────────────────────────────────────────────────
      section('programul făcut înainte: când nu se propune, înlocuirile omului, programul identic');
      page=await open({prog:pOld,now:MID,rows:rowsFor(pOld,DAYS[4],MID,3)});
      var mid=await page.evaluate(function(){return {wk:getProgramWeek(),card:!!progUpdCandidate(),gen:JSON.parse(localStorage.getItem('custom_program')).meta.gen||null};});
      assert(mid.wk===4&&!mid.card&&mid.gen===null,'la mijlocul ciclului nu se propune nimic și nu se atinge nimic',mid);
      await page._ctx.close();

      // propunerile antrenorului oprite din Setări: nici asta nu apare
      page=await open({prog:pOld,rows:oldRows,extra:{coach_tips:'0'}});
      assert(!(await page.evaluate(function(){return !!progUpdCandidate();})),'cu „Propunerile antrenorului” oprite, tace');
      await page._ctx.close();

      // două înlocuiri făcute de om: una mai are sens (luni), una nu (ramatul de vineri pleacă din zi)
      var first=names(pOld,'luni')[0]; // împinsul de luni: rămâne și în planul nou, deci și înlocuirea lui
      var sws={};sws['vineri|Ramat gantere sprijinit pe bancă înclinată']='db_ramat_un_brat'; // de vineri ramatul pleacă
      page=await open({prog:pOld,rows:oldRows});
      var alt=await page.evaluate(function(n){var o=swapOptions(n,'luni',99);return o&&o.alts.length?o.alts[0].id:null;},first);
      await page._ctx.close();
      assert(!!alt,'există o variantă pentru '+first,alt);
      sws['luni|'+first]=alt;
      page=await open({prog:pOld,rows:oldRows,extra:{exercise_swaps:JSON.stringify(sws)}});
      var cs=await page.evaluate(function(){var c=progUpdCandidate();return c?{swaps:c.swaps,dropped:c.dropped.map(function(x){return x.orig;}),n:progUpdCount(c.diff),days:c.diff.days.map(function(d){return d.key+':'+d.changes.map(function(x){return x.name+'<'+(x.old||'');}).join(';');})}:null;});
      assert(cs&&cs.swaps['luni|'+first]===alt&&Object.keys(cs.swaps).length===1,'înlocuirea de luni rămâne',cs);
      assert(cs&&cs.dropped.join()==='Ramat gantere sprijinit pe bancă înclinată','cea de vineri nu se mai potrivește',cs&&cs.dropped);
      await page.evaluate(function(){progUpdOpen();document.querySelectorAll('#aziSheet details').forEach(function(d){d.open=true;});});
      sh=await txt(page,'#aziSheet');
      assert(sh.indexOf('Una dintre înlocuirile făcute de tine nu se mai potrivește cu programul nou. Celelalte rămân.')>=0,'foaia spune că una dintre înlocuiri nu se mai potrivește',sh.slice(-700));
      await page.evaluate(function(){progUpdAccept();});
      await ready(page);
      var kept=await page.evaluate(function(){return {sw:JSON.parse(localStorage.getItem('exercise_swaps')||'{}'),luni:exercises.luni.list.map(function(e){return e.name;})};});
      assert(Object.keys(kept.sw).join()==='luni|'+first&&kept.luni.indexOf(first)<0,'după schimbare, înlocuirea de luni e tot acolo',kept);
      assert(page._errors.length===0,'fără erori JS',page._errors);
      await page._ctx.close();

      // 5 zile la sală, cum era înainte: picioarele marți și spatele miercuri (apoi iar spatele joi), tracțiunile ca exercițiu de bază joi
      var p5=genV2('sala5');delete p5.meta.gen;
      var tmp=p5.exercises.marti;p5.exercises.marti=p5.exercises.miercuri;p5.exercises.miercuri=tmp;
      (function(){var l=p5.exercises.joi.list,i=names(p5,'joi').indexOf('Ramat gantere sprijinit pe bancă înclinată');if(i<0)throw new Error('joi: '+names(p5,'joi').join(' | '));var e=G.byName('Tracțiuni la bară');l[i]={star:l[i].star,name:e.name,sets:l[i].sets,target:'8–12',exId:e.id,risky:false};})();
      (function(){var l=p5.exercises.miercuri.list,i=names(p5,'miercuri').indexOf('Ramat la cablu șezând (seated row)');if(i<0)throw new Error('miercuri: '+names(p5,'miercuri').join(' | '));var e=G.byName('Ramat gantere sprijinit pe bancă înclinată');l[i]={star:l[i].star,name:e.name,sets:l[i].sets,target:l[i].target,exId:e.id,risky:false};})();
      var wp={};wp['2026-11-30']={st:[1,1,1,1,1,0,0],days:[{k:'luni'},{k:'marti'},{k:'miercuri'},{k:'joi'},{k:'vineri'},null,null],ts:1};wp['2026-11-23']={st:[1,1,1,1,1,0,0],days:[{k:'luni'},{k:'marti'},{k:'miercuri'},{k:'joi'},{k:'vineri'},null,null],ts:1};
      page=await open({prog:p5,days:DAYS[5],rows:rowsFor(p5,DAYS[5],NOW,7),extra:{week_plans:JSON.stringify(wp)}});
      await page.evaluate(function(){progUpdOpen();document.querySelectorAll('#aziSheet details').forEach(function(d){d.open=true;});});
      sh=await txt(page,'#aziSheet');
      var one=sh.replace(/\s+/g,' '),upp=one.toUpperCase();
      assert(upp.indexOf('MARȚI · TRAS')>=0&&upp.indexOf('MIERCURI · PICIOARE')>=0&&one.indexOf('Mușchii lor primesc destule seturi de la exercițiile rămase.')>=0,'5 zile: planul nou, pe zile, și ce iese',one.slice(0,1500));
      await shot(page,'ro-12-foaia-5-zile');
      await page.evaluate(function(){progUpdAccept();});
      await ready(page);
      var a5=await page.evaluate(function(){return {marti:exercises.marti.label,mie:exercises.miercuri.label,plans:Object.keys(JSON.parse(localStorage.getItem('week_plans')||'{}')).join(),gen:customMeta.gen};});
      assert(a5.gen===3&&/Pull/.test(a5.marti)&&/Legs/.test(a5.mie),'după schimbare: spatele marți, picioarele miercuri',a5);
      assert(a5.plans==='2026-11-23','săptămâna de acum, aranjată de mână pe zilele vechi, se ia de la capăt; cele trecute rămân',a5.plans);
      assert(page._errors.length===0,'fără erori JS',page._errors);
      await page._ctx.close();

      // program făcut înainte, dar identic cu cel de acum: nicio propunere, doar însemnat ca adus la zi
      var pSame=gen({equipment:'home_min',days:3,experience:'incepator'});
      var chk=gen({equipment:'home_min',days:3,experience:'incepator'});delete pSame.meta.gen;
      page=await open({prog:pSame,days:DAYS[3],rows:rowsFor(pSame,DAYS[3],NOW,7)});
      var same=await page.evaluate(function(){var c=progUpdCandidate(),p=JSON.parse(localStorage.getItem('custom_program'));return {card:!!c,gen:p.meta.gen,ex:JSON.stringify(p.exercises)};});
      assert(!same.card&&same.gen===3&&same.ex===JSON.stringify(chk.exercises),'programul identic: fără cartonaș, doar însemnat; exercițiile neatinse',{card:same.card,gen:same.gen});
      azi=await txt(page,'#azi-content');
      assert(azi.indexOf('Programul tău poate fi adus la zi.')<0,'… și nimic pe Azi',azi.slice(0,300));
      await page._ctx.close();
    }

    // ─────────────────────────────────────────────────────────────
    section('['+lang+'] programul standard al ownerului: fără propunere, pulloverul pe jumătate, numele vechi');
    var OWN={
      1:[['Împins gantere bancă înclinată 30–45°',20,8],['Împins gantere deasupra capului (bancă 80–90°)',14,9],['Ridicări laterale cu gantere',6,13],['Fluturări gantere bancă înclinată',8,12],['Extensii triceps cu ganteră',10,12]],
      2:[['Goblet squat',24,10],['Sumo squat cu ganteră',24,11],['Îndreptări românești cu gantere',22,10],['Step-back lunges',10,8],['Ridicări pe vârfuri',0,18]],
      4:[['Bent-over row cu bara',40,9],['Pullover cu ganteră pe bancă plată',14,11],['Reverse fly cu gantere',6,13],['Flexii biceps alternante',10,11]],
      5:[['Hip thrust cu bara pe bancă plată',60,10],['Împins gantere bancă orizontală 0°',20,9],['Ramat un braț sprijinit pe bancă',18,10],['Abdomene cu greutate',8,15]]
    };
    var orows=[],t0=new Date(NOW);t0.setHours(0,0,0,0);
    for(var w=3;w>=0;w--)Object.keys(OWN).forEach(function(k){
      var d=new Date(t0);d.setDate(d.getDate()-((t0.getDay()+6)%7)-7*w+(+k-1));if(d>=t0)return;
      OWN[k].forEach(function(x){for(var s=1;s<=3;s++)orows.push({type:'antrenament',date:ro(d),day:DN[d.getDay()],exercise:x[0],set:s,reps:x[2],kg:x[1],note:'',ts:d.getTime()});});
    });
    page=await open({prog:null,lang:lang,rows:orows,extra:{adv_mode:'1',user_profile:JSON.stringify({goal:'masa',goalPicked:true,sex:'M',age:34,height:178,weight:80,bodySet:1})}});
    var ow=await page.evaluate(function(){
      showTab('istoric');currentWeekOffset=0;renderVolumePanel();
      var d=buildWeeklyVolume(0),pp=weekPullPush(0,false);
      var gv=function(id){var g=d.groups.filter(function(x){return x.id===id;})[0];return g?g.val:0;};
      return {card:!!progUpdCandidate(),custom:isCustomProgram,halves:d.halves,spate:gv('spate'),piept:gv('piept'),pull:pp.pull,push:pp.push,all:d.groups.map(function(x){return x.id+':'+x.val;}).join(' '),
        tri:!!exDbOf('Extensii triceps cu ganteră'),alts:(swapOptions('Extensii triceps cu ganteră','luni',99)||{alts:[]}).alts.length,list:exercises.luni.list.length+exercises.marti.list.length+exercises.joi.list.length+exercises.vineri.list.length};
    });
    assert(!ow.custom&&!ow.card,'programul ownerului nu primește nicio propunere',ow);
    assert(ow.list===19,'… și are aceleași 19 exerciții',ow.list);
    assert(ow.halves&&ow.halves.length===1&&ow.halves[0].name==='Pullover cu ganteră pe bancă plată','pulloverul e singurul exercițiu împărțit',ow.halves);
    // spate: ramat cu bara 3 + pullover 3×½ + ramat un braț 3 = 7,5 (îndreptările numără la spatele coapsei și la fesieri) · piept: 3 + 3 + 3 + pullover 1,5
    assert(ow.spate===7.5&&ow.piept===10.5,'pe mușchi: pulloverul dă 1,5 la spate și 1,5 la piept',ow.all);
    // raportul tras / împins rămâne cum era (pulloverul = o tragere întreagă): programul ownerului nu ajunge „sub 1:1” din senin
    assert(ow.pull===12&&ow.push===12,'tras / împins neschimbat: 12 la 12',{pull:ow.pull,push:ow.push});
    var vp=await txt(page,'#volumePanel');
    assert(vp.replace(/\s+/g,' ').indexOf(L('Gantera peste cap, din culcat: jumătate de set la spate, jumătate la piept. Le lucrează pe amândouă.','half a set for back, half for chest. It works both.'))>=0,'Jurnalul spune că pulloverul se împarte',vp.slice(-700));
    noRo(vp,'panoul de volum',en);
    await page.evaluate(function(){var e=document.querySelector('#volumePanel');if(e)e.scrollIntoView({block:'end'});});
    await shot(page,lang+'-11-jurnal-pullover');
    assert(ow.tri&&ow.alts>0,'„Extensii triceps cu ganteră” (numele vechi) e recunoscut și are variante',{tri:ow.tri,alts:ow.alts});
    f=await fisa(page,'Extensii triceps cu ganteră','luni');
    assert(f.indexOf(L('Ce îți trebuie','What you need'))>=0||f.toUpperCase().indexOf(L('CE ÎȚI TREBUIE','WHAT YOU NEED'))>=0,'… și are fișă întreagă',f.slice(0,400));
    assert(page._errors.length===0,'fără erori JS',page._errors);
    await page._ctx.close();
  }

  await browser.close();
  console.log('\n══════ REZULTAT: '+pass+' PASS · '+fail+' FAIL ══════');
  process.exit(fail?1:0);
})().catch(function(e){console.error(e);process.exit(1);});
