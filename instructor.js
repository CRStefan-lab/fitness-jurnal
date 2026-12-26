// Fitness Jurnal — „AM INSTRUCTOR” (ownerul, 25 dec 2026: „el schimbă exercițiile și săptămânal, și zilnic; aerobic, cardio și
// pilates ca și categorii mari”; „și fie și fix, și variat”). Regulile pure: în ce zile ești cu el, cum se așază pe programul tău,
// ce înțelegem dintr-o listă lipită sau dictată, căutarea unui exercițiu și antrenamentele dinainte. Ecranele: blocul `pt*` din index.html.
//
//   instr      = {on, days:[0–6, 0 = luni], own: 1 dacă te antrenezi și singur, from: 'aaaa-ll-zz' de când e valabil,
//                hist:[{from, to, own, days}] cum a fost înainte, x:{'aaaa-ll-zz': 1 cu el | 0 singur} doar în ziua aceea,
//                list:{zi:{l:[exerciții], c:[cardio și clase]}}}; ziua fără listă = se schimbă de la o zi la alta
//   exercițiu  = {name, sets, target: '12' | '8–12' | '12, 10, 8' | '30 sec' | '', kg: număr | null}
//   clasă      = {kind: 'aerobic' | 'pilates' | un aparat, min, k: felul clasei}
(function(root){
'use strict';
var CLASS_KINDS=['aerobic','pilates'];
// Felurile de clasă: doar ca să știi ce a fost; nu schimbă nicio socoteală
var CLASS_SUB={aerobic:['step','dans','intervale','circuit'],pilates:['saltea','aparat']};
var MAX_ITEMS=20,MAX_CLS=6;

function int(v,lo,hi,d){var n=Math.round(parseFloat(v));return isFinite(n)?Math.max(lo,Math.min(hi,n)):d;}
function text(s,n){return String(s==null?'':s).replace(/[<>"`]/g,'').replace(/\s+/g,' ').trim().slice(0,n);}
function norm(s){
  return String(s==null?'':s).toLowerCase().replace(/[ăâ]/g,'a').replace(/î/g,'i').replace(/[șş]/g,'s').replace(/[țţ]/g,'t')
    .replace(/[^a-z0-9]+/g,' ').trim();
}
function cleanItem(o){
  if(!o||typeof o!=='object')return null;
  var n=text(o.name,60);if(!n)return null;
  var kg=parseFloat(String(o.kg==null?'':o.kg).replace(',','.'));
  return {name:n,sets:int(o.sets,1,10,3),target:text(o.target,20),kg:isFinite(kg)&&kg>0?Math.min(500,Math.round(kg*100)/100):null};
}
function cleanCls(o){
  if(!o||typeof o!=='object'||!/^[a-z]{2,16}$/.test(String(o.kind||'')))return null;
  var m=int(o.min,0,300,0),r={kind:o.kind,min:m};
  if((CLASS_SUB[o.kind]||[]).indexOf(o.k)>=0)r.k=o.k;
  return r;
}
function cleanDay(o){
  o=o&&typeof o==='object'?o:{};var seen={};
  var l=(Array.isArray(o.l)?o.l:[]).map(cleanItem).filter(function(x){if(!x||seen[x.name])return false;seen[x.name]=1;return true;}).slice(0,MAX_ITEMS);
  return {l:l,c:(Array.isArray(o.c)?o.c:[]).map(cleanCls).filter(Boolean).slice(0,MAX_CLS)};
}
var ISO=/^\d{4}-\d{2}-\d{2}$/;
function dayList(a){var r=[];(Array.isArray(a)?a:[]).forEach(function(d){d=+d;if(d>=0&&d<=6&&d%1===0&&r.indexOf(d)<0)r.push(d);});return r.sort(function(p,q){return p-q;});}
function clean(raw){
  var o=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{},ok=ISO.test(o.from||'');
  var r={on:o.on&&ok?1:0,own:o.own?1:0,days:dayList(o.days),from:ok?o.from:'',hist:[],list:{},x:{}};
  (Array.isArray(o.hist)?o.hist:[]).forEach(function(h){if(h&&ISO.test(h.from||'')&&ISO.test(h.to||'')&&h.to>=h.from)r.hist.push({from:h.from,to:h.to,own:h.own?1:0,days:dayList(h.days)});});
  r.hist=r.hist.slice(-60);
  Object.keys(o.list||{}).forEach(function(k){if(!/^[0-6]$/.test(k))return;var d=cleanDay(o.list[k]);if(d.l.length||d.c.length)r.list[k]=d;});
  Object.keys(o.x||{}).forEach(function(k){if(ISO.test(k)&&(o.x[k]===0||o.x[k]===1))r.x[k]=o.x[k];});
  return r;
}
function isoAdd(iso,n){var p=iso.split('-'),d=new Date(Date.UTC(+p[0],p[1]-1,+p[2]+n));return d.toISOString().slice(0,10);}
// Cum era (sau e) cu instructorul într-o zi: {own, days} sau null
function spellAt(st,iso){
  if(st.on&&iso>=st.from)return st;
  for(var i=st.hist.length-1;i>=0;i--)if(iso>=st.hist[i].from&&iso<=st.hist[i].to)return st.hist[i];
  return null;
}
function isDay(st,iso,wd){
  if(st.x[iso]!=null)return st.x[iso]===1;
  var sp=spellAt(st,iso);return !!sp&&sp.days.indexOf(wd)>=0;
}
// Săptămâna: base = [7 × {train: e zi de antrenament în programul tău, full: antrenamentul ei e de tot corpul}]
// → [7 × 'instr' | 'base' | 'short' | 'rest']. Dacă o zi a lui cade peste una din program, ce rămâne din program n-ar mai acoperi
// tot corpul (de ex. rămâi doar cu împinsul), deci zilele tale devin antrenamente scurte de tot corpul; cele deja de tot corpul rămân.
function week(base,st,monIso){
  var out=[];
  for(var d=0;d<7;d++){
    var iso=isoAdd(monIso,d),b=base[d]||{},sp=spellAt(st,iso);
    if(isDay(st,iso,d))out.push('instr');
    else if(st.x[iso]===0)out.push(b.train&&sp&&sp.days.indexOf(d)<0?'base':(b.train&&!sp?'base':(b.train&&b.full?'base':'short')));
    else if(!sp)out.push('base');
    else if(!sp.own)out.push(b.train?'rest':'base');
    else{
      var hit=sp.days.some(function(x){return base[x]&&base[x].train;});
      out.push(b.train&&hit&&!b.full?'short':'base');
    }
  }
  return out;
}
// Săptămânile în care te-ai antrenat doar cu el: programul făcut de aplicație te așteaptă (nu se numără din cele 8)
function heldWeeks(st,todayIso){
  var out=[],from=null;
  [st].concat(st.hist).forEach(function(h){if((h!==st||st.on)&&!h.own&&h.from&&(!from||h.from<from))from=h.from;});
  if(!from)return out;
  var d=new Date(from+'T00:00:00Z'),m=isoAdd(from,-((d.getUTCDay()+6)%7));
  for(;m<=todayIso;m=isoAdd(m,7)){
    var all=true;for(var i=0;i<7&&all;i++){var iso=isoAdd(m,i);if(iso>todayIso)break;var sp=spellAt(st,iso);if(!sp||sp.own)all=false;}
    if(all)out.push(m);
  }
  return out;
}
// Setările schimbate: ce a fost până ieri rămâne cum a fost (în hist), de azi e valabil ce ai ales acum
function change(st,next,todayIso){
  var was=clean(st),r=clean({on:1,from:todayIso,own:next.own,days:next.days,list:next.list||was.list,hist:was.hist,x:{}});
  Object.keys(was.x).forEach(function(k){if(k>=isoAdd(todayIso,-28)&&(k<todayIso||(k===todayIso&&next.on)))r.x[k]=was.x[k];});
  if(was.on&&was.from<todayIso){
    if(next.on&&was.own===r.own&&was.days.join()===r.days.join())r.from=was.from;
    else r.hist.push({from:was.from,to:isoAdd(todayIso,-1),own:was.own,days:was.days});
  }
  if(!next.on){r.on=0;r.from='';}
  return r;
}

// ── CE ÎNȚELEGEM DINTR-O LISTĂ LIPITĂ SAU DICTATĂ ──
var KIND_RX=[
  ['pilates',/\b(pilates|reformer)\b/],
  ['aerobic',/\b(aerobic|aerobica|zumba|step aerobic|tae ?bo|tabata|hiit|kangoo( jumps)?|clasa de (step|dans))\b/],
  ['bicicleta',/\b(bicicleta|spinning|cycling|bike)\b/],
  ['banda',/\b(banda de alergat|banda rulanta|alergare|alergat|treadmill|pe banda)\b|^mers\b|^banda( \d+ ?(de )?(minute?|min))?$/],
  ['eliptica',/\b(eliptica|elliptical)\b/],
  ['vaslit',/\b(vaslit|canotaj|rowing machine|rower)\b/],
  ['scari',/\b(scara rulanta|stair ?master|scari)\b/],
  ['stepper',/\bstepper\b/],
  ['schi',/\b(aparat(ul)? de schi|schi fond|ski ?erg)\b/],
  // „extensii la cablu cu coarda” și „box jump” / „box squat” sunt exerciții, nu săritul corzii sau boxul
  ['coarda',/\b(sarit(ul|uri)? (la |cu |pe )?(coarda|corzii)|jump(ing)? rope|skipping)\b|^coarda\b/],
  ['box',/\b(sac(ul)? de box|boxing|kick ?box(ing)?)\b|^box\b(?! (jump|squat|step))/],
  ['trambulina',/\b(trambulina|trampoline)\b/],
  ['inot',/\b(inot|swimming)\b/],
  ['sport',/\b(fotbal|baschet|handbal|volei|tenis)\b/]
];
function kindOf(n){for(var i=0;i<KIND_RX.length;i++)if(KIND_RX[i][1].test(n))return KIND_RX[i][0];return '';}
function subOf(kind,n){
  if(kind==='aerobic')return /zumba|dans/.test(n)?'dans':(/tabata|hiit|interval/.test(n)?'intervale':(/circuit/.test(n)?'circuit':(/\bstep\b/.test(n)?'step':'')));
  if(kind==='pilates')return /reformer|aparat/.test(n)?'aparat':(/saltea|mat\b/.test(n)?'saltea':'');
  return '';
}
var NUM_W={un:1,o:1,unu:1,doua:2,doi:2,trei:3,patru:4,cinci:5,sase:6,sapte:7,opt:8,noua:9,zece:10,doisprezece:12,douasprezece:12,cincisprezece:15,douazeci:20,treizeci:30};
var NW='(?:\\d{1,3}|un|o|două|doua|doi|trei|patru|cinci|șase|sase|șapte|sapte|opt|nouă|noua|zece|doisprezece|douăsprezece|douasprezece|cincisprezece|douăzeci|douazeci|treizeci)';
var UNIT='(secunde|sec|s|minute|min|repetări|repetari|rep|reps)?\\.?(?![\\wăâîșț])';
var RX_SETS=new RegExp('(?:^|[^\\wăâîșț,.])('+NW+')\\s*(?:(?:serii|seturi|set|serie)\\s*(?:x|de|a câte|a cate|cu)?|x|\\*|×|ori|de)\\s*(?:câte |cate )?('+NW+')(?:\\s*(?:-|–|—|la|până la|pana la)\\s*(\\d{1,3}))?\\s*(?:de\\s+)?'+UNIT,'i');
var RX_PAT=/(?:^|[^\wăâîșț,.])(\d{1,3}(?:\s*(?:\/|,|-|–)\s*\d{1,3}){2,5})(?![\d.,]*\s*kg)/i;
var RX_ONLYSETS=new RegExp('(?:^|[^\\wăâîșț])('+NW+')\\s*(?:serii|seturi|set|serie)(?![\\wăâîșț])','i');
var RX_KG=/(?:cu |la |@\s*)?(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:de\s+)?(?:kilograme|kile|kgs?|kg)(?![\wăâîșț])\.?/i;
var RX_MIN=/(\d{1,3})\s*(?:de\s+)?(?:minute|minut|min|')(?![\wăâîșț])\.?/i;
function num(s){var n=norm(s);return /^\d+$/.test(n)?+n:NUM_W[n]||0;}
// Un rând (un exercițiu): {name, sets, target, kg} sau {kind, min, k} sau null
function parseLine(line){
  var s=' '+String(line||'').replace(/[“”„"<>`]/g,'').replace(/^\s*(?:[-•*·–—]+|\d{1,2}\s*[.)](?!\d))\s*/,'').replace(/\s+/g,' ').trim()+' ',cut=function(m){s=s.replace(m[0],' ');},m;
  if(!/[a-zăâîșț]{2}/i.test(s)||/:\s*$/.test(s))return null; // titlu („Ziua 1:”) sau rând gol
  var n0=norm(s),kind=kindOf(n0),sets=null,target='',kg=null;
  if(kind&&!RX_SETS.test(s)){m=s.match(RX_MIN);return {kind:kind,min:m?Math.min(300,+m[1]):0,k:subOf(kind,n0)};}
  m=s.match(RX_KG);if(m){kg=parseFloat(m[1].replace(',','.'));cut(m);}
  m=s.match(RX_ONLYSETS);var os=m?num(m[1]):0;
  var p=s.match(RX_PAT),q=s.match(RX_SETS);
  if(p){ // 12-10-8: câte repetări la fiecare set
    var a=p[1].split(/[^\d]+/).filter(Boolean).map(Number);sets=a.length;target=a.join(', ');cut(p);if(os){m=s.match(RX_ONLYSETS);if(m)cut(m);}
  }else if(q&&num(q[1])>0&&num(q[1])<=10){
    sets=num(q[1]);var u=norm(q[4]||'');
    target=/^min/.test(u)?num(q[2])*60+' sec':num(q[2])+(q[3]?'–'+q[3]:'')+(/^s(ec|ecunde)?$/.test(u)?' sec':'');cut(q);
  }else if(os){sets=os;m=s.match(RX_ONLYSETS);cut(m);}
  if(!sets&&(m=s.match(/(\d{1,2})\s*(?:x|\*|×|serii|seturi)\s*(?:x\s*)?(?:la\s+)?(?:max(?:im)?|epuizare|cât poți|cat poti)(?![\wăâîșț])\.?/i))){sets=+m[1];target='cât poți';cut(m);}
  s=s.replace(/\s*(?:\/|pe )\s*(?:fiecare\s+)?(?:picior|mână|mana|braț|brat|parte)(?![\wăâîșț])/ig,' ');
  // „presă 4x12 60”: cifra rămasă singură după seturi e greutatea
  if(kg===null&&sets){m=s.match(/(?:cu |la |@\s*)?(?:^|\s)(\d{1,3}(?:[.,]\d{1,2})?)\s*$/);if(m){kg=parseFloat(m[1].replace(',','.'));cut(m);}}
  var name=s.replace(/\s+/g,' ').replace(/^[\s,.:;–—-]+|[\s,.:;–—(-]+$/g,'').replace(/\s*[,;:–—-]\s*$/,'').replace(/\s+(?:cu|la|de|x)$/i,'').trim();
  if(!/[a-zăâîșț]{2}/i.test(name))return null;
  name=name.charAt(0).toUpperCase()+name.slice(1);
  return cleanItem({name:name,sets:sets||3,target:target,kg:kg});
}
// Un rând dictat dintr-o suflare („presă patru serii de 12, apoi ramat trei de zece”) se taie după fiecare exercițiu
function splitLine(line){
  var parts=String(line).split(/\s*;\s*|\s*,?\s+(?:și\s+|si\s+)?(?:apoi|după aceea|dupa aceea|pe urmă|pe urma)\s+/i),out=[];
  parts.forEach(function(p){
    var bits=p.split(/,(?=\s*[a-zăâîșț])/i),cur='';
    bits.forEach(function(b){
      if(cur&&(RX_SETS.test(' '+cur)||RX_PAT.test(' '+cur)||RX_MIN.test(cur))&&/[a-zăâîșț]{3}/i.test(b.replace(RX_KG,'')))  {out.push(cur);cur=b;}
      else cur=cur?cur+','+b:b;
    });
    if(cur.trim())out.push(cur);
  });
  return out;
}
function parse(t){
  var r={l:[],c:[]},seen={};
  String(t||'').slice(0,4000).split(/\r?\n/).forEach(function(line){
    splitLine(line).forEach(function(x){
      var o=parseLine(x);if(!o)return;
      if(o.kind){if(r.c.length<MAX_CLS)r.c.push(cleanCls(o));}
      else if(!seen[norm(o.name)]&&r.l.length<MAX_ITEMS){seen[norm(o.name)]=1;r.l.push(o);}
    });
  });
  return r;
}

// ── CĂUTAREA ── entries = [{key: numele din jurnal, alt: [alte nume ale lui], used: de câte ori l-ai făcut}]
function words(s){return norm(s).split(' ').filter(function(w){return w&&['cu','la','pe','de','din','si','in','the','with'].indexOf(w)<0;});}
function search(q,entries,max){
  var w=words(q);if(!w.length)return [];
  var out=[];
  (entries||[]).forEach(function(e,i){
    var best=-1;[e.key].concat(e.alt||[]).forEach(function(nm){
      if(!nm)return;var t=words(nm),sc=0;
      for(var a=0;a<w.length;a++){var hit=0;for(var b=0;b<t.length;b++){if(t[b]===w[a])hit=Math.max(hit,3);else if(t[b].indexOf(w[a])===0)hit=Math.max(hit,2);else if(w[a].length>=4&&w[a].indexOf(t[b])===0&&t[b].length>=4)hit=Math.max(hit,1);}if(!hit){sc=-1;break;}sc+=hit;}
      if(sc>=0){if(t[0]&&t[0].indexOf(w[0])===0)sc+=1;sc+=Math.max(0,3-(t.length-w.length))*0.3;best=Math.max(best,sc);}
    });
    if(best>=0)out.push({e:e,s:best+Math.min(3,(e.used||0))*0.8,i:i});
  });
  return out.sort(function(a,b){return b.s-a.s||a.i-b.i;}).slice(0,max||8).map(function(x){return x.e;});
}
// Numele scris de om e chiar un exercițiu știut? Doar la potrivire întreagă (fără diacritice, fără „cu”, „la”): istoricul nu se amestecă
function exact(name,entries){
  var n=words(name).join(' ');if(!n)return null;
  for(var i=0;i<(entries||[]).length;i++){var e=entries[i];if([e.key].concat(e.alt||[]).some(function(x){return x&&words(x).join(' ')===n;}))return e;}
  return null;
}

// ── NUME DE SALĂ ──
// Cum le spune lumea exercițiilor din bibliotecă: scrise așa, se leagă singure de ele. Doar cele fără dubiu; restul se propun („E același cu…?”)
var ALIAS={
  'Presă picioare (leg press)':['leg press','presă','presă picioare','presă la picioare','presă pentru picioare'],
  'Tracțiuni la helcometru (lat pulldown)':['lat pulldown','pulldown','helcometru','tracțiuni helcometru','tracțiuni la helcometru'],
  'Ramat la cablu șezând (seated row)':['seated row','ramat la cablu','ramat cablu'],
  'Bent-over row cu bara':['bent over row','ramat cu bara'],
  'Împins cu bara la bancă (bench press)':['bench press','împins la bancă cu bara','împins la piept cu bara'],
  'Chest press la aparat':['chest press','împins la aparat pentru piept','piept la aparat'],
  'Fluturări la aparat (pec deck)':['pec deck','fluturări la aparat','butterfly'],
  'Shoulder press la aparat':['umeri la aparat','împins umeri la aparat'],
  'Împins cu bara deasupra capului (OHP)':['ohp','overhead press','împins cu bara deasupra capului'],
  'Ridicări laterale cu gantere':['ridicări laterale','lateral raise','lateral raises'],
  'Squat cu bara (back squat)':['back squat','squat cu bara','genuflexiuni cu bara'],
  'Extensii cvadriceps la aparat':['leg extension','extensii picioare','extensii la aparat pentru picioare','extensii cvadriceps'],
  'Leg curl ȘEZÂND la aparat':['leg curl','flexii picioare','flexii femurali','leg curl la aparat'],
  'Deadlift cu bara':['deadlift','îndreptări cu bara'],
  'Ridicări gambe la aparat':['gambe la aparat','calf raises la aparat'],
  'Face pull la cablu':['face pull'],
  'Extensii triceps la cablu (pushdown)':['pushdown','triceps pushdown','triceps la cablu','extensii triceps la cablu'],
  'Flexii biceps la cablu':['biceps la cablu'],
  'Flexii biceps cu bara':['biceps cu bara'],
  'Tracțiuni la bară':['pull ups','pull up','tracțiuni la bară'],
  'Flotări clasice':['flotări','push ups','push up'],
  'Bulgarian split squat':['bulgarian','fandări bulgărești','genuflexiuni bulgărești']
};
// Un nume din afara bibliotecii: ce lucrează, după cuvintele lui, ca seturile să intre unde trebuie. → {group, big} sau null
var GUESS=[
  [/triceps/,'triceps',0],[/flutur|\bfly|pec deck|butterfly/,'piept',0],[/ramat|\brow/,'spate',1],[/piept|chest/,'piept',1],[/leg curl|femural|ischio/,'fesieri',0],[/biceps|\bcurl|ciocan/,'biceps',0],[/gamb|varfuri|calf/,'gambe',0],
  [/leg extension|extensii.*(picioar|cvadri)|adductor|abductor/,'cvadriceps',0],
  [/leg press|presa|hack|genuflex|squat|fandar|lunge|step up|pistol/,'cvadriceps',1],[/indrept|deadlift|fesier|glute|hip|podul/,'fesieri',1],
  [/lateral|frontal/,'umeri',0],[/shoulder|umar|umeri|overhead|militar/,'umeri',1],
  [/bench|flotar|push up|impins/,'piept',1],[/tractiun|pull|helcometru|spate|\blat\b/,'spate',1],
  [/abdom|crunch|plank|plans|oblic|russian|sit up|trunchi|core/,'core',0]
];
function guess(name){var n=norm(name);for(var i=0;i<GUESS.length;i++)if(GUESS[i][0].test(n))return {group:GUESS[i][1],big:!!GUESS[i][2]};return null;}

// ── ANTRENAMENTELE DINAINTE cu instructorul (rândurile cu in:1), cele mai noi primele: [{date, l, c}]
function previous(rows,skipDate,max){
  var by={},ord=[];
  (rows||[]).forEach(function(r){
    if(!r||r.in!==1||r.date===skipDate)return;
    if(r.type!=='antrenament'&&r.type!=='miscare')return;
    var d=by[r.date];if(!d){d=by[r.date]={date:r.date,ex:{},o:[],c:[]};ord.push(d);}
    if(r.type==='miscare'){d.c.push(cleanCls({kind:r.exercise,min:r.reps,k:r.k}));return;}
    var e=d.ex[r.exercise];if(!e){e=d.ex[r.exercise]={name:r.exercise,sets:0,reps:[],kg:0,ts:r.sts||r.ts||0};d.o.push(e);}
    e.sets++;e.reps[(parseInt(r.set,10)||e.sets)-1]=parseFloat(r.reps)||0;e.kg=Math.max(e.kg,parseFloat(r.kg)||0);e.ts=Math.min(e.ts,r.sts||r.ts||e.ts);
  });
  var key=function(d){var p=d.split('.');return p[2]+p[1]+p[0];};
  return ord.sort(function(a,b){return key(b.date)<key(a.date)?-1:1;}).slice(0,max||8).map(function(d){
    return {date:d.date,l:d.o.sort(function(a,b){return a.ts-b.ts;}).map(function(e){
      var rp=e.reps.filter(function(x){return x>0;}),same=rp.every(function(x){return x===rp[0];});
      return cleanItem({name:e.name,sets:e.sets,target:rp.length?(same?String(rp[0]):rp.slice(0,6).join(', ')):'',kg:e.kg});
    }).filter(Boolean),c:d.c.filter(Boolean)};
  });
}
// Repetările cerute la setul n: „12, 10, 8” → a n-a cifră; „8–12” → capătul de jos; 0 = nu a spus
function repsAt(target,n){
  var t=String(target||''),a=t.indexOf(',')>=0?t.split(','):[t],m=String(a[Math.min(a.length,Math.max(1,n))-1]||'').match(/\d+/);
  return m?+m[0]:0;
}
var API={CLASS_KINDS:CLASS_KINDS,CLASS_SUB:CLASS_SUB,clean:clean,cleanItem:cleanItem,cleanCls:cleanCls,cleanDay:cleanDay,isDay:isDay,spellAt:spellAt,heldWeeks:heldWeeks,week:week,change:change,
  parseLine:parseLine,parse:parse,search:search,exact:exact,previous:previous,repsAt:repsAt,ALIAS:ALIAS,guess:guess,norm:norm,isoAdd:isoAdd};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else root.Instructor=API;
})(typeof window!=='undefined'?window:this);
