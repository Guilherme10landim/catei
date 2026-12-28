// Avisa no celular (Web Push): jogo de graça, jogo na assinatura, preço da lista e promoção grande, de todas as lojas.
// Guarda o endereço de entrega que o navegador cria, as escolhas de aviso e os preços que a pessoa espera. Nada de nome ou e-mail.
// O toque vai sem conteúdo; o sw.js, no aparelho, busca o texto em /recado.
const LOTE = 40; // o plano grátis da Cloudflare deixa 50 pedidos por rodada
const ENTREGA = /^https:\/\/([\w-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)\//;
const ALG = { name: 'ECDSA', namedCurve: 'P-256' };
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const txt = o => b64(new TextEncoder().encode(JSON.stringify(o)));

const tabelas = db => db.batch([
  db.prepare('CREATE TABLE IF NOT EXISTS estado (chave TEXT PRIMARY KEY, valor TEXT NOT NULL)'),
  db.prepare("CREATE TABLE IF NOT EXISTS inscritos (entrega TEXT PRIMARY KEY, recebeu TEXT NOT NULL DEFAULT '', tentou INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID"),
]);
// colunas que vieram depois; quem já estava inscrito continua, recebendo de tudo
let pronto;
const prepara = db => pronto ||= (async () => {
  await tabelas(db); const { results } = await db.prepare('PRAGMA table_info(inscritos)').all(), tem = new Set(results.map(c => c.name));
  for (const [c, tipo] of [['prefs', "TEXT NOT NULL DEFAULT '{}'"], ['vistos', "TEXT NOT NULL DEFAULT '[]'"], ['recado', "TEXT NOT NULL DEFAULT ''"], ['olhou', 'INTEGER NOT NULL DEFAULT 0']]) if (!tem.has(c)) await db.prepare(`ALTER TABLE inscritos ADD COLUMN ${c} ${tipo}`).run();
})().catch(e => { pronto = null; throw e; });
const le = async (db, k) => { const r = await db.prepare('SELECT valor FROM estado WHERE chave = ?').bind(k).first(); return r && JSON.parse(r.valor); };
const grava = (db, k, v) => db.prepare('INSERT OR REPLACE INTO estado VALUES (?, ?)').bind(k, JSON.stringify(v)).run();

// o par de chaves nasce sozinho na primeira vez e não sai do banco
async function chaves(db) {
  const c = await le(db, 'chaves'); if (c) return c;
  const par = await crypto.subtle.generateKey(ALG, true, ['sign', 'verify']);
  const nova = { publica: b64(await crypto.subtle.exportKey('raw', par.publicKey)), privada: await crypto.subtle.exportKey('jwk', par.privateKey) };
  await db.prepare('INSERT OR IGNORE INTO estado VALUES (?, ?)').bind('chaves', JSON.stringify(nova)).run();
  return le(db, 'chaves');
}

// um crachá por serviço de entrega, reaproveitado por horas (a Apple pede para não trocar toda hora)
async function cracha(env, entrega) {
  const aud = new URL(entrega).origin, agora = Math.floor(Date.now() / 1000), k = 'cracha ' + aud, g = await le(env.DB, k), c = await chaves(env.DB);
  if (g && g.exp - agora > 3600) return `vapid t=${g.jwt}, k=${c.publica}`;
  const exp = agora + 12 * 3600, corpo = txt({ typ: 'JWT', alg: 'ES256' }) + '.' + txt({ aud, exp, sub: env.SITE });
  const pk = await crypto.subtle.importKey('jwk', c.privada, ALG, false, ['sign']);
  const jwt = corpo + '.' + b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, pk, new TextEncoder().encode(corpo)));
  await grava(env.DB, k, { jwt, exp });
  return `vapid t=${jwt}, k=${c.publica}`;
}
async function envia(entrega, autorizacao) {
  try {
    const r = await fetch(entrega, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(10000), headers: { TTL: '43200', Urgency: 'high', Topic: 'dropou', Authorization: autorizacao } });
    await r.body?.cancel(); return r.status;
  } catch { return 0; }
}

// ---------- o que é novidade para cada aparelho ----------
const NA = { steam: 'na Steam', epic: 'na Epic', ps: 'na PlayStation', xbox: 'no Xbox', nintendo: 'na Nintendo' };
const LOJAS = Object.keys(NA), TIPOS = ['gratis', 'lista', 'plano', 'promo'], DIA = 864e5;
const reais = v => 'R$ ' + v.toFixed(2).replace('.', ',');
const ate = d => new Date(d).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });

// o grátis da Epic troca às 13h e a coleta do GitHub pode atrasar horas, então ele é lido direto da loja a cada 10 minutos
const EPIC = 'https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions?locale=pt-BR&country=BR';
async function epic(env) {
  const g = await le(env.DB, 'epic'), t = Date.now(), vivos = l => l.filter(x => Date.parse(x.fim) > t); if (g && t - g.em < 9.5 * 6e4) return vivos(g.l);
  let l = g ? g.l : [];
  try {
    const r = await fetch(EPIC, { signal: AbortSignal.timeout(10000) }); if (!r.ok) throw new Error('a Epic respondeu ' + r.status);
    const novos = [];
    for (const e of (await r.json()).data.Catalog.searchStore.elements) for (const p of [...(e.promotions?.promotionalOffers || []), ...(e.promotions?.upcomingPromotionalOffers || [])].flatMap(x => x.promotionalOffers)) if (p.discountSetting.discountPercentage === 0 && Date.parse(p.endDate) > t) {
      const s = [e.catalogNs?.mappings?.[0]?.pageSlug, e.offerMappings?.[0]?.pageSlug, e.productSlug].find(x => /^[a-z0-9][\w-]*(\/home)?$/i.test(x || '')), fotos = (e.keyImages || []).filter(k => /^https:/.test(k.url));
      novos.push({ id: 'epic-' + e.id, nome: /mystery game/i.test(e.title) ? 'Jogo surpresa da Epic' : e.title.replace(/[™®©]/g, '').trim(), loja: 'epic', ini: p.startDate, fim: p.endDate, hora: 1, ...(s && { url: 'https://store.epicgames.com/pt-BR/p/' + s.replace('/home', '') }), img: (fotos.find(k => k.type === 'OfferImageWide') || fotos[0])?.url });
    }
    if (novos.length) l = novos.sort((a, b) => a.ini.localeCompare(b.ini));
  } catch (e) { console.log('Epic não respondeu', e.message); }
  await grava(env.DB, 'epic', { em: t, l }); return vivos(l);
}
async function doSite(env) {
  const r = await fetch(new URL('avisos.json?t=' + Date.now(), env.SITE)); if (!r.ok) throw new Error('o site respondeu ' + r.status);
  const d = await r.json(), l = await epic(env); if (l.length) d.gratis = [...l, ...d.gratis.filter(g => g.loja !== 'epic')]; return d;
}
// o que vale para todo mundo agora, antes das escolhas de cada um
function gerais(d, t) {
  const l = [], foi = x => Date.parse(x.ini) <= t && !(Date.parse(x.fim) <= t), novo = (x, dias) => t - Date.parse(x.ini) < dias * DIA;
  for (const g of d.gratis) if (NA[g.loja] && foi(g) && !/surpresa/i.test(g.nome)) {
    if (!g.plano) l.push({ id: g.id, tipo: 'gratis', loja: g.loja, ini: g.ini, titulo: `${g.nome} tá de graça`, corpo: g.fim ? `Pegue ${NA[g.loja]} até ${ate(g.fim)}. Depois é seu pra sempre.` : `Pegue ${NA[g.loja]} enquanto dá. Depois é seu pra sempre.`, tela: 'inicio' });
    else if (novo(g, 3)) l.push({ id: g.id, tipo: 'plano', loja: g.loja, ini: g.ini, titulo: `${g.nome} entrou na assinatura`, corpo: `Já dá pra jogar com ${g.plano}.`, tela: 'inicio' });
  }
  for (const e of d.eventos) if (NA[e.loja] && foi(e) && novo(e, 2)) l.push({ id: 'e|' + e.id, tipo: 'promo', loja: e.loja, ini: e.ini, titulo: `Começou: ${e.nome}`, corpo: e.texto, tela: 'ofertas' });
  return l.sort((a, b) => Date.parse(b.ini) - Date.parse(a.ini));
}
function novidades(d, ger, prefs, t) {
  const lojas = prefs.lojas || LOJAS, tipos = prefs.tipos || TIPOS, l = ger.filter(x => lojas.includes(x.loja) && tipos.includes(x.tipo));
  if (tipos.includes('lista')) for (const [nome, alvo] of Object.entries(prefs.alvos || {})) {
    const o = (Object.hasOwn(d.precos, nome) ? d.precos[nome] : []).filter(o => lojas.includes(o[0]) && Date.parse(o[2]) > t).sort((a, b) => a[1] - b[1])[0];
    if (o && o[1] <= alvo) l.push({ id: `o|${nome}|${o[1]}`, tipo: 'lista', titulo: `${nome} por ${reais(o[1])}`, corpo: `Chegou no seu preço ${NA[o[0]]}.`, tela: 'lista' });
  }
  return l.sort((a, b) => TIPOS.indexOf(a.tipo) - TIPOS.indexOf(b.tipo));
}
function recado(l) {
  const [p, ...r] = l; if (!p) return { titulo: 'Avisos do Dropou ligados', corpo: 'Quando sair novidade, ela chega por aqui.', tela: 'inicio' };
  return { titulo: p.titulo, corpo: p.corpo + (r.length ? ` E tem mais: ${r.slice(0, 2).map(x => x.titulo).join('; ')}${r.length > 2 ? ` e outras ${r.length - 2}` : ''}.` : ''), tela: p.tela };
}
const junta = (vistos, l) => JSON.stringify([...new Set([...vistos, ...l.map(x => x.id)])].slice(-200));
function escolhas(p) {
  if (!p || typeof p !== 'object') return null; const so = (v, l) => Array.isArray(v) ? l.filter(x => v.includes(x)) : l;
  const alvos = Object.entries(p.alvos && typeof p.alvos === 'object' ? p.alvos : {}).filter(([n, v]) => n.length <= 150 && typeof v === 'number' && v > 0 && v < 1e4).slice(0, 100);
  return { lojas: so(p.lojas, LOJAS), tipos: so(p.tipos, TIPOS), alvos: Object.fromEntries(alvos) };
}

export async function rodada(env, hora = (new Date().getUTCHours() + 21) % 24) {
  if (hora < 9 || hora >= 22) return;
  await prepara(env.DB); const db = env.DB, t = Date.now(), d = await doSite(env), ger = gerais(d, t);
  // só olha os aparelhos de novo quando os preços foram relidos ou alguma coisa começou
  const sinal = d.atualizado + ' ' + ger.map(x => x.id).join(' '); let m = await le(db, 'mudou');
  if (!m || m.sinal !== sinal) await grava(db, 'mudou', m = { sinal, em: t });
  const { results } = await db.prepare('SELECT entrega, recebeu, prefs, vistos FROM inscritos WHERE olhou < ? ORDER BY tentou, olhou LIMIT 100').bind(m.em).all(); if (!results.length) return;
  const manda = [], quietos = [];
  for (const r of results) {
    const vistos = [...JSON.parse(r.vistos), r.recebeu], l = novidades(d, ger, JSON.parse(r.prefs), t).filter(x => !vistos.includes(x.id));
    if (!l.length) quietos.push(r.entrega); else if (manda.length < LOTE) manda.push({ e: r.entrega, v: junta(vistos.filter(Boolean), l), r: JSON.stringify(recado(l)) });
  }
  // uma consulta por grupo: o plano grátis também limita as consultas por rodada
  if (quietos.length) await db.prepare('UPDATE inscritos SET olhou = ? WHERE entrega IN (SELECT value FROM json_each(?))').bind(t, JSON.stringify(quietos)).run();
  if (!manda.length) return;
  // o texto entra no banco antes do toque, porque o aparelho vem buscar na hora
  await db.prepare("UPDATE inscritos SET recado = j.value ->> 'r' FROM json_each(?) j WHERE entrega = j.value ->> 'e'").bind(JSON.stringify(manda)).run();
  const passe = {}; for (const { e } of manda) passe[new URL(e).origin] ??= await cracha(env, e);
  const st = await Promise.all(manda.map(({ e }) => envia(e, passe[new URL(e).origin]))), foi = s => s >= 200 && s < 300, morto = s => s === 404 || s === 410, pega = f => JSON.stringify(manda.filter((_, i) => f(st[i])));
  await db.batch([
    db.prepare("UPDATE inscritos SET olhou = ?, tentou = ?, vistos = j.value ->> 'v' FROM json_each(?) j WHERE entrega = j.value ->> 'e'").bind(t, t, pega(foi)),
    db.prepare("DELETE FROM inscritos WHERE entrega IN (SELECT value ->> 'e' FROM json_each(?))").bind(pega(morto)),
    db.prepare("UPDATE inscritos SET tentou = ? WHERE entrega IN (SELECT value ->> 'e' FROM json_each(?))").bind(t, pega(s => !foi(s) && !morto(s))),
  ]);
  console.log(JSON.stringify({ enviados: st.filter(foi).length, falhas: st.filter(s => !foi(s)) }));
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url), casa = new URL(env.SITE).origin, cab = { 'access-control-allow-origin': casa, 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400', vary: 'origin' };
    const diz = (o, status = 200) => Response.json(o, { status, headers: cab });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cab });
    if (req.method === 'GET' && u.pathname === '/') return new Response('O servidor de avisos do Dropou está funcionando.', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    if (req.method === 'GET' && u.pathname === '/chave') { await prepara(env.DB); return diz({ chave: (await chaves(env.DB)).publica }); }
    if (req.method === 'GET' && u.pathname === '/gratis') { await prepara(env.DB); return Response.json(await epic(env), { headers: { 'access-control-allow-origin': '*', 'cache-control': 'max-age=120' } }); }
    if (req.method !== 'POST' || !['/entrar', '/sair', '/recado'].includes(u.pathname)) return diz({ erro: 'não existe' }, 404);
    if (req.headers.get('origin') !== casa) return diz({ erro: 'origem' }, 403);
    let entrega, prefs; try { const b = JSON.parse((await req.text()).slice(0, 30000)); entrega = b.entrega; prefs = escolhas(b.prefs); } catch {}
    if (typeof entrega !== 'string' || entrega.length > 2000 || !ENTREGA.test(entrega)) return diz({ erro: 'endereço de entrega' }, 400);
    await prepara(env.DB); const db = env.DB;
    if (u.pathname === '/sair') { await db.prepare('DELETE FROM inscritos WHERE entrega = ?').bind(entrega).run(); return diz({ ok: true }); }
    const ja = await db.prepare('SELECT vistos, recado FROM inscritos WHERE entrega = ?').bind(entrega).first();
    if (u.pathname === '/recado') return ja?.recado ? diz(JSON.parse(ja.recado)) : diz({ erro: 'sem recado' }, 404);
    if (ja && !prefs) return diz({ ok: true });
    // quem mexe nas escolhas está com o site aberto: o que já vale agora conta como visto
    const t = Date.now(); let l = []; try { const d = await doSite(env); l = novidades(d, gerais(d, t), prefs || {}, t); } catch (e) { console.log('sem lista do site', e.message); }
    if (ja) { await db.prepare('UPDATE inscritos SET prefs = ?, vistos = ?, olhou = ? WHERE entrega = ?').bind(JSON.stringify(prefs), junta(JSON.parse(ja.vistos), l), t, entrega).run(); return diz({ ok: true }); }
    // o primeiro aviso sai na hora: mostra que funciona e barra endereço inventado
    await db.prepare('INSERT OR IGNORE INTO inscritos (entrega, prefs, vistos, recado, olhou, tentou) VALUES (?, ?, ?, ?, ?, ?)').bind(entrega, JSON.stringify(prefs || {}), junta([], l), JSON.stringify(recado(l.slice(0, 1))), t, t).run();
    const st = await envia(entrega, await cracha(env, entrega)); if (st >= 200 && st < 300) return diz({ ok: true });
    await db.prepare('DELETE FROM inscritos WHERE entrega = ?').bind(entrega).run(); console.log('entrada recusada', st); return diz({ erro: 'entrega', st }, 502);
  },
  scheduled: (ev, env) => rodada(env),
};
