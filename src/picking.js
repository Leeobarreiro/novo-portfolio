import * as THREE from 'three';

const CLICK_TOLERANCE_PX = 6;

function findHotspot(object) {
  let current = object;
  while (current && !current.userData.id) current = current.parent;
  return current;
}

export function setupPicking({ canvas, camera, hotspots, onHover, onClick }) {
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let downAt = null;
  let hovered = null;

  function pick(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const [hit] = raycaster.intersectObjects(hotspots, true);
    return hit ? findHotspot(hit.object) : null;
  }

  function setHovered(hotspot, event) {
    if (hovered && hovered !== hotspot) hovered.userData.hover = false;
    hovered = hotspot;
    if (hotspot) hotspot.userData.hover = true;
    canvas.style.cursor = hotspot ? 'pointer' : '';
    onHover(hotspot, event);
  }

  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'mouse') setHovered(pick(event), event);
  });
  canvas.addEventListener('pointerleave', (event) => setHovered(null, event));
  canvas.addEventListener('pointerdown', (event) => (downAt = { x: event.clientX, y: event.clientY }));
  canvas.addEventListener('pointerup', (event) => {
    if (!downAt) return;
    const moved = Math.hypot(event.clientX - downAt.x, event.clientY - downAt.y);
    downAt = null;
    if (moved > CLICK_TOLERANCE_PX) return;
    const hotspot = pick(event);
    if (hotspot) onClick(hotspot);
  });

  return { clearHover: () => setHovered(null) };
}
