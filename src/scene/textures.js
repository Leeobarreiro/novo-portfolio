import * as THREE from 'three';

const CODE_LINES = [
  [['<?php', '#c792ea']],
  [],
  [['class ', '#c792ea'], ['DeployService', '#ffcb6b']],
  [['{', '#89ddff']],
  [['    public function ', '#c792ea'], ['publicar', '#82aaff'], ['(Release $r)', '#e3e8f2']],
  [['    {', '#89ddff']],
  [['        $this', '#f07178'], ['->migrations->', '#e3e8f2'], ['rodar', '#82aaff'], ['($r);', '#e3e8f2']],
  [['        $this', '#f07178'], ['->ftp->', '#e3e8f2'], ['enviar', '#82aaff'], ['($r);', '#e3e8f2']],
  [['        return ', '#c792ea'], ["'ok'", '#c3e88d'], [';', '#e3e8f2']],
  [['    }', '#89ddff']],
  [['}', '#89ddff']],
];

const TOTAL_CHARS = CODE_LINES.reduce((sum, line) => sum + line.reduce((n, [text]) => n + text.length, 0) + 1, 0);
const TYPING_SPEED = 24;
const HOLD_SECONDS = 3;
const LINE_HEIGHT = 23;
const CODE_TOP = 32;
const CODE_LEFT = 34;

function makeTexture(canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function drawEditorChrome(ctx, canvas) {
  ctx.fillStyle = '#1e2230';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#2a2f40';
  ctx.fillRect(0, 0, canvas.width, 22);
  ['#ff5f57', '#febc2e', '#28c840'].forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(14 + i * 16, 11, 5, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.font = '15px Consolas, "Courier New", monospace';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#4b5263';
  CODE_LINES.forEach((_, row) => ctx.fillText(String(row + 1).padStart(2, ' '), 6, CODE_TOP + row * LINE_HEIGHT));
}

/** Desenha só os primeiros `visibleChars` caracteres e devolve onde o cursor fica. */
function drawCode(ctx, visibleChars) {
  let budget = visibleChars;
  let cursor = { x: CODE_LEFT, row: 0 };
  CODE_LINES.forEach((segments, row) => {
    if (budget < 0) return;
    let x = CODE_LEFT;
    for (const [text, color] of segments) {
      if (budget <= 0) break;
      const part = text.slice(0, budget);
      ctx.fillStyle = color;
      ctx.fillText(part, x, CODE_TOP + row * LINE_HEIGHT);
      x += ctx.measureText(part).width;
      budget -= text.length;
    }
    cursor = { x, row };
    budget -= 1;
  });
  return cursor;
}

export function createScreenTexture({ animated = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 296;
  const ctx = canvas.getContext('2d');
  const texture = makeTexture(canvas);
  let startTime = 0;
  let lastKey = null;

  function render(visibleChars, showCursor) {
    const key = visibleChars * 2 + Number(showCursor);
    if (key === lastKey) return;
    lastKey = key;
    drawEditorChrome(ctx, canvas);
    const cursor = drawCode(ctx, visibleChars);
    if (showCursor) {
      ctx.fillStyle = '#ffcc00';
      ctx.fillRect(cursor.x + 2, CODE_TOP + cursor.row * LINE_HEIGHT, 9, 17);
    }
    texture.needsUpdate = true;
  }

  function update(time) {
    if (!animated) return render(TOTAL_CHARS, true);
    const cycle = TOTAL_CHARS / TYPING_SPEED + HOLD_SECONDS;
    const elapsed = (((time - startTime) % cycle) + cycle) % cycle;
    const visible = Math.min(TOTAL_CHARS, Math.floor(elapsed * TYPING_SPEED));
    const typing = visible < TOTAL_CHARS;
    render(visible, typing || Math.floor(time * 2) % 2 === 0);
  }

  update(0);
  return { texture, update, restart: (time) => (startTime = time) };
}

const POSTER_FONT = '"Fredoka Variable", "Trebuchet MS", system-ui, sans-serif';

export function createPosterTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 466;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#fff6e9';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#ff7a59';
  ctx.beginPath();
  ctx.arc(180, 150, 92, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff6e9';
  ctx.font = `700 84px ${POSTER_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('LB', 180, 154);

  ctx.fillStyle = '#2b2f3a';
  ctx.font = `700 46px ${POSTER_FONT}`;
  ctx.fillText('Olá!', 180, 300);
  ctx.font = `500 27px ${POSTER_FONT}`;
  ctx.fillText('dev full stack', 180, 350);
  ctx.fillText('Laravel · Vue', 180, 386);

  return makeTexture(canvas);
}

function drawSeal(ctx, x, y) {
  ctx.fillStyle = '#c4553f';
  [-1, 1].forEach((side) => {
    ctx.beginPath();
    ctx.moveTo(x + side * 10, y + 20);
    ctx.lineTo(x + side * 30, y + 78);
    ctx.lineTo(x + side * 14, y + 68);
    ctx.lineTo(x + side * 4, y + 82);
    ctx.lineTo(x - side * 6, y + 24);
    ctx.fill();
  });
  ctx.fillStyle = '#ff7a59';
  ctx.beginPath();
  ctx.arc(x, y, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fffaf0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, 29, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fffaf0';
  ctx.font = `700 22px ${POSTER_FONT}`;
  ctx.fillText('ADS', x, y + 1);
}

/** Diploma da graduação: papel creme, moldura dupla e selo na cor de destaque da cena. */
export function createDiplomaTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 467;
  const ctx = canvas.getContext('2d');
  const { width, height } = canvas;

  ctx.fillStyle = '#fffaf0';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#d9a441';
  ctx.lineWidth = 8;
  ctx.strokeRect(18, 18, width - 36, height - 36);
  ctx.lineWidth = 2;
  ctx.strokeRect(34, 34, width - 68, height - 68);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#c4553f';
  ctx.font = `700 26px ${POSTER_FONT}`;
  ctx.fillText('D I P L O M A', width / 2, 84);

  ctx.fillStyle = '#3d2c22';
  ctx.font = `700 40px ${POSTER_FONT}`;
  ctx.fillText('Análise e Desenvolvimento', width / 2, 160);
  ctx.fillText('de Sistemas', width / 2, 208);

  ctx.fillStyle = '#7a6455';
  ctx.font = `500 26px ${POSTER_FONT}`;
  ctx.fillText('Leonardo Barreiro', width / 2, 264);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#3d2c22';
  ctx.font = `600 24px ${POSTER_FONT}`;
  ctx.fillText('UNICV', 70, 360);
  ctx.fillStyle = '#7a6455';
  ctx.font = `500 22px ${POSTER_FONT}`;
  ctx.fillText('2020 – 2023', 70, 392);

  ctx.textAlign = 'center';
  drawSeal(ctx, width - 120, 360);
  return makeTexture(canvas);
}
