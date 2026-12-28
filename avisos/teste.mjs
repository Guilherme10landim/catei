// Testa o servidor de verdade (Miniflare com banco), trocando só a internet por respostas de mentira.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
const { Miniflare, Response, convertV4MiniflareOptions } = createRequire(createRequire(import.meta.url).resolve('wrangler/package.json'))('miniflare');
const ok = (n, b) => { console.log(b ? 'ok   ' : 'FALHA', n); if (!b) process.exitCode = 1; };
const H = 36e5, t0 = Date.now(), iso = d => new Date(t0 + d).toISOString(), casa = 'https://guilherme10landim.github.io';
let gratis = [{ id: 'a', nome: 'Jogo A', ini: iso(-H), fim: iso(9 * H) }], pedidos = [], status = {};
const codigo = readFileSync(new URL('src/index.js', import.meta.url), 'utf8');
const mf = new Miniflare(convertV4MiniflareOptions({
  modules: [{ type: 'ESModule', path: 'index.js', contents: codigo.replace('async fetch(req, env) {', "async fetch(req, env) { if (new URL(req.url).pathname === '/_rodada') { await rodada(env, +new URL(req.url).searchParams.get('h')); return new Response('ok'); }") }],
  compatibilityDate: '2026-10-01', d1Databases: { DB: 'x' }, bindings: { SITE: casa + '/catei/' },
  outboundService: r => { if (r.url.includes('gratis.json')) return Response.json(gratis); pedidos.push({ url: r.url, h: Object.fromEntries(r.headers) }); return new Response(null, { status: status[r.url] || 201 }); },
}));
const post = (p, b, origin = casa) => mf.dispatchFetch('http://x' + p, { method: 'POST', headers: { origin }, body: JSON.stringify(b) });
const rodar = async (h = 13) => { pedidos = []; const r = await mf.dispatchFetch('http://x/_rodada?h=' + h); if (!r.ok) throw new Error(await r.text()); return pedidos.length; };
const E = n => 'https://web.push.apple.com/' + n, db = await mf.getD1Database('DB'), total = async () => (await db.prepare('SELECT count(*) n FROM inscritos').first()).n;

const { chave } = await (await mf.dispatchFetch('http://x/chave')).json();
ok('a chave não muda', chave.length === 87 && (await (await mf.dispatchFetch('http://x/chave')).json()).chave === chave);
await rodar();
ok('entrar manda o primeiro aviso', (await post('/entrar', { entrega: E('1') })).status === 200 && pedidos.length === 1);
const p = pedidos[0], [, jwt, k] = p.h.authorization.match(/^vapid t=(.+), k=(.+)$/), [c, b, s] = jwt.split('.'), corpo = JSON.parse(Buffer.from(b, 'base64url'));
const pub = await webcrypto.subtle.importKey('raw', Buffer.from(k, 'base64url'), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
ok('assinatura confere', k === chave && await webcrypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, Buffer.from(s, 'base64url'), Buffer.from(c + '.' + b)));
ok('crachá como a Apple pede', corpo.aud === 'https://web.push.apple.com' && corpo.sub.startsWith('https://') && corpo.exp * 1000 - Date.now() < 24 * H && p.h.ttl === '43200' && p.h.urgency === 'high');
pedidos = []; await post('/entrar', { entrega: E('1') }); ok('entrar de novo não repete', !pedidos.length && await total() === 1);
ok('outro site não entra', (await post('/entrar', { entrega: E('2') }, 'https://outro.com')).status === 403);
ok('endereço de fora recusado', (await post('/entrar', { entrega: 'https://push.apple.com.mal.com/x' })).status === 400 && (await post('/entrar', { entrega: 'http://localhost/' })).status === 400 && (await post('/entrar', 5)).status === 400);
status[E('falso')] = 403; ok('endereço inventado não fica guardado', (await post('/entrar', { entrega: E('falso') })).status === 502 && await total() === 1);
ok('quem acabou de entrar não recebe de novo', await rodar() === 0);
gratis.push({ id: 's', nome: 'Jogo surpresa da Epic', ini: iso(-1000), fim: iso(H) }); ok('jogo surpresa espera o nome', await rodar() === 0);
gratis[1] = { id: 'b', nome: 'Jogo B', ini: iso(-1000), fim: iso(H) };
ok('de madrugada espera', await rodar(3) === 0); ok('jogo novo avisa', await rodar() === 1); ok('uma vez só', await rodar() === 0);
gratis.pop(); ok('o jogo antigo não volta', await rodar() === 0);
await db.batch(Array.from({ length: 95 }, (_, i) => db.prepare("INSERT INTO inscritos VALUES (?, 'a', 0)").bind(E('n' + i))));
status[E('n0')] = 410; status[E('n1')] = 500;
ok('manda em lotes de 40', await rodar() === 40 && await rodar() === 40);
ok('quem falhou fica pro fim', await rodar() === 16 && pedidos.some(x => x.url === E('n1')));
status = {}; ok('tenta de novo e acaba', await rodar() === 1 && await rodar() === 0);
ok('aparelho desligado sai da lista', await total() === 95);
await post('/sair', { entrega: E('1') }); ok('sair apaga', await total() === 94);
await mf.dispose();
