import * as THREE from 'three';

const TRANSITION_SPEED = 2.2;

const DAY = {
  sky: '#fff4e6',
  ground: '#8a7b6b',
  hemi: 1.6,
  sun: '#ffe2b8',
  sunIntensity: 2.2,
  lamp: 2.5,
  bulb: 1.2,
  window: '#bfe3ff',
  windowGlow: 0.55,
  screenGlow: 0,
  stars: 0,
};

const NIGHT = {
  sky: '#5d6aa8',
  ground: '#2a2238',
  hemi: 0.55,
  sun: '#9fb3ff',
  sunIntensity: 0.4,
  lamp: 14,
  bulb: 3,
  window: '#1f2b66',
  windowGlow: 0.45,
  screenGlow: 5,
  stars: 1,
};

const toColors = (preset) => ({
  ...preset,
  sky: new THREE.Color(preset.sky),
  ground: new THREE.Color(preset.ground),
  sun: new THREE.Color(preset.sun),
  window: new THREE.Color(preset.window),
});

function createSun() {
  const sun = new THREE.DirectionalLight();
  sun.position.set(7, 12, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
  sun.shadow.normalBias = 0.02;
  return sun;
}

/** Luzes da cena com transição suave entre dia e noite. */
export function createLighting(scene, refs) {
  const day = toColors(DAY);
  const night = toColors(NIGHT);
  const hemi = new THREE.HemisphereLight();
  const sun = createSun();
  const screenGlow = new THREE.PointLight('#7aa2ff', 0, 5, 2);
  screenGlow.position.set(0.2, 2.6, -3.4);
  scene.add(hemi, sun, screenGlow);

  let mix = 0;
  let target = 0;

  function apply(m) {
    const lerp = (key) => THREE.MathUtils.lerp(day[key], night[key], m);
    hemi.color.lerpColors(day.sky, night.sky, m);
    hemi.groundColor.lerpColors(day.ground, night.ground, m);
    hemi.intensity = lerp('hemi');
    sun.color.lerpColors(day.sun, night.sun, m);
    sun.intensity = lerp('sunIntensity');
    refs.lampLight.intensity = lerp('lamp');
    refs.bulb.emissiveIntensity = lerp('bulb');
    refs.windowGlass.color.lerpColors(day.window, night.window, m);
    refs.windowGlass.emissive.lerpColors(day.window, night.window, m);
    refs.windowGlass.emissiveIntensity = lerp('windowGlow');
    refs.sky.opacity = lerp('stars');
    screenGlow.intensity = lerp('screenGlow');
  }

  return {
    setNight(isNight, instant = false) {
      target = isNight ? 1 : 0;
      if (instant) apply((mix = target));
    },
    update(delta) {
      if (mix === target) return;
      const step = delta * TRANSITION_SPEED;
      mix = Math.abs(target - mix) <= step ? target : mix + Math.sign(target - mix) * step;
      apply(mix);
    },
  };
}
