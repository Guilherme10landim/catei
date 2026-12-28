// Testa o servidor de verdade (Miniflare com banco), trocando só a internet por respostas de mentira.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
const { Miniflare, Response, convertV4MiniflareOptions } = createRequire(createRequire(import.meta.url).resolve('wrangler/package.json'))('miniflare');
const ok = (n, b) => { console.log(b ? 'ok   ' : 'FALHA', n); if (!b) process.exitCode = 1; };
const H = 36e5, t0 = Date.now(), iso = d => new Date(t0 + d).toISOString(), casa = 'https://dropou.pages.dev';
const d = { atualizado: '1', gratis: [{ id: 'a', nome: 'Jogo A', loja: 'epic', ini: iso(-H), fim: iso(9 * H) }], eventos: [], precos: {} };
let pedidos = [], status = {}, daEpic = [];
const codigo = readFileSync(new URL('src/index.js', import.meta.url), 'utf8');
const mf = new Miniflare(convertV4MiniflareOptions({
  modules: [{ type: 'ESModule', path: 'index.js', contents: codigo.replace('async fetch(req, env) {', "async fetch(req, env) { if (new URL(req.url).pathname === '/_rodada') { await rodada(env, +new URL(req.url).searchParams.get('h')); return new Response('ok'); }") }],
  compatibilityDate: '2026-10-01', d1Databases: { DB: 'x' }, bindings: { SITE: casa + '/' },
  outboundService: r => { if (r.url.includes('avisos.json')) return Response.json(d); if (r.url.includes('epicgames.com')) return daEpic ? Response.json({ data: { Catalog: { searchStore: { elements: daEpic } } } }) : new Response('', { status: 500 }); pedidos.push({ url: r.url, h: Object.fromEntries(r.headers) }); return new Response(null, { status: status[r.url] || 201 }); },
}));
const post = (p, b, origin = casa) => mf.dispatchFetch('http://x' + p, { method: 'POST', headers: { origin }, body: JSON.stringify(b) });
const rodar = async (h = 13) => { pedidos = []; const r = await mf.dispatchFetch('http://x/_rodada?h=' + h); if (!r.ok) throw new Error(await r.text()); return pedidos.length; };
const E = n => 'https://web.push.apple.com/' + n, db = await mf.getD1Database('DB'), total = async () => (await db.prepare('SELECT count(*) n FROM inscritos').first()).n;

// banco como o da primeira versão, com um inscrito, para provar que a mudança não perde ninguém
await db.prepare("CREATE TABLE inscritos (entrega TEXT PRIMARY KEY, recebeu TEXT NOT NULL DEFAULT '', tentou INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID").run();
await db.prepare("INSERT INTO inscritos VALUES (?, 'a', 0)").bind(E('velho')).run();
const { chave } = await (await mf.dispatchFetch('http://x/chave')).json();
ok('a chave não muda', chave.length === 87 && (await (await mf.dispatchFetch('http://x/chave')).json()).chave === chave);
ok('inscrito antigo continua e não recebe repetido', await rodar() === 0 && await total() === 1);
const novidade = async (h = 13) => { d.atualizado += '1'; return rodar(h); }, recado = async n => (await post('/recado', { entrega: E(n) })).json();
const tudo = { lojas: ['steam', 'epic', 'ps', 'xbox', 'nintendo'], tipos: ['gratis', 'lista', 'plano', 'promo'], alvos: {} };
pedidos = [];
ok('entrar manda o primeiro aviso', (await post('/entrar', { entrega: E('1'), prefs: tudo })).status === 200 && pedidos.length === 1);
const p = pedidos[0], [, jwt, k] = p.h.authorization.match(/^vapid t=(.+), k=(.+)$/), [c, b, s] = jwt.split('.'), corpo = JSON.parse(Buffer.from(b, 'base64url'));
const pub = await webcrypto.subtle.importKey('raw', Buffer.from(k, 'base64url'), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
ok('assinatura confere', k === chave && await webcrypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, Buffer.from(s, 'base64url'), Buffer.from(c + '.' + b)));
ok('crachá como a Apple pede', corpo.aud === 'https://web.push.apple.com' && corpo.sub.startsWith('https://') && corpo.exp * 1000 - Date.now() < 24 * H && p.h.ttl === '43200' && p.h.urgency === 'high');
pedidos = []; await post('/entrar', { entrega: E('1') }); ok('entrar de novo não repete', !pedidos.length && await total() === 2);
ok('primeiro aviso traz o jogo do dia', (await recado('1')).titulo === 'Jogo A tá de graça');
ok('outro site não entra', (await post('/entrar', { entrega: E('2') }, 'https://outro.com')).status === 403);
ok('endereço de fora recusado', (await post('/entrar', { entrega: 'https://push.apple.com.mal.com/x' })).status === 400 && (await post('/entrar', { entrega: 'http://localhost/' })).status === 400 && (await post('/entrar', 5)).status === 400);
status[E('falso')] = 403; ok('endereço inventado não fica guardado', (await post('/entrar', { entrega: E('falso') })).status === 502 && await total() === 2);
ok('quem acabou de entrar não recebe de novo', await novidade() === 0);
d.gratis.push({ id: 's', nome: 'Jogo surpresa da Epic', loja: 'epic', ini: iso(-1000), fim: iso(H) }); ok('jogo surpresa espera o nome', await novidade() === 0);
d.gratis[1] = { id: 'b', nome: 'Jogo B', loja: 'steam', ini: iso(-1000), fim: iso(H) };
ok('de madrugada espera', await novidade(3) === 0); ok('grátis na Steam avisa todos', await rodar() === 2); ok('uma vez só', await rodar() === 0 && await novidade() === 0);
ok('texto fala da loja certa', /na Steam até/.test((await recado('1')).corpo));
d.gratis.pop(); ok('o jogo antigo não volta', await novidade() === 0);

// escolhas de cada um
await post('/sair', { entrega: E('velho') });
await post('/entrar', { entrega: E('xb'), prefs: { lojas: ['xbox'], tipos: ['gratis', 'plano'], alvos: {} } });
d.gratis.push({ id: 'gp', nome: 'Jogo GP', loja: 'xbox', plano: 'Game Pass', ini: iso(-H) }); ok('Game Pass avisa', await novidade() === 2 && (await recado('xb')).titulo === 'Jogo GP entrou na assinatura');
d.gratis.push({ id: 'ps', nome: 'Jogo PS', loja: 'ps', plano: 'PS Plus', ini: iso(-H), fim: iso(700 * H) }, { id: 'psv', nome: 'Velho PS', loja: 'ps', plano: 'PS Plus', ini: iso(-200 * H), fim: iso(700 * H) });
ok('PS Plus só pra quem quer PlayStation, e só o novo', await novidade() === 1 && pedidos[0].url === E('1') && !/Velho/.test(JSON.stringify(await recado('1'))));
d.eventos.push({ id: 'ev', nome: 'Promoção da Nintendo', loja: 'nintendo', ini: iso(-H), fim: iso(99 * H), texto: 'Jogos com desconto.' }); ok('promoção grande avisa', await novidade() === 1 && (await recado('1')).titulo === 'Começou: Promoção da Nintendo');
d.precos.Zelda = [['nintendo', 200, iso(H)]]; await post('/entrar', { entrega: E('1'), prefs: { ...tudo, alvos: { Zelda: 150, constructor: 5 } } }); ok('preço alto não avisa', await novidade() === 0);
d.precos.Zelda = [['nintendo', 149.9, iso(H)], ['ps', 100, iso(-H)]]; ok('chegou no preço avisa', await novidade() === 1); const z = await recado('1');
ok('texto do preço', z.titulo === 'Zelda por R$ 149,90' && z.corpo === 'Chegou no seu preço na Nintendo.' && z.tela === 'lista'); ok('mesmo preço não repete', await novidade() === 0);
d.precos.Zelda[0][1] = 120; ok('baixou mais avisa de novo', await novidade() === 1);
d.precos.Hades = [['steam', 20, iso(H)]]; await post('/entrar', { entrega: E('1'), prefs: { ...tudo, alvos: { Hades: 30 } } }); ok('o que já estava na tela não vira aviso', await novidade() === 0);
d.gratis.push({ id: 'c', nome: 'Jogo C', loja: 'epic', ini: iso(-1), fim: iso(H) }); d.precos.Hades[0][1] = 10; ok('duas novidades num aviso só', await novidade() === 1 && (await recado('1')).corpo.endsWith('E tem mais: Hades por R$ 10,00.'));
ok('recado só pra quem tem o código', (await post('/recado', { entrega: E('nada') })).status === 404 && (await post('/recado', { entrega: E('1') }, 'https://outro.com')).status === 403);

await db.batch(Array.from({ length: 95 }, (_, i) => db.prepare('INSERT INTO inscritos (entrega, vistos) VALUES (?, ?)').bind(E('n' + i), '["a","c","gp","ps","e|ev"]'))); const antes = await total();
d.gratis.push({ id: 'd', nome: 'Jogo D', loja: 'epic', ini: iso(-1), fim: iso(H) }); d.gratis.reverse();
status[E('n0')] = 410; status[E('n1')] = 500; const lotes = [await novidade()]; while (lotes.length < 6) lotes.push(await rodar()); console.log(lotes);
ok('manda em lotes de 40 e insiste só em quem falhou', lotes[0] === 40 && lotes[1] === 40 && lotes[2] === 17 && lotes[3] === 1 && pedidos[0].url === E('n1'));
status = {}; ok('tenta de novo e acaba', await rodar() === 1 && await rodar() === 0);
ok('aparelho desligado sai da lista', await total() === antes - 1);
await post('/sair', { entrega: E('1') }); ok('sair apaga', await total() === antes - 2);
// a Epic lida direto da loja, sem esperar o site
const oferta = (id, title, ini, fim, mais = {}) => ({ id, title, productSlug: title.toLowerCase(), keyImages: [], promotions: { promotionalOffers: [{ promotionalOffers: [{ startDate: ini, endDate: fim, discountSetting: { discountPercentage: 0 } }] }] }, ...mais }), esquece = () => db.prepare("DELETE FROM estado WHERE chave = 'epic'").run();
await db.prepare('DELETE FROM inscritos').run(); d.precos = {}; await post('/entrar', { entrega: E('z'), prefs: tudo });
daEpic = [oferta('nov', 'Novissimo', iso(-500), iso(24 * H))]; await esquece(); ok('jogo novo da Epic avisa antes de o site atualizar', await rodar() === 1 && (await recado('z')).titulo === 'Novissimo tá de graça');
const g = await (await mf.dispatchFetch('http://x/gratis')).json(); ok('o site recebe a lista da Epic', g.length === 1 && g[0].id === 'epic-nov' && g[0].url.endsWith('/p/novissimo'));
daEpic = null; await db.prepare("UPDATE estado SET valor = json_set(valor, '$.em', 0) WHERE chave = 'epic'").run(); ok('Epic fora do ar não derruba nem repete', await rodar() === 0 && (await (await mf.dispatchFetch('http://x/gratis')).json()).length === 1);
// sugestões
const S = (b, o) => post('/sugestao', b, o), ler = b => mf.dispatchFetch('http://x/ler', { method: 'POST', body: JSON.stringify(b) });
ok('sugestão do site e do app entram', (await S({ texto: '<b>Bota a GOG</b>', tipo: 'ideia' })).status === 200 && (await S({ texto: 'Botão travou', tipo: 'problema' }, 'capacitor://localhost')).headers.get('access-control-allow-origin') === 'capacitor://localhost');
ok('sugestão vazia ou de outro site não entra', (await S({ texto: '  a ' })).status === 400 && (await S({ texto: 'Olá pessoal' }, 'https://outro.com')).status === 403);
ok('sem código não lê', (await ler({ codigo: 'errado' })).status === 403 && (await ler({})).status === 403);
const cod = JSON.parse((await db.prepare("SELECT valor FROM estado WHERE chave = 'leitura'").first()).valor), sg = await (await ler({ codigo: cod })).json();
ok('com código lê tudo', sg.length === 2 && sg[0].de === 'app' && sg[0].tipo === 'problema' && sg[1].texto === '<b>Bota a GOG</b>');
ok('apagar', (await (await ler({ codigo: cod, apagar: sg[0].id })).json()).length === 1);
await S({ texto: 'x'.repeat(5000) }); ok('texto gigante é cortado', (await (await ler({ codigo: cod })).json())[0].texto.length === 600);
await mf.dispose();
