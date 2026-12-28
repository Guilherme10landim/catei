// Roda no celular com o app fechado. Lê os preços do site, compara com a lista guardada no aparelho e avisa.
// Nada sobre a pessoa sai do aparelho: a única chamada é a leitura de dados.json.
const ler = k => { const r = CapacitorKV.get(k), v = r && typeof r === 'object' ? r.value : r; try { return JSON.parse(v) || {}; } catch (e) { return {}; } };
const gravar = (k, v) => CapacitorKV.set(k, JSON.stringify(v));
const reais = v => 'R$ ' + v.toFixed(2).replace('.', ',');
const LOJA = { steam: 'Steam', epic: 'Epic', ps: 'PlayStation', xbox: 'Xbox', nintendo: 'Nintendo' };
// o número identifica o aviso no sistema; o mesmo assunto gera sempre o mesmo número
const numero = t => { let h = 7; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return Math.abs(h % 2000000000) + 1; };

function novidades(d, e, avisados, agora) {
  const s = [], minha = l => e.lojas.includes(l);
  const valida = o => (o.fim ? +new Date(o.fim) : +new Date(o.visto + 'T03:00:00Z') + 3 * 864e5) > agora;
  for (const nome of Object.keys(e.olho || {})) {
    const j = d.jogos.find(x => x.nome === nome); if (!j) continue;
    const o = j.ofertas.filter(x => minha(x.loja) && valida(x)).sort((a, b) => a.preco - b.preco)[0];
    if (o && o.preco <= e.olho[nome]) s.push({ k: `o|${nome}|${o.loja}|${o.preco}`, title: `${nome} por ${reais(o.preco)}`, body: `Na ${LOJA[o.loja]}. Você queria até ${reais(e.olho[nome])}.` });
  }
  if (e.avisoGratis) for (const g of d.gratis)
    if (minha(g.loja) && !/surpresa/i.test(g.nome) && +new Date(g.ini) <= agora && (!g.fim || +new Date(g.fim) > agora) && (!g.plano || agora - new Date(g.ini) < 3 * 864e5)) s.push(g.plano ? { k: 'g|' + g.id, title: `${g.nome} entrou na assinatura`, body: `Já dá pra jogar com ${g.plano}.` } : { k: 'g|' + g.id, title: `${g.nome} de graça`, body: `${LOJA[g.loja]}, por tempo limitado.` });
  // promoção que começou nas últimas 48 horas
  if (e.avisoAgenda) for (const v of d.eventos || [])
    if (minha(v.loja) && !v.previsto && +new Date(v.ini) <= agora && agora - new Date(v.ini) < 2 * 864e5 && (!v.fim || +new Date(v.fim) > agora)) s.push({ k: 'e|' + v.id, title: `Começou: ${v.nome}`, body: v.texto });
  return s.filter(x => !avisados[x.k]);
}

addEventListener('guardar', (resolve, reject, a) => {
  try {
    gravar('estado', { site: a.site, lojas: a.lojas, olho: a.olho, avisoGratis: a.avisoGratis, avisoAgenda: a.avisoAgenda });
    const v = ler('avisados'), t = Date.now(); (a.vistos || []).forEach(k => { v[k] = t; }); gravar('avisados', v);
    resolve();
  } catch (e) { reject(e); }
});

addEventListener('verPrecos', async (resolve, reject) => {
  try {
    const e = ler('estado');
    if (!e.site || !(e.avisoGratis || e.avisoAgenda || Object.keys(e.olho || {}).length)) return resolve();
    const r = await fetch(e.site + '/dados.json'); if (!r.ok) throw new Error('site respondeu ' + r.status);
    const d = await r.json(), t = Date.now(), v = ler('avisados');
    for (const k in v) if (t - v[k] > 30 * 864e5) delete v[k];
    const n = novidades(d, e, v, t).slice(0, 5);
    if (n.length) { CapacitorNotifications.schedule(n.map(x => ({ id: numero(x.k), title: x.title, body: x.body, autoCancel: true, smallIcon: 'ic_aviso' }))); n.forEach(x => { v[x.k] = t; }); }
    gravar('avisados', v); resolve();
  } catch (e) { reject(e); }
});
