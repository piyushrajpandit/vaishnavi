import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { buildFormations, DRONE_COUNT } from './formations.js';
import { createAudioController } from './audio.js';

const TOTAL_DURATION = 32; // seconds

// --- Scene, Camera, Renderer ---
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x03050c);
scene.fog = new THREE.FogExp2(0x03050c, 0.0065);

const FOV_DEG = 52;
const camera = new THREE.PerspectiveCamera(
  FOV_DEG,
  window.innerWidth / window.innerHeight,
  0.1,
  500
);

function getResponsiveCamZ(aspect) {
  const vTan = Math.tan(THREE.MathUtils.degToRad(FOV_DEG / 2));
  const hTan = vTan * Math.max(aspect, 0.3);
  const zForHeight = (31 / 2) / vTan;
  const zForWidth = (34 / 2) / hTan;
  return Math.max(30, zForHeight, zForWidth);
}

let responsiveCamZ = getResponsiveCamZ(window.innerWidth / window.innerHeight);
camera.position.set(0, 20, responsiveCamZ);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 20, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.maxPolarAngle = Math.PI * 0.495;
controls.minDistance = 14;
controls.maxDistance = 140;

// Track whether user manually moved the camera so auto-choreography yields smoothly
let userInteracting = false;
controls.addEventListener('start', () => {
  userInteracting = true;
});

// --- Post-processing Bloom ---
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.18, // subtle glow so the LED matrix stays photographic
  0.12, // tight radius
  0.78  // high threshold prevents blowout
);
composer.addPass(bloomPass);

// --- Environment: Starfield & Ground Horizon ---
function createStarfield() {
  const starCount = 1600;
  const pos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const r = 110 + Math.random() * 140;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.48;
    pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    pos[i * 3 + 1] = r * Math.cos(phi) + 4;
    pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xaec6ff,
    size: 0.45,
    transparent: true,
    opacity: 0.65,
    sizeAttenuation: true,
  });
  scene.add(new THREE.Points(geo, mat));
}
createStarfield();

// Subtle dark ground plane + faint launchpad grid
const groundGeo = new THREE.PlaneGeometry(240, 240);
const groundMat = new THREE.MeshBasicMaterial({ color: 0x040712 });
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const gridHelper = new THREE.GridHelper(60, 30, 0x1a2847, 0x0c1428);
gridHelper.position.y = 0.02;
scene.add(gridHelper);

// --- Drone Swarm (InstancedMesh for small crisp glowing dots) ---
const formations = buildFormations();
const droneGeo = new THREE.SphereGeometry(0.068, 6, 6);
const droneMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const droneMesh = new THREE.InstancedMesh(droneGeo, droneMat, DRONE_COUNT);
droneMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

const instanceColors = new Float32Array(DRONE_COUNT * 3);
droneMesh.instanceColor = new THREE.InstancedBufferAttribute(instanceColors, 3);
droneMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
scene.add(droneMesh);

// Per-drone staggered noise seeds for organic hover & wave delays
const seeds = new Float32Array(DRONE_COUNT);
for (let i = 0; i < DRONE_COUNT; i++) {
  seeds[i] = Math.random() * Math.PI * 2;
}

// --- Timeline & Morphing (Always Playing on Loop) ---
let showTime = 0;
const dummy = new THREE.Object3D();

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function updateDrones(t, realClock) {
  const { grid, vortex, portrait, finale } = formations;

  // Determine source & target formation + blend factor
  let src = grid;
  let dst = grid;
  let blend = 0;

  if (t < 2.0) {
    src = grid;
    dst = grid;
    blend = 0;
  } else if (t < 6.0) {
    src = grid;
    dst = vortex;
    blend = smoothstep(2.0, 6.0, t);
  } else if (t < 9.5) {
    src = vortex;
    dst = vortex;
    blend = 0;
  } else if (t < 13.5) {
    src = vortex;
    dst = portrait;
    blend = smoothstep(9.5, 13.5, t);
  } else if (t < 25.0) {
    src = portrait;
    dst = portrait;
    blend = 0;
  } else if (t < 28.5) {
    src = portrait;
    dst = finale;
    blend = smoothstep(25.0, 28.5, t);
  } else if (t < 30.5) {
    src = finale;
    dst = finale;
    blend = 0;
  } else {
    src = finale;
    dst = grid;
    blend = smoothstep(30.5, 32.0, t);
  }

  const isWaveActive = t >= 20.5 && t <= 25.5;
  const waveProgress = (t - 20.5) / 5.0; // 0..1
  const waveX = -16 + waveProgress * 32;

  const isVortexSpin = t >= 5.5 && t < 11.0;
  const spinAngle = isVortexSpin ? (t - 5.5) * 0.45 : 0;
  const cosSpin = Math.cos(spinAngle);
  const sinSpin = Math.sin(spinAngle);

  for (let i = 0; i < DRONE_COUNT; i++) {
    const idx = i * 6;
    const seed = seeds[i];

    // Staggered per-drone transition timing for organic swarm movement
    const stagger = (i / DRONE_COUNT) * 0.18;
    const localBlend = blend === 0 ? 0 : smoothstep(stagger, 1.0, blend * (1 + 0.18));

    let x = src[idx] + (dst[idx] - src[idx]) * localBlend;
    let y = src[idx + 1] + (dst[idx + 1] - src[idx + 1]) * localBlend;
    let z = src[idx + 2] + (dst[idx + 2] - src[idx + 2]) * localBlend;

    // Arc lift during transitions so drones don't clip straight through each other
    if (localBlend > 0 && localBlend < 1) {
      const arc = Math.sin(localBlend * Math.PI) * (2.2 + Math.sin(seed) * 1.4);
      y += arc;
      z += Math.cos(seed) * Math.sin(localBlend * Math.PI) * 1.8;
    }

    // Gentle rotation during vortex act
    if (spinAngle !== 0 && src === vortex) {
      const rx = x * cosSpin - z * sinSpin;
      const rz = x * sinSpin + z * cosSpin;
      x = rx;
      z = rz;
    }

    // Subtle hover jitter (locked steady during portrait for maximum clarity)
    const hoverAmp = (y > 1.0 && !(t >= 12.5 && t < 25.5)) ? 0.08 : 0.0;
    x += Math.sin(realClock * 1.9 + seed) * hoverAmp;
    y += Math.cos(realClock * 2.3 + seed * 1.3) * hoverAmp;

    dummy.position.set(x, y, z);
    // Crisp matrix dot size for portrait
    const scale = t >= 11 && t < 25.5 ? 0.92 : 1.1;
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    droneMesh.setMatrixAt(i, dummy.matrix);

    // Color interpolation
    let r = src[idx + 3] + (dst[idx + 3] - src[idx + 3]) * localBlend;
    let g = src[idx + 4] + (dst[idx + 4] - src[idx + 4]) * localBlend;
    let b = src[idx + 5] + (dst[idx + 5] - src[idx + 5]) * localBlend;

    // Subtle white shimmer wave in Act 4
    if (isWaveActive) {
      const dist = Math.abs(x - waveX);
      if (dist < 4.0) {
        const boost = (1 - dist / 4.0) * Math.sin(waveProgress * Math.PI) * 0.45;
        r = Math.min(1.15, r + boost);
        g = Math.min(1.15, g + boost);
        b = Math.min(1.2, b + boost);
      }
    }

    const cIdx = i * 3;
    instanceColors[cIdx] = r;
    instanceColors[cIdx + 1] = g;
    instanceColors[cIdx + 2] = b;
  }

  droneMesh.instanceMatrix.needsUpdate = true;
  droneMesh.instanceColor.needsUpdate = true;
}

// --- Background Music (Always On & Looping from 27s) ---
const bgAudio = document.getElementById('bg-audio');
createAudioController(bgAudio);

window.addEventListener('resize', () => {
  const aspect = window.innerWidth / window.innerHeight;
  responsiveCamZ = getResponsiveCamZ(aspect);
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  composer.setSize(window.innerWidth, window.innerHeight);
});

// --- Animation Loop ---
const clock = new THREE.Clock();
let realClock = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  realClock += dt;

  showTime = (showTime + dt) % TOTAL_DURATION;

  // Subtle camera drift when user hasn't taken manual control
  if (!userInteracting) {
    const sway = Math.sin(realClock * 0.28) * 1.2;
    camera.position.x += (sway - camera.position.x) * 0.02;
    camera.position.y += (20.0 + Math.cos(realClock * 0.22) * 0.5 - camera.position.y) * 0.02;
    camera.position.z += (responsiveCamZ - camera.position.z) * 0.04;
  }

  updateDrones(showTime, realClock);
  controls.update();
  composer.render();
}

animate();
