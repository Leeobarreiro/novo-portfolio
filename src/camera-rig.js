import * as THREE from 'three';

const DURATION_MS = 900;
const easeInOutCubic = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

export function createCameraRig(camera, controls, { reduceMotion }) {
  const home = { target: controls.target.clone(), position: camera.position.clone(), zoom: camera.zoom };
  let tween = null;

  function flyTo(target, position, zoom) {
    tween = {
      from: { target: controls.target.clone(), position: camera.position.clone(), zoom: camera.zoom },
      to: { target, position, zoom },
      start: performance.now(),
    };
    controls.enabled = false;
  }

  /** Centraliza o objeto na área livre da tela (descontando o painel aberto). */
  function focus(hotspot, screenOffset, viewport) {
    const point = hotspot.getWorldPosition(new THREE.Vector3());
    point.y += hotspot.userData.focusY;
    const zoom = hotspot.userData.zoom;

    const unitsPerPixel = (camera.right - camera.left) / zoom / viewport.width;
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    point.addScaledVector(right, screenOffset.x * unitsPerPixel);
    point.addScaledVector(up, -screenOffset.y * unitsPerPixel);

    const offset = camera.position.clone().sub(controls.target);
    flyTo(point, point.clone().add(offset), zoom);
  }

  function reset() {
    flyTo(home.target.clone(), home.position.clone(), home.zoom);
  }

  function update(now) {
    if (!tween) return;
    const raw = reduceMotion ? 1 : Math.min(1, (now - tween.start) / DURATION_MS);
    const k = easeInOutCubic(raw);
    controls.target.lerpVectors(tween.from.target, tween.to.target, k);
    camera.position.lerpVectors(tween.from.position, tween.to.position, k);
    camera.zoom = THREE.MathUtils.lerp(tween.from.zoom, tween.to.zoom, k);
    camera.updateProjectionMatrix();
    if (raw === 1) {
      tween = null;
      controls.enabled = true;
    }
  }

  return { focus, reset, update };
}
