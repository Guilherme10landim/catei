// Monta o Pix de doação: põe o código "copia e cola" no index.html e desenha o QR em pix.svg.
// Uso: npm i --no-save qrcode && node pix/gerar.mjs <chave-aleatoria>     (sem chave: tira a doação do site)
import { readFile, rm, writeFile } from 'node:fs/promises';
const chave = process.argv[2] || '', raiz = new URL('../', import.meta.url), pagina = new URL('index.html', raiz);
if (chave && !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(chave)) throw new Error('Só aceito chave aleatória: CPF, telefone e e-mail ficariam públicos.');
const campo = (id, v) => id + String(v.length).padStart(2, '0') + v;
function crc(t) { let c = 0xffff; for (const x of t) { c ^= x.charCodeAt(0) << 8; for (let i = 0; i < 8; i++) c = (c & 0x8000 ? c << 1 ^ 0x1021 : c << 1) & 0xffff; } return c.toString(16).toUpperCase().padStart(4, '0'); }
export function copiaECola(k) {
  const t = campo('00', '01') + campo('26', campo('00', 'br.gov.bcb.pix') + campo('01', k.toLowerCase())) + campo('52', '0000') + campo('53', '986') + campo('58', 'BR') + campo('59', 'DROPOU') + campo('60', 'SAO PAULO') + campo('62', campo('05', '***')) + '6304';
  return t + crc(t);
}
const codigo = chave && copiaECola(chave), h = await readFile(pagina, 'utf8');
if (!/<meta name="doacao" content="[^"]*">/.test(h)) throw new Error('index.html mudou, não achei a doação');
await writeFile(pagina, h.replace(/<meta name="doacao" content="[^"]*">/, `<meta name="doacao" content="${codigo}">`));
if (codigo) { const { default: QR } = await import('qrcode'); await writeFile(new URL('pix.svg', raiz), await QR.toString(codigo, { type: 'svg', margin: 2 })); } else await rm(new URL('pix.svg', raiz), { force: true });
console.log(codigo || 'doação tirada do site');
