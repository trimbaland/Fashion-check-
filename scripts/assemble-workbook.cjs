const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const source = path.join(root, 'workbook', 'index.template.html');
const target = path.join(root, 'src', 'main', 'assets', 'index.html');
let html = fs.readFileSync(source, 'utf8');
for (let i = 1; i <= 8; i++) {
  const number = String(i).padStart(2, '0');
  const marker = '__WORKBOOK_IMAGE_' + number + '__';
  if (html.split(marker).length !== 2) throw new Error('Expected one marker: ' + marker);
  const bytes = fs.readFileSync(path.join(root, 'workbook', 'images', 'sheet' + number + '.webp'));
  if (bytes.subarray(0,4).toString('ascii') !== 'RIFF' || bytes.subarray(8,12).toString('ascii') !== 'WEBP') throw new Error('Invalid WebP: ' + number);
  html = html.replace(marker, 'data:image/webp;base64,' + bytes.toString('base64'));
}
if (/__WORKBOOK_IMAGE_\d+__/.test(html)) throw new Error('Unreplaced image marker');
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, html, 'utf8');
console.log('Assembled the self-contained offline workbook:', path.relative(root, target));
