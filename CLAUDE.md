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
  O Vite trava a pasta: se já houver um `npm run dev` rodando (ex.: de outra conversa), não dá para subir outro;
  basta abrir `http://localhost:5173/`, que recarrega sozinho.

## Stack e estrutura

Vite + three (JS puro, módulos ES). Fontes Fredoka e Nunito self-hosted. Deploy: `.github/workflows/deploy.yml`.

- `index.html`: textos de cada projeto (`<article data-hotspot="...">`); o painel copia o conteúdo daí.
- `src/main.js`: monta a cena, câmera isométrica ortográfica, picking e o fluxo do clique.
- `src/scene/room.js`: sala e móveis (modelos Kenney em `public/models`, com versão em código de reserva).
- `src/scene/hotspots.js`: objetos clicáveis (quadro, diploma, monitor, xadrez, calculadora, bola, porta).
  `select(id)` marca; `react(id)` dispara a reação do objeto (chamada pelo `select` de `main.js` ao clicar).
- `src/scene/outside-world.js`: mundo visto pela janela (cena separada, recortada por stencil, câmera em perspectiva).
- `src/scene/lighting.js`: modo dia/noite (classe `noite` no `<html>`, salvo em `localStorage`).
- `src/scene/models.js`: carrega os modelos Kenney; `intro.js`: objetos caem no lugar ao abrir a página;
  `dust.js`: partículas de poeira.
- `src/camera-rig.js`: voos de câmera (aproximar do objeto e voltar); `src/picking.js`: hover e clique nos objetos;
  `src/ui.js`: painel, tooltip, tema e "Versão simples" (2D, usada também se não houver WebGL).

Fluxo do clique: marca o objeto → abre o painel → a câmera aproxima → o objeto reage.
`prefers-reduced-motion` é respeitado (sem animações de entrada, balanço ou partículas).

## Decisões e histórico

O que já foi decidido ou tentado, para não repetir caminhos descartados:

- **Estilo da sala**: low-poly isométrico com móveis do Kenney (CC0), cores harmonizadas pela `PALETTE`
  (`src/scene/kit.js`). Botões e textos seguem o mesmo visual "em blocos" com sombra dura. Aprovado; manter.
- **Textos**: perfil full stack (PHP, Laravel, Vue.js), reescritos a partir do LinkedIn. O link do LinkedIn
  atual foi mantido de propósito. Há um diploma de ADS (UNICV) na parede como objeto "Formação".
- **Janela**: primeiro era uma pintura em canvas, que "parecia um quadro". Virou um mundo 3D com
  perspectiva real (dia: sol e nuvens; noite: lua, estrelas e janelas acesas). Aprovado.
- **Avatar: removido (27/11/2026)**. O Leonardo não gostou do avatar no código e decidiu deixar só a sala com
  os objetos. Corpo, caminhada, `avatar.glb` e `tools/avatar/` saíram do código; o clique agora abre o painel
  e dispara a reação do objeto direto. Para consultar ou recuperar, ver o commit `86249b3`.
  O que se aprendeu, caso volte um dia:
  - Versões em código (blocos retos, arredondado, chibi) ficaram aquém de um modelo 3D de verdade.
  - Meshy: gerar primeiro uma imagem 2D chibi em A-pose e só depois o 3D funcionou melhor que foto direta.
    O auto-rigging do Meshy exige plano Pro (o Starter não basta). Antes do rig é preciso remalhar (10K
    triângulos, 0 créditos). O painel de rig fica fora da tela no layout de celular do painel do app; usar
    `resize_window` ~1000x640. A auto-marcação põe a virilha na barriga: arrastar para entre as pernas.
  - Mixamo: o FBX do Meshy é recusado (esqueleto próprio); o OBJ carrega, mas o auto-rigger falhou sempre com
    o chibi de braços curtos e sem dedos ("Unknown error while generating motion").
  - Referência de estilo era o personagem de https://david-hckh.com/; copiar o modelo foi descartado.
  - Ideia não tentada: copiar os pesos de pele do avatar antigo para a malha nova (script local, sem serviço).
  - Fotos do Leonardo nunca entram no repositório.
  - O texto do JOGA10 em `index.html` fala em "avatar customizável": é o avatar do jogo, não este. Manter.
- **Desempenho**: medido a 60 fps. Uma queda vista uma vez veio de testes com zoom extremo de câmera.
- **Git e contas**: o repositório é da conta pessoal do GitHub (`Leeobarreiro`), não da conta de trabalho
  configurada por padrão na máquina. O remote usa o usuário pessoal e o e-mail local do repositório é o noreply.

## Onde paramos

A sala está sem avatar, só com os objetos clicáveis (commit `4448ff6`; build e teste no navegador feitos).
Nada pendente. Ainda não testados depois da remoção: os botões Sobre mim, Formação, Xadrez, Escritório virtual
e Financeiro, e o modo `prefers-reduced-motion`. O push para o GitHub Pages é o Leonardo quem faz.
