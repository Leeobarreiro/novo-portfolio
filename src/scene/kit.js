import * as THREE from 'three';

export const DESK_Y = 1.6;

/** Paleta única da cena: vale para os objetos em código e para os modelos .glb. */
export const PALETTE = {
  floor: '#dcae80',
  wallBack: '#efe3d3',
  wallLeft: '#e6d4bf',
  trim: '#fbf7f1',
  wood: '#b97a4e',
  woodDark: '#7f5138',
  metalLight: '#c7cfd4',
  metalMedium: '#66727c',
  dark: '#2f3440',
  accent: '#ff7a59',
  accentDark: '#c4553f',
  paper: '#f5efe6',
  green: '#6fae7f',
  greenDark: '#4f8a60',
  lamp: '#ffd98a',
  rug: '#8fb8a8',
  rugDark: '#6f9a8a',
  blue: '#3d5a80',
};

/** Material padrão: sem metal e com o mesmo fosco em toda a cena. */
export const SURFACE = { roughness: 0.85, metalness: 0 };

const materialCache = new Map();

export function mat(color, options = {}) {
  const key = color + JSON.stringify(options);
  if (!materialCache.has(key)) {
    materialCache.set(
      key,
      new THREE.MeshStandardMaterial({ color, flatShading: true, ...SURFACE, ...options }),
    );
  }
  return materialCache.get(key);
}

function place(mesh, [x, y, z]) {
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function box(w, h, d, color, position = [0, 0, 0], options) {
  return place(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, options)), position);
}

export function cyl(radiusTop, radiusBottom, h, color, position = [0, 0, 0], segments = 10, options) {
  const geometry = new THREE.CylinderGeometry(radiusTop, radiusBottom, h, segments);
  return place(new THREE.Mesh(geometry, mat(color, options)), position);
}

export function ico(radius, color, position = [0, 0, 0], detail = 0, options) {
  return place(new THREE.Mesh(new THREE.IcosahedronGeometry(radius, detail), mat(color, options)), position);
}

export function group(position = [0, 0, 0], ...children) {
  const g = new THREE.Group();
  g.position.set(...position);
  children.forEach((child) => g.add(child));
  return g;
}
