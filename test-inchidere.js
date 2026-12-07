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
//   – pe calculator, focusul de la deschidere nu cade pe ×.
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
