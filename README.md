# João Protásio · Site e sistemas sob medida

Portfólio de João Protásio com cenas espaciais em Three.js, partículas, transições por rolagem e um MacBook Neo 3D com editor de código animado.

## Desenvolvimento

```bash
npm install
npm run build
```

Abra `index.html` em um servidor estático. O build gera `assets/js/effects.js`. Para criar também as versões HTML portáteis, o script de build executa `src/export.cjs`.

## Publicação

O site está publicado em [site-joaoprotasiojr.vercel.app](https://site-joaoprotasiojr.vercel.app). O comando `node src/prepare-vercel.cjs` prepara a saída estática para uma publicação com `vercel deploy --prebuilt --prod` no projeto vinculado.

## Créditos

O modelo MacBook Neo original é de [rtql8d no Sketchfab](https://sketchfab.com/3d-models/macbook-neo-266970634d9a435fa4589efe326b25d6), licenciado em [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Os materiais e a tela foram modificados para este site.
