# Portfólio 3D · Leonardo Barreiro

Portfólio de desenvolvedor full stack (PHP, Laravel, Vue.js): um escritório low-poly interativo feito com [Three.js](https://threejs.org). Cada objeto da sala é um projeto: clique no monitor para ver a experiência, ou no tabuleiro, na bola, na porta, na calculadora ou no quadro para ver os detalhes.

**Acesse:** https://leeobarreiro.github.io/novo-portfolio/

## Destaques

- Cena isométrica com câmera que voa até o objeto clicado
- Modo dia/noite (segue o tema do sistema), animação de entrada e reações a cada clique
- Móveis do [Kenney Furniture Kit](https://kenney.nl/assets/furniture-kit) (CC0), com versão feita em código caso algum modelo não carregue
- Versão simples em 2D (`#simples`), usada também quando o navegador não tem WebGL
- Respeita `prefers-reduced-motion`; ~170 KB de JavaScript com gzip

## Rodando localmente

Requer Node.js 20.19+ ou 22.12+.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # gera a pasta dist/
npm run preview  # serve o build
```

## Estrutura

| Caminho | O que tem |
|---|---|
| `index.html` | Textos dos projetos (usados no painel 3D, na versão 2D e no SEO) |
| `src/scene/room.js` | Sala e decoração |
| `src/scene/hotspots.js` | Objetos clicáveis e suas animações |
| `src/scene/kit.js` | Paleta de cores única da cena |
| `src/scene/lighting.js` | Luzes e transição dia/noite |
| `src/scene/models.js` | Carregamento e ajuste dos modelos `.glb` |
| `src/style.css` | Interface (cores nas variáveis do topo) |

## Publicação

Cada push na `main` publica o site no GitHub Pages pelo workflow `.github/workflows/deploy.yml`.

## Créditos

- Modelos 3D: [Kenney](https://kenney.nl) — CC0 (`public/models/LICENSE-kenney.txt`)
- Fontes: [Fredoka](https://fonts.google.com/specimen/Fredoka) e [Nunito](https://fonts.google.com/specimen/Nunito) — SIL Open Font License
