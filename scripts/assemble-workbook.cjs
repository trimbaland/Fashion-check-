// Packs the magazine (content, styles, script, fonts and photographs) into one offline HTML file.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const book = path.join(root, 'workbook');
const target = path.join(root, 'src', 'main', 'assets', 'index.html');
const text = name => fs.readFileSync(path.join(book, name), 'utf8');
const data = (name, mime) => 'data:' + mime + ';base64,' + fs.readFileSync(path.join(book, name)).toString('base64');
function webp(name) {
  const bytes = fs.readFileSync(path.join(book, 'photos', name));
  if (bytes.subarray(0, 4).toString('ascii') !== 'RIFF' || bytes.subarray(8, 12).toString('ascii') !== 'WEBP') throw new Error('Invalid WebP: ' + name);
  return data('photos/' + name, 'image/webp');
}
const font = (family, file, weight, extra = '') =>
  '@font-face{font-family:"' + family + '";src:url(' + data('fonts/' + file, 'font/woff2') + ') format("woff2");font-weight:' + weight + ';font-display:block;' + extra + '}';
const ids = Array.from({ length: 24 }, (_, i) => String(i + 1).padStart(2, '0'));
const parts = {
  __FONTS__: [
    font('Bodoni Moda', 'bodoni-moda.woff2', '400 900'),
    font('Bodoni Moda', 'bodoni-moda-italic.woff2', '400 900', 'font-style:italic;'),
    font('Archivo', 'archivo.woff2', '100 900', 'font-stretch:62% 125%;'),
    font('Newsreader', 'newsreader.woff2', '200 800'),
    font('Newsreader', 'newsreader-italic.woff2', '200 800', 'font-style:italic;'),
  ].join('\n'),
  __STYLES__: text('magazine.css'),
  __CONTENT__: text('content.js'),
  __PHOTOS__: JSON.stringify({ r: ids.map(n => webp('runway-' + n + '.webp')), e: ids.map(n => webp('everyday-' + n + '.webp')), x: Object.fromEntries([1, 4, 13, 15, 19, 24].map(n => [n - 1, webp('editorial-' + String(n).padStart(2, '0') + '.webp')])), f: { 12: webp('front-13.webp') }, thumbs: webp('thumbs.webp') }),
  __SCRIPT__: text('magazine.js'),
};
let html = text('index.template.html');
for (const [marker, value] of Object.entries(parts)) {
  if (html.split(marker).length !== 2) throw new Error('Expected one marker: ' + marker);
  html = html.replace(marker, () => value);
}
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, html, 'utf8');
console.log('Assembled the offline magazine:', path.relative(root, target), (html.length / 1048576).toFixed(1) + ' MB');
