// Atualiza dados.json com preços lidos nas páginas públicas da Steam, Xbox e Nintendo e os jogos grátis da Epic.
// PlayStation, ofertas pagas da Epic, assinaturas e lançamentos vêm de base.json, atualizado à mão com fonte.
// Uso: node coletor/coletar.mjs   (atrás de proxy: NODE_USE_ENV_PROXY=1)
import { readFile, writeFile } from 'node:fs/promises';
const aqui = new URL('.', import.meta.url), HOJE = new Date(Date.now() - 3 * 36e5).toISOString().slice(0, 10), AGORA = new Date();
const base = JSON.parse(await readFile(new URL('base.json', aqui)));
// a rodada anterior cobre a loja que falhar hoje, até a oferta vencer
const antes = await readFile(new URL('../dados.json', aqui)).then(JSON.parse).catch(() => ({ jogos: [], gratis: [] }));
const dorme = ms => new Promise(r => setTimeout(r, ms));
async function pega(url, json) {
  for (let i = 0; ; i++) try { const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; radar-de-ofertas)', 'accept-language': 'pt-BR' }, signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return json ? await r.json() : await r.text(); } catch (e) { if (i >= 2) throw e; await dorme(2000 * (i + 1)); }
}
const des = t => t.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const limpo = t => t.replace(/[™®©]/g, '').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
const ED = /\s*[-–—:]?\s*\(?((standard|digital deluxe|deluxe|ultimate|gold|complete|definitive|enhanced|reloaded|legacy|anniversary|premium|day one|cross-gen|game of the year|goty)\s+edition|edição\s+[\p{L} ]+|xbox series x\|s( & xbox one)?|xbox one( (&|e) xbox series x\|s)?|nintendo switch 2 edition|(para )?(windows|xbox)|for (windows|xbox))\)?\s*$/iu;
function parte(n) { let b = limpo(n), a; do { a = b; b = b.replace(ED, '').trim(); } while (a !== b && b); return b || limpo(n); }
const chave = n => parte(n).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const jogos = new Map();
function poe(nome, o) {
  if (!(o.preco > 0) || !(o.desc > 0)) return; const k = chave(nome), b = parte(nome); if (!k) return;
  if (!jogos.has(k)) jogos.set(k, { nome: b, ofertas: [] }); const j = jogos.get(k), c = limpo(nome); if (!o.nota && c.toLowerCase() !== j.nome.toLowerCase() && c !== b) o.nota = c;
  const i = j.ofertas.findIndex(x => x.loja === o.loja); if (i < 0) j.ofertas.push(o); else if (o.preco < j.ofertas[i].preco) j.ofertas[i] = o;
}
const feito = {}, falhou = {};
async function loja(id, f) { const t = Date.now(); try { const n = await f(); if (!n) throw new Error('veio vazio'); feito[id] = n; } catch (e) { falhou[id] = e.message; } console.log(id, feito[id] ?? 'falhou: ' + falhou[id], Math.round((Date.now() - t) / 1000) + ' s'); }

await loja('steam', async () => {
  let n = 0; for (let s = 0; s < 300; s += 100) {
    const d = await pega(`https://store.steampowered.com/search/results/?query&start=${s}&count=100&specials=1&category1=998&filter=topsellers&cc=br&l=brazilian&infinite=1`, true);
    for (const r of d.results_html.split(/<a href=/).slice(1)) {
      const adulto = (r.match(/data-ds-descids="\[([\d,]*)\]"/) || [, ''])[1].split(',').some(x => x === '3' || x === '4');
      const nome = (r.match(/class="title">([^<]+)</) || [])[1], fim = +(r.match(/data-price-final="(\d+)"/) || [])[1] / 100, desc = +(r.match(/data-discount="(\d+)"/) || [])[1], de = (r.match(/discount_original_price">R\$\s*([\d.,]+)/) || [])[1], app = (r.match(/data-ds-appid="(\d+)"/) || [])[1];
      if (adulto || !nome || !app || !/^\d+$/.test(app)) continue; n++;
      const u = `https://store.steampowered.com/app/${app}/`; poe(des(nome), { loja: 'steam', preco: fim, desc, ...(de && { de: +de.replace(/\./g, '').replace(',', '.') }), url: u, visto: HOJE, fonte: u });
    } await dorme(1500);
  } return n;
});
await loja('nintendo', async () => {
  const t = await pega('https://www.nintendo.com/pt-br/store/sales-and-deals/'), d = JSON.parse(t.match(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s)[1]), vistos = new Map();
  (function anda(o) { if (Array.isArray(o)) o.forEach(anda); else if (o && typeof o === 'object') { if (o.__typename === 'Product' && o.sku && o.name && o.prices && Object.keys(o).length > Object.keys(vistos.get(o.sku) || {}).length) vistos.set(o.sku, o); Object.values(o).forEach(anda); } })(d.props.pageProps);
  let n = 0; for (const o of vistos.values()) {
    const p = o.prices.minimum || o.prices, fim = o.eshopDetails?.discountPriceEnd; if (!p.discounted || p.currency && p.currency !== 'BRL' || /dlc|season|upgrade|bundle/i.test(JSON.stringify(o.dlcType || '')) && !/rom/i.test(o.dlcType) || fim && new Date(fim) < AGORA) continue;
    const u = `https://www.nintendo.com/pt-br/store/products/${o.urlKey}/`, s2 = /switch 2/i.test(JSON.stringify(o.platform || '') + (o.urlKey || '').replace(/-/g, ' ')); n++;
    const c = limpo(o.name); poe(o.name, { loja: 'nintendo', preco: p.finalPrice, desc: Math.round(p.percentOff || (1 - p.finalPrice / p.regularPrice) * 100), de: p.regularPrice, nota: (parte(c) !== c ? c + ', ' : '') + (s2 ? 'Switch 2' : 'Switch'), ...(fim && { fim }), url: u, visto: HOJE, fonte: u });
  } return n;
});
await loja('xbox', async () => {
  const pop = [...jogos.values()].map(j => j.nome).slice(0, 170), nomes = [...new Map([...base.jogos.map(j => j.nome), ...pop].map(n => [chave(n), n])).values()], ids = new Map(); let n = 0, erros = 0;
  const um = async nome => {
    const q = chave(nome); const d = await pega('https://displaycatalog.mp.microsoft.com/v7.0/productFamilies/Games/products?query=' + encodeURIComponent(nome) + '&market=BR&languages=pt-br&platformDependencyName=Windows.Xbox&productFamilyNames=Games&fieldsTemplate=browse&MS-CV=radar.1', true);
    for (const p of d.Products || []) {
      if (p.ProductKind && p.ProductKind !== 'Game') continue; const t = p.LocalizedProperties?.[0]?.ProductTitle; if (!t || chave(t) !== q || ids.has(p.ProductId)) continue; ids.set(p.ProductId, 1);
      let m = null; for (const s of p.DisplaySkuAvailabilities || []) for (const a of s.Availabilities || []) { const v = a.OrderManagementData?.Price, f = a.Conditions?.EndDate; if (!a.Actions?.includes('Purchase') || !v || v.CurrencyCode !== 'BRL' || !(v.ListPrice > 0) || !(v.MSRP > v.ListPrice) || new Date(f) < AGORA || a.Conditions?.StartDate && new Date(a.Conditions.StartDate) > AGORA) continue; if (a.Remediations?.length || a.AffirmationId) continue; if (!m || v.ListPrice < m.p || v.ListPrice === m.p && f < m.f) m = { p: v.ListPrice, de: v.MSRP, f }; }
      if (m) { n++; const u = `https://www.xbox.com/pt-BR/games/store/jogo/${p.ProductId}`; poe(t, { loja: 'xbox', preco: m.p, de: m.de, desc: Math.round((1 - m.p / m.de) * 100), ...(m.f && +m.f.slice(0, 4) < 2100 && { fim: m.f }), url: u, visto: HOJE, fonte: u }); }
    }
  };
  const limite = Date.now() + 5 * 6e4;
  for (let i = 0; i < nomes.length; i += 4) {
    await Promise.all(nomes.slice(i, i + 4).map(x => um(x).catch(() => erros++)));
    if (i === 4 && erros === 8) throw new Error('as 8 primeiras buscas falharam');
    if (Date.now() > limite) { console.log(`xbox: parei em ${i + 4} de ${nomes.length} por tempo`); break; }
  }
  if (erros > nomes.length / 3) throw new Error(erros + ' buscas falharam'); return n;
});
let gratis = base.gratis.filter(g => g.loja !== 'epic');
await loja('epic', async () => {
  const d = await pega('https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions?locale=pt-BR&country=BR', true), l = [];
  for (const e of d.data.Catalog.searchStore.elements) for (const p of [...(e.promotions?.promotionalOffers || []), ...(e.promotions?.upcomingPromotionalOffers || [])].flatMap(x => x.promotionalOffers)) if (p.discountSetting.discountPercentage === 0 && new Date(p.endDate) > AGORA) l.push({ id: 'epic-' + e.id, nome: /mystery game/i.test(e.title) ? 'Jogo surpresa da Epic' : limpo(e.title), loja: 'epic', ini: p.startDate, fim: p.endDate, hora: 1, fonte: 'https://store.epicgames.com/pt-BR/free-games' });
  l.sort((a, b) => a.ini.localeCompare(b.ini)); gratis = [...l, ...gratis]; return l.length;
});
if (falhou.epic) { const ja = antes.gratis.filter(g => g.loja === 'epic' && new Date(g.fim) > AGORA); gratis = ja.length ? [...ja, ...gratis] : base.gratis; }
const vale = o => o.fim ? new Date(o.fim) > AGORA : new Date(o.visto + 'T03:00:00Z').getTime() + 3 * 864e5 > AGORA;
for (const j of antes.jogos) for (const o of j.ofertas) if (falhou[o.loja] && vale(o)) poe(j.nome, { ...o });
// base.json completa o que as lojas não entregaram: sempre PlayStation e Epic paga; Steam, Xbox e Nintendo só se a leitura falhou
for (const j of base.jogos) for (const o of j.ofertas) if (new Date(o.fim) > AGORA && (o.loja === 'ps' || o.loja === 'epic' || falhou[o.loja])) poe(j.nome, { ...o });
const lista = [...jogos.values()]; if (!feito.steam && !feito.xbox && !feito.nintendo) { console.error('Nenhuma loja respondeu, dados.json não foi trocado.', falhou); process.exit(1); }
await writeFile(new URL('../dados.json', aqui), JSON.stringify({ atualizado: new Date().toISOString(), gratis, jogos: lista, lancamentos: base.lancamentos }, null, 0).replace(/\{"nome"/g, '\n{"nome"'));
const c = {}; lista.forEach(j => j.ofertas.forEach(o => c[o.loja] = (c[o.loja] || 0) + 1)); console.log(JSON.stringify({ jogos: lista.length, porLoja: c, emMaisDeUma: lista.filter(j => j.ofertas.length > 1).length, lidos: feito, falhou }));
