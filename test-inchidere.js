// Verificările închiderii (v177) — rulează aplicația adevărată (index.html) într-un browser fără ecran.
// Cererea ownerului (7 dec 2026): orice foaie sau fereastră are un buton vizibil cu care ieși (×, sus în colț),
// pentru că atingerea în afara ei nu e la îndemâna oricui. Atingerea în afară și Escape merg în continuare.
//   node test-inchidere.js        (are nevoie de Playwright cu Chromium; SHOTS=dosar salvează și capturi)
// Verifică, pe română / engleză și deschis / închis, la 320, 375 și 1024 px:
//   – fiecare fereastră din pagină (.modal) are × (piesa comună shXInit), chiar și una adăugată mai târziu în HTML;
//   – × stă pe o bandă plină, lipită sus: nu atinge niciun text, nici la deschidere, nici derulat (textul trece pe sub
//     bandă; a doua cerere a ownerului, 7 dec 2026); o foaie nouă se deschide de sus;
//   – × e în ecran, are nume pentru cititorul de ecran, se poate atinge (≥ 44 px) și rămâne la vedere după derulare;
//   – × închide (și cheamă ce face închiderea foii), atingerea pe fundal și Escape închid tot ca înainte;
//   – întrebările din Plan („Răspund la întrebări”, „nu mai ești începător”) au × care lasă planul neschimbat;
//     prima pornire nu-l are (planul trebuie făcut);
//   – pe calculator, focusul de la deschidere nu cade pe ×;
//   – foile deschise una din alta (Echipament → bara / mânerul / alt loc / calculator, calculator → barele de aici,
//     variantele → o variantă și „Cum se face”, Spune-i antrenorului → Mă doare / Altceva, Cum te simți azi → Spune-i antrenorului, pasul 2 de la ștergere):
//     ×, atingerea în afară, Escape și „Înapoi” te duc în foaia de dinainte, unde erai derulat; „Păstrez” la fel;
//     o acțiune terminată închide tot; ecranele (Plan, Progres, Setări, Jurnal) te pun la „Înapoi” unde erai (v185).
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările închiderii nu au rulat.');process.exit(1);}
var ROOT=__dirname,NOW='2026-12-03T10:00:00',SHOTS=process.env.SHOTS||'';
var pass=0,fail=0;
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
function section(t){console.log('\n▸ '+t);}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var GYM={sex:'M',age:35,height:178,weight:82,experience:'intermediar',equipment:'home_min',hasBara:true,days:4,goal:'fit',morningRoutine:true,name:'Test',emphasis:'echilibrat'};

// Foile de verificat: [nume, cum se deschide, id-ul ferestrei]
var SHEETS=[
  ['Obiectivul (cu „Gata”)','showTab("program");planGoalSheet()','aziSheet'],
  ['Echipamentul (lungă, fără „Gata”)','showTab("program");planGearSheet()','aziSheet'],
  ['Exercițiul din Plan','showTab("program");var dk=schedule.filter(function(s){return exercises[s.exDay]&&exercises[s.exDay].list.length;})[0].exDay;planExSheet(dk,encKey(exercises[dk].list[0].name))','aziSheet'],
  ['Spune-i antrenorului','showTab("azi");openTellCoach()','aziSheet'],
  ['Mișcarea săptămânii','showTab("azi");moveSheet()','aziSheet'],
  ['Verificarea de formă','showTab("progres");formOpen()','aziSheet'],
  ['De ce aceste repere (Nutriție)','showTab("nutritie");nutWhySheet()','aziSheet'],
  ['Limba','showTab("setari");setLangSheet()','aziSheet'],
  ['Ghidul exercițiului','var dk=schedule.filter(function(s){return exercises[s.exDay]&&exercises[s.exDay].list.length;})[0].exDay;openGuideByName(encKey(exercises[dk].list[0].name),dk)','guideModal'],
  ['Rezumatul săptămânii','showWeeklyDigest(0)','digestModal'],
  ['Corectarea unui set','document.getElementById("editModal").classList.add("show")','editModal'],
  ['Tastatura din antrenament','var l=sessList(),i=0;l.forEach(function(e,j){if(e.star&&!i)i=j;});openSession(i);kpOpen("kg")','kpSheet']
];

(async function(){
  var browser=await pw.chromium.launch();
  async function run(lang,mode,w,touch){
    var ctx=await browser.newContext({viewport:{width:w,height:740},locale:'ro-RO',deviceScaleFactor:SHOTS?2:1,hasTouch:!!touch,isMobile:!!touch});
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
      localStorage.setItem('user_profile',JSON.stringify(Object.assign({bodySet:1},a.p)));
      localStorage.setItem('custom_program',JSON.stringify(prog));
      localStorage.setItem('onboarding_done','1');
      localStorage.setItem('installHintDismissed','1');
      localStorage.setItem('training_days',JSON.stringify({days:[0,1,2,3,4,5,6]}));
      localStorage.setItem('app_lang',a.lang);localStorage.setItem('app_mode',a.mode);
      localStorage.setItem('ask_rate','0');
    },{p:GYM,lang:lang,mode:mode});
    await page.reload();
    await page.waitForFunction(function(){return typeof sessList==='function'&&typeof shXInit==='function';});
    await page.clock.runFor(800);
    var tag='['+lang+', '+mode+', '+w+' px'+(touch?', telefon':', calculator')+']';
    async function shot(n){if(SHOTS)await page.screenshot({path:path.join(SHOTS,lang+'-'+mode+'-'+w+'-'+n+'.png')});}
    async function settle(){await page.clock.runFor(400);await page.waitForTimeout(60);}
    // starea lui × în fereastra deschisă: în ecran, deasupra a tot (elementFromPoint), mărimea, numele
    var xState=function(id){return page.evaluate(function(id){
      var m=document.getElementById(id),b=m&&m.querySelector('.sh-x');
      if(!b)return {has:false};
      var r=b.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,top=document.elementFromPoint(cx,cy);
      // ce text vizibil atinge × (cu banda plină, textul trece pe sub bandă, nu pe lângă ×)
      var row=b.parentNode,rr=row.getBoundingClientRect(),c=m.querySelector('.modal-content'),cr=c.getBoundingClientRect(),hits=[],ci=b.querySelector('i').getBoundingClientRect();
      var tw=document.createTreeWalker(c,NodeFilter.SHOW_TEXT),n;
      while((n=tw.nextNode())){
        if(!n.nodeValue.trim()||row.contains(n))continue;
        var rg=document.createRange();rg.selectNodeContents(n);
        [].forEach.call(rg.getClientRects(),function(q){
          if(q.width<1||q.height<1)return;
          // partea de text care se vede (ce e sub bandă e ascuns de ea); cercul lui × nu are voie s-o atingă
          var top=Math.max(q.top,rr.bottom);if(q.bottom<=top)return;
          if(q.left<ci.right&&q.right>ci.left&&top<ci.bottom&&q.bottom>ci.top)hits.push(n.nodeValue.trim().slice(0,30));
        });
      }
      var bg=getComputedStyle(row).backgroundColor,opaque=!/rgba\(.*,\s*0(\.\d+)?\)$/.test(bg)&&bg!=='transparent';
      return {has:true,open:m.classList.contains('show'),inView:r.top>=0&&r.left>=0&&r.right<=innerWidth+0.5&&r.bottom<=innerHeight,
        onTop:!!(top&&(top===b||b.contains(top))),w:r.width,h:r.height,label:b.getAttribute('aria-label')||'',
        textUnder:hits,band:opaque&&Math.abs(rr.width-c.clientWidth)<2&&rr.top>=cr.top-0.5&&ci.top>=rr.top&&ci.bottom<=rr.bottom,
        st:c.scrollTop,gap:(function(){var f=row.nextElementSibling;while(f&&!f.getBoundingClientRect().height)f=f.nextElementSibling;return f?f.getBoundingClientRect().top-rr.bottom:99;})(),
        count:m.querySelectorAll('.sh-x').length,focusX:document.activeElement===b};
    },id);};

    section(tag+' fiecare fereastră are ×');
    var all=await page.evaluate(function(){return [].map.call(document.querySelectorAll('.modal'),function(m){return {id:m.id,n:m.querySelectorAll(':scope>.modal-content>.sh-xrow .sh-x').length};});});
    assert(all.length>=5,'ferestrele din pagină sunt găsite',all.length);
    all.forEach(function(x){assert(x.n===1,'fereastra '+x.id+' are exact un ×',x.n);});
    // o fereastră nouă în HTML îl primește singură, fără cod scris pentru ea
    var late=await page.evaluate(function(){
      document.body.insertAdjacentHTML('beforeend','<div class="modal" id="tNou" onclick="if(event.target===this)this.classList.remove(\'show\')"><div class="modal-content"><div class="modal-ttl">Nouă</div></div></div>');
      shXInit();var m=document.getElementById('tNou');m.classList.add('show');
      m.querySelector('.sh-x').click();var r=[m.querySelectorAll('.sh-x').length,m.classList.contains('show')];
      shXInit();r.push(m.querySelectorAll('.sh-x').length);m.remove();return r;
    });
    assert(late[0]===1&&late[1]===false,'o fereastră nouă primește × și se închide cu el',late);
    assert(late[2]===1,'piesa nu se pune de două ori',late[2]);

    for(var i=0;i<SHEETS.length;i++){
      var S=SHEETS[i],id=S[2];
      section(tag+' '+S[0]);
      await page.evaluate(function(){['aziSheet','guideModal','digestModal','editModal','kpSheet'].forEach(function(k){var m=document.getElementById(k);if(m&&m.classList.contains('show'))m.click();});if(typeof sessionOpen!=='undefined'&&sessionOpen)closeSession();});
      await settle();
      var opened=await page.evaluate(function(a){try{eval(a.js);}catch(e){return 'eroare: '+e.message;}return document.getElementById(a.id).classList.contains('show');},{js:S[1],id:id});
      await settle();
      assert(opened===true,'se deschide',opened);
      if(opened!==true)continue;
      var x=await xState(id);
      assert(x.has&&x.count===1,'are un singur ×',x);
      assert(x.inView,'× e în ecran',x);
      assert(x.onTop,'× nu e acoperit de nimic',x);
      assert(x.w>=43.5&&x.h>=43.5,'× se atinge ușor (cel puțin 44 px)',[x.w,x.h]);
      assert(/^(Închide|Close)$/.test(x.label),'× are nume pentru cititorul de ecran',x.label);
      assert(x.textUnder.length===0,'× nu stă peste niciun text',x.textUnder);
      assert(x.band,'× stă pe o bandă plină, cât foaia de lată',x);
      assert(x.gap>=4,'la deschidere, primul rând începe sub bandă (nu tăiat de ea)',[x.gap,x.st]);
      if(!touch)assert(!x.focusX,'pe calculator focusul de la deschidere nu cade pe ×');
      if(i===1||i===2)await shot('foaie-'+i);
      // derulată până jos, × rămâne la vedere și deasupra conținutului
      var sc=await page.evaluate(function(id){var c=document.querySelector('#'+id+' .modal-content');var can=c.scrollHeight>c.clientHeight+20;c.scrollTop=c.scrollHeight;return can;},id);
      await settle();
      if(sc){
        var xs=await xState(id);
        assert(xs.inView&&xs.onTop,'după derulare, × e tot la vedere',xs);
        assert(xs.textUnder.length===0&&xs.band,'după derulare, textul trece pe sub bandă, nu pe lângă ×',xs.textUnder);
        if(i===1)await shot('foaie-derulata');
      }
      // × închide, cu un clic adevărat (cum atinge omul)
      await page.click('#'+id+' .sh-x');
      await settle();
      var still=await page.evaluate(function(id){return document.getElementById(id).classList.contains('show');},id);
      assert(still===false,'× închide fereastra',still);
      if(id==='aziSheet'){
        // ce face închiderea foii (onClose) se întâmplă și la ×, ca la atingerea în afară
        var cb=await page.evaluate(function(){window.__cb=0;openAziSheet('T','<p>x</p>',function(){window.__cb++;});document.querySelector('#aziSheet .sh-x').click();return [window.__cb,document.getElementById('aziSheet').classList.contains('show')];});
        assert(cb[0]===1&&cb[1]===false,'× face și ce face închiderea foii (o singură dată)',cb);
      }
      if(i===0){
        // atingerea în afară și Escape merg în continuare
        await page.evaluate(function(a){eval(a);},S[1]);await settle();
        await page.mouse.click(4,4);await settle();
        assert(!(await page.evaluate(function(id){return document.getElementById(id).classList.contains('show');},id)),'atingerea în afara foii închide în continuare');
        await page.evaluate(function(a){eval(a);},S[1]);await settle();
        await page.keyboard.press('Escape');await settle();
        assert(!(await page.evaluate(function(id){return document.getElementById(id).classList.contains('show');},id)),'Escape închide în continuare');
        // atingerea pe foaie (nu pe ×) nu o închide
        await page.evaluate(function(a){eval(a);},S[1]);await settle();
        await page.click('#aziSheetTtl');await settle();
        assert(await page.evaluate(function(){return document.getElementById('aziSheet').classList.contains('show');}),'atingerea pe titlul foii nu o închide');
      }
    }
    section(tag+' o foaie nouă pornește de sus');
    var top2=await page.evaluate(function(){
      var dk=schedule.filter(function(s){return exercises[s.exDay]&&exercises[s.exDay].list.length;})[0].exDay,n=encKey(exercises[dk].list[0].name);
      openGuideByName(n,dk);var c=document.querySelector('#guideModal .modal-content');c.scrollTop=c.scrollHeight;closeGuide();openGuideByName(n,dk);var g=c.scrollTop;closeGuide();
      showTab('program');planGearSheet();var a=document.querySelector('#aziSheet .modal-content');a.scrollTop=a.scrollHeight;closeAziSheet(true);planGoalSheet();var z=a.scrollTop;closeAziSheet(true);return [g,z];
    });
    assert(top2[0]===0&&top2[1]===0,'ghidul și foile se deschid de sus, nu de unde rămăsese cea dinainte',top2);
    // tastatura din antrenament: × nu scrie cifra (e „renunț”)
    section(tag+' tastatura: × înseamnă „renunț”');
    var kp=await page.evaluate(function(){
      var l=sessList(),i=0;l.forEach(function(e,j){if(e.star&&!i)i=j;});openSession(i);
      var before=sessCtx().v.kg;kpOpen('kg');kpKey('9');kpKey('9');document.querySelector('#kpSheet .sh-x').click();
      var r=[String(sessCtx().v.kg)===String(before),document.getElementById('kpSheet').classList.contains('show')];closeSession();return r;
    });
    assert(kp[0]&&kp[1]===false,'× închide tastatura fără să schimbe greutatea',kp);

    // ── v185: FOILE DESCHISE UNA DIN ALTA (cererea ownerului din 7 dec 2026: × din „Bara” îl scotea din Echipament,
    // iar după „Păstrez” Echipamentul se deschidea sus și trebuia să derulezi din nou). ×, atingerea în afară, Escape
    // și „Înapoi” te duc în foaia de dinainte, exact unde erai; o acțiune terminată închide tot.
    var S=function(){return page.evaluate(function(){var sh=document.getElementById('aziSheet'),c=sh.querySelector('.modal-content');
      return {open:sh.classList.contains('show'),ttl:document.getElementById('aziSheetTtl').textContent.trim(),y:Math.round(c.scrollTop),depth:aziSheetStack.length,guide:document.getElementById('guideModal').classList.contains('show')};});};
    var tap=async function(sel,txt){var l=page.locator(sel);if(txt)l=l.filter({hasText:txt});await l.first().scrollIntoViewIfNeeded();await l.first().click();await settle();};
    var scrollSheetTo=function(sel){return page.evaluate(function(sel){var c=document.querySelector('#aziSheet .modal-content'),el=c.querySelector(sel);if(!el)return -1;c.scrollTop=el.offsetTop-120;return Math.round(c.scrollTop);},sel);};
    var near=function(a,b){return Math.abs(a-b)<=6;};
    // unde era derulată foaia de dinainte în clipa în care s-a deschis cea nouă (atingerea poate derula puțin până la buton)
    var PY=function(){return page.evaluate(function(){var t=aziSheetStack[aziSheetStack.length-1];return t?Math.round(t.y):-1;});};
    var T=function(ro,en){return en?ro[1]:ro[0];};
    var EN=lang==='en';
    await page.evaluate(function(){showTab('program');window.scrollTo(0,0);});await settle();

    section(tag+' Echipament → Bara / Mânerul / Alt loc / Calculatorul: × te întoarce, unde erai');
    await page.evaluate(function(){planGearSheet();});await settle();
    var y0=await scrollSheetTo('.rb-gearrow.add');await settle();
    var e0=await S();
    assert(e0.open&&e0.depth===0&&y0>40,'Echipamentul e deschis și derulat până la bare',[e0,y0]);
    await tap('#aziSheet .rb-gearrow.add');
    var e1=await S(),p1=await PY();
    assert(e1.depth===1&&e1.y===0&&e1.ttl!==e0.ttl,'„+ Adaug o bară” se deschide ca foaie din Echipament, de sus',e1);
    await page.click('#aziSheet .sh-x');await settle();
    var e2=await S();
    assert(e2.open&&e2.ttl===e0.ttl&&e2.depth===0,'× din „Bară nouă” te întoarce în Echipament (nu-l închide)',e2);
    assert(p1>40&&near(e2.y,p1)&&near(p1,e0.y),'… exact unde erai derulat',[e2.y,p1,e0.y]);
    // „Păstrez” (cererea ownerului): bara nouă, înapoi în Echipament, unde erai
    await tap('#aziSheet .rb-gearrow.add');var p3=await PY();
    await page.fill('#gbName','Bara test');await page.fill('#gbKg','12');
    await tap('#aziSheet .rb-primary');
    var e3=await S();
    var hasBar=await page.evaluate(function(){return /Bara test/.test(document.getElementById('aziSheetBody').textContent);});
    assert(e3.open&&e3.ttl===e0.ttl&&e3.depth===0&&hasBar,'„Păstrez” la bară: înapoi în Echipament, cu bara nouă',[e3,hasBar]);
    assert(p3>40&&near(e3.y,p3),'… și nu mai sare sus',[e3.y,p3]);
    // atingerea în afară și Escape fac la fel
    await tap('#aziSheet .rb-gearrow.add');var p4=await PY();
    await page.mouse.click(4,4);await settle();
    var e4=await S();assert(e4.open&&e4.ttl===e0.ttl&&p4>40&&near(e4.y,p4),'atingerea în afara foii din Echipament te întoarce în el, unde erai',e4);
    await tap('#aziSheet .rb-gearrow.add');var p5=await PY();
    await page.keyboard.press('Escape');await settle();
    var e5=await S();assert(e5.open&&e5.ttl===e0.ttl&&p5>40&&near(e5.y,p5),'Escape te întoarce în Echipament',e5);
    // „Gata” de jos, la fel ca ×: înapoi în foaia de dinainte
    await tap('#aziSheet .rb-gearrow.add');var p5b=await PY();
    await tap('#aziSheet .sh-done');
    var e5b=await S();assert(e5b.open&&e5b.ttl===e0.ttl&&e5b.depth===0&&near(e5b.y,p5b),'„Gata” din foaia barei: înapoi în Echipament, unde erai',e5b);
    // „Înapoi” din foaia barei
    await tap('#aziSheet .rb-gearrow.add');var p6=await PY();
    await tap('#aziSheet .rb-textbtn',T(['Înapoi','Back'],EN));
    var e6=await S();assert(e6.open&&e6.ttl===e0.ttl&&p6>40&&near(e6.y,p6),'„Înapoi” din foaia barei: în Echipament, unde erai',e6);
    // mânerul ganterei: alegi, înapoi unde erai
    var yH=await scrollSheetTo('.rb-opts .rb-opt');await settle();
    var eh0=await S();
    var hasDb=await page.evaluate(function(){return [].some.call(document.querySelectorAll('#aziSheet .rb-opt'),function(b){return /gearDbSheet/.test(b.getAttribute('onclick')||'');});});
    if(hasDb){
      await page.evaluate(function(){var b=[].filter.call(document.querySelectorAll('#aziSheet .rb-opt'),function(b){return /gearDbSheet/.test(b.getAttribute('onclick')||'');})[0];b.scrollIntoView({block:'center'});});
      await settle();var eh1=await S();
      await page.locator('#aziSheet .rb-opt[onclick*="gearDbSheet"]').first().click();await settle();
      var eh2=await S(),ph=await PY();assert(eh2.depth===1&&eh2.y===0,'„Cu discuri” deschide mânerul ca foaie din Echipament',eh2);
      await page.locator('#aziSheet .rb-pill').filter({hasText:'2,5'}).or(page.locator('#aziSheet .rb-pill').filter({hasText:'2.5'})).first().click();await settle();
      var eh3=await S();assert(eh3.open&&eh3.ttl===e0.ttl&&eh3.depth===0&&ph>40&&near(eh3.y,ph),'mânerul ales: înapoi în Echipament, unde erai',[eh3,ph]);
    }
    // calculatorul din Echipament → „Barele și discurile de aici” → × → calculator → × → Echipament → × închide
    await page.evaluate(function(){document.querySelector('#aziSheet .modal-content').scrollTop=0;});await settle();
    var yc=await scrollSheetTo('.rb-calclink');await settle();var ec0=await S();
    if(yc>=0){
      await tap('#aziSheet .rb-calclink');
      var ec1=await S();assert(ec1.depth===1&&ec1.y===0,'calculatorul se deschide din Echipament, de sus',ec1);
      var hasGl=await page.locator('#aziSheet .rb-gearlink').count();
      if(hasGl){
        await tap('#aziSheet .rb-gearlink');
        var ec2=await S();assert(ec2.depth===2,'„Barele și discurile de aici” se deschide din calculator',ec2);
        await page.click('#aziSheet .sh-x');await settle();
        var ec3=await S();assert(ec3.open&&ec3.ttl===ec1.ttl&&ec3.depth===1,'× te întoarce în calculator',ec3);
      }
      await page.click('#aziSheet .sh-x');await settle();
      var ec4=await S();assert(ec4.open&&ec4.ttl===e0.ttl&&ec4.depth===0&&near(ec4.y,ec0.y),'× din calculator te întoarce în Echipament, unde erai',[ec4,ec0.y]);
    }
    // + Alt loc: × înapoi; locul nou păstrat → înapoi în Echipament, pe locul nou
    await page.evaluate(function(){document.querySelector('#aziSheet .modal-content').scrollTop=0;});await settle();
    await tap('#aziSheet .rb-places .rb-pill.add');
    var ea1=await S();assert(ea1.depth===1,'„+ Alt loc” se deschide din Echipament',ea1);
    await page.click('#aziSheet .sh-x');await settle();
    var ea2=await S();assert(ea2.open&&ea2.ttl===e0.ttl&&ea2.depth===0,'× din „Alt loc” te întoarce în Echipament',ea2);
    await tap('#aziSheet .rb-places .rb-pill.add');
    await page.fill('#plName','La Andrei');await tap('#aziSheet .rb-primary');
    var ea3=await S(),sel=await page.evaluate(function(){var b=document.querySelector('#aziSheet .rb-places .rb-pill.on');return b?b.textContent:'';});
    assert(ea3.open&&ea3.ttl===e0.ttl&&ea3.depth===0&&/Andrei/.test(sel),'locul nou: înapoi în Echipament, cu locul nou ales',[ea3,sel]);
    // reîmprospătarea foii (un disc atins) o lasă unde e
    var yd=await scrollSheetTo('.rb-plchips.disc');await settle();var ed0=await S();
    await page.locator('#aziSheet .rb-plchips.disc .rb-pill').nth(1).click();await settle();
    var ed1=await S();assert(near(ed1.y,ed0.y),'un disc atins în Echipament nu sare sus',[ed1.y,ed0.y]);
    await shot('echipament-inapoi');
    // × din Echipament închide tot
    await page.click('#aziSheet .sh-x');await settle();
    var ez=await S();assert(!ez.open&&ez.depth===0,'× din Echipament îl închide',ez);
    assert(await page.evaluate(function(){return _gearPlan===false;}),'… și ce face închiderea lui');
    // o acțiune terminată dintr-o foaie din foaie închide tot (și foile de dedesubt își fac închiderea)
    var all=await page.evaluate(function(){planGearSheet();gearSub();gearBarEdit(-1);var d=aziSheetStack.length;closeAziSheet(true);return [d,aziSheetStack.length,_gearPlan,document.getElementById('aziSheet').classList.contains('show')];});
    assert(all[0]===1&&all[1]===0&&all[2]===false&&all[3]===false,'închiderea de tot golește și foile de dedesubt',all);

    section(tag+' Variantele unui exercițiu → o variantă / Cum se face');
    var hasAlt=await page.evaluate(function(){showTab('program');var dk=schedule.filter(function(s){return exercises[s.exDay]&&exercises[s.exDay].list.some(function(e){var o=swapOptions(e.name,s.exDay,99);return o&&o.alts.length>1;});})[0];
      if(!dk)return false;dk=dk.exDay;var e=exercises[dk].list.filter(function(e){var o=swapOptions(e.name,dk,99);return o&&o.alts.length>1;})[0];planExSheet(dk,encKey(e.name),1);return true;});
    await settle();
    if(hasAlt){
      var yv=await page.evaluate(function(){var c=document.querySelector('#aziSheet .modal-content'),b=[].filter.call(c.querySelectorAll('.rb-opt'),function(b){return /planAltView/.test(b.getAttribute('onclick')||'');});var el=b[b.length-1];c.scrollTop=el.offsetTop-200;return Math.round(c.scrollTop);});
      await settle();var v0=await S();
      await page.evaluate(function(){var b=[].filter.call(document.querySelectorAll('#aziSheet .rb-opt'),function(b){return /planAltView/.test(b.getAttribute('onclick')||'');});b[b.length-1].click();});await settle();
      var v1=await S();assert(v1.depth===1&&v1.y===0,'o variantă se deschide din listă, de sus',v1);
      await page.click('#aziSheet .sh-x');await settle();
      var v2=await S();assert(v2.open&&v2.ttl===v0.ttl&&near(v2.y,v0.y),'× din variantă: înapoi în listă, unde erai',[v2,v0.y]);
      await page.evaluate(function(){var b=[].filter.call(document.querySelectorAll('#aziSheet .rb-opt'),function(b){return /planAltView/.test(b.getAttribute('onclick')||'');});b[b.length-1].click();});await settle();
      await tap('#aziSheet .rb-textbtn',T(['Înapoi la variante','Back to the options'],EN));
      var v3=await S();assert(v3.open&&v3.ttl===v0.ttl&&near(v3.y,v0.y),'„Înapoi la variante”: în listă, unde erai',[v3,v0.y]);
      // Cum se face → Ghidul → × → înapoi în foaia exercițiului (lista de variante are foaia ei de la v241)
      await page.evaluate(function(){var dk=schedule.filter(function(s){return exercises[s.exDay]&&exercises[s.exDay].list.length&&exercises[s.exDay].list[0].star;})[0].exDay;closeAziSheet(true);planExSheet(dk,encKey(exercises[dk].list[0].name));});await settle();
      await page.evaluate(function(){document.querySelector('#aziSheet .modal-content').scrollTop=0;});await settle();
      await page.evaluate(function(){var b=[].filter.call(document.querySelectorAll('#aziSheet .rb-opt'),function(b){return /aziToGuide/.test(b.getAttribute('onclick')||'');})[0];b.click();});await settle();
      var g1=await S();assert(g1.guide&&!g1.open,'„Cum se face” deschide Ghidul',g1);
      await page.click('#guideModal .sh-x');await settle();
      var g2=await S();assert(!g2.guide&&g2.open&&g2.ttl===v0.ttl,'× din Ghid te întoarce în foaia exercițiului',g2);
      await page.click('#aziSheet .sh-x');await settle();
      assert(!(await S()).open,'× din foaia exercițiului o închide');
    }

    section(tag+' Spune-i antrenorului → Mă doare / Altceva');
    await page.evaluate(function(){showTab('azi');openTellCoach();});await settle();
    var t0=await S();
    await page.evaluate(function(){var b=[].filter.call(document.querySelectorAll('#aziSheet .rb-tell'),function(b){return /openCarePain\('lovit'/.test(b.getAttribute('onclick')||'');})[0];b.click();});await settle();
    var t1=await S();assert(t1.depth===1&&t1.ttl!==t0.ttl,'„M-am lovit” se deschide din listă',t1);
    await page.click('#aziSheet .sh-x');await settle();
    var t2=await S();assert(t2.open&&t2.ttl===t0.ttl&&t2.depth===0,'× te întoarce în „Spune-i antrenorului”',t2);
    await page.evaluate(function(){var b=[].filter.call(document.querySelectorAll('#aziSheet .rb-tell'),function(b){return /openCarePain\('lovit'/.test(b.getAttribute('onclick')||'');})[0];b.click();});await settle();
    await tap('#aziSheet .rb-textbtn',T(['Înapoi','Back'],EN));
    var t3=await S();assert(t3.open&&t3.ttl===t0.ttl&&t3.depth===0,'„Înapoi” te întoarce în listă (nu o deschide a doua oară)',t3);
    await page.evaluate(function(){var b=[].filter.call(document.querySelectorAll('#aziSheet .rb-tell'),function(b){return /tellNote/.test(b.getAttribute('onclick')||'');})[0];b.click();});await settle();
    await page.fill('#tellNoteIn','am dormit puțin');
    await page.click('#aziSheet .sh-x');await settle();
    var t4=await S(),saved=await page.evaluate(function(){return rateNoteData.energy||'';});
    assert(t4.open&&t4.ttl===t0.ttl&&/dormit/.test(saved),'„Altceva”: × păstrează nota și te întoarce în listă',[t4,saved]);
    await page.click('#aziSheet .sh-x');await settle();
    assert(!(await S()).open,'× din listă o închide');

    section(tag+' Cum te simți azi → Spune-i antrenorului: × înapoi, cu ce scriseseși');
    await page.evaluate(function(){showTab('azi');aziChip('stare');});await settle();
    var f0=await S();
    await page.fill('#noteEnergy','cafea târziu');
    await page.evaluate(function(){var b=[].filter.call(document.querySelectorAll('#aziSheet button'),function(b){return /openTellCoach/.test(b.getAttribute('onclick')||'');})[0];b.click();});await settle();
    var f1=await S();assert(f1.depth===1&&f1.ttl!==f0.ttl,'„Spune-i antrenorului” se deschide din „Cum te simți azi”',f1);
    await page.click('#aziSheet .sh-x');await settle();
    var f2=await S(),nv=await page.evaluate(function(){var i=document.getElementById('noteEnergy');return i?i.value:null;});
    assert(f2.open&&f2.ttl===f0.ttl&&f2.depth===0&&nv==='cafea târziu','× te întoarce în „Cum te simți azi”, cu nota scrisă',[f2,nv]);
    await page.click('#aziSheet .sh-x');await settle();
    assert(await page.evaluate(function(){return !document.getElementById('aziSheet').classList.contains('show')&&rateNoteData.energy==='cafea târziu';}),'nota rămâne salvată după închidere');

    section(tag+' Iau totul de la capăt: pasul 2 → × înapoi la pasul 1');
    await page.evaluate(function(){showTab('setari');setResetSheet();});await settle();
    var r0=await S();
    await tap('#aziSheet .rb-textbtn',T(['Șterg tot','Delete everything'],EN));
    var r1=await S();assert(r1.depth===1,'pasul 2 se deschide din pasul 1',r1);
    await page.click('#aziSheet .sh-x');await settle();
    var r2=await S();assert(r2.open&&r2.depth===0&&r2.ttl===r0.ttl,'× din pasul 2 te întoarce la pasul 1 (nu se șterge nimic)',r2);
    await page.click('#aziSheet .sh-x');await settle();

    section(tag+' Ecranele: „Înapoi” te pune unde erai');
    await page.setViewportSize({width:w,height:420});await settle();
    var scr=await page.evaluate(function(){
      var out={};
      function down(){var y=Math.max(0,Math.min(document.documentElement.scrollHeight-innerHeight,400));window.scrollTo(0,y);return window.scrollY;}
      showTab('program');var y=down();var dk=schedule.filter(function(s){return exercises[s.exDay]&&exercises[s.exDay].list.length;})[0].exDay;
      planDay(schedule.map(function(s){return s.exDay;}).indexOf(dk));var inY=window.scrollY;planGo('main');out.plan=[y,window.scrollY,inY];
      showTab('progres');y=down();progGo('forma');inY=window.scrollY;progGo('main');out.prog=[y,window.scrollY,inY];
      showTab('setari');y=down();setGo('copie');inY=window.scrollY;setGo('main');out.set=[y,window.scrollY,inY];
      showTab('progres');y=down();jurOpen();inY=window.scrollY;jurBack();out.jur=[y,window.scrollY,inY];
      showTab('azi');window.scrollTo(0,0);return out;
    });
    Object.keys(scr).forEach(function(k){var a=scr[k];
      if(a[0]>0){assert(a[2]===0,k+': ecranul nou pornește de sus',a);assert(Math.abs(a[1]-a[0])<=2,k+': „Înapoi” te pune unde erai',a);}
    });
    await page.setViewportSize({width:w,height:740});await settle();

    section(tag+' întrebările din Plan');
    var before=await page.evaluate(function(){return localStorage.getItem('custom_program');});
    await page.evaluate(function(){showTab('program');obOpen('plan');});await settle();
    var ob=await page.evaluate(function(){var o=document.getElementById('onboarding'),b=o.querySelector('.sh-x'),r=b.getBoundingClientRect(),hd=o.querySelector('.ob-hd .ob-n').getBoundingClientRect(),t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
      return {vis:r.width>0&&r.top>=0&&r.right<=innerWidth+0.5,onTop:!!(t&&(t===b||b.contains(t))),label:b.getAttribute('aria-label'),clash:hd.right>b.querySelector('i').getBoundingClientRect().left};});
    assert(ob.vis&&ob.onTop,'„Răspund la întrebări” are × la vedere',ob);
    assert(!ob.clash,'× nu stă peste „1 din 5”',ob);
    assert(/Renunț|Cancel/.test(ob.label),'× spune că planul rămâne cum era',ob.label);
    await shot('intrebari');
    await page.evaluate(function(){obSet('goal','masa');});await settle();
    await page.click('#onboarding .sh-x');await settle();
    var obc=await page.evaluate(function(){return [document.getElementById('onboarding').classList.contains('show'),obSt,localStorage.getItem('custom_program')];});
    assert(obc[0]===false&&obc[1]===null,'× închide întrebările',obc.slice(0,2));
    assert(obc[2]===before,'planul rămâne neschimbat');
    // „nu mai ești începător” deschide direct „Planul tău”: are × la vedere, fără să derulezi
    await page.evaluate(function(){levelUpOpen();});await settle();
    var obScroll=function(){return page.evaluate(function(){var o=document.getElementById('onboarding');o.scrollTop=o.scrollHeight;return new Promise(function(ok){setTimeout(function(){
      var b=o.querySelector('.sh-x'),r=b.getBoundingClientRect(),hd=b.closest('.ob-hd'),hr=hd.getBoundingClientRect(),t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2),
        bg=getComputedStyle(hd).backgroundColor;
      ok({scrolled:o.scrollTop>0,vis:r.top>=0&&r.bottom<=innerHeight,onTop:!!(t&&(t===b||b.contains(t))),band:hr.top<=0.5&&hr.width>=innerWidth-1&&!/rgba\(.*,\s*0\)$/.test(bg)&&bg!=='transparent'});},30);});});};
    var lv=await page.evaluate(function(){var o=document.getElementById('onboarding');if(!o.classList.contains('show'))return {open:false};var b=o.querySelector('.sh-x'),r=b.getBoundingClientRect();return {open:true,step:obSt&&obSt.step,vis:r.width>0&&r.top>=0&&r.bottom<=innerHeight};});
    if(lv.open){
      assert(lv.vis,'„Planul tău” (nivelul următor) are × la vedere',lv);
      var ls=await obScroll();
      if(ls.scrolled)assert(ls.vis&&ls.onTop&&ls.band,'„Planul tău” derulat: × rămâne sus, pe o bandă plină',ls);
      await shot('planul-tau');
      await page.click('#onboarding .sh-x');await settle();
      assert(await page.evaluate(function(b){return !document.getElementById('onboarding').classList.contains('show')&&localStorage.getItem('custom_program')===b;},before),'× iese din „Planul tău” fără să schimbe planul');
    }
    // prima pornire: fără × (planul trebuie făcut)
    await page.evaluate(function(){obOpen('first');});await settle();
    var first=await page.evaluate(function(){return document.querySelectorAll('#onboarding .sh-x').length;});
    assert(first===0,'la prima pornire nu apare ×',first);
    await page.evaluate(function(){obSt.step=3;obRender();});
    assert(await page.evaluate(function(){return document.querySelectorAll('#onboarding .sh-x').length;})===0,'nici mai departe, la prima pornire');
    await page.evaluate(function(){obClose();});

    assert(errors.length===0,'fără erori în pagină',errors.slice(0,3));
    await ctx.close();
  }
  await run('ro','light',375,true);
  await run('en','dark',320,true);
  await run('ro','dark',375,false);
  await run('en','light',1024,false);
  await browser.close();
  console.log('\n'+(fail?'✗':'✓')+' închiderea: '+pass+' trecute · '+fail+' FAIL');
  process.exit(fail?1:0);
})().catch(function(e){console.error(e);process.exit(1);});
