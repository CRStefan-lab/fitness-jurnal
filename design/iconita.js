// Iconița aplicației: „omulețul în soare” (aleasă de owner pe 23 dec 2026). Desen propriu, făcut aici din linii și cercuri,
// fără nimic luat din altă parte. Scrie toate PNG-urile din icons/:   node design/iconita.js
//   - omulet-192 / omulet-512: colțuri rotunde (pe calculator și unde sistemul nu taie el iconița)
//   - omulet-maskable-512, omulet-apple-180: până în margini, telefonul taie forma (ce contează stă în cercul din mijloc)
//   - omulet-32: privit mai de aproape, ca omulețul să se vadă și la mărimea asta
//   - omulet-alb-96: doar conturul alb, pentru bara de sus a telefonului (acolo Android folosește doar transparența)
// La un desen NOU, schimbă și numele fișierelor (manifest, index.html, sw.js): din Chrome 144, telefoanele care au deja aplicația
// nu mai descarcă iconița dacă adresa ei a rămas aceeași.
var fs = require('fs'), path = require('path');
var FOND = '#1C4286', OM = '#153368', SOARE = '#E2B540', DEAL = '#EEF1F6', DEAL2 = '#C3CEE2';

function linie(d, c, w) {
  return '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>';
}
function disc(x, w, h, c) {
  return '<rect x="' + (x - w / 2) + '" y="' + (146 - h / 2) + '" width="' + w + '" height="' + h + '" rx="' + Math.min(w / 2, 13) + '" fill="' + c + '"/>';
}
function haltera(c, gros) {
  return linie('M122.8 146H389.2', c, 12 * gros) + disc(150, 24, 99.2, c) + disc(362, 24, 99.2, c) + disc(124.4, 17.6, 62.4, c) + disc(387.6, 17.6, 62.4, c);
}
function omulet(c) {
  return '<circle cx="256" cy="196" r="22" fill="' + c + '"/>'
    + linie('M190 146L198 190L222 234M322 146L314 190L290 234', c, 20)
    + '<path d="M218 232Q256 224 294 232L277 292H235Z" fill="' + c + '" stroke="' + c + '" stroke-width="12" stroke-linejoin="round"/>'
    + linie('M242 294L228 336L222 372M270 294L284 336L290 372', c, 23);
}
var scena = '<rect width="512" height="512" fill="' + FOND + '"/>'
  + '<circle cx="256" cy="268" r="138" fill="' + SOARE + '"/>'
  + '<path d="M0 398C110 360 190 356 280 363C380 371 450 362 512 342V512H0Z" fill="' + DEAL + '"/>'
  + '<path d="M0 456C130 420 300 420 512 446V512H0Z" fill="' + DEAL2 + '"/>'
  + omulet(OM) + haltera(DEAL, 1);

function svg(vb, inside) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + vb + '" width="100%" height="100%">' + inside + '</svg>'; }
function rotund(x, y, l, r) {
  return svg([x, y, l, l].join(' '), '<defs><clipPath id="c"><rect x="' + x + '" y="' + y + '" width="' + l + '" height="' + l + '" rx="' + r + '"/></clipPath></defs><g clip-path="url(#c)">' + scena + '</g>');
}
var FISIERE = {
  'omulet-192.png': [192, rotund(0, 0, 512, 112)],
  'omulet-512.png': [512, rotund(0, 0, 512, 112)],
  'omulet-maskable-512.png': [512, svg('0 0 512 512', scena)],
  'omulet-apple-180.png': [180, svg('0 0 512 512', scena)],
  'omulet-32.png': [32, rotund(86, 72, 340, 64)],
  'omulet-alb-96.png': [96, svg('96 80 320 320', '<g>' + omulet('#fff') + haltera('#fff', 1.4) + '</g>')]
};

if (require.main === module) (async function () {
  var pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
  var out = path.join(__dirname, '..', 'icons'), b = await pw.chromium.launch(), p = await b.newPage();
  for (var f in FISIERE) {
    var n = FISIERE[f][0];
    await p.setViewportSize({ width: n, height: n });
    await p.setContent('<style>*{margin:0}body{width:' + n + 'px;height:' + n + 'px;overflow:hidden}svg{display:block}</style>' + FISIERE[f][1]);
    fs.writeFileSync(path.join(out, f), await p.screenshot({ omitBackground: true }));
  }
  await b.close();
})();
module.exports = FISIERE;
