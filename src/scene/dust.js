import * as THREE from 'three';

const COUNT = 45;
const BOUNDS = { minX: 1.2, maxX: 4.6, minY: 1.8, maxY: 5, minZ: -4.7, maxZ: -2.2 };

function createDotTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(canvas);
}

const randomIn = (min, max) => min + Math.random() * (max - min);

/** Partículas de poeira flutuando devagar perto da janela. */
export function createDust() {
  const positions = new Float32Array(COUNT * 3);
  const phases = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    positions[i * 3] = randomIn(BOUNDS.minX, BOUNDS.maxX);
    positions[i * 3 + 1] = randomIn(BOUNDS.minY, BOUNDS.maxY);
    positions[i * 3 + 2] = randomIn(BOUNDS.minZ, BOUNDS.maxZ);
    phases[i] = Math.random() * Math.PI * 2;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const points = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      color: '#fff3d6',
      size: 5,
      sizeAttenuation: false,
      map: createDotTexture(),
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    }),
  );

  return {
    object: points,
    update(time, delta) {
      for (let i = 0; i < COUNT; i++) {
        const y = i * 3 + 1;
        positions[y] += delta * 0.12;
        positions[y - 1] += Math.sin(time * 0.6 + phases[i]) * delta * 0.05;
        if (positions[y] > BOUNDS.maxY) positions[y] = BOUNDS.minY;
      }
      geometry.attributes.position.needsUpdate = true;
    },
  };
}
