import * as THREE from 'three';
import { box, cyl, mat, PALETTE, DESK_Y } from './kit.js';
import { createScreenTexture, createPosterTexture, createDiplomaTexture } from './textures.js';
import { placeModel, forEachVertex } from './models.js';

/** Ajustes do computerScreen.glb: giro para a tela ficar de frente e quanto do painel a tela ocupa. */
const MONITOR_MODEL = { rotationY: 0, screenInset: 0.9 };

const MARKER_GEOMETRY = new THREE.OctahedronGeometry(0.13);
const MARKER_MATERIAL = new THREE.MeshStandardMaterial({
  color: PALETTE.accent,
  emissive: PALETTE.accent,
  emissiveIntensity: 0.6,
  flatShading: true,
});
const HOVER_SCALE = 1.06;
const HIGHLIGHT_COLOR = new THREE.Color('#ffb38a');
const HIGHLIGHT_INTENSITY = 0.28;

const easeOutCubic = (k) => 1 - Math.pow(1 - k, 3);
const easeInOutCubic = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

export function buildHotspots(scene, { reduceMotion, models = new Map() }) {
  const items = [
    buildPoster(),
    buildDiploma(),
    buildMonitor({ animated: !reduceMotion, models }),
    buildChess(),
    buildCalculator(),
    buildBall(),
    buildDoor(),
  ];
  let lastTime = 0;
  items.forEach(({ group }) => {
    prepareHighlight(group);
    scene.add(group);
  });

  return {
    hotspots: items.map((item) => item.group),
    update(time, delta) {
      lastTime = time;
      items.forEach((item) => {
        item.animate?.(time, delta);
        animateHover(item.group, delta);
        animateMarker(item.group, time);
      });
    },
    select(id) {
      items.forEach((item) => (item.group.userData.selected = item.group.userData.id === id));
    },
    /** Reação ao clique (balançar, chutar...). Separada de select para poder ser disparada depois. */
    react(id) {
      items.find((item) => item.group.userData.id === id)?.react?.(lastTime);
    },
    clearSelection() {
      items.forEach((item) => (item.group.userData.selected = false));
    },
  };
}

function createHotspot(id, label, position, { markerY, zoom = 2.2, focusY = 0.4 }) {
  const group = new THREE.Group();
  group.position.set(...position);
  group.userData = { id, label, zoom, focusY, hover: false, selected: false };

  const marker = new THREE.Mesh(MARKER_GEOMETRY, MARKER_MATERIAL);
  marker.position.y = markerY;
  marker.userData.baseY = markerY;
  group.add(marker);
  group.userData.marker = marker;
  return group;
}

/**
 * Clona os materiais do objeto para o brilho de hover não vazar para a decoração
 * (o kit compartilha materiais por cor). Materiais que já brilham (tela, portal) ficam de fora.
 */
function prepareHighlight(group) {
  const materials = [];
  group.traverse((object) => {
    if (!object.isMesh || object === group.userData.marker) return;
    const material = object.material;
    if (!material.emissive || material.emissive.getHex() !== 0) return;
    object.material = material.clone();
    object.material.emissive.copy(HIGHLIGHT_COLOR);
    object.material.emissiveIntensity = 0;
    materials.push(object.material);
  });
  group.userData.highlight = materials;
}

function animateHover(group, delta) {
  const active = group.userData.hover;
  const k = 1 - Math.exp(-delta * 14);
  group.scale.setScalar(THREE.MathUtils.lerp(group.scale.x, active ? HOVER_SCALE : 1, k));
  const glow = active ? HIGHLIGHT_INTENSITY : 0;
  group.userData.highlight.forEach((material) => {
    material.emissiveIntensity = THREE.MathUtils.lerp(material.emissiveIntensity, glow, k);
  });
}

function animateMarker(group, time) {
  const marker = group.userData.marker;
  marker.visible = !group.userData.selected;
  marker.position.y = marker.userData.baseY + Math.sin(time * 2.2 + group.position.x) * 0.08;
  marker.rotation.y = time * 1.5;
}

/** Linha do tempo de uma reação ao clique: progress() vai de 0 a 1 e depois devolve null. */
function createReaction(duration) {
  let start = -Infinity;
  return {
    trigger: (time) => (start = time),
    progress(time) {
      const p = (time - start) / duration;
      return p >= 0 && p < 1 ? p : null;
    },
  };
}

const FRAME_BORDER = 0.07;

/**
 * Quadro pendurado na parede: moldura + imagem (textura de canvas). Gira em torno do prego
 * (topo) e balança quando clicado. `rotationY` vira o quadro para a parede certa.
 */
function buildFramedPicture({ id, label, position, rotationY = 0, size: [width, height], frameColor, texture, focus }) {
  const group = createHotspot(id, label, position, { markerY: height / 2 + 0.25, focusY: 0, ...focus });
  group.rotation.y = rotationY;

  const picture = new THREE.Mesh(
    new THREE.PlaneGeometry(width - FRAME_BORDER * 2, height - FRAME_BORDER * 2),
    new THREE.MeshBasicMaterial({ map: texture }),
  );
  picture.position.z = 0.07;
  const content = new THREE.Group();
  content.position.y = -height / 2;
  content.add(box(width, height, 0.06, frameColor, [0, 0, 0.03]), picture);
  const nail = new THREE.Group();
  nail.position.y = height / 2;
  nail.add(content);
  group.add(nail);

  const swing = createReaction(1.6);
  return {
    group,
    react: swing.trigger,
    animate(time) {
      const p = swing.progress(time);
      nail.rotation.z = p === null ? 0 : Math.sin(p * Math.PI * 6) * 0.07 * (1 - p);
    },
  };
}

function buildPoster() {
  return buildFramedPicture({
    id: 'sobre',
    label: 'Sobre mim',
    position: [-2.6, 3.3, -4.98],
    size: [1.5, 1.9],
    frameColor: PALETTE.dark,
    texture: createPosterTexture(),
    focus: { markerY: 1.2, zoom: 2.4 },
  });
}

/** Diploma na parede esquerda, entre a porta e a estante, virado para dentro da sala. */
function buildDiploma() {
  return buildFramedPicture({
    id: 'formacao',
    label: 'Formação',
    position: [-4.97, 3.2, 0.65],
    rotationY: Math.PI / 2,
    size: [1.4, 1.06],
    frameColor: PALETTE.woodDark,
    texture: createDiplomaTexture(),
    focus: { zoom: 2.8 },
  });
}

const SCREEN_ASPECT = 512 / 296;

function createDisplay(texture, width) {
  const display = new THREE.Mesh(
    new THREE.PlaneGeometry(width, width / SCREEN_ASPECT),
    new THREE.MeshBasicMaterial({ map: texture }),
  );
  return display;
}

/** Monitor da Kenney com a nossa tela de código colada na frente do painel. */
function buildMonitorFromModels(models, texture) {
  const monitor = placeModel(models.get('computerScreen'), { width: 1.9, rotationY: MONITOR_MODEL.rotationY });
  const panel = measurePanel(monitor);
  const display = new THREE.Mesh(
    new THREE.PlaneGeometry(panel.width * MONITOR_MODEL.screenInset, panel.height * MONITOR_MODEL.screenInset),
    new THREE.MeshBasicMaterial({ map: texture }),
  );
  display.position.copy(panel.center).addScaledVector(panel.normal, 0.015);
  display.rotation.x = panel.tilt;

  const parts = [monitor, display];
  if (models.has('computerKeyboard')) {
    parts.push(placeModel(models.get('computerKeyboard'), { width: 1.1, rotationY: MONITOR_MODEL.rotationY, position: [0, 0, 0.62] }));
  }
  if (models.has('computerMouse')) {
    parts.push(placeModel(models.get('computerMouse'), { height: 0.08, rotationY: MONITOR_MODEL.rotationY, position: [0.8, 0, 0.62] }));
  }
  return parts;
}

/**
 * Mede a face da frente do painel pelos vértices dos cantos (os mais afastados em x):
 * o painel do computerScreen.glb é inclinado para trás, então a tela precisa do mesmo ângulo.
 */
function measurePanel(monitor) {
  let halfWidth = 0;
  forEachVertex(monitor, (v) => (halfWidth = Math.max(halfWidth, Math.abs(v.x))));
  const corners = [];
  forEachVertex(monitor, (v) => {
    if (Math.abs(v.x) >= halfWidth * 0.9) corners.push(v.clone());
  });
  const minY = Math.min(...corners.map((v) => v.y));
  const maxY = Math.max(...corners.map((v) => v.y));
  const frontZ = (pick) => Math.max(...corners.filter(pick).map((v) => v.z));
  const bottom = new THREE.Vector3(0, minY, frontZ((v) => v.y < minY + 0.1));
  const top = new THREE.Vector3(0, maxY, frontZ((v) => v.y > maxY - 0.1));

  const tilt = -Math.atan2(bottom.z - top.z, top.y - bottom.y);
  return {
    width: halfWidth * 2,
    height: bottom.distanceTo(top),
    center: bottom.clone().add(top).multiplyScalar(0.5),
    normal: new THREE.Vector3(0, -Math.sin(tilt), Math.cos(tilt)),
    tilt,
  };
}

function buildMonitorFromCode(texture) {
  const display = createDisplay(texture, 1.78);
  display.position.set(0, 0.95, 0.042);
  return [
    box(0.6, 0.05, 0.35, PALETTE.dark, [0, 0.025, 0]),
    box(0.1, 0.5, 0.08, PALETTE.dark, [0, 0.3, -0.05]),
    box(1.9, 1.15, 0.08, PALETTE.dark, [0, 0.95, 0]),
    display,
    box(1.0, 0.04, 0.32, PALETTE.metalMedium, [0, 0.02, 0.6]),
    box(0.12, 0.04, 0.18, PALETTE.metalMedium, [0.72, 0.02, 0.62]),
  ];
}

function buildMonitor({ animated, models }) {
  const group = createHotspot('trabalho', 'Experiência', [0.2, DESK_Y, -4.0], { markerY: 1.85, zoom: 2.1, focusY: 0.6 });
  const screen = createScreenTexture({ animated });
  const parts = models.has('computerScreen')
    ? buildMonitorFromModels(models, screen.texture)
    : buildMonitorFromCode(screen.texture);
  group.add(...parts);
  return { group, react: screen.restart, animate: screen.update };
}

function buildChessTiles() {
  const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.02, 0.1), mat('#ffffff'), 64);
  const matrix = new THREE.Matrix4();
  const light = new THREE.Color(PALETTE.paper);
  const dark = new THREE.Color(PALETTE.wood);
  for (let i = 0; i < 64; i++) {
    const row = Math.floor(i / 8);
    const col = i % 8;
    matrix.setPosition((col - 3.5) * 0.1, 0.07, (row - 3.5) * 0.1);
    tiles.setMatrixAt(i, matrix);
    tiles.setColorAt(i, (row + col) % 2 === 0 ? light : dark);
  }
  tiles.receiveShadow = true;
  return tiles;
}

const PIECE_BASE_Y = 0.08;
const squareToLocal = (square) => square * 0.1 - 0.35;

function buildPiece(color, [x, z], tall) {
  const height = tall ? 0.2 : 0.12;
  const piece = new THREE.Group();
  piece.position.set(squareToLocal(x), PIECE_BASE_Y, squareToLocal(z));
  piece.add(
    cyl(0.03, 0.04, height, color, [0, height / 2, 0], 8),
    box(tall ? 0.04 : 0.05, tall ? 0.06 : 0.05, tall ? 0.04 : 0.05, color, [0, height + 0.025, 0]),
  );
  return piece;
}

function buildChess() {
  const group = createHotspot('xadrez', 'Treinador de xadrez', [1.75, DESK_Y, -3.35], { markerY: 0.7, zoom: 3.0, focusY: 0.2 });
  group.rotation.y = -0.25;
  const pawn = buildPiece(PALETTE.paper, [3, 5], false);
  group.add(
    box(0.9, 0.06, 0.9, PALETTE.woodDark, [0, 0.03, 0]),
    buildChessTiles(),
    buildPiece(PALETTE.paper, [4, 7], true),
    pawn,
    buildPiece(PALETTE.paper, [5, 6], false),
    buildPiece(PALETTE.dark, [3, 0], true),
    buildPiece(PALETTE.dark, [4, 2], false),
    buildPiece(PALETTE.dark, [2, 3], false),
  );

  // Cada clique move o peão uma casa para frente ou de volta.
  const move = createReaction(0.7);
  const squares = [squareToLocal(5), squareToLocal(4)];
  let from = squares[0];
  let to = squares[0];
  return {
    group,
    react(time) {
      from = pawn.position.z;
      to = to === squares[0] ? squares[1] : squares[0];
      move.trigger(time);
    },
    animate(time) {
      const p = move.progress(time);
      const k = p === null ? 1 : easeInOutCubic(p);
      pawn.position.z = THREE.MathUtils.lerp(from, to, k);
      pawn.position.y = PIECE_BASE_Y + (p === null ? 0 : Math.sin(Math.PI * p) * 0.12);
    },
  };
}

function buildCalculatorKeys() {
  const keys = new THREE.InstancedMesh(new THREE.BoxGeometry(0.055, 0.02, 0.055), mat(PALETTE.metalLight), 16);
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < 16; i++) {
    matrix.setPosition(((i % 4) - 1.5) * 0.075, 0.06, Math.floor(i / 4) * 0.075 - 0.04);
    keys.setMatrixAt(i, matrix);
    keys.setColorAt(i, new THREE.Color(i % 4 === 3 ? PALETTE.accent : PALETTE.metalLight));
  }
  return keys;
}

function buildCalculator() {
  const group = createHotspot('financeiro', 'Controle financeiro', [-1.15, DESK_Y, -3.35], { markerY: 0.65, zoom: 3.4, focusY: 0.1 });
  const paper = box(0.62, 0.01, 0.84, PALETTE.paper, [0.05, 0.005, 0]);
  paper.rotation.y = 0.25;
  const displayMaterial = new THREE.MeshStandardMaterial({ color: '#9fd8a8', emissive: '#9fd8a8', emissiveIntensity: 0.5 });
  const display = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.012, 0.1), displayMaterial);
  display.position.set(0, 0.066, -0.16);
  const calculator = new THREE.Group();
  calculator.rotation.y = -0.15;
  calculator.add(box(0.36, 0.05, 0.5, PALETTE.dark, [0, 0.035, 0]), display, buildCalculatorKeys());
  group.add(paper, calculator);

  const hop = createReaction(0.9);
  return {
    group,
    react: hop.trigger,
    animate(time) {
      const p = hop.progress(time);
      calculator.position.y = p === null ? 0 : Math.abs(Math.sin(p * Math.PI * 2)) * 0.1 * (1 - p);
      displayMaterial.emissiveIntensity = p === null ? 0.5 : 0.5 + Math.abs(Math.sin(p * Math.PI * 5)) * 1.2;
    },
  };
}

function createBallGeometry(radius) {
  const geometry = new THREE.IcosahedronGeometry(radius, 1);
  const base = new THREE.IcosahedronGeometry(1, 0).attributes.position;
  const pentagonCenters = [];
  for (let i = 0; i < base.count; i++) pentagonCenters.push(new THREE.Vector3().fromBufferAttribute(base, i).normalize());

  const position = geometry.attributes.position;
  const colors = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1);
    c.fromBufferAttribute(position, i + 2);
    const centroid = a.add(b).add(c).normalize();
    const isPentagon = pentagonCenters.some((center) => center.dot(centroid) > 0.9);
    const shade = isPentagon ? 0.08 : 0.96;
    for (let v = 0; v < 3; v++) colors.push(shade, shade, shade);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

function buildGoal() {
  const white = '#ffffff';
  const net = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.95, 0.6, 6, 4, 3),
    new THREE.MeshBasicMaterial({ color: '#ffffff', wireframe: true, transparent: true, opacity: 0.35 }),
  );
  net.position.set(0, 0.5, -0.32);
  const posts = [
    box(0.08, 1.0, 0.08, white, [-0.8, 0.5, 0]),
    box(0.08, 1.0, 0.08, white, [0.8, 0.5, 0]),
    box(1.68, 0.08, 0.08, white, [0, 1.0, 0]),
  ];
  return { net, posts };
}

const BALL_RADIUS = 0.32;
const BALL_REST_Z = 0.6;
const BALL_GOAL_Z = -0.75;

/** Trajeto do chute: entra no gol (0–30%), fica parada na rede e volta rolando (60–100%). */
function kickTravel(p) {
  if (p < 0.3) return easeOutCubic(p / 0.3);
  if (p < 0.6) return 1;
  return 1 - easeInOutCubic((p - 0.6) / 0.4);
}

function buildBall() {
  const group = createHotspot('joga10', 'JOGA10', [2.9, 0, 0.6], { markerY: 1.5, zoom: 2.2, focusY: 0.5 });
  const ball = new THREE.Mesh(
    createBallGeometry(BALL_RADIUS),
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.6 }),
  );
  ball.castShadow = true;
  ball.position.set(0, BALL_RADIUS, BALL_REST_Z);
  const { net, posts } = buildGoal();
  const goal = new THREE.Group();
  goal.position.set(0, 0, -0.5);
  goal.add(net, ...posts);
  group.add(ball, goal);

  const kick = createReaction(2.4);
  let bouncePhase = 0;
  let kicking = false;

  return {
    group,
    react: kick.trigger,
    animate(time) {
      const p = kick.progress(time);
      if (p === null) {
        if (kicking) bouncePhase = time;
        kicking = false;
        ball.position.z = BALL_REST_Z;
        ball.position.y = BALL_RADIUS + Math.abs(Math.sin((time - bouncePhase) * 2.4)) * 0.35;
        ball.rotation.set(time * 0.8, time * 0.5, 0);
        net.scale.z = 1;
        return;
      }
      kicking = true;
      const travel = kickTravel(p);
      ball.position.z = BALL_REST_Z + (BALL_GOAL_Z - BALL_REST_Z) * travel;
      ball.position.y = BALL_RADIUS + (p < 0.3 ? Math.sin((Math.PI * p) / 0.3) * 0.45 : 0);
      ball.rotation.x = -travel * 9;
      const netHit = p > 0.25 && p < 0.5 ? Math.sin(((p - 0.25) / 0.25) * Math.PI) : 0;
      net.scale.z = 1 + netHit * 0.35;
    },
  };
}

const DOOR_REST_ANGLE = 1.05;

function buildDoor() {
  const group = createHotspot('escritorio', 'Escritório virtual', [-4.95, 0, -1.2], { markerY: 3.5, zoom: 2.0, focusY: 1.5 });
  const portalMaterial = new THREE.MeshStandardMaterial({ color: '#2a1f5c', emissive: '#7c5cff', emissiveIntensity: 1 });
  const portal = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.95), portalMaterial);
  portal.rotation.y = Math.PI / 2;
  portal.position.set(0.02, 1.48, 0);

  const hinge = new THREE.Group();
  hinge.position.set(0.04, 0, -0.75);
  hinge.rotation.y = DOOR_REST_ANGLE;
  hinge.add(
    box(0.08, 2.92, 1.48, PALETTE.wood, [0, 1.46, 0.74]),
    box(0.1, 0.08, 0.08, PALETTE.lamp, [0.08, 1.4, 1.3]),
  );

  group.add(
    portal,
    hinge,
    box(0.14, 3.0, 0.12, PALETTE.trim, [0.03, 1.5, -0.81]),
    box(0.14, 3.0, 0.12, PALETTE.trim, [0.03, 1.5, 0.81]),
    box(0.14, 0.12, 1.74, PALETTE.trim, [0.03, 3.06, 0]),
  );

  const open = createReaction(2.4);
  return {
    group,
    react: open.trigger,
    animate(time) {
      const p = open.progress(time);
      const swing = p === null ? 0 : Math.sin(Math.PI * p);
      hinge.rotation.y = DOOR_REST_ANGLE + easeOutCubic(swing) * 0.45;
      portalMaterial.emissiveIntensity = 0.75 + Math.sin(time * 1.6) * 0.3 + swing * 1.4;
    },
  };
}
