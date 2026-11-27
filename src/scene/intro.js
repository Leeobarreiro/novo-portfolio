const DROP_HEIGHT = 5;
const DURATION = 0.7;
const STAGGER = 0.09;
const START_DELAY = 0.25;

const easeOutBack = (k) => {
  const c1 = 1.4;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
};

/** Faz os objetos caírem no lugar, um depois do outro, quando a página abre. */
export function createIntro(objects) {
  const entries = objects.map((object, i) => ({
    object,
    baseY: object.position.y,
    delay: START_DELAY + i * STAGGER,
  }));
  entries.forEach(({ object }) => (object.visible = false));
  let done = false;

  return {
    update(elapsed) {
      if (done) return;
      done = true;
      entries.forEach(({ object, baseY, delay }) => {
        const t = (elapsed - delay) / DURATION;
        if (t < 0) {
          done = false;
          return;
        }
        object.visible = true;
        const k = easeOutBack(Math.min(t, 1));
        object.position.y = baseY + DROP_HEIGHT * (1 - k);
        if (t < 1) done = false;
      });
    },
  };
}
