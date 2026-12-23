// ═══════════════════════════════════════════════════════════════
// APLICAȚIA DE ANDROID, partea 1: ce lipsește unui WebView față de Chrome (rulează înaintea oricărui rând din aplicație)
//
// index.html e ACELAȘI ca în browser. Aici, uneltele browserului pe care le folosește primesc în spate telefonul:
//   localStorage            → fișierele aplicației (Store.java): nu le golește sistemul și nu au limita de 5 MB
//   Notification            → notificările Android
//   showSaveFilePicker & co → fereastra de fișiere a telefonului, cu acces de durată la fișierul ales
//   navigator.share, <a download>, navigator.wakeLock → trimiterea, Descărcări, ecranul aprins
//   navigator.serviceWorker → nu există: versiunea nouă vine din Google Play
// Partea a doua (3-aplicatia.js) leagă pauza, mementourile și textele care diferă.
// ═══════════════════════════════════════════════════════════════
(function(){
  'use strict';
  var D=window.FjDirect,C=window.Capacitor;
  if(!D||!C||!C.nativePromise)return;
  var call=function(m,o){return C.nativePromise('Fj',m,o||{});};
  var N=window.FJ={
    ver:window.FJ_VER||0,
    call:call,
    on:function(ev,fn){C.nativeCallback('Fj','addListener',{eventName:ev},fn);},
    // pauza de acum, după serviciul telefonului: {d: ora de final sau 0, t: cât ține, ms}
    rest:function(){try{return JSON.parse(D.rest());}catch(e){return {d:0,t:0};}},
    opened:function(){return D.opened();},
    ready:function(){D.ready();}
  };
  var domErr=function(e){return new DOMException(String(e&&e.message||e),(e&&e.code)||'UnknownError');};
  var def=function(o,k,v){Object.defineProperty(o,k,{value:v,configurable:true,writable:true,enumerable:true});};

  // ── Jurnalul și setările ──
  // Cheile „nativ_*” sunt ale telefonului: aplicația nu le vede, deci nu intră în copii și nu pleacă la o ștergere.
  var BIG=65536,JURNAL='fitness_jurnal_v1',own=/^nativ_/;
  var all=JSON.parse(D.all()),mem=new Map();
  Object.keys(all).sort().forEach(function(k){if(!own.test(k))mem.set(k,all[k]);});
  N.get=function(k){return Object.prototype.hasOwnProperty.call(all,k)?all[k]:null;};
  N.set=function(k,v){all[k]=v;D.put(k,v,false);};
  N.del=function(k){delete all[k];D.remove(k);};
  var api={
    getItem:function(k){k=String(k);return mem.has(k)?mem.get(k):null;},
    setItem:function(k,v){
      k=String(k);v=String(v);
      if(mem.get(k)===v)return;
      // jurnalul și textele mari se scriu pe loc: dacă telefonul n-are loc, aplicația trebuie să afle acum
      if(!D.put(k,v,k===JURNAL||v.length>BIG))throw new DOMException('Telefonul nu mai are loc.','QuotaExceededError');
      mem.set(k,v);
    },
    removeItem:function(k){k=String(k);if(mem.delete(k))D.remove(k);},
    key:function(i){return Array.from(mem.keys())[i]||null;},
    clear:function(){Array.from(mem.keys()).forEach(function(k){api.removeItem(k);});}
  };
  def(window,'localStorage',new Proxy(api,{
    get:function(t,k){return k==='length'?mem.size:(k in t?t[k]:(mem.has(k)?mem.get(k):undefined));},
    set:function(t,k,v){t.setItem(k,v);return true;},
    deleteProperty:function(t,k){t.removeItem(k);return true;},
    has:function(t,k){return k in t||mem.has(k);},
    ownKeys:function(){return Array.from(mem.keys());},
    getOwnPropertyDescriptor:function(t,k){return mem.has(k)?{value:mem.get(k),writable:true,enumerable:true,configurable:true}:undefined;}
  }));

  // ── Fără service worker; aplicația e instalată ──
  delete Navigator.prototype.serviceWorker;
  def(navigator,'standalone',true);

  // ── Notificările ──
  function Notif(title,o){o=o||{};call('notifyNow',{title:String(title),body:String(o.body||''),action:(o.data&&o.data.action)||''});}
  Object.defineProperty(Notif,'permission',{get:function(){return D.notif();}});
  Notif.requestPermission=function(){
    if(D.notif()==='granted')return Promise.resolve('granted');
    // refuzate de două ori, Android nu mai întreabă: rămâne ecranul din setările telefonului
    return call('askNotif').then(function(r){if(!r.ok&&N.notifOff)N.notifOff();return r.ok?'granted':'denied';});
  };
  def(window,'Notification',Notif);

  // ── Ecranul rămâne aprins ──
  var lock=null;
  def(navigator,'wakeLock',{request:function(){
    return call('keepAwake',{on:true}).then(function(){
      var l=new EventTarget();lock=l;
      l.release=function(){
        if(lock!==l)return Promise.resolve();
        lock=null;l.dispatchEvent(new Event('release'));
        return call('keepAwake',{on:false});
      };
      return l;
    });
  }});

  // ── Fișierul ales de om ──
  function handle(o){
    var fail=function(e){throw domErr(e);};
    var perm=function(){return call('canWrite',{uri:o.uri}).then(function(r){return r.ok?'granted':'denied';});};
    return {
      kind:'file',name:o.name,uri:o.uri,
      queryPermission:perm,requestPermission:perm,
      getFile:function(){return call('readFile',{uri:o.uri}).then(function(r){
        return {name:o.name,lastModified:r.time,size:r.text.length,text:function(){return Promise.resolve(r.text);}};
      },fail);},
      createWritable:function(){
        var parts=[];
        return Promise.resolve({
          write:function(x){parts.push(String(x));return Promise.resolve();},
          close:function(){return call('writeFile',{uri:o.uri,text:parts.join('')}).catch(fail);}
        });
      }
    };
  }
  N.handle=handle;
  N.pick=function(o){return call('pickFile',o).catch(function(e){throw domErr(e);});};
  def(window,'showSaveFilePicker',function(o){
    // alt nume decât al browserului: două jurnale care scriu în același fișier s-ar tot întreba unul pe altul
    var n=(o&&o.suggestedName)||'fitness-jurnal.json';
    return N.pick({create:true,name:n.replace(/^fitness-jurnal\.json$/,'fitness-jurnal-aplicatie.json')}).then(handle);
  });
  def(window,'showOpenFilePicker',function(){return N.pick({}).then(function(r){return [handle(r)];});});

  // ── Trimis mai departe și salvat în Descărcări ──
  function b64(blob){
    return new Promise(function(res,rej){
      var r=new FileReader();r.onload=function(){res(String(r.result).split(',')[1]||'');};r.onerror=function(){rej(r.error);};
      r.readAsDataURL(blob);
    });
  }
  def(navigator,'canShare',function(o){return !!(o&&o.files&&o.files.length===1);});
  def(navigator,'share',function(o){
    var f=o&&o.files&&o.files[0];
    if(!f)return Promise.reject(new DOMException('doar fișiere','NotAllowedError'));
    return b64(f).then(function(d){
      return call('shareFile',{name:f.name,mime:f.type||'application/octet-stream',data:d,title:o.title||'',text:o.text||''});
    }).catch(function(e){throw domErr(e);});
  });
  var click=HTMLElement.prototype.click;
  HTMLAnchorElement.prototype.click=function(){
    var a=this;
    if(!a.hasAttribute('download')||!/^(blob|data):/.test(a.href))return click.call(a);
    // fetch pornește acum: aplicația șterge adresa blob: peste o clipă
    fetch(a.href).then(function(r){return r.blob();}).then(function(b){
      return b64(b).then(function(d){return call('saveDownload',{name:a.download,mime:b.type||'application/octet-stream',data:d});});
    }).catch(function(e){
      console.error('salvarea în Descărcări',e);
      if(window.showToast)showToast('Nu am putut salva fișierul pe telefon.','var(--amber)');
    });
  };
})();
