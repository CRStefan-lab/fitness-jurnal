// Verificările pe telefon: node native/test-telefon.js cale/spre/aplicatie.apk
//
// Rulează în GitHub Actions (.github/workflows/android.yml), pe un telefon Android simulat, exact aplicația care pleacă
// spre Google Play (varianta „proba”: la fel de micșorată, cu pagina la vedere). Ce nu se poate vedea în browser:
//   jurnalul rămâne după ce aplicația e omorâtă și după o actualizare; pauza sună cu ecranul stins și cu telefonul
//   adormit; „+15 s” din notificare; mementourile cu aplicația închisă și după actualizare; „înapoi”; fișierul ales.
// Are nevoie de adb și de drepturi de root pe telefonul simulat (imagine „google_apis”), pentru ceas și pentru somn.
'use strict';
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const { _android } = require('playwright');
const APK = process.argv[2], PKG = 'io.github.crstefanlab.fitness', OUT = process.env.SHOTS || path.join(__dirname, 'capturi');
fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0, gata = false;
// Telefonul simulat cu Android 16 se mai oprește singur la mijloc. Fără asta, Node ar ieși atunci liniștit, cu 0, iar o
// încercare netrecută până la capăt ar părea o reușită. Semnul „simulator-oprit” cere încă o încercare (android.yml).
process.on('exit', () => {
  let alive = false; try { alive = /device/.test(execFileSync('adb', ['get-state'], { encoding: 'utf8', timeout: 5000 })); } catch (e) { }
  if (gata && (!fail || alive)) return;
  console.log('\nÎntreruptă după ' + pass + ' verificări: telefonul simulat s-a oprit'); process.exitCode = 1;
  fs.writeFileSync(path.join(OUT, 'simulator-oprit'), '');
});
const assert = (c, msg, got) => { if (c) { pass++; console.log('  ✓ ' + msg); } else { fail++; console.log('  ✗ ' + msg + (got !== undefined ? '  → ' + String(typeof got === 'string' ? got : JSON.stringify(got)).slice(0, 1500) : '')); } };
const section = t => console.log('▸ ' + t);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 64e6 });
const sh = c => { try { return adb('shell', c); } catch (e) { return String(e.stdout || '') + String(e.stderr || ''); } };
const shot = n => fs.writeFileSync(path.join(OUT, n + '.png'), execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 64e6 }));
const pixel = (x, y) => {
  const b = execFileSync('adb', ['exec-out', 'screencap'], { maxBuffer: 64e6 }), w = b.readUInt32LE(0), h = b.readUInt32LE(4), o = b.length - w * h * 4 + ((y * h | 0) * w + (x * w | 0)) * 4;
  return [b[o], b[o + 1], b[o + 2]];
};
const log = tag => sh('logcat -d -v time -s ' + tag);
const until = async (f, ms) => { const t = Date.now(); let v; do { v = await f(); if (v) return v; await sleep(400); } while (Date.now() - t < ms); return v; };
// Apasă pe ce scrie pe ecranul telefonului (notificări, fereastra de fișiere, întrebările Android)
const find = rx => {
  sh('uiautomator dump /sdcard/ui.xml');
  const x = sh('cat /sdcard/ui.xml');
  for (const m of x.matchAll(/<node [^>]*>/g)) {
    const g = k => (new RegExp(' ' + k + '="([^"]*)"').exec(m[0]) || [])[1] || '';
    if (rx.test(g('text')) || rx.test(g('content-desc')) || rx.test(g('resource-id'))) { const b = g('bounds').match(/\d+/g).map(Number); return [(b[0] + b[2]) / 2 | 0, (b[1] + b[3]) / 2 | 0]; }
  }
  return null;
};
// Simulatorul abia pornit: ecranul adormit sau „Pixel Launcher isn't responding” peste aplicație. Nu sunt ale noastre
// (blocajele aplicației se caută la sfârșit, în `anr`).
const clearScreen = () => { const p = find(/^Close app$/); if (p) { console.log('  (închid fereastra „nu răspunde” a simulatorului)'); sh('input tap ' + p.join(' ')); } };
// La o notificare cu ceas, uiautomator nu apucă o clipă de liniște: atunci `loc` = [x, y] din ecran
const tap = async (rx, ms, loc) => {
  let p = await until(() => find(rx) || (clearScreen(), null), ms || 10000);
  if (!p && loc) { const [w, h] = sh('wm size').match(/(\d+)x(\d+)/).slice(1).map(Number); p = [w * loc[0] | 0, h * loc[1] | 0]; }
  if (p) sh('input tap ' + p.join(' ')); return !!p; };
const notes = () => sh('dumpsys notification --noredact');
const top = () => sh('dumpsys activity activities | grep -m1 -E "topResumedActivity|mResumedActivity"');

(async () => {
  let device, page;
  const start = async () => {
    sh('am start -W -n ' + PKG + '/.MainActivity');
    const w = await device.webView({ pkg: PKG }, { timeout: 60000 });
    page = await w.page();
    page.on('pageerror', e => { fail++; console.log('  ✗ eroare în pagină: ' + e.message); });
    await page.waitForFunction(() => window.FJ && typeof sessList === 'function' && document.readyState === 'complete', null, { timeout: 60000 });
    await sleep(1200);
  };
  const stop = async how => { sh(how || 'am force-stop ' + PKG); page = null; await sleep(1500); };

  [device] = await _android.devices(); device.setDefaultTimeout(60000);
  for (let i = 0; ; i++) try { adb('root'); break; } catch (e) { if (i > 4) throw e; await sleep(3000); } // simulatorul abia pornit nu răspunde mereu din prima
  await sleep(3000); adb('wait-for-device'); [device] = await _android.devices(); device.setDefaultTimeout(60000);
  console.log('Android ' + sh('getprop ro.build.version.release').trim() + ' (' + sh('getprop ro.build.version.sdk').trim() + '), WebView ' + (sh('dumpsys webviewupdate | grep -m1 "Current WebView"').trim()));
  sh('settings put global window_animation_scale 0'); sh('settings put global transition_animation_scale 0'); sh('settings put system screen_off_timeout 600000');
  sh('svc power stayon false'); sh('locksettings set-disabled false'); sh('settings put secure lock_screen_show_notifications 1');
  sh('settings put global hide_error_dialogs 1'); // lansatorul simulatorului se blochează uneori la pornire și acoperă ecranul; blocajele aplicației noastre se caută în jurnalul sistemului (anr)
  sh('pm uninstall ' + PKG); console.log(adb('install', '-r', APK).trim()); sh('logcat -c');

  // Imediat după pornirea lui, telefonul simulat e ocupat cu ale lui; un om nu instalează aplicația în secunda aceea
  await until(() => +sh('cat /proc/loadavg').split(' ')[0] < 6, 60000);
  sh('input keyevent 224; wm dismiss-keyguard'); await sleep(1000); clearScreen();

  const wv = +((/Current WebView package[^\n]*?, (\d+)\./.exec(sh('dumpsys webviewupdate')) || [])[1] || 0);
  if (wv && wv < 111) {
    section('Telefon cu „Android System WebView” prea vechi (' + wv + ')');
    sh('am start -W -n ' + PKG + '/.MainActivity'); await sleep(6000); shot('webview-vechi');
    assert(await until(() => find(/Telefonul are nevoie de o actualizare/), 20000), 'spune ce e de făcut, nu rămâne un ecran gol');
    return;
  }

  section('Prima pornire');
  await start(); await sleep(1500); shot('1-prima-pornire');
  const anr = () => sh('logcat -d -b events -s am_anr') .split('\n').filter(x => x.includes(PKG));
  console.log('  pornirea: ' + sh('logcat -d -s ActivityTaskManager | grep -E "Displayed|Fully" | grep crstefanlab').trim());
  assert(!anr().length, 'aplicația răspunde de la prima pornire', anr().join('\n') + sh('logcat -d -s ActivityManager | grep -A25 "ANR in ' + PKG + '" | cut -c1-160'));
  assert(await page.evaluate(() => !!document.querySelector('.onboarding.show') && !!document.getElementById('fjAduc')), 'întrebările de la început, cu „Am deja jurnalul în browser”');
  const env = await page.evaluate(() => ({ ver: FJ.ver, sw: 'serviceWorker' in navigator, top: getComputedStyle(document.documentElement).getPropertyValue('--bg'), notif: Notification.permission, ua: navigator.userAgent, h: innerHeight }));
  console.log('  ' + JSON.stringify(env));
  assert(env.ver > 200 && !env.sw, 'versiunea aplicației, fără service worker');

  section('Jurnalul rămâne');
  await page.evaluate(() => {
    const P = { sex: 'M', age: 35, height: 178, weight: 82, experience: 'intermediar', equipment: 'home_min', hasBara: true, days: 4, goal: 'fit', morningRoutine: true, name: 'Test', emphasis: 'echilibrat', bodySet: 1 }, prog = ProgramGenerator.generateProgram(P);
    const L = { user_profile: JSON.stringify(P), custom_program: JSON.stringify(prog), onboarding_done: '1', training_days: JSON.stringify({ days: [0, 1, 2, 3, 4, 5, 6] }), app_lang: 'ro', app_mode: 'light', ask_rate: '0', kp_used: '1' };
    for (const k in L) localStorage.setItem(k, L[k]);
    const st = { version: 1, rows: [] }, d = new Date(Date.now() - 7 * 864e5), ro = ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + d.getFullYear();
    Object.keys(prog.exercises).forEach(k => (prog.exercises[k].list || []).forEach(e => { for (let s = 1; s <= 3; s++) st.rows.push({ date: ro, day: 'JOI', type: 'antrenament', exercise: e.name, set: s, reps: 10, kg: 20, note: '', ts: +d }); }));
    localStorage.setItem('fitness_jurnal_v1', JSON.stringify(st)); window.__n = st.rows.length;
  });
  const n = await page.evaluate(() => window.__n);
  await stop('am force-stop ' + PKG); // omorâtă imediat după scriere
  await start();
  assert(await page.evaluate(() => loadStore().rows.length) === n, 'aplicația omorâtă imediat după scriere: jurnalul e tot', n);
  assert(await page.evaluate(() => !document.querySelector('.onboarding.show') && curTabName === 'azi'), 'pornește pe Azi, cu programul');
  shot('2-azi');
  const big = await page.evaluate(() => { const t = performance.now(), x = 'ă'.repeat(6e6); localStorage.setItem('proba_mare', x); const ok = localStorage.getItem('proba_mare').length; localStorage.removeItem('proba_mare'); return { ok, ms: Math.round(performance.now() - t) }; });
  assert(big.ok === 6e6, 'peste limita browserului (6 milioane de litere, ' + big.ms + ' ms)', big);

  section('Întrebarea despre notificări, la prima pauză');
  await page.evaluate(() => { openSession(0); sessSave(true); });
  await sleep(1800); shot('3-intrebare');
  assert(await page.evaluate(() => /ecranul blocat/.test(document.getElementById('askDlg').innerText)), 'aplicația explică întâi la ce folosește');
  await page.evaluate(() => { document.querySelector('#askDlg .rb-primary').click(); }); await sleep(1500);
  if (+sh('getprop ro.build.version.sdk') >= 33) assert(await tap(/permission_allow_button|^(Allow|Permite|Permiteți)$/, 40000), 'fereastra Android apare');
  await sleep(1500);
  assert(await page.evaluate(() => Notification.permission) === 'granted', 'voia e dată');

  section('Pauza cu ecranul stins');
  let svc = sh('dumpsys activity services ' + PKG);
  assert(/isForeground=true/.test(svc), 'ceasul telefonului merge (serviciu în prim-plan)', svc);
  await page.evaluate(() => { stopRestTimer(); }); await sleep(800);
  svc = sh('dumpsys activity services ' + PKG);
  assert(!/isForeground=true/.test(svc), 'pauza oprită din aplicație oprește serviciul', svc);
  sh('logcat -c');
  await page.evaluate(() => startRestTimer(false, 25)); await sleep(1000);
  sh('input keyevent 223'); await sleep(1500); // ecranul stins
  sh('dumpsys deviceidle force-idle');
  assert(/Asleep|Dozing/.test(sh('dumpsys power | grep mWakefulness=')), 'ecranul e stins');
  const lockT = Date.now(); sh('input keyevent 224'); await sleep(1500); shot('4-ecran-blocat');
  // uiautomator nu poate citi un ecran cu un ceas care merge: mă uit dacă în locul fondului închis stă notificarea deschisă la culoare
  const px = pixel(0.82, 0.25); assert(px.every(c => c > 200), 'ceasul pauzei se vede pe ecranul blocat', px);
  sh('input keyevent 223'); await sleep(Math.max(0, 31500 - (Date.now() - lockT)));
  let l = log('FjRest');
  const late = +((/întârziere=(-?\d+) ms/.exec(l) || [])[1] || 1e9);
  assert(/final de pauză, vizibilă=false/.test(l) && late < 1000, 'finalul vine la timp cu ecranul stins și telefonul adormit (întârziere ' + late + ' ms)', l);
  assert(/melodia a cântat/.test(l), 'melodia a cântat până la capăt', l);
  assert(/pauza_gata/.test(notes()), 'notificarea „Pauza s-a terminat”');
  const focus = sh('dumpsys audio | grep -A3 -i "' + PKG + '" | head -20'); console.log('  sunet: ' + focus.split('\n').filter(x => /DUCK|USAGE/i.test(x)).slice(0, 2).join(' | '));
  sh('dumpsys deviceidle unforce'); sh('input keyevent 224'); sh('wm dismiss-keyguard'); await sleep(1500);
  assert(await page.evaluate(() => !restTimerState.deadline), 'aplicația știe și ea că pauza s-a terminat');
  await sleep(800); assert(!/channel=pauza_gata/.test(notes().split('Notification List')[1] || ''), 'redeschisă aplicația, notificarea dispare');

  section('„+15 s” din notificare');
  await page.evaluate(() => startRestTimer(false, 120)); const d0 = await page.evaluate(() => restTimerState.deadline);
  sh('input keyevent 3'); await sleep(1000); shot('5-pauza-in-alta-aplicatie'); sh('cmd statusbar expand-notifications'); await sleep(1500); shot('6-notificarea-pauzei');
  const plus = await tap(/^\+15 s$/i, 4000, [0.206, 0.377]); await sleep(1200);
  const d1 = await page.evaluate(() => restTimerState.deadline);
  assert(plus && d1 === d0 + 15000, 'ceasul din aplicație se mută la fel', { plus, dif: d1 - d0 });
  const gata = await tap(/^Sunt gata$/i, 4000, [0.388, 0.377]); await sleep(1200);
  assert(gata && await page.evaluate(() => !restTimerState.deadline), '„Sunt gata” oprește pauza');
  sh('cmd statusbar collapse');

  section('Pauza cu aplicația scoasă din lista de aplicații');
  sh('logcat -c');
  sh('am start -n ' + PKG + '/.MainActivity'); await sleep(1000);
  await page.evaluate(() => startRestTimer(false, 15)); await sleep(500);
  const task = (/taskId=(\d+)|#(\d+) type=standard.*crstefanlab|Task\{[^ ]+ #(\d+)[^\n]*crstefanlab/.exec(sh('dumpsys activity activities')) || []).slice(1).find(Boolean);
  sh('input keyevent 3'); if (task) sh('am stack remove ' + task + ' || cmd activity task remove ' + task);
  await sleep(19000); l = log('FjRest');
  assert(/melodia a cântat/.test(l), 'melodia sună și așa', l + ' task ' + task);
  await stop(); await start();
  assert(await page.evaluate(() => loadStore().rows.length) >= n, 'jurnalul e tot');

  section('Mementourile');
  const at = await page.evaluate(() => {
    const d = new Date(Date.now() + 2 * 36e5), t = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
    const st = loadStore(); st.rows = st.rows.filter(r => r.date !== today()); localStorage.setItem(STORAGE_KEY, JSON.stringify(st)); _storeObj = null; _storeVer++; // azi încă nu te-ai antrenat
    saveNotifCfg({ enabled: true, time: t, days: [0, 1, 2, 3, 4, 5, 6] }); return Math.floor(+d / 6e4) * 60;
  });
  await sleep(1500);
  const alarm = () => sh('dumpsys alarm | grep -c "fj.reminder.FIRE"').trim();
  assert(+alarm() > 0, 'telefonul are trezirea pusă');
  console.log(adb('install', '-r', APK).trim()); await sleep(5000); // o actualizare, fără să deschid aplicația
  assert(+alarm() > 0, 'și după o actualizare a aplicației');
  assert(!/crstefanlab/.test(top()), 'aplicația e închisă', top());
  sh('settings put global auto_time 0'); sh('date @' + (at + 3600)); await sleep(1000);
  sh('am broadcast -a android.intent.action.TIME_SET'); // ca la un telefon pornit după oră; alarma trecută se declanșează
  const rem = await until(() => { const m = /pkg=io\.github\.crstefanlab[^]*?android\.title=[^\n]*?(Azi[^\n)]*)/.exec(notes()); return m && m[1]; }, 60000);
  assert(rem, 'mementoul vine cu aplicația închisă și spune ce te așteaptă', log('FjReminders')); console.log('  „' + rem + '”');
  sh('cmd statusbar expand-notifications'); await sleep(1500); shot('7-memento'); sh('cmd statusbar collapse');
  sh('settings put global auto_time 1'); sh('date @' + Math.floor(Date.now() / 1000)); await sleep(1500);

  section('Butonul „înapoi”');
  await start();
  assert(await page.evaluate(() => loadStore().rows.length) > 0, 'jurnalul rămâne după actualizare');
  await page.evaluate(() => showTab('progres')); await sleep(600); sh('input keyevent 4'); await sleep(900);
  assert(await page.evaluate(() => curTabName) === 'azi' && /crstefanlab/.test(top()), 'din Progres duce pe Azi', top());
  sh('input keyevent 4'); await sleep(1200);
  assert(!/crstefanlab/.test(top()), 'de pe Azi iese din aplicație', top());
  assert(sh('pidof ' + PKG).trim(), 'aplicația rămâne în spate');
  sh('am start -n ' + PKG + '/.MainActivity'); await sleep(1000);

  section('Copia automată în fișierul ales');
  await page.evaluate(() => { AC_WAIT = 300; setOpen('copie'); }); await sleep(800);
  await page.evaluate(() => { document.querySelector('#acBox .rb-primary').click(); }); await sleep(3500); shot('8-fereastra-de-fisiere');
  const save = await tap(/^(SAVE|Save|Salvează|Salvați)$/, 15000);
  await until(() => page.evaluate(() => !!(acSt.h && !acSt.busy && acCfg().last)), 20000);
  const name = await page.evaluate(() => acSt.h && acSt.h.name);
  const file = () => sh('cat "/sdcard/Download/' + name + '" 2>/dev/null || cat "/sdcard/Documents/' + name + '"');
  let j = null; try { j = JSON.parse(file()); } catch (e) { }
  assert(save && j && j.rows.length === await page.evaluate(() => loadStore().rows.length), 'alegi o dată fișierul, iar jurnalul e în el', { save, name });
  shot('9-copia');
  await stop(); await start();
  await page.evaluate(() => { AC_WAIT = 300; addRow({ type: 'antrenament', date: '01.12.2026', day: 'MARTI', exercise: 'Goblet squat', set: 1, reps: 9, kg: 20, note: '' }); });
  const want = await page.evaluate(() => loadStore().rows.length);
  assert(await until(() => { try { return JSON.parse(file()).rows.length === want; } catch (e) { return false; } }, 25000), 'după închidere, scrie singură în același fișier, fără să mai întrebe');
  await page.evaluate(() => downloadJSON()); await sleep(2500);
  assert(/fitness-data /.test(sh('ls /sdcard/Download')), '„O salvez pe telefon” ajunge în Descărcări', sh('ls /sdcard/Download'));

  if (+sh('getprop ro.build.version.sdk') >= 34) {
    section('Pașii din Health Connect');
    const steps = () => page.evaluate(() => FJ.call('steps', { days: 8 }).catch(e => ({ err: String(e && e.message || e) })));
    let r = await steps(); assert(r.can && !r.ok, 'întâi trebuie voia omului', r);
    await page.evaluate(() => { FJ.pasi.ask(); }); await sleep(600); shot('12-pasii-intrebarea');
    await page.evaluate(() => { document.querySelector('#askDlg .rb-primary').click(); });
    // pe Android 16 fereastra vine și după câteva secunde; „înapoi” se apasă doar pe ea, altfel ar închide aplicația
    const ours = () => /crstefanlab[^ ]*MainActivity/.test(top());
    assert(await until(() => !ours() && !/NexusLauncher/.test(top()), 20000), 'se deschide fereastra telefonului', top()); await sleep(2500); shot('13-pasii-fereastra-telefonului');
    for (let k = 0; k < 5 && !ours(); k++) { sh('input keyevent 4'); await sleep(2500); } // „înapoi” = refuzat
    assert((await steps()).ok === false && await page.evaluate(() => FJ.get('nativ_pasi')) === '0', 'refuzul rămâne refuz', await page.evaluate(() => FJ.get('nativ_pasi')));
    // „Da” prin ferestrele adevărate ale telefonului: întâi prezentarea Health Connect (doar prima dată), apoi pașii și „Allow”
    const allow = async (n, back) => {
      const t = Date.now(); let all = false;
      while (Date.now() - t < 45000 && !back.test(top())) {
        const a = !all && find(/^Allow all$/i), p = a || find(/^Get started$/i) || find(/^Allow$/);
        if (p) sh('input tap ' + p.join(' '));
        await sleep(1500); if (a) { all = true; shot(n); }
      }
      if (!back.test(top())) shot(n + '-oprit');
      return back.test(top());
    };
    await page.evaluate(() => { FJ.pasi.ask(); }); await sleep(600);
    await page.evaluate(() => { document.querySelector('#askDlg .rb-primary').click(); }); await until(() => !ours(), 20000);
    assert(await allow('13b-pasii-voia', /crstefanlab[^ ]*MainActivity/), 'după „Allow”, telefonul te întoarce în aplicație', top()); await sleep(1500);
    r = await steps(); assert(r.ok && await page.evaluate(() => FJ.get('nativ_pasi')) === '1', 'voia dată din fereastră ajunge la aplicație', r);
    sh('am start -n ' + PKG + '/.ProbaVoie'); await until(() => !ours(), 20000); await sleep(1500); await allow('13c-proba-voia', /crstefanlab[^ ]*MainActivity|NexusLauncher/);
    if (!/WRITE_STEPS: granted=true/.test(sh('dumpsys package ' + PKG))) { console.log('  voia de scris nu s-a dat din fereastră: ' + top()); }
    sh('am start -n ' + PKG + '/.MainActivity'); await sleep(1500);
    sh('logcat -c'); for (const [ago, n] of [[0, 4210], [1, 7000], [2, 5000], [3, 6250]]) sh('am broadcast -n ' + PKG + '/.ProbaSteps --ei ago ' + ago + ' --ei n ' + n);
    await until(() => (log('ProbaSteps').match(/scris|refuzat/g) || []).length >= 4, 20000); console.log('  ' + log('ProbaSteps').split('\n').filter(x => /scris|refuzat/.test(x)).map(x => x.replace(/^.*?: /, '')).join(' · '));
    const day = await page.evaluate(() => [0, 1, 2, 3].map(a => { const d = new Date(); d.setDate(d.getDate() - a); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }));
    r = await steps(); assert(r.ok && !r.err, 'cu voia dată, îi citește', r);
    // telefonul simulat își poate număra și el câțiva pași: de aceea „cel puțin”, dar nu de două ori
    const ok = (a, n) => r.days && r.days[day[a]] >= n && r.days[day[a]] < n * 1.5;
    assert(ok(0, 4210) && ok(1, 7000) && ok(2, 5000) && ok(3, 6250), 'fiecare zi cu pașii ei', { day, days: r.days });
    await page.evaluate(() => { FJ.set('nativ_pasi', '1'); return FJ.pasi.read(); });
    await page.evaluate(() => { showTab('azi'); moveSheet(); }); await sleep(900);
    assert(await page.evaluate(() => /4\.\d\d\d/.test(document.getElementById('aziSheetBody').innerText)), 'se văd în „Mișcarea săptămânii”');
    await page.evaluate(() => { document.getElementById('fjPasi').scrollIntoView(); }); await sleep(500); shot('14-pasii'); await page.evaluate(() => closeAziSheet());
    await page.evaluate(() => FJ.call('stepsSettings')); await sleep(3000); shot('15-pasii-setarile');
    assert(!/crstefanlab[^ ]*MainActivity/.test(top()), 'setările pentru pași se deschid', top()); sh('am start -n ' + PKG + '/.MainActivity'); await sleep(1500);
    // Android caută pagina după acțiune și categorie, apoi o pornește pe nume; „am start” ar cere în plus categoria DEFAULT
    const who = sh('cmd package query-activities --brief -a android.intent.action.VIEW_PERMISSION_USAGE -c android.intent.category.HEALTH_PERMISSIONS ' + PKG);
    assert(who.includes(PKG + '/.PermissionUsage'), 'Health Connect găsește politica de confidențialitate', who);
    const pol = sh('am start -n ' + PKG + '/.PermissionUsage'); await sleep(2500); shot('16-politica');
    assert(!/crstefanlab[^ ]*MainActivity/.test(top()) && !/Error: |Exception/.test(pol), 'politica se deschide în browser', pol + top());
    await stop(); await start();
  }

  section('Aspectul');
  await page.evaluate(() => { showTab('azi'); setMode('dark'); }); await sleep(1500); shot('10-azi-inchis');
  await page.evaluate(() => { openSession(0); }); await sleep(1200); shot('11-setul');
  const errs = sh('logcat -d -v brief *:E | grep -E "AndroidRuntime|FjPlugin|FjStore|FjRest|FjReminders|Capacitor" | head -30');
  assert(!anr().length, 'aplicația a răspuns tot timpul', anr().join('\n'));
  assert(!/AndroidRuntime|FjStore/.test(errs), 'nicio cădere și nicio scriere pierdută', errs); if (errs.trim()) console.log(errs);

  await device.close();
})().catch(e => { fail++; console.error(e); try { shot('eroare'); console.log(sh('logcat -d -v time -t 200 *:W')); } catch (x) { } }).finally(() => { gata = true; console.log('\n' + pass + ' PASS · ' + fail + ' FAIL'); process.exit(fail ? 1 : 0); });
