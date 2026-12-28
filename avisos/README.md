# Avisos do Dropou
Servidor pequeno (Cloudflare Workers + D1) que manda uma notificação quando sai um jogo de graça, um jogo da lista chega no preço, entra jogo na assinatura ou começa promoção grande, em todas as lojas.

- Sem nome, e-mail ou conta. O que fica guardado está no fim desta página.
- A cada 5 minutos lê `avisos.json` do site e compara com as escolhas de cada aparelho: jogo de graça, preço da lista, PS Plus e Game Pass, promoção grande, por loja. Envia entre 9h e 22h de São Paulo, até 40 aparelhos por rodada (cerca de 480 por hora), porque o plano grátis limita a 50 pedidos por rodada.
- As chaves de assinatura nascem na primeira visita e ficam no banco. Apagar o banco desliga os avisos de todo mundo.
- Depois de publicar, coloque o endereço em `<meta name="avisos">` no `index.html`. Vazio, o botão não aparece no site.
- Os grátis da Epic são lidos direto da loja a cada 10 minutos e também servem o site, em `/gratis`.
- Se o site mudar de endereço, troque `SITE` no `wrangler.jsonc`.

Testes: `npm i && npm test`.

Publicação: a Cloudflare lê este repositório (pasta `avisos`) e publica sozinha a cada mudança na main.
- Fica guardado: o código de entrega, as lojas e os tipos escolhidos, os jogos da lista com o preço esperado e os avisos já mandados. Desligar apaga tudo. O texto do aviso é buscado pelo `sw.js` em `/recado`.

- Sugestões: `/sugestao` recebe do site e do app; `/sugestoes#<código>` mostra. O código fica no banco, tabela `estado`, chave `leitura`.
