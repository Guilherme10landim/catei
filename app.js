{
const $ = i => document.getElementById(i);
const LOJAS = {
  steam: { nome: 'Steam', na: 'na Steam', busca: q => 'https://store.steampowered.com/search/?term=' + q },
  epic: { nome: 'Epic', na: 'na Epic', busca: q => 'https://store.epicgames.com/pt-BR/browse?q=' + q, gratis: 'https://store.epicgames.com/pt-BR/free-games' },
  ps: { nome: 'PlayStation', na: 'na PlayStation', busca: q => 'https://store.playstation.com/pt-br/search/' + q, gratis: 'https://www.playstation.com/pt-br/ps-plus/whats-new/' },
  xbox: { nome: 'Xbox', na: 'no Xbox', busca: q => 'https://www.xbox.com/pt-BR/search/results/games?q=' + q, gratis: 'https://www.xbox.com/pt-BR/xbox-game-pass/games' },
  nintendo: { nome: 'Nintendo', na: 'na Nintendo', busca: q => 'https://www.nintendo.com/pt-br/search/#q=' + q },
};
const PLAT = { pc: ['PC', ['steam', 'epic'], 'Steam e Epic'], ps: ['PlayStation', ['ps'], 'PS4 e PS5'], xbox: ['Xbox', ['xbox'], 'Xbox One e Series'], nintendo: ['Nintendo', ['nintendo'], 'Switch e Switch 2'] };
// Quando um programa de afiliados aprovar o app, coloque aqui a função que troca o link da loja pelo link com o seu código.
// Ex.: AFILIADO.steam = url => 'https://…' + encodeURIComponent(url). O aviso de comissão aparece sozinho.
const AFILIADO = {};
const link = (loja, nome, url) => { const u = url && url.startsWith('https://') ? url : LOJAS[loja].busca(encodeURIComponent(nome)); return AFILIADO[loja] ? AFILIADO[loja](u) : u; };

// ---------- o que fica guardado no aparelho ----------
const CH = 'catei1', NT = window.CateiNativo; // NT só existe no app instalado (pasta app/)
let G = { lojas: Object.keys(LOJAS), catados: {}, olho: {}, ordem: 'pop', ate: 0, avisoGratis: false, avisoAgenda: false, escolheu: false };
try { G = Object.assign(G, JSON.parse(localStorage.getItem(CH)) || {}); } catch (e) {}
const salvar = () => { try { localStorage.setItem(CH, JSON.stringify(G)); } catch (e) {} avisar(); };
let D = null, tela = 'inicio', vis = 40;

// ---------- ajudas ----------
const reais = v => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const agora = () => Date.now(), minha = l => G.lojas.includes(l);
const dia = d => new Date(d).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
const hora = d => { const h = new Date(d); return h.getHours() + 'h' + (h.getMinutes() ? String(h.getMinutes()).padStart(2, '0') : ''); };
const meiaNoite = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const faltam = d => Math.round((meiaNoite(d) - meiaNoite(agora())) / 864e5); // dias no calendário
const quando = (d, h) => { const n = faltam(d); return (n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n > 1 && n < 7 ? new Date(d).toLocaleDateString('pt-BR', { weekday: 'long' }) : dia(d)) + (h ? ' às ' + hora(d) : ''); };
const sem = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// sem data de fim informada, o preço vale por dois dias depois da leitura
const valida = o => (o.fim ? +new Date(o.fim) : +new Date(o.visto + 'T03:00Z') + 3 * 864e5) > agora();
const ofertas = j => j.ofertas.filter(o => valida(o) && minha(o.loja)).sort((a, b) => a.preco - b.preco);
function mk(tag, txt, cls, fn) { const e = document.createElement(tag); if (txt != null) e.textContent = txt; if (cls) e.className = cls; if (tag === 'button') e.type = 'button'; if (fn) e.onclick = fn; return e; }
const div = (cls, ...n) => { const e = mk('div', null, cls); e.append(...n.filter(x => x != null)); return e; };
function a(txt, url, cls = 'bot') { const e = mk('a', txt, cls); e.href = url; if (url[0] !== '#') { e.target = '_blank'; e.rel = 'noopener'; } return e; }
function capa(j, ...extra) {
  const c = div('capa', ...extra), cai = () => { c.classList.add('sem'); c.style.setProperty('--h', [...j.nome].reduce((h, x) => (h * 31 + x.charCodeAt(0)) % 360, 7)); c.prepend(mk('span', j.nome)); };
  if (/^https:\/\//.test(j.img || '')) { const i = new Image(); i.alt = ''; i.loading = 'lazy'; i.decoding = 'async'; i.referrerPolicy = 'no-referrer'; i.onerror = () => { i.remove(); cai(); }; i.src = j.img; c.prepend(i); } else cai();
  return c;
}
const preco = o => { const e = div('pr', mk('strong', 'R$ ' + reais(o.preco))); if (o.de) { const s = mk('s', 'R$ ' + reais(o.de)); s.setAttribute('aria-label', 'antes R$ ' + reais(o.de)); e.append(s); } return e; };
const topo = (t, sub, l) => { const e = div('topo', mk('h2', t)); if (l) e.append(a(l[0], l[1], '')); const r = [e]; if (sub) { e.style.marginBottom = '0'; const s = mk('p', sub, 'sub'); s.style.marginBottom = '14px'; r.push(s); } return r; };
const bloco = (...n) => { const s = mk('section', null, 'bloco'); s.append(...n); return s; };
const meta = document.querySelector('meta[name=link-do-app]').content;
const endereco = () => NT ? NT.site : meta || location.href.split('#')[0];
const zap = t => 'https://wa.me/?text=' + encodeURIComponent(t + '\nVi no Catei: ' + endereco());

// ---------- avisos ----------
// guarda no aparelho o que o aviso precisa saber; o que já está na tela conta como visto
function avisar() {
  if (!NT || !D) return; const vistos = D.gratis.filter(g => new Date(g.ini) <= agora()).map(g => 'g|' + g.id).concat(D.eventos.filter(e => new Date(e.ini) <= agora()).map(e => 'e|' + e.id));
  for (const n in G.olho) { const j = D.jogos.find(x => x.nome === n), o = j && ofertas(j)[0]; if (o && o.preco <= G.olho[n]) vistos.push(`o|${n}|${o.loja}|${o.preco}`); }
  NT.guardar({ lojas: G.lojas, olho: G.olho, avisoGratis: G.avisoGratis, avisoAgenda: G.avisoAgenda, vistos });
}
const caixa = (t, p, ...n) => div('caixa', mk('h3', t), mk('p', p, 'f'), ...n);
const liga = (chave, t) => mk('button', t, 'pri', async () => { if (NT.permissao !== 'granted' && !await NT.pedir()) return pinta(); G[chave] = true; salvar(); pinta(); });
function caixaNativa(chave, titulo, desligado, ligado) {
  if (!NT.site) return null;
  if (NT.permissao === 'denied') return caixa('Notificações desligadas', 'Ligue as notificações do Catei nos ajustes do celular pra receber os avisos.');
  return G[chave] && NT.permissao === 'granted' ? caixa(titulo + ' ligado', ligado, mk('button', 'Desligar', '', () => { G[chave] = false; salvar(); pinta(); })) : caixa(titulo, desligado, liga(chave, 'Ligar aviso'));
}
// no site o lembrete é um evento de calendário com alarme, que funciona até no iPhone
const temAgenda = !NT && !/claude/.test(location.hostname) && self === top;
const lembrar = id => { if (!temAgenda || !/^[\w-]+$/.test(id)) return null; const l = a('Me lembrar', `agenda/${id}.ics`); l.setAttribute('aria-label', 'Me lembrar no calendário do celular'); return l; };

// ---------- início ----------
const urlGratis = g => LOJAS[g.loja].gratis || link(g.loja, g.nome);
const abertos = () => D.gratis.filter(x => minha(x.loja) && (!x.fim || new Date(x.fim) > agora()));
function peguei(g) { const c = !!G.catados[g.id], b = mk('button', c ? 'Peguei!' : 'Já peguei', '', () => { if (c) delete G.catados[g.id]; else G.catados[g.id] = 1; salvar(); pinta(); }); b.setAttribute('aria-pressed', c); return b; }
function linha(j, sub, ...n) { const e = div('item', capa(j), div('', mk('h3', j.nome), mk('p', sub))); const b = n.filter(Boolean); if (b.length) e.append(div('fim', ...b)); return e; }
function telaInicio() {
  const n = [], g = abertos(), ja = g.filter(x => new Date(x.ini) <= agora()), dep = g.filter(x => new Date(x.ini) > agora() && !x.plano).sort((x, y) => new Date(x.ini) - new Date(y.ini)), livre = ja.filter(x => !x.plano), plano = ja.filter(x => x.plano);
  if (!G.escolheu) n.push(perguntaPlataforma(false));
  const h = livre[0], p = dep[0];
  if (h) {
    const s = mk('div'); s.id = 'hoje'; const t = div('txt', mk('h1', h.nome), mk('p', `De graça ${LOJAS[h.loja].na} até ${quando(h.fim, h.hora)}. Pegou, é seu pra sempre.`));
    const b = a('Pegar de graça', urlGratis(h), 'bot pri'); t.append(div('acoes', b, peguei(h)));
    if (p) t.append(proximo(p)); s.append(capa(h, mk('div', 'GRÁTIS HOJE', 'selo')), t); n.push(s);
  } else { n.push(div('vazio', mk('h2', 'Nenhum jogo grátis agora'), mk('p', minha('epic') ? 'A Epic costuma soltar um novo às 13h.' : 'O jogo grátis do dia sai na Epic, no PC. Marque PC nas suas plataformas pra ver.', 'f'))); if (p) n.push(proximo(p)); }
  livre.slice(1).forEach(x => n.push(linha(x, `De graça ${LOJAS[x.loja].na} até ${quando(x.fim, x.hora)}`, a('Pegar', urlGratis(x), 'bot pri'), peguei(x))));

  const c = Object.keys(G.olho).map(nome => { const j = D.jogos.find(x => x.nome === nome), o = j && ofertas(j)[0]; return o && o.preco <= G.olho[nome] ? j : null; }).filter(Boolean);
  if (c.length) n.push(bloco(...topo('Chegou no seu preço', null, ['Minha lista', '#lista']), grade(c.slice(0, 4))));
  const l = D.jogos.filter(j => ofertas(j).length);
  if (l.length) n.push(bloco(...topo('Promoções em alta', minha('steam') ? 'Os mais vendidos da Steam que estão com desconto.' : null, ['Ver todas', '#ofertas']), grade(l.slice(0, 8))));
  const b10 = l.filter(j => ofertas(j)[0].preco <= 15 && ofertas(j)[0].desc >= 75).slice(0, 4);
  if (b10.length === 4) n.push(bloco(...topo('Até R$ 15', null, null), grade(b10)));
  const ev = futuros().slice(0, 3); if (ev.length) n.push(bloco(...topo('Vem aí', null, ['Ver calendário', '#agenda']), ...ev.map(itemAgenda)));
  if (plano.length) n.push(bloco(...topo('Incluído na assinatura', 'Quem já paga o plano pega sem pagar mais nada.'), div('duas', ...plano.map(x => linha(x, `${x.plano}, até ${quando(x.fim)}`, peguei(x))))));
  $('t-inicio').replaceChildren(...n);
}
function proximo(p) { const e = div('', div('', mk('strong', /surpresa/i.test(p.nome) ? 'Próximo é surpresa' : 'Próximo: ' + p.nome), mk('p', 'Grátis ' + quando(p.ini, 1), 'f')), lembrar(p.id)); e.id = 'depois'; return e; }

// ---------- promoções ----------
function cartao(j) {
  const o = ofertas(j), m = o[0], b = mk('button', null, 'jogo', () => ficha(j)), p = preco(m); p.firstChild.after(mk('span', `-${m.desc}%`, 'desc'));
  b.append(capa(j), mk('b', j.nome), p, mk('small', LOJAS[m.loja].nome + (o.length > 1 ? ` e mais ${o.length - 1} ${o.length === 2 ? 'loja' : 'lojas'}` : ''))); return b;
}
const grade = l => div('grade', ...l.map(cartao));
function telaOfertas() {
  const q = sem($('busca').value.trim()), l = D.jogos.filter(j => ofertas(j).length && (!q || sem(j.nome).includes(q)) && (!G.ate || ofertas(j)[0].preco <= G.ate)), f = j => +new Date(ofertas(j)[0].fim || 8e15);
  const c = { desc: (x, y) => ofertas(y)[0].desc - ofertas(x)[0].desc || ofertas(x)[0].preco - ofertas(y)[0].preco, preco: (x, y) => ofertas(x)[0].preco - ofertas(y)[0].preco, fim: (x, y) => f(x) - f(y), nome: (x, y) => x.nome.localeCompare(y.nome, 'pt-BR') }[G.ordem];
  if (c) l.sort(c); $('conta').textContent = l.length ? `${l.length} ${l.length === 1 ? 'jogo' : 'jogos'} com desconto` : q ? 'Não achei esse jogo entre as promoções de agora.' : 'Nada por aqui. Aumente o preço máximo ou marque mais plataformas.';
  $('grade').replaceChildren(...l.slice(0, vis).map(cartao)); $('mais').hidden = l.length <= vis; $('mais').textContent = 'Mostrar mais';
  $('ate').replaceChildren(...[[0, 'Todos'], [15, 'Até R$ 15'], [30, 'Até R$ 30'], [60, 'Até R$ 60'], [100, 'Até R$ 100']].map(([v, t]) => { const b = mk('button', t, '', () => { G.ate = v; vis = 40; salvar(); telaOfertas(); }); b.setAttribute('aria-pressed', G.ate === v); return b; }));
}

// ---------- folha de baixo: um jogo, ou as plataformas ----------
function abre(nome, ...n) {
  const x = mk('button', '×', 'fecha', () => $('folha').close()), h = mk('h2', nome); x.setAttribute('aria-label', 'Fechar'); h.id = 'f-nome';
  $('f-corpo').replaceChildren(x, ...n.map(e => e === 'titulo' ? h : e).filter(Boolean)); if (!$('folha').open) $('folha').showModal(); $('folha').scrollTop = 0;
}
$('folha').onclick = e => { if (e.target === $('folha')) $('folha').close(); };
function ficha(j) {
  const o = ofertas(j), n = [];
  o.forEach((q, i) => {
    const t = div('', mk('strong', LOJAS[q.loja].nome)); if (i === 0 && o.length > 1 && o[1].preco > q.preco) t.append(mk('span', 'Mais barato', 'barato')); t.append(preco(q));
    const s = mk('small', [q.nota, `${q.desc}% de desconto`, q.fim && 'até ' + quando(q.fim)].filter(Boolean).join(', ') + '.'); if (!q.url) { s.append(' Preço visto em '); const l = a('reportagem', q.fonte, ''); s.append(l, ` de ${dia(q.visto + 'T12:00')}.`); }
    t.append(s); n.push(div('lj', t, a('Comprar', link(q.loja, j.nome, q.url), i ? 'bot' : 'bot pri')));
  });
  if (!o.length) n.push(mk('p', 'Sem promoção nas suas plataformas agora.', 'f'));
  const v = G.olho[j.nome], f = mk('form'), i = mk('input'), lb = mk('label', 'Quero pagar no máximo'), s = mk('button', v ? 'Mudar' : 'Guardar', 'pri'); i.id = 'alvo'; lb.htmlFor = 'alvo'; i.inputMode = 'decimal'; i.placeholder = 'R$ 50'; i.autocomplete = 'off'; if (v) i.value = 'R$ ' + reais(v); s.type = 'submit'; f.append(lb, i, s);
  f.onsubmit = e => { e.preventDefault(); const k = parseFloat(i.value.replace(/[^\d,.]/g, '').replace(/\.(?=\d{3})/g, '').replace(',', '.')); if (!(k > 0)) { i.focus(); return; } G.olho[j.nome] = k; salvar(); $('folha').close(); pinta(); if (NT && NT.site && NT.permissao !== 'granted' && NT.permissao !== 'denied') NT.pedir().then(pinta); };
  const al = div('alvo', mk('h3', v ? 'Está na sua lista' : 'Ainda tá caro?'), mk('p', NT && NT.site ? 'Diga seu preço e o Catei avisa quando chegar.' : 'Diga seu preço. Quando chegar, ele aparece no início do Catei.', 'f'), f);
  if (v) al.append(mk('button', 'Tirar da lista', 'linkao', () => { delete G.olho[j.nome]; salvar(); $('folha').close(); pinta(); }));
  n.push(al); if (o.length) n.push(a('Mandar no WhatsApp', zap(`${j.nome} por R$ ${reais(o[0].preco)} ${LOJAS[o[0].loja].na} (-${o[0].desc}%).`), 'bot larga'));
  abre(j.nome, capa(j), 'titulo', ...n);
}
const ligada = k => PLAT[k][1].every(minha);
function botoesPlat(depois) {
  return div('pf', ...Object.entries(PLAT).map(([k, [t, ls, s]]) => { const b = mk('button', t, '', () => { const on = ligada(k), novo = on ? G.lojas.filter(x => !ls.includes(x)) : [...new Set([...G.lojas, ...ls])]; if (!novo.length) return; G.lojas = novo; salvar(); depois(); }); b.append(mk('small', s)); b.dataset.k = k; b.setAttribute('aria-pressed', ligada(k)); return b; }));
}
function perguntaPlataforma(naFolha) {
  const refaz = () => { const k = document.activeElement?.dataset?.k; pinta(); if (naFolha) folhaPlat(); const b = k && document.querySelector((naFolha ? '#folha' : '#t-inicio') + ` [data-k=${k}]`); if (b) b.focus({ preventScroll: true }); };
  const c = naFolha ? div('') : div('caixa', mk('h2', 'Onde você joga?'), mk('p', 'Desmarque o que você não tem, e o Catei mostra só o que serve pra você.', 'f'));
  const ok = mk('button', 'Pronto', 'pri larga', () => { G.escolheu = true; salvar(); $('folha').close(); pinta(); scrollTo(0, 0); }); c.append(botoesPlat(refaz), ok); if (!naFolha) c.style.margin = '4px 0 24px'; return c;
}
const folhaPlat = () => abre('Onde você joga?', 'titulo', mk('p', 'Deixe marcado só o que você tem.', 'f'), perguntaPlataforma(true));
$('plataformas').onclick = folhaPlat;

// ---------- vem aí ----------
const futuros = () => [...D.eventos.filter(e => minha(e.loja) && new Date(e.ini) > agora()), ...D.gratis.filter(g => minha(g.loja) && new Date(g.ini) > agora()).map(g => ({ ...g, tipo: g.plano ? 'assina' : 'gratis', nome: g.plano ? g.nome : `${g.nome} de graça`, texto: g.plano ? `Entra no ${g.plano}.` : `Fica grátis ${LOJAS[g.loja].na} às ${hora(g.ini)}.` }))].sort((x, y) => new Date(x.ini) - new Date(y.ini));
function itemAgenda(e) {
  const d = new Date(e.ini), q = div('dia', mk('b', d.getDate()), d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''));
  const t = div('', mk('h3', e.nome), mk('p', `${LOJAS[e.loja].nome}${e.previsto ? ', data prevista' : ''}. ${e.texto}${e.fim && e.tipo !== 'gratis' ? ` Vai até ${dia(e.fim)}.` : ''}`)); const l = lembrar(e.id); if (l) t.append(div('fim', l));
  return div('item data', q, t);
}
function telaAgenda() {
  const n = [mk('h1', 'Vem aí'), mk('p', 'As lojas anunciam o dia da promoção, mas não contam antes quais jogos vão baixar. Aqui estão as datas que já dá pra marcar.', 'sub')], f = futuros(), g = f.find(e => e.tipo === 'grande');
  if (g) { const d = faltam(g.ini), l = lembrar(g.id), c = div('grande', mk('div', d === 1 ? 'É amanhã' : d ? `Faltam ${d} dias` : 'É hoje', 'falta'), mk('h2', g.nome), mk('p', `Começa ${dia(g.ini)} às ${hora(g.ini)} e vai até ${dia(g.fim)}. ${g.texto}`)); if (l) c.append(l); n.push(c); }
  if (NT) { const c = caixaNativa('avisoAgenda', 'Aviso de promoção', 'O celular avisa quando uma promoção dessas começar.', 'O celular avisa quando uma promoção dessas começar. Pode atrasar algumas horas.'); if (c) n.push(c); }
  const por = {}; f.filter(e => e !== g).forEach(e => (por[new Date(e.ini).toLocaleDateString('pt-BR', { month: 'long' })] ||= []).push(e));
  const col = Object.entries(por).map(([m, l]) => bloco(...topo(m[0].toUpperCase() + m.slice(1)), ...l.map(itemAgenda)));
  n.push(...col);
  const ac = D.eventos.filter(e => minha(e.loja) && e.fim && new Date(e.ini) <= agora() && new Date(e.fim) > agora()).sort((x, y) => new Date(x.fim) - new Date(y.fim));
  if (ac.length) n.push(bloco(...topo('Acabando', 'Promoções que estão rolando agora.'), ...ac.map(e => { const d = new Date(e.fim); return div('item data', div('dia', mk('b', d.getDate()), d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')), div('', mk('h3', e.nome), mk('p', `Último dia: ${quando(e.fim)}. ${e.texto}`))); })));
  const hj = meiaNoite(agora()), lan = D.lancamentos.filter(x => new Date(x.dia + 'T12:00') >= hj && x.em.some(e => e === 'pc' ? minha('steam') || minha('epic') : minha(e))).sort((x, y) => x.dia.localeCompare(y.dia)), N = { pc: 'PC', ps: 'PlayStation', xbox: 'Xbox', nintendo: 'Nintendo' };
  if (lan.length) n.push(bloco(...topo('Jogos novos chegando'), div('duas', ...lan.map(x => linha(x, `${dia(x.dia + 'T12:00')}, ${x.em.map(k => N[k]).join(', ')}`)))));
  if (!f.length && !lan.length) n.push(div('vazio', mk('p', 'Nenhuma data marcada pras suas plataformas.')));
  const fontes = [...new Set([...D.eventos, ...D.lancamentos].map(e => e.fonte))].slice(0, 6), p = mk('p', 'As datas podem mudar. Fontes: ', 'sub'); p.style.marginTop = '24px'; fontes.forEach((u, i) => p.append(i ? ', ' : '', a(new URL(u).hostname.replace('www.', ''), u, ''))); p.append('.'); n.push(p);
  $('t-agenda').replaceChildren(...n);
}

// ---------- minha lista ----------
function telaLista() {
  const n = [mk('h1', 'Minha lista')], k = Object.keys(G.olho);
  if (!k.length) n.push(div('vazio', mk('h2', 'Guarde um jogo que você quer'), mk('p', 'Toque num jogo em Promoções e diga quanto quer pagar. Quando chegar nesse preço, ele aparece aqui.', 'f'), a('Ver promoções', '#ofertas', 'bot pri')));
  else {
    n.push(...k.map(nome => { const j = D.jogos.find(x => x.nome === nome) || { nome, ofertas: [] }, o = ofertas(j)[0]; return { j, o, ok: !!o && o.preco <= G.olho[nome] }; }).sort((x, y) => y.ok - x.ok).map(({ j, o, ok }) => {
      const e = linha(j, ok ? `Chegou! R$ ${reais(o.preco)} ${LOJAS[o.loja].na}.` : o ? `Agora R$ ${reais(o.preco)} ${LOJAS[o.loja].na}. Você quer por R$ ${reais(G.olho[j.nome])}.` : `Sem promoção agora. Você quer por R$ ${reais(G.olho[j.nome])}.`, mk('button', ok ? 'Ver oferta' : 'Abrir', ok ? 'pri' : '', () => ficha(j))); if (ok) e.classList.add('ok'); return e;
    }));
  }
  if (NT) {
    if (!NT.site) n.push(caixa('Aviso no celular', 'Ainda não está ligado nesta versão.'));
    else if (NT.permissao === 'granted') n.push(caixa('Aviso de preço ligado', 'O celular confere os preços algumas vezes por dia, então o aviso pode atrasar.'));
    else if (NT.permissao !== 'denied') n.push(caixa('Aviso no celular', 'O Catei avisa quando um jogo da sua lista chegar no preço.', mk('button', 'Ligar aviso', 'pri', () => NT.pedir().then(pinta))));
    const c = caixaNativa('avisoGratis', 'Aviso de jogo grátis', 'O celular avisa quando sair um jogo de graça.', 'O celular avisa quando sair um jogo de graça.'); if (c) n.push(c);
  }
  const q = Object.keys(G.catados).length; if (q) n.push(caixa(q === 1 ? 'Você já pegou 1 jogo grátis' : `Você já pegou ${q} jogos grátis`, 'Continue marcando "Já peguei" no início.'));
  $('t-lista').replaceChildren(...n);
}

// ---------- navegação ----------
const T = { inicio: telaInicio, ofertas: telaOfertas, agenda: telaAgenda, lista: telaLista }, ANTIGAS = { gratis: 'inicio', olho: 'lista', novos: 'agenda' };
function pinta() {
  const p = Object.keys(PLAT).filter(ligada).map(k => PLAT[k][0]); $('plataformas').textContent = p.length === 4 ? 'Todas as plataformas' : p.length > 2 ? `${p.length} plataformas` : p.join(' e ') || 'Plataformas';
  if (!D) return; for (const k in T) $('t-' + k).hidden = k !== tela;
  document.querySelectorAll('nav a').forEach(b => b.hash === '#' + tela ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')); T[tela]();
  const q = Object.keys(G.olho).filter(n => { const j = D.jogos.find(x => x.nome === n), o = j && ofertas(j)[0]; return o && o.preco <= G.olho[n]; }).length; $('qt').hidden = !q; $('qt').textContent = q; $('qt').setAttribute('aria-label', q + ' no preço');
}
const daqui = () => { const h = location.hash.slice(1); return T[h] ? h : ANTIGAS[h]; };
addEventListener('hashchange', () => { const t = daqui(); if (t) { tela = t; pinta(); scrollTo(0, 0); } });
document.querySelectorAll('nav a, #marca').forEach(b => b.addEventListener('click', () => { if (b.hash === '#' + tela) scrollTo(0, 0); }));
$('mais').onclick = () => { vis += 40; telaOfertas(); };
$('busca').oninput = () => { vis = 40; telaOfertas(); }; if (![...$('ordem').options].some(o => o.value === G.ordem)) G.ordem = 'pop'; $('ordem').value = G.ordem; $('ordem').onchange = e => { G.ordem = e.target.value; salvar(); telaOfertas(); };
tela = daqui() || 'inicio'; pinta();

const pega = u => fetch(u).then(r => { if (!r.ok) throw 0; return r.json(); });
// no app instalado: primeiro o site, e sem internet os preços que vieram junto
(NT && NT.site ? pega(NT.site + '/dados.json').catch(() => pega('dados.json')) : pega('dados.json')).then(d => {
  D = d; D.eventos ||= []; $('carga').hidden = true; avisar();
  $('rodape').textContent = `Preços de ${quando(d.atualizado, 1)}. Steam, Xbox, Nintendo e os jogos grátis da Epic são lidos direto das lojas. Os preços da PlayStation e as ofertas pagas da Epic vêm de reportagens, com link em cada uma.${Object.keys(AFILIADO).length ? ' Alguns links pagam comissão ao Catei, sem mudar o seu preço.' : ''}`; pinta();
}).catch(e => { console.error(e); $('carga').textContent = 'Não consegui carregar as ofertas. Recarregue a página.'; });
if (NT) NT.pronto.then(pinta);
if (!NT && 'serviceWorker' in navigator && self === top && location.protocol === 'https:' && !/claude/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => {});
}
