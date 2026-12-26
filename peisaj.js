/* ═══════════════════════════════════════════════════════════════
   FITNESS JURNAL — PEISAJUL CARE CREȘTE (v213, funcții pure, testabile)
   Ce apare în desenul cerului, din jurnal și din calendar, și cum se mișcă. Nu ține minte nimic: totul se socotește din nou din
   rânduri, deci nu se pierde nimic și nu e nevoie de date noi. index.html desenează cerul și dealurile (SKY.scene) și cere de aici
   straturile dintre ele (layers), iar mișcările le pornește blocul „PEISAJUL VIU” (peisaj*).
   Rulează în browser (window.Peisaj) și în Node (module.exports). ES5.

   Reguli (ownerul, 23 dec 2026):
   · nimic nu se alege și nimic nu e promis dinainte: lucrurile apar singure, cu timpul, cu insignele, cu luna și de sărbători;
   · ce ai câștigat rămâne (copacii, cabana, lacul, cărarea, banca, moara); vine și pleacă doar ce se mișcă (barca, balonul, păsările, biciclistul);
   · o săptămână în care te antrenezi = un copac (primele 16) sau un copac mai mare (17–48);
   · se mișcă ceva și când intri, și când atingi, și tot timpul; cel mult unul care trece odată, ca desenul să rămână aerisit;
   · nimic despre boală, durere sau kilograme: desenul ajunge și în imaginile pe care omul le dă altora.
   ═══════════════════════════════════════════════════════════════ */
(function(root){
'use strict';
var W='#ffffff',K='#000000',INK='#0B1A36';
var TREES=16,GROW=48,WK_CABIN=8,WK_LAKE=16,WK_PATH=24,WK_BENCH=48,N_BALLOON=50,N_MILL=100,STARS=7,GAP=14;

// ── Datele ──
function date(s){
  if(s instanceof Date)return isNaN(s.getTime())?null:s;
  var i=/^(\d{4})-(\d{2})-(\d{2})/.exec(s||''),p=String(s||'').split('.');
  var d=i?new Date(+i[1],i[2]-1,+i[3]):(p.length===3?new Date(+p[2],p[1]-1,+p[0]):null);
  return d&&!isNaN(d.getTime())?d:null;
}
function num(s){var d=date(s);return d?Math.round(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000):null;}
function monday(n){return n-((n%7)+10)%7;}

// Starea peisajului la o zi: rows = jurnalul, now = ziua privită, strength(nume) = exercițiu cu greutăți (nu recuperare)
function stateOf(rows,now,strength){
  var today=num(now),days={},weeks={},months={},mv={},first=null,last=null,easy=false;
  function zi(n,r){
    days[n]=1;weeks[monday(n)]=1;var d=date(r.date);months[d.getFullYear()*12+d.getMonth()]=1;
    if(n===today){var t=r.sts||r.ts;if(t&&num(new Date(t))===today){if(first===null||t<first)first=t;if(last===null||t>last)last=t;}}
  }
  (rows||[]).forEach(function(r){
    if(!r)return;
    var n;
    if(r.type==='miscare'&&r.in===1){n=num(r.date);if(n!==null&&n<=today)zi(n,r);} // o oră condusă de instructor e tot un antrenament
    if(r.type==='antrenament'){
      if(r.in!==1&&strength&&!strength(r.exercise))return;
      n=num(r.date);if(n===null||n>today)return;
      zi(n,r);if(r.dl)easy=true;
    }else if(r.type==='miscare'&&r.exercise!=='pilates'){
      n=num(r.date);if(n===null||n>today)return;
      mv[monday(n)]=(mv[monday(n)]||0)+(parseFloat(r.reps)||0);
    }
  });
  var L=Object.keys(days).map(Number).sort(function(a,b){return a-b;}),w=Object.keys(weeks).length,done=!!days[today];
  var inWeek=L.filter(function(n){return n>=monday(today);}).length,prev=done?L[L.length-2]:undefined;
  return {weeks:w,workouts:L.length,months:Object.keys(months).length,moved:Object.keys(mv).some(function(k){return mv[k]>=150;}),lake:easy||w>=WK_LAKE,
    today:done,fresh:done&&inWeek===1&&w<=GROW,back:done&&prev!==undefined&&today-prev>=GAP,
    early:first!==null&&new Date(first).getHours()<7,late:last!==null&&new Date(last).getHours()>=21};
}
// Cât de mare e copacul i (0–15) după n săptămâni: 0 = încă nu e
function treeSize(i,n){return i>=n?0:(n>32+i?1.08:(n>16+i?0.86:0.64));}

// ── Calendarul ──
// Paștele: ortodox (Meeus, calendarul iulian + 13 zile) sau occidental
function easter(y,orto){
  if(orto){var a=y%4,b=y%7,c=y%19,d=(19*c+15)%30,e=(2*a+4*b-d+34)%7,q=d+e+114;return new Date(y,Math.floor(q/31)-1,q%31+1+13);}
  var g=y%19,s=Math.floor(y/100),u=y%100,h=(19*g+s-Math.floor(s/4)-Math.floor((8*s+13)/25)+15)%30,l=(32+2*(s%4)+2*Math.floor(u/4)-h-u%4)%7,m=Math.floor((g+11*h+22*l)/451),z=h+l-7*m+114;
  return new Date(y,Math.floor(z/31)-1,z%31+1);
}
// Luna de pe cer: 0 = lună nouă, 0,5 = lună plină
function moon(now){var p=((now.getTime()-Date.UTC(2000,0,6,18,14))/86400000/29.530588853)%1;return p<0?p+1:p;}
// Fiecare lună are ceva al ei
var MONTHS=['omat','ninsoare','ghiocei','petale','flori','licurici','plaja','cort','cocori','frunze','frunze','ninsoare'];
function calendar(now,orto){
  var m=now.getMonth(),d=now.getDate(),n=num(now),e=num(easter(now.getFullYear(),orto)),o={month:MONTHS[m],look:m===11||m<2?'iarna':(m===3?'primavara':(m===8?'septembrie':(m===9||m===10?'toamna':'')))};
  if(m===11&&d>=20&&d<=26)o.feast='craciun';
  else if((m===11&&d===31)||(m===0&&d===1))o.feast='revelion';
  else if(n>=e-2&&n<=e+1)o.feast='paste';
  o.lights=(m===11)||(m===0&&d<=7);
  return o;
}
// Ce se vede: st = stateOf, o = {now, time, md, way, rest (zi fără antrenament în plan), orto}
function things(st,o){
  if(o.gol)return {cal:{month:'',look:''},x:{},go:['pasari']}; // prima pornire (v219): dealul gol, același tot anul
  var c=calendar(o.now,o.orto),night=o.time==='noapte',dusk=night||o.time==='seara',x={},go=[],wd=o.now.getDay();
  if(st.weeks>=WK_CABIN)x.cabana=1;
  if(st.weeks>=WK_PATH)x.carare=1;
  if(st.weeks>=WK_BENCH)x.banca=1;
  if((c.month==='ghiocei'||c.month==='petale'||c.month==='flori')&&x.cabana)x.leagan=1; // primăvara; copiii vin când e rândul lor
  if(o.cutie)x.cutie=o.cutie; // 1 = ai un rând pus deoparte, 2 = se poate deschide (steagul ridicat)
  if(st.workouts>=N_MILL&&!o.way)x.moara=1;
  if(st.today&&dusk)x.lumina=1;
  // lacul: din prima săptămână ușoară (sau din săptămâna 16) rămâne
  if(st.lake||o.md==='deload')x.lac=1;
  if(night&&st.months&&!(c.feast==='revelion'))x.car=Math.min(STARS,st.months);
  if(st.back&&!night&&!o.way)x.curcubeu=1;
  // în mijloc, pe dealul din față, stă un singur lucru: al sărbătorii sau al lunii
  if(c.feast==='paste')x.iepuras=1;
  else if(c.month==='omat')x.omat=1;
  else if(c.month==='plaja'){x.lac=1;x.plaja=1;}
  else if(c.month==='cort'){x.cort=1;if(dusk)x.foc=1;}
  // între lac și cabană vine un singur musafir pe zi: iepurașul de Paște; altfel, pe rând, copiii din leagăn, barca (săptămâna ușoară,
  // iulie, weekendurile calde) și căprioara (zi fără antrenament). Rândul ține de zi, nu de oră sau de ce ai notat: nu se schimbă până seara.
  var M=[],loc=x.omat||x.cort;
  if(!x.iepuras){
    if(x.leagan)M.push('copii');
    if(x.lac&&!loc&&(o.md==='deload'||x.plaja||(c.look!=='iarna'&&(wd===0||wd===6))))M.push('barca');
    if(o.rest)M.push('caprioara');
  }
  var azi=M.length?M[num(o.now)%M.length]:'';
  if(azi==='copii'&&!night)x.leagan=2;
  if(azi==='barca'&&(!night||o.md==='deload'))x.barca=1;
  if(azi==='caprioara'&&!st.today&&!night)x.caprioara=1;
  if(c.month==='ghiocei')x.ghiocei=1;
  if(FLORI[c.month])x.flori=1;
  if(!night&&(c.month==='flori'||c.month==='licurici'))x.fluturi=1;
  if(night&&(c.month==='licurici'||c.month==='plaja'))x.licurici=1;
  if(c.look==='iarna')x.ninge=1;
  if(c.month==='frunze'||c.month==='cocori')x.frunze=c.month==='cocori'?3:6;
  if(c.month==='petale')x.petale=1;
  if(c.lights&&st.weeks>=1)x.lumini=1;
  if(c.feast==='revelion'&&dusk)x.artificii=1;
  if(night&&st.late&&x.cabana)x.bufnita=1;
  if(st.workouts>=N_BALLOON&&!night&&!x.curcubeu&&!o.way&&c.feast!=='craciun')x.balon=1; // de Crăciun, cerul e al saniei
  // cine trece, pe rând; primul e cel mai rar
  if(!o.way){
    if(c.feast==='craciun')go.push('sanie');
    if(st.early&&!night)go.push('vulpe');
    if(st.moved&&!night)go.push('biciclist');
    if(!night)go.push('pasari');
    if(night)go.push('stea');
    go.push('avion');
  }
  return {cal:c,x:x,go:go};
}

// Pe fâșiile joase (telefoane scunde) desenul se vede de la picioarele copacilor în sus; ce stă pe cer se strânge spre deal, ca să nu iasă
// tăiat (.pz-cer, .pz-moara, .pz-zbor din CSS-ul aplicației; x = în jurul cărui loc se micșorează)
var JOS={flori:1,ghiocei:1,cutie:1}; // pe pajiște, sub marginea fâșiilor joase
var CER={curcubeu:140,car:108,artificii:156,moara:212,balon:108};
function cer(x,s,k){return '<g class="'+(k||'pz-cer')+'" style="--x:'+x+'px">'+s+'</g>';}

// ── Culorile și dealurile ──
function rgb(h){return [1,3,5].map(function(i){return parseInt(h.substr(i,2),16);});}
function mix(a,b,t){var A=rgb(a),B=rgb(b);return '#'+[0,1,2].map(function(i){var v=Math.round(A[i]*(1-t)+B[i]*t);return (v<16?'0':'')+v.toString(16);}).join('');}
var HP=[[[0,86],[40,70],[80,62],[120,72],[160,82],[200,58],[250,60],[300,62],[340,78],[390,66]],[[0,100],[50,84],[100,92],[150,88],[210,82],[250,98],[300,92],[340,88],[370,96],[390,92]],[[0,114],[60,104],[120,112],[180,108],[240,104],[300,116],[390,106]]],_hy={};
// înălțimea dealului l la x (aceleași curbe ca în SKY.scene)
function hillY(l,x){
  var k=l+'|'+x;if(_hy[k]!==undefined)return _hy[k];
  var p=HP[l],best=0,bd=1e9;
  for(var i=0;i+3<p.length;i+=3)for(var j=0;j<=60;j++){var t=j/60,u=1-t,a=u*u*u,b=3*u*u*t,c=3*u*t*t,d=t*t*t,q=Math.abs(a*p[i][0]+b*p[i+1][0]+c*p[i+2][0]+d*p[i+3][0]-x);if(q<bd){bd=q;best=a*p[i][1]+b*p[i+1][1]+c*p[i+2][1]+d*p[i+3][1];}}
  return _hy[k]=Math.round(best*10)/10;
}
function r1(n){return Math.round(n*10)/10;}
function P(d,fill,more){return '<path d="'+d+'" fill="'+fill+'"'+(more||'')+'/>';}
function L(d,stroke,w,more){return '<path d="'+d+'" fill="none" stroke="'+stroke+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round"'+(more||'')+'/>';}
function C(x,y,r,fill,more){return '<circle cx="'+r1(x)+'" cy="'+r1(y)+'" r="'+r+'" fill="'+fill+'"'+(more||'')+'/>';}
function at(x,y,s,k){return '<g transform="translate('+r1(x)+' '+r1(y)+')'+(k?' scale('+k+')':'')+'">'+s+'</g>';}
// mișcare în buclă: felul, cât ține un ciclu (ms), de unde începe (0–1), un parametru (vezi loop)
function lp(kind,ms,start,s,par){return '<g class="pz-l" data-l="'+kind+'|'+ms+'|'+(start||0)+'|'+(par===undefined?'':par)+'">'+s+'</g>';}

// ── Copacii: 8 pe dealul din față, 8 pe cel din mijloc; nimic lângă margini, telefoanele înguste le-ar tăia ──
var T=[[2,46,'brad',27],[2,92,'mar',23],[2,136,'mesteacan',29],[2,251,'brad',28],[2,68,'pin',25],[2,226,'stejar',24],[2,346,'brad',25],[2,160,'salcie',24],
  [1,116,'brad',17],[1,58,'plop',18],[1,282,'brad',16],[1,196,'rotund',15],[1,330,'pin',17],[1,80,'stejar',15],[1,266,'mesteacan',16],[1,182,'brad',16]];
var VERDE={brad:1,pin:1}; // rămân la fel tot anul
// coroanele făcute din bucăți rotunde: [x, y, rx, ry] în părți din înălțime; prima e cea de sus
var COR={pin:[[0,.87,.25,.12],[-.15,.65,.2,.095],[.16,.57,.2,.095]],stejar:[[.01,.74,.27,.25],[-.21,.54,.22,.19],[.21,.55,.22,.19]],mesteacan:[[0,.75,.16,.25],[-.1,.52,.13,.17],[.1,.5,.14,.18]],mar:[[0,.66,.34,.31],[-.17,.55,.24,.22],[.18,.54,.24,.22]],
  rotund:[[0,.64,.33,.36]],plop:[[0,.52,.15,.48]],salcie:[[0,.7,.3,.27]]};
// lumina vine din dreapta: a = fața luminată, u = umbra din stânga
function tree(k,x,y,h,a,u,tr){
  var w,c,ry,s;
  if(k==='salcie'){
    // salcia: șuvițe lungi, ascuțite, care pornesc toate din vârf și se arcuiesc spre pământ
    var f=function(o,j,q){var X=x+o*h,Y=y-h*j,t=y-h*.9,m=o<0?-1:1;return P('M'+r1(x-m*h*.05)+' '+r1(t+h*.05)+'C'+r1(x+o*h*.35)+' '+r1(t-h*.13)+' '+r1(X+m*h*.05)+' '+r1(t+h*.02)+' '+r1(X)+' '+r1(Y)+'C'+r1(X-m*h*.13)+' '+r1(y-h*.42)+' '+r1(X-m*h*.16)+' '+r1(y-h*.58)+' '+r1(x-m*h*.05)+' '+r1(y-h*.6)+'Z',q);},b=mix(a,u,.5);
    return '<path d="M'+r1(x)+' '+r1(y+2)+'V'+r1(y-h*.7)+'" stroke="'+u+'" stroke-width="'+r1(h*.08)+'"/>'+f(-.4,.2,u)+f(.4,.2,b)+f(-.27,.1,b)+f(.28,.1,a)+f(-.13,.26,u)+f(.15,.24,b);
  }
  if(k==='pin'||k==='stejar'||k==='mesteacan'||k==='mar'){
    s='<path d="M'+r1(x)+' '+r1(y+2)+'V'+r1(y-h*(k==='mar'?.45:.7))+'" stroke="'+(tr||u)+'" stroke-width="'+r1(h*(k==='stejar'?.11:(k==='mar'?.085:.065)))+'"/>';
    if(k==='pin')s+=L('M'+r1(x)+' '+r1(y-h*.42)+'L'+r1(x+h*.13)+' '+r1(y-h*.55)+'M'+r1(x)+' '+r1(y-h*.5)+'L'+r1(x-h*.13)+' '+r1(y-h*.63),u,r1(h*.04));
    if(tr)s+=L('M'+r1(x-h*.03)+' '+r1(y-h*.1)+'h'+r1(h*.035)+'M'+r1(x)+' '+r1(y-h*.2)+'h'+r1(h*.03)+'M'+r1(x-h*.03)+' '+r1(y-h*.28)+'h'+r1(h*.03),u,.7);
    var e=function(b,d,f){return '<ellipse cx="'+r1(x+(b[0]+b[2]*(d?.17:0))*h)+'" cy="'+r1(y-(b[1]+b[3]*(d?.13:0))*h)+'" rx="'+r1(b[2]*h*(d?.83:1))+'" ry="'+r1(b[3]*h*(d?.86:1))+'" fill="'+f+'"/>';},B=COR[k].slice().reverse();
    return s+B.map(function(b){return e(b,0,u);}).join('')+B.map(function(b){return e(b,1,a);}).join('');
  }
  if(k==='brad'){
    w=h*.27;
    var f=function(s){return 'M'+r1(x)+' '+r1(y-h)+'L'+r1(x+s*w*.62)+' '+r1(y-h*.6)+'H'+r1(x+s*w*.34)+'L'+r1(x+s*w*.84)+' '+r1(y-h*.34)+'H'+r1(x+s*w*.46)+'L'+r1(x+s*w)+' '+r1(y-h*.07)+'H'+r1(x)+'Z';};
    return P(f(1),a)+P(f(-1),u)+'<path d="M'+r1(x)+' '+r1(y+2)+'V'+r1(y-h*.09)+'" stroke="'+u+'" stroke-width="'+r1(h*.08)+'"/>';
  }
  if(k==='rotund'){
    w=h*.33;c=y-h*.64;ry=h*.36;
    return '<path d="M'+r1(x)+' '+r1(y+2)+'V'+r1(y-h*.4)+'" stroke="'+u+'" stroke-width="'+r1(h*.075)+'"/><ellipse cx="'+r1(x)+'" cy="'+r1(c)+'" rx="'+r1(w)+'" ry="'+r1(ry)+'" fill="'+a+'"/>'+P('M'+r1(x+w*.1)+' '+r1(c-ry)+'A'+r1(w)+' '+r1(ry)+' 0 1 0 '+r1(x+w*.1)+' '+r1(c+ry)+'A'+r1(w*.75)+' '+r1(ry*1.05)+' 0 0 1 '+r1(x+w*.1)+' '+r1(c-ry)+'Z',u);
  }
  w=h*.15;c=y-h*.52;ry=h*.48;
  return '<path d="M'+r1(x)+' '+r1(y+2)+'V'+r1(y-h*.2)+'" stroke="'+u+'" stroke-width="'+r1(h*.06)+'"/><ellipse cx="'+r1(x)+'" cy="'+r1(c)+'" rx="'+r1(w)+'" ry="'+r1(ry)+'" fill="'+a+'"/>'+P('M'+r1(x)+' '+r1(c-ry)+'A'+r1(w)+' '+r1(ry)+' 0 0 0 '+r1(x)+' '+r1(c+ry)+'Z',u);
}

// ── Florile. q(culoare) = potrivită temei, v = tulpina. Baza în (0,0), înalte de 6–12 ──
function petals(n,x,y,r,k,fill){for(var j=0,o='';j<n;j++){var a=j*2*Math.PI/n-1.57;o+=C(x+Math.cos(a)*r,y+Math.sin(a)*r,k,fill);}return o;}
var FL={
  camp:function(q,v,c){return L('M0 0V-5.500',v,.8)+petals(5,0,-6.5,1.7,1.15,q('#E7B7C8'))+C(0,-6.5,1,c.aur);},
  margareta:function(q,v,c){return L('M0 0C.4-3 .2-5 0-7.500M.2-2.500L2-4',v,.8)+petals(8,0,-8.3,2,.85,q(W))+C(0,-8.3,1.3,c.aur);},
  lalea:function(q,v,c,k){return L('M0 0V-7',v,.9)+P('M0-.5C-2.500-2-2.800-4.500-2.200-6.500C-1-4.500-.2-3 0-.5Z',v)+P('M-2.300-11L-1.200-9.800L0-11.500L1.200-9.800L2.300-11C2.800-8.500 2-6.300 0-6.300S-2.800-8.500-2.300-11Z',q(k||'#E3A08C'));},
  laleaG:function(q,v,c){return FL.lalea(q,v,c,'#E8C468');},
  narcisa:function(q,v,c){return L('M0 0V-7.500',v,.8)+P('M.2-.3C1.800-2.500 2.200-4.500 2-7C.9-5 .2-3 .2-.3Z',v)+petals(6,0,-8.3,1.9,1,q('#F6E9BE'))+C(0,-8.3,1.25,c.aur);},
  clopotel:function(q,v){var k=q('#8E9BD8');return L('M0 0C-.3-4 0-8 2.200-9.800M0-5.500L-1.800-6.800',v,.8)+P('M2.300-10C.6-9.500.5-7.600.1-6.600L1.300-7.100L2.300-6.300L3.400-7.100L4.500-6.600C4.100-7.600 4-9.500 2.300-10Z',k)+P('M-1.900-7C-3.200-6.600-3.300-5.200-3.600-4.400L-2.700-4.800L-1.900-4.200L-1.100-4.800L-.2-4.400C-.5-5.200-.6-6.600-1.900-7Z',k);},
  lavanda:function(q,v){var k=q('#A595D6'),o='';[[-1.6,-.9],[0,0],[1.7,-1.1]].forEach(function(p){var x=p[0],y=-6-p[1]*-1;o+=L('M0 0Q'+r1(x*.4)+' -3 '+x+' '+r1(y),v,.6);for(var j=0;j<4;j++)o+=C(x*(1+j*.12)+(j%2?.45:-.45),y-j*1.25,.85,k);});return o;},
  mac:function(q,v,c){return L('M0 0C.6-3 .4-5 0-7',v,.8)+C(-1.2,-8,1.9,q('#D98E73'))+C(1.2,-8,1.9,q('#D98E73'))+C(0,-8.9,1.9,q('#E8A88F'))+C(0,-7.9,.9,INK);},
  soare:function(q,v,c){return L('M0 0V-9.500',v,1.1)+P('M0-3C1.500-5.500 3.500-5.500 4.500-5C3.500-3 1.800-2.400 0-3ZM0-4.500C-1.500-7-3.500-7-4.500-6.500C-3.500-4.500-1.800-3.900 0-4.500Z',v)+petals(10,0,-11,2.5,1,c.aur)+C(0,-11,1.9,q('#8A5A34'));},
  brandusa:function(q,v,c){return L('M0 0V-2.500M0 0L-2.200-3.500M0 0L2.200-3.500',v,.8)+P('M-2-7L-.9-5.800L0-7.800L.9-5.800L2-7C2.300-4.500 1.300-2.300 0-2.300S-2.300-4.500-2-7Z',q('#B09BDC'))+L('M0-5.800V-4',c.aur,.8);},
  tufanica:function(q,v,c){var o='';[[-2.3,-5],[0,-7.5],[2.4,-5.6]].forEach(function(p){o+=L('M0 0Q'+r1(p[0]*.3)+' -3 '+p[0]+' '+p[1],v,.7)+petals(7,p[0],p[1],1.25,.62,q('#B5A0D8'))+C(p[0],p[1],.75,c.aur);});return o;}
};
var FLORI={
  ghiocei:[[58,126,'brandusa'],[66,127.5,'brandusa'],[122,125,'brandusa'],[234,126.5,'brandusa']],
  petale:[[34,122,'narcisa'],[42,125,'narcisa'],[84,124,'lalea'],[108,125,'laleaG'],[116,127,'lalea'],[186,125,'narcisa'],[212,124,'lalea'],[352,125,'laleaG']],
  flori:[[34,122,'margareta'],[56,126,'clopotel'],[84,122,'lalea'],[108,125,'margareta'],[122,121,'camp'],[172,122,'clopotel'],[188,126,'margareta'],[212,121,'laleaG'],[234,125,'camp'],[342,124,'clopotel'],[358,126,'margareta']],
  licurici:[[32,122,'lavanda'],[40,124,'lavanda'],[60,126,'mac'],[86,123,'margareta'],[110,125,'mac'],[122,122,'clopotel'],[172,122,'camp'],[190,126,'lavanda'],[214,122,'margareta'],[234,125,'mac'],[352,125,'lavanda']],
  plaja:[[32,123,'soare'],[42,126,'soare'],[112,124,'lavanda'],[121,126,'margareta'],[354,126,'soare']],
  cort:[[34,123,'lavanda'],[60,126,'margareta'],[112,124,'soare'],[121,126.5,'soare'],[356,126,'lavanda']],
  cocori:[[36,124,'tufanica'],[110,125,'tufanica'],[190,126,'tufanica'],[354,126,'tufanica']]
};

// ── Lucrurile. c = {h: dealurile, n: fond închis (noapte sau temă închisă), noapte, q: culoarea potrivită temei, aur, lum, x, look, n săptămâni} ──
// fiecare întoarce [stratul, desenul, 1 = în spatele copacilor]: 0 și 1 = înaintea dealului 1 și 2, 2 = înaintea dealului din față, 3 = pe el
var X={
  cabana:function(c){
    var y=hillY(2,300)+2,w=c.n?mix(c.h1[0],W,.26):mix(c.h1[2],W,.82),v=c.n?mix(c.h1[0],W,.1):mix(c.h1[2],W,.6),a=c.n?mix(c.h1[2],K,.3):mix(c.h1[2],K,.45),g=c.noapte&&!c.x.lumina?mix(c.h1[1],W,.14):c.aur,s='';
    s+=P('M288 '+r1(y)+'V'+r1(y-13)+'L295 '+r1(y-20)+'L302 '+r1(y-13)+'V'+r1(y)+'Z',v)+P('M302 '+r1(y)+'V'+r1(y-13)+'H319V'+r1(y)+'Z',w)+P('M285.5 '+r1(y-11.5)+'L295 '+r1(y-22)+'H315L322 '+r1(y-12)+'H303.5L295 '+r1(y-20)+'L287 '+r1(y-10.5)+'Z',a)+P('M311 '+r1(y-20)+'V'+r1(y-27)+'H315V'+r1(y-20)+'Z',a);
    if(c.look==='iarna')s+=P('M295 '+r1(y-22.6)+'H315L320 '+r1(y-15)+'Q316 '+r1(y-13.5)+' 313 '+r1(y-15)+'T306 '+r1(y-14.5)+'T300 '+r1(y-15.5)+'Z',c.n?mix(c.h1[2],W,c.noapte?.86:.7):W);
    s+='<rect x="306" y="'+r1(y-9.5)+'" width="4" height="5" rx=".6" fill="'+g+'"/><rect x="312.5" y="'+r1(y-9.5)+'" width="4" height="5" rx=".6" fill="'+g+'"/><rect x="293" y="'+r1(y-8)+'" width="4.5" height="8" rx=".6" fill="'+a+'"/>';
    if(!c.way)s+=lp('fum',5200,0,L('M313 '+r1(y-30)+'c-3-3 3-5 0-8s2-5 1-7',c.n?mix(c.h1[0],W,.3):W,1.6,' opacity=".75"'));
    return [2,s];
  },
  lumina:function(c){if(!c.x.cabana)return [3,''];var y=hillY(2,310);return [3,P('M305.5 '+r1(y+1)+'h5l1.5 9h-10zM312 '+r1(y+1)+'h5l5 9h-9z',c.q('#FFCF7A'),' opacity="'+(c.n?.3:.2)+'"')];},
  carare:function(c){return [3,P('M293.5 '+r1(hillY(2,295)+1)+'C292 118 270 118 262 123S250 128 246 131H262C264 128 272 126 280 122.5S299 119 298.5 '+r1(hillY(2,298)+1)+'Z',c.look==='iarna'?mix(c.h[2],c.n?K:'#8FA0BC',.22):(c.n?mix(c.h[2],W,.24):mix(c.h[2],W,.42)))];},
  banca:function(c){
    var y=hillY(2,330)+3.5,a=c.n?mix(c.h[2],W,.42):mix(c.h[2],K,.45);if(c.look==='iarna')a=c.n?mix(c.h[2],K,.6):mix(c.h[2],INK,.75);
    return [3,L('M327 '+r1(y-3.2)+'h10.5M327 '+r1(y-6.8)+'h10.5M328.5 '+r1(y-3.2)+'v3.2M336 '+r1(y-3.2)+'v3.2M329.5 '+r1(y-6.8)+'v3.4M335 '+r1(y-6.8)+'v3.4',a,1.3)+(c.noapte?C(323,y-14.5,7,c.q('#FFCF7A'),' opacity=".16"'):'')+L('M323 '+r1(y+.5)+'V'+r1(y-12),a,1.2)+'<rect x="321.2" y="'+r1(y-17)+'" width="3.6" height="5" rx="1" fill="'+c.aur+'"/>'+P('M320.5 '+r1(y-17)+'h5l-1.2-1.8h-2.6z',a)];
  },
  leagan:function(c){ // primăvara: doi copii în leagăn, lângă cabană
    var y=hillY(2,268)+4,d=c.n?mix(c.h[2],W,.5):mix(c.h1[2],K,.5),f=c.n?mix(c.h[2],W,.7):W,k=c.q('#E9C9A6');
    var cop=function(x,ms,st,h,p,par){return at(x,-15.5,lp('balans',ms,st,L('M-1.300 0V10.500M1.300 0V10.500',f,.5)+L('M-2.200 10.700H2.200',d,1.100)+(c.x.leagan===2?L('M0 9.800H2.800L4 12.600',p,1.300)+L('M-.2 9.600L.1 6.200',h,2.200)+C(.3,3.700,1.550,k)+P('M-1.400 4A1.750 1.750 0 0 1 1.900 3.100C1 2.900.2 3-.3 4Z',par)+L('M0 6.900L1.300 6',h,.8):''))); };
    return [3,at(268,y,L('M-11 0L-8-16L-5 0M5 0L8-16L11 0M-8-16H8',d,1.200)+cop(-3.7,1500,0,c.aur,c.q('#5B79B5'),c.q('#7A4E2C'))+cop(3.7,1500,.14,c.q('#D98E73'),c.q('#EFE3D0'),c.q('#3A2A22')),1.12)];
  },
  cutie:function(c){ // cutia poștală din fața cabanei („Un rând pentru tine”)
    var x=310,y=125.5,a=c.n?mix(c.h[2],W,.42):mix(c.h[2],K,.45),b=c.n?mix(c.h1[0],W,.3):mix(c.h1[2],W,.82),u=c.n?mix(c.h1[0],W,.12):mix(c.h1[2],W,.55),st=L('M0 0V-6',c.aur,1)+P('M0-6.200H4.200V-3.400H0Z',c.aur);
    if(c.look==='iarna'){a=c.n?mix(c.h[2],K,.6):mix(c.h[2],INK,.75);if(!c.n)b=mix(c.h1[2],W,.6),u=mix(c.h1[2],W,.35);}
    return [3,at(x,y,L('M0 0V-8',a,1.300)+P('M-4.500-7.500V-11.300A2.700 2.700 0 0 1 .9-11.300V-7.500Z',u)+P('M-1.800-14H3.300A2.700 2.700 0 0 1 6-11.300V-7.500H.9V-11.300A2.700 2.700 0 0 0-1.800-14Z',b)+L('M-3-10.500H-.6',a,.8)+at(3.6,-10.5,c.x.cutie===2?lp('dans',2600,0,st):'<g transform="rotate(90)">'+st+'</g>'))];
  },
  moara:function(c){
    var y=hillY(0,212)+2,b=c.n?mix(c.h[0],W,.36):mix(c.h1[1],c.h1[2],.25),u=c.n?mix(c.h[0],W,.2):mix(c.h1[1],c.h1[2],.7),a=c.n?mix(c.h[0],W,.6):mix(c.h1[2],K,.12),v='';
    for(var i=0;i<4;i++)v+='<g transform="rotate('+(22+i*90)+')">'+L('M0 0V-14',a,.9)+P('M.4-3.5H3.6V-14H.4Z',a,' opacity=".55"')+'</g>';
    return [0,P('M206.5 '+r1(y)+'L208.5 '+r1(y-18)+'H215.5L217.5 '+r1(y)+'Z',b)+P('M206.5 '+r1(y)+'L208.5 '+r1(y-18)+'H211L210.5 '+r1(y)+'Z',u)+P('M207.7 '+r1(y-17.5)+'Q212 '+r1(y-25)+' 216.3 '+r1(y-17.5)+'Z',a)+'<rect x="211" y="'+r1(y-11)+'" width="2.4" height="3.2" rx=".6" fill="'+c.aur+'"/>'+at(212,y-18.5,lp('roata',16000,0,v)+C(0,0,1.3,a))];
  },
  lac:function(c){
    var w=c.look==='iarna'?mix(c.h[1],'#8FB4D8',c.n?.25:.45):(c.n?mix(c.h[0],W,.14):mix(c.h[0],W,.55));
    return [2,P('M146 101C160 97 240 96.5 262 100C274 102 268 112 262 116H150C138 110 138 103 146 101Z',w)+lp('apa',4200,0,L('M218 104.500h14M170 103.500h10',c.n?c.lum:W,1.2,' opacity=".8"')),1];
  },
  barca:function(c){return [2,(c.x.plaja?'<g transform="translate(24 0)">':'<g>')+lp('plimba',26000,.5,lp('leagan',4800,0,P('M191 102.5h18c-1 3-3 4.5-5 4.5h-8c-2.500 0-4.300-1.800-5-4.500z',c.n?mix(c.h[0],W,.5):mix(c.h1[2],K,.4))+P('M200.800 84.500V101h8.500c-.8-7-3.500-12.500-8.500-16.500z',c.n?c.lum:W)+P('M199.200 88v13h-6.700c.5-5.500 2.700-9.500 6.700-13z',c.aur),'200 104'))+'</g>',1];},
  curcubeu:function(c){var s='';['#D9907A','#E8C468','#9DBFA6','#7F9CCB'].forEach(function(k,i){var q=r1(90-i*3.2);s+='<path d="M'+(140-q)+' 100A'+q+' '+q+' 0 0 1 '+(140+q)+' 100" fill="none" stroke="'+c.q(k)+'" stroke-width="3.3" opacity=".62"/>';});return [0,s,1];},
  car:function(c){
    var Q=[[52,34],[78,26],[98,33],[121,41],[127,58],[160,60],[164,36]].slice(0,c.x.car),s=Q.length>1?L('M'+Q.map(function(p){return p.join(' ');}).join('L')+(Q.length===STARS?'L121 41':''),c.lum,.7,' opacity=".38"'):'';
    Q.forEach(function(p,i){s+=C(p[0],p[1],4.6,c.aur,' opacity=".16"')+lp('licar',3600+i*370,i*.17,C(p[0],p[1],2,c.lum));});
    return [0,s,1];
  },
  lumini:function(c){ // bradul de lângă cabană, cu lumini: 1 decembrie – 7 ianuarie; până crește el, primul copac
    var i=c.weeks>3?3:0,t=T[i],k=treeSize(i,c.weeks)*t[3]/28,x=t[1],y=hillY(2,x)+2.5,s='';
    [[0,6.5],[-2.3,10.5],[2.5,11.5],[-.5,14.5],[-4,17],[3.8,18],[.3,20],[-5,23.5],[-1.5,24.2],[2.6,23.6],[5.6,24.5]].forEach(function(p,j){s+=lp('licar',1800+j%4*420,j*.19,C(x+p[0]*k,y-28*k+p[1]*k,.95,j%3===1?W:c.aur));});
    return [2,'<g class="pz-lumini">'+s+at(x,y-28*k-1,P('M0-3.600L1-1.100L3.500-1L1.500.6L2.200 3L0 1.600L-2.200 3L-1.500.6L-3.500-1L-1-1.100Z',c.aur))+'</g>'];
  },
  artificii:function(c){
    var s='';[[92,34,19,c.aur],[156,24,14,c.lum],[212,42,15,c.q('#8FA9DA')]].forEach(function(b,k){
      var f='';for(var i=0;i<14;i++){var a=i*Math.PI/7,o=b[2]*(i%2?.78:1);f+=L('M'+r1(Math.cos(a)*b[2]*.32)+' '+r1(Math.sin(a)*b[2]*.32)+'L'+r1(Math.cos(a)*o)+' '+r1(Math.sin(a)*o),b[3],1.1);if(!(i%2))f+=C(Math.cos(a)*(o+2.2),Math.sin(a)*(o+2.2),.8,b[3]);}
      s+=at(b[0],b[1],lp('artificiu',4200,k*.31,f));
    });
    return [0,s,1];
  },
  iepuras:function(c){
    var y=hillY(2,204)+4,a='#F4EDE2',u='#D3C4B0',s='<ellipse cx="-1" cy="-5" rx="6.2" ry="5.2" fill="'+a+'"/>'+P('M-7.200-5A6.200 5.200 0 0 0 1 0C-2.500-1.500-3.500-4-2.800-9.900A6.200 5.200 0 0 0-7.200-5Z',u)+C(-7,-3,1.9,W)+P('M3-14.500C1.200-17.500 1-21.500 2.300-22.300C3.800-22.500 5-18.500 5-14.800ZM5.600-14.800C5.400-18 6.500-21.800 8-21.500C9.200-20.800 8.500-17 7-14.200Z',a)+P('M3.300-15.500C2.400-17.700 2.200-20 2.700-20.700C3.500-20.300 4.100-17.700 4.200-15.500Z',c.q('#E3B7A8'))+C(5,-11.2,4,a)+C(6.5,-12,.65,INK)+C(8.9,-10.9,.6,c.q('#C98672'))+P('M1.500-.3h5a1.300 1.300 0 0 0 0-2.600h-4z',a);
    var ou=function(x,k,t){return '<g transform="translate('+x+' '+r1(hillY(2,x)+4.5)+') rotate('+t+')">'+P('M0 0C-2.300 0-3.200-1.700-3.200-3.300C-3.200-5.600-1.500-7.800 0-7.800S3.200-5.600 3.200-3.300C3.200-1.700 2.300 0 0 0Z',k)+L('M-3.100-3.800L-1.600-2.700L0-3.800L1.600-2.700L3.100-3.800',W,.9)+'</g>';};
    return [3,at(196,y,lp('salt',5200,.6,s))+ou(218,c.aur,-8)+ou(224.5,c.q('#8FA9DA'),12)];
  },
  omat:function(c){ // ianuarie: omul de zăpadă
    var y=hillY(2,204)+4,d=c.n?mix(c.h[2],K,.65):mix(c.h1[2],K,.55),u=c.n?mix(c.h[2],W,.35):'#D5DDEA',a=c.n?mix(c.h[2],W,.8):W;
    return [3,at(204,y,C(0,-5.6,5.8,u)+C(.6,-5.8,5.2,a)+C(0,-14,4.3,u)+C(.5,-14.2,3.8,a)+L('M-4.800-8.500L-9.500-12.500M5.500-8.500L10-12',d,.9)+L('M-3.600-10.700C-1-9.600 2-9.600 4.200-10.700M3-10.300L4.600-6.600',c.aur,1.700)+C(-.6,-14.9,.55,INK)+C(2.300,-14.9,.55,INK)+P('M1-14.200L5.600-13.300L1-12.900Z',c.q('#D98B3F'))+P('M-4-17.500H4.600V-18.700H2.900V-23H-2.200V-18.700H-4Z',d))];
  },
  ghiocei:function(c){
    var s='',v=c.q('#7FA88C'),w=c.q('#9DBFA6');
    [[96,125,1],[104,127,.86],[88,127.5,.8],[176,124,.95],[184,126.5,.8],[212,126,.9],[220,127.5,.78]].forEach(function(p,i){s+='<g transform="translate('+p[0]+' '+p[1]+') scale('+(i%2?-p[2]:p[2])+' '+p[2]+')">'+lp('dans',4200+i*300,i*.21,L('M0 1C-.5-5-.5-9 1.500-12.500C2.500-14 4.500-13.800 5-12',w,1.1)+P('M0 1C-2.500-2-3.800-5-3.800-8.500C-1.800-6-.6-3-.2 1ZM.3 1C1-2.500 2.500-5 4-6.500C4-3.500 2.500-.8.3 1Z',v)+P('M5-12.300C3-10.500 2.600-7.800 3.300-6L5-7.200L6.700-6C7.400-7.800 7-10.500 5-12.300Z',c.n?mix(c.h[2],W,.85):W)+C(5,-12.3,1.1,v))+'</g>';});
    return [3,s];
  },
  flori:function(c){ // fiecare lună are florile ei, câteva feluri amestecate; în mijloc cedează locul lucrului de acolo
    var s='',S=c.n?mix(c.h[2],W,.3):mix(c.h[2],W,.4),A=FLORI[c.month];
    A.forEach(function(p,i){
      if(c.mid&&p[0]>172&&p[0]<232)return;
      s+=at(p[0],p[1],lp('dans',3800+i%5*350,i*.23,FL[p[2]](function(k){k=c.q(k);return c.n?mix(k,c.h[2],.35):k;},S,c)),i%3===1?.88:1);
    });
    return [3,s];
  },
  fluturi:function(c){
    var s='';[[150,92,c.aur,0],[262,98,c.q('#E7B7C8'),.45]].forEach(function(p){
      s+=at(p[0],p[1],lp('flutur',13000,p[3],lp('bate',300,0,P('M0 0C-3.500-4.500-6-3-4.800-.4C-5.600 2.200-2.500 3 0 .6C2.500 3 5.600 2.200 4.800-.4C6-3 3.500-4.500 0 0Z',p[2]))+L('M0-1.500V2',c.n?W:INK,.8)));
    });return [3,s];
  },
  licurici:function(c){var s='';[[108,104],[148,96],[182,112],[214,100],[236,114],[268,104],[78,112]].forEach(function(p,i){s+=lp('licurici',4600+i*430,i*.29,C(p[0],p[1],3,c.aur,' opacity=".22"')+C(p[0],p[1],1.1,c.lum));});return [3,s];},
  plaja:function(c){ // iulie: vacanță la lac
    var y=hillY(2,204)+5,d=c.n?mix(c.h[2],W,.45):mix(c.h1[2],W,.86),b=c.q('#7FA9C9');
    return [3,'<ellipse cx="192" cy="'+r1(y)+'" rx="22" ry="3.4" fill="'+c.q('#EBD3A2')+'" opacity="'+(c.n?.35:.95)+'"/>'+at(185,y,'<g transform="rotate(-9)">'+L('M0 0V-19',d,1.2)+P('M-12.500-15.500C-10.500-22-5-24.500 0-24.500S10.500-22 12.500-15.500C10-16.800 7-16.800 4.500-15.500C2-16.800-2-16.800-4.500-15.500C-7-16.800-10-16.800-12.500-15.500Z',c.aur)+P('M-4.500-15.500C-4-20-2.500-23 0-24.500C2.500-23 4-20 4.500-15.500C2-16.800-2-16.800-4.500-15.500Z',W)+'</g>')+at(201,y,L('M-6-3.500H3L9-9.500M-4.500-3.500L-5.500 0M3-3.500L4.500 0',b,1.7))];
  },
  cort:function(c){ // august: vacanță la munte
    var y=hillY(2,188)+4,a=c.n?mix(c.q('#D9A441'),c.h[2],.3):c.aur,u=mix(a,c.h1[2],.42),s=P('M-14 0L-4-15.500L3 0Z',a)+P('M-4-15.500L7-14L15 0H3Z',u)+P('M-7.500 0L-4-9L-.5 0Z',c.x.foc?c.q('#FFE2A0'):mix(a,INK,.6))+L('M-4-15.500L-4.800-18',u,1);
    if(c.x.foc)s+=at(27,1.5,C(0,-5,15,c.q('#FFB65C'),' opacity=".1"')+C(0,-4.5,9.5,c.q('#FFB65C'),' opacity=".2"')+L('M-5 0L5-2M-5-2L5 0',c.n?mix(c.h[2],W,.35):mix(c.h1[2],K,.5),1.6)+lp('foc',900,0,P('M0-1.500C-4.500-1.500-4.300-5-2.200-7.200C-1.800-6-1.200-5.600-.8-5.500C-1.200-8 .2-10 1.600-11C1.400-8.800 4.200-6.800 3.700-4C3.400-2.300 2-1.500 0-1.500Z',c.q('#E8A13C'))+P('M.2-1.500C-1.900-1.500-1.900-3.500-.6-5C0-4.200.6-4.700.9-5.600C2-4.300 2.300-1.500.2-1.500Z',c.q('#FFE2A0')))+[[-2,-13,0],[1.5,-15,.4],[3,-12,.7]].map(function(e){return lp('licurici',2600+e[2]*900,e[2],C(e[0],e[1],.6,c.q('#FFCF7A')));}).join(''),1.3);
    return [3,at(188,y,s)];
  },
  caprioara:function(c){
    var x=c.mid||c.early?112:191,y=hillY(2,x)+3,a=c.q('#B9834F'),b=c.q('#7D5430');
    return [3,at(x,y,L('M-6.500-8.500V0M-4.200-8V0M4.300-8V0M6.300-8.500V0',b,1.1)+P('M-8-11.500C-8-13.800-6-14.300-3-14.100C0-13.900 3-14.300 5-14.800C6.500-13 8.500-11.500 8.200-10.500C7.500-8.200 6-7.300 3.500-7.600C.5-7.900-2-7.600-4.500-7.200C-7-7-8-9-8-11.500Z',a)+P('M-8-12.500l-1.800-.8.4 2.400z',W)+at(5.6,-12.2,lp('privire',9000,.3,P('M-1.800-1.600C1-4.300 2-6.800 2.400-9.300L5.600-8.600C5.200-5.300 4.400-1.300 2.600 1.700Z',a)+P('M2.200-9.600C2.400-11.400 4.200-12 5.700-11.300L9.400-9.500C10-9.100 9.700-8.300 9-8.200L5.400-7.700Z',a)+P('M3.400-11.100L.6-12.600L2.400-10.100Z',a)+C(6.1,-9.8,.5,INK))),1.02)];
  },
  bufnita:function(c){
    var y=hillY(2,300)-20,q=mix(c.h[0],W,.5),d=mix(q,K,.35),o='';[-1.6,1.6].forEach(function(x){o+=C(x,0,1.4,c.aur)+C(x,0,.6,INK);});
    return [2,at(304,y,P('M-3.600-7.500C-4.200-9-4-10-3.700-11L-1.800-9.900H1.800L3.700-11C4-10 4.200-9 3.600-7.500C4.600-3.500 3 0 0 0S-4.600-3.500-3.600-7.500Z',q)+P('M3.400-6.800C4.600-3.500 3 0 .6 0C2.300-1.800 2.900-4 3.400-6.800Z',d)+at(0,-7.7,lp('clipit',4600,.2,o))+P('M-.5-6.600h1l-.5 1.100z',INK),1.25)];
  },
  balon:function(c){
    var d=c.n?mix(c.h[0],W,.55):mix(c.h1[2],K,.15);
    return [0,lp('balon',76000,.3,at(108,36,lp('leagan',7000,0,P('M0-22a14 14 0 0 1 14 14c0 7-6.500 11-10 16h-8c-3.500-5-10-9-10-16a14 14 0 0 1 14-14z',c.aur)+P('M0-22c-4 0-7 6.500-7 14 0 7 2.500 11 4.500 16H-4c-3.500-5-10-9-10-16a14 14 0 0 1 14-14z',d)+P('M0-22c4 0 7 6.500 7 14 0 7-2.500 11-4.500 16h-5c-2-5-4.500-9-4.500-16 0-7.500 3-14 7-14z',mix(c.aur,W,.45))+L('M-3.500 8l1 6M3.500 8l-1 6',d,.9)+'<rect x="-3.300" y="13.500" width="6.600" height="5" rx="1.200" fill="'+d+'"/>','0 0')))];
  }
};
// ── Ce cade: zăpada, frunzele, petalele. Sus = marginea de sus a desenului (0 sau, pe pagina peisajului, mai sus) ──
function falling(c){
  var s='',top=c.top,H=130-top,i,x,y,N=Math.round(H/130*(c.x.ninge?14:(c.x.petale?7:0)));
  for(i=0;i<N;i++){
    x=(i*67+18)%382+4;y=top+(i*i*13+i*41+9)%H;
    if(c.x.ninge)s+=lp('ninge',9000+i%5*1700,0,C(x,y,i%3?1.2:1.8,c.look==='iarna'&&!c.noapte&&!c.n?W:mix(W,c.h[0],.12)),r1(y)+','+top);
    else s+=lp('frunza',12000+i%4*1900,0,at(x,y,'<ellipse rx="1.900" ry="1.200" transform="rotate('+i*47+')" fill="'+c.q(i%2?'#F0C9CF':'#F7E1E5')+'"/>'),r1(y)+','+top);
  }
  if(c.x.frunze)for(i=0;i<Math.round(c.x.frunze*Math.max(1,H/200));i++){
    x=(i*71+58)%340+20;y=top+(i*47+30)%H;
    s+=lp('frunza',11000+i%4*2100,0,at(x,y,'<g transform="rotate('+(i*53-40)+') scale(1.15)">'+P('M0-4C3-2 3 2 0 4C-3 2-3-2 0-4Z',c.q(['#D59A3F','#C77F45','#B96A3C','#DDAF55'][i%4]))+L('M0-2.500V5.500',c.q('#8A4F2A'),.6)+'</g>'),r1(y)+','+top);
  }
  return s;
}
// frunze căzute, pe dealul din față
function fallen(c){var s='';if(c.look==='toamna')[[74,120],[118,124],[150,119],[184,125],[212,121],[236,126],[352,121]].forEach(function(p,i){s+='<ellipse cx="'+p[0]+'" cy="'+p[1]+'" rx="2.200" ry="1" transform="rotate('+(i%2?14:-12)+' '+p[0]+' '+p[1]+')" fill="'+c.q(['#D59A3F','#C77F45','#DDAF55'][i%3])+'"/>';});return s;}

// ── Cei care trec. Fiecare: stratul, unde stă când nu se mișcă nimic (pentru imagini și „mișcare redusă”), desenul ──
function bird(x,y,k,i){return at(x,y,lp('aripi',560+i%3*70,i*.27,'<path d="M-7 4L0-1L7 4" stroke-width="'+r1(2/k)+'"/>'),k);}
var GO={
  pasari:function(c){
    var s='';
    if(c.month==='cocori'||c.month==='frunze')[[0,0],[-13,-6],[-13,6],[-26,-12],[-26,12],[-39,18]].forEach(function(p,i){s+=bird(p[0],p[1],.62,i);});
    else s=bird(0,0,1,0)+bird(24,-9,.86,1)+(c.weeks>8?bird(-17,-12,.7,2):'');
    return [0,157,c.month==='cocori'||c.month==='frunze'?34:32,'<g fill="none" stroke="'+(c.n?mix(c.h[0],W,.45):c.h1[2])+'" stroke-linecap="round" stroke-linejoin="round">'+s+'</g>'];
  },
  avion:function(c){
    var a=c.n?mix(c.h[0],W,.72):W,d=c.n?mix(c.h[0],W,.35):c.h1[2],u=c.n?mix(c.h[0],W,.5):mix(c.h1[2],W,.55),t=c.n?c.lum:W;
    return [0,232,30,'<g transform="rotate(-4)">'+L('M-15-.5H-34',t,1.5,' opacity=".6"')+L('M-38-.5H-54',t,1.4,' opacity=".36"')+L('M-59-.5H-70',t,1.2,' opacity=".18"')+P('M-11-.8L-14.500-7.500H-11.500L-6.500-2Z',c.aur)+P('M-13-1.500C-6-3.400 5-3.500 10-2.600C13.500-2 14.500-.4 12.500.5C8 2.200-6 1.800-12 .4C-13.500 0-14-1.100-13-1.500Z',a)+P('M-13.500-.3C-7 .8 6 1 13.300-.2C13.200.1 12.900.3 12.500.5C8 2.200-6 1.800-12 .4C-12.800.2-13.300 0-13.500-.3Z',u)+P('M1.500.2L-5.500 6.800H-2.500L6 .4Z',d)+L('M-6-1.400H6',d,.9,' stroke-dasharray=".1 2.400"')+P('M9-2.700C11.500-2.400 13-1.700 13.300-1H9.800Z',d)+(c.noapte?lp('semnal',1300,0,C(-12.6,-7.6,1.3,c.q('#FFCF7A'))):'')+'</g>'];
  },
  biciclist:function(c){
    var d=c.look==='iarna'?(c.n?mix(c.h[2],K,.7):mix(c.h1[2],K,.5)):(c.n?mix(c.h[0],W,.65):mix(c.h1[2],K,.5)),k=.9;
    return [2,172,hillY(1,172)-.2,C(-6,-4,3.9,'none',' stroke="'+d+'"')+C(6,-4,3.9,'none',' stroke="'+d+'"')+L('M-6-4L-3-9.500H4L0-4H-6M4-9.500L6-4M4-9.500L4.600-11.500H6.200M-3-9.500L-3.500-11H-5M0-4L-3-9.500',d,k)+lp('pas',620,0,L('M-3.300-11.800L.6-7.800L-.2-3.200',d,1.8))+lp('pas',620,.5,L('M-3.300-11.800L1.600-9.200L.6-5.400',d,1.8))+L('M-3.300-12L.8-17.200',c.aur,3)+L('M1-16.500L3-13.500L5.600-12',c.aur,1.3)+C(2.8,-20,2.1,c.q('#E9C9A6'))+P('M.4-20.300A2.500 2.500 0 0 1 5.300-20.600Z',d),1];
  },
  vulpe:function(c){
    var a=c.q('#C9743A'),d=c.q('#93502A');
    return [3,186,hillY(2,186)+4,lp('pas',460,0,L('M-6-5L-7 0M-3.500-5V0M4-5L3.500 0M6.300-5.500L7.500 0',d,1.3))+lp('pas',460,.5,L('M-6-5L-3.800 0M-3.500-5L-7.800-1M4-5L6.800-.6M6.300-5.500L3.600 0',d,1.3))+P('M-7-8.500C-10.500-10.500-15-9.500-18.500-5.800C-15-4.200-10-4.200-6.500-6Z',a)+P('M-18.500-5.800C-17.300-7.100-16-8-14.700-8.500L-13.500-4.600C-15.300-4.700-17-5.100-18.500-5.800Z',W)+P('M-8-7C-8-9.500-5-10-2-9.600C1-9.300 4-10 6.500-11.300L9-7.500C8-5 5.500-4 2.500-4.200C-1-4.400-3-4-5.500-4C-7.200-4-8-5.500-8-7Z',a)+P('M5.500-10.500L6.300-15L8.700-12.700L11-13L12-15.200L12.800-12C14-10.800 15.600-10 17.300-9.600C16.300-8 13.500-6.700 11-6.700C8.500-6.700 6-8 5.500-10.500Z',a)+P('M17.300-9.600C16.300-8 13.500-6.700 11-6.700C9.900-6.700 8.900-7 8-7.500C11-7.800 14-8.800 15.700-10.100Z',W)+C(12.3,-10.6,.6,INK)];
  },
  sanie:function(c){
    var q=c.n?mix(c.h[0],W,.72):mix(c.h1[2],W,.3),d=c.n?mix(c.h[0],W,.5):mix(c.h1[2],K,.15);
    var ren=function(x,y,i){return at(x,y,lp('galop',620,i*.5,L('M-5.500-5L-8.500-1.500M-4-5L-5.500-.8M4-5.200L7.500-3M3-5L5.500-1.200',d,1)+P('M-6.500-7C-6.500-9-4-9.300 0-9C2-9 3.500-10 4.800-12.500L7.200-12C7-9 5.500-5.200 3-4.800C0-4.400-3-4.600-5-4.300C-6.300-4.600-6.500-5.800-6.500-7Z',q)+P('M4.600-12.300C5-14 6.800-14.200 8-13.300L10.600-11.600C10.800-10.900 10.200-10.600 9.500-10.700L6.800-10.900Z',q)+L('M5.800-14L4.500-18.500M5.200-16.200L7.300-17.800M5.600-14.300L3-16',d,.8)));};
    return [0,196,46,'<g transform="rotate(-9)">'+ren(28,0,0)+ren(46,-1,1)+L('M2-8L22-8.500L51-9.500',c.aur,.6)+P('M-17-13C-14-13-13.500-9.500-10-9.300H0C2-9.300 2.500-11.500 4.500-11.500C4.500-6 2.500-3-1.500-3H-10C-14.500-3-17-7-17-13Z',c.aur)+L('M-14-.3H2C5-.3 6.500-1.800 6.500-4M-10-3V-.3M-1-3V-.3',q,1.1)+P('M-13.500-9.500C-15-14-12-17.500-8.500-17C-5.500-16.500-5-12.500-6-9.300Z',d)+P('M-5-9.300C-5.500-13-3.500-15-1.500-15S2-13 1.300-9.300Z',q)+C(-1.3,-16.3,2,c.q('#E9C9A6'))+P('M-3.500-16.800C-3-19.500-1-20.500 1.800-19.500C.5-19 .6-18 .8-16.800Z',c.aur)+P('M-3-15.300C-2.500-13 0-13 .5-15.300C-.5-14.700-2-14.700-3-15.300Z',W)+'</g>'];
  },
  stea:function(c){return [0,206,30,'<g transform="rotate(24)">'+L('M0 0H-14',c.lum,1.5,' opacity=".85"')+L('M-14 0H-28',c.lum,1.1,' opacity=".45"')+L('M-28 0H-40',c.lum,.8,' opacity=".2"')+C(0,0,1.7,W)+'</g>'];}
};
// Cum trece fiecare: [cât ține, cadrele, curba]. Cadrele pornesc și se termină în afara desenului (x 0–390).
var _go={};
function pass(kind){
  if(_go[kind])return _go[kind];
  var f=[],i,x,X0,l,out;
  if(kind==='biciclist'||kind==='vulpe'){
    X0=kind==='vulpe'?186:172;l=kind==='vulpe'?2:1;
    for(i=0;i<=26;i++){x=-24+i*438/26;f.push({transform:'translate('+r1(x-X0)+'px,'+r1(hillY(l,Math.max(0,Math.min(390,x)))-hillY(l,X0)-(kind==='vulpe'&&i%2?1.2:0))+'px)'});}
    out=[kind==='vulpe'?9000:15000,f,'linear'];
  }else if(kind==='pasari')out=[12000,[{transform:'translate(-215px,22px)'},{transform:'translate(-110px,4px)'},{transform:'translate(-10px,9px)'},{transform:'translate(120px,-5px)'},{transform:'translate(290px,-14px)'}],'linear'];
  else if(kind==='avion')out=[15000,[{transform:'translate(-255px,17px)'},{transform:'translate(240px,-17px)'}],'linear'];
  else if(kind==='sanie')out=[12000,[{transform:'translate(-260px,30px)'},{transform:'translate(-90px,2px)'},{transform:'translate(40px,-3px)'},{transform:'translate(225px,-34px)'}],'linear'];
  else out=[1500,[{transform:'translate(-150px,-66px)',opacity:0},{transform:'translate(-90px,-40px)',opacity:1,offset:.25},{transform:'translate(10px,4px)',opacity:1,offset:.7},{transform:'translate(60px,27px)',opacity:0}],'ease-in'];
  return _go[kind]=out;
}
// Mișcările în buclă: [cadrele, curba, dus-întors, punctul în jurul căruia se mișcă]
function loop(kind,par){
  var p=String(par||'').split(','),y=parseFloat(p[0])||0,top=parseFloat(p[1])||0,k='translate(',s;
  switch(kind){
    case 'fum':return [[{transform:'translate(0px,1px)',opacity:.55},{transform:'translate(1.2px,-1.6px)',opacity:1}],'ease-in-out',1];
    case 'roata':return [[{transform:'rotate(0deg)'},{transform:'rotate(360deg)'}],'linear'];
    case 'leagan':return [[{transform:'rotate(-2.6deg)'},{transform:'rotate(2.6deg)'}],'ease-in-out',1,par&&par!=='0 0'?par:''];
    case 'balans':return [[{transform:'rotate(20deg)'},{transform:'rotate(-20deg)'}],'ease-in-out',1];
    case 'plimba':return [[{transform:'translate(-26px,0px)'},{transform:'translate(34px,0px)'}],'ease-in-out',1];
    case 'apa':return [[{transform:'translate(-5px,0px)',opacity:.35},{transform:'translate(5px,0px)',opacity:1}],'ease-in-out',1];
    case 'licar':return [[{opacity:1},{opacity:.3},{opacity:1}],'ease-in-out'];
    case 'licurici':return [[{opacity:0,transform:k+'0px,3px)'},{opacity:1,transform:k+'5px,-2px)'},{opacity:.15,transform:k+'9px,-6px)'},{opacity:.9,transform:k+'3px,-8px)'},{opacity:0,transform:k+'-4px,-3px)'}],'ease-in-out'];
    case 'artificiu':return [[{transform:'scale(.12)',opacity:0},{transform:'scale(.3)',opacity:1,offset:.08},{transform:'scale(1)',opacity:1,offset:.42},{transform:'scale(1.08)',opacity:0,offset:.72},{transform:'scale(1.08)',opacity:0}],'ease-out'];
    case 'salt':return [[{transform:k+'0px,0px)'},{transform:k+'0px,0px)',offset:.42},{transform:k+'4px,-5px)',offset:.46},{transform:k+'8px,0px)',offset:.5},{transform:k+'8px,0px)',offset:.9},{transform:k+'4px,-5px)',offset:.95},{transform:k+'0px,0px)'}],'linear'];
    case 'dans':return [[{transform:'rotate(-5deg)'},{transform:'rotate(6deg)'}],'ease-in-out',1];
    case 'bate':return [[{transform:'scaleX(1)'},{transform:'scaleX(.3)'}],'ease-in-out',1];
    case 'flutur':return [[{transform:k+'0px,0px)'},{transform:k+'16px,-9px)'},{transform:k+'34px,-2px)'},{transform:k+'22px,8px)'},{transform:k+'-6px,5px)'},{transform:k+'-20px,-6px)'},{transform:k+'0px,0px)'}],'ease-in-out'];
    case 'foc':return [[{transform:'scale(1,1)'},{transform:'scale(.9,1.14)'},{transform:'scale(1.06,.9)'},{transform:'scale(1,1)'}],'ease-in-out'];
    case 'privire':return [[{transform:'rotate(0deg)'},{transform:'rotate(0deg)',offset:.4},{transform:'rotate(58deg)',offset:.5},{transform:'rotate(62deg)',offset:.85},{transform:'rotate(0deg)',offset:.94},{transform:'rotate(0deg)'}],'ease-in-out'];
    case 'clipit':return [[{transform:'scaleY(1)'},{transform:'scaleY(1)',offset:.93},{transform:'scaleY(.1)',offset:.965},{transform:'scaleY(1)'}],'linear'];
    case 'balon':return [[{transform:'translate(-135px,14px)'},{transform:'translate(-20px,-3px)'},{transform:'translate(110px,6px)'},{transform:'translate(300px,-8px)'}],'linear'];
    case 'aripi':return [[{transform:'scaleY(1.15)'},{transform:'scaleY(-.35)'}],'ease-in-out',1];
    case 'semnal':return [[{opacity:1},{opacity:1,offset:.2},{opacity:.1,offset:.3},{opacity:.1}],'linear'];
    case 'pas':return [[{opacity:1},{opacity:1,offset:.5},{opacity:0,offset:.501},{opacity:0}],'linear'];
    case 'galop':return [[{transform:'rotate(-5deg)'},{transform:'rotate(6deg)'}],'ease-in-out',1];
    case 'ninge':s=[top-4-y,134-y];return [[{transform:k+'0px,'+r1(s[0])+'px)'},{transform:k+'5px,'+r1(s[0]+(s[1]-s[0])*.33)+'px)'},{transform:k+'-3px,'+r1(s[0]+(s[1]-s[0])*.66)+'px)'},{transform:k+'2px,'+r1(s[1])+'px)'}],'linear'];
    case 'frunza':s=[top-8-y,138-y];return [[0,.2,.4,.6,.8,1].map(function(t,i){return {transform:k+[0,15,-3,17,2,12][i]+'px,'+r1(s[0]+(s[1]-s[0])*t)+'px)'};}),'ease-in-out'];
  }
  return null;
}
// de unde pornește o buclă care cade: din locul ei din desen, ca mișcarea să înceapă fără salt
function fallStart(kind,par){if(kind!=='ninge'&&kind!=='frunza')return null;var p=String(par).split(','),y=+p[0],t=+p[1],a=kind==='ninge'?4:8;return (y-t+a)/(130-t+2*a);}

// Dealurile iarna
function snowHills(h,dark,night){return night?[mix(h[0],W,.2),mix(h[0],W,.4),mix(h[0],W,.62)]:(dark?[mix(h[0],W,.14),mix(h[0],W,.24),mix(h[0],W,.36)]:[mix(h[0],W,.55),mix(h[1],W,.68),mix(h[2],W,.93)]);}
// Luna: partea luminată a cercului (cx, cy, r), după faza ei; nu dispare niciodată de tot
function moonPath(p,cx,cy,r){
  var up=p<.5,q=up?p:1-p;q=Math.max(.1,Math.min(.5,q));
  var k=Math.cos(2*Math.PI*q),rot=(up?24:-24)*Math.PI/180,x=Math.sin(rot)*r,y=Math.cos(rot)*r,a=[r1(cx+x),r1(cy-y)],b=[r1(cx-x),r1(cy+y)],s=up?1:0,rx=Math.max(.1,r1(r*Math.abs(k)));
  return 'M'+a.join(' ')+'A'+r+' '+r+' 0 0 '+s+' '+b.join(' ')+'A'+rx+' '+r+' '+(up?24:-24)+' 0 '+(k>0?1-s:s)+' '+a.join(' ')+'Z';
}
function moonSvg(p,fill){
  var q=p<.5?p:1-p,s='';
  if(q>.44)s=C(304,38,24,fill,' opacity=".09"')+C(304,38,17,fill)+P('M297 30a4.500 4.500 0 1 0 6 6 5 5 0 0 1-6-6zM309 42a3.500 3 0 1 0 5 1 4 4 0 0 1-5-1z',mix(fill,'#8E7F55',.28));
  else s=P(moonPath(p,304,38,17),fill);
  return cer(304,'<g class="sky-orb">'+s+'</g>');
}

// ── Straturile. o = {h (dealurile temei), dark, con, time, way, tall, st, now, md, rest, orto, nou} →
// {hills, moon, sky (cine trece pe cer și ce stă în spatele dealurilor), back:[1, 2], front, over} ──
function layers(o){
  var night=o.time==='noapte',t=things(o.st,o),con=o.con,h1=o.h,h=t.cal.look==='iarna'&&!con?snowHills(o.h,o.dark,night):o.h;
  var grey=function(k){var v=rgb(k);v=Math.round(v[0]*.3+v[1]*.59+v[2]*.11);v=(v<16?'0':'')+v.toString(16);return '#'+v+v+v;};
  var q=con?grey:(o.dark?function(k){return mix(k,o.h[0],.22);}:function(k){return k;});
  var c={h:h,h1:h1,n:night||o.dark||false,noapte:night,q:q,aur:con?W:q('#E2B540'),lum:con?W:'#F3E7C4',x:t.x,look:t.cal.look,month:t.cal.month,weeks:o.st.weeks,early:o.st.early,way:o.way,top:o.tall?-(o.tall===true?213:o.tall):0};
  c.mid=!!(t.x.iepuras||t.x.omat||t.x.plaja||t.x.cort);
  var pre=['','','',''],back=['','','',''],put=function(r){if(r[2])back[r[0]]+=r[1];else pre[r[0]]+=r[1];};
  // copacii, de la stânga la dreapta; unul nou e auriu cât e pe ecranul de final
  var a2=c.n?[mix(o.h[0],W,o.dark&&!night?.12:.2),o.dark&&!night?mix(o.h[2],K,.25):o.h[0]]:[mix(h1[2],K,.18),mix(h1[2],K,.38)],a1=c.n?[mix(o.h[0],W,o.dark&&!night?.2:.3),mix(o.h[0],W,o.dark&&!night?.06:.16)]:[mix(h1[1],h1[2],.7),h1[2]],nw=o.nou&&o.st.fresh?(o.st.weeks-1)%TREES:-1;
  if(c.look==='iarna'&&night){a2=[mix(o.h[0],W,.06),mix(o.h[0],K,.2)];a1=[mix(o.h[0],W,.12),mix(o.h[0],K,.05)];}
  T.map(function(t,i){return {t:t,i:i,k:treeSize(i,o.st.weeks)};}).filter(function(e){return e.k&&!(o.way&&e.t[0]===1&&(Math.abs(e.t[1]-150)<46||Math.abs(e.t[1]-300)<32))&&!(o.way&&Math.abs(e.t[1]-148)<16);}).sort(function(a,b){return a.t[1]-b.t[1];}).forEach(function(e){
    var t=e.t,H=t[3]*e.k,y=hillY(t[0],t[1])+(t[0]===2?2.5:1.5),p=t[0]===2?a2:a1,a=p[0],u=p[1],isN=e.i===nw,g;
    if((c.look==='toamna'||(c.look==='septembrie'&&e.i%3===1))&&!VERDE[t[2]]){g=q(['#D59A3F','#C77F45','#B96A3C','#DDAF55'][e.i%4]);a=mix(g,h[0],(t[0]===2?0:.25)+(night?.45:0));u=mix(a,con?K:'#5E2F1E',.32);}
    if(c.look==='primavara'&&(t[2]==='rotund'||t[2]==='mar')){a=mix(q('#F0C9CF'),night?o.h[0]:W,night?.5:(t[0]===2?.1:.25));u=mix(a,con?K:'#B0607A',.28);}
    else if(c.look==='primavara'&&(t[2]==='salcie'||t[2]==='mesteacan')){a=mix(q('#A9C48F'),night?o.h[0]:h[0],night?.5:(t[0]===2?0:.25));u=mix(a,con?K:'#3F6B5A',.32);} // frunza nouă
    if(isN){a=c.aur;u=mix(c.aur,h1[2],.35);}
    var alb=t[2]==='mesteacan'?(c.look==='iarna'?mix(u,W,.35):mix(h[0],W,c.n?.55:.8)):'',s=tree(t[2],t[1],y,H,a,u,alb),b=COR[t[2]];
    if(t[2]==='mar'&&(c.month==='cort'||c.look==='septembrie'))[[-.24,.5],[-.06,.66],[.12,.5],[.24,.64],[.06,.82]].forEach(function(m){s+=C(t[1]+m[0]*H,y-m[1]*H,r1(H*.045),c.aur);}); // merele
    if(c.look==='iarna'&&b)b.slice(0,t[2]==='pin'?3:1).forEach(function(m){var X0=m[2]*H,Y0=m[3]*H;s+=P('M'+r1(t[1]+m[0]*H-X0*.8)+' '+r1(y-m[1]*H-Y0*.6)+'A'+r1(X0)+' '+r1(Y0)+' 0 0 1 '+r1(t[1]+m[0]*H+X0*.8)+' '+r1(y-m[1]*H-Y0*.6)+'q'+r1(-X0*.4)+' '+r1(Y0*.45)+' '+r1(-X0*.8)+' 0t'+r1(-X0*.8)+' 0Z',c.n&&!night?mix(h[2],W,.6):(night?mix(h[2],W,.35):W));});
    if(c.look==='iarna'&&t[2]==='brad'){var w=H*.167,v=y-H,z=v+H*.4,d=r1(w*.43);s+=P('M'+t[1]+' '+r1(v-.4)+'L'+r1(t[1]+w*.86)+' '+r1(z-1.4)+'l-'+d+' -1.600l-'+d+' 2.200l-'+d+' -2.200l-'+d+' 1.600Z',c.n&&!night?mix(h[2],W,.6):W);}
    pre[t[0]]+='<g class="pz-t'+(isN?' pz-nou':'')+'" data-x="'+t[1]+'">'+s+'</g>';
  });
  ['curcubeu','car','artificii','moara','balon','lac','barca','lumini','cabana','bufnita','carare','lumina','banca','leagan','cutie','ghiocei','flori','caprioara','omat','iepuras','plaja','cort','fluturi','licurici'].forEach(function(k){if(!t.x[k])return;var a=X[k](c);if(JOS[k])a[1]='<g class="pz-jos">'+a[1]+'</g>';if(CER[k])a[1]=cer(CER[k],a[1],k==='moara'?'pz-moara':'');put(a);});
  pre[3]=fallen(c)+pre[3];
  // cine trece: în desenul care nu se mișcă se vede doar primul (și păsările, ca înainte)
  t.go.forEach(function(k,i){
    var g=GO[k](c),still=i===0||(k==='pasari'&&t.go[0]!=='sanie'),s='<g class="pz-go'+(k==='pasari'?' sky-birds':'')+'" data-go="'+k+'"'+(still&&k!=='stea'?'':' visibility="hidden"')+'>'+at(g[1],g[2],g[3])+'</g>';
    if(g[0]===2)back[2]+=s;else if(g[0]===3)pre[3]+=s;else back[0]+=cer(0,s,'pz-zbor');
  });
  return {hills:h,moon:night?moonSvg(moon(o.now),con?W:'#F3E7C4'):'',sky:back[0]+pre[0],back:[back[1]+pre[1],back[2]+pre[2]],front:pre[3]+falling(c),things:t};
}

var API={TREES:TREES,GROW:GROW,stateOf:stateOf,treeSize:treeSize,easter:easter,moon:moon,calendar:calendar,things:things,layers:layers,pass:pass,loop:loop,fallStart:fallStart,cer:cer,hillY:hillY,T:T,FLORI:FLORI,GO:GO,X:X};
if(typeof module!=='undefined'&&module.exports)module.exports=API;
else root.Peisaj=API;
})(typeof window!=='undefined'?window:this);
