// Verificările legăturii dintre aplicație și telefon: node native/test-legaturi.js   (Playwright cu Chromium; ~20 s)
//
// Rulează aplicația de Android (index.html + scripturile din native/web) într-un browser, cu partea de Java înlocuită de
// un telefon simulat. Paza de care depinde totul: orice funcție din index.html pe care o îmbracă native/web există încă
// și face ce ne așteptăm. Dacă un fir care lucrează la aplicația din browser redenumește una, aici se vede.
// Partea de Java (pauza cu ecranul stins, mementourile, fișierele) se verifică pe un telefon adevărat simulat, în
// .github/workflows/android.yml.
'use strict';
const fs = require('fs'), path = require('path');
let pw; try { pw = require('playwright'); } catch (e) { console.log('Lipsește Playwright (npm ci în native/).'); process.exit(1); }
const B = require('./build-web.js');
const SHOTS = process.env.SHOTS || '';
let pass = 0, fail = 0;
const assert = (c, msg, got) => { if (c) pass++; else { fail++; console.log('  ✗ ' + msg + (got !== undefined ? '  → ' + JSON.stringify(got) : '')); } };
const section = t => console.log('▸ ' + t);
const TYPES = { js: 'application/javascript', html: 'text/html; charset=utf-8', json: 'application/json', png: 'image/png', woff2: 'font/woff2' };
const NOW = '2026-12-03T10:00:00'; // joi

// Telefonul simulat: ce ține minte trece peste reîncărcare în localStorage-ul adevărat al browserului (cheile „tel:”)
function telefon() {
  const real = window.localStorage, P = 'tel:';
  const st = window.__tel = { calls: [], on: {}, wait: {}, notif: real.getItem('t:notif') || 'granted', restFail: false, full: false, opened: real.getItem('t:opened') || '', ready: 0, awake: false };
  real.removeItem('t:opened');
  st.real = real;
  st.rest = () => JSON.parse(real.getItem('t:rest') || '{"d":0,"t":0}');
  st.setRest = r => real.setItem('t:rest', JSON.stringify(r));
  st.files = () => JSON.parse(real.getItem('t:files') || '{}');
  st.file = (u, x) => { const f = st.files(); f[u] = x; real.setItem('t:files', JSON.stringify(f)); };
  window.FjDirect = {
    all() { const o = {}; for (let i = 0; i < real.length; i++) { const k = real.key(i); if (k.startsWith(P)) o[k.slice(P.length)] = real.getItem(k); } return JSON.stringify(o); },
    put(k, v, w) { st.wait[k] = w; if (st.full && w) return false; real.setItem(P + k, v); return true; },
    remove(k) { real.removeItem(P + k); },
    rest() { return JSON.stringify(st.rest()); },
    notif() { return st.notif; },
    opened() { const a = st.opened; st.opened = ''; return a; },
    ready() { st.ready++; }
  };
  const err = (m, code) => Object.assign(new Error(m), { code });
  const M = {
    restStart(o) { if (st.restFail) throw err('background'); st.setRest({ d: o.deadline, t: o.total }); },
    restStop() { st.setRest({ d: 0, t: 0 }); },
    askNotif() { st.notif = st.answer || 'granted'; return { ok: st.notif === 'granted' }; },
    steps(o) { const x = st.pasi; return x ? { can: true, ok: x.ok, days: x.ok && o.days ? Object.assign({}, x.days) : undefined } : { can: false, ok: false }; },
    async askSteps() { if (st.pasDa === false) await new Promise(r => setTimeout(r, st.pasMs || 0)); st.pasi.ok = st.pasDa !== false; return { ok: st.pasi.ok }; },
    keepAwake(o) { st.awake = o.on; },
    pickFile(o) {
      const u = real.getItem('t:pick'); if (!u) throw err('anulat', 'AbortError');
      if (st.files()[u] === undefined) st.file(u, '');
      return { uri: u, name: u.split('/').pop(), keep: true };
    },
    canWrite() { return { ok: !real.getItem('t:faravoie') }; },
    readFile(o) { const t = st.files()[o.uri]; if (t === undefined) throw err('x', 'NotFoundError'); return { text: t, time: 1 }; },
    writeFile(o) { st.file(o.uri, o.text); }
  };
  window.Capacitor = {
    nativePromise(p, m, o) { st.calls.push([m, JSON.parse(JSON.stringify(o || {}))]); return new Promise((res, rej) => { try { res(M[m] ? M[m](o || {}) : undefined); } catch (e) { rej(e); } }); },
    nativeCallback(p, m, o, cb) { (st.on[o.eventName] = st.on[o.eventName] || []).push(cb); }
  };
  st.emit = (e, x) => (st.on[e] || []).forEach(f => f(x));
  st.of = m => st.calls.filter(c => c[0] === m).map(c => c[1]);
}

(async () => {
  B.build();
  const html = fs.readFileSync(path.join(B.WWW, 'index.html'), 'utf8');
  const src = fs.readFileSync(path.join(__dirname, 'web/3-aplicatia.js'), 'utf8');
  const browser = await pw.chromium.launch();

  async function open(o = {}) {
    const ctx = await browser.newContext({ viewport: { width: o.w || 375, height: o.h || 812 }, locale: 'ro-RO', timezoneId: 'Europe/Bucharest', isMobile: true, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1,
      userAgent: 'Mozilla/5.0 (Linux; Android 16; SM-S931B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/145.0.0.0 Mobile Safari/537.36' });
    await ctx.addInitScript(telefon);
    await ctx.route('https://localhost/**', r => {
      const p = new URL(r.request().url()).pathname.replace(/^\//, '') || 'index.html', f = path.join(B.WWW, p);
      if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[p.split('.').pop()] || 'application/octet-stream' } });
    });
    await ctx.route(/^(?!https:\/\/localhost|blob:|data:)/, r => r.abort());
    const p = await ctx.newPage(); p.errors = [];
    p.on('pageerror', e => p.errors.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && /Aplicația de Android|mementourile/.test(m.text())) p.errors.push(m.text()); });
    p.on('dialog', d => { p.errors.push('fereastră a browserului: ' + d.message()); d.dismiss().catch(() => {}); });
    await p.clock.install({ time: new Date(NOW) });
    await p.goto('https://localhost/index.html');
    if (!o.nou) {
      await p.evaluate(a => {
        const P = { sex: 'M', age: 35, height: 178, weight: 82, experience: 'intermediar', equipment: 'home_min', hasBara: true, days: 4, goal: 'fit', morningRoutine: true, name: 'Test', emphasis: 'echilibrat', bodySet: 1 };
        const L = { user_profile: JSON.stringify(P), custom_program: JSON.stringify(ProgramGenerator.generateProgram(P)), onboarding_done: '1', training_days: JSON.stringify({ days: [0, 1, 3, 4] }), app_lang: a.lang || 'ro', app_mode: a.mode || 'light', ask_rate: '0', kp_used: '1', program_cycle_start: '2026-11-30' };
        for (const k in L) localStorage.setItem(k, L[k]);
        const st = { version: 1, rows: [] };
        exercises && Object.keys(JSON.parse(L.custom_program).exercises).forEach(dk => (JSON.parse(L.custom_program).exercises[dk].list || []).forEach(e => { for (let s = 1; s <= 3; s++) st.rows.push({ date: '26.11.2026', day: 'JOI', type: 'antrenament', exercise: e.name, set: s, reps: 10, kg: 20, note: '', ts: Date.parse('2026-11-26T10:00:00') }); }));
        localStorage.setItem('fitness_jurnal_v1', JSON.stringify(st));
        FJ.set('nativ_pauza_intrebat', '1');
        for (const k in (a.ls || {})) localStorage.setItem(k, a.ls[k]);
      }, { lang: o.lang, mode: o.mode, ls: o.ls });
      await boot(p);
    }
    return p;
  }
  async function boot(p) { await p.reload(); await p.waitForFunction(() => window.__tel.ready > 0); await p.waitForTimeout(150); }
  const close = async p => { assert(!p.errors.length, 'fără erori', p.errors); await p.context().close(); };
  const calls = (p, m) => p.evaluate(m => __tel.of(m), m);
  const shot = async (p, n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.waitForTimeout(350); await p.screenshot({ path: path.join(SHOTS, n + '.png') }); } };
  // Salvează primul set, ca omul: din ecranul exercițiului
  const saveSet = async p => { await p.evaluate(() => { openSession(0); }); await p.evaluate(() => { sessSave(true); }); await p.waitForTimeout(120); };

  section('Fiecare funcție pe care o îmbrac există în index.html');
  {
    const names = new Set();
    for (const m of src.matchAll(/wrap\('(\w+)'/g)) names.add(m[1]);
    for (const m of src.matchAll(/window\.(\w+)=(?:window\.\w+=)?function/g)) names.add(m[1]);
    ['scheduleReminder', 'scheduleBackupReminder', 'saveNotifCfg', 'saveBackupCfg', 'markBackupDone', 'sessUpNext', 'sessList', 'sessDayKey', 'aziCurrentIdx', 'exDoneCount', 'effectiveSets', 'getRestTimerCfg', 'getMelodyId', 'restRunSave', 'tickRestTimer', 'sessRestGo', 'restDiag',
      'notifBody', 'weekScheduleFor', 'planIso', 'mondayOf', 'isTrainingExDay', 'ssDur', 'ssMin', 'ssPairsOf', 'ssSetting', 'getProgramWeek', 'getNotifCfg', 'getBackupCfg', 'appVerTxt', 'verSeenCheck', 'importApply', 'sanitizeRows', 'sanitizePhotos', 'obRender', 'appAsk', 'setOpen', 'acOpen', 'missedDismissMap', 'missedLaterMap', 'careNow', 'allExKeys', 'isRIRRelevant', 'programSince', 'ptOnly', 'isPtKey', 'ziNm'].forEach(n => names.add(n));
    const miss = [...names].filter(n => !new RegExp('\\nfunction ' + n + '\\(').test(html));
    assert(names.size > 40 && !miss.length, 'toate funcțiile de care depinde aplicația de Android', miss);
    // o funcție chemată prin variabilă (setInterval(tick,…)) înainte de îmbrăcare ar ocoli-o
    assert(!/acDb\s*=/.test(html.replace(/window\.acDb=/g, '')), 'acDb nu e redefinită în index.html');
    assert(B.version() > 200 && html.includes('FJ_VER=' + B.version()), 'versiunea din sw.js');
  }

  section('Jurnalul stă în fișierele telefonului');
  {
    const p = await open();
    const r = await p.evaluate(() => {
      const o = { sw: 'serviceWorker' in navigator, wait: (addRow({ type: 'rating', date: today(), day: 'JOI', exercise: 'energy', note: '7' }), __tel.wait.fitness_jurnal_v1 === true), seen: Object.keys(localStorage).filter(k => /^nativ_/.test(k)), n: localStorage.length, k0: typeof localStorage.key(0), none: localStorage.getItem('nu_exista'), prop: localStorage.nu_exista };
      localStorage.setItem('x_mic', 5); o.mic = [localStorage.getItem('x_mic'), localStorage.x_mic, 'x_mic' in localStorage, __tel.real.getItem('tel:x_mic'), __tel.wait.x_mic];
      delete localStorage.x_mic; o.del = [localStorage.getItem('x_mic'), __tel.real.getItem('tel:x_mic')];
      __tel.full = true;
      const inainte = localStorage.getItem('fitness_jurnal_v1');
      try { localStorage.setItem('fitness_jurnal_v1', '{"rows":[]}'); o.plin = 'a trecut'; } catch (e) { o.plin = e.name; }
      o.neatins = localStorage.getItem('fitness_jurnal_v1') === inainte;
      __tel.full = false;
      return o;
    });
    assert(!r.sw, 'fără service worker');
    assert(r.n > 8 && r.k0 === 'string' && r.none === null && r.prop === undefined, 'se poartă ca localStorage', r);
    assert(!r.seen.length, 'cheile telefonului nu se văd din aplicație', r.seen);
    assert(JSON.stringify(r.mic) === '["5","5",true,"5",false]' && r.del[0] === null && r.del[1] === null, 'scris, citit, șters', [r.mic, r.del]);
    assert(r.wait, 'jurnalul se scrie pe loc, nu „mai târziu”');
    assert(r.plin === 'QuotaExceededError' && r.neatins, 'telefon plin: aplicația află, iar jurnalul rămâne', r.plin);
    const c = await p.evaluate(() => { const b = snapCollect(); localStorage.clear(); const gol = localStorage.length, nat = FJ.get('nativ_pauza_intrebat'), nat2 = __tel.real.getItem('tel:nativ_pauza_intrebat'); for (const k in b) localStorage.setItem(k, b[k]); return { gol, nat, nat2, n: Object.keys(b).length, inapoi: localStorage.length }; });
    assert(c.gol === 0 && c.nat === '1' && c.nat2 === '1' && c.inapoi === c.n, 'golirea și întoarcerea la o copie nu ating cheile telefonului', c);
    await close(p);
  }

  section('Pauza');
  {
    const p = await open();
    await p.evaluate(() => { window.__beep = 0; const a = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { window.__beep++; return a.call(this); }; });
    await saveSet(p);
    let s = await calls(p, 'restStart');
    const d = await p.evaluate(() => restTimerState.deadline);
    assert(s.length === 1 && s[0].deadline === d && s[0].total > 30000 && s[0].sound === true && s[0].melody === 'marimba', 'salvarea unui set pornește ceasul telefonului, la aceeași oră', s[0]);
    assert(/^Urmează: .+, setul 2 din \d$/.test(s[0].text.next) && s[0].text.skip === 'Sunt gata', 'notificarea spune ce urmează', s[0].text);
    assert(await p.evaluate(() => window.__beep) === 0, 'nimic nu cântă pe furiș în pagină (muzica rămâne)');
    await p.evaluate(() => restTimerAdjust(15));
    s = await calls(p, 'restStart');
    assert(s.length === 2 && s[1].deadline === d + 15000, '+15 s din aplicație ajunge la telefon');
    await p.evaluate(d => { const r = { d: d + 30000, t: 120000 }; __tel.setRest(r); __tel.emit('rest', r); }, d);
    assert(await p.evaluate(() => [restTimerState.deadline, JSON.parse(localStorage.getItem('rest_run')).d]).then(x => x[0] === d + 30000 && x[1] === x[0]), '+15 s din notificare ajunge în aplicație');
    // aplicația închisă și redeschisă în pauză; între timp „+15 s” din notificare
    await p.evaluate(d => __tel.setRest({ d: d + 45000, t: 135000 }), d);
    await boot(p);
    assert(await p.evaluate(() => restTimerState.deadline) === d + 45000, 'redeschisă în pauză: ora adevărată e a telefonului');
    await p.evaluate(() => { const r = { d: 0, t: 0 }; __tel.setRest(r); __tel.emit('rest', r); });
    assert(await p.evaluate(() => !restTimerState.deadline && !localStorage.getItem('rest_run')), '„Sunt gata” din notificare oprește pauza și în aplicație');
    await p.evaluate(() => { openSession(0); sessSave(true); });
    await p.waitForTimeout(100);
    const n0 = (await calls(p, 'restStop')).length;
    await p.evaluate(() => { window.__vib = 0; window.__beep = 0; const a = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { window.__beep++; return a.call(this); }; });
    await p.clock.fastForward(400000); await p.waitForTimeout(150);
    assert(await p.evaluate(() => !restTimerState.deadline && window.__beep === 0), 'la final cântă doar telefonul, pagina tace');
    assert((await calls(p, 'restStop')).length === n0, 'finalul nu taie melodia telefonului');
    await p.evaluate(() => { __tel.restFail = true; openSession(0); sessSave(true); });
    await p.waitForTimeout(100);
    await p.clock.fastForward(400000); await p.waitForTimeout(150);
    assert(await p.evaluate(() => window.__beep) >= 1, 'dacă ceasul telefonului n-a pornit, sună pagina, ca în browser');
    await p.evaluate(() => { __tel.restFail = false; openSession(1); sessSave(true); });
    await p.waitForTimeout(100);
    await p.evaluate(() => sessRestGo());
    assert((await calls(p, 'restStop')).length === n0 + 1, '„Sunt gata” din aplicație oprește ceasul telefonului');
    await close(p);
  }

  section('Voia pentru notificări, o singură dată, la prima pauză');
  {
    const p = await open();
    await p.evaluate(() => { __tel.notif = 'default'; FJ.del('nativ_pauza_intrebat'); });
    await saveSet(p); await p.clock.runFor(1200);
    const t = await p.evaluate(() => { const d = document.getElementById('askDlg'); return d.classList.contains('show') ? d.innerText : ''; });
    assert(/ecranul blocat/.test(t) && /sună și fără/.test(t), 'întrebarea explică la ce folosește', t);
    await shot(p, 'pauza-intrebare');
    await p.click('#askDlg .rb-primary'); await p.waitForTimeout(120);
    assert((await calls(p, 'askNotif')).length === 1 && (await calls(p, 'restStart')).length === 2, 'după „da”, ceasul apare și pentru pauza de acum');
    await p.evaluate(() => { __tel.notif = 'default'; stopRestTimer(); openSession(1); sessSave(true); }); await p.clock.runFor(1200);
    assert(!(await p.evaluate(() => document.getElementById('askDlg').classList.contains('show'))), 'a doua oară nu mai întreabă');
    await p.evaluate(() => { __tel.answer = 'denied'; stopRestTimer(); Notification.requestPermission(); }); await p.waitForTimeout(120);
    assert(/setările telefonului/i.test(await p.evaluate(() => document.getElementById('askDlg').innerText)), 'refuzate din telefon: spune de unde se pornesc');
    await close(p);
  }

  section('Mementourile');
  {
    const p = await open({ ls: { fitness_notif_cfg: JSON.stringify({ enabled: true, time: '19:00', days: [1, 2, 3, 4, 5] }), fitness_backup_cfg: JSON.stringify({ enabled: true, time: '22:00', freq: 'weekly' }) } });
    let s = (await calls(p, 'setReminders')).pop();
    const a = s.items.filter(x => x.id === 'antrenament'), c = s.items.filter(x => x.id === 'copie');
    assert(a.length === 25 && a[0].at === '2026-12-03T19:00', 'zilele de luni până vineri, cinci săptămâni înainte', { n: a.length, first: a[0] });
    assert(/^Azi: .+, cam \d+[^.]*$/.test(a[0].title) && /recuperare$/.test(a.find(x => x.at.startsWith('2026-12-09')).title) && /plimbare/.test(a.find(x => x.at.startsWith('2026-12-09')).body), 'textul zilei: antrenamentul cu durata, sau ziua de recuperare', a[0]);
    assert(c.length === 5 && c[0].at === '2026-12-06T22:00' && c[0].action === 'backup', 'copia, duminica', c[0]);
    const w8 = await p.evaluate(() => { for (let i = 0; i < 60; i++) { const d = new Date(2026, 11, 3 + i, 12); if (getProgramWeek(d) >= 8) return i; } return -1; });
    if (w8 >= 0 && w8 < 30) assert(s.items.some(x => /Săptămâna ușoară/.test(x.body)), 'săptămâna ușoară e spusă din timp');
    await p.evaluate(() => { addRow({ type: 'antrenament', date: today(), day: 'JOI', exercise: 'Goblet squat', set: 1, reps: 9, kg: 20, note: '' }); Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    s = (await calls(p, 'setReminders')).pop();
    assert(s.items.filter(x => x.id === 'antrenament')[0].at === '2026-12-04T19:00', 'antrenament făcut azi: mementoul de diseară nu mai vine', s.items[0]);
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); const c = getNotifCfg(); c.enabled = false; saveNotifCfg(c); const b = getBackupCfg(); b.enabled = false; saveBackupCfg(b); });
    await p.clock.runFor(700);
    assert((await calls(p, 'setReminders')).pop().items.length === 0, 'oprite din Setări: telefonul nu mai are niciunul');
    await p.evaluate(() => { __tel.opened = 'backup'; __tel.emit('open', { action: 'backup' }); });
    assert(await p.evaluate(() => curTabName === 'setari' && setSt.view === 'copie'), 'atingerea mementoului de copie duce la Copie de siguranță');
    await p.evaluate(() => __tel.real.setItem('t:opened', 'backup')); await boot(p);
    assert(await p.evaluate(() => curTabName === 'setari' && setSt.view === 'copie'), 'și când aplicația era închisă');
    await close(p);
  }

  section('Mesajele antrenorului: cel mult trei când lipsești, apoi liniște');
  {
    // luni, marți, joi, vineri; ultimul antrenament miercuri 2.12 (mutat); azi e joi 3.12, zi de antrenament nefăcută
    const plan = p => p.evaluate(() => { const x = FJ.mesaje(Date.now()); return x && x.items.map(i => i.at + ' | ' + i.title + ' | ' + i.body); });
    const at = async (p, iso) => { await p.clock.setFixedTime(new Date(iso)); };
    const p = await open();
    await p.evaluate(() => exercises[schedule[1].exDay].list.forEach(e => addRow({ type: 'antrenament', date: '02.12.2026', day: 'MIERCURI', exercise: e.name, set: 1, reps: 9, kg: 20, note: '' })));
    assert(await plan(p) === null, 'fără „da”, niciun mesaj');
    await p.evaluate(() => FJ.mesajeSet(true)); await p.clock.runFor(700);
    let m = await plan(p);
    assert(m.length === 3 && /^2026-12-04T18:00 \| Joi n-a ieșit\? Se întâmplă\. \| Azi continuăm: .+, cam \d+/.test(m[0]) && /^2026-12-10T18:00 \| Nu ai nimic de recuperat\. \| Azi continuăm: .+, cam \d+/.test(m[1]) && /^2026-12-17T18:00 \| Planul te așteaptă\. \| Când revii, pornim mai ușor/.test(m[2]), 'a doua zi, când absența e absență, după două săptămâni', m);
    let s = (await calls(p, 'setReminders')).pop();
    assert(s.items.length === 3 && s.items.every(x => x.id === 'mesaj' && x.action === 'azi'), 'telefonul le are, și cu aplicația închisă', s.items);
    // cu mementouri: ora lor, cel mult o notificare pe zi, liniște după al treilea
    await p.evaluate(() => { saveNotifCfg({ enabled: true, time: '07:30', days: [1, 2, 3, 4, 5] }); saveBackupCfg({ enabled: true, time: '22:00', freq: 'daily' }); }); await p.clock.runFor(700);
    s = (await calls(p, 'setReminders')).pop();
    const days = s.items.filter(x => x.id !== 'copie').map(x => x.at.slice(0, 10)), msg = s.items.filter(x => x.id === 'mesaj');
    assert(msg.every(x => x.at.endsWith('T09:00')), 'ora mementoului, dar niciodată înainte de 9', msg.map(x => x.at));
    assert(new Set(days).size === days.length && !s.items.some(x => x.id === 'copie' && msg.some(y => y.at.slice(0, 10) === x.at.slice(0, 10))), 'în ziua mesajului nu vine altceva', days);
    assert(s.items.every(x => x.at <= '2026-12-17T23') && s.items.some(x => x.id === 'antrenament'), 'după al treilea, nici mementourile nu mai vin', s.items.map(x => x.at).sort().pop());
    // ce spune mesajul e ce arată Azi în ziua lui: niciodată „nimic de recuperat” cât Azi mai cere antrenamentul sărit
    for (const x of msg) {
      await at(p, x.at + ':00');
      const z = await p.evaluate(() => { renderToday(); return { cere: !!missedCandidate(), abs: !!absNow(), t: document.getElementById('azi-content').innerText }; });
      if (x.k === 1 || /recuperat/.test(x.title)) assert(!z.cere && z.abs && /Nu ai nimic de recuperat/.test(z.t), 'al doilea mesaj: Azi spune la fel', [x, z]);
      const w = /^Azi continuăm: (.+), cam/.exec(x.body); if (w) assert(z.t.includes(w[1]), 'antrenamentul din mesaj e cel de pe Azi', [x, z.t.slice(0, 300)]);
    }
    // deschide aplicația după primul mesaj, fără să se antreneze: el nu mai vine; celelalte două rămân
    await at(p, '2026-12-05T12:00:00'); m = await plan(p);
    assert(m.length === 2 && m[0].startsWith('2026-12-10'), 'primul nu se repetă', m);
    // schimbă zilele planului: ce a plecat deja se ține minte, deci nu primește niciodată mai mult de trei pe absență
    await p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    m = await p.evaluate(() => { missedDismiss('03.12.2026'); missedDismiss('04.12.2026'); return FJ.mesaje(Date.now()); });
    assert(m.sent === 1 && m.items.length === 2 && m.items[0].at.startsWith('2026-12-13'), '„Sar peste” mută numărătoarea, dar primul mesaj nu mai vine a doua oară', m);
    // se antrenează: totul pornește de la următoarea zi nefăcută
    await at(p, '2026-12-07T12:00:00');
    m = await p.evaluate(() => { exercises[schedule[0].exDay].list.forEach(e => addRow({ type: 'antrenament', date: today(), day: 'LUNI', exercise: e.name, set: 1, reps: 9, kg: 20, note: '' })); return FJ.mesaje(Date.now()); });
    assert(m.sent === 0 && m.items.length === 3 && m.items[0].at.startsWith('2026-12-09') && m.items[0].title === 'Marți n-a ieșit? Se întâmplă.', 's-a întors: numărătoarea începe din nou', m);
    // după al treilea, nimic până nu se antrenează, oricât ar deschide aplicația
    await p.evaluate(() => FJ.set('nativ_mesaje_stare', JSON.stringify({ l: Analytics.dayNum(new Date(2026, 11, 7)), sent: 0, at: { 0: '2026-12-09T09:00', 1: '2026-12-15T09:00', 2: '2026-12-22T09:00' } })));
    await at(p, '2026-12-28T12:00:00'); m = await p.evaluate(() => FJ.mesaje(Date.now()));
    assert(m.sent === 3 && !m.items.length, 'al patrulea nu există', m);
    m = await p.evaluate(() => { missedDismiss('08.12.2026'); localStorage.setItem('training_days', JSON.stringify({ days: [2, 5] })); return FJ.mesaje(Date.now()); });
    assert(!m.items.length, 'nici cu planul schimbat', m);
    m = await p.evaluate(() => { __tel.notif = 'denied'; document.dispatchEvent(new Event('visibilitychange')); const a = FJ.mesaje(Date.now()); __tel.notif = 'granted'; return [a, FJ.mesaje(Date.now()).sent]; });
    assert(m[0] === null && m[1] === 3, 'voia luată și redată din telefon: numărătoarea rămâne', m);
    await close(p);
  }
  {
    // mesajul de azi nu vine peste antrenamentul de azi: aplicația revine în față, fără repornire
    const p = await open();
    await p.evaluate(() => { exercises[schedule[1].exDay].list.forEach(e => addRow({ type: 'antrenament', date: '02.12.2026', day: 'MIERCURI', exercise: e.name, set: 1, reps: 9, kg: 20, note: '' })); return FJ.mesajeSet(true); }); await p.clock.runFor(700);
    await p.clock.setFixedTime(new Date('2026-12-04T17:50:00'));
    await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    const s = (await calls(p, 'setReminders')).pop();
    assert(s.items.length === 2 && !s.items.some(x => x.at.startsWith('2026-12-04')), 'deschisă la 17:50: mesajul de la 18:00 nu mai vine', s.items);
    await close(p);
  }
  {
    const day = async (ls, f) => { const p = await open({ ls }); await p.evaluate(() => { FJ.set('nativ_mesaje', '1'); }); await p.evaluate(() => exercises[schedule[1].exDay].list.forEach(e => addRow({ type: 'antrenament', date: '02.12.2026', day: 'MIERCURI', exercise: e.name, set: 1, reps: 9, kg: 20, note: '' }))); const m = await p.evaluate(f || (() => FJ.mesaje(Date.now()))); await close(p); return m; };
    let m = await day({ coach_care: JSON.stringify([{ id: 'racit', kind: 'racit', dur: 'sapt', from: '2026-12-03', ask: '2026-12-10', ts: 1 }]) });
    assert(m.items.length === 1 && m.items[0].title === 'Planul te așteaptă.', 'răcit: doar ultimul mesaj', m);
    m = await day({ coach_care: JSON.stringify([{ id: 'racit', kind: 'racit', dur: 'nustiu', from: '2026-12-03', ask: null, ts: 1 }]) });
    assert(m.items.length === 1 && /^Planul te/.test(m.items[0].title), 'răcit, nu știe cât: la fel', m);
    m = await day({ instr: JSON.stringify({ on: 1, days: [0, 2, 4], own: 0, from: '2026-11-30' }) });
    assert(m === null, 'doar cu instructorul: antrenorul nu scrie', m);
    m = await day({}, () => { addRow({ type: 'skip', date: today(), day: 'JOI', exercise: 'Goblet squat', note: 'Fără timp' }); return FJ.mesaje(Date.now()); });
    assert(m.items[0].title.startsWith('Vineri'), 'ziua sărită cu bună știință nu e o zi ratată', m.items[0]);
    m = await day({}, () => { const st = loadStore(); st.rows = []; saveStore(st); return FJ.mesaje(Date.now()); });
    assert(m === null, 'fără niciun antrenament în jurnal, nimic', m);
  }
  {
    // întrebarea: o singură dată, după primul antrenament terminat
    const p = await open();
    const fin = () => p.evaluate(() => { const b = sessList(); b.forEach(e => { for (let k = 1; k <= 6; k++) addRow({ type: 'antrenament', date: today(), day: 'JOI', exercise: e.name || e, set: k, reps: 10, kg: 10, note: '' }); }); });
    const dlg = () => p.evaluate(() => document.getElementById('askDlg').classList.contains('show') ? document.getElementById('askDlg').innerText : '');
    await p.evaluate(() => { sessList().forEach(e => addRow({ type: 'skip', date: today(), day: 'JOI', exercise: e.name, note: 'Fără timp' })); }); await boot(p);
    await p.evaluate(() => { showTab('lista'); showTab('azi'); }); await p.clock.runFor(4000);
    assert(!(await dlg()), 'toate exercițiile sărite: nu întreabă');
    await p.evaluate(() => { const st = loadStore(); st.rows = st.rows.filter(r => r.type !== 'skip'); saveStore(st); }); await boot(p);
    await saveSet(p); await p.evaluate(() => closeSession()); await p.clock.runFor(4000);
    assert(!(await dlg()), 'antrenament neterminat: nu întreabă');
    await fin(); await p.evaluate(() => stopRestTimer()); await boot(p); await p.evaluate(() => showTab('lista')); assert(await p.evaluate(() => !!document.querySelector('#lista-content .rb-ex.rec, #lista-content [onclick*=doneImage]') || !document.querySelector('#lista-content .rb-primary[onclick*=openSession]')), 'ecranul de final');
    await p.evaluate(() => showTab('azi')); await p.clock.runFor(4000);
    assert(/Vrei să-ți scriu dacă lipsești\?/.test(await dlg()) && /Cel mult trei mesaje, apoi liniște/.test(await dlg()), 'după primul antrenament terminat întreabă', await dlg());
    await shot(p, 'mesaje-intrebare');
    await p.evaluate(() => appAskEnd(0)); await p.clock.runFor(700);
    assert(await p.evaluate(() => FJ.get('nativ_mesaje') === '0' && FJ.mesaje(Date.now()) === null), '„Nu acum”: niciun mesaj');
    await p.evaluate(() => { showTab('lista'); showTab('azi'); }); await p.clock.runFor(4000);
    assert(!(await dlg()), 'nu întreabă a doua oară');
    await p.evaluate(() => { showTab('setari'); setGo('memento'); }); await p.waitForTimeout(80);
    assert(await p.evaluate(() => document.getElementById('fjMesaje').offsetHeight >= 0 && !document.getElementById('fjMesaje').checked), 'Setări → Mementouri: oprite, se pot porni');
    await p.evaluate(() => document.getElementById('fjMesaje').click()); await p.clock.runFor(700); await p.waitForTimeout(80);
    assert(await p.evaluate(() => FJ.get('nativ_mesaje') === '1' && document.getElementById('fjMesaje').checked && FJ.mesaje(Date.now()).items.length === 3), 'pornite din Setări');
    await shot(p, 'mesaje-setari');
    await p.evaluate(() => { showTab('azi'); showTab('setari'); }); await p.waitForTimeout(80);
    assert(await p.evaluate(() => /mesajele antrenorului/.test(document.getElementById('set-content').innerText)), 'rândul din Setări le spune');
    await p.evaluate(() => { showTab('progres'); __tel.opened = 'azi'; __tel.emit('open', { action: 'azi' }); });
    assert(await p.evaluate(() => curTabName === 'azi'), 'atingerea mesajului duce pe Azi');
    await close(p);
  }

  section('Pașii din telefon: doar cu „da”, în ziua de mers, niciodată la minute');
  for (const lang of ['ro', 'en']) {
    const L = (a, b) => lang === 'en' ? b : a, RO = /[ăâîșț]/i;
    const azi = async p => { await p.evaluate(() => { showTab('azi'); renderToday(); }); await p.waitForTimeout(40); return p.evaluate(() => document.getElementById('azi-content').innerText); };
    const foaie = async p => { await p.evaluate(() => moveSheet()); await p.waitForTimeout(40); return p.evaluate(() => document.getElementById('aziSheetBody').innerText); };
    const tine = async (p, days) => { await p.evaluate(d => { __tel.pasi = { ok: false, days: d }; }, days); await p.clock.setFixedTime(new Date('2026-12-05T17:00:00')); await p.evaluate(() => FJ.pasi.read()); };
    const p = await open({ lang, ls: { form_base_no: '1', rand_nu: '2027-12-01' }, w: lang === 'en' ? 320 : 375, h: lang === 'en' ? 568 : 812, mode: lang === 'en' ? 'dark' : 'light' });
    await p.evaluate(() => [[0, '30.11.2026'], [1, '01.12.2026'], [3, '03.12.2026'], [4, '04.12.2026']].forEach(d => exercises[schedule[d[0]].exDay].list.forEach(e => addRow({ type: 'antrenament', date: d[1], day: 'x', exercise: e.name, set: 1, reps: 9, kg: 20, note: '' }))));
    await p.clock.setFixedTime(new Date('2026-12-05T17:00:00'));
    let t = await azi(p);
    assert(!/pași|steps/i.test(t) && !/telefon|your phone/i.test(await foaie(p)), lang + ': un telefon care nu-i poate da nu pomenește nimic', t);
    await p.evaluate(() => closeAziSheet());
    await tine(p, { '2026-12-01': 5000, '2026-12-02': 7000, '2026-12-03': 6250, '2026-12-05': 4210 });
    t = await azi(p); assert(t.includes(L('Vrei să-ți văd pașii?', 'Shall I show your steps?')) && !/4[.,]210/.test(t), lang + ': întâi întreabă', t); await shot(p, lang + '-pasi-intrebare');
    const min = await p.evaluate(() => JSON.stringify([moveWeekNow().total, loadStore().rows.length]));
    await p.evaluate(() => FJ.pasi.ask()); await p.waitForTimeout(80); await shot(p, lang + '-pasi-voie');
    if (lang === 'en') assert(!RO.test(await p.evaluate(() => document.getElementById('askDlg').innerText)), 'întrebarea în engleză');
    await p.evaluate(() => document.querySelector('#askDlg .rb-primary').click()); await p.waitForTimeout(150);
    t = await azi(p); assert(new RegExp(L('Azi:\\s+4\\.210\\s+pași', 'Today:\\s+4,210\\s+steps')).test(t) && !/Vrei să-ți văd|Shall I show/.test(t), lang + ': pașii de azi sub „Mersul”', t); await shot(p, lang + '-pasi-azi');
    t = await foaie(p); assert(/4[.,]210/.test(t) && /6[.,]100/.test(t) && !/10[.,]000/.test(t), lang + ': azi și media zilelor dinainte, fără țintă', t);
    if (lang === 'en') assert(!RO.test(t), 'foaia în engleză', (t.match(/.*[ăâîșț].*/gi) || []).slice(0, 3));
    await p.evaluate(() => { const e = document.getElementById('fjPasi'); e.scrollIntoView(); }); await shot(p, lang + '-pasi-foaie');
    const wide = await p.evaluate(() => [...document.querySelectorAll('#aziSheet *,#azi-content .rb-block *')].filter(e => { const b = e.getBoundingClientRect(); return b.width && b.right > innerWidth + 1 && !e.closest('.rb-sky'); }).length);
    assert(!wide, lang + ': încape', wide);
    assert(min === await p.evaluate(() => JSON.stringify([moveWeekNow().total, loadStore().rows.length])) && !(await p.evaluate(() => JSON.stringify(buildBackup()).includes('4210'))), lang + ': nici la cele 150 de minute, nici în jurnal, nici în copie');
    // pașii noi apar când revii în aplicație
    await p.evaluate(() => { closeAziSheet(); __tel.pasi.days['2026-12-05'] = 5300; }); await p.clock.setFixedTime(new Date('2026-12-05T18:00:00'));
    await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(100);
    assert(/5[.,]300/.test(await p.evaluate(() => document.getElementById('azi-content').innerText)), lang + ': se reîmprospătează la întoarcere');
    // voia luată din setările telefonului: dispar, fără să mai întrebe pe Azi
    await p.evaluate(() => { __tel.pasi.ok = false; return FJ.pasi.read(); });
    t = await azi(p); assert(!/5[.,]300|Vrei să-ți|Shall I/.test(t), lang + ': voia retrasă', t);
    await p.evaluate(() => { __tel.pasi.ok = true; return FJ.pasi.read(); });
    await p.evaluate(() => { moveSheet(); FJ.pasi.off(); }); await p.waitForTimeout(60);
    assert(!/5[.,]300/.test(await azi(p)) && (await foaie(p)).includes(L('Pașii din telefon', 'Steps from your phone')), lang + ': oprit de om, se pornește tot de acolo');
    await p.evaluate(() => { closeAziSheet(); return FJ.pasi.read(); });
    assert(await p.evaluate(() => __tel.pasi.ok && FJ.pasi.sum().azi === 0 && FJ.pasi.sum().med === 0), lang + ': după oprire aplicația nu-i mai citește');
    await p.evaluate(() => { __tel.pasi.days = {}; FJ.set('nativ_pasi', '1'); return FJ.pasi.read(); });
    t = await foaie(p); assert(t.includes(L('încă nu am primit', 'nothing yet')) && /Health Connect/.test(t), lang + ': nimic numărat încă: spune de ce', t); if (lang === 'en') assert(!RO.test(t), 'și în engleză', (t.match(/.*[ăâîșț].*/gi) || []).slice(0, 3));
    await close(p);
  }
  {
    const p = await open();
    await p.evaluate(() => { __tel.pasi = { ok: false, days: {} }; __tel.pasDa = false; }); await p.clock.setFixedTime(new Date('2026-12-05T17:00:00')); await p.evaluate(() => FJ.pasi.read());
    await p.evaluate(() => FJ.pasi.ask()); await p.evaluate(() => document.querySelector('#askDlg .rb-primary').click()); await p.waitForTimeout(150);
    assert(/Health Connect/.test(await p.evaluate(() => document.getElementById('askDlg').innerText)), 'Android nu mai întreabă: spune de unde se dă voia');
    await p.evaluate(() => [...document.querySelectorAll('#askDlg button')].pop().click()); await p.waitForTimeout(80);
    assert(!/Vrei să-ți văd/.test(await p.evaluate(() => { showTab('azi'); renderToday(); return document.getElementById('azi-content').innerText; })), 'și nu mai întreabă pe Azi');
    await close(p);
  }

  {
    const p = await open({ ls: { form_base_no: '1', rand_nu: '2027-12-01' } });
    await p.evaluate(() => { [[0, '30.11.2026'], [1, '01.12.2026']].forEach(d => exercises[schedule[d[0]].exDay].list.forEach(e => addRow({ type: 'antrenament', date: d[1], day: 'x', exercise: e.name, set: 1, reps: 9, kg: 20, note: '' }))); __tel.pasi = { ok: false, days: {} }; });
    const vede = async () => { await p.evaluate(() => FJ.pasi.read()); return p.evaluate(() => { showTab('azi'); const x = document.createElement('div'); x.innerHTML = aziMoveHtml(aziCtx(), false); return /Vrei să-ți văd/.test(x.innerText) ? 1 : 0; }); };
    let v = ''; for (const d of ['05', '06', '09', '12', '13']) { await p.clock.setFixedTime(new Date('2026-12-' + d + 'T17:00:00')); v += await vede(); v += await vede(); }
    assert(v === '1111110000', 'întrebarea ignorată: trei zile de mers, apoi doar rândul din foaie', v);
    await p.evaluate(() => { __tel.pasDa = false; __tel.pasMs = 900; FJ.pasi.ask(); }); // omul refuză în fereastra telefonului
    await p.evaluate(() => { const o = Date.now; let k = 0; Date.now = () => o() + (k++ ? 900 : 0); document.querySelector('#askDlg .rb-primary').click(); }); await p.waitForTimeout(1100);
    assert(!(await p.evaluate(() => document.getElementById('askDlg').classList.contains('show'))) && /Mișcarea săptămânii/.test(await p.evaluate(() => document.body.innerText)), 'refuzul omului: o veste, fără să insiste');
    await close(p);
  }

  section('Copia automată în fișierul ales');
  {
    const p = await open();
    await p.evaluate(() => { AC_WAIT = 50; AC_READS = [0, 20, 40]; __tel.real.setItem('t:pick', 'content://drive/fitness-jurnal-aplicatie.json'); setOpen('copie'); });
    await p.click('#acBox .rb-primary');
    for (let i = 0; i < 20 && !(await p.evaluate(() => acSt.h && !acSt.busy && acCfg().last)); i++) { await p.clock.runFor(100); await p.waitForTimeout(30); }
    assert((await calls(p, 'pickFile'))[0].name === 'fitness-jurnal-aplicatie.json', 'numele propus e altul decât al browserului');
    const f = JSON.parse(await p.evaluate(() => __tel.files()['content://drive/fitness-jurnal-aplicatie.json']));
    assert(f.rows.length > 10 && f.settings.custom_program && !JSON.stringify(f).includes('nativ_'), 'copia întreagă, fără cheile telefonului', f.rows.length);
    const t = await p.evaluate(() => document.getElementById('acBox').innerText);
    assert(/fitness-jurnal-aplicatie\.json/.test(t) && !/rowserul/.test(t), 'textele nu mai pomenesc browserul', t);
    await shot(p, 'copia');
    await boot(p); await p.waitForTimeout(100);
    assert(await p.evaluate(() => acSt.h && acSt.h.name === 'fitness-jurnal-aplicatie.json' && acSt.perm === 'granted'), 'după închidere, fișierul rămâne ales, fără să mai ceară voie');
    await p.evaluate(() => { AC_WAIT = 50; AC_READS = [0, 20, 40]; addRow({ type: 'antrenament', date: '02.12.2026', day: 'MIERCURI', exercise: 'Goblet squat', set: 1, reps: 9, kg: 20, note: '' }); });
    for (let i = 0; i < 20; i++) { await p.clock.runFor(200); await p.waitForTimeout(20); }
    assert(JSON.parse(await p.evaluate(() => __tel.files()['content://drive/fitness-jurnal-aplicatie.json'])).rows.length === f.rows.length + 1, 'setul nou ajunge singur în fișier');
    await p.evaluate(() => acStop(true)); await p.waitForTimeout(80);
    assert(await p.evaluate(() => !FJ.get('nativ_fisier') && !acSt.h) && (await calls(p, 'forgetFile')).length === 1, 'oprită: telefonul uită fișierul');
    await close(p);
  }

  section('Jurnalul din browser, la prima pornire');
  {
    const v = await open(); const copie = await v.evaluate(() => JSON.stringify(buildBackup())); const n = JSON.parse(copie).rows.length; await close(v);
    const p = await open({ nou: true });
    await p.clock.runFor(900); await p.waitForSelector('#fjAduc');
    await shot(p, 'prima-pornire');
    await p.evaluate(c => { __tel.file('content://drive/x/poze.json', '{"altceva":1}'); __tel.file('content://drive/fitness-jurnal.json', c); __tel.real.setItem('t:pick', 'content://drive/x/poze.json'); }, copie);
    await p.click('#fjAduc'); await p.waitForTimeout(400); await p.clock.runFor(400);
    await shot(p, 'aduc-jurnalul');
    await p.click('#wizardContent .rb-primary'); await p.waitForTimeout(150);
    assert(/Nu e o copie/.test(await p.evaluate(() => document.getElementById('askDlg').innerText)), 'alt fișier: spune că nu e o copie');
    await p.click('#askDlg .rb-primary', { timeout: 4000 }); await p.clock.runFor(300);
    await p.evaluate(() => { __tel.real.setItem('t:pick', 'content://drive/fitness-jurnal.json'); window.__veche = 1; });
    await p.click('#wizardContent .rb-primary');
    await p.waitForFunction(() => !window.__veche && window.__tel && __tel.ready > 0, null, { timeout: 10000 }); await p.clock.runFor(900);
    assert(await p.evaluate(() => loadStore().rows.length) === n && await p.evaluate(() => !document.querySelector('.onboarding.show') && !!localStorage.getItem('custom_program')), 'jurnalul și programul au venit, iar întrebările de început nu mai apar');
    assert(!(await p.evaluate(() => FJ.get('nativ_fisier'))), 'fișierul browserului nu devine și fișierul aplicației');
    await close(p);
  }

  section('Versiunea, aspectul, fișierele trimise');
  {
    const p = await open({ mode: 'dark', ls: { app_theme: 'padure' } });
    const b = (await calls(p, 'paintBars')).pop();
    assert(b && b.bg.toUpperCase() === '#081E1E' && b.dark === true, 'bara telefonului ia culoarea temei', b);
    await p.evaluate(() => showTab('setari')); await p.waitForTimeout(80);
    assert(await p.evaluate(v => document.getElementById('setVer').textContent === 'v' + v, B.version()), 'versiunea din Setări');
    assert(await p.evaluate(() => ![].some.call(document.querySelectorAll('#set-content [onclick*="restTimerBg"]'), e => e.offsetHeight)), '„Sună și cu ecranul stins” nu mai e o alegere: sună mereu');
    await shot(p, 'setari');
    for (const v of ['pauza', 'memento', 'despre']) {
      await p.evaluate(v => setGo(v), v); await p.waitForTimeout(80);
      const t = await p.evaluate(v => document.getElementById({ pauza: 'setPauza', memento: 'setMemento', despre: 'setDespre' }[v]).innerText, v);
      assert(!/oprește muzica din|iPhone|caută singură o versiune|browser/i.test(t), 'Setări → ' + v + ': nimic despre limitele browserului', t.slice(-300));
      await shot(p, 'setari-' + v);
    }
    await p.click('#infoSwBtn'); assert((await calls(p, 'openStore')).length === 1, 'versiunea nouă: Google Play');
    await p.evaluate(() => downloadJSON());
    let s; for (let i = 0; !s && i < 50; i++) { await p.waitForTimeout(100); s = (await calls(p, 'saveDownload'))[0]; }
    assert(s && /^fitness-data .+\.json$/.test(s.name) && JSON.parse(Buffer.from(s.data, 'base64').toString('utf8')).rows.length > 10, 'copia salvată în Descărcări e întreagă', s && s.name);
    await p.evaluate(() => shareBackup()); await p.waitForTimeout(200);
    const h = (await calls(p, 'shareFile'))[0];
    assert(h && /\.json$/.test(h.name) && JSON.parse(Buffer.from(h.data, 'base64').toString('utf8')).rows.length > 10, 'trimisă mai departe');
    await p.evaluate(() => { localStorage.setItem('keep_screen', '1'); openSession(0); wakeAcquire(); }); await p.waitForTimeout(80);
    const on = await p.evaluate(() => __tel.awake); await p.evaluate(() => closeSession()); await p.waitForTimeout(80);
    assert(on && !(await p.evaluate(() => __tel.awake)), 'ecranul rămâne aprins doar cât ține antrenamentul');
    await close(p);
  }

  section('Engleza');
  {
    const p = await open({ lang: 'en' });
    await saveSet(p);
    const x = (await calls(p, 'restStart'))[0].text, ro = /[ăâîșț]|\b(setul|Urmează|Pauz|gata|Ceasul)\b/i;
    assert(!ro.test([x.title, x.skip, x.doneTitle, x.chRun, x.chDone].join(' ')) && /^\S+.*: .+, set 2 of \d$/.test(x.next), 'notificarea pauzei', x);
    const lipsa = await p.evaluate(texts => texts.filter(t => !/ $/.test(t) && /[a-zăâîșț]{3}/i.test(t) && I18N.T(t) === t && t !== 'Fitness Jurnal'), [...src.matchAll(/(?:say\('[^']+',|T\(|ttl:|yes:|no:|text:\[|showToast\()'([^']{4,})'/g)].map(m => m[1]).concat([...src.matchAll(/'([^']+ n-a ieșit\? Se întâmplă\.)'/g)].map(m => m[1]), ['Azi continuăm:', 'Nu ai nimic de recuperat.', 'Planul te așteaptă.', 'Mesajele antrenorului', 'mesajele antrenorului', 'cel mult trei când lipsești, apoi liniște']));
    assert(!lipsa.length, 'toate textele aplicației de Android au engleză', lipsa);
    for (const v of ['pauza', 'memento', 'despre']) {
      await p.evaluate(v => { stopRestTimer(); setOpen(v); }, v); await p.waitForTimeout(80);
      const t = await p.evaluate(v => document.getElementById({ pauza: 'setPauza', memento: 'setMemento', despre: 'setDespre' }[v]).innerText, v);
      assert(!/[ăâîșț]/i.test(t.replace(/Fitness Jurnal/g, '')), 'Setări → ' + v + ' în engleză', (t.match(/.*[ăâîșț].*/gi) || []).slice(0, 3));
    }
    await close(p);
  }

  await browser.close();
  console.log('\n' + pass + ' PASS · ' + fail + ' FAIL');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
