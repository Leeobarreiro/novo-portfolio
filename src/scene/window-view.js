import * as THREE from 'three';

const CANVAS_WIDTH = 512;
const CANVAS_HEIGHT = 392;
const CLOUD_SPEED = 0.006;

/** Cores de cada horário: o desenho é o mesmo, só a paleta muda. */
const DAY = {
  skyTop: '#6fbfee',
  skyBottom: '#d4efff',
  hillFar: '#9fd1a4',
  hillNear: '#6fae7f',
  tree: '#4f8a60',
  trunk: '#7f5138',
  house: '#f5efe6',
  roof: '#e0704f',
  windowPane: '#7ea7c4',
};

const NIGHT = {
  skyTop: '#0c1430',
  skyBottom: '#2b3266',
  hillFar: '#23304a',
  hillNear: '#18223a',
  tree: '#121a2c',
  trunk: '#121a2c',
  house: '#2c3550',
  roof: '#1f2740',
  windowPane: '#ffd36b',
};

/** Gerador pseudoaleatório com semente: as estrelas ficam sempre no mesmo lugar. */
function seededRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function createCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;
  return canvas;
}

function makeTexture(canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function polygon(ctx, color, points) {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

function drawSky(ctx, colors) {
  const gradient = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  gradient.addColorStop(0, colors.skyTop);
  gradient.addColorStop(1, colors.skyBottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
}

function drawTree(ctx, colors, x, baseY, size) {
  ctx.fillStyle = colors.trunk;
  ctx.fillRect(x - size * 0.08, baseY - size * 0.25, size * 0.16, size * 0.25);
  polygon(ctx, colors.tree, [[x, baseY - size * 1.2], [x + size * 0.4, baseY - size * 0.2], [x - size * 0.4, baseY - size * 0.2]]);
}

function drawHouse(ctx, colors, x, baseY, width) {
  const height = width * 0.7;
  ctx.fillStyle = colors.house;
  ctx.fillRect(x, baseY - height, width, height);
  polygon(ctx, colors.roof, [[x - 6, baseY - height], [x + width / 2, baseY - height - width * 0.5], [x + width + 6, baseY - height]]);
  ctx.fillStyle = colors.windowPane;
  ctx.fillRect(x + width * 0.2, baseY - height * 0.7, width * 0.22, width * 0.2);
  ctx.fillRect(x + width * 0.58, baseY - height * 0.7, width * 0.22, width * 0.2);
}

/** Morros em camadas, árvores e casinhas: a mesma paisagem de dia e de noite. */
function drawLandscape(ctx, colors) {
  polygon(ctx, colors.hillFar, [[0, 250], [90, 205], [190, 235], [300, 190], [420, 228], [512, 200], [512, 392], [0, 392]]);
  polygon(ctx, colors.hillNear, [[0, 300], [120, 268], [240, 292], [370, 260], [512, 286], [512, 392], [0, 392]]);
  drawHouse(ctx, colors, 150, 290, 52);
  drawHouse(ctx, colors, 330, 276, 44);
  [[60, 300, 46], [100, 296, 34], [250, 300, 40], [440, 292, 50], [480, 296, 36]].forEach(([x, y, size]) =>
    drawTree(ctx, colors, x, y, size),
  );
}

function drawSun(ctx) {
  const glow = ctx.createRadialGradient(400, 82, 20, 400, 82, 80);
  glow.addColorStop(0, 'rgba(255, 236, 170, 0.9)');
  glow.addColorStop(1, 'rgba(255, 236, 170, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(300, 0, 212, 180);
  ctx.fillStyle = '#ffe28a';
  ctx.beginPath();
  ctx.arc(400, 82, 32, 0, Math.PI * 2);
  ctx.fill();
}

function drawMoonAndStars(ctx) {
  const random = seededRandom(7);
  for (let i = 0; i < 70; i++) {
    const x = random() * CANVAS_WIDTH;
    const y = random() * 230;
    const radius = random() < 0.15 ? 2.2 : 1.2;
    ctx.fillStyle = `rgba(255, 248, 220, ${0.5 + random() * 0.5})`;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  const glow = ctx.createRadialGradient(400, 80, 20, 400, 80, 70);
  glow.addColorStop(0, 'rgba(255, 246, 214, 0.35)');
  glow.addColorStop(1, 'rgba(255, 246, 214, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(320, 0, 192, 160);
  ctx.fillStyle = '#fff4d6';
  ctx.beginPath();
  ctx.arc(400, 80, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(214, 200, 170, 0.6)';
  [[390, 72, 6], [410, 90, 4], [404, 68, 3]].forEach(([x, y, r]) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  });
}

function createDayTexture() {
  const canvas = createCanvas();
  const ctx = canvas.getContext('2d');
  drawSky(ctx, DAY);
  drawSun(ctx);
  drawLandscape(ctx, DAY);
  return makeTexture(canvas);
}

function createNightTexture() {
  const canvas = createCanvas();
  const ctx = canvas.getContext('2d');
  drawSky(ctx, NIGHT);
  drawMoonAndStars(ctx);
  drawLandscape(ctx, NIGHT);
  return makeTexture(canvas);
}

function drawCloud(ctx, x, y, scale) {
  ctx.beginPath();
  [[0, 0, 22], [24, -10, 28], [52, 0, 22], [26, 8, 20]].forEach(([dx, dy, r]) => {
    ctx.moveTo(x + dx * scale + r * scale, y + dy * scale);
    ctx.arc(x + dx * scale, y + dy * scale, r * scale, 0, Math.PI * 2);
  });
  ctx.fill();
}

/** Nuvens em fundo transparente; a textura se repete na horizontal para deslizar sem emenda. */
function createCloudTexture() {
  const canvas = createCanvas();
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  drawCloud(ctx, 40, 70, 1.1);
  drawCloud(ctx, 230, 130, 0.8);
  drawCloud(ctx, 400, 175, 0.65);
  const texture = makeTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
}

function createLayer(width, height, texture, z, { transparent = false, opacity = 1 } = {}) {
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent, opacity, depthWrite: !transparent });
  const layer = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  layer.position.z = z;
  return layer;
}

const CLOUD_DAY = { color: new THREE.Color('#ffffff'), opacity: 0.95 };
const CLOUD_NIGHT = { color: new THREE.Color('#6d78ad'), opacity: 0.35 };

/**
 * Vista da janela: paisagem de dia por baixo, a de noite por cima (aparece conforme o tema)
 * e uma camada de nuvens deslizando. Materiais sem luz: lá fora não depende da luz da sala.
 */
export function createWindowView(width, height) {
  const day = createLayer(width, height, createDayTexture(), 0.035);
  const night = createLayer(width, height, createNightTexture(), 0.036, { transparent: true, opacity: 0 });
  const clouds = createLayer(width, height, createCloudTexture(), 0.037, { transparent: true, opacity: CLOUD_DAY.opacity });
  night.renderOrder = 1;
  clouds.renderOrder = 2;

  const group = new THREE.Group();
  group.add(day, night, clouds);

  return {
    group,
    setNight(mix) {
      night.material.opacity = mix;
      clouds.material.color.lerpColors(CLOUD_DAY.color, CLOUD_NIGHT.color, mix);
      clouds.material.opacity = THREE.MathUtils.lerp(CLOUD_DAY.opacity, CLOUD_NIGHT.opacity, mix);
    },
    update(time) {
      clouds.material.map.offset.x = time * CLOUD_SPEED;
    },
  };
}
