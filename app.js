{
const $ = i => document.getElementById(i);
const LOJAS = {
  steam: { nome: 'Steam', busca: q => 'https://store.steampowered.com/search/?term=' + q },
  epic: { nome: 'Epic', busca: q => 'https://store.epicgames.com/pt-BR/browse?q=' + q, gratis: 'https://store.epicgames.com/pt-BR/free-games' },
  ps: { nome: 'PlayStation', busca: q => 'https://store.playstation.com/pt-br/search/' + q, gratis: 'https://www.playstation.com/pt-br/ps-plus/whats-new/' },
  xbox: { nome: 'Xbox', busca: q => 'https://www.xbox.com/pt-BR/search/results/games?q=' + q, gratis: 'https://www.xbox.com/pt-BR/xbox-game-pass/games' },
  nintendo: { nome: 'Nintendo', busca: q => 'https://www.nintendo.com/pt-br/search/#q=' + q },
};
// Quando um programa de afiliados aprovar o app, coloque aqui a função que troca o link da loja pelo link com o seu código.
// Ex.: AFILIADO.steam = url => 'https://…' + encodeURIComponent(url). O aviso de comissão aparece sozinho.
const AFILIADO = {};
const link = (loja, nome, url) => { const u = url && url.startsWith('https://') ? url : LOJAS[loja].busca(encodeURIComponent(nome)); return AFILIADO[loja] ? AFILIADO[loja](u) : u; };
const CH = 'catei1';
let G = { lojas: Object.keys(LOJAS), catados: {}, olho: {}, ordem: 'pop', ate: 0, avisoGratis: false };
try { G = Object.assign(G, JSON.parse(localStorage.getItem(CH)) || {}); } catch (e) {}
const NT = window.CateiNativo; // só existe no app instalado (pasta app/)
const salvar = () => { try { localStorage.setItem(CH, JSON.stringify(G)); } catch (e) {} avisar(); };
let D = null, tela = 'gratis', vis = 60;

const reais = v => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const agora = () => Date.now();
const dia = d => new Date(d).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
const curta = d => { const [, m, x] = d.split('-'); return `${+x}/${+m}`; };
function ate(g) {
  const f = new Date(g.fim), h = f.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), hj = new Date(), am = new Date(); am.setDate(am.getDate() + 1);
  if (!g.hora) return 'até ' + dia(f);
  return (f.toDateString() === hj.toDateString() ? 'até hoje' : f.toDateString() === am.toDateString() ? 'até amanhã' : 'até ' + dia(f)) + ', ' + h;
}
const minha = l => G.lojas.includes(l);
// sem data de fim informada, o preço vale por dois dias depois da leitura
const valida = o => (o.fim ? +new Date(o.fim) : +new Date(o.visto + 'T03:00Z') + 3 * 864e5) > agora();
const ofertas = j => j.ofertas.filter(o => valida(o) && minha(o.loja)).sort((a, b) => a.preco - b.preco);
const sem = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function mk(tag, txt, cls, fn) { const e = document.createElement(tag); if (txt != null) e.textContent = txt; if (cls) e.className = cls; if (fn) e.onclick = fn; return e; }
function a(txt, url, cls = 'bot') { const e = mk('a', txt, cls); e.href = url; e.target = '_blank'; e.rel = 'noopener'; return e; }
const div = (cls, ...n) => { const e = mk('div', null, cls); e.append(...n); return e; };
const preco = v => { const e = mk('span', null, 'pr'); e.append(mk('small', 'R$'), reais(v)); return e; };
const meta = document.querySelector('meta[name=link-do-app]').content;
const endereco = () => NT ? NT.site : meta && (self !== top || /claude/.test(location.hostname)) ? meta : location.href.split('#')[0];
const zap = t => 'https://wa.me/?text=' + encodeURIComponent(t + '\nVi no Catei: ' + endereco());

// ---------- aviso no celular ----------
// guarda no aparelho o que o aviso precisa saber; o que já está na tela conta como visto
function avisar() {
  if (!NT || !D) return; const vistos = D.gratis.map(g => 'g|' + g.id).filter((_, i) => new Date(D.gratis[i].ini) <= agora());
  for (const n in G.olho) { const j = D.jogos.find(x => x.nome === n), o = j && ofertas(j)[0]; if (o && o.preco <= G.olho[n]) vistos.push(`o|${n}|${o.loja}|${o.preco}`); }
  NT.guardar({ lojas: G.lojas, olho: G.olho, avisoGratis: G.avisoGratis, vistos });
}
function caixaAviso() {
  if (!NT) return mk('p', 'No site o aviso aparece aqui, quando você abre a página.');
  if (!NT.site) return mk('p', 'O aviso no celular ainda não está ligado nesta versão.');
  const ok = NT.permissao === 'granted', nao = NT.permissao === 'denied';
  if (!ok) return div('papel', mk('h3', 'Aviso no celular'), mk('p', nao ? 'As notificações do Catei estão desligadas. Ligue nos ajustes do celular pra saber quando o preço cair.' : 'O Catei avisa quando um jogo da sua lista chegar no preço.'), ...(nao ? [] : [mk('button', 'Ligar avisos', 'am', () => NT.pedir().then(pinta))]));
  const b = mk('button', G.avisoGratis ? 'Parar de avisar jogo grátis' : 'Avisar jogo grátis também', '', () => { G.avisoGratis = !G.avisoGratis; salvar(); pinta(); });
  return div('papel', mk('h3', 'Aviso ligado'), mk('p', 'O celular confere os preços algumas vezes por dia, então o aviso pode atrasar.'), b);
}

// ---------- grátis ----------
const urlGratis = g => LOJAS[g.loja].gratis || link(g.loja, g.nome);
function marca(g) { const c = !!G.catados[g.id]; const b = mk('button', c ? 'Catado' : 'Já catei', c ? 'catou' : '', () => { if (c) delete G.catados[g.id]; else G.catados[g.id] = 1; salvar(); telaGratis(); }); b.setAttribute('aria-pressed', c); return b; }
function telaGratis() {
  const t = $('t-gratis'), n = [], g = D.gratis.filter(x => minha(x.loja) && (!x.fim || new Date(x.fim) > agora()));
  const ja = g.filter(x => new Date(x.ini) <= agora()), dep = g.filter(x => new Date(x.ini) > agora()), livre = ja.filter(x => !x.plano), plano = ja.filter(x => x.plano);
  livre.forEach((x, i) => {
    if (i) return;
    const h = mk('div'); h.id = 'hoje'; const e = mk('div'); e.append(mk('h3', x.nome), mk('p', `De graça na ${LOJAS[x.loja].nome}, ${ate(x)}. É seu pra sempre.`));
    const s = mk('div'); s.setAttribute('aria-hidden', 'true'); const p = Array.from({ length: 32 }, (_, k) => { const r = k % 2 ? 78 : 98, q = k * Math.PI / 16; return (100 + Math.cos(q) * r).toFixed(1) + ',' + (100 + Math.sin(q) * r).toFixed(1); }).join(' ');
    s.innerHTML = `<svg viewBox="0 0 200 200"><polygon points="${p}" fill="#ff3d1f"/><g transform="rotate(-9 100 100)" fill="#fff" font-family="Anton,Impact,sans-serif" text-anchor="middle"><text x="100" y="86" font-size="32">SÓ</text><text x="100" y="130" font-size="46">R$ 0</text></g></svg>`;
    const ac = div('acoes', a('Pegar na loja', urlGratis(x)), marca(x), a('Avisar a galera', zap(`${x.nome} tá de graça na ${LOJAS[x.loja].nome}, ${ate(x)}. Corre.`))); ac.lastChild.style.cssText = 'background:#fff;color:#1d0d08';
    h.append(e, s, ac); n.push(h);
  });
  if (!livre.length) n.push(div('papel', mk('p', minha('epic') ? 'Nenhum jogo grátis confirmado agora. A Epic costuma trocar às 13:00.' : 'Ligue a Epic lá em cima pra ver o jogo grátis do dia.')));
  const linha = (x, sub, bot) => { const c = mk('div', null, 'papel'); const e = mk('div'); e.append(mk('h3', x.nome), mk('p', sub)); c.append(e, bot); return c; };
  livre.slice(1).forEach(x => n.push(linha(x, LOJAS[x.loja].nome + ', ' + ate(x), marca(x))));
  if (plano.length) { n.push(mk('h2', 'Pra quem assina')); n.push(div('fila', ...plano.map(x => linha(x, `${x.plano}, ${ate(x)}${x.nota ? '. ' + x.nota : ''}`, marca(x))))); }
  if (dep.length) { n.push(mk('h2', 'Chegando')); n.push(div('fila', ...dep.map(x => linha(x, x.plano ? `${x.plano}, a partir de ${dia(x.ini)}` : `${LOJAS[x.loja].nome}, de graça a partir de ${dia(x.ini)}, ${new Date(x.ini).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`, a('Ver', urlGratis(x)))))); }
  const q = Object.keys(G.catados).length; if (q) { n.push(mk('h2', q === 1 ? 'Você já catou 1 jogo' : `Você já catou ${q} jogos`)); }
  t.replaceChildren(...n);
}

// ---------- ofertas ----------
function cartao(j) {
  const o = ofertas(j), m = o[0], b = mk('button', null, 'of', () => ficha(j)); b.append(mk('b', j.nome), mk('span', `-${m.desc}%`, 'selo'), preco(m.preco), mk('span', LOJAS[m.loja].nome + (o.length > 1 ? ` e mais ${o.length - 1}` : ''), 'l')); return b;
}
function telaOfertas() {
  const q = sem($('busca').value.trim()), l = D.jogos.filter(j => ofertas(j).length && (!q || sem(j.nome).includes(q)) && (!G.ate || ofertas(j)[0].preco <= G.ate));
  const c = { desc: (x, y) => ofertas(y)[0].desc - ofertas(x)[0].desc || ofertas(x)[0].preco - ofertas(y)[0].preco, preco: (x, y) => ofertas(x)[0].preco - ofertas(y)[0].preco, lojas: (x, y) => ofertas(y).length - ofertas(x).length || ofertas(x)[0].preco - ofertas(y)[0].preco, nome: (x, y) => x.nome.localeCompare(y.nome, 'pt-BR') }[G.ordem] || (() => 0);
  l.sort(c); $('conta').textContent = l.length ? `${l.length} ${l.length === 1 ? 'jogo' : 'jogos'} em promoção nas suas lojas` : q ? 'Esse jogo não está na nossa lista de promoções agora.' : 'Nada aqui. Ligue mais lojas ou aumente o preço máximo.';
  const mais = l.length - vis; $('grade').replaceChildren(...l.slice(0, vis).map(cartao)); $('mais').hidden = mais <= 0; $('mais').textContent = `Mostrar mais ${Math.min(mais, 60)}`;
  $('ate').replaceChildren(...[[0, 'Qualquer preço'], [10, 'Até R$ 10'], [30, 'Até R$ 30'], [80, 'Até R$ 80']].map(([v, t]) => { const b = mk('button', t, '', () => { G.ate = v; salvar(); telaOfertas(); }); b.setAttribute('aria-pressed', G.ate === v); return b; }));
}
function ficha(j) {
  const c = $('f-corpo'), o = ofertas(j), x = mk('button', '×', '', () => $('ficha').close()); x.id = 'f-fecha'; x.setAttribute('aria-label', 'Fechar'); const h = mk('h2', j.nome); h.id = 'f-nome'; const n = [h, x];
  o.forEach((q, i) => {
    const e = mk('div', null, 'lj' + (i === 0 && o.length > 1 && o[1].preco > q.preco ? ' min' : '')), t = mk('div'); t.append(mk('strong', LOJAS[q.loja].nome)); if (q.nota) t.append(mk('p', q.nota)); e.append(t, preco(q.preco));
    const p = mk('p', `${q.de ? `De R$ ${reais(q.de)}. ` : ''}${q.desc}% de desconto${q.fim ? ', até ' + dia(q.fim) : ''}. ${q.url ? 'Lido na loja' : 'Conferido'} em ${curta(q.visto)}${q.url ? '.' : ', '}`); p.style.gridColumn = '1/-1'; if (!q.url) p.append(a('fonte', q.fonte, 'f')); e.append(p, a('Ver na ' + LOJAS[q.loja].nome, link(q.loja, j.nome, q.url))); n.push(e);
  });
  if (!o.length) n.push(mk('p', 'Sem promoção confirmada nas suas lojas agora.'));
  if (o.length > 1 && new Set(o.map(q => q.nota || '')).size > 1) n.push(mk('p', 'Repare na edição: ela pode mudar de uma loja pra outra.'));
  const f = mk('form', null, 'alvo'), i = mk('input'), v = G.olho[j.nome]; i.id = 'alvo'; i.inputMode = 'decimal'; i.placeholder = 'R$'; i.setAttribute('aria-label', 'Preço alvo em reais'); if (v) i.value = reais(v);
  const s = mk('button', v ? 'Mudar alvo' : 'Ficar de olho', 'am'); f.append(mk('span', 'Quero por até'), i, s); if (v) { const r = mk('button', 'Tirar', '', () => { delete G.olho[j.nome]; salvar(); ficha(j); pinta(); }); r.type = 'button'; f.append(r); }
  f.onsubmit = e => { e.preventDefault(); const k = parseFloat(i.value.replace(/[^\d,.]/g, '').replace(/\.(?=\d{3})/g, '').replace(',', '.')); if (!(k > 0)) { i.focus(); return; } G.olho[j.nome] = k; salvar(); $('ficha').close(); pinta(); if (NT && NT.site && NT.permissao !== 'granted' && NT.permissao !== 'denied') NT.pedir().then(pinta); };
  n.push(f); if (o.length) n.push(a('Mandar no WhatsApp', zap(`${j.nome} por R$ ${reais(o[0].preco)} na ${LOJAS[o[0].loja].nome} (-${o[0].desc}%).`)));
  c.replaceChildren(...n); if (!$('ficha').open) $('ficha').showModal(); $('ficha').scrollTop = 0;
}
$('ficha').onclick = e => { if (e.target === $('ficha')) $('ficha').close(); };

// ---------- de olho ----------
function telaOlho() {
  const k = Object.keys(G.olho), n = [];
  if (!k.length) { const b = mk('button', 'Ver ofertas', 'am', () => vai('ofertas')); b.style.marginTop = '12px'; const p = div('papel', mk('h2', 'Nenhum jogo na sua lista'), mk('p', 'Abra um jogo, diga quanto quer pagar e ele aparece aqui, marcado quando chegar no preço.'), b); n.push(p); }
  else {
    n.push(mk('h2', 'De olho')); const l = k.map(nome => { const j = D.jogos.find(x => x.nome === nome) || { nome, ofertas: [] }, o = ofertas(j)[0]; return { j, o, ok: o && o.preco <= G.olho[nome] }; }).sort((x, y) => !!y.ok - !!x.ok);
    n.push(div('fila', ...l.map(({ j, o, ok }) => { const c = mk('div', null, 'papel' + (ok ? ' bateu' : '')), e = mk('div'); e.append(mk('h3', j.nome), mk('p', ok ? `Chegou! R$ ${reais(o.preco)} na ${LOJAS[o.loja].nome}. Você queria até R$ ${reais(G.olho[j.nome])}.` : o ? `R$ ${reais(o.preco)} na ${LOJAS[o.loja].nome}. Você quer até R$ ${reais(G.olho[j.nome])}.` : `Sem promoção agora. Você quer até R$ ${reais(G.olho[j.nome])}.`)); c.append(e, mk('button', 'Abrir', '', () => ficha(j))); return c; })));
  }
  const av = caixaAviso(); av.style.marginTop = '12px'; n.push(av);
  $('t-olho').replaceChildren(...n);
}
// ---------- lançamentos ----------
function telaNovos() {
  const hj = new Date(), h = `${hj.getFullYear()}-${String(hj.getMonth() + 1).padStart(2, '0')}-${String(hj.getDate()).padStart(2, '0')}`, por = {};
  D.lancamentos.filter(x => x.dia >= h && x.em.some(e => e === 'pc' ? minha('steam') || minha('epic') : minha(e))).forEach(x => (por[x.dia] = por[x.dia] || []).push(x));
  const n = [mk('h2', 'Lançamentos')], N = { pc: 'PC', ps: 'PlayStation', xbox: 'Xbox', nintendo: 'Nintendo' };
  for (const d of Object.keys(por).sort()) { const [y, m, z] = d.split('-').map(Number), e = mk('div'), dt = new Date(y, m - 1, z); e.append(mk('b', z), dt.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')); const u = mk('ul'); por[d].forEach(x => { const i = mk('li', x.nome); i.append(mk('small', x.em.map(k => N[k]).join(', '))); u.append(i); }); n.push(div('dia', e, u)); }
  if (n.length === 1) n.push(div('papel', mk('p', 'Nenhum lançamento na lista pras suas lojas.'))); else { const p = mk('p', 'As datas podem mudar. '); const l = a('Fonte', D.lancamentos[0].fonte, 'f'); l.style.color = 'inherit'; p.append(l); n.push(p); }
  $('t-novos').replaceChildren(...n);
}

const T = { gratis: telaGratis, ofertas: telaOfertas, olho: telaOlho, novos: telaNovos };
function pinta() {
  $('lojas').replaceChildren(...Object.entries(LOJAS).map(([k, l]) => { const b = mk('button', l.nome, '', () => { G.lojas = minha(k) ? G.lojas.filter(x => x !== k) : [...G.lojas, k]; salvar(); pinta(); $('lojas').children[Object.keys(LOJAS).indexOf(k)].focus({ preventScroll: true }); }); b.setAttribute('aria-pressed', minha(k)); return b; }));
  if (!D) return; for (const k in T) $('t-' + k).hidden = k !== tela; document.querySelectorAll('nav button').forEach(b => b.dataset.t === tela ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')); T[tela]();
}
function vai(t) { tela = t; if (location.hash.slice(1) !== t) try { history.replaceState(null, '', '#' + t); } catch (e) {} pinta(); scrollTo(0, 0); }
document.querySelectorAll('nav button').forEach(b => b.onclick = () => vai(b.dataset.t));
addEventListener('hashchange', () => T[location.hash.slice(1)] && vai(location.hash.slice(1)));
$('mais').onclick = () => { vis += 60; telaOfertas(); };
$('busca').oninput = () => { vis = 60; telaOfertas(); }; $('ordem').value = G.ordem; $('ordem').onchange = e => { G.ordem = e.target.value; salvar(); telaOfertas(); };
if (T[location.hash.slice(1)]) tela = location.hash.slice(1);
pinta();
const pega = u => fetch(u).then(r => { if (!r.ok) throw 0; return r.json(); });
// no app instalado: primeiro o site, e sem internet os preços que vieram junto
(NT && NT.site ? pega(NT.site + '/dados.json').catch(() => pega('dados.json')) : pega('dados.json')).then(d => {
  D = d; $('carga').hidden = true; avisar();
  const pd = new Date(d.atualizado); $('rodape').textContent = `Atualizado em ${pd.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}, ${pd.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}. Steam, Xbox e Nintendo são lidas direto da loja, e a Epic só nos jogos grátis. PlayStation e as ofertas pagas da Epic vêm de reportagens, com o dia e a fonte em cada uma. Oferta vencida some sozinha.${Object.keys(AFILIADO).length ? ' Alguns links pagam comissão ao Catei, sem mudar o seu preço.' : ''}`; pinta();
}).catch(() => { $('carga').textContent = 'Não consegui carregar as ofertas. Recarregue a página.'; });
if (NT) NT.pronto.then(pinta);
if (!NT && 'serviceWorker' in navigator && self === top && location.protocol === 'https:' && !/claude/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => {});
}
