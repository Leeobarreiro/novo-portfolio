import * as THREE from 'three';

/**
 * Mundo de fora da janela.
 *
 * A câmera da sala olha de cima (~30° para baixo); por um buraco "de verdade" na parede só se veria
 * grama. Por isso a vista usa a técnica de portal: uma cena separada, renderizada por uma câmera
 * própria que fica na janela, acompanha o giro da câmera principal e olha para o horizonte.
 * O desenho fica restrito ao vão da janela pelo stencil buffer (máscara gravada na cena da sala).
 */

const STENCIL_REF = 1;
const WINDOW_VIEW_ANGLE = THREE.MathUtils.degToRad(34);
const GROUND_Y = -3.7; // o chão de fora fica na altura do piso da sala
const CLOUD_SPEED = 0.004;

/** Inclinação da câmera de fora conforme a altura da câmera principal (ângulo polar). */
const PITCH = { minPolar: 0.7, maxPolar: 1.3, high: -3, low: 13 };

/** Direção (em radianos, mesmo referencial do azimute da câmera da sala) onde ficam sol e lua. */
const SKY_BODY = { azimuth: 0.85, elevation: THREE.MathUtils.degToRad(13), distance: 170 };

const DAY = {
  skyTop: '#4fa6e6',
  horizon: '#cdeeff',
  hemiSky: '#ffffff',
  hemiGround: '#8aa07a',
  hemi: 1.5,
  sun: '#fff1d6',
  sunIntensity: 2.2,
  ground: '#86c06f',
  hillNear: '#6fae7f',
  hillFar: '#8fb7c2',
  tree: '#4f8a60',
  roof: '#e0704f',
  house: '#f5efe6',
  pane: '#8fb3cc',
  cloud: '#ffffff',
};

const NIGHT = {
  skyTop: '#060a1f',
  horizon: '#2a3270',
  hemiSky: '#6573b8',
  hemiGround: '#0e1220',
  hemi: 0.5,
  sun: '#9fb3ff',
  sunIntensity: 0.35,
  ground: '#243a33',
  hillNear: '#1c2d34',
  hillFar: '#202a48',
  tree: '#15242a',
  roof: '#3a2c3a',
  house: '#4a5068',
  pane: '#ffd36b',
  cloud: '#39426e',
};

const toColors = (preset) =>
  Object.fromEntries(Object.entries(preset).map(([key, value]) => [key, typeof value === 'string' ? new THREE.Color(value) : value]));

/** Gerador pseudoaleatório com semente: a paisagem é sempre a mesma. */
function seededRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

/** Material que só desenha onde a máscara da janela gravou o stencil. */
function insideWindow(material) {
  return Object.assign(material, {
    stencilWrite: true,
    stencilRef: STENCIL_REF,
    stencilFunc: THREE.EqualStencilFunc,
    stencilFail: THREE.KeepStencilOp,
    stencilZFail: THREE.KeepStencilOp,
    stencilZPass: THREE.KeepStencilOp,
  });
}

const lambert = (color) => insideWindow(new THREE.MeshLambertMaterial({ color, flatShading: true }));

/** Ponto no chão de fora, numa direção (azimute) e distância a partir da janela. */
function groundPoint(azimuth, distance) {
  return new THREE.Vector3(-Math.sin(azimuth) * distance, GROUND_Y, -Math.cos(azimuth) * distance);
}

function createMask(width, height) {
  const material = new THREE.MeshBasicMaterial({
    colorWrite: false,
    depthWrite: false,
    stencilWrite: true,
    stencilRef: STENCIL_REF,
    stencilFunc: THREE.AlwaysStencilFunc,
    stencilZPass: THREE.ReplaceStencilOp,
  });
  const mask = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  // Depois dos objetos da sala: onde algo está na frente da janela, o stencil não é gravado.
  mask.renderOrder = 1;
  return mask;
}

function createSky() {
  const geometry = new THREE.SphereGeometry(230, 32, 16);
  const count = geometry.attributes.position.count;
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3));
  const material = insideWindow(
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }),
  );
  const sky = new THREE.Mesh(geometry, material);
  sky.renderOrder = -1;

  const color = new THREE.Color();
  sky.userData.paint = (top, horizon) => {
    const position = geometry.attributes.position;
    const colors = geometry.attributes.color;
    for (let i = 0; i < count; i++) {
      const height = Math.max(0, position.getY(i) / 230);
      color.lerpColors(horizon, top, Math.pow(height, 0.55));
      colors.setXYZ(i, color.r, color.g, color.b);
    }
    colors.needsUpdate = true;
  };
  return sky;
}

function createStars(random) {
  const positions = [];
  const direction = new THREE.Vector3();
  while (positions.length < 260 * 3) {
    direction.set(random() * 2 - 1, random() * 0.9 + 0.08, random() * 2 - 1).normalize().multiplyScalar(200);
    positions.push(direction.x, direction.y, direction.z);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const material = insideWindow(
    new THREE.PointsMaterial({ color: '#fff6dc', size: 2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }),
  );
  return new THREE.Points(geometry, material);
}

/** Disco do sol ou da lua com um halo, sempre virado para a janela. */
function createSkyBody(color, radius, glowColor) {
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 24),
    insideWindow(new THREE.MeshBasicMaterial({ color, transparent: true, fog: false, depthWrite: false })),
  );
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(radius * 2.4, 24),
    insideWindow(new THREE.MeshBasicMaterial({ color: glowColor, transparent: true, opacity: 0.25, fog: false, depthWrite: false })),
  );
  glow.position.z = -0.5;
  const body = new THREE.Group();
  body.add(glow, disc);
  const { azimuth, elevation, distance } = SKY_BODY;
  body.position.set(
    -Math.sin(azimuth) * Math.cos(elevation) * distance,
    Math.sin(elevation) * distance,
    -Math.cos(azimuth) * Math.cos(elevation) * distance,
  );
  body.lookAt(0, 0, 0);
  body.userData.setOpacity = (opacity) => {
    disc.material.opacity = opacity;
    glow.material.opacity = opacity * 0.25;
  };
  return body;
}

function createGround(material) {
  const ground = new THREE.Mesh(new THREE.CircleGeometry(400, 32), material);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = GROUND_Y;
  return ground;
}

/** Morros (perto) e montanhas (longe) espalhados pelo arco que a janela pode mostrar. */
function createHills(random, materials) {
  const hills = new THREE.Group();
  const ranges = [
    { count: 9, distance: [130, 170], radius: [28, 42], height: [24, 40], material: materials.hillFar },
    { count: 11, distance: [65, 95], radius: [16, 26], height: [9, 16], material: materials.hillNear },
  ];
  ranges.forEach(({ count, distance, radius, height, material }) => {
    for (let i = 0; i < count; i++) {
      const azimuth = -0.5 + (i / (count - 1)) * 2.6 + (random() - 0.5) * 0.15;
      const h = height[0] + random() * (height[1] - height[0]);
      const hill = new THREE.Mesh(new THREE.ConeGeometry(radius[0] + random() * (radius[1] - radius[0]), h, 7), material);
      hill.position.copy(groundPoint(azimuth, distance[0] + random() * (distance[1] - distance[0])));
      hill.position.y += h / 2;
      hill.rotation.y = random() * Math.PI;
      hills.add(hill);
    }
  });
  return hills;
}

function createTree(material, trunkMaterial, size) {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.08, size * 0.1, size * 0.4, 5), trunkMaterial);
  trunk.position.y = size * 0.2;
  const crown = new THREE.Mesh(new THREE.ConeGeometry(size * 0.38, size, 6), material);
  crown.position.y = size * 0.85;
  tree.add(trunk, crown);
  return tree;
}

function createTrees(random, materials) {
  const trees = new THREE.Group();
  for (let i = 0; i < 46; i++) {
    const tree = createTree(materials.tree, materials.trunk, 2.4 + random() * 2.4);
    tree.position.copy(groundPoint(-0.35 + random() * 2.3, 16 + random() * 36));
    trees.add(tree);
  }
  return trees;
}

function createHouse(materials) {
  const house = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.4, 3), materials.house);
  body.position.y = 1.2;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.7, 1.7, 4), materials.roof);
  roof.position.y = 3.25;
  roof.rotation.y = Math.PI / 4;
  const paneGeometry = new THREE.PlaneGeometry(0.7, 0.6);
  const panes = [-0.75, 0.75].map((x) => {
    const pane = new THREE.Mesh(paneGeometry, materials.pane);
    pane.position.set(x, 1.4, 1.51);
    return pane;
  });
  house.add(body, roof, ...panes);
  return house;
}

function createHouses(random, materials) {
  const houses = new THREE.Group();
  [0.05, 0.45, 0.8, 1.15, 1.55, 1.85].forEach((azimuth) => {
    const house = createHouse(materials);
    house.position.copy(groundPoint(azimuth + (random() - 0.5) * 0.1, 22 + random() * 18));
    house.lookAt(0, GROUND_Y, 0);
    houses.add(house);
  });
  return houses;
}

function createClouds(random, material) {
  const clouds = new THREE.Group();
  for (let i = 0; i < 12; i++) {
    const cloud = new THREE.Group();
    for (let part = 0; part < 3; part++) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + random() * 3, 0), material);
      puff.position.set(part * 5 - 5, random() * 1.5, random() * 2);
      puff.scale.y = 0.55;
      cloud.add(puff);
    }
    const azimuth = -0.6 + random() * 2.8;
    const distance = 100 + random() * 50;
    cloud.position.set(-Math.sin(azimuth) * distance, 24 + random() * 16, -Math.cos(azimuth) * distance);
    cloud.lookAt(0, cloud.position.y, 0);
    clouds.add(cloud);
  }
  return clouds;
}

function createMaterials() {
  return {
    ground: lambert(DAY.ground),
    hillNear: lambert(DAY.hillNear),
    hillFar: lambert(DAY.hillFar),
    tree: lambert(DAY.tree),
    trunk: lambert('#7f5138'),
    house: lambert(DAY.house),
    roof: lambert(DAY.roof),
    pane: insideWindow(new THREE.MeshBasicMaterial({ color: DAY.pane })),
    cloud: lambert(DAY.cloud),
  };
}

/** Câmera de fora: na janela, girando junto com a câmera da sala e olhando para o horizonte. */
function createOutsideCamera() {
  const camera = new THREE.PerspectiveCamera(50, 1, 0.5, 600);
  const forward = new THREE.Vector3();
  const corner = new THREE.Vector3();
  const size = new THREE.Vector2();

  function projectToScreen(mask, x, y, mainCamera) {
    corner.set(x, y, 0);
    mask.localToWorld(corner).project(mainCamera);
    return new THREE.Vector2((corner.x + 1) * 0.5 * size.x, (1 - corner.y) * 0.5 * size.y);
  }

  /** Ajusta campo de visão e centro da imagem para a paisagem caber no vão da janela na tela. */
  camera.userData.sync = (renderer, mainCamera, mask) => {
    renderer.getSize(size);
    const { width, height } = mask.geometry.parameters;
    const top = projectToScreen(mask, 0, height / 2, mainCamera);
    const bottom = projectToScreen(mask, 0, -height / 2, mainCamera);
    const center = top.clone().add(bottom).multiplyScalar(0.5);
    const heightPx = top.distanceTo(bottom);
    if (heightPx < 2 || width <= 0) return false;

    const halfFov = Math.atan((Math.tan(WINDOW_VIEW_ANGLE / 2) * size.y) / heightPx);
    camera.fov = THREE.MathUtils.radToDeg(Math.min(halfFov * 2, Math.PI * 0.95));
    camera.aspect = size.x / size.y;
    camera.setViewOffset(size.x, size.y, size.x / 2 - center.x, size.y / 2 - center.y, size.x, size.y);
    camera.updateProjectionMatrix();

    mainCamera.getWorldDirection(forward);
    const polar = Math.acos(THREE.MathUtils.clamp(-forward.y, -1, 1));
    const k = THREE.MathUtils.clamp((polar - PITCH.minPolar) / (PITCH.maxPolar - PITCH.minPolar), 0, 1);
    const pitch = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(PITCH.high, PITCH.low, k));
    forward.y = 0;
    forward.normalize();
    camera.position.set(0, 0, 0);
    camera.lookAt(forward.x, Math.tan(pitch), forward.z);
    return true;
  };
  return camera;
}

/**
 * Cria a vista de fora. `mask` vai na cena da sala, no vão da janela; `render` desenha o mundo
 * de fora depois da sala, só onde a máscara ficou visível.
 */
export function createOutsideView(width, height) {
  const random = seededRandom(11);
  const day = toColors(DAY);
  const night = toColors(NIGHT);
  const materials = createMaterials();

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(DAY.horizon, 70, 240);
  const hemi = new THREE.HemisphereLight();
  const sunLight = new THREE.DirectionalLight();
  sunLight.position.set(-Math.sin(SKY_BODY.azimuth) * 50, 60, -Math.cos(SKY_BODY.azimuth) * 50);

  const sky = createSky();
  const stars = createStars(random);
  const sun = createSkyBody('#ffe28a', 9, '#fff3c4');
  const moon = createSkyBody('#fff4d6', 7, '#dfe6ff');
  const clouds = createClouds(random, materials.cloud);
  scene.add(
    hemi,
    sunLight,
    sky,
    stars,
    sun,
    moon,
    clouds,
    createGround(materials.ground),
    createHills(random, materials),
    createTrees(random, materials),
    createHouses(random, materials),
  );

  const mask = createMask(width, height);
  const camera = createOutsideCamera();

  function setNight(mix) {
    const lerpColor = (target, key) => target.lerpColors(day[key], night[key], mix);
    const top = new THREE.Color().lerpColors(day.skyTop, night.skyTop, mix);
    const horizon = new THREE.Color().lerpColors(day.horizon, night.horizon, mix);
    sky.userData.paint(top, horizon);
    scene.fog.color.copy(horizon);
    lerpColor(hemi.color, 'hemiSky');
    lerpColor(hemi.groundColor, 'hemiGround');
    hemi.intensity = THREE.MathUtils.lerp(day.hemi, night.hemi, mix);
    lerpColor(sunLight.color, 'sun');
    sunLight.intensity = THREE.MathUtils.lerp(day.sunIntensity, night.sunIntensity, mix);
    ['ground', 'hillNear', 'hillFar', 'tree', 'house', 'roof', 'pane', 'cloud'].forEach((key) =>
      lerpColor(materials[key].color, key),
    );
    stars.material.opacity = mix;
    sun.userData.setOpacity(1 - mix);
    moon.userData.setOpacity(mix);
  }
  setNight(0);

  return {
    mask,
    setNight,
    update(time) {
      clouds.rotation.y = time * CLOUD_SPEED;
    },
    render(renderer, mainCamera) {
      if (!camera.userData.sync(renderer, mainCamera, mask)) return;
      renderer.clearDepth();
      renderer.render(scene, camera);
    },
  };
}
