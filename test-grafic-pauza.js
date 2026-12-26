// Verificările graficului mic din antrenament și din pauză (v178) — rulează aplicația adevărată (index.html) într-un browser fără ecran.
// Ownerul (7 dec 2026): „Ultimele 6 dăți” și „crește” stăteau pe același rând și se citeau ca o singură propoziție (sau ca sfatul
// „crește greutatea”), iar linia stătea pe loc de patru ori. Acum: titlul și ce e un punct sus, cifra din colț spune a cui e
// („azi:” / „ultima dată:”), iar sub grafic o propoziție întreagă, după aceeași regulă ca în Progres (Analytics.exTrend, pe toate dățile).
//   node test-grafic-pauza.js     (are nevoie de Playwright cu Chromium)
// Ziua „de azi" e fixată (joi, 3 decembrie 2026). Cu SHOTS=dosar, salvează și capturi ale ecranului.
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările graficului nu au rulat.');process.exit(1);}
var ROOT=__dirname,NOW='2026-12-03T10:00:00',SHOTS=process.env.SHOTS||'',W=+(process.env.W||375);
var pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
function section(t){console.log('\n▸ '+t);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var GYM={sex:'M',age:35,height:178,weight:82,experience:'intermediar',equipment:'gym',hasBara:true,days:4,goal:'fit',morningRoutine:true,name:'Test',emphasis:'echilibrat'};
// Cazurile: istoricul (data, kg, repetări) și seturile de azi; ce trebuie să spună propoziția de sub grafic
var CASES=[
  {id:'pe-loc',hist:[['19.10.2026',20,6],['27.10.2026',26,6],['03.11.2026',25,6],['10.11.2026',24,6],['24.11.2026',24,6]],today:[[24,6],[24,6],[24,6]],
    ro:['Recordul rămâne 26 kg × 6, de pe 27 oct.','E normal o vreme.'],en:['Your record is still 26 kg × 6, from 27 Oct.','normal for a while']},
  {id:'urca',hist:[['10.11.2026',20,8],['17.11.2026',22,8],['24.11.2026',22,8]],today:[[24,8],[24,8]],
    ro:['În urcare: azi, peste ce ai făcut pe 17 nov.'],en:['Going up: today beat what you did on 17 Nov.']},
  {id:'la-fel',hist:[['10.11.2026',22,6],['17.11.2026',24,6],['24.11.2026',24,6],['01.12.2026',24,6]],today:[],
    ro:['De 3 ori la rând, cât recordul: 24 kg × 6.','E normal o vreme.'],en:['3 times in a row at your record: 24 kg × 6.']},
  {id:'inceput',hist:[['01.12.2026',20,8]],today:[[20,9]],
    ro:['Abia ai început: încă nu se vede direcția.'],en:['just started: too early to see a direction']}
];

(async function(){
  var browser=await pw.chromium.launch();
  async function run(lang,mode){
    var en=lang==='en';
    for(var ci=0;ci<CASES.length;ci++){
      var C=CASES[ci];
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
        localStorage.setItem('ask_rate','0');localStorage.setItem('kp_used','1');
      },{p:GYM,lang:lang,mode:mode});
      await page.reload();
      await page.waitForFunction(function(){return typeof sessList==='function'&&sessList().length>0;});
      // istoricul exercițiului de bază de azi, apoi seturile de azi
      await page.evaluate(function(C){
        var l=sessList(),i=0;l.forEach(function(e,j){if(e.star&&!i)i=j;});
        var name=l[i].name,st=loadStore();
        C.hist.forEach(function(h){for(var s=1;s<=3;s++)st.rows.push({type:'antrenament',date:h[0],day:'LUNI',exercise:name,set:s,reps:h[2],kg:h[1],note:'',ts:1});});
        saveStore(st);
        openSession(i);
        var e=sessList()[sessionExIdx];if(!setData[e.name])setData[e.name]={};
        // ca atingerea lui „Salvează”: sessSave salvează setul și desenează pauza
        C.today.slice(0,e.sets-1).forEach(function(t,k){setData[e.name][k+1]={reps:t[1],kg:t[0],savedOnServer:false};sessSave();});
        if(!C.today.length)renderSession(sessionExIdx);
      },C);
      await page.waitForTimeout(400);
      // v181 (ideea ownerului): la set nu mai e niciun grafic, doar în pauză. Ca să verificăm totuși propoziția pentru „ultima dată”,
      // punem graficul pe care l-ar arăta pauza (aceeași funcție) într-o cutie de probă.
      var atSet=await page.evaluate(function(){
        if(sessResting())return null;
        var c=document.getElementById('sesiune-content'),had=!!c.querySelector('.rb-bigchart,.rb-chtrend,.rb-lab2');
        var e=sessList()[sessionExIdx],d=document.createElement('div');d.className='rb-restch';d.innerHTML=sessChartHtml(e.name,loadStore().rows);c.appendChild(d);
        return had;
      });
      if(atSet!==null)assert(atSet===false,'la set nu mai e graficul (doar în pauză)',atSet);
      var r=await page.evaluate(function(){
        var c=document.getElementById('sesiune-content'),tr=c.querySelector('.rb-chtrend'),lab=c.querySelector('.rb-lab2'),last=c.querySelector('.rb-chlast text');
        return {rest:sessResting(),trend:tr?tr.innerText:'',lab:lab?lab.innerText:'',last:last?last.textContent:'',txt:c.innerText,
          labHasTrend:lab?/crește|going up|fără record/.test(lab.innerText):false};
      });
      section('['+lang+', '+mode+'] '+C.id+(r.rest?' (în pauză)':' (la set)'));
      var want=en?C.en:C.ro;
      want.forEach(function(w){assert(r.trend.indexOf(w)>=0,'sub grafic: „'+w+'”',r.trend);});
      assert(!r.labHasTrend,'pe rândul titlului nu mai stă „crește” / „fără record nou”',r.lab);
      assert(r.lab.split('\n').length===2&&r.lab.indexOf(en?'best set of each day':'cel mai bun set din fiecare zi')>=0,'titlul spune ce e un punct',r.lab);
      if(C.today.length)assert(r.last.indexOf(en?'today:':'azi:')===0,'cifra din colț spune că e de azi',r.last);
      else assert(r.last.indexOf(en?'last time:':'ultima dată:')===0,'cifra din colț spune că e de data trecută',r.last);
      if(C.id==='pe-loc')assert(r.trend.indexOf(en?'Going up':'În urcare')<0,'linia pe loc de patru ori nu mai spune că urcă',r.trend);
      if(!en)assert(!/[A-Za-z]{3,} (times|record|from)/.test(r.trend.replace(/kg/g,'')),'fără engleză în română',r.trend);
      else assert(!/(Recordul|ultima dată|În urcare|ori la rând|direcția|normal o vreme)/.test(r.trend+r.last+r.lab),'fără română în engleză',[r.trend,r.last,r.lab]);
      // pe un singur rând (fără liniștirea de la sfârșit), ca „Sunt gata” să încapă și pe ecranele mici
      var one=await page.evaluate(function(){var t=document.querySelector('.rb-chtrend');if(!t)return null;var ok=t.querySelector('.rb-chok');if(ok)ok.style.display='none';var h=t.getBoundingClientRect().height,lh=parseFloat(getComputedStyle(t).lineHeight);if(ok)ok.style.display='';return h<=lh*1.5;});
      if(W>=360&&!(C.id==='urca'&&!C.today.length))assert(one,'propoziția încape pe un rând la '+W+' px',r.trend);
      // v182: legătura spre pagina exercițiului din Progres (titlul graficului din pauză; „graficul tău” sub numele exercițiului, la set)
      var lk=await page.evaluate(function(){var c=document.getElementById('sesiune-content');return {rest:!!c.querySelector('.rb-restch .rb-chlink'),set:!!c.querySelector('.rb-ttl .rb-chlink'),txt:(c.querySelector('.rb-ttl .rb-chlink')||{}).innerText||''};});
      if(r.rest)assert(lk.rest,'în pauză, titlul graficului duce în Progres',lk);
      else assert(lk.set&&lk.txt.indexOf(en?'your chart':'graficul tău')>=0,'la set, sub numele exercițiului: „graficul tău”',lk);
      // v182: la set, un sfat din ghid la fiecare set (setul 1 = de ținut minte)
      if(!r.rest){var cue=await page.evaluate(function(){var q=document.querySelector('#sesiune-content .rb-focus .rb-cuel');return q?q.textContent:'';});
        assert(cue===(en?'Remember':'De ținut minte'),'la setul 1, sfatul „de ținut minte”',cue);}
      if(C.id==='urca'||C.id==='la-fel'){
        await page.click(r.rest?'.rb-restch .rb-chlink':'.rb-ttl .rb-chlink');await page.waitForTimeout(300);
        var pg=await page.evaluate(function(){var bk=document.querySelector('#progres-content .rb-back');return {tab:curTabName,view:progSt.view,back:bk?bk.innerText:'',h1:(document.querySelector('#progres-content h1')||{}).innerText||''};});
        assert(pg.tab==='progres'&&pg.view==='ex'&&pg.h1.length>3,'deschide pagina exercițiului din Progres',pg);
        assert(pg.back.indexOf(en?'Back to workout':'Înapoi la antrenament')>=0,'sus scrie „Înapoi la antrenament”',pg.back);
        if(C.id==='urca')await page.click('#progres-content .rb-back');else await page.goBack();
        await page.waitForTimeout(400);
        var bk=await page.evaluate(function(){return {tab:curTabName,rest:sessResting()};});
        assert(bk.tab==='sesiune'&&bk.rest===r.rest,(C.id==='urca'?'butonul':'„înapoi” al telefonului')+' te duce înapoi exact unde erai în antrenament',bk);
      }
      assert(!errors.length,'fără erori în pagină',errors);
      if(SHOTS){
        var f=path.join(SHOTS,lang+'-'+mode+'-'+C.id+'.png');
        if(r.rest)await page.screenshot({path:f});
        else{
          await page.screenshot({path:f});
        } // la set: fără grafic (cutia de probă e la sfârșit, sub panou)
      }
      await ctx.close();
    }
  }
  try{
    await run('ro','light');
    await run('en',process.env.MODE||'dark');
  }catch(e){fail++;console.log('EROARE',e);}
  await browser.close();
  console.log('\n'+pass+' trecute, '+fail+' FAIL');
  process.exit(fail?1:0);
})();
