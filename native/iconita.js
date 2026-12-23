// Iconița pentru Android, din același desen ca iconițele din browser (design/iconita.js), ca desen vectorial:
//   ic_app_fata  = scena întreagă, pentru iconița adaptivă și ecranul de pornire
//   ic_app_mono  = conturul, pentru „iconițe tematice” (Android 13+)
//   ic_notif     = conturul, pentru bara de sus și notificări
// O cheamă build-web.js la fiecare construcție; fișierele scrise nu se pun în depozit.
'use strict';
const DESEN = require('../design/iconita.js');

const attrs = s => { const o = {}; s.replace(/([\w-]+)="([^"]*)"/g, (_, k, v) => { o[k] = v; }); return o; };
const culoare = c => '#FF' + (c.length === 4 ? c.slice(1).replace(/./g, '$&$&') : c.slice(1)).toUpperCase();

/** Formele SVG folosite de desen (rect, circle, path) → elementele <path> ale Android. */
function forme(svg) {
  const corp = svg.replace(/^<svg[^>]*>|<\/svg>$/g, '').replace(/<\/?g>/g, '');
  let rest = corp;
  const out = [];
  corp.replace(/<(rect|circle|path) ([^>]*)\/>/g, (tot, fel, a) => {
    rest = rest.replace(tot, '');
    const o = attrs(a), n = k => +(o[k] || 0);
    let d = o.d;
    if (fel === 'circle') d = `M${n('cx') - n('r')},${n('cy')}a${n('r')},${n('r')} 0 1,0 ${2 * n('r')},0a${n('r')},${n('r')} 0 1,0 ${-2 * n('r')},0z`;
    if (fel === 'rect') {
      const r = n('rx'), w = n('width') - 2 * r, h = n('height') - 2 * r, c = (x, y) => r ? `a${r},${r} 0 0,1 ${x},${y}` : '';
      d = `M${n('x') + r},${n('y')}h${w}${c(r, r)}v${h}${c(-r, r)}h${-w}${c(-r, -r)}v${-h}${c(r, -r)}z`;
    }
    const p = [`android:pathData="${d}"`];
    if (o.fill !== 'none') p.push(`android:fillColor="${culoare(o.fill)}"`);
    if (o.stroke) {
      p.push(`android:strokeColor="${culoare(o.stroke)}"`, `android:strokeWidth="${o['stroke-width']}"`, `android:strokeLineJoin="${o['stroke-linejoin'] || 'miter'}"`);
      if (o['stroke-linecap']) p.push(`android:strokeLineCap="${o['stroke-linecap']}"`);
    }
    out.push('        <path ' + p.join(' ') + ' />');
    return '';
  });
  if (rest.trim()) throw new Error('design/iconita.js: formă pe care iconița de Android nu o știe: ' + rest.trim().slice(0, 120));
  return out.join('\n');
}

/** dp = mărimea; lat = cât din desen (în unitățile lui) încape pe toată mărimea; [cx, cy] = mijlocul. */
const vector = (svg, dp, lat, cx, cy) => `<?xml version="1.0" encoding="utf-8"?>
<!-- făcut de native/iconita.js din design/iconita.js -->
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="${dp}dp" android:height="${dp}dp" android:viewportWidth="${lat}" android:viewportHeight="${lat}">
    <group android:translateX="${lat / 2 - cx}" android:translateY="${lat / 2 - cy}">
${forme(svg)}
    </group>
</vector>
`;

const scena = DESEN['omulet-maskable-512.png'][1], contur = DESEN['omulet-alb-96.png'][1];
const fond = (/<rect width="512" height="512" fill="(#[0-9A-Fa-f]{6})"/.exec(scena) || [])[1];
if (!fond) throw new Error('design/iconita.js: nu găsesc fondul iconiței');

module.exports = {
  // Din 108 dp se văd 72, în forma aleasă de telefon. 670 = haltera stă în cercul de 66 dp pe care nu-l taie niciun telefon.
  'drawable/ic_app_fata.xml': vector(scena, 108, 670, 256, 256),
  'drawable/ic_app_mono.xml': vector(contur, 108, 670, 256, 246),
  'drawable/ic_notif.xml': vector(contur, 24, 312, 256, 240),
  'values/iconita.xml': `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="iconita_fond">${fond}</color>\n</resources>\n`
};
