import portraitData from './data/portraitFormation.json';

export const DRONE_COUNT = portraitData.count; // 3000

/**
 * Generates an array of [x, y, z, r, g, b] for each drone in a given formation.
 */
export function buildFormations() {
  const count = DRONE_COUNT;

  // 1. Launchpad Grid (60 x 50 on y = 0.3)
  const grid = new Float32Array(count * 6);
  const cols = 60;
  const rows = Math.ceil(count / cols);
  for (let i = 0; i < count; i++) {
    const c = i % cols;
    const r = Math.floor(i / cols);
    const x = (c - (cols - 1) / 2) * 0.72;
    const z = (r - (rows - 1) / 2) * 0.72;
    const y = 0.35;
    const idx = i * 6;
    grid[idx] = x;
    grid[idx + 1] = y;
    grid[idx + 2] = z;
    grid[idx + 3] = 0.18;
    grid[idx + 4] = 0.65;
    grid[idx + 5] = 1.0;
  }

  // 2. Rising 3D Vortex / Double Helix
  const vortex = new Float32Array(count * 6);
  for (let i = 0; i < count; i++) {
    const t = i / count;
    const angle = t * Math.PI * 16 + (i % 2) * Math.PI;
    const radius = 3.5 + Math.sin(t * Math.PI) * 11.5 + ((i % 7) - 3) * 0.25;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = 4.0 + t * 27.0;

    // Electric magenta -> cyan gradient
    const rCol = 0.35 + 0.65 * (1 - t);
    const gCol = 0.25 + 0.55 * t;
    const bCol = 0.95;

    const idx = i * 6;
    vortex[idx] = x;
    vortex[idx + 1] = y;
    vortex[idx + 2] = z;
    vortex[idx + 3] = rCol;
    vortex[idx + 4] = gCol;
    vortex[idx + 5] = bCol;
  }

  // 3. Portrait Formation (from cropped_photo.jpg)
  const portrait = new Float32Array(count * 6);
  for (let i = 0; i < count; i++) {
    const [x, y, z, r, g, b] = portraitData.points[i];
    const idx = i * 6;
    portrait[idx] = x;
    portrait[idx + 1] = y;
    portrait[idx + 2] = z;
    portrait[idx + 3] = r;
    portrait[idx + 4] = g;
    portrait[idx + 5] = b;
  }

  // 4. Finale: Celestial Sphere + Equatorial Ring
  const finale = new Float32Array(count * 6);
  const sphereCount = Math.floor(count * 0.72);
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const idx = i * 6;
    if (i < sphereCount) {
      const k = i / sphereCount;
      const yNorm = 1 - 2 * k;
      const radAtY = Math.sqrt(Math.max(0, 1 - yNorm * yNorm));
      const theta = goldenAngle * i;
      const R = 10.5;
      finale[idx] = Math.cos(theta) * radAtY * R;
      finale[idx + 1] = 19.0 + yNorm * R;
      finale[idx + 2] = Math.sin(theta) * radAtY * R;
      finale[idx + 3] = 1.0;
      finale[idx + 4] = 0.55 + 0.35 * (1 - k);
      finale[idx + 5] = 0.75 * k + 0.25;
    } else {
      const j = i - sphereCount;
      const totalRing = count - sphereCount;
      const angle = (j / totalRing) * Math.PI * 2;
      const R = 15.0 + ((j % 5) - 2) * 0.45;
      const tilt = 0.32;
      const rx = Math.cos(angle) * R;
      const rz = Math.sin(angle) * R;
      finale[idx] = rx;
      finale[idx + 1] = 19.0 + rz * Math.sin(tilt);
      finale[idx + 2] = rz * Math.cos(tilt);
      finale[idx + 3] = 0.45;
      finale[idx + 4] = 0.85;
      finale[idx + 5] = 1.0;
    }
  }

  return { grid, vortex, portrait, finale };
}
