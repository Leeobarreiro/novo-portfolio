import '@fontsource-variable/fredoka';
import '@fontsource-variable/nunito';
import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildRoom } from './scene/room.js';
import { buildHotspots } from './scene/hotspots.js';
import { createLighting } from './scene/lighting.js';
import { createIntro } from './scene/intro.js';
import { createDust } from './scene/dust.js';
import { createAvatar } from './scene/avatar.js';
import { loadAvatarModel } from './scene/avatar-skinned.js';
import { loadModels } from './scene/models.js';
import { createCameraRig } from './camera-rig.js';
import { setupPicking } from './picking.js';
import { createUI } from './ui.js';

const CAMERA_TARGET = new THREE.Vector3(0, 1.3, -0.4);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ui = createUI();

if (ui.isSimpleMode() || !supportsWebGL()) ui.show2D();
else start3D();

function supportsWebGL() {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'));
  } catch {
    return false;
  }
}

/** O quadro "Olá!" é desenhado num canvas: a fonte precisa estar carregada antes. */
async function loadPosterFont() {
  try {
    await document.fonts.load('700 44px "Fredoka Variable"');
  } catch {
    // Sem a fonte, o canvas usa a fonte reserva definida em textures.js.
  }
}

function createRenderer(canvas) {
  // stencil: a janela recorta a vista de fora; autoClear desligado porque a cena tem duas passadas.
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, stencil: true });
  renderer.autoClear = false;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  return renderer;
}

function createControls(camera, canvas) {
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(CAMERA_TARGET);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minAzimuthAngle = 0.15;
  controls.maxAzimuthAngle = 1.42;
  controls.minPolarAngle = 0.7;
  controls.maxPolarAngle = 1.3;
  controls.minZoom = 0.8;
  controls.maxZoom = 4;
  controls.update();
  return controls;
}

/** Mantém a sala inteira visível tanto em tela larga quanto em celular em pé. */
function resize(renderer, camera) {
  const width = innerWidth;
  const height = innerHeight;
  const aspect = width / height;
  const viewSize = Math.max(11.5, 15.5 / aspect);
  Object.assign(camera, {
    left: (-viewSize * aspect) / 2,
    right: (viewSize * aspect) / 2,
    top: viewSize / 2,
    bottom: -viewSize / 2,
  });
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
}

async function start3D() {
  document.body.classList.add('carregando');
  const [models, avatarModel] = await Promise.all([loadModels(), loadAvatarModel(), loadPosterFont()]);
  document.body.classList.remove('carregando');

  const canvas = document.getElementById('cena');
  const renderer = createRenderer(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  camera.position.set(12, 11, 12).add(CAMERA_TARGET);

  const controls = createControls(camera, canvas);
  const room = buildRoom(models);
  scene.add(room.group);
  const spots = buildHotspots(scene, { reduceMotion, models });
  const dust = createDust();
  scene.add(dust.object);
  const avatar = createAvatar({ chair: room.refs.chair, reduceMotion, model: avatarModel });
  scene.add(avatar.object);

  const lighting = createLighting(scene, room.refs);
  lighting.setNight(ui.isNight(), true);
  ui.onThemeChange((night) => lighting.setNight(night, reduceMotion));

  const intro = reduceMotion ? null : createIntro([...room.props, ...spots.hotspots, avatar.object]);
  const rig = createCameraRig(camera, controls, { reduceMotion });

  resize(renderer, camera);
  addEventListener('resize', () => resize(renderer, camera));

  const picking = setupPicking({
    canvas,
    camera,
    hotspots: spots.hotspots,
    onHover: (hotspot, event) =>
      hotspot ? ui.showTooltip(hotspot.userData.label, event.clientX, event.clientY) : ui.hideTooltip(),
    onClick: (hotspot) => select(hotspot.userData.id),
  });

  let panelOpen = false;

  /** O avatar caminha até o objeto; o painel e a câmera só vêm quando ele chega. */
  function select(id) {
    const hotspot = spots.hotspots.find((item) => item.userData.id === id);
    if (!hotspot) return;
    picking.clearHover();
    spots.select(id);
    if (panelOpen) {
      // Volta a câmera para a sala inteira para a caminhada aparecer.
      ui.closePanel();
      rig.reset();
      panelOpen = false;
    }
    avatar.goTo(id, {
      onArrive() {
        ui.openPanel(id);
        panelOpen = true;
        rig.focus(hotspot, ui.panelOffset(), { width: innerWidth });
      },
      onImpact: () => spots.react(id),
    });
  }

  ui.onSelect(select);
  ui.onClose(() => {
    ui.closePanel();
    panelOpen = false;
    spots.clearSelection();
    rig.reset();
  });

  const timer = new THREE.Timer();
  renderer.setAnimationLoop((now) => {
    timer.update(now);
    const delta = Math.min(timer.getDelta(), 0.1);
    const elapsed = timer.getElapsed();
    const time = reduceMotion ? 0 : elapsed;
    room.update(time);
    spots.update(time, delta);
    avatar.update(delta);
    if (!reduceMotion) dust.update(time, delta);
    intro?.update(elapsed);
    lighting.update(delta);
    rig.update(now);
    controls.update();
    renderer.clear();
    renderer.render(scene, camera);
    room.refs.windowView.render(renderer, camera);
  });

  document.body.classList.add('modo-3d');

  // Só em desenvolvimento: facilita inspecionar a cena pelo console.
  if (import.meta.env.DEV) window.__cena = { scene, camera, controls, select };
}
