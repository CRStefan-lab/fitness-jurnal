/* MOTORUL PLANULUI (cerut de owner pe 26 dec 2026: „planul să ți-l facă susținut de dovezi, iar apoi, pe limitările corpului tău, ale
   timpului sau ale locului, să facă mici ajustări, dar nu după preferințe”).
   Un singur loc pentru: câte seturi cere fiecare obiectiv la fiecare mușchi, ce lucrează fiecare exercițiu, șablonul săptămânii,
   împărțirea seturilor și verdictul („ce acoperă planul”). Funcții pure, fără ecran. UMD: window.Motor + Node. */
(function(root){
'use strict';

/* 1. ȚINTELE: seturi pe săptămână pe mușchi. Un set în care mușchiul lucrează direct = 1, unul în care doar ajută = ½ (așa numără și
   Pelland 2025, metoda care se potrivește cel mai bine cu rezultatele).
   masa: cel puțin 10 pe mușchii mari (ACSM 2026; peste, fiecare set aduce tot mai puțin). Începătorul crește din mai puțin: 8.
   recomp (tonifiere): 8 = între sănătate și masă, alegerea noastră: vrei mușchi, dar mănânci cam cât consumi.
   fit și slabit: 6 = două-trei seturi pe ședință, de două ori pe săptămână (ACSM 2026). Prag ales de noi, nu „cel mai bun” dovedit.
   floor = sub atât rezultatele vin greu (4 seturi; Iversen 2021, Pelland 2025); enough = de aici spunem „destul”: tot 4, iar la „Masă
   musculară”, după primele luni, 7. Mușchii mici n-au prag:
   îi lucrează și exercițiile mari. Umerii sunt aici fiindcă partea din față lucrează la orice împins.
   Cel mult 4 seturi din același exercițiu. */
var BIG=['piept','spate','coapse','ischio','fesieri'];
var SMALL=['umeri','umarspate','biceps','triceps','gambe','core'];
var MUSCLES=BIG.concat(SMALL),FLOOR=4,FREQ=2,MAX_SETS=4;
var TARGETS={fit:{big:6,small:3,minutes:50},slabit:{big:6,small:3,minutes:50},recomp:{big:8,small:4,minutes:50},masa:{big:10,small:6,minutes:55},masa1:{big:8,small:4,minutes:50}};
function goalOf(g){return g==='fit'||g==='slabit'||g==='masa'?g:'recomp';}
function targetsFor(goal,exp){
  var g=goalOf(goal),t=TARGETS[g==='masa'&&exp==='incepator'?'masa1':g],m={};
  BIG.forEach(function(k){m[k]={want:t.big,floor:FLOOR,enough:t.big>=10?7:FLOOR};});SMALL.forEach(function(k){m[k]={want:t.small,floor:0,enough:0};});
  return {goal:g,big:t.big,small:t.small,muscles:m,minutes:t.minutes,maxEx:exp==='incepator'?4:5,sets:20};
}

/* 2. CE LUCREAZĂ UN EXERCIȚIU: {mușchi: 1 | 0,5}. Ridicările de bazin aproape că nu lucrează spatele coapsei (Plotkin 2023), deci nu-l numără. */
var LOAD={
  push_h:{piept:1,triceps:.5,umeri:.5},push_v:{umeri:1,triceps:.5},izo_piept:{piept:1},izo_umeri:{umeri:1},triceps:{triceps:1},
  squat:{coapse:1,fesieri:.5},lunge:{coapse:1,fesieri:1},hinge:{ischio:1,fesieri:.5},glute:{fesieri:1},
  pull:{spate:1,biceps:.5},spate_post:{umarspate:1},biceps:{biceps:1},gambe:{gambe:1},core:{core:1},lombar:{}
};
var LOAD_ID={
  bw_glute_bridge:{fesieri:1,ischio:.5},bw_single_bridge:{fesieri:1,ischio:.5},mini_lateral:{fesieri:.5},gym_leg_extension:{coapse:1},
  bara_deadlift:{fesieri:1,ischio:1},pr_dips:{triceps:1,piept:1,umeri:.5},bw_flotari_inguste:{triceps:1,piept:.5},
  bw_dips_banca:{triceps:1,piept:.5},bw_row_supinat:{biceps:1,spate:1}
};
function loadOf(ex){
  if(!ex)return {};
  if(LOAD_ID[ex.id])return LOAD_ID[ex.id];
  if(ex.half)return {spate:.5,piept:.5};
  if(ex.pattern==='hinge'&&ex.sub==='knee')return {ischio:1};
  if(ex.pattern==='pull'&&ex.sub==='h')return {spate:1,biceps:.5,umarspate:.5};
  return LOAD[ex.pattern]||{};
}
// days = [[{ex, sets, star}]] → {sets:{mușchi:n}, days:{mușchi: în câte zile lucrează, direct sau ca ajutor}, direct:{mușchi: e lucrat direct?}}
function volumeOf(days){
  var v={},d={},dir={};MUSCLES.forEach(function(m){v[m]=0;d[m]=0;});
  (days||[]).forEach(function(list){
    var q={};
    (list||[]).forEach(function(e){var l=loadOf(e.ex),n=+e.sets||0;if(!(n>0))return;for(var m in l){v[m]+=l[m]*n;q[m]=1;if(l[m]===1)dir[m]=1;}});
    for(var k in q)d[k]++;
  });
  return {sets:v,days:d,direct:dir};
}

/* 3. DURATA: 4 minute de încălzire; la fiecare exercițiu 90 s ca să te așezi; un set ține 45 s (80 s pe o parte și pe alta), cu pauză de
   150 s la exercițiile de bază și 90 s la restul; la cele de bază cu greutate, încă 90 s pentru seturile ușoare de dinainte. */
function minutesOf(list){
  var s=240;(list||[]).forEach(function(e){
    var n=+e.sets||0,x=e.ex||{};if(!(n>0))return;
    s+=90+n*(x.unilateral?80:45)+(n-1)*(e.star?150:90)+(e.star&&(x.equipment||[]).length?90:0);
  });
  return Math.round(s/60);
}

/* 4. ȘABLONUL SĂPTĂMÂNII. „*” = exercițiu de bază; „a|b” = b doar dacă a nu se poate; „?” = intră doar dacă un mușchi e încă sub țintă cu cel
   puțin un set întreg. Primele trei ale fiecărei zile sunt cele care contează cel mai mult (cu ele rămâi la 30 de minute). Zilele care
   lucrează aceiași mușchi au cel puțin 48 de ore între ele. */
var WEEK={
  2:[['Full Body A','full','squat* push_h* pull.h* hinge.knee|gambe core?'],
     ['Full Body B','full','hinge.hip* push_h* pull.v* lunge push_v?']],
  3:[['Full Body A','full','squat* push_h* pull.h* hinge.knee|core core? izo_umeri?'],
     ['Full Body B','full','hinge.hip* push_v* pull.v* gambe triceps? biceps?'],
     ['Full Body C','full','push_h* pull.h* lunge glute izo_piept? triceps?']],
  4:[['Upper A','push','push_h* pull.v* push_v* biceps? triceps?'],
     ['Lower A','lower','squat* hinge.hip* gambe core?'],
     ['Upper B','pull','pull.h* push_h* spate_post pull.h|pull? izo_piept? izo_umeri? triceps?'],
     ['Lower B','lower','glute* lunge hinge.knee|core squat? core? gambe?']],
  5:[['Push','push','push_h* push_v* triceps izo_piept?'],
     ['Pull','pull','pull.v* pull.h* spate_post biceps?'],
     ['Legs','lower','squat* hinge.hip* gambe core?'],
     ['Upper','push','push_h* pull.h* izo_umeri biceps? triceps?'],
     ['Lower','lower','glute* lunge hinge.knee|core squat? core? gambe?']],
  6:[['Push A','push','push_h* push_v* triceps izo_umeri?'],
     ['Pull A','pull','pull.v* pull.h* spate_post biceps?'],
     ['Legs A','lower','squat* hinge.hip* gambe core?'],
     ['Push B','push','push_h* izo_umeri triceps izo_piept?'],
     ['Pull B','pull','pull.h* spate_post biceps pull.v?'],
     ['Legs B','lower','glute* lunge hinge.knee|core squat? core? gambe?']]
};
function slotsOf(txt){
  return txt.split(' ').map(function(s){
    var end=/[*?]$/.exec(s),c=end?end[0]:'';if(c)s=s.slice(0,-1);
    return {star:c==='*',maybe:c==='?',opts:s.split('|').map(function(x){var p=x.split('.');return {pattern:p[0],sub:p[1]||null};})};
  });
}

/* 5. LIMITĂRILE CORPULUI. Schimbă varianta, nu scot mușchiul: mișcarea e tratament de primă linie la genunchi, spate și umăr (OARSI 2019,
   Hayden 2021). avoid = ce nu se dă; first = ce se ia înainte de celelalte; alt = ce mișcare ține locul alteia;
   last = se dă doar când altfel mușchiul ar rămâne nelucrat, cu grija scrisă în fișă (la încheietură: pe pumni, nu pe palme). */
var LIMITS={
  genunchi:{avoid:['gym_squat_bara','db_goblet','kb_goblet','el_squat','md_squat','db_step_back','kb_fandari','bw_bulgarian','bw_squat','bw_fandari','md_fandari','db_sumo','gym_leg_extension','gym_cable_crunch','ro_genunchi','ro_perete','bw_flotari_genunchi','bw_pike_genunchi'],
    first:['gym_leg_press','db_goblet_scaun','bw_squat_scaun'],alt:{lunge:'squat'}},
  spate:{avoid:['gym_squat_bara','bara_deadlift','bara_rdl','db_rdl','kb_rdl','kb_swing','bara_bent_over_row','db_ramat_aplecat','kb_ramat_doua','bara_ohp','db_impins_picioare','bw_superman','db_abdomene','gym_cable_crunch','bw_ridicari_picioare','bw_hanging_leg_raise','mg_abdomene','md_rotiri'],
    first:['gym_leg_press','db_ramat_sprijinit','gym_seated_row','bw_plank','bw_dead_bug'],alt:{}},
  umar:{avoid:['bara_ohp','db_impins_deasupra','db_impins_picioare','gym_shoulder_press','bw_pike_pushup','bw_pike_genunchi','kb_impins_sus','el_impins_sus','md_impins_sus','gym_bench_bara','db_fluturari','db_fluturari_plat','gym_pec_deck','bw_dips_banca','pr_dips','db_pullover','db_pullover_podea','kb_pullover','bw_tractiuni','bw_hanging_leg_raise','gym_overhead_cablu','db_extensii_triceps','kb_triceps','el_triceps'],
    first:['db_impins_podea','gym_chest_press','cable_pushdown'],alt:{push_v:'izo_umeri',izo_piept:'spate_post'}},
  incheietura:{avoid:['bw_flotari','bw_flotari_banca','bw_flotari_genunchi','bw_flotari_declinate','bw_flotari_inguste','bw_pike_pushup','bw_pike_genunchi','bw_dips_banca','bara_biceps','gym_bench_bara','bara_ohp','bw_plank'],
    first:['db_hammer','bw_dead_bug'],last:['bw_flotari_banca'],alt:{}},
  jos:{avoid:['bw_glute_bridge','bw_single_bridge','db_glute_bridge','kb_glute_bridge','bara_glute_bridge','mini_pod','db_impins_podea','kb_impins_podea','bw_yt_raises','bw_snow_angel','bw_superman','bw_plank','bw_dead_bug','bw_ridicari_picioare','db_abdomene','md_rotiri','bw_row_masa','bw_row_masa_genunchi','bw_row_supinat','bw_sliding_leg_curl','mg_leg_curl','ch_leg_curl','db_pullover_podea','kb_pullover','bw_flotari','bw_flotari_genunchi','bw_flotari_declinate','bw_flotari_inguste','bw_pike_pushup','bw_pike_genunchi','ro_genunchi','ro_perete','gym_cable_crunch','mg_rostogolire','mg_abdomene'],
    first:['bw_flotari_banca','db_suitcase_carry','kb_carry','el_antirot'],alt:{}}
};
// completările zilelor rămase goale, pe felul zilei (pickWeek)
var FILL={full:['push_h','pull','hinge','squat','lunge','glute','core'],push:['push_h','pull','push_v','spate_post','triceps','izo_umeri','biceps'],
  pull:['pull','push_h','spate_post','biceps','triceps','izo_umeri'],lower:['hinge','squat','glute','lunge','core','gambe']};
var SMALL_FILL=['spate_post','izo_umeri','triceps','biceps','gambe'];
var LIMIT_KEYS=['genunchi','spate','umar','incheietura','jos'];
function limitsClean(raw){return LIMIT_KEYS.filter(function(k){return Array.isArray(raw)&&raw.indexOf(k)>=0;});}
function lastResort(id,limits){var a=avoided(id,limits);return a.length>0&&a.every(function(k){return (LIMITS[k].last||[]).indexOf(id)>=0;});}
function avoided(id,limits){return limitsClean(limits).filter(function(k){return LIMITS[k].avoid.indexOf(id)>=0;});}

/* 6. ALEGEREA EXERCIȚIILOR. pool = ce se poate face cu echipamentul omului (generator.js), fiecare cu prio (mic = întâi).
   Cine are greutăți nu primește un exercițiu fără greutate în locul unuia cu greutate (în afară de trunchi și de tracțiuni). */
function choose(pool,opt,star,used,o,day){
  var lim=limitsClean(o.limits),pat=opt.pattern;
  lim.forEach(function(k){if(LIMITS[k].alt[pat]&&!pool.some(function(x){return x.pattern===pat&&!avoided(x.id,lim).length;}))pat=LIMITS[k].alt[pat];});
  function ok(x){return x.pattern===pat&&used.indexOf(x.id)<0&&!avoided(x.id,lim).length&&!(o.clash&&o.clash(x,used,day||used))&&!(o.tooHard&&o.tooHard(x));}
  function rank(x){for(var i=0;i<lim.length;i++)if(LIMITS[lim[i]].first.indexOf(x.id)>=0)return -10+x.prio/100;return x.prio;}
  var c=pool.filter(ok);
  if(!c.length)c=pool.filter(function(x){return x.pattern===pat&&used.indexOf(x.id)<0&&lastResort(x.id,lim);});
  // la un loc de bază, cine are greutăți primește gantera peste cap înaintea unui ramat cu prosopul la ușă
  var hw=star&&o.loaded&&!c.some(function(x){return x.compound&&x.equipment.length;})?c.filter(function(x){return x.half;}):[];
  if(hw.length)c=hw;
  else if(opt.sub){var s=c.filter(function(x){return x.sub===opt.sub;});if(opt.sub==='knee'||opt.sub==='hip')c=s;else if(s.some(function(x){return x.compound;}))c=s.filter(function(x){return x.compound;});}
  if(star&&!hw.length)c=c.filter(function(x){return x.compound;});
  if(o.loaded&&pat!=='core'&&opt.sub!=='knee'){var w=c.filter(function(x){return x.equipment.length||rank(x)<0;});if(!w.length&&!star)return null;if(w.length)c=w;}
  // riscant (îndreptări cu bara, ramat aplecat cu bara) doar când nu e altceva
  var safe=c.filter(function(x){return !x.risky;});if(safe.length)c=safe;
  c.sort(function(a,b){return rank(a)-rank(b);});
  return c.length?(o.easier?o.easier(c[0],c):c[0]):null;
}
// → [{label, type, list:[{ex, star, maybe}]}]; întâi exercițiile de bază din toate zilele, apoi restul, apoi cele „poate”
function pickWeek(pool,o){
  var used=[],week=(WEEK[o.days]||WEEK[3]).map(function(d){return {label:d[0],type:d[1],slots:slotsOf(d[2]),pick:[],ids:[]};});
  [0,1,2].forEach(function(pass){week.forEach(function(d){d.slots.forEach(function(s,i){
    if((s.star?0:s.maybe?2:1)!==pass)return;
    for(var j=0;j<s.opts.length;j++){
      var x=choose(pool,s.opts[j],s.star,used,o,d.ids);
      // mai bine ramatul cu gantera făcut și în altă zi decât unul cu prosopul la ușă, sau decât o zi fără niciun exercițiu mare
      if(s.star&&((!(x&&x.compound)&&d.slots.filter(function(q){return q.star;}).length===1)||(o.loaded&&x&&x.pattern==='pull'&&x.compound&&!x.equipment.length)))x=choose(pool,s.opts[j],true,d.ids,o,d.ids)||x;
      // singurul ramat posibil (acasă, fără nimic) se face în două zile, nu o dată pe săptămână
      if(!x&&s.star&&s.opts[j].pattern==='pull'&&used.filter(function(id){return pool.some(function(y){return y.id===id&&y.pattern==='pull';});}).length<2)x=choose(pool,s.opts[j],true,d.ids,o,d.ids);
      if(x){used.push(x.id);d.ids.push(x.id);d.pick[i]={ex:x,star:s.star&&!!x.compound,maybe:s.maybe,slot:s.opts[j]};return;}
    }
  });});});
  // O zi rămasă cu mai puțin de trei exerciții (limitări, echipament puțin) se completează: întâi cu o mișcare nouă din aceeași parte a
  // corpului, apoi cu una făcută deja în altă zi (mai bine aceeași mișcare de două ori pe săptămână decât un mușchi uitat), apoi cu orice
  week.forEach(function(d){
    d.pick=d.pick.filter(Boolean);
    var side=FILL[d.type]||FILL.full,all=FILL.full.concat(SMALL_FILL);
    function put(k,taken,twice){
      if(d.pick.filter(function(e){return !e.maybe;}).length>=3||(!twice&&d.pick.some(function(e){return e.ex.pattern===k;})))return;
      var big=!d.pick.some(function(e){return e.star;}),s={pattern:k,sub:null},x=(big&&choose(pool,s,true,taken,o,d.ids))||choose(pool,s,false,taken,o,d.ids);
      if(x){used.push(x.id);d.ids.push(x.id);d.pick.push({ex:x,star:big&&!!x.compound,maybe:false,slot:s});}
    }
    side.forEach(function(k){put(k,used);});side.forEach(function(k){put(k,d.ids);});all.forEach(function(k){put(k,used);});all.forEach(function(k){put(k,d.ids,true);});
    // „poate” care e deja în zi printr-o completare nu mai are loc
    d.pick=d.pick.filter(function(e,i){return !e.maybe||!d.pick.some(function(y,j){return j!==i&&y.ex.id===e.ex.id;});});
  });
  return week.map(function(d){return {label:d.label,type:d.type,list:d.pick.filter(Boolean)};});
}

/* 7. ÎMPĂRȚIREA SETURILOR. Fiecare exercițiu pornește de la 3 seturi (2 dacă nu încape altfel); apoi, cât timp un mușchi e sub țintă, încă un
   set acolo unde ajută cel mai mult, fără să trecem de timp. La capăt pleacă seturile fără rost. */
var IMP={};BIG.forEach(function(m){IMP[m]=2;});SMALL.forEach(function(m){IMP[m]=1;});
function need(t,v){ // cât lipsește planului; 0 = toate țintele atinse
  var s=0;MUSCLES.forEach(function(m){var g=t.muscles[m],x=v[m];if(x<g.want)s+=IMP[m]*(g.want-x)/g.want;if(x<g.floor)s+=2*IMP[m]*(g.floor-x)/g.floor;});return s;
}
// tras cel puțin cât împins, pentru umeri (regula Jurnalului; umărul lateral și brațele nu se numără): cât lipsește trasului
function pullGap(plan){var g=0;plan.forEach(function(l){l.forEach(function(e){var p=e.ex.pattern;if(p==='pull'||p==='spate_post')g-=e.sets;else if(p==='push_h'||p==='push_v'||p==='izo_piept')g+=e.sets;});});return Math.max(0,g);}
function lack(t,plan){return need(t,volumeOf(plan).sets)+.15*pullGap(plan);}
function setsOf(l){return l.reduce(function(a,e){return a+e.sets;},0);}
// Regulile unei zile: exercițiile de bază diferă cu cel mult un set, iar unul mic nu are mai multe seturi decât cel de bază cu cele mai puține
function dayOk(l,t){
  if(l.length>t.maxEx||setsOf(l)>t.sets||minutesOf(l)>t.minutes)return false;
  var s=l.filter(function(e){return e.star;}).map(function(e){return e.sets;}),lo=Math.min.apply(null,s.concat(9)),hi=Math.max.apply(null,s.concat(0));
  return (hi-lo<=1||!s.length)&&l.every(function(e){return e.sets<=MAX_SETS&&(e.star||!s.length||e.sets<=lo+(e.ex.compound||e.ex.sub==='knee'?1:0));});
}
function shrink(l,t){ // aduce o zi în limita de timp: întâi seturile (cel puțin 2), apoi exercițiile de la coadă (cel puțin 3 rămân)
  l=l.slice(0,t.maxEx);var g=0;
  while(minutesOf(l)>t.minutes&&g++<60){
    var c=null;l.forEach(function(e){if(e.sets>2&&(!c||e.sets>c.sets||(e.sets===c.sets&&!(e.star&&!c.star))))c=e;});
    if(c){c.sets--;continue;}
    if(l.length<=3)break;l.pop();
  }
  return l;
}
function balance(days,o){
  var t=targetsFor(o.goal,o.exp),v;if(o.minutes>0)t.minutes=Math.min(t.minutes,o.minutes);if(t.minutes<=35)t.maxEx=3;
  function it(e){return {ex:e.ex,slot:e.slot,star:!!e.star,sets:3};}
  var plan=days.map(function(l){return shrink(l.filter(function(e){return !e.maybe;}).map(it),t);});
  var spare=days.map(function(l){return l.filter(function(e){return e.maybe;});});
  for(var guard=0;guard<200;guard++){
    v=volumeOf(plan).sets;var now=lack(t,plan),best=null;if(now<=.001)break;
    plan.forEach(function(l,di){
      l.forEach(function(e){
        e.sets++;var q=dayOk(l,t)?now-lack(t,plan):0;e.sets--;
        q=q*(e.star?1.15:1)/(1+minutesOf(l)/200);
        if(q>.0001&&(!best||q>best.g+1e-9))best={g:q,run:function(){e.sets++;}};
      });
      spare[di].forEach(function(x){
        var l0=loadOf(x.ex),gap=0;for(var m in l0)gap=Math.max(gap,l0[m]*Math.max(0,t.muscles[m].want-v[m]));if(gap<1)return;
        var n=it(x);n.sets=2;l.push(n);var q=dayOk(l,t)?now-lack(t,plan):0;l.pop();
        q=q/2.6/(1+minutesOf(l)/200); // două seturi și așezatul
        if(q>.0001&&(!best||q>best.g+1e-9))best={g:q,run:function(){l.push(n);spare[di]=spare[di].filter(function(y){return y!==x;});}};
      });
    });
    if(!best)break;best.run();
  }
  for(var again=true;again;){again=false;
    plan.forEach(function(l){l.slice().reverse().forEach(function(e){
      if(again||e.sets<=(e.star?3:2))return;
      var a=lack(t,plan);e.sets--;if(dayOk(l,t)&&lack(t,plan)<=a+1e-9)again=true;else e.sets++;
    });});
  }
  // încă se împinge mai mult decât se trage: pleacă un set de împins de unde pieptul și umerii rămân cu destul
  for(var k=0;k<12&&pullGap(plan);k++){
    var cut=null;v=volumeOf(plan).sets;
    plan.forEach(function(l){l.forEach(function(e){
      var p=e.ex.pattern;if(e.sets<=2||(p!=='push_h'&&p!=='push_v'&&p!=='izo_piept'))return;
      e.sets--;var u=volumeOf(plan).sets,ok=dayOk(l,t)&&u.piept>=Math.min(v.piept,t.muscles.piept.want-(pullGap(plan)>1?2:1)),q=need(t,u);e.sets++;
      if(ok&&(!cut||q<cut.q))cut={q:q,e:e};
    });});
    if(!cut)break;cut.e.sets--;
  }
  // ordinea: cele de bază, apoi celelalte exerciții mari, cele mici, trunchiul la sfârșit
  function ord(e){return e.star?0:e.ex.pattern==='core'?3:e.ex.compound?1:2;}
  return plan.map(function(l){return l.map(function(e,i){return {e:e,i:i};}).sort(function(a,b){return ord(a.e)-ord(b.e)||a.i-b.i;}).map(function(x){return x.e;});});
}

/* 8. VERDICTUL: ce acoperă planul. state: 'ok' = la țintă (lipsește mai puțin de un set) · 'under' = destul, sub țintă · 'low' = un mușchi mare
   sub `enough` · 'side' = un mușchi mic lucrat doar pe lângă · 'none' = nelucrat */
function audit(days,goal,exp){
  var t=targetsFor(goal,exp),v=volumeOf(days),out={goal:t.goal,big:t.big,small:t.small,muscles:{},low:[],under:[],once:[]};
  MUSCLES.forEach(function(m){
    var g=t.muscles[m],n=Math.round(v.sets[m]*10)/10,r=Math.round(n),s=n<=0?'none':(r>=g.want||n>g.want-1?'ok':(r<g.enough?'low':(v.direct[m]?'under':'side')));
    if(s==='none'&&g.floor)s='low';
    out.muscles[m]={sets:n,want:g.want,floor:g.floor,days:v.days[m],state:s};
    if(s==='low')out.low.push(m);else if(s!=='ok')out.under.push(m);
    if(BIG.indexOf(m)>=0&&v.days[m]<FREQ)out.once.push(m);
  });
  return out;
}

var API={BIG:BIG,SMALL:SMALL,MUSCLES:MUSCLES,TARGETS:TARGETS,FLOOR:FLOOR,MAX_SETS:MAX_SETS,WEEK:WEEK,LIMITS:LIMITS,LIMIT_KEYS:LIMIT_KEYS,
  targetsFor:targetsFor,loadOf:loadOf,volumeOf:volumeOf,minutesOf:minutesOf,slotsOf:slotsOf,limitsClean:limitsClean,avoided:avoided,lastResort:lastResort,
  choose:choose,pickWeek:pickWeek,dayOk:dayOk,pullGap:pullGap,shrink:shrink,balance:balance,audit:audit};
if(typeof module!=='undefined'&&module.exports){module.exports=API;}else{root.Motor=API;}
})(typeof window!=='undefined'?window:this);
