// Avisa no celular quando sai um jogo de graça (Web Push).
// Guarda só o endereço de entrega que o navegador cria. O aviso vai sem conteúdo: quem monta o texto é o sw.js, no aparelho.
const LOTE = 40; // o plano grátis da Cloudflare deixa 50 pedidos por rodada
const ENTREGA = /^https:\/\/([\w-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)\//;
const ALG = { name: 'ECDSA', namedCurve: 'P-256' };
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const txt = o => b64(new TextEncoder().encode(JSON.stringify(o)));

const tabelas = db => db.batch([
  db.prepare('CREATE TABLE IF NOT EXISTS estado (chave TEXT PRIMARY KEY, valor TEXT NOT NULL)'),
  db.prepare("CREATE TABLE IF NOT EXISTS inscritos (entrega TEXT PRIMARY KEY, recebeu TEXT NOT NULL DEFAULT '', tentou INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID"),
]);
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
    const r = await fetch(entrega, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(10000), headers: { TTL: '43200', Urgency: 'high', Topic: 'gratis', Authorization: autorizacao } });
    await r.body?.cancel(); return r.status;
  } catch { return 0; }
}

async function gratisDeHoje(env) {
  const r = await fetch(new URL('gratis.json?t=' + Date.now(), env.SITE)); if (!r.ok) throw new Error('o site respondeu ' + r.status);
  const t = Date.now(), l = (await r.json()).filter(g => !g.plano && !/surpresa/i.test(g.nome) && Date.parse(g.ini) <= t && Date.parse(g.fim) > t);
  return l.sort((a, b) => Date.parse(b.ini) - Date.parse(a.ini))[0];
}

export async function rodada(env, hora = (new Date().getUTCHours() + 21) % 24) {
  await tabelas(env.DB);
  const g = await gratisDeHoje(env); let c = await le(env.DB, 'campanha');
  // só vale jogo que começou depois do último avisado: quando um acaba, o anterior não volta como novidade
  if (g && (!c || Date.parse(g.ini) > Date.parse(c.ini))) await grava(env.DB, 'campanha', c = { id: g.id, ini: g.ini, fim: g.fim });
  if (!c || Date.parse(c.fim) <= Date.now() || hora < 9 || hora >= 22) return;
  const { results } = await env.DB.prepare('SELECT entrega FROM inscritos WHERE recebeu <> ? ORDER BY tentou LIMIT ?').bind(c.id, LOTE).all(); if (!results.length) return;
  const passe = {}; for (const { entrega } of results) passe[new URL(entrega).origin] ??= await cracha(env, entrega);
  const st = await Promise.all(results.map(({ entrega }) => envia(entrega, passe[new URL(entrega).origin])));
  await env.DB.batch(results.map(({ entrega }, i) => st[i] >= 200 && st[i] < 300 ? env.DB.prepare('UPDATE inscritos SET recebeu = ?, tentou = ? WHERE entrega = ?').bind(c.id, Date.now(), entrega)
    : st[i] === 404 || st[i] === 410 ? env.DB.prepare('DELETE FROM inscritos WHERE entrega = ?').bind(entrega)
    : env.DB.prepare('UPDATE inscritos SET tentou = ? WHERE entrega = ?').bind(Date.now(), entrega)));
  console.log(JSON.stringify({ jogo: c.id, enviados: st.filter(s => s >= 200 && s < 300).length, falhas: st.filter(s => !(s >= 200 && s < 300)) }));
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url), casa = new URL(env.SITE).origin, cab = { 'access-control-allow-origin': casa, 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400', vary: 'origin' };
    const diz = (o, status = 200) => Response.json(o, { status, headers: cab });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cab });
    if (req.method === 'GET' && u.pathname === '/') return new Response('O servidor de avisos do Dropou está funcionando.', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    if (req.method === 'GET' && u.pathname === '/chave') { await tabelas(env.DB); return diz({ chave: (await chaves(env.DB)).publica }); }
    if (req.method !== 'POST' || !['/entrar', '/sair'].includes(u.pathname)) return diz({ erro: 'não existe' }, 404);
    if (req.headers.get('origin') !== casa) return diz({ erro: 'origem' }, 403);
    let entrega; try { entrega = JSON.parse((await req.text()).slice(0, 4000)).entrega; } catch {}
    if (typeof entrega !== 'string' || entrega.length > 2000 || !ENTREGA.test(entrega)) return diz({ erro: 'endereço de entrega' }, 400);
    await tabelas(env.DB);
    if (u.pathname === '/sair') { await env.DB.prepare('DELETE FROM inscritos WHERE entrega = ?').bind(entrega).run(); return diz({ ok: true }); }
    if (await env.DB.prepare('SELECT 1 FROM inscritos WHERE entrega = ?').bind(entrega).first()) return diz({ ok: true });
    // o primeiro aviso sai na hora: mostra que funciona e barra endereço inventado
    const st = await envia(entrega, await cracha(env, entrega)); if (!(st >= 200 && st < 300)) { console.log('entrada recusada', st); return diz({ erro: 'entrega', st }, 502); }
    const c = await le(env.DB, 'campanha');
    await env.DB.prepare('INSERT OR IGNORE INTO inscritos VALUES (?, ?, ?)').bind(entrega, c ? c.id : '', Date.now()).run();
    return diz({ ok: true });
  },
  scheduled: (ev, env) => rodada(env),
};
