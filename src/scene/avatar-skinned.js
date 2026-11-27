import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * Corpo do avatar a partir do avatar.glb (gerado no Meshy, esqueleto Mixamo).
 * As animações do arquivo cuidam de andar e ficar parado; as ações em cada objeto
 * (sentar, digitar, chutar...) "miram" ossos numa direção por cima dessas animações.
 */

const AVATAR_URL = `${import.meta.env.BASE_URL}models/avatar.glb`;
const HEIGHT = 2.7;
const WALK_SPEED = 1.8;
/** Velocidade (unidades da sala por segundo) que o passo do clipe Walking representa nessa escala. */
const CLIP_WALK_SPEED = 1.35;
const BLEND_DAMPING = 8;
const POSE_DAMPING = 10;
const THIGH_PAD = 0.1;

export async function loadAvatarModel() {
  try {
    return await new GLTFLoader().loadAsync(AVATAR_URL);
  } catch (error) {
    console.warn('avatar.glb não carregou; usando o avatar feito em código.', error);
    return null;
  }
}

/** Pares osso → filho: a direção entre os dois é o que cada pose "mira". Ordem de pai para filho. */
const CHAINS = [
  ['Spine2', 'Neck'],
  ['Head', 'HeadTop_End'],
  ['LeftArm', 'LeftForeArm'],
  ['LeftForeArm', 'LeftHand'],
  ['RightArm', 'RightForeArm'],
  ['RightForeArm', 'RightHand'],
  ['LeftUpLeg', 'LeftLeg'],
  ['LeftLeg', 'LeftFoot'],
  ['RightUpLeg', 'RightLeg'],
  ['RightLeg', 'RightFoot'],
];

// ---------- Poses ----------
// Direções no espaço do avatar: +x é a esquerda dele, +y para cima, +z para a frente.

/** Monta o mapa osso → { dir, weight }. `side` 1 = esquerda, -1 = direita (espelha o x). */
function targets() {
  const map = {};
  const api = {
    set(bone, [x, y, z], weight = 1) {
      map[bone] = { dir: new THREE.Vector3(x, y, z).normalize(), weight };
      return api;
    },
    arm(side, upper, lower, weight = 1) {
      const name = side > 0 ? 'Left' : 'Right';
      api.set(`${name}Arm`, [upper[0] * side, upper[1], upper[2]], weight);
      return api.set(`${name}ForeArm`, [lower[0] * side, lower[1], lower[2]], weight);
    },
    leg(side, upper, lower, weight = 1) {
      const name = side > 0 ? 'Left' : 'Right';
      api.set(`${name}UpLeg`, [upper[0] * side, upper[1], upper[2]], weight);
      return api.set(`${name}Leg`, [lower[0] * side, lower[1], lower[2]], weight);
    },
    map,
  };
  return api;
}

const tap = (t, i) => Math.sin(t * 16 + i * Math.PI) * 0.12;

function typing(pose, t, upper, lower) {
  [1, -1].forEach((side, i) => pose.arm(side, upper, [lower[0], lower[1] + tap(t, i), lower[2]]));
  return pose;
}

/** Aponta para o quadro olhando para cima. */
function pointPose(t) {
  return targets()
    .set('Head', [0, 0.9, -0.4])
    .arm(-1, [0.25, 0.8, 0.55], [0.1, 0.9, 0.45 + Math.sin(t * 3) * 0.06]);
}

/** Mão no queixo, estica o braço para mexer a peça (impacto em 1,1 s) e volta a pensar. */
function thinkPose(t) {
  const reaching = t > 0.9 && t < 1.6;
  const pose = targets()
    .set('Spine2', [0, 1, reaching ? 0.3 : 0.1])
    .set('Head', [0, 0.93, 0.35])
    .arm(1, [0.15, -0.9, 0.4], [-0.85, 0.05, 0.5]);
  return reaching
    ? pose.arm(-1, [0.15, 0.35, 0.95], [0.05, 0.3, 0.95])
    : pose.arm(-1, [0.2, -0.55, 0.8], [-0.3, 0.9, 0.35 + Math.sin(t * 4) * 0.05]);
}

function typeStandingPose(t) {
  const pose = targets().set('Spine2', [0, 1, 0.12]).set('Head', [0, 0.95, 0.3]);
  return typing(pose, t, [0.25, 0.45, 0.9], [0.05, 0.35, 0.95]);
}

/** Prepara, chuta (impacto em 0,45 s) e comemora com os braços para cima. */
function kickPose(t) {
  const pose = targets();
  if (t < 0.35) {
    pose.leg(-1, [0.05, -0.8, -0.6], [0, -0.5, -0.85]).arm(1, [0.9, -0.4, 0], [0.9, -0.3, 0.2]).arm(-1, [0.9, -0.4, 0], [0.9, -0.3, 0.2]);
  } else if (t < 0.65) {
    pose.leg(-1, [0.05, -0.4, 0.92], [0.05, -0.3, 0.95]).set('Spine2', [0, 1, -0.15]);
  } else if (t > 1.0 && t < 2.3) {
    pose.arm(1, [0.35, 0.94, 0.05], [0.15, 1, 0.05]).arm(-1, [0.35, 0.94, 0.05], [0.15, 1, 0.05]);
  }
  return pose;
}

function wavePose(t) {
  const pose = targets();
  return t < 2.6 ? pose.arm(-1, [0.75, 0.65, 0.15], [0.15 - Math.sin(t * 9) * 0.45, 1, 0.1]) : pose;
}

function seatedPose(t, { amount, typing: isTyping }) {
  const pose = targets()
    .leg(1, [0.1, -0.1, 1], [0, -1, 0.1], amount)
    .leg(-1, [0.1, -0.1, 1], [0, -1, 0.1], amount);
  if (isTyping) typing(pose.set('Head', [0, 0.96, 0.25]), t, [0.25, 0.1, 1], [0.05, 0.3, 1]);
  return pose;
}

const ACTION_POSES = { point: pointPose, think: thinkPose, type: typeStandingPose, kick: kickPose, wave: wavePose };

/** Pulinhos da comemoração depois do gol. */
function hop(frame) {
  if (frame.mode !== 'action' || frame.action !== 'kick' || frame.t < 1.0 || frame.t > 2.3) return 0;
  return Math.abs(Math.sin((frame.t - 1.0) * 7)) * 0.25;
}

// ---------- Corpo ----------

function prepareModel(scene) {
  scene.traverse((object) => {
    if (!object.isMesh) return;
    object.castShadow = true;
    object.receiveShadow = false;
    // A pose muda bastante (sentado, braços para cima): não deixa o three esconder o corpo por engano.
    object.frustumCulled = false;
    // O mapa de metal do Meshy escurece tudo numa cena sem reflexos: o personagem é todo fosco.
    if (object.material) object.material.metalness = 0;
    if (object.material?.map) object.material.map.anisotropy = 4;
  });
  const size = new THREE.Box3().setFromObject(scene).getSize(new THREE.Vector3());
  scene.scale.setScalar(HEIGHT / size.y);
  return scene;
}

/** Gira o osso para que a direção osso→filho aponte para `target` (mundo), misturando com o peso. */
function createAimer() {
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const world = new THREE.Quaternion();
  const parent = new THREE.Quaternion();
  return function aim(bone, child, target, weight) {
    bone.getWorldPosition(from);
    child.getWorldPosition(to);
    rotation.setFromUnitVectors(to.sub(from).normalize(), target);
    bone.getWorldQuaternion(world);
    rotation.multiply(world);
    bone.parent.getWorldQuaternion(parent).invert().multiply(rotation);
    bone.quaternion.slerp(parent, weight);
    bone.updateMatrixWorld(true);
  };
}

export function createSkinnedBody(gltf, { reduceMotion }) {
  const model = prepareModel(gltf.scene);
  const rig = new THREE.Group();
  rig.add(model);

  const bone = (name) => model.getObjectByName(`mixamorig${name}`);
  const chains = CHAINS.map(([name, childName]) => ({ name, bone: bone(name), child: bone(childName), weight: 0, dir: new THREE.Vector3() }))
    .filter((chain) => chain.bone && chain.child);

  model.updateMatrixWorld(true);
  const hipsHeight = bone('Hips')?.getWorldPosition(new THREE.Vector3()).y ?? HEIGHT * 0.27;

  const mixer = new THREE.AnimationMixer(model);
  const clip = (word) => gltf.animations.find((item) => item.name.toLowerCase().includes(word));
  const idle = clip('idle') && mixer.clipAction(clip('idle')).play();
  const walk = clip('walk') && mixer.clipAction(clip('walk')).play();
  if (walk) walk.timeScale = WALK_SPEED / CLIP_WALK_SPEED;
  let walkWeight = 0;

  const aim = createAimer();
  const rootRotation = new THREE.Quaternion();
  const target = new THREE.Vector3();

  function blendClips(frame) {
    const goal = frame.mode === 'walk' ? 1 : 0;
    walkWeight = reduceMotion ? goal : THREE.MathUtils.lerp(walkWeight, goal, 1 - Math.exp(-frame.delta * BLEND_DAMPING));
    walk?.setEffectiveWeight(walkWeight);
    idle?.setEffectiveWeight(1 - walkWeight);
    mixer.update(reduceMotion ? 0 : frame.delta);
  }

  function choosePose(frame) {
    if (frame.seat) return seatedPose(frame.clock, frame.seat).map;
    if (frame.mode === 'action') return ACTION_POSES[frame.action]?.(frame.t).map ?? {};
    return {};
  }

  function applyPoses(frame) {
    const wanted = choosePose(frame);
    const k = reduceMotion ? 1 : 1 - Math.exp(-frame.delta * POSE_DAMPING);
    rig.updateWorldMatrix(true, true);
    rig.getWorldQuaternion(rootRotation);
    chains.forEach((chain) => {
      const goal = wanted[chain.name];
      if (goal) chain.dir.copy(goal.dir);
      chain.weight = THREE.MathUtils.lerp(chain.weight, goal?.weight ?? 0, k);
      if (chain.weight < 0.001) return;
      aim(chain.bone, chain.child, target.copy(chain.dir).applyQuaternion(rootRotation), chain.weight);
    });
  }

  return {
    object: rig,
    walkSpeed: WALK_SPEED,
    sitDrop: (seatY) => seatY + THIGH_PAD - hipsHeight,
    update(frame) {
      rig.position.y = (frame.seat ? frame.seat.y : 0) + hop(frame);
      blendClips(frame);
      applyPoses(frame);
    },
  };
}
