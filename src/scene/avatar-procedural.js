import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { group, mat } from './kit.js';

/**
 * Corpo do avatar feito em código (formas arredondadas). É a reserva quando o avatar.glb não carrega.
 * Recebe a cada quadro o "frame" de createAvatar e traduz em poses das juntas.
 */

/** Cores tiradas das fotos: cabelo e barba escuros, óculos pretos, camiseta marinho, jeans e tênis claro. */
const LOOK = {
  skin: '#efc19c',
  skinShade: '#e2aa86',
  hair: '#2a1c15',
  beard: '#33231a',
  eyes: '#1d1b1a',
  teeth: '#ffffff',
  glasses: '#15171c',
  shirt: '#26314a',
  jeans: '#4a6489',
  shoes: '#f1ede6',
  sole: '#c9c2b6',
};

const HIP_HEIGHT = 0.74;
const WALK_SPEED = 2.4;
const STRIDE = 2.1;
const POSE_DAMPING = 14;

// ---------- Modelo ----------

/** Estilo "chibi 3D": superfícies lisas e um pouco acetinadas, cabeça grande e corpo pequeno. */
const SMOOTH = { flatShading: false, roughness: 0.6 };

function part(geometry, color, [x, y, z] = [0, 0, 0], scale = null, options = {}) {
  const mesh = new THREE.Mesh(geometry, mat(color, { ...SMOOTH, ...options }));
  mesh.position.set(x, y, z);
  if (scale) mesh.scale.set(...scale);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

const capsule = (radius, length) => new THREE.CapsuleGeometry(radius, length, 8, 20);
const sphere = (radius, thetaLength = Math.PI) => new THREE.SphereGeometry(radius, 32, 24, 0, Math.PI * 2, 0, thetaLength);
const rounded = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 4, r);

/** Sola, corpo do tênis e biqueira: bem robustos, como em personagem de brinquedo. */
function buildShoe() {
  return [
    part(rounded(0.25, 0.15, 0.38, 0.07), LOOK.shoes, [0, -0.33, 0.06]),
    part(rounded(0.27, 0.06, 0.41, 0.03), LOOK.sole, [0, -0.39, 0.06]),
    part(rounded(0.2, 0.03, 0.14, 0.012), LOOK.shirt, [0, -0.25, 0.1]),
  ];
}

function buildLeg(side) {
  const hip = group([side * 0.13, 0, 0]);
  const knee = group([0, -0.32, 0], part(capsule(0.11, 0.1), LOOK.jeans, [0, -0.13, 0]), ...buildShoe());
  hip.add(part(capsule(0.125, 0.12), LOOK.jeans, [0, -0.16, 0]), knee);
  return { hip, knee };
}

function buildArm(side) {
  const shoulder = group([side * 0.3, 0.5, 0]);
  const elbow = group(
    [0, -0.27, 0],
    part(capsule(0.065, 0.12), LOOK.skin, [0, -0.11, 0]),
    part(sphere(0.085), LOOK.skin, [0, -0.26, 0], [1, 1.1, 0.85]),
  );
  shoulder.add(
    part(capsule(0.105, 0.08), LOOK.shirt, [0, -0.05, 0]),
    part(capsule(0.066, 0.1), LOOK.skin, [0, -0.19, 0]),
    elbow,
  );
  return { shoulder, elbow, side };
}

/** Tronco torneado: quadril mais largo, ombros arredondados. */
function buildTorso() {
  const profile = [
    [0, -0.02],
    [0.26, -0.01],
    [0.3, 0.1],
    [0.3, 0.32],
    [0.27, 0.5],
    [0.18, 0.6],
    [0.08, 0.64],
    [0, 0.65],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const shirt = part(new THREE.LatheGeometry(profile, 32), LOOK.shirt, [0, 0.02, 0], [1, 1, 0.74]);
  const pants = part(rounded(0.5, 0.2, 0.36, 0.09), LOOK.jeans, [0, 0.0, 0]);
  return [pants, shirt, part(new THREE.CylinderGeometry(0.09, 0.1, 0.1, 16), LOOK.skin, [0, 0.66, 0])];
}

// Crânio: elipsoide. onFace() acha um ponto na superfície dele, para "colar" olhos, óculos e boca.
const SKULL = { radius: 0.46, center: [0, 0.42, 0], scale: [1, 0.95, 0.92] };

function onFace(x, y, lift = 0) {
  const [, cy] = SKULL.center;
  const [, sy, sz] = SKULL.scale;
  const r = SKULL.radius + lift;
  const dy = (y - cy) / sy;
  return [x, y, sz * Math.sqrt(Math.max(0, r * r - x * x - dy * dy))];
}

/** Casca concêntrica ao crânio (cabelo e barba "vestem" a cabeça). */
function shell(radius, color, { phiStart = 0, phiLength = Math.PI * 2, thetaStart = 0, thetaLength = Math.PI }) {
  const geometry = new THREE.SphereGeometry(radius, 40, 24, phiStart, phiLength, thetaStart, thetaLength);
  return part(geometry, color, SKULL.center, SKULL.scale, { side: THREE.DoubleSide });
}

function roundedRect(width, height, radius) {
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + height - radius);
  shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  shape.lineTo(x + radius, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);
  return shape;
}

/** Armação preta retangular com cantos arredondados, inclinada para acompanhar o rosto. */
function buildGlasses() {
  const frame = roundedRect(0.25, 0.17, 0.055);
  frame.holes.push(roundedRect(0.2, 0.12, 0.035));
  const geometry = new THREE.ExtrudeGeometry(frame, { depth: 0.02, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 8 });
  const parts = [];
  [-1, 1].forEach((side) => {
    const lens = part(geometry, LOOK.glasses, onFace(side * 0.15, 0.47, 0.045), null, { roughness: 0.35 });
    lens.rotation.y = side * 0.32;
    const temple = part(rounded(0.025, 0.025, 0.36, 0.01), LOOK.glasses, [side * 0.415, 0.49, 0.17]);
    temple.rotation.y = side * -0.08;
    parts.push(lens, temple);
  });
  const bridge = part(capsule(0.014, 0.05), LOOK.glasses, onFace(0, 0.49, 0.05));
  bridge.rotation.z = Math.PI / 2;
  parts.push(bridge);
  return parts;
}

function buildEyes() {
  return [-1, 1].map((side) => {
    const eye = part(sphere(0.05), LOOK.eyes, onFace(side * 0.15, 0.47, -0.012), [0.8, 1.15, 0.55], { roughness: 0.25 });
    const shine = part(sphere(0.016), '#ffffff', [0.016, 0.022, 0.035], null, { roughness: 0.2 });
    eye.add(shine);
    return eye;
  });
}

/** Sorriso aberto: meia elipse branca colada na barba. */
function buildSmile() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.11, 0);
  shape.lineTo(0.11, 0);
  shape.absellipse(0, 0, 0.11, 0.065, 0, Math.PI, true);
  const smile = part(new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: false, curveSegments: 16 }), LOOK.teeth, onFace(0, 0.27, 0.012));
  return smile;
}

function buildHair() {
  return [
    // Calota justa no alto da cabeça e nuca curta (degradê), deixando as orelhas e as laterais livres.
    shell(0.49, LOOK.hair, { thetaLength: Math.PI * 0.36 }),
    shell(0.475, LOOK.hair, { phiStart: Math.PI / 2 + 1.5, phiLength: Math.PI * 2 - 3.0, thetaLength: Math.PI * 0.56 }),
    // Topete: mechas arredondadas jogadas para o lado.
    ...[
      [-0.14, 0.86, 0.2, 0.5],
      [0.06, 0.9, 0.22, 0.25],
      [0.22, 0.84, 0.14, -0.1],
    ].map(([x, y, z, tilt]) => {
      const lock = part(sphere(0.17), LOOK.hair, [x, y, z], [1.15, 0.6, 1.35], { roughness: 0.5 });
      lock.rotation.set(-0.35, 0, tilt);
      return lock;
    }),
  ];
}

function buildBeard() {
  const mustache = [-1, 1].map((side) => {
    const half = part(capsule(0.035, 0.07), LOOK.beard, onFace(side * 0.055, 0.325, 0.01));
    half.rotation.z = Math.PI / 2 - side * 0.25;
    return half;
  });
  return [
    shell(0.478, LOOK.beard, { phiStart: Math.PI / 2 - 1.6, phiLength: 3.2, thetaStart: Math.PI * 0.62, thetaLength: Math.PI * 0.38 }),
    part(sphere(0.2), LOOK.beard, [0, 0.06, 0.22], [1.05, 0.65, 0.85]),
    ...mustache,
  ];
}

function buildHead() {
  const eyes = buildEyes();
  const brows = [-1, 1].map((side) => {
    const brow = part(capsule(0.028, 0.1), LOOK.hair, onFace(side * 0.15, 0.6, 0.012));
    brow.rotation.set(0, side * 0.3, Math.PI / 2 + side * 0.1);
    return brow;
  });
  const head = group(
    [0, 0.66, 0],
    part(sphere(SKULL.radius), LOOK.skin, SKULL.center, SKULL.scale),
    ...buildHair(),
    ...buildBeard(),
    buildSmile(),
    part(sphere(0.06), LOOK.skinShade, onFace(0, 0.4, 0.01), [1, 0.85, 0.9]),
    ...[-1, 1].map((side) => part(sphere(0.09), LOOK.skin, [side * 0.455, 0.42, 0.02], [0.5, 1, 0.75])),
    ...brows,
    ...eyes,
    ...buildGlasses(),
  );
  // Cabelo e óculos fariam sombra no próprio rosto e o deixariam escuro: só o crânio projeta sombra (no chão).
  head.traverse((object) => {
    object.receiveShadow = false;
    object.castShadow = object === head.children[0];
  });
  return { head, eyes };
}

function buildBody() {
  const legs = [buildLeg(1), buildLeg(-1)];
  const arms = [buildArm(1), buildArm(-1)];
  const { head, eyes } = buildHead();
  const torso = group([0, 0, 0], ...buildTorso(), head, ...arms.map((arm) => arm.shoulder));
  const hips = group([0, HIP_HEIGHT, 0], torso, ...legs.map((leg) => leg.hip));
  const rig = group([0, 0, 0], hips);
  return { rig, torso, head, eyes, legs, arms };
}

// ---------- Poses ----------

/** Pose neutra. arms: [frente/trás, abertura lateral, cotovelo]; legs: [quadril, joelho]. Índice 0 = lado esquerdo. */
function basePose() {
  return {
    y: 0,
    lean: 0,
    head: [0, 0, 0],
    legs: [
      [0, 0],
      [0, 0],
    ],
    arms: [
      [0, 0.08, 0],
      [0, 0.08, 0],
    ],
  };
}

function idlePose(t) {
  const pose = basePose();
  pose.y = Math.sin(t * 2) * 0.012;
  pose.head[1] = Math.sin(t * 0.5) * 0.25;
  pose.arms.forEach((arm) => (arm[1] = 0.08 + Math.sin(t * 2) * 0.02));
  return pose;
}

function walkPose(stride) {
  const pose = basePose();
  const swing = Math.sin(stride);
  pose.lean = 0.08;
  pose.y = Math.abs(Math.cos(stride)) * 0.05 - 0.02;
  pose.legs = [
    [swing * 0.6, Math.max(0, -Math.sin(stride - 0.6)) * 0.9],
    [-swing * 0.6, Math.max(0, Math.sin(stride - 0.6)) * 0.9],
  ];
  pose.arms = [
    [-swing * 0.5, 0.1, -0.35],
    [swing * 0.5, 0.1, -0.35],
  ];
  return pose;
}

function typingArms(pose, t, shoulder, bend) {
  pose.arms = [0, 1].map((i) => [shoulder, 0.12, bend + Math.sin(t * 16 + i * Math.PI) * 0.12]);
}

/** Aponta para o quadro olhando para cima, com a outra mão na cintura. */
function pointPose(t) {
  const pose = idlePose(t);
  pose.head = [-0.4, 0, 0];
  pose.arms = [
    [0.15, 0.55, -1.2],
    [-2.3, 0.15, Math.sin(t * 3) * 0.08],
  ];
  return pose;
}

/** Mão no queixo, estica o braço para mexer a peça (impacto em 1,1 s) e volta a pensar. */
function thinkPose(t) {
  const pose = idlePose(t);
  pose.head = [0.3, 0, 0.15];
  const reaching = t > 0.9 && t < 1.6;
  pose.lean = reaching ? 0.25 : 0.05;
  pose.arms = [
    [-0.5, -0.05, -1.4],
    reaching ? [-2.1, 0.05, -0.2] : [-0.5, -0.05, -2.3 + Math.sin(t * 4) * 0.08],
  ];
  return pose;
}

function typeStandingPose(t) {
  const pose = idlePose(t);
  pose.head = [0.12, 0, 0];
  pose.lean = 0.15;
  typingArms(pose, t, -2.2, -0.05);
  return pose;
}

/** Prepara, chuta (impacto em 0,45 s) e comemora com os braços para cima. */
function kickPose(t) {
  const pose = idlePose(t);
  if (t < 0.35) {
    pose.legs[1] = [0.7, 0.9];
    pose.arms = [
      [0, 0.6, -0.2],
      [0, 0.6, -0.2],
    ];
    pose.lean = -0.1;
  } else if (t < 0.65) {
    pose.legs[1] = [-1.3, 0.1];
    pose.arms = [
      [-0.6, 0.4, -0.3],
      [0.4, 0.6, -0.2],
    ];
    pose.lean = -0.15;
  } else if (t > 1.0 && t < 2.3) {
    pose.arms = [
      [-2.9, 0.3, 0],
      [-2.9, 0.3, 0],
    ];
    pose.y = Math.abs(Math.sin((t - 1.0) * 7)) * 0.22;
  }
  return pose;
}

function wavePose(t) {
  const pose = idlePose(t);
  if (t < 2.6) pose.arms[1] = [-0.2, 2.6 + Math.sin(t * 9) * 0.25, -0.3];
  pose.head[1] = 0;
  return pose;
}

function seatedPose(t, sit, typing) {
  const pose = idlePose(t);
  pose.legs = [0, 1].map(() => [-1.5 * sit, 1.45 * sit]);
  if (typing) {
    typingArms(pose, t, -1.75, -0.25);
    pose.head = [0.15, 0, 0];
  }
  return pose;
}

const ACTION_POSES = {
  point: pointPose,
  think: thinkPose,
  type: typeStandingPose,
  kick: kickPose,
  wave: wavePose,
};

export function createProceduralBody({ reduceMotion }) {
  const body = buildBody();
  let stride = 0;

  function applyPose(pose, k) {
    const lerp = (from, to) => from + (to - from) * k;
    body.rig.position.y = lerp(body.rig.position.y, pose.y);
    body.torso.rotation.x = lerp(body.torso.rotation.x, pose.lean);
    body.head.rotation.x = lerp(body.head.rotation.x, pose.head[0]);
    body.head.rotation.y = lerp(body.head.rotation.y, pose.head[1]);
    body.head.rotation.z = lerp(body.head.rotation.z, pose.head[2]);
    body.legs.forEach((leg, i) => {
      leg.hip.rotation.x = lerp(leg.hip.rotation.x, pose.legs[i][0]);
      leg.knee.rotation.x = lerp(leg.knee.rotation.x, pose.legs[i][1]);
    });
    body.arms.forEach((arm, i) => {
      const [swing, spread, bend] = pose.arms[i];
      arm.shoulder.rotation.x = lerp(arm.shoulder.rotation.x, swing);
      arm.shoulder.rotation.z = lerp(arm.shoulder.rotation.z, arm.side * spread);
      arm.elbow.rotation.x = lerp(arm.elbow.rotation.x, bend);
    });
  }

  function blink(clock) {
    const closed = !reduceMotion && clock % 4.2 < 0.12;
    body.eyes.forEach((eye) => (eye.scale.y = closed ? 0.15 : 1.15));
  }

  function choosePose(frame) {
    if (frame.mode === 'walk') {
      stride += frame.delta * WALK_SPEED * STRIDE;
      return walkPose(stride);
    }
    if (frame.seat) {
      const pose = seatedPose(frame.clock, frame.seat.amount, frame.seat.typing);
      pose.y = frame.seat.y + (frame.seat.typing ? pose.y : 0);
      return pose;
    }
    if (frame.mode === 'action') return ACTION_POSES[frame.action](frame.t);
    return idlePose(frame.clock);
  }

  return {
    object: body.rig,
    walkSpeed: WALK_SPEED,
    /** Quanto o corpo desce para o quadril encostar num assento na altura seatY. */
    sitDrop: (seatY) => seatY + 0.12 - HIP_HEIGHT,
    update(frame) {
      const pose = choosePose(frame);
      const k = reduceMotion ? 1 : 1 - Math.exp(-frame.delta * POSE_DAMPING);
      applyPose(pose, k);
      // A cadeira e o assento pedem a altura exata; o resto das juntas é suavizado.
      if (frame.seat) body.rig.position.y = pose.y;
      blink(frame.clock);
    },
  };
}
