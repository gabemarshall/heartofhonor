// Deterministic trig. IEEE 754 fixes + - * / exactly, but leaves sin, cos and
// atan2 up to each browser. The duel must come out the same on every machine,
// so it uses these instead of Math.*.
const HALF_PI = Math.PI / 2;
const PIO2_HI = 1.5707963267341256, PIO2_LO = 6.077100506506192e-11;

const ksin = (r) => {
  const z = r * r;
  return r * (1 + z * (-1 / 6 + z * (1 / 120 + z * (-1 / 5040 + z * (1 / 362880 + z * (-1 / 39916800 + z * (1 / 6227020800)))))));
};
const kcos = (r) => {
  const z = r * r;
  return 1 + z * (-1 / 2 + z * (1 / 24 + z * (-1 / 720 + z * (1 / 40320 + z * (-1 / 3628800 + z * (1 / 479001600 + z * (-1 / 87178291200)))))));
};
const quadrant = (x, shift) => {
  const n = Math.round(x / HALF_PI);
  const r = x - n * PIO2_HI - n * PIO2_LO;
  switch ((((n + shift) % 4) + 4) % 4) {
    case 0: return ksin(r);
    case 1: return kcos(r);
    case 2: return -ksin(r);
    default: return -kcos(r);
  }
};
export const sin = (x) => quadrant(x, 0);
export const cos = (x) => quadrant(x, 1);

const atanSmall = (x) => {
  const z = x * x;
  let sum = 0;
  for (let k = 45; k >= 1; k -= 2) sum = ((k % 4 === 1) ? 1 : -1) / k + z * sum;
  return x * sum;
};
const atanPos = (x) => (x > 1 ? HALF_PI - atanPos(1 / x) : x > 0.4142135623730951 ? Math.PI / 4 + atanSmall((x - 1) / (x + 1)) : atanSmall(x));
export const atan2 = (y, x) => {
  if (x === 0) return y > 0 ? HALF_PI : y < 0 ? -HALF_PI : 0;
  const a = atanPos(Math.abs(y / x));
  const b = x < 0 ? Math.PI - a : a;
  return y < 0 ? -b : b;
};
