import * as THREE from 'three';
import { group } from './kit.js';
import { createProceduralBody } from './avatar-procedural.js';
import { createSkinnedBody } from './avatar-skinned.js';

const TURN_DAMPING = 9;

/** Ponto central da sala: toda caminhada passa por ele, o que evita atravessar a mesa e a estante. */
const HUB = [0.2, -0.5];
const HOME = { stand: [-1.4, 1.2], yaw: Math.PI / 4 };

/**
 * Onde o avatar para diante de cada objeto. approach são pontos de passagem a partir do HUB,
 * face é o ponto para onde ele olha e action, a animação que faz ao chegar.
 */
const SPOTS = {
  sobre: { approach: [[-2.3, -2.0]], stand: [-2.6, -3.1], face: [-2.6, -5], action: 'point' },
  formacao: { approach: [], stand: [-3.55, 0.65], face: [-5, 0.65], action: 'point' },
  trabalho: { approach: [[1.4, -1.4]], stand: [1.2, -2.25], face: [0.3, -2.25], action: 'sit' },
  xadrez: { approach: [[1.5, -1.5]], stand: [1.3, -2.35], face: [1.75, -3.35], action: 'think' },
  financeiro: { approach: [[-1.1, -1.5]], stand: [-1.1, -2.3], face: [-1.15, -3.35], action: 'type' },
  joga10: { approach: [[1.8, 2.2]], stand: [2.9, 1.95], face: [2.9, 0], action: 'kick' },
  escritorio: { approach: [], stand: [-3.4, -0.5], face: [-4.95, -1.2], action: 'wave' },
};

/** Momento (s após chegar) em que o painel abre (readyAt) e em que o objeto reage (impactAt). */
const ACTIONS = {
  point: { impactAt: 0.3 },
  think: { impactAt: 1.1 },
  type: { impactAt: 0.3 },
  kick: { impactAt: 0.45 },
  wave: { impactAt: 0.15 },
  sit: { impactAt: 2.0, readyAt: 1.3 },
};

const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
const phase = (t, start, end) => ease(THREE.MathUtils.clamp((t - start) / (end - start), 0, 1));

function dampAngle(current, target, k) {
  const diff = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + diff * k;
}

function yawTowards([fromX, fromZ], [toX, toZ]) {
  return Math.atan2(toX - fromX, toZ - fromZ);
}

/**
 * Avatar do Leonardo: anda até o objeto clicado e faz uma animação ali.
 * - model: o avatar.glb carregado; sem ele, usa o corpo feito em código.
 * - goTo(id, { onArrive, onImpact }): onArrive quando chega (abre o painel),
 *   onImpact no momento em que ele "mexe" no objeto (dispara a reação).
 * - chair: a cadeira da sala, que ele gira para sentar diante do monitor.
 *
 * Este módulo cuida de onde ele está e do que está fazendo; o corpo (body) traduz isso em pose.
 */
export function createAvatar({ chair, reduceMotion, model = null }) {
  const body = model ? createSkinnedBody(model, { reduceMotion }) : createProceduralBody({ reduceMotion });
  const object = group([HOME.stand[0], 0, HOME.stand[1]], body.object);
  object.rotation.y = HOME.yaw;
  object.name = 'avatar';

  const position = new THREE.Vector2(...HOME.stand);
  let yaw = HOME.yaw;
  let mode = 'idle';
  let clock = 0;
  let modeStart = 0;
  let path = [];
  let target = null;
  let current = null;
  let callbacks = {};
  let fired = {};
  let seatHeight = null;
  let leaveFrom = null;
  const chairPosition = new THREE.Vector2(chair.position.x, chair.position.z);

  /** Mede a altura do assento com um raio de cima para baixo (o modelo .glb e o feito em código diferem). */
  function measureSeat() {
    chair.updateWorldMatrix(true, true);
    const raycaster = new THREE.Raycaster(
      new THREE.Vector3(chair.position.x, 5, chair.position.z),
      new THREE.Vector3(0, -1, 0),
    );
    const hit = raycaster.intersectObject(chair, true).find((item) => item.point.y < 1.4);
    return hit ? hit.point.y : 0.95;
  }

  /** Posição do quadril no assento quando a cadeira está girada em `rotation` (a frente dela olha para -z). */
  function seatPoint(rotation) {
    const back = 0.12;
    return new THREE.Vector2(
      chairPosition.x + Math.sin(rotation) * back,
      chairPosition.y + Math.cos(rotation) * back,
    );
  }

  /** O quanto está sentado (0 a 1), se digita e a altura do corpo nesse momento. */
  function seated(amount, typing) {
    seatHeight ??= measureSeat();
    return { amount, typing, y: body.sitDrop(seatHeight) * amount };
  }

  function setMode(next) {
    mode = next;
    modeStart = clock;
  }

  function buildPath(spot) {
    const back = current ? [...current.approach].reverse() : [];
    const points = mode === 'walk' ? [HUB] : [...back, HUB];
    return [...points, ...spot.approach, spot.stand].map(([x, z]) => new THREE.Vector2(x, z));
  }

  function goTo(id, handlers = {}) {
    const spot = SPOTS[id];
    if (!spot) return handlers.onArrive?.();
    callbacks = handlers;
    fired = {};

    if (reduceMotion) return jumpTo(spot);

    // Já está ali: repete a animação (sentado, só dispara de novo a reação).
    if (mode === 'action' && current === spot) {
      if (spot.action !== 'sit') return setMode('action');
      fired = { arrive: true, impact: true };
      return fireAll();
    }
    // Ainda levantando da cadeira: termina de levantar e segue para o novo destino.
    if (mode === 'leave') {
      path = [HUB, ...spot.approach, spot.stand].map(([x, z]) => new THREE.Vector2(x, z));
      target = spot;
      return;
    }

    const wasSeated = mode === 'action' && current?.action === 'sit';
    path = buildPath(spot);
    target = spot;
    if (wasSeated) {
      leaveFrom = current;
      setMode('leave');
    } else {
      setMode('walk');
    }
    current = null;
  }

  /** Movimento reduzido: aparece direto no lugar, já na pose final. */
  function jumpTo(spot) {
    target = spot;
    current = spot;
    chair.userData.held = spot.action === 'sit';
    if (spot.action === 'sit') {
      chair.rotation.y = 0;
      position.copy(seatPoint(0));
      yaw = Math.PI;
    } else {
      position.set(...spot.stand);
      yaw = yawTowards(spot.stand, spot.face);
    }
    setMode('action');
    fired = { arrive: true, impact: true };
    fireAll();
  }

  function fireAll() {
    callbacks.onArrive?.();
    callbacks.onImpact?.();
  }

  function fire(name, ready) {
    if (fired[name] || !ready) return;
    fired[name] = true;
    (name === 'arrive' ? callbacks.onArrive : callbacks.onImpact)?.();
  }

  function walk(delta) {
    let budget = body.walkSpeed * delta;
    let heading = null;
    while (budget > 0 && path.length) {
      const offset = path[0].clone().sub(position);
      const distance = offset.length();
      if (distance > 0.001) heading = Math.atan2(offset.x, offset.y);
      if (distance <= budget) {
        position.copy(path.shift());
        budget -= distance;
      } else {
        position.addScaledVector(offset, budget / distance);
        budget = 0;
      }
    }
    if (heading !== null) yaw = dampAngle(yaw, heading, 1 - Math.exp(-delta * TURN_DAMPING));
    if (!path.length) {
      current = target;
      setMode('action');
    }
  }

  /** Levanta da cadeira: gira para o lado e desce do assento antes de começar a andar. */
  function leave(t) {
    const swing = phase(t, 0, 0.5);
    const rotation = THREE.MathUtils.lerp(0, -Math.PI / 2, swing);
    chair.rotation.y = rotation;
    const stand = new THREE.Vector2(...leaveFrom.stand);
    const getUp = phase(t, 0.5, 0.9);
    position.lerpVectors(seatPoint(rotation), stand, getUp);
    yaw = rotation + Math.PI;
    if (t >= 0.9) {
      chair.userData.held = false;
      setMode('walk');
    }
    return seated(1 - getUp, false);
  }

  /** Senta: a cadeira gira até ele, ele se vira, encaixa no assento e a cadeira volta para a mesa. */
  function sit(t) {
    if (!chair.userData.held) {
      chair.userData.held = true;
      chair.userData.from = chair.rotation.y;
    }
    const stand = new THREE.Vector2(...current.stand);
    const turnChair = phase(t, 0, 0.45);
    const toDesk = phase(t, 1.3, 2.0);
    const rotation =
      t < 1.3
        ? THREE.MathUtils.lerp(chair.userData.from, -Math.PI / 2, turnChair)
        : THREE.MathUtils.lerp(-Math.PI / 2, 0, toDesk);
    chair.rotation.y = rotation;

    const sitDown = phase(t, 0.7, 1.2);
    if (t < 1.3) {
      position.lerpVectors(stand, seatPoint(-Math.PI / 2), sitDown);
      const turn = phase(t, 0.3, 0.7);
      yaw = -Math.PI / 2 + turn * Math.PI;
    } else {
      position.copy(seatPoint(rotation));
      yaw = rotation + Math.PI;
    }
    return seated(sitDown, t > 2.0);
  }

  /** Roda a ação do lugar atual e devolve o estado de "sentado" quando for o caso. */
  function act(t, delta) {
    const action = ACTIONS[current.action];
    fire('arrive', t >= (action.readyAt ?? 0));
    fire('impact', t >= action.impactAt);
    if (current.action === 'sit') return sit(t);
    yaw = dampAngle(yaw, yawTowards(current.stand, current.face), 1 - Math.exp(-delta * TURN_DAMPING));
    return null;
  }

  function update(delta) {
    if (!reduceMotion) clock += delta;
    // Movimento reduzido: o relógio não anda e as ações ficam direto na pose final.
    const t = reduceMotion ? 99 : clock - modeStart;
    const currentMode = mode;
    let seat = null;
    if (mode === 'walk') walk(delta);
    else if (mode === 'leave') seat = leave(t);
    else if (mode === 'action') seat = act(t, delta);

    object.position.x = position.x;
    object.position.z = position.y;
    yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    object.rotation.y = yaw;

    body.update({
      mode: currentMode === 'leave' ? 'action' : currentMode,
      action: current?.action ?? null,
      t,
      clock,
      delta,
      seat,
    });
  }

  return { object, goTo, update };
}
