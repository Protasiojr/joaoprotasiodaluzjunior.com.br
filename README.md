# João Protásio · Site e sistemas sob medida

Portfólio de João Protásio com cenas espaciais em Three.js, partículas, transições por rolagem e um MacBook Neo 3D com editor de código animado.

## Desenvolvimento

```bash
npm install
npm run build
```

O build gera o Zoom Infinito em `dist/index.html`. Sirva a pasta `dist` para testar a versão de produção. Para gerar a prévia portátil, execute `npm run build:preview`. O comando `npm run build:original` mantém disponível o build da versão anterior.

## Publicação

O site está publicado em [site-joaoprotasiojr.vercel.app](https://site-joaoprotasiojr.vercel.app). A configuração em `vercel.json` usa `npm run build` e publica a pasta `dist`. As transições ficam em `src/zoom`.

## Créditos

O modelo MacBook Neo original é de [rtql8d no Sketchfab](https://sketchfab.com/3d-models/macbook-neo-266970634d9a435fa4589efe326b25d6), licenciado em [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Os materiais e a tela foram modificados para este site.
