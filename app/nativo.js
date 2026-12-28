// Ponte entre a página e o celular. Só entra no app instalado, nunca no site.
import { BackgroundRunner } from '@capacitor/background-runner';
const label = 'br.com.catei.app.precos';
const site = document.querySelector('meta[name=catei-site]').content;
const N = window.CateiNativo = {
  site,
  permissao: 'prompt',
  async pedir() { try { N.permissao = (await BackgroundRunner.requestPermissions({ apis: ['notifications'] })).notifications; } catch (e) { console.warn(e); } return N.permissao === 'granted'; },
  guardar(estado) { BackgroundRunner.dispatchEvent({ label, event: 'guardar', details: { site, ...estado } }).catch(e => console.warn(e)); },
};
N.pronto = BackgroundRunner.checkPermissions().then(p => { N.permissao = p.notifications; }).catch(() => {});
