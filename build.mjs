// รวม src/ → index.html ไฟล์เดียว (ฝังแบบฟอร์ม PDF, ฟอนต์ Sarabun, ตำแหน่งช่อง, pdf-lib)
import { build } from 'esbuild';
import fs from 'node:fs';
const r = await build({
  entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, legalComments: 'none',
  loader: { '.pdf': 'base64', '.ttf': 'base64' }, target: 'es2020', logLevel: 'warning',
});
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
let html = fs.readFileSync('src/app.html', 'utf8');
html = html.replace('/*__CSS__*/', () => fs.readFileSync('src/style.css', 'utf8')).replace('/*__BUNDLE__*/', () => js);
fs.writeFileSync('index.html', html);
console.log('index.html', (html.length / 1e6).toFixed(2), 'MB');
