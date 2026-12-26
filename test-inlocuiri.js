// Verificările înlocuirilor de exerciții (v172) — rulează aplicația adevărată (index.html) într-un browser fără ecran,
// cu programul standard al ownerului și accesoriile pe loc de ~10 săptămâni, în săptămâna 8:
//   • antrenorul propune cel mult DOUĂ accesorii pe ciclu, cu ziua lor, și nu mai vin altele după „Le păstrez”;
//   • variantele pentru „Reverse fly cu gantere” sunt pentru umărul din spate (fără Superman), întâi cele cu greutate;
//   • fișa unei variante spune ce îți trebuie, cum crește, ce notezi;
//   • exercițiul pus în loc: „în locul lui …” în antrenament și greutatea de pornire socotită din cel vechi (6 kg × 13 → 4,5 kg);
//   • exercițiul fără greutate: fără rândul de kilograme, se salvează doar cu repetări, fără să ceară greutate.
//   node test-inlocuiri.js            (are nevoie de Playwright cu Chromium)
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările înlocuirilor nu au rulat.');process.exit(1);}
var ROOT=__dirname,SHOTS=process.env.SHOTS||'';
var pass=0,fail=0;
function eq2(a,b,m){assert(JSON.stringify(a)===JSON.stringify(b),m,a);}
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got).slice(0,600):''));}}
function section(t){console.log('\n▸ '+t);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};

// Jurnalul: programul ownerului (luni, marți, joi, vineri), 10 săptămâni, accesoriile mereu la fel
var P={
  1:[['Împins gantere bancă înclinată 30–45°',20,8,1],['Împins gantere deasupra capului (bancă 80–90°)',14,9,1],['Ridicări laterale cu gantere',6,13,0],['Fluturări gantere bancă înclinată',8,12,0],['Extensii triceps cu ganteră',12,12,0]],
  2:[['Goblet squat',24,10,1],['Sumo squat cu ganteră',24,11,0],['Îndreptări românești cu gantere',22,10,1],['Step-back lunges',10,8,0],['Ridicări pe vârfuri',0,18,0]],
  4:[['Bent-over row cu bara',40,9,1],['Pullover cu ganteră pe bancă plată',14,11,0],['Reverse fly cu gantere',6,13,0],['Flexii biceps alternante',10,11,0]],
  5:[['Hip thrust cu bara pe bancă plată',60,10,1],['Împins gantere bancă orizontală 0°',20,9,1],['Ramat un braț sprijinit pe bancă',18,10,0],['Abdomene cu greutate',8,15,0]]
};
var DN=['DUMINICĂ','LUNI','MARȚI','MIERCURI','JOI','VINERI','SÂMBĂTĂ'];
function ro(d){return ('0'+d.getDate()).slice(-2)+'.'+('0'+(d.getMonth()+1)).slice(-2)+'.'+d.getFullYear();}
function rowsBefore(now){
  var rows=[],t=new Date(now);t.setHours(0,0,0,0);
  for(var w=11;w>=0;w--)Object.keys(P).forEach(function(k){
    var d=new Date(t);d.setDate(d.getDate()-((t.getDay()+6)%7)-7*w+(+k-1));
    if(d>=t)return;
    P[k].forEach(function(x){
      var kg=x[3]?x[1]-(w>4?2:0):x[1];
      for(var s=1;s<=3;s++)rows.push({type:'antrenament',date:ro(d),day:DN[d.getDay()],exercise:x[0],set:s,reps:x[2],kg:kg,note:'',ts:d.getTime()});
    });
  });
  return rows;
}

(async function(){
  var browser=await pw.chromium.launch();
  async function open(now,lang,extra){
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
    await page.clock.install({time:new Date(now)});
    await page.goto('http://app.local/index.html');
    await page.evaluate(function(a){
      localStorage.clear();
      localStorage.setItem('fitness_jurnal_v1',JSON.stringify({version:1,rows:a.rows}));
      localStorage.setItem('legacy_program','1');localStorage.setItem('onboarding_done','1');
      localStorage.setItem('program_cycle_start','2026-10-12');localStorage.setItem('cycles_completed','2');localStorage.setItem('first_cycle_done','2026-06-01');
      localStorage.setItem('app_lang',a.lang);localStorage.setItem('ask_rate','0');localStorage.setItem('kp_used','1');
      Object.keys(a.extra||{}).forEach(function(k){localStorage.setItem(k,a.extra[k]);});
    },{rows:rowsBefore(now),lang:lang,extra:extra});
    await page.reload();
    await page.waitForFunction(function(){return typeof sessList==='function'&&typeof rotationCandidate==='function';});
    await page.clock.runFor(800);
    page._errors=errors;page._ctx=ctx;
    return page;
  }
  async function txt(page,sel){await page.clock.runFor(400);await page.waitForTimeout(150);return page.evaluate(function(s){var e=document.querySelector(s);return e?e.innerText:'';},sel);}
  async function shot(page,n){if(SHOTS)await page.screenshot({path:path.join(SHOTS,n+'.png')});}

  for(var li=0;li<2;li++){
    var lang=['ro','en'][li],en=lang==='en';

    section('['+lang+'] săptămâna 8: cel mult două propuneri, cu ziua lor');
    var page=await open('2026-12-06T10:00:00',lang);
    var c=await page.evaluate(function(){return rotationCandidate().map(function(x){return x.name+'|'+x.dk;});});
    assert(c.length===2,'exact două accesorii propuse (nu toate cele pe loc)',c);
    var azi=await txt(page,'#azi-content, #tab-azi, main');
    // v244: la capăt de ciclu accesoriile pe loc sunt în verificarea planului (înlocuite sau cu mai multe seturi); după ea, cartonașul lor nu mai vine
    assert(/capătul celor 8 săptămâni|end of the 8 weeks/.test(azi),'pe Azi un singur cartonaș, al capătului de ciclu',azi.slice(0,800));
    eq2(await page.evaluate(function(){planCheckSheet();var n=rotationCandidate().filter(function(x){return _pc.fixes.some(function(y){return y.dk===x.dk&&y.name===x.name;});}).length;showTab('azi');renderToday();return [n,/coach-card/.test(document.getElementById('azi-content').innerHTML)&&/6 săpt|6 weeks/.test(document.querySelector('.coach-card').innerText)];}),[2,false],'verificarea le are pe amândouă');
    // cartonașul lor vine când verificarea n-are după ce judeca (o pauză, prea puține săptămâni)
    await page.evaluate(function(){var x=document.createElement('div');x.id='rotT';x.innerHTML=rotCardHtml(rotationCandidate());document.body.appendChild(x);});await page.waitForTimeout(80);
    azi=await txt(page,'#rotT');
    assert(azi.indexOf(en?'Two accessories have been stuck for 6 weeks':'Două accesorii stau pe loc de 6 săptămâni')>=0,'pe Azi un singur cartonaș pentru amândouă',azi.slice(0,800));
    assert(/\((marți|joi|tuesday|thursday)\)/i.test(azi),'cartonașul spune ziua fiecăruia',azi.slice(0,800));
    await shot(page,lang+'-1-azi');
    var props=await page.evaluate(function(){return rotationCandidate().map(function(x){var o=swapOptions(x.name,x.dk,99);return o?o.alts.length:0;});});
    assert(props.every(function(n){return n>0;}),'se propun doar exerciții care au o variantă',props);
    await page.evaluate(function(){rotOpenPlan();});
    var plan=await txt(page,'#program-content, #tab-program, main');
    assert(plan.indexOf(en?'Your coach suggests':'Antrenorul îți propune')>=0,'Planul are „Antrenorul îți propune”',plan.slice(0,600));
    await page.evaluate(function(){rotKeepAll();});
    var after=await page.evaluate(function(){return rotationCandidate().length;});
    assert(after===0,'după „Le păstrez” nu mai vin alte două',after);
    await page.reload();await page.waitForFunction(function(){return typeof rotationCandidate==='function';});await page.clock.runFor(800);
    after=await page.evaluate(function(){return rotationCandidate().length;});
    assert(after===0,'nici după repornire',after);

    section('['+lang+'] variantele pentru „Reverse fly cu gantere”');
    var alts=await page.evaluate(function(){var o=swapOptions('Reverse fly cu gantere','joi',99);return o.alts.map(function(a){return a.name+'|'+(a.equipment.length?'w':'bw');});});
    assert(alts.every(function(a){return a.indexOf('Superman')<0;}),'Superman nu mai e variantă pentru umărul din spate',alts);
    assert(/^Reverse fly cu pieptul pe bancă\|w/.test(alts[0]),'prima variantă e tot cu greutate: reverse fly cu pieptul pe bancă',alts);
    var firstBw=alts.findIndex(function(a){return /\|bw$/.test(a);}),lastW=alts.map(function(a){return /\|w$/.test(a);}).lastIndexOf(true);
    assert(firstBw<0||firstBw>lastW,'cele cu greutate înaintea celor fără',alts);
    await page.evaluate(function(){planSt.swapAll=true;planExSheet('joi',encKey('Reverse fly cu gantere'),1);});
    var sh=await txt(page,'#aziSheet');
    assert(sh.indexOf(en?'with weight':'cu greutate')>=0&&sh.indexOf(en?'no weight':'fără greutate')>=0,'fiecare variantă spune dacă e cu greutate sau fără',sh.slice(0,900));
    assert(/3 × 12–15/.test(sh),'fiecare variantă spune seturi × repetări',sh.slice(0,900));
    await shot(page,lang+'-2-variante');
    await page.evaluate(function(){planAltView('joi',encKey('Reverse fly cu gantere'),'db_reverse_fly_banca');});
    sh=await txt(page,'#aziSheet');
    ['Ce îți trebuie|What you need','Cum crește|How it progresses','Ce notezi|What you log','În locul lui|Instead of'].forEach(function(k){var w=k.split('|')[en?1:0];assert(sh.indexOf(w)>=0,'fișa variantei are „'+w+'”',sh.slice(0,1200));});
    assert(/4[,.]5 kg/.test(sh),'fișa spune greutatea de pornire (4,5 kg din 6 kg × 13)',sh.slice(0,1200));
    // v184: cum stă banca se spune la „Ce îți trebuie”, nu „e la Cum se face” (foaia e chiar „Cum se face”)
    assert(sh.indexOf(en?'Bench: inclined at 30–45°':'Banca: înclinată la 30–45°')>=0,'fișa spune direct cum stă banca',sh.slice(0,1200));
    assert(!/Unghiul băncii|bench angle is under/.test(sh),'fără trimiterea la „Cum se face” din „Cum se face”',sh.slice(0,1200));
    if(en)assert(!/Ce îți trebuie|Cum crește|Ce notezi|În locul lui|Pornești|Greșeala/.test(sh),'în engleză fișa nu are text românesc',sh.slice(0,1200));
    await shot(page,lang+'-3-fisa');
    assert(page._errors.length===0,'fără erori în pagină',page._errors);
    await page._ctx.close();

    section('['+lang+'] exercițiul pus în loc, în antrenament (joi)');
    page=await open('2026-12-10T10:00:00',lang,{exercise_swaps:JSON.stringify({'joi|Reverse fly cu gantere':'db_reverse_fly_banca'})});
    await page.evaluate(function(){showTab('lista');});
    var lst=await txt(page,'#lista-content, #tab-lista, main');
    assert(lst.indexOf(en?'instead of':'în locul lui')>=0,'lista spune „în locul lui Reverse fly cu gantere”',lst.slice(0,900));
    var s=await page.evaluate(function(){var l=sessList(),i=l.findIndex(function(e){return /Reverse fly cu pieptul/.test(e.name);});openSession(i);var e=l[i];return {kg:setData[e.name][1].kg,reps:setData[e.name][1].reps,from:setData[e.name][1].fromSwap};});
    assert(s.kg===4.5,'primul set vine cu 4,5 kg, socotit din exercițiul vechi',s);
    assert(s.from==='Reverse fly cu gantere','și spune din ce s-a socotit',s);
    await shot(page,lang+'-4-set-socotit');
    assert(page._errors.length===0,'fără erori în pagină',page._errors);
    await page._ctx.close();

    section('['+lang+'] exercițiul fără greutate: doar repetări');
    page=await open('2026-12-10T10:00:00',lang,{exercise_swaps:JSON.stringify({'joi|Reverse fly cu gantere':'bw_yt_raises'})});
    var b=await page.evaluate(function(){var l=sessList(),i=l.findIndex(function(e){return /Y-T/.test(e.name);});openSession(i);
      return {bw:isBodyweightEx(l[i].name),note:!!document.querySelector('#sesiune-content .rb-bwnote')};});
    assert(b.bw,'Y-T raises e recunoscut ca fără greutate din bibliotecă',b);
    assert(b.note,'în locul rândului de kilograme: „Fără greutate: notezi doar repetările”',b);
    await shot(page,lang+'-5-fara-greutate');
    var sv=await page.evaluate(function(){var l=sessList(),i=l.findIndex(function(e){return /Y-T/.test(e.name);}),e=l[i];
      setData[e.name][1].reps=12;sessSave();
      var d=getEffectiveDateRo(),r=loadStore().rows.filter(function(x){return x.type==='antrenament'&&x.date===d&&x.exercise===e.name;});
      return {rows:r.map(function(x){return x.set+':'+x.kg+'x'+x.reps;}),kp:document.getElementById('kpSheet').classList.contains('show')};});
    assert(sv.rows.length===1&&/^1:0x12$/.test(sv.rows[0]),'setul se salvează cu 12 repetări și 0 kg',sv);
    assert(!sv.kp,'nu cere greutate',sv);
    await page.evaluate(function(){var l=sessList(),i=l.findIndex(function(e){return /Y-T/.test(e.name);});openSession(i);sessBwKgOn();});
    var kgRow=await page.evaluate(function(){return !document.querySelector('#sesiune-content .rb-bwnote');});
    assert(kgRow,'„Am folosit greutate în plus” aduce înapoi rândul de kilograme');
    assert(page._errors.length===0,'fără erori în pagină',page._errors);
    await page._ctx.close();
  }
  await browser.close();
  console.log('\n'+pass+' trecute, '+fail+' FAIL');
  process.exit(fail?1:0);
})().catch(function(e){console.error(e);process.exit(1);});
