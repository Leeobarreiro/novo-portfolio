import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PALETTE, SURFACE } from './kit.js';

/** Modelos do Kenney Furniture Kit (CC0) em public/models. */
export const MODEL_NAMES = [
  'desk',
  'chairDesk',
  'computerScreen',
  'computerKeyboard',
  'computerMouse',
  'bookcaseOpen',
  'books',
  'pottedPlant',
  'lampSquareTable',
  'rugRound',
  'trashcan',
  'plantSmall1',
  'cardboardBoxOpen',
];

const MODELS_URL = `${import.meta.env.BASE_URL}models/`;

/**
 * Carrega todos os modelos em paralelo. Um arquivo que falhar vira ausente no mapa,
 * e quem usa cai na versão feita em código.
 */
export async function loadModels(names = MODEL_NAMES) {
  const loader = new GLTFLoader();
  const entries = await Promise.all(
    names.map(async (name) => {
      try {
        const gltf = await loader.loadAsync(`${MODELS_URL}${name}.glb`);
        return [name, gltf.scene];
      } catch (error) {
        console.warn(`Modelo ${name}.glb não carregou; usando a versão em código.`, error);
        return [name, null];
      }
    }),
  );
  return new Map(entries.filter(([, scene]) => scene));
}

/**
 * Cores da paleta para cada material do Kenney Furniture Kit (os nomes vêm do próprio .glb).
 * Sem isso os modelos ficam pastel e destoam dos objetos feitos em código.
 */
const KENNEY_COLORS = {
  wood: PALETTE.wood,
  woodDark: PALETTE.woodDark,
  metal: PALETTE.metalLight,
  metalMedium: PALETTE.metalMedium,
  metalDark: PALETTE.dark,
  carpet: PALETTE.accent,
  carpetDarker: PALETTE.accentDark,
  carpetWhite: PALETTE.paper,
  plant: PALETTE.green,
  lamp: PALETTE.lamp,
};

function harmonizeMaterial(material) {
  if (KENNEY_COLORS[material.name]) material.color.set(KENNEY_COLORS[material.name]);
  Object.assign(material, SURFACE, { flatShading: true });
  material.needsUpdate = true;
}

function cloneWithOwnMaterials(source) {
  const copy = source.clone(true);
  copy.traverse((object) => {
    if (!object.isMesh) return;
    object.material = object.material.clone();
    harmonizeMaterial(object.material);
    object.castShadow = true;
    object.receiveShadow = true;
  });
  return copy;
}

/**
 * Coloca uma cópia do modelo no tamanho desejado, com a base em y = 0 e centralizada em x/z.
 * As medidas são do próprio modelo, antes de girar:
 * - size: [largura, altura, profundidade] exatos (escala não uniforme), ou
 * - height / width: escala uniforme a partir de uma medida.
 * - rotationY: giro aplicado depois de medir e escalar.
 * - tint: { nomeDoMaterial: cor } para recolorir peças.
 */
export function placeModel(source, { size, height, width, rotationY = 0, position = [0, 0, 0], tint = {} }) {
  const model = cloneWithOwnMaterials(source);
  const bounds = new THREE.Box3().setFromObject(model);
  const measured = bounds.getSize(new THREE.Vector3());

  if (size) {
    model.scale.set(size[0] / measured.x, size[1] / measured.y, size[2] / measured.z);
  } else {
    const factor = height ? height / measured.y : width / measured.x;
    model.scale.setScalar(factor);
  }

  bounds.setFromObject(model);
  const center = bounds.getCenter(new THREE.Vector3());
  model.position.set(-center.x, -bounds.min.y, -center.z);
  applyTint(model, tint);

  const oriented = new THREE.Group();
  oriented.rotation.y = rotationY;
  oriented.add(model);
  const placed = new THREE.Group();
  placed.position.set(...position);
  placed.add(oriented);
  return placed;
}

function applyTint(model, tint) {
  model.traverse((object) => {
    if (object.isMesh && tint[object.material.name]) object.material.color.set(tint[object.material.name]);
  });
}

/** Percorre os vértices do objeto já posicionados no espaço do pai dele. */
export function forEachVertex(object, callback) {
  object.updateMatrixWorld(true);
  const toParent = object.parent ? object.parent.matrixWorld.clone().invert() : new THREE.Matrix4();
  const vertex = new THREE.Vector3();
  object.traverse((child) => {
    if (!child.isMesh) return;
    const matrix = toParent.clone().multiply(child.matrixWorld);
    const position = child.geometry.attributes.position;
    for (let i = 0; i < position.count; i++) callback(vertex.fromBufferAttribute(position, i).applyMatrix4(matrix));
  });
}

export function findMaterial(object, name) {
  let found = null;
  object.traverse((child) => {
    if (!found && child.isMesh && child.material.name === name) found = child.material;
  });
  return found;
}
