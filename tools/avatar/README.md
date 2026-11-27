# Ferramentas do avatar

Preparam o GLB exportado do Meshy (esqueleto Mixamo) para virar `public/models/avatar.glb`.

O Meshy entrega texturas PNG 2048 (~14 MB) num "mosaico" de pedacinhos com frestas pretas entre eles.
Reduzir direto faz o preto vazar nas bordas (pontinhos no cabelo e na roupa). Este fluxo:

1. extrai as texturas do GLB;
2. preenche as frestas com a cor vizinha (dilatação) e reduz a cor para 1024 em JPEG;
3. remonta o GLB só com a cor (sem mapa de relevo e de metal/rugosidade), com material fosco.

Malha, esqueleto e animações não são alterados. Não precisa instalar nada: usa Node e o
System.Drawing do Windows (PowerShell).

## Uso

Rode na raiz do projeto. `PASTA` é uma pasta temporária qualquer, fora do repositório.

```powershell
node tools/avatar/glb-textures.mjs extract "C:\caminho\do\meshy.glb" PASTA
```

A saída mostra qual `tex-N` é a cor (`baseColor`). Use esse número em `-Color`:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools/avatar/dilate.ps1 -Dir PASTA -Color 1
```

```powershell
node tools/avatar/glb-textures.mjs replace "C:\caminho\do\meshy.glb" PASTA public/models/avatar.glb --matte
```

Resultado esperado: ~1,5–2 MB. Depois, conferir no navegador (`npm run dev`).

## O que o código espera do GLB

- Ossos com nomes Mixamo (`mixamorigHips`, `mixamorigRightArm`...).
- Animações cujo nome contenha `walk` e `idle` (o Meshy exporta `Walking` e `Idle_9`).
- Personagem de pé, virado para +z. A altura é normalizada no código (`HEIGHT` em `src/scene/avatar-skinned.js`).
