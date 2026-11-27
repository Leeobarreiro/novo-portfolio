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

## Decisões e histórico

O que já foi decidido ou tentado, para não repetir caminhos descartados:

- **Estilo da sala**: low-poly isométrico com móveis do Kenney (CC0), cores harmonizadas pela `PALETTE`
  (`src/scene/kit.js`). Botões e textos seguem o mesmo visual "em blocos" com sombra dura. Aprovado; manter.
- **Textos**: perfil full stack (PHP, Laravel, Vue.js), reescritos a partir do LinkedIn. O link do LinkedIn
  atual foi mantido de propósito. Há um diploma de ADS (UNICV) na parede como objeto "Formação".
- **Janela**: primeiro era uma pintura em canvas, que "parecia um quadro". Virou um mundo 3D com
  perspectiva real (dia: sol e nuvens; noite: lua, estrelas e janelas acesas). Aprovado.
- **Avatar, versões descartadas**: (1) blocos retos, "todo quadrado, estranho"; (2) formas arredondadas em
  código; (3) chibi em código, mais perto do estilo desejado, mas sem o acabamento de um modelo 3D.
  Hoje a versão em código fica só como reserva.
- **Referência de estilo**: o personagem de https://david-hckh.com/ (chibi 3D). Copiar o modelo de lá foi
  descartado: é obra e rosto de outra pessoa. O caminho escolhido foi gerar um avatar próprio no Meshy a partir
  de fotos do Leonardo (fotos nunca entram no repositório).
- **Meshy, o que funcionou**: primeiro gerar uma imagem 2D chibi de corpo inteiro em A-pose a partir da foto e
  só depois converter em 3D (textura 2048, sem "low-poly"), deixar o Meshy reduzir a malha e fazer o rigging.
  A conversão direta da foto gerou um busto realista, que não combinou.
- **Sorriso**: o primeiro modelo saiu com dentes cerrados à mostra ("sorriso bizarro"). Por isso foi gerada a
  versão de boca fechada (ver "Onde paramos").
- **Texturas do Meshy**: reduzir direto fazia vazar preto e cores vizinhas nas bordas (pontinhos no cabelo e na
  roupa). Solução em `tools/avatar/`: dilatar as frestas antes de reduzir e usar só a cor, com material fosco.
- **Ferramentas**: baixar pacotes via `npx` (ex.: gltf-transform) foi bloqueado pela permissão; a conversão
  usa só Node e o System.Drawing do Windows.
- **Desempenho**: medido a 60 fps com o avatar. Uma queda vista uma vez veio de testes com zoom extremo de câmera.
- **Git e contas**: o repositório é da conta pessoal do GitHub (`Leeobarreiro`), não da conta de trabalho
  configurada por padrão na máquina. O remote usa o usuário pessoal e o e-mail local do repositório é o noreply.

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
