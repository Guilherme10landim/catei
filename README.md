# Dropou

Radar de jogo grátis e promoção na Steam, Epic, PlayStation, Xbox e Nintendo, em reais. Site estático, sem servidor, cadastro ou rastreio.

- `dados.json`: ofertas, jogos grátis e lançamentos. Gerado por `coletor/coletar.mjs`, que lê Steam, Xbox, Nintendo e os grátis da Epic. PlayStation, ofertas pagas da Epic, assinaturas e lançamentos vêm de `coletor/base.json`, atualizado à mão com fonte. Oferta vencida some sozinha.
- `app.js`: telas. `AFILIADO` recebe os links com comissão quando algum programa aprovar.
- No ar: subir a pasta em qualquer hospedagem de arquivos e deixar `link-do-app` vazio no `index.html`.

Antes de cobrar ou ganhar comissão, conferir os termos de cada loja sobre leitura automática.

Falta: preço da PlayStation automático, notificação no celular, publicação nas lojas de apps.

## Site com atualização própria
`.github/workflows/site.yml` lê as lojas quatro vezes por dia e grava o site pronto no ramo `site`, que a Cloudflare Pages (projeto `dropou`) publica em https://dropou.pages.dev, sem depender do Claude. O endereço antigo, no GitHub Pages, só leva para o novo (`antigo.html`). Precisa de: repositório público com esta pasta na raiz, e Settings > Pages > Source: GitHub Actions. Em repositório público parado por 60 dias o GitHub desliga o agendamento. O GitHub Pages não é feito para negócio online: ao começar a ganhar dinheiro, mudar de hospedagem.

## App de Android e iPhone
`app/` empacota o mesmo site com Capacitor e soma o aviso de preço no celular (`app/aviso.js`, que roda com o app fechado e só lê `dados.json`). `DROPOU_SITE=https://endereco npm run preparar` monta tudo. `.github/workflows/apps.yml` gera o APK de teste e confere se o iPhone compila. O Capacitor 9 pede Node 24.
Testado: a lógica do aviso em Node e as telas no navegador, com a ponte do celular simulada. O Android compila. Não testado: aparelho real.
Antes da loja: confirmar o nome e trocar `br.app.dropou` se preciso (não muda depois de publicar), assinatura, política de privacidade, manifesto de privacidade da Apple (PrivacyInfo.xcprivacy).

## Próximas promoções
`coletor/base.json`, em `eventos`: datas com fonte (as da Steam vêm da página oficial da Valve). O coletor gera `agenda/<id>.ics`, que é o lembrete de quem usa o site. As capas (`img`) vêm das lojas e não ficam guardadas aqui.

## Doação
Pix direto, só no site. `pix/gerar.mjs <chave aleatória>` liga; sem chave, desliga. No app das lojas fica escondido por causa das regras de pagamento.
