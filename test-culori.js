// Verificările v240, „culorile cerului” (ownerul, 26 dec 2026: „alte culori la butoane, un pic mai frumoase… culorile în gradient… să fie caldă”).
// Ce se păzește, pe toate cele 9 culori, deschis și închis:
//   - literele se citesc (cel puțin 4,5:1) la AMBELE capete ale fiecărui gradient: butonul plin, vălul de sus, antetele, butoanele secundare, insignele;
//   - Contrast rămâne fără gradient; bara telefonului are culoarea marginii de sus;
//   - salutul: după ora cerului, pe nume dacă omul și l-a scris, niciodată rupt pe ecran îngust; după antrenament ecranul se liniștește.
//   node test-culori.js        (are nevoie de Playwright cu Chromium; SHOTS=dosar salvează și capturi)
var fs=require('fs'),path=require('path');
var pw;try{pw=require('playwright');}catch(e){console.log('Lipsește Playwright (npm i playwright). Verificările nu au rulat.');process.exit(1);}
var ROOT=__dirname,pass=0,fail=0,SHOTS=process.env.SHOTS||'';
function assert(c,msg,got){if(c){pass++;}else{fail++;console.log('  ✗ '+msg+(got!==undefined?'  → '+JSON.stringify(got):''));}}
var TYPES={js:'application/javascript',html:'text/html; charset=utf-8',json:'application/json',png:'image/png',woff2:'font/woff2'};
var TH=['','mare','padure','maslin','pamant','visina','liliac','ardezie','contrast'];
function seed(o){
  localStorage.clear();var S=function(k,v){localStorage.setItem(k,v);},p={sex:'M',age:35,height:180,weight:83,bodySet:1};if(o.name)p.name=o.name;
  S('onboarding_done','1');S('installHintDismissed','1');S('app_lang',o.lang||'ro');S('app_mode',o.dark?'dark':'light');if(o.theme)S('app_theme',o.theme);S('kp_used','1');
  S('legacy_program','1');S('program_cycle_start','2026-11-02');S('user_profile',JSON.stringify(p));
  var st={version:1,rows:[]},L=['Goblet squat','Sumo squat cu ganteră','Îndreptări românești cu gantere','Step-back lunges','Ridicări pe vârfuri'];
  ['17.11.2026','24.11.2026','01.12.2026'].concat(o.done?['08.12.2026']:[]).forEach(function(d,i){var q=d.split('.'),t=+new Date(+q[2],q[1]-1,+q[0],17,30);L.forEach(function(nm){for(var s=1;s<=4;s++){t+=100000;st.rows.push({type:'antrenament',date:d,day:'MARȚI',exercise:nm,set:s,reps:9,kg:12+2*i,note:'',ts:t,sts:t});}});});
  S('fitness_jurnal_v1',JSON.stringify(st));
}
(async function(){
  var browser=await pw.chromium.launch();
  async function open(o){
    var ctx=await browser.newContext({viewport:{width:o.w||375,height:o.h||760},locale:'ro-RO',timezoneId:'Europe/Bucharest',isMobile:true,hasTouch:true,reducedMotion:'reduce'});
    await ctx.route('http://app.local/**',function(r){
      var p=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html',f=path.join(ROOT,p);
      if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
    });
    await ctx.route(/^(?!http:\/\/app\.local)/,function(r){return r.abort();});
    var page=await ctx.newPage();page.errs=[];page.on('pageerror',function(e){page.errs.push(e.message);});
    await page.clock.install({time:new Date('2026-12-08T'+(o.at||'18:40')+':00+02:00')});
    await page.goto('http://app.local/index.html');await page.evaluate(seed,o);await page.reload();
    await page.waitForFunction(function(){return typeof aziHi==='function'&&document.querySelector('#azi-content .rb-say');});await page.clock.runFor(900);
    page.gata=async function(n){assert(!page.errs.length,n+': fără erori',page.errs);if(SHOTS){fs.mkdirSync(SHOTS,{recursive:true});await page.screenshot({path:path.join(SHOTS,n+'.png')});}await ctx.close();};
    return page;
  }
  console.log('Contrastul, pe toate culorile');
  var p=await open({});
  var R=await p.evaluate(function(TH){
    // culoarea adevărată a unui token, citită de pe un element (color-mix e socotit de browser)
    var el=document.createElement('i');document.body.appendChild(el);
    el.style.transition='none';
    var col=function(v){el.style.color='';el.style.color=v;var s=getComputedStyle(el).color,n=s.slice(s.indexOf('(')+1).match(/[\d.]+(?:e-?\d+)?/g).map(Number);return n.slice(0,3).map(function(x){return Math.round(/^color/.test(s)?x*255:x);});};
    var lum=function(c){var a=c.map(function(v){v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);});return .2126*a[0]+.7152*a[1]+.0722*a[2];};
    var cr=function(a,b){var x=lum(col(a)),y=lum(col(b));return Math.round((Math.max(x,y)+.05)/(Math.min(x,y)+.05)*100)/100;};
    var out=[];
    TH.forEach(function(t){['light','dark'].forEach(function(m){
      if(t)localStorage.setItem('app_theme',t);else localStorage.removeItem('app_theme');localStorage.setItem('app_mode',m);applyTheme(t);
      var o={k:(t||'bleumarin')+' '+m,t:t,c:{}};
      [['plin 0','--acc-fg','--acc'],['plin 1','--acc-fg','--acc-to'],['mic pe văl','--muted','--veil'],['text pe văl','--text','--veil'],['buton pe văl','--acc','--veil'],['mic pe antet','--muted','--band']].forEach(function(x){o.c[x[0]]=cr('var('+x[1]+')','var('+x[2]+')');});
      var th=themeById(t);if(th.p)o.c['insigna 1']=cr('#fff',SKY.mix(th.acc,th.p,.28));
      o.p=getComputedStyle(document.documentElement).getPropertyValue('--p').trim().toUpperCase()===(th.p||'#8E7CF0').toUpperCase();
      var bg=themeById(t)[m==='dark'?'dbg':'bg'];
      ['dimineata','zi','seara','noapte'].forEach(function(z){var s=SKY.scene(t,m==='dark',bg,z,'normal');o[z]=(s.match(/<linearGradient id="skg\d+"/g)||[]).length;});
      showTab('program');o.plan=getComputedStyle(document.getElementById('app')).backgroundImage;temaSus();o.bar=document.querySelector('meta[name="theme-color"]').content.toUpperCase();var v=col('var(--veil)');o.veil='#'+v.map(function(x){return (x<16?'0':'')+x.toString(16);}).join('').toUpperCase();o.bg=bg.toUpperCase();
      showTab('azi');temaSus();o.bar0=document.querySelector('meta[name="theme-color"]').content.toUpperCase();
      o.over=document.documentElement.scrollWidth-innerWidth;
        // ultima pagină a rezumatelor are culorile ei: butonul ei plin nu ia capătul culorii temei
      var n=document.createElement('div');n.className='rz-night';document.body.appendChild(n);n.appendChild(el);o.c['plin, noaptea 0']=cr('var(--acc-fg)','var(--acc)');o.c['plin, noaptea 1']=cr('var(--acc-fg)','var(--acc-to)');document.body.appendChild(el);n.remove();
      // soarele e auriu deschis, nu maro sau ruginiu (Ardezie, Vișină și Mare îl aveau stins până la v240)
      if(t!=='contrast')['dimineata','seara'].forEach(function(z){var c=SKY.tones(t,m==='dark',bg,z);o['soare '+z]=lum(col(c.sun))>=(m==='dark'?.2:.45);});
    out.push(o);
    });});
    return out;
  },TH);
  var near=function(a,b){return [1,3,5].every(function(i){return Math.abs(parseInt(a.substr(i,2),16)-parseInt(b.substr(i,2),16))<=2;});};
  R.forEach(function(o){
    var con=o.t==='contrast';
    Object.keys(o.c).forEach(function(k){assert(o.c[k]>=4.5,o.k+': '+k+' se citește',o.c[k]);});
    if(!con)assert(o['soare dimineata']&&o['soare seara'],o.k+': soarele luminează');
    assert(o.p,o.k+': perechea din CSS e aceeași cu cea din THEMES');
    ['dimineata','zi','seara','noapte'].forEach(function(z){assert(o[z]===(con?0:1),o.k+': cerul, '+z,o[z]);});
    assert(con?o.plan==='none':/gradient/.test(o.plan),o.k+': partea de sus din Plan',o.plan);
    assert(near(o.bar,con?o.bg:o.veil),o.k+': bara telefonului pe Plan',[o.bar,o.veil]);assert(o.bar0===o.bg,o.k+': bara telefonului pe Azi',[o.bar0,o.bg]);
    assert(o.over<=0,o.k+': nimic nu iese din ecran',o.over);
  });
  var mn=R.reduce(function(m,o){Object.keys(o.c).forEach(function(k){if(o.c[k]<m[0])m=[o.c[k],o.k+', '+k];});return m;},[99]);console.log('  cel mai mic contrast: '+mn[0]+' ('+mn[1]+')');
  await p.gata('culori');

  console.log('Salutul');
  var hi=function(q){return q.evaluate(function(){var h=document.querySelector('#azi-content .rb-hi'),r=h.getBoundingClientRect(),l=[].filter.call(h.children,function(x){return x.getBoundingClientRect().top<r.bottom-4;});return {t:l.map(function(x){return x.textContent;}).join('').replace(/\u00a0/g,' '),h:Math.round(document.querySelector('#azi-content .rb-cap').getBoundingClientRect().height),over:document.documentElement.scrollWidth-innerWidth,rows:document.querySelectorAll('#azi-content .rb-two').length,say:document.querySelector('#azi-content .rb-say').innerText.replace(/\s+/g,' ').trim(),dots:document.querySelectorAll('#azi-content .rb-state').length};});};
  var C=[['07:30','Ana','Bună dimineața, Ana'],['13:00','Ana','Bună ziua, Ana'],['18:40','Ana Maria','Bună seara, Ana'],['22:30','','Bună seara'],['00:30','Ana','Bună seara, Ana'],['18:40','<b>x','Bună seara, <b>x']];
  for(var i=0;i<C.length;i++){p=await open({at:C[i][0],name:C[i][1]});var a=await hi(p);assert(a.t===C[i][2],'salutul la '+C[i][0],a.t);assert(a.rows===1,'înainte de antrenament: „De ce așa?” rămâne');await p.gata('salut'+i);}
  p=await open({at:'07:30',name:'Alexandrina-Constantina',w:320,h:568});var b=await hi(p);assert(b.t==='Bună dimineața'&&b.h<30&&b.over<=0,'320 px, nume lung: rămâne doar salutul, pe un rând',b);await p.gata('nume-lung');
  p=await open({name:'Ana',lang:'en'});b=await hi(p);assert(b.t==='Good evening, Ana','engleza',b.t);await p.gata('en');

  console.log('După antrenament');
  p=await open({name:'Ana',done:1});b=await hi(p);assert(b.say==='Gata pe azi. Ne vedem joi.','spune când ne vedem',b.say);assert(!b.rows&&!b.dots,'nu mai întreabă cât de greu și cum ai dormit',b);
  b=await p.evaluate(function(){aziRate('sleep',4);renderToday();return document.querySelectorAll('#azi-content .rb-state').length;});assert(b===2,'ce ai notat despre somn rămâne la vedere',b);b=await p.evaluate(function(){return {row:/Dimineața/.test((document.querySelector('#azi-content .rb-move:last-of-type')||{}).innerText)||[].some.call(document.querySelectorAll('#azi-content .rb-move'),function(x){return /Dimineața/.test(x.innerText);}),blk:document.querySelectorAll('#azi-content .rb-mornlow').length};});assert(b.row&&!b.blk,'seara, rutina nefăcută de dimineață e doar un rând',b);await p.gata('gata');
  p=await open({done:1,lang:'en'});b=await hi(p);assert(b.say==='Done for today. See you on Thursday.','engleza, după antrenament',b.say);await p.gata('gata-en');

  console.log('Numele, din Setări');
  p=await open({});
  b=await p.evaluate(function(){showTab('setari');setNameSheet();document.getElementById('setNm').value='  Mara ';setNameSave();var r=document.getElementById('set-content').innerText;showTab('azi');return {row:/Cum îți spun\s+Mara/.test(r),hi:document.querySelector('.rb-hi').textContent.replace(/\u00a0/g,' '),h:getProfile().height};});
  assert(b.row&&b.hi==='Bună seara, Mara'&&b.h===180,'numele se păstrează, restul profilului rămâne',b);
  b=await p.evaluate(function(){showTab('setari');setNameSheet();document.getElementById('setNm').value='';setNameSave();showTab('azi');return document.querySelector('.rb-hi').textContent;});assert(b==='Bună seara','numele șters: rămâne salutul',b);
  await p.gata('nume');
  await browser.close();
  console.log(fail?('\n'+fail+' verificări picate din '+(pass+fail)):('\nToate cele '+pass+' verificări trec.'));process.exit(fail?1:0);
})();
