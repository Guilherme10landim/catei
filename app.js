{
const $ = i => document.getElementById(i);
const LOJAS = {
  steam: { nome: 'Steam', na: 'na Steam', busca: q => 'https://store.steampowered.com/search/?term=' + q },
  epic: { nome: 'Epic', na: 'na Epic', busca: q => 'https://store.epicgames.com/pt-BR/browse?q=' + q, gratis: 'https://store.epicgames.com/pt-BR/free-games' },
  ps: { nome: 'PlayStation', na: 'na PlayStation', busca: q => 'https://store.playstation.com/pt-br/search/' + q, gratis: 'https://www.playstation.com/pt-br/ps-plus/whats-new/' },
  xbox: { nome: 'Xbox', na: 'no Xbox', busca: q => 'https://www.xbox.com/pt-BR/search/results/games?q=' + q, gratis: 'https://www.xbox.com/pt-BR/xbox-game-pass/games' },
  nintendo: { nome: 'Nintendo', na: 'na Nintendo', busca: q => 'https://www.nintendo.com/pt-br/search/#q=' + q },
};
const PLAT = { pc: ['PC', ['steam', 'epic']], ps: ['PlayStation', ['ps']], xbox: ['Xbox', ['xbox']], nintendo: ['Nintendo', ['nintendo']] };
const CORACAO = 'M12 20S4 15 4 9a4.200 4.200 0 0 1 8-1.600A4.200 4.200 0 0 1 20 9c0 6-8 11-8 11z', SINO = 'M6 17V11a6 6 0 0 1 12 0v6l1.500 2h-15zM10 21.500h4', XIS = 'M6 6l12 12M18 6L6 18';
// Quando um programa de afiliados aprovar o app, coloque aqui a função que troca o link da loja pelo link com o seu código.
// Ex.: AFILIADO.steam = url => 'https://…' + encodeURIComponent(url). O aviso de comissão aparece sozinho.
const AFILIADO = {};
const link = (loja, nome, url) => { const u = url && url.startsWith('https://') ? url : LOJAS[loja].busca(encodeURIComponent(nome)); return AFILIADO[loja] ? AFILIADO[loja](u) : u; };

// ---------- o que fica guardado no aparelho ----------
const CH = 'catei1', NT = window.DropouNativo; // NT só existe no app instalado (pasta app/)
let G = { lojas: Object.keys(LOJAS), catados: {}, olho: {}, ordem: 'pop', ate: 0, avisoGratis: false, avisoAgenda: false, avLojas: Object.keys(LOJAS), avTipos: ['gratis', 'plano', 'lista', 'promo'], avEnviado: '', avNao: false, avPediu: 0, tema: 'light' };
try { G = Object.assign(G, JSON.parse(localStorage.getItem(CH)) || {}); } catch (e) {}
const salvar = () => { try { localStorage.setItem(CH, JSON.stringify(G)); } catch (e) {} avisar(); sincroniza(); };
let D = null, tela = 'inicio', vis = 40, corte = 0;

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
const icone = d => { const v = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); v.setAttribute('viewBox', '0 0 24 24'); v.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); v.append(p); return v; };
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
const zap = t => 'https://wa.me/?text=' + encodeURIComponent(t + '\nVi no Dropou: ' + endereco());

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
  if (NT.permissao === 'denied') return caixa('Notificações desligadas', 'Ligue as notificações do Dropou nos ajustes do celular pra receber os avisos.');
  return G[chave] && NT.permissao === 'granted' ? caixa(titulo + ' ligado', ligado, mk('button', 'Desligar', '', () => { G[chave] = false; salvar(); pinta(); })) : caixa(titulo, desligado, liga(chave, 'Ligar aviso'));
}
// no site o lembrete é um evento de calendário com alarme, que funciona até no iPhone
const temAgenda = !NT && !/claude/.test(location.hostname) && self === top;
const lembrar = (id, curto) => { if (!temAgenda || !/^[\w-]+$/.test(id)) return null; const l = a(curto ? null : 'Me lembrar', `agenda/${id}.ics`, 'bot leve' + (curto ? ' sino' : '')); if (curto) l.append(icone(SINO)); l.setAttribute('aria-label', 'Me lembrar no calendário do celular'); return l; };

// aviso de jogo grátis no site (Web Push); o endereço do servidor (pasta avisos/) fica no index.html
const PUSH = { url: document.querySelector('meta[name=avisos]').content.replace(/\/$/, ''), tem: false, sub: null, erro: '' };
const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
const naTela = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const escolhas = () => ({ lojas: G.avLojas, tipos: G.avTipos, alvos: G.avTipos.includes('lista') ? G.olho : {} });
const manda = (p, s, prefs) => fetch(PUSH.url + p, { method: 'POST', keepalive: true, body: JSON.stringify({ entrega: s.endpoint, prefs }) }).then(r => { if (!r.ok) throw new Error('o servidor respondeu ' + r.status); });
// conta ao servidor quando a lista ou as escolhas mudam, juntando vários toques num envio só
function sincroniza() {
  if (!PUSH.sub) return; clearTimeout(PUSH.espera);
  PUSH.espera = setTimeout(() => { const e = escolhas(), k = JSON.stringify([PUSH.sub?.endpoint, e]); if (PUSH.sub && k !== G.avEnviado) manda('/entrar', PUSH.sub, e).then(() => { G.avEnviado = k; localStorage.setItem(CH, JSON.stringify(G)); }).catch(x => console.warn(x)); }, 1200);
}
async function preparaPush(reg) {
  if (!PUSH.url || !reg.pushManager || !window.Notification) return;
  PUSH.reg = reg; PUSH.sub = await reg.pushManager.getSubscription(); PUSH.chave = (await pega(PUSH.url + '/chave')).chave; PUSH.tem = true; sincroniza(); pinta();
  if (PUSH.sub || G.avNao) return; if (Notification.permission === 'granted') return ligaPush(true);
  // liga sozinho: o navegador só deixa pedir permissão num toque, então o pedido sai no primeiro toque da tela
  if (Notification.permission !== 'default' || iphone && !naTela || agora() - G.avPediu < 7 * 864e5) return;
  const toque = e => { if (e.target.closest?.('a[target=_blank], .caixa')) return; removeEventListener('click', toque, true); if (!PUSH.sub && !G.avNao) { G.avPediu = agora(); ligaPush(true); salvar(); } };
  addEventListener('click', toque, true);
}
// o iPhone só aceita o pedido feito na hora do toque, por isso a chave já vem carregada
async function ligaPush(sozinho) {
  PUSH.erro = ''; let s;
  try { s = await PUSH.reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob(PUSH.chave.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)) }); await manda('/entrar', s, escolhas()); PUSH.sub = s; G.avNao = false; salvar(); }
  catch (e) { console.error(e); if (s) await s.unsubscribe().catch(() => {}); if (!sozinho && Notification.permission !== 'denied') PUSH.erro = 'Não deu certo agora. Tente de novo daqui a pouco.'; }
  pinta();
}
async function desligaPush() { const s = PUSH.sub; PUSH.sub = null; G.avNao = true; clearTimeout(PUSH.espera); G.avEnviado = ''; salvar(); await manda('/sair', s).catch(() => {}); await s.unsubscribe().catch(() => {}); pinta(); }
const AV_TIPOS = { gratis: 'Jogo de graça', lista: 'Preço da minha lista', plano: 'PS Plus e Game Pass', promo: 'Promoção grande' };
function caixaEscolhas() {
  const grupo = (titulo, campo, nomes) => {
    const f = div('fila'); f.setAttribute('role', 'group'); f.setAttribute('aria-label', titulo);
    for (const k in nomes) { const b = mk('button', nomes[k], '', () => { const on = G[campo].includes(k); if (on && G[campo].length === 1) return; G[campo] = on ? G[campo].filter(x => x !== k) : [...G[campo], k]; b.setAttribute('aria-pressed', !on); salvar(); }); b.setAttribute('aria-pressed', G[campo].includes(k)); f.append(b); }
    return div('grupo', mk('h4', titulo), f);
  };
  return caixa('Avisos ligados', 'Escolha o que você quer receber. Os avisos chegam das 9h às 22h.', grupo('O que avisar', 'avTipos', AV_TIPOS), grupo('De quais lojas', 'avLojas', Object.fromEntries(TODAS.map(l => [l, LOJAS[l].nome]))), mk('button', 'Desligar tudo', 'linkao', desligaPush));
}
function caixaPush() {
  if (NT || !PUSH.url) return null; const t = 'Avisos no celular';
  if (iphone && !naTela) return caixa('Avisos no iPhone', 'Abra o Dropou no Safari, toque em Compartilhar e em Adicionar à Tela de Início. Depois abra por lá e permita as notificações.');
  if (!PUSH.tem) return null;
  if (Notification.permission === 'denied') return caixa('Notificações desligadas', 'Ligue as notificações do Dropou nos ajustes do aparelho pra receber os avisos.');
  if (PUSH.sub) return caixaEscolhas();
  const b = mk('button', 'Ligar avisos', 'pri', () => { b.disabled = true; b.textContent = 'Ligando…'; ligaPush(); });
  return caixa(t, PUSH.erro || 'Jogo de graça, preço da sua lista, PS Plus, Game Pass e promoção grande, de todas as lojas. O Dropou guarda o código de entrega, suas escolhas e sua lista, sem nome nem e-mail. Desligou, apagou.', b);
}

// ---------- início ----------
const urlGratis = g => /^https:\/\/(store\.epicgames\.com|store\.steampowered\.com|www\.xbox\.com|www\.nintendo\.com)\//.test(g.url || '') ? g.url : LOJAS[g.loja].gratis || link(g.loja, g.nome);
const abertos = () => D.gratis.filter(x => minha(x.loja) && (!x.fim || new Date(x.fim) > agora()));
function peguei(g) { const c = !!G.catados[g.id], b = mk('button', c ? 'Peguei!' : 'Já peguei', 'peguei', () => { if (c) delete G.catados[g.id]; else G.catados[g.id] = 1; salvar(); pinta(); }); b.setAttribute('aria-pressed', c); return b; }
function linha(j, sub, ...n) { const t = div('', mk('h3', j.nome), mk('p', sub)), b = n.filter(Boolean); if (b.length) t.append(div('fim', ...b)); return div('item', capa(j), t); }
const acaba = d => { const m = Math.max(1, Math.round((new Date(d) - agora()) / 6e4)), h = Math.floor(m / 60); return h >= 48 ? `Grátis por mais ${Math.floor(h / 24)} dias` : h ? `Grátis por mais ${h}h${m % 60 ? ` ${m % 60}min` : ''}` : `Grátis por mais ${m} min`; };
const media = g => /epicgames\.com\//.test(g.img || '') && !g.img.includes('?') ? { ...g, img: g.img + '?resize=1&w=1280&h=720&quality=medium' } : g;
function telaInicio() {
  const n = [], g = abertos(), ja = g.filter(x => new Date(x.ini) <= agora()), dep = g.filter(x => new Date(x.ini) > agora() && !x.plano).sort((x, y) => new Date(x.ini) - new Date(y.ini)), livre = ja.filter(x => !x.plano), plano = ja.filter(x => x.plano), h = livre[0], p = dep[0];
  if (h) {
    const s = mk('div'), c = mk('div'), f = media(h), r = mk('span', h.fim ? acaba(h.fim) : 'Grátis por tempo limitado'); s.id = 'hoje'; c.id = 'clima'; if (h.fim) { r.id = 'relogio'; r.dataset.fim = h.fim; } if (/^https:/.test(f.img || '')) { const i = new Image(); i.alt = ''; i.referrerPolicy = 'no-referrer'; i.onerror = () => i.remove(); i.src = f.img; c.append(i); }
    const tg = mk('span', null, 'tag'); tg.append(r); const t = div('txt', tg, mk('h1', h.nome), mk('p', `De graça ${LOJAS[h.loja].na}. Pegou, é seu pra sempre.`), div('acoes', a('Pegar de graça', urlGratis(h), 'bot pri'), peguei(h)));
    if (p) t.append(proximo(p)); s.append(c, capa(f), t); n.push(s);
  } else { n.push(div('vazio', mk('h1', 'Nenhum jogo grátis agora'), mk('p', minha('epic') ? 'A Epic costuma soltar um novo às 13h.' : 'O jogo grátis do dia sai na Epic, no PC.', 'f'))); if (p) n.push(proximo(p)); }
  if (iphone && !naTela) { const c = caixaPush(); if (c) n.push(c); }
  const on = div('', mk('h3', 'Onde você joga?'), chipsPlat()); on.id = 'onde'; n.push(on);
  livre.slice(1).forEach(x => n.push(linha(x, `De graça ${LOJAS[x.loja].na} ${x.fim ? 'até ' + quando(x.fim, x.hora) : 'por tempo limitado'}`, a('Pegar', urlGratis(x), 'bot pri'), peguei(x))));

  const l = D.jogos.filter(j => ofertas(j).length), o1 = j => ofertas(j)[0], secao = (t, x, min = 4) => { if (x.length >= min) n.push(bloco(...topo(t, null, ['Ver todas', '#ofertas']), trilho(x.slice(0, 12)))); };
  const c = l.filter(j => G.olho[j.nome] && o1(j).preco <= G.olho[j.nome]); if (c.length) n.push(bloco(...topo('Chegou no seu preço', null, ['Minha lista', '#lista']), trilho(c)));
  secao('Em alta', l, 1);
  secao('Até R$ 15', l.filter(j => o1(j).preco <= 15 && o1(j).desc >= 70));
  secao('Acabando logo', l.filter(j => o1(j).fim && new Date(o1(j).fim) - agora() < 5 * 864e5).sort((x, y) => new Date(o1(x).fim) - new Date(o1(y).fim)));
  const ev = futuros().slice(0, 3); if (ev.length) n.push(bloco(...topo('Vem aí', null, ['Calendário', '#agenda']), ...ev.map(itemAgenda)));
  if (plano.length) n.push(bloco(...topo('Já incluído na assinatura'), div('duas', ...plano.map(x => linha(x, `${x.plano}, até ${quando(x.fim)}`, peguei(x))))));
  $('t-inicio').replaceChildren(...n);
}
setInterval(() => { const r = $('relogio'); if (!r) return; if (new Date(r.dataset.fim) <= agora()) pinta(); else r.textContent = acaba(r.dataset.fim); }, 3e4);
function proximo(p) { const e = div('', div('', mk('h3', /surpresa/i.test(p.nome) ? 'O próximo é surpresa' : 'Próximo: ' + p.nome), mk('p', 'Grátis ' + quando(p.ini, 1), 'f')), lembrar(p.id)); e.id = 'depois'; return e; }

// ---------- promoções ----------
function cartao(j) {
  const o = ofertas(j), m = o[0], b = mk('button', null, '', () => ficha(j)), p = preco(m); p.firstChild.after(mk('span', `-${m.desc}%`, 'desc')); p.querySelector('s')?.remove();
  b.append(capa(j), mk('b', j.nome), p, mk('small', LOJAS[m.loja].nome + (o.length > 1 ? ` e mais ${o.length - 1}` : '')));
  const c = mk('button', null, 'cora', () => { if (G.olho[j.nome]) delete G.olho[j.nome]; else { G.olho[j.nome] = Math.round(m.preco * 100 - 1) / 100; if (NT && NT.site && NT.permissao === 'prompt') NT.pedir(); } salvar(); c.setAttribute('aria-pressed', !!G.olho[j.nome]); conta(); });
  c.append(icone(CORACAO)); c.setAttribute('aria-label', 'Guardar ' + j.nome); c.setAttribute('aria-pressed', !!G.olho[j.nome]); return div('jogo', b, c);
}
const grade = l => div('grade', ...l.map(cartao)), trilho = l => div('trilho', ...l.map(cartao));
function telaOfertas() {
  const q = sem($('busca').value.trim()), l = D.jogos.filter(j => ofertas(j).length && (!q || sem(j.nome).includes(q)) && (!G.ate || ofertas(j)[0].preco <= G.ate) && ofertas(j)[0].desc >= corte), f = j => +new Date(ofertas(j)[0].fim || 8e15);
  const c = { desc: (x, y) => ofertas(y)[0].desc - ofertas(x)[0].desc || ofertas(x)[0].preco - ofertas(y)[0].preco, preco: (x, y) => ofertas(x)[0].preco - ofertas(y)[0].preco, fim: (x, y) => f(x) - f(y), nome: (x, y) => x.nome.localeCompare(y.nome, 'pt-BR') }[G.ordem];
  if (c) l.sort(c); $('conta').textContent = l.length ? `${l.length} ${l.length === 1 ? 'jogo' : 'jogos'} com desconto` : q ? 'Não está em promoção agora' : 'Nada com esses filtros';
  $('grade').className = l.length ? 'grade' : ''; $('plat').replaceChildren(chipsPlat());
  $('grade').replaceChildren(...l.length ? l.slice(0, vis).map(cartao) : [vazioBusca(q && $('busca').value.trim())]); $('mais').hidden = l.length <= vis; $('mais').textContent = 'Mostrar mais';
  const chip = (t, on, f) => { const b = mk('button', t, '', () => { f(); vis = 40; salvar(); telaOfertas(); }); b.setAttribute('aria-pressed', on); return b; }, x = $('ate').scrollLeft;
  $('ate').replaceChildren(...[15, 30, 60, 100].map(v => chip(`Até R$ ${v}`, G.ate === v, () => { G.ate = G.ate === v ? 0 : v; })), ...[50, 75, 90].map(v => chip(`${v}% ou mais`, corte === v, () => { corte = corte === v ? 0 : v; }))); $('ate').scrollLeft = x;
}
function vazioBusca(q) {
  if (!q) return div('vazio', mk('p', 'Tire um filtro ou escolha mais plataformas.', 'f'), mk('button', 'Limpar filtros', 'pri', () => { G.ate = corte = 0; G.lojas = Object.keys(LOJAS); salvar(); pinta(); }));
  return div('vazio', mk('h2', `Nada de "${q}" em promoção`), mk('p', 'Veja o preço normal direto na loja:', 'f'), div('nas', ...G.lojas.map(l => a(LOJAS[l].nome, LOJAS[l].busca(encodeURIComponent(q)), 'bot leve'))));
}

// ---------- folha de baixo: um jogo, ou as plataformas ----------
function abre(nome, ...n) {
  const x = mk('button', null, 'fecha', () => $('folha').close()), h = mk('h2', nome); x.append(icone(XIS)); x.setAttribute('aria-label', 'Fechar'); h.id = 'f-nome';
  $('f-corpo').replaceChildren(x, ...n.map(e => e === 'titulo' ? h : e).filter(Boolean)); if (!$('folha').open) $('folha').showModal(); $('folha').scrollTop = 0;
}
$('folha').onclick = e => { if (e.target === $('folha')) $('folha').close(); };
function ficha(j) {
  const o = ofertas(j), n = [];
  o.forEach((q, i) => {
    const nm = mk('h3', LOJAS[q.loja].nome), t = div('', nm); if (i === 0 && o.length > 1 && o[1].preco > q.preco) nm.append(mk('span', 'Mais barato', 'desc')); t.append(preco(q));
    const s = mk('small', [q.nota, q.de > q.preco ? `Você economiza R$ ${reais(q.de - q.preco)}` : `${q.desc}% de desconto`, q.fim && 'até ' + quando(q.fim)].filter(Boolean).join(', ') + '.'); if (!q.url) { s.append(' Preço visto em '); const l = a('reportagem', q.fonte, ''); s.append(l, ` de ${dia(q.visto + 'T12:00')}.`); }
    t.append(s); n.push(div('lj', t, a('Ir pra loja', link(q.loja, j.nome, q.url), i ? 'bot leve' : 'bot pri')));
  });
  if (!o.length) n.push(mk('p', 'Sem promoção nas suas plataformas agora.', 'f'));
  const v = G.olho[j.nome], f = mk('form'), i = mk('input'), lb = mk('label', 'Quero pagar no máximo'), s = mk('button', v ? 'Mudar' : 'Guardar', 'pri'); i.id = 'alvo'; lb.htmlFor = 'alvo'; i.inputMode = 'decimal'; i.placeholder = 'R$ 50'; i.autocomplete = 'off'; if (v) i.value = 'R$ ' + reais(v); s.type = 'submit'; f.append(lb, i, s);
  f.onsubmit = e => { e.preventDefault(); const k = parseFloat(i.value.replace(/[^\d,.]/g, '').replace(/\.(?=\d{3})/g, '').replace(',', '.')); if (!(k > 0)) { i.focus(); return; } G.olho[j.nome] = k; salvar(); $('folha').close(); pinta(); if (NT && NT.site && NT.permissao !== 'granted' && NT.permissao !== 'denied') NT.pedir().then(pinta); };
  const al = div('alvo', mk('h3', v ? 'Está na sua lista' : 'Quer pagar menos?'), mk('p', NT && NT.site || PUSH.sub && G.avTipos.includes('lista') ? 'Diga seu preço e o Dropou avisa quando chegar.' : 'Diga seu preço. Quando chegar, ele aparece no início do Dropou.', 'f'), f);
  if (v) al.append(mk('button', 'Tirar da lista', 'linkao', () => { delete G.olho[j.nome]; salvar(); $('folha').close(); pinta(); }));
  n.push(al); if (o.length) n.push(a('Mandar no WhatsApp', zap(`${j.nome} por R$ ${reais(o[0].preco)} ${LOJAS[o[0].loja].na} (-${o[0].desc}%).`), 'bot larga'));
  abre(j.nome, capa(j), 'titulo', ...n);
}
const TODAS = Object.keys(LOJAS), ligada = k => PLAT[k][1].every(minha);
function chipsPlat() {
  const todas = TODAS.every(minha), e = div('fila'); e.setAttribute('role', 'group'); e.setAttribute('aria-label', 'Plataformas');
  const chip = (t, k, on, f) => { const b = mk('button', t, '', () => { const x = e.scrollLeft; f(); if (!G.lojas.length) G.lojas = [...TODAS]; vis = 40; salvar(); pinta(); const v = document.querySelector(`#t-${tela} [data-k=${k}]`); if (v) { v.parentNode.scrollLeft = x; v.focus({ preventScroll: true }); } }); b.dataset.k = k; b.setAttribute('aria-pressed', on); return b; };
  e.append(chip('Todas', 'todas', todas, () => { G.lojas = [...TODAS]; }), ...Object.entries(PLAT).map(([k, [t, ls]]) => chip(t, k, !todas && ligada(k), () => { G.lojas = todas ? [...ls] : ligada(k) ? G.lojas.filter(x => !ls.includes(x)) : [...G.lojas, ...ls]; }))); return e;
}

// ---------- vem aí ----------
const futuros = () => [...D.eventos.filter(e => minha(e.loja) && new Date(e.ini) > agora()), ...D.gratis.filter(g => minha(g.loja) && new Date(g.ini) > agora()).map(g => ({ ...g, tipo: g.plano ? 'assina' : 'gratis', nome: g.plano ? g.nome : `${g.nome} de graça`, texto: g.plano ? `Entra no ${g.plano}.` : `Fica grátis ${LOJAS[g.loja].na} às ${hora(g.ini)}.` }))].sort((x, y) => new Date(x.ini) - new Date(y.ini));
function itemAgenda(e) {
  const d = new Date(e.ini), q = div('dia', mk('b', d.getDate()), d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''));
  const t = div('', mk('h3', e.nome), mk('p', `${e.tipo === 'gratis' ? '' : LOJAS[e.loja].nome}${e.previsto ? ', data prevista' : ''}${e.tipo === 'gratis' ? '' : '. '}${e.texto}${e.fim && e.tipo !== 'gratis' ? ` Vai até ${dia(e.fim)}.` : ''}`)); return div('data', q, t, lembrar(e.id, 1));
}
function telaAgenda() {
  const n = [mk('h1', 'Vem aí'), mk('p', 'As datas que as lojas já marcaram. Quais jogos vão baixar, elas só contam no dia.', 'sub'), chipsPlat()], f = futuros(), g = f.find(e => e.tipo === 'grande');
  if (g) { const d = faltam(g.ini), l = lembrar(g.id), nu = mk('div', d > 1 ? d : d ? 'Amanhã' : 'Hoje', 'num'), c = div('grande', nu, mk('h2', g.nome), mk('p', `Começa ${dia(g.ini)} às ${hora(g.ini)} e vai até ${dia(g.fim)}. ${g.texto}`)); if (d > 1) nu.append(mk('small', 'dias pra')); if (l) c.append(l); n.push(c); }
  if (NT) { const c = caixaNativa('avisoAgenda', 'Aviso de promoção', 'O celular avisa quando uma promoção dessas começar.', 'O celular avisa quando uma promoção dessas começar. Pode atrasar algumas horas.'); if (c) n.push(c); }
  const por = {}; f.filter(e => e !== g).forEach(e => (por[new Date(e.ini).toLocaleDateString('pt-BR', { month: 'long' })] ||= []).push(e));
  const col = Object.entries(por).map(([m, l]) => bloco(...topo(m[0].toUpperCase() + m.slice(1)), ...l.map(itemAgenda)));
  n.push(...col);
  const ac = D.eventos.filter(e => minha(e.loja) && e.fim && new Date(e.ini) <= agora() && new Date(e.fim) > agora()).sort((x, y) => new Date(x.fim) - new Date(y.fim));
  if (ac.length) n.push(bloco(...topo('Acabando', 'Promoções que estão rolando agora.'), ...ac.map(e => { const d = new Date(e.fim); return div('data', div('dia', mk('b', d.getDate()), d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')), div('', mk('h3', e.nome), mk('p', `Acaba ${quando(e.fim)}. ${e.texto}`))); })));
  const hj = meiaNoite(agora()), lan = D.lancamentos.filter(x => new Date(x.dia + 'T12:00') >= hj && x.em.some(e => e === 'pc' ? minha('steam') || minha('epic') : minha(e))).sort((x, y) => x.dia.localeCompare(y.dia)), N = { pc: 'PC', ps: 'PlayStation', xbox: 'Xbox', nintendo: 'Nintendo' };
  if (lan.length) n.push(bloco(...topo('Jogos novos chegando'), div('duas', ...lan.map(x => linha(x, `${dia(x.dia + 'T12:00')}, ${x.em.map(k => N[k]).join(', ')}`)))));
  if (!f.length && !lan.length) n.push(div('vazio', mk('p', 'Nenhuma data marcada pras suas plataformas.')));
  const fontes = [...new Set([...D.eventos, ...D.lancamentos].map(e => e.fonte))].slice(0, 6), p = mk('p', 'As datas podem mudar. Fontes: ', 'sub'); p.style.marginTop = '24px'; fontes.forEach((u, i) => p.append(i ? ', ' : '', a(new URL(u).hostname.replace('www.', ''), u, ''))); p.append('.'); n.push(p);
  $('t-agenda').replaceChildren(...n);
}

// ---------- minha lista ----------
function telaLista() {
  const n = [mk('h1', 'Minha lista')], k = Object.keys(G.olho), tm = PUSH.sub && G.avTipos.includes('lista') ? 'Te aviso' : 'Te mostro';
  if (!k.length) n.push(div('vazio', mk('h2', 'Guarde um jogo que você quer'), mk('p', 'Toque no coração de um jogo. Se o preço baixar, ele aparece aqui em destaque.', 'f'), a('Ver promoções', '#ofertas', 'bot pri')));
  else {
    n.push(...k.map(nome => { const j = D.jogos.find(x => x.nome === nome) || { nome, ofertas: [] }, o = ofertas(j)[0]; return { j, o, ok: !!o && o.preco <= G.olho[nome] }; }).sort((x, y) => y.ok - x.ok).map(({ j, o, ok }) => {
      const e = linha(j, ok ? `Chegou! R$ ${reais(o.preco)} ${LOJAS[o.loja].na}.` : o ? `Agora R$ ${reais(o.preco)} ${LOJAS[o.loja].na}. ${tm} se chegar a R$ ${reais(G.olho[j.nome])}.` : `Sem promoção agora. ${tm} se chegar a R$ ${reais(G.olho[j.nome])}.`, mk('button', ok ? 'Ver oferta' : 'Abrir', ok ? 'pri' : '', () => ficha(j))); if (ok) e.classList.add('ok'); return e;
    }));
  }
  if (NT) {
    if (!NT.site) n.push(caixa('Aviso no celular', 'Ainda não está ligado nesta versão.'));
    else if (NT.permissao === 'granted') n.push(caixa('Aviso de preço ligado', 'O celular confere os preços algumas vezes por dia, então o aviso pode atrasar.'));
    else if (NT.permissao !== 'denied') n.push(caixa('Aviso no celular', 'O Dropou avisa quando um jogo da sua lista chegar no preço.', mk('button', 'Ligar aviso', 'pri', () => NT.pedir().then(pinta))));
    const c = caixaNativa('avisoGratis', 'Aviso de jogo grátis', 'O celular avisa quando sair um jogo de graça em qualquer loja, ou quando um jogo entrar no PS Plus ou no Game Pass.', 'Jogo de graça em qualquer loja, e jogo novo no PS Plus e no Game Pass.'); if (c) n.push(c);
  }
  const cp = caixaPush(); if (cp) n.push(cp);
  const q = Object.keys(G.catados).length; if (q) n.push(caixa(q === 1 ? 'Você já pegou 1 jogo grátis' : `Você já pegou ${q} jogos grátis`, 'Continue marcando "Já peguei" no início.'));
  $('t-lista').replaceChildren(...n);
}

// ---------- sugestões e apoio ----------
function sugerir() {
  let tipo = 'ideia'; const f = mk('form'), fila = div('fila'), lb = mk('label', 'Sua mensagem'), t = mk('textarea'), er = mk('p', '', 'f'), s = mk('button', 'Enviar', 'pri'); f.id = 'sugestao'; t.id = 'sug'; lb.htmlFor = 'sug'; t.maxLength = 600; t.rows = 5; t.required = true; t.minLength = 5; t.placeholder = 'O que falta ou o que pode ficar melhor?'; er.setAttribute('role', 'status'); s.type = 'submit';
  fila.setAttribute('role', 'group'); fila.setAttribute('aria-label', 'Tipo'); for (const [k, n] of [['ideia', 'Tenho uma ideia'], ['problema', 'Achei um problema']]) { const b = mk('button', n, '', () => { tipo = k; [...fila.children].forEach(x => x.setAttribute('aria-pressed', x === b)); }); b.setAttribute('aria-pressed', k === tipo); fila.append(b); }
  f.append(fila, lb, t, mk('p', 'Só quem cuida do Dropou lê. Não escreva nome, telefone ou e-mail.', 'f'), er, s);
  f.onsubmit = async e => {
    e.preventDefault(); if (t.value.trim().length < 5) { er.textContent = 'Escreva um pouco mais.'; t.focus(); return; } s.disabled = true; er.textContent = '';
    try { const r = await fetch(PUSH.url + '/sugestao', { method: 'POST', body: JSON.stringify({ texto: t.value, tipo }) }); if (r.status === 429) throw 'Muita gente mandando agora. Tente de novo em um minuto.'; if (!r.ok) throw 0; abre('Recebido!', 'titulo', mk('p', 'Valeu por ajudar a melhorar o Dropou.'), mk('button', 'Fechar', 'pri', () => $('folha').close())); }
    catch (x) { s.disabled = false; er.textContent = typeof x === 'string' ? x : 'Não enviou. Veja a internet e tente de novo.'; }
  };
  abre('Mandar sugestão', 'titulo', f);
}
function apoiar() {
  const er = mk('p', '', 'f'), c = mk('textarea'), q = new Image(), b = mk('button', 'Copiar código Pix', 'pri', async () => { try { await navigator.clipboard.writeText(DOAR); } catch (e) { c.select(); document.execCommand('copy'); } b.textContent = 'Copiado!'; er.textContent = 'No app do seu banco, escolha Pix copia e cola.'; });
  c.readOnly = true; c.rows = 3; c.value = DOAR; c.setAttribute('aria-label', 'Código Pix copia e cola'); c.onfocus = () => c.select(); er.setAttribute('role', 'status'); q.src = 'pix.svg'; q.alt = 'QR code do Pix'; q.width = q.height = 200;
  abre('Apoiar com Pix', 'titulo', div('pix', mk('p', 'Escolha o valor no app do banco. É opcional e não libera nada a mais. Vai aparecer o nome da pessoa que cuida do Dropou.'), b, er, q, c, mk('p', 'Tem menos de 18 anos? Fale antes com quem cuida de você.', 'f')));
}
// doação: só no site, e só depois de rodar pix/gerar.mjs com a chave. No app, Apple e Google têm regra própria para isso.
const DOAR = document.querySelector('meta[name=doacao]')?.content || '';
{
  const b = [PUSH.url && !/claude/.test(location.hostname) && mk('button', 'Mandar sugestão', 'pri', sugerir), !NT && DOAR && mk('button', 'Apoiar com Pix', '', apoiar)].filter(Boolean);
  if (b.length) $('ajude').append(caixa('Ajude a melhorar o Dropou', b.length > 1 ? 'Conte o que falta. E se quiser, apoie com qualquer valor: é opcional e não libera nada a mais.' : 'Tem uma ideia ou achou um problema? Conta pra gente.', div('acoes', ...b)));
}

// ---------- navegação ----------
const T = { inicio: telaInicio, ofertas: telaOfertas, agenda: telaAgenda, lista: telaLista }, ANTIGAS = { gratis: 'inicio', olho: 'lista', novos: 'agenda' };
function pinta() {
  if (!D) return; for (const k in T) $('t-' + k).hidden = k !== tela;
  document.querySelectorAll('nav a').forEach(b => b.hash === '#' + tela ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')); T[tela]();
  conta();
}
function conta() { const q = Object.keys(G.olho).filter(n => { const j = D.jogos.find(x => x.nome === n), o = j && ofertas(j)[0]; return o && o.preco <= G.olho[n]; }).length; $('qt').hidden = !q; $('qt').textContent = q; $('qt').setAttribute('aria-label', q + ' no preço'); }
function tema() { const e = G.tema === 'dark'; document.documentElement.dataset.theme = G.tema; document.querySelector('meta[name=theme-color]').content = e ? '#101014' : '#ffffff'; $('tema').setAttribute('aria-label', e ? 'Usar tema claro' : 'Usar tema escuro'); }
$('tema').onclick = () => { G.tema = G.tema === 'dark' ? 'light' : 'dark'; salvar(); tema(); }; tema();
const rolou = () => document.querySelector('header').classList.toggle('rolou', scrollY > 8); addEventListener('scroll', rolou, { passive: true }); rolou();
$('lupa').addEventListener('click', () => setTimeout(() => $('busca').focus(), 60));
const daqui = () => { const h = location.hash.slice(1); return T[h] ? h : ANTIGAS[h]; };
addEventListener('hashchange', () => { const t = daqui(); if (t) { tela = t; pinta(); scrollTo(0, 0); } });
document.querySelectorAll('nav a, #marca').forEach(b => b.addEventListener('click', () => { if (b.hash === '#' + tela) scrollTo(0, 0); }));
$('mais').onclick = () => { vis += 40; telaOfertas(); };
$('busca').oninput = () => { vis = 40; telaOfertas(); }; if (![...$('ordem').options].some(o => o.value === G.ordem)) G.ordem = 'pop'; $('ordem').value = G.ordem; $('ordem').onchange = e => { G.ordem = e.target.value; salvar(); telaOfertas(); };
tela = daqui() || 'inicio'; pinta();

const pega = u => fetch(u).then(r => { if (!r.ok) throw 0; return r.json(); });
// no app instalado: primeiro o site, e sem internet os preços que vieram junto
(NT && NT.site ? pega(NT.site + '/dados.json').catch(() => pega('dados.json')) : pega('dados.json')).then(async d => {
  // o grátis da Epic vem fresco do servidor de avisos; se ele demorar, vale o da última coleta
  const e = PUSH.url && !/claude/.test(location.hostname) ? await fetch(PUSH.url + '/gratis', { signal: AbortSignal.timeout(2500) }).then(r => r.ok ? r.json() : []).catch(() => []) : [];
  if (Array.isArray(e) && e.length) d.gratis = [...e.map(x => ({ ...x, img: x.img || d.gratis.find(g => g.id === x.id)?.img })), ...d.gratis.filter(g => g.loja !== 'epic')];
  D = d; D.eventos ||= []; $('carga').hidden = true; avisar();
  $('rodape').textContent = `Preços de ${quando(d.atualizado, 1)}. Steam, Xbox, Nintendo e os jogos grátis da Epic são lidos direto das lojas. Os preços da PlayStation e as ofertas pagas da Epic vêm de reportagens, com link em cada uma.${Object.keys(AFILIADO).length ? ' Alguns links pagam comissão ao Dropou, sem mudar o seu preço.' : ''}`; pinta();
}).catch(e => { console.error(e); $('carga').textContent = 'Não consegui carregar as ofertas. Recarregue a página.'; });
if (NT) NT.pronto.then(async () => {
  if (NT.site && !G.avPediu) { G.avPediu = agora(); G.avisoGratis = G.avisoAgenda = true; salvar(); if (NT.permissao === 'prompt') await NT.pedir(); }
  pinta();
});
if (!NT && 'serviceWorker' in navigator && self === top && location.protocol === 'https:' && !/claude/.test(location.hostname)) navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(preparaPush).catch(e => console.warn(e));
}
