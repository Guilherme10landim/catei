// Monta a pasta www com os arquivos do site mais a ponte do celular.
// Uso: DROPOU_SITE=https://endereco-do-site npm run preparar
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
const site = (process.env.DROPOU_SITE || '').replace(/\/+$/, '');
if (site && !site.startsWith('https://')) throw new Error('DROPOU_SITE precisa começar com https://');
if (!site) console.warn('Sem DROPOU_SITE: o app abre só com os preços que foram junto e não manda aviso.');
process.chdir(import.meta.dirname);
rmSync('www', { recursive: true, force: true }); mkdirSync('www');
for (const f of ['estilo.css', 'app.js', 'dados.json', 'icone-192.png', 'fontes']) cpSync('../' + f, 'www/' + f, { recursive: true });
cpSync('aviso.js', 'www/aviso.js');
const troca = (t, a, b) => { if (!t.includes(a)) throw new Error('index.html mudou, não achei: ' + a); return t.replace(a, b); };
let h = readFileSync('../index.html', 'utf8').replace(/<meta name="(claude:search|link-do-app)"[^>]*>\n/g, '').replace(/<link rel="manifest"[^>]*>\n/, '');
h = troca(h, '<script src="app.js', '<script src="nativo.js"></script>\n<script src="app.js');
h = troca(h, '</head>', `<meta name="dropou-site" content="${site}">\n<meta name="link-do-app" content="">\n</head>`);
writeFileSync('www/index.html', h);
await build({ absWorkingDir: import.meta.dirname, entryPoints: ['./nativo.js'], bundle: true, minify: true, format: 'iife', target: 'es2020', outfile: 'www/nativo.js' });
