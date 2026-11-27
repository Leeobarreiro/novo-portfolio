# Portfólio 3D — contexto para o Claude

Portfólio pessoal de Leonardo Barreiro (desenvolvedor full stack): um escritório low-poly isométrico em
Three.js onde cada objeto abre um projeto. Publicado no GitHub Pages a partir da branch `main`.

## Como trabalhar aqui

- Responder sempre em português do Brasil.
- Antes de alterar código: analisar, explicar o problema e a solução, e só então mudar.
- Commits **só quando o Leonardo pedir**. `git push` ele mesmo roda (nunca executar push, merge, rebase, reset --hard).
- O repositório é **público**: não colocar dados pessoais (e-mail corporativo, PDF do LinkedIn, fotos).
  O git local usa o e-mail noreply do GitHub; não trocar.
- Testar no navegador com `npm run dev` (porta 5173) e rodar `npm run build` antes de dar algo por pronto.
  Em desenvolvimento, `window.__cena` expõe `{ scene, camera, controls, select }` para inspecionar pelo console.

## Stack e estrutura

Vite + three (JS puro, módulos ES). Fontes Fredoka e Nunito self-hosted. Deploy: `.github/workflows/deploy.yml`.

- `index.html`: textos de cada projeto (`<article data-hotspot="...">`); o painel copia o conteúdo daí.
- `src/main.js`: monta a cena, câmera isométrica ortográfica, picking e o fluxo do clique.
- `src/scene/room.js`: sala e móveis (modelos Kenney em `public/models`, com versão em código de reserva).
- `src/scene/hotspots.js`: objetos clicáveis (quadro, diploma, monitor, xadrez, calculadora, bola, porta).
  `select(id)` marca; `react(id)` dispara a reação (chamada no momento em que o avatar "toca" o objeto).
- `src/scene/outside-world.js`: mundo visto pela janela (cena separada, recortada por stencil, câmera em perspectiva).
- `src/scene/lighting.js`: modo dia/noite (classe `noite` no `<html>`, salvo em `localStorage`).
- `src/scene/avatar.js`: comportamento do avatar (caminho pela sala, sentar na cadeira, abrir o painel na chegada).
- `src/scene/avatar-skinned.js`: corpo a partir de `public/models/avatar.glb` (Meshy, esqueleto Mixamo):
  animações `Walking`/`Idle` do arquivo + poses das ações "mirando" ossos por código.
- `src/scene/avatar-procedural.js`: corpo feito em código, usado se o GLB não carregar.
- `tools/avatar/`: conversão do GLB do Meshy para o projeto (ver o README de lá).

Fluxo do clique: avatar anda até o objeto → ao chegar abre o painel e a câmera aproxima → no "toque" o objeto reage.
`prefers-reduced-motion` é respeitado (avatar aparece direto no lugar, sem animações).

## Onde paramos

O avatar atual (`avatar.glb`) tem um sorriso com dentes à mostra que não combinou com a sala.
Foi gerada no Meshy uma versão nova, de **boca fechada** ("Chibi Closed Smile 3D").

Próximos passos:

1. No Meshy, fazer o rigging do modelo novo (humanoide, com idle e walk). Nos marcadores, com simetria:
   virilha entre as pernas (não na barriga), ombros onde a manga encontra o tronco, joelhos no meio da perna,
   queixo na base da barba.
2. Baixar em GLB a versão com rig e animações ("animated_mixamo_All_animation").
3. Converter com `tools/avatar/` e substituir `public/models/avatar.glb`.
4. Conferir no navegador: caminhada (pés não podem "patinar"; ajustar `CLIP_WALK_SPEED`), sentar no monitor,
   chute, aceno, apontar e pensar. Rodar o build e só commitar quando pedido.
