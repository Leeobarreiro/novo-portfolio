import * as THREE from 'three';
import { box, cyl, ico, group, mat, PALETTE, DESK_Y } from './kit.js';
import { placeModel, findMaterial } from './models.js';

/**
 * Monta a sala decorativa. Usa os modelos .glb quando carregados e, se faltarem,
 * as versões feitas em código.
 * - props: objetos que entram na animação de abertura (na ordem em que caem).
 * - refs: materiais e luzes que o modo dia/noite controla.
 */
export function buildRoom(models = new Map()) {
  const windowParts = buildWindow();
  const lamp = buildLamp(models);
  const plant = buildPlant(models);
  const chair = buildChair(models);
  const props = [
    buildDesk(models),
    buildShelf(models),
    plant.group,
    chair,
    lamp.group,
    buildMug(),
    ...buildExtras(models),
  ];

  return {
    group: group([0, 0, 0], buildShell(), buildRug(models), windowParts.group, ...props),
    props,
    refs: {
      windowGlass: windowParts.glassMaterial,
      sky: windowParts.skyMaterial,
      lampLight: lamp.light,
      bulb: lamp.bulbMaterial,
    },
    update(time) {
      plant.leaves.rotation.z = Math.sin(time * 1.3) * 0.05;
      plant.leaves.rotation.x = Math.sin(time * 0.9 + 1) * 0.03;
      chair.rotation.y = Math.sin(time * 0.35) * 0.3;
    },
  };
}

function buildShell() {
  const floor = box(10, 0.4, 10, PALETTE.floor, [0, -0.2, 0]);
  const backWall = box(10.3, 6, 0.3, PALETTE.wallBack, [-0.15, 3, -5.15]);
  const leftWall = box(0.3, 6, 10, PALETTE.wallLeft, [-5.15, 3, 0]);
  const backTrim = box(10, 0.2, 0.06, PALETTE.trim, [0, 0.1, -4.97]);
  const leftTrim = box(0.06, 0.2, 10, PALETTE.trim, [-4.97, 0.1, 0]);
  [backWall, leftWall].forEach((wall) => (wall.castShadow = false));
  return group([0, 0, 0], floor, backWall, leftWall, backTrim, leftTrim);
}

function buildRug(models) {
  const position = [0.6, 0.005, -1.1];
  if (models.has('rugRound')) {
    const rug = placeModel(models.get('rugRound'), {
      width: 4.8,
      position,
      tint: { carpet: PALETTE.rug, carpetDarker: PALETTE.rugDark },
    });
    rug.traverse((object) => (object.castShadow = false));
    return rug;
  }
  const rug = cyl(2.4, 2.4, 0.03, PALETTE.rug, [0.6, 0.015, -1.1], 24);
  rug.castShadow = false;
  return rug;
}

function buildDesk(models) {
  const position = [0.4, 0, -3.55];
  if (models.has('desk')) return placeModel(models.get('desk'), { size: [4.4, DESK_Y, 1.7], position });

  const top = box(4.4, 0.12, 1.7, PALETTE.wood, [0, DESK_Y - 0.06, 0]);
  const legs = [-2.05, 2.05].flatMap((x) =>
    [-0.7, 0.7].map((z) => box(0.12, DESK_Y - 0.12, 0.12, PALETTE.woodDark, [x, (DESK_Y - 0.12) / 2, z])),
  );
  const drawer = box(1.1, 0.5, 1.5, PALETTE.woodDark, [1.4, DESK_Y - 0.37, 0]);
  return group(position, top, drawer, ...legs);
}

function buildChair(models) {
  const position = [0.3, 0, -2.25];
  if (models.has('chairDesk')) {
    return placeModel(models.get('chairDesk'), { height: 1.9, rotationY: Math.PI, position });
  }
  const color = PALETTE.accent;
  return group(
    position,
    cyl(0.45, 0.45, 0.06, PALETTE.dark, [0, 0.05, 0], 5),
    cyl(0.06, 0.06, 0.9, PALETTE.dark, [0, 0.5, 0], 6),
    box(0.9, 0.12, 0.85, color, [0, 0.98, 0]),
    box(0.9, 1.0, 0.12, color, [0, 1.55, 0.43]),
  );
}

const STARS = [[-0.55, 0.4], [-0.2, 0.15], [0.15, 0.45], [-0.6, -0.25], [0.5, -0.1], [0.05, -0.35]];

function buildWindow() {
  const glassMaterial = new THREE.MeshStandardMaterial({
    color: '#bfe3ff',
    emissive: '#bfe3ff',
    emissiveIntensity: 0.55,
    flatShading: true,
  });
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.3, 0.04), glassMaterial);

  // Lua e estrelas: invisíveis de dia, aparecem conforme a opacidade sobe à noite.
  const skyMaterial = new THREE.MeshBasicMaterial({ color: '#fff8dc', transparent: true, opacity: 0 });
  const moon = new THREE.Mesh(new THREE.CircleGeometry(0.16, 16), skyMaterial);
  moon.position.set(0.45, 0.3, 0.03);
  const starGeometry = new THREE.CircleGeometry(0.025, 5);
  const stars = STARS.map(([x, y]) => {
    const star = new THREE.Mesh(starGeometry, skyMaterial);
    star.position.set(x, y, 0.03);
    return star;
  });

  const windowGroup = group(
    [3.1, 3.7, -4.97],
    box(1.9, 1.5, 0.06, PALETTE.trim),
    glass,
    moon,
    ...stars,
    box(0.06, 1.3, 0.08, PALETTE.trim),
    box(1.7, 0.06, 0.08, PALETTE.trim),
    box(2.1, 0.08, 0.25, PALETTE.trim, [0, -0.78, 0.1]),
  );
  return { group: windowGroup, glassMaterial, skyMaterial };
}

const BOOK_COLORS = ['#e07a5f', '#3d5a80', '#f2cc8f', '#81b29a', '#9a8c98', '#6d597a'];

function buildBooks(shelfY) {
  const books = [];
  let z = -0.72;
  for (let i = 0; z < 0.6; i++) {
    const width = 0.1 + (i % 3) * 0.04;
    const height = 0.45 + ((i * 7) % 4) * 0.07;
    books.push(box(0.36, height, width, BOOK_COLORS[i % BOOK_COLORS.length], [0, shelfY + height / 2, z + width / 2]));
    z += width + 0.02;
  }
  return books;
}

/** Topo das prateleiras do bookcaseOpen.glb com 2,6 de altura, e onde (em z) vai cada pilha de livros. */
const BOOK_SPOTS = [
  [0.38, -0.4],
  [0.38, 0.35],
  [1.09, -0.2],
  [1.8, 0.2],
];

function buildShelfFromModels(models, position) {
  const shelf = placeModel(models.get('bookcaseOpen'), { size: [1.7, 2.6, 0.5], rotationY: Math.PI / 2 });
  const books = models.has('books')
    ? BOOK_SPOTS.map(([y, z], i) =>
        placeModel(models.get('books'), { height: 0.42, rotationY: Math.PI / 2 + (i % 2) * 0.15, position: [0, y, z] }),
      )
    : [];
  return group(position, shelf, ...books);
}

function buildShelf(models) {
  const position = [-4.72, 0, 2.4];
  if (models.has('bookcaseOpen')) return buildShelfFromModels(models, position);
  const shelfHeights = [0.1, 0.9, 1.7, 2.5];
  const sides = [-0.82, 0.82].map((z) => box(0.45, 2.6, 0.06, PALETTE.woodDark, [0, 1.3, z]));
  const boards = shelfHeights.map((y) => box(0.45, 0.06, 1.7, PALETTE.wood, [0, y, 0]));
  const books = shelfHeights.slice(0, 3).flatMap((y) => buildBooks(y + 0.03));
  return group(position, ...sides, ...boards, ...books);
}

function buildPlant(models) {
  const position = [-4.2, 0, -4.2];
  if (models.has('pottedPlant')) {
    const plant = placeModel(models.get('pottedPlant'), { height: 1.9, position });
    return { group: plant, leaves: plant.getObjectByName('plant') ?? plant.children[0] };
  }
  const leaves = group(
    [0, 0.6, 0],
    ico(0.55, PALETTE.green, [0, 0.45, 0]),
    ico(0.38, PALETTE.greenDark, [0.15, 0.95, 0.1]),
  );
  const plant = group(position, cyl(0.35, 0.27, 0.6, '#c46a4a', [0, 0.3, 0], 8), leaves);
  return { group: plant, leaves };
}

function createLampLight() {
  const light = new THREE.PointLight('#ffd9a0', 4, 7, 2);
  light.position.set(0, 0.7, 0);
  return light;
}

function buildLamp(models) {
  const position = [2.35, DESK_Y, -4.15];
  const light = createLampLight();

  if (models.has('lampSquareTable')) {
    const lamp = placeModel(models.get('lampSquareTable'), { height: 1.0, position });
    const bulbMaterial = findMaterial(lamp, 'lamp');
    if (bulbMaterial) {
      bulbMaterial.emissive.set('#ffe9a8');
      bulbMaterial.emissiveIntensity = 1.2;
      lamp.add(light);
      return { group: lamp, light, bulbMaterial };
    }
  }

  const head = new THREE.Mesh(
    new THREE.ConeGeometry(0.2, 0.26, 8, 1, true),
    mat('#ffd166', { side: THREE.DoubleSide }),
  );
  head.position.set(0, 0.86, 0);
  const bulbMaterial = new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffe9a8', emissiveIntensity: 2 });
  const bulb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.08, 0), bulbMaterial);
  bulb.position.set(0, 0.8, 0);
  const lamp = group(
    position,
    cyl(0.15, 0.18, 0.05, PALETTE.dark, [0, 0.025, 0]),
    cyl(0.025, 0.025, 0.75, PALETTE.dark, [0, 0.4, 0], 6),
    head,
    bulb,
    light,
  );
  return { group: lamp, light, bulbMaterial };
}

function buildMug() {
  return group(
    [-0.25, DESK_Y, -3.0],
    cyl(0.11, 0.1, 0.22, PALETTE.blue, [0, 0.11, 0], 10),
    cyl(0.09, 0.09, 0.01, '#5b3a29', [0, 0.215, 0], 10),
  );
}

/** Decoração que só existe na versão com modelos. */
function buildExtras(models) {
  const extras = [
    ['trashcan', { height: 0.8, position: [3.3, 0, -4.25] }],
    ['plantSmall1', { height: 0.6, position: [-4.72, 2.6, 2.0] }],
    ['cardboardBoxOpen', { height: 0.7, rotationY: 0.4, position: [-4.0, 0, 4.0] }],
  ];
  return extras.filter(([name]) => models.has(name)).map(([name, options]) => placeModel(models.get(name), options));
}
