# Catei

Radar de jogo grátis e promoção na Steam, Epic, PlayStation, Xbox e Nintendo, em reais. Site estático, sem servidor, cadastro ou rastreio.

- `dados.json`: ofertas, jogos grátis e lançamentos. Gerado por `coletor/coletar.mjs`, que lê Steam, Xbox, Nintendo e os grátis da Epic. PlayStation, ofertas pagas da Epic, assinaturas e lançamentos vêm de `coletor/base.json`, atualizado à mão com fonte. Oferta vencida some sozinha.
- `app.js`: telas. `AFILIADO` recebe os links com comissão quando algum programa aprovar.
- No ar: subir a pasta em qualquer hospedagem de arquivos e deixar `link-do-app` vazio no `index.html`.

Antes de cobrar ou ganhar comissão, conferir os termos de cada loja sobre leitura automática.

Falta: preço da PlayStation automático, notificação no celular, publicação nas lojas de apps.

## Site com atualização própria
`.github/workflows/site.yml` lê as lojas quatro vezes por dia e publica no GitHub Pages, sem depender do Claude. Ainda não foi executado. Precisa de: repositório público com esta pasta na raiz, e Settings > Pages > Source: GitHub Actions. Em repositório público parado por 60 dias o GitHub desliga o agendamento. O GitHub Pages não é feito para negócio online: ao começar a ganhar dinheiro, mudar de hospedagem.

## App de Android e iPhone
`app/` empacota o mesmo site com Capacitor e soma o aviso de preço no celular (`app/aviso.js`, que roda com o app fechado e só lê `dados.json`). `CATEI_SITE=https://endereco npm run preparar` monta tudo. `.github/workflows/apps.yml` gera o APK de teste e confere se o iPhone compila; ainda não foi executado.
Testado: a lógica do aviso em Node e as telas no navegador, com a ponte do celular simulada. Não testado: compilação, aparelho real.
Antes da loja: confirmar o nome e trocar `br.com.catei.app` se preciso (não muda depois de publicar), assinatura, política de privacidade, manifesto de privacidade da Apple (PrivacyInfo.xcprivacy).
