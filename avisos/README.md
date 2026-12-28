# Avisos do Catei
Servidor pequeno (Cloudflare Workers + D1) que manda uma notificação quando sai um jogo de graça na Epic.

- Guarda só o endereço de entrega que o navegador cria. Sem nome, e-mail ou conta.
- A cada 5 minutos lê `gratis.json` do site. Envia entre 9h e 22h de São Paulo, até 40 aparelhos por rodada (cerca de 480 por hora), porque o plano grátis limita a 50 pedidos por rodada.
- As chaves de assinatura nascem na primeira visita e ficam no banco. Apagar o banco desliga os avisos de todo mundo.
- Depois de publicar, coloque o endereço em `<meta name="avisos">` no `index.html`. Vazio, o botão não aparece no site.
- Se o site mudar de endereço, troque `SITE` no `wrangler.jsonc`.

Testes: `npm i && npm test`.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Guilherme10landim/catei/tree/main/avisos)
