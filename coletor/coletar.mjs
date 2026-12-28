// Atualiza dados.json com preços lidos nas páginas públicas da Steam, Xbox e Nintendo e os jogos grátis da Epic.
// PlayStation, ofertas pagas da Epic, assinaturas e lançamentos vêm de base.json, atualizado à mão com fonte.
// Uso: node coletor/coletar.mjs   (atrás de proxy: NODE_USE_ENV_PROXY=1)
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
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
const capas = {}; // chave do jogo -> imagem por loja; a página mostra a primeira que existir
const capa = (nome, id, url) => { const k = chave(nome); if (url && k) (capas[k] ||= {})[id] ||= url; };
const apps = new Map();
function poe(nome, o) {
  if (!(o.preco > 0) || !(o.desc > 0)) return; const k = chave(nome), b = parte(nome); if (!k) return;
  if (!jogos.has(k)) jogos.set(k, { nome: b, ofertas: [] }); const j = jogos.get(k), c = limpo(nome); if (!o.nota && c.toLowerCase() !== j.nome.toLowerCase() && c !== b) o.nota = c;
  const i = j.ofertas.findIndex(x => x.loja === o.loja); if (i < 0) j.ofertas.push(o); else if (o.preco < j.ofertas[i].preco) j.ofertas[i] = o;
}
// jogo pago que está saindo por zero, para ficar com a pessoa
const zerados = [];
const zera = (id, nome, loja, url, fim) => { const v = antes.gratis.find(g => g.id.startsWith(`${loja}-${id}-`)); zerados.push({ id: v?.id || `${loja}-${id}-${HOJE.replace(/-/g, '')}`, nome: limpo(nome), loja, url, ini: v?.ini || AGORA.toISOString(), ...(fim && { fim, hora: 1 }), fonte: url }); };
// a Steam escreve o fim no horário de Los Angeles, para quem não está logado
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
function fimSteam(t) {
  const m = t.match(/game_purchase_discount_quantity[^>]*>[^<]*?(\d{1,2})\/(\p{L}{3})\.?(?:\/(\d{4}))? às (\d{1,2}):(\d{2})/u); if (!m || !MES.includes(m[2].toLowerCase())) return;
  const bruto = Date.UTC(+(m[3] || HOJE.slice(0, 4)), MES.indexOf(m[2].toLowerCase()), +m[1], +m[4], +m[5]), la = new Date(new Date(bruto).toLocaleString('en-US', { timeZone: 'America/Los_Angeles' }) + ' UTC');
  const d = new Date(2 * bruto - la); if (d > AGORA) return d.toISOString();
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
      const u = `https://store.steampowered.com/app/${app}/`; apps.set(chave(des(nome)), app); capa(des(nome), 'pequena', (r.match(/<img src="(https:\/\/[^"]+)"/) || [])[1]); poe(des(nome), { loja: 'steam', preco: fim, desc, ...(de && { de: +de.replace(/\./g, '').replace(',', '.') }), url: u, visto: HOJE, fonte: u });
    } await dorme(1500);
  } return n;
});
await loja('steamGratis', async () => {
  const d = await pega('https://store.steampowered.com/search/results/?query&start=0&count=50&specials=1&maxprice=free&category1=998&cc=br&l=brazilian&infinite=1', true);
  for (const r of d.results_html.split(/<a href=/).slice(1)) {
    const app = (r.match(/data-ds-appid="(\d+)"/) || [])[1], nome = (r.match(/class="title">([^<]+)</) || [])[1], adulto = (r.match(/data-ds-descids="\[([\d,]*)\]"/) || [, ''])[1].split(',').some(x => x === '3' || x === '4');
    if (!app || !nome || adulto || !/data-discount="100"/.test(r)) continue; const u = `https://store.steampowered.com/app/${app}/`; apps.set(chave(des(nome)), app);
    zera(app, des(nome), 'steam', u, fimSteam(await pega(u + '?cc=br&l=brazilian').catch(() => '')));
  } return typeof d.results_html === 'string' && 1;
});
await loja('nintendo', async () => {
  const t = await pega('https://www.nintendo.com/pt-br/store/sales-and-deals/'), d = JSON.parse(t.match(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s)[1]), vistos = new Map();
  (function anda(o) { if (Array.isArray(o)) o.forEach(anda); else if (o && typeof o === 'object') { if (o.__typename === 'Product' && o.sku && o.name && o.prices && Object.keys(o).length > Object.keys(vistos.get(o.sku) || {}).length) vistos.set(o.sku, o); Object.values(o).forEach(anda); } })(d.props.pageProps);
  let n = 0; for (const o of vistos.values()) {
    const p = o.prices.minimum || o.prices, fim = o.eshopDetails?.discountPriceEnd; if (!p.discounted || p.currency && p.currency !== 'BRL' || /dlc|season|upgrade|bundle/i.test(JSON.stringify(o.dlcType || '')) && !/rom/i.test(o.dlcType) || fim && new Date(fim) < AGORA) continue;
    const u = `https://www.nintendo.com/pt-br/store/products/${o.urlKey}/`, s2 = /switch 2/i.test(JSON.stringify(o.platform || '') + (o.urlKey || '').replace(/-/g, ' ')); n++;
    if (p.finalPrice === 0 && p.regularPrice > 0) zera(o.sku, o.name, 'nintendo', u, fim);
    const c = limpo(o.name), im = o.productImage?.publicId; if (im && /^[\w./-]+$/.test(im)) capa(o.name, 'nintendo', `https://assets.nintendo.com/image/upload/f_auto,q_auto,w_640/${im}`); poe(o.name, { loja: 'nintendo', preco: p.finalPrice, desc: Math.round(p.percentOff || (1 - p.finalPrice / p.regularPrice) * 100), de: p.regularPrice, nota: (parte(c) !== c ? c + ', ' : '') + (s2 ? 'Switch 2' : 'Switch'), ...(fim && { fim }), url: u, visto: HOJE, fonte: u });
  } return n;
});
await loja('xbox', async () => {
  const pop = [...jogos.values()].map(j => j.nome).slice(0, 170), nomes = [...new Map([...base.jogos.map(j => j.nome), ...pop].map(n => [chave(n), n])).values()], ids = new Map(); let n = 0, erros = 0;
  const um = async nome => {
    const q = chave(nome); const d = await pega('https://displaycatalog.mp.microsoft.com/v7.0/productFamilies/Games/products?query=' + encodeURIComponent(nome) + '&market=BR&languages=pt-br&platformDependencyName=Windows.Xbox&productFamilyNames=Games&fieldsTemplate=browse&MS-CV=radar.1', true);
    for (const p of d.Products || []) {
      if (p.ProductKind && p.ProductKind !== 'Game') continue; const t = p.LocalizedProperties?.[0]?.ProductTitle; if (!t || chave(t) !== q || ids.has(p.ProductId)) continue; ids.set(p.ProductId, 1);
      const fotos = p.LocalizedProperties[0].Images || [], foto = fotos.find(i => i.ImagePurpose === 'Tile' && i.Width === 620 && i.Height === 300) || fotos.find(i => i.ImagePurpose === 'TitledHeroArt'); if (foto) capa(t, 'xbox', 'https:' + foto.Uri.replace(/^https?:/, '') + '?w=620');
      if (p.DisplaySkuAvailabilities?.some(s => s.Sku?.Properties?.IsTrial !== true && s.Availabilities?.some(a => { const v = a.OrderManagementData?.Price, c = a.Conditions || {}; return a.Actions?.includes('Purchase') && v?.CurrencyCode === 'BRL' && v.ListPrice === 0 && v.MSRP > 0 && !a.Remediations?.length && !a.AffirmationId && new Date(c.StartDate || 0) <= AGORA && new Date(c.EndDate) > AGORA && new Date(c.EndDate) - AGORA < 60 * 864e5; }))) zera(p.ProductId, t, 'xbox', `https://www.xbox.com/pt-BR/games/store/jogo/${p.ProductId}`);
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
  for (const e of d.data.Catalog.searchStore.elements) for (const p of [...(e.promotions?.promotionalOffers || []), ...(e.promotions?.upcomingPromotionalOffers || [])].flatMap(x => x.promotionalOffers)) if (p.discountSetting.discountPercentage === 0 && new Date(p.endDate) > AGORA) l.push({ img: (e.keyImages || []).filter(k => /^https:/.test(k.url)).sort((a, b) => (b.type === 'OfferImageWide') - (a.type === 'OfferImageWide'))[0]?.url, id: 'epic-' + e.id, nome: /mystery game/i.test(e.title) ? 'Jogo surpresa da Epic' : limpo(e.title), loja: 'epic', url: [e.catalogNs?.mappings?.[0]?.pageSlug, e.offerMappings?.[0]?.pageSlug, e.productSlug].filter(x => /^[a-z0-9][\w-]*(\/home)?$/i.test(x || '')).map(x => 'https://store.epicgames.com/pt-BR/p/' + x.replace('/home', ''))[0], ini: p.startDate, fim: p.endDate, hora: 1, fonte: 'https://store.epicgames.com/pt-BR/free-games' });
  l.sort((a, b) => a.ini.localeCompare(b.ini)); gratis = [...l, ...gratis]; return l.length;
});
if (falhou.epic) { const ja = antes.gratis.filter(g => g.loja === 'epic' && new Date(g.fim) > AGORA); gratis = ja.length ? [...ja, ...gratis] : base.gratis; }
// se a leitura da loja falhou, o grátis da rodada anterior continua até vencer
const leu = { steam: feito.steamGratis, xbox: feito.xbox, nintendo: feito.nintendo }; delete falhou.steamGratis; delete feito.steamGratis;
gratis = [...gratis.filter(g => g.loja === 'epic'), ...zerados, ...antes.gratis.filter(g => g.id.startsWith(g.loja + '-') && g.loja in leu && !leu[g.loja] && new Date(g.fim) > AGORA), ...gratis.filter(g => g.loja !== 'epic')];
const vale = o => o.fim ? new Date(o.fim) > AGORA : new Date(o.visto + 'T03:00:00Z').getTime() + 3 * 864e5 > AGORA;
for (const j of antes.jogos) for (const o of j.ofertas) if (falhou[o.loja] && vale(o)) poe(j.nome, { ...o });
// base.json completa o que as lojas não entregaram: sempre PlayStation e Epic paga; Steam, Xbox e Nintendo só se a leitura falhou
for (const j of base.jogos) for (const o of j.ofertas) if (new Date(o.fim) > AGORA && (o.loja === 'ps' || o.loja === 'epic' || falhou[o.loja])) poe(j.nome, { ...o });
const lista = [...jogos.values()]; if (!feito.steam && !feito.xbox && !feito.nintendo) { console.error('Nenhuma loja respondeu, dados.json não foi trocado.', falhou); process.exit(1); }

// ---------- capas ----------
// A Steam só entrega a capa grande jogo a jogo, então as já conhecidas são reaproveitadas da rodada anterior.
const conhecidas = new Map(); for (const j of [...antes.jogos, ...antes.gratis, ...(antes.lancamentos || [])]) if (j.img && !/capsule/.test(j.img)) conhecidas.set(chave(j.nome), j.img);
let pedidos = 0;
async function capaSteam(nome) {
  const k = chave(nome); if (conhecidas.has(k)) return conhecidas.get(k); if (pedidos >= 150) return; pedidos++;
  try {
    let app = apps.get(k); if (!app) app = (await (await fetch(`https://store.steampowered.com/api/storesearch/?cc=br&l=brazilian&term=${encodeURIComponent(nome)}`, { signal: AbortSignal.timeout(10000) })).json()).items?.find(i => chave(i.name) === k)?.id;
    if (!app) return; const d = await (await fetch(`https://store.steampowered.com/api/appdetails?appids=${app}&filters=basic`, { signal: AbortSignal.timeout(10000) })).json(), u = d?.[app]?.data?.header_image;
    if (/^https:/.test(u)) { conhecidas.set(k, u); return u; }
  } catch (e) { pedidos += 10; } // loja reclamando: desiste logo e tenta na próxima rodada
}
const semCapa = [...lista, ...gratis, ...base.lancamentos].filter(j => !j.img);
for (let i = 0; i < semCapa.length; i += 4) await Promise.all(semCapa.slice(i, i + 4).map(async j => { const c = capas[chave(j.nome)] || {}; j.img = await capaSteam(j.nome) || c.xbox || c.nintendo || c.pequena; if (!j.img) delete j.img; }));
console.log('capas', lista.filter(j => j.img).length, 'de', lista.length, 'pedidos', pedidos);

// ---------- agenda ----------
// um arquivo de calendário por evento, com alarme: é o lembrete de quem usa o site no iPhone
const eventos = base.eventos.filter(e => new Date(e.fim || e.ini) > AGORA);
const ESC = t => t.replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n'), ics = d => new Date(d).toISOString().replace(/[-:]|\.\d+/g, '');
const pasta = new URL('../agenda/', aqui); await rm(pasta, { recursive: true, force: true }); await mkdir(pasta);
const NOMES = { steam: 'Steam', epic: 'Epic', ps: 'PlayStation', xbox: 'Xbox', nintendo: 'Nintendo' };
const futuros = [...eventos.filter(e => new Date(e.ini) > AGORA).map(e => ({ id: e.id, nome: e.nome, ini: e.ini, texto: e.texto })), ...gratis.filter(g => new Date(g.ini) > AGORA).map(g => ({ id: g.id, nome: g.nome + (g.plano ? ` no ${g.plano}` : ` de graça na ${NOMES[g.loja]}`), ini: g.ini, texto: 'Abra o Dropou pra pegar.' }))];
for (const e of futuros) if (/^[\w-]+$/.test(e.id)) {
  const linhas = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Dropou//PT-BR', 'BEGIN:VEVENT', `UID:${e.id}@dropou`, `DTSTAMP:${ics(AGORA)}`, `DTSTART:${ics(e.ini)}`, 'DURATION:PT30M', `SUMMARY:${ESC(e.nome)}`, `DESCRIPTION:${ESC(e.texto)}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${ESC(e.nome)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'];
  await writeFile(new URL(e.id + '.ics', pasta), linhas.map(l => { const p = []; let a = ''; for (const c of l) { if (Buffer.byteLength(a + c) > 73) { p.push(a); a = ' '; } a += c; } return [...p, a].join('\r\n'); }).join('\r\n') + '\r\n');
}
await writeFile(new URL('../dados.json', aqui), JSON.stringify({ atualizado: new Date().toISOString(), gratis, eventos, jogos: lista, lancamentos: base.lancamentos }, null, 0).replace(/\{"nome"/g, '\n{"nome"'));
const c = {}; lista.forEach(j => j.ofertas.forEach(o => c[o.loja] = (c[o.loja] || 0) + 1)); console.log(JSON.stringify({ jogos: lista.length, porLoja: c, emMaisDeUma: lista.filter(j => j.ofertas.length > 1).length, lidos: feito, falhou }));
// o que o servidor de avisos lê
const ate = o => o.fim || new Date(new Date(o.visto + 'T03:00:00Z').getTime() + 3 * 864e5).toISOString();
await writeFile(new URL('../avisos.json', aqui), JSON.stringify({
  atualizado: new Date().toISOString(), gratis: gratis.map(({ id, nome, loja, plano, ini, fim }) => ({ id, nome, loja, plano, ini, fim })),
  eventos: eventos.filter(e => e.tipo === 'grande' && !e.previsto).map(({ id, nome, loja, ini, fim, texto }) => ({ id, nome, loja, ini, fim, texto })),
  precos: Object.fromEntries(lista.map(j => [j.nome, j.ofertas.map(o => [o.loja, o.preco, ate(o)])])),
}));
// reserva do sw.js, para quando o servidor de avisos não responder
await writeFile(new URL('../gratis.json', aqui), JSON.stringify(gratis.map(({ id, nome, loja, plano, url, ini, fim }) => ({ id, nome, loja, plano, url, ini, fim }))));
