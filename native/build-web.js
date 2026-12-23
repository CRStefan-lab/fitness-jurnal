// Pregătește fișierele web ale aplicației de Android: node native/build-web.js
//
// index.html rămâne cel din browser, neatins; copia din native/www primește trei scripturi (native/web). Tot de aici ies
// melodiile de la sfârșitul pauzei (aceleași note ca în aplicație, din index.html) și iconița (iconita.js).
// Nimic din ce se scrie aici nu intră în git: se refac la fiecare construcție.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), WWW = path.join(__dirname, 'www'), RES = path.join(__dirname, 'android/app/src/main/res');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

function version() {
  const m = /fitness-v(\d+)/.exec(read('sw.js'));
  if (!m) throw new Error('sw.js: nu găsesc versiunea');
  return +m[1];
}

// Fișierele aplicației = lista pe care o ține și service worker-ul în copie, plus prima pagină
function files() {
  const m = /const PRECACHE = (\[[\s\S]*?\]);/.exec(read('sw.js'));
  if (!m) throw new Error('sw.js: nu găsesc PRECACHE');
  return Function('return ' + m[1])().filter(f => f !== './').map(f => f.replace(/^\.\//, ''));
}

// Locurile în care intră scripturile. Dacă index.html se schimbă și unul nu se mai găsește o singură dată, construcția pică.
function inject(html) {
  const put = (mark, make) => {
    const n = html.split(mark).length - 1;
    if (n !== 1) throw new Error('index.html: „' + mark.trim().slice(0, 40) + '” apare de ' + n + ' ori, nu o dată');
    html = html.replace(mark, () => make(mark));
  };
  const js = f => '<script src="./nativ/' + f + '"></script>\n';
  put('<meta charset="UTF-8">\n', m => m + '<script>window.FJ_VER=' + version() + ';</script>\n' + js('1-telefon.js'));
  put('<script src="./generator.js"></script>\n', m => m + js('2-engleza.js'));
  put('</script>\n</body>', () => '</script>\n' + js('3-aplicatia.js') + '</body>');
  return html;
}

function wav(data, sr) {
  const b = Buffer.alloc(44 + data.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + data.length * 2, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(data.length * 2, 40);
  for (let i = 0; i < data.length; i++) b.writeInt16LE(Math.trunc(Math.max(-1, Math.min(1, data[i])) * 32767), 44 + i * 2);
  return b;
}
function melodies(html) {
  const a = html.indexOf('var MELODIES={'), z = html.indexOf('function getMelodyId()');
  const s = html.indexOf('function melodySamples('), e = html.indexOf('function buildBeepAudio(');
  if (a < 0 || z < a || s < 0 || e < s) throw new Error('index.html: nu găsesc melodiile');
  const api = Function(html.slice(a, z) + html.slice(s, e) + 'return {MELODIES,melodySamples};')();
  const out = {};
  Object.keys(api.MELODIES).forEach(id => { out[id] = wav(api.melodySamples(id, 44100), 44100); });
  return out;
}

function build() {
  const html = read('index.html');
  fs.rmSync(WWW, { recursive: true, force: true });
  files().forEach(f => {
    const to = path.join(WWW, f);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    if (f === 'index.html') fs.writeFileSync(to, inject(html));
    else fs.copyFileSync(path.join(ROOT, f), to);
  });
  fs.mkdirSync(path.join(WWW, 'nativ'));
  ['1-telefon.js', '2-engleza.js', '3-aplicatia.js'].forEach(f => fs.copyFileSync(path.join(__dirname, 'web', f), path.join(WWW, 'nativ', f)));
  fs.copyFileSync(path.join(__dirname, 'web/webview-vechi.html'), path.join(WWW, 'webview-vechi.html'));
  fs.mkdirSync(path.join(RES, 'raw'), { recursive: true });
  const mel = melodies(html);
  Object.keys(mel).forEach(id => fs.writeFileSync(path.join(RES, 'raw', 'pauza_' + id + '.wav'), mel[id]));
  const ic = require('./iconita.js');
  Object.keys(ic).forEach(f => { fs.mkdirSync(path.dirname(path.join(RES, f)), { recursive: true }); fs.writeFileSync(path.join(RES, f), ic[f]); });
  console.log('native/www: v' + version() + ', ' + files().length + ' fișiere, melodii: ' + Object.keys(mel).join(', '));
}

// Pentru varianta de probă, după „cap sync”: aceleași setări, cu pagina la vedere pentru test-telefon.js
function proba() {
  const app = path.join(__dirname, 'android/app/src'), c = JSON.parse(fs.readFileSync(path.join(app, 'main/assets/capacitor.config.json'), 'utf8'));
  c.android = Object.assign({}, c.android, { webContentsDebuggingEnabled: true });
  fs.mkdirSync(path.join(app, 'proba/assets'), { recursive: true });
  fs.writeFileSync(path.join(app, 'proba/assets/capacitor.config.json'), JSON.stringify(c, null, 2));
}

module.exports = { version, files, inject, melodies, build, WWW };
if (require.main === module) { if (process.argv[2] === '--proba') proba(); else build(); }
