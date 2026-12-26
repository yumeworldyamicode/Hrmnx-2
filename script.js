import * as THREE from "three";
import { Reflector } from "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/objects/Reflector.js";
import { RoomEnvironment } from "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/environments/RoomEnvironment.js";

const canvas = document.querySelector("#prism-scene");
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);

const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
camera.position.set(4.8, 8.2, 9.5);
camera.lookAt(0, -0.493, 0);

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  powerPreference: "high-performance"
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.32;

// A reflection environment for the glass; the visible background remains pure black.
const pmrem = new THREE.PMREMGenerator(renderer);
const studioEnvironment = pmrem.fromScene(new RoomEnvironment(), 0.035).texture;
scene.environment = studioEnvironment;
scene.environmentIntensity = 1.65;
pmrem.dispose();

scene.add(new THREE.AmbientLight(0x9ca5c0, 0.34));

const softTop = new THREE.DirectionalLight(0xe8efff, 1.55);
softTop.position.set(-2.5, 6, 4);
scene.add(softTop);

const rimLight = new THREE.DirectionalLight(0xffffff, 0.8);
rimLight.position.set(3, 4, -4);
scene.add(rimLight);

const goldenLight = new THREE.PointLight(0xffc21a, 0, 7, 2);
goldenLight.position.set(-3.2, 0.15, 2.4);
scene.add(goldenLight);

const warmLight = new THREE.PointLight(0xffc64a, 0, 5, 2);
warmLight.position.set(2.8, -0.2, 2.1);
scene.add(warmLight);

const whiteLight = new THREE.PointLight(0xffffff, 0, 6, 2);
whiteLight.position.set(0.2, 2.2, 3.5);
scene.add(whiteLight);

// The triangular cross-section stands upright while the extrusion rests along the floor.
const prismShape = new THREE.Shape();
prismShape.moveTo(-1.22, -0.78);
prismShape.lineTo(1.22, -0.78);
prismShape.lineTo(0.02, 1.28);
prismShape.closePath();

const prismDepth = 1.55;
const prismGeometry = new THREE.ExtrudeGeometry(prismShape, {
  depth: prismDepth,
  bevelEnabled: true,
  bevelSegments: 4,
  steps: 1,
  bevelSize: 0.035,
  bevelThickness: 0.035,
  curveSegments: 10
});
// Centre the geometry so rotation uses the true vertical axis.
prismGeometry.translate(0, 0.0933333333, -prismDepth / 2);
prismGeometry.computeVertexNormals();

const glass = new THREE.MeshPhysicalMaterial({
  color: 0xe9f0ff,
  metalness: 0.0,
  roughness: 0.018,
  transmission: 0.985,
  thickness: 2.1,
  ior: 1.49,
  transparent: true,
  opacity: 0.96,
  clearcoat: 1,
  clearcoatRoughness: 0.006,
  side: THREE.DoubleSide,
  attenuationColor: new THREE.Color(0xf4e5e8),
  attenuationDistance: 3.6,
  envMapIntensity: 2.35,
  depthWrite: false
});

const prism = new THREE.Group();
prism.add(new THREE.Mesh(prismGeometry, glass));

// Delicate bevel highlights make the glass silhouette readable against black.
const edges = new THREE.EdgesGeometry(prismGeometry, 14);
prism.add(new THREE.LineSegments(
  edges,
  new THREE.LineBasicMaterial({
    color: 0xdceaff,
    transparent: true,
    opacity: 0.58
  })
));

function makeLettering(label, color) {
  const textureCanvas = document.createElement("canvas");
  textureCanvas.width = 1200;
  textureCanvas.height = 420;
  const ctx = textureCanvas.getContext("2d");

  ctx.clearRect(0, 0, textureCanvas.width, textureCanvas.height);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // Gugi supports both Hangul and Latin, keeping both inscriptions
  // in the same geometric display typeface.
  ctx.font = '400 190px "Gugi", sans-serif';
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  ctx.fillText(label, 600, 210);

  const texture = new THREE.CanvasTexture(textureCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();

  return new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    opacity: 0.98,
    side: THREE.FrontSide,
    depthWrite: false,
    depthTest: false,
    toneMapped: false
  });
}

// Explicitly request the Hangul and Latin glyph subsets before drawing.
// Passing the actual text is important: without it, the browser may only
// preload the Latin subset of a unicode-range-split Google Font.
await document.fonts.load('400 190px "Gugi"', "레이RAYE");
await document.fonts.ready;
if (!document.fonts.check('400 190px "Gugi"', "레이RAYE")) {
  console.warn("Gugi did not finish loading for every inscription glyph.");
}

// The lettering is mapped to each sloping face. The Korean inscription sits
// recessed inside the glass on both sloping faces.
const triangleCenter = new THREE.Vector3(0, 0, 0);
function addFaceInscription(start, end, label, color, inset = 0.12) {
  const a = new THREE.Vector3(start[0], start[1] + 0.0933333333, 0);
  const b = new THREE.Vector3(end[0], end[1] + 0.0933333333, 0);
  const edgeDirection = new THREE.Vector3().subVectors(b, a).normalize();
  const extrusionDirection = new THREE.Vector3(0, 0, 1);
  const midpoint = a.clone().add(b).multiplyScalar(0.5);

  // Find the outward normal for this particular sloping face.
  const inward = triangleCenter.clone().sub(midpoint);
  const outward = new THREE.Vector3()
    .crossVectors(edgeDirection, extrusionDirection)
    .normalize();
  if (outward.dot(inward) > 0) outward.negate();

  // Build a right-handed coordinate frame for both slopes.
  const verticalAxis = new THREE.Vector3()
    .crossVectors(outward, edgeDirection)
    .normalize();
  const basis = new THREE.Matrix4().makeBasis(
    edgeDirection,
    verticalAxis,
    outward
  );

  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(a.distanceTo(b) * 0.9, prismDepth * 0.72),
    makeLettering(label, color)
  );

  face.position.copy(midpoint);
  face.position.addScaledVector(outward, -inset);
  face.quaternion.setFromRotationMatrix(basis);
  face.renderOrder = 10;
  prism.add(face);
}

addFaceInscription(
  [-1.22, -0.78],
  [0.02, 1.28],
  "레이",
  "#fff5f5",
  0.18
);

addFaceInscription(
  [1.22, -0.78],
  [0.02, 1.28],
  "RAYE",
  "#fff0ed",
  0.18
);

// The prism rests on the floor and turns around its vertical axis without travelling.
const floorY = -1.18;
// The centred prism base is 0.687 units below its pivot.
prism.position.set(0, floorY + 0.686667, 0);
scene.add(prism);

// A true planar reflection gives the floor a clean, dark mirror finish.
const floor = new Reflector(
  new THREE.PlaneGeometry(200, 200),
  {
    clipBias: 0.003,
    textureWidth: Math.min(2048, Math.max(1024, window.innerWidth * 1.2)),
    textureHeight: Math.min(2048, Math.max(1024, window.innerHeight * 1.2)),
    color: 0x29272b
  }
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = floorY;
scene.add(floor);

// A very restrained colored sheen sits just above the reflective surface.
function makeGlowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const ctx = c.getContext("2d");
  const gradient = ctx.createRadialGradient(256, 256, 3, 256, 256, 250);
  gradient.addColorStop(0, "rgba(255, 194, 35, .25)");
  gradient.addColorStop(0.24, "rgba(255, 180, 20, .11)");
  gradient.addColorStop(1, "rgba(255, 160, 0, 0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 512, 512);
  return new THREE.CanvasTexture(c);
}

const glow = new THREE.Mesh(
  new THREE.PlaneGeometry(4.8, 2.8),
  new THREE.MeshBasicMaterial({
    map: makeGlowTexture(),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0.25,
    toneMapped: false
  })
);
glow.rotation.x = -Math.PI / 2;
glow.position.set(0, floorY + 0.012, 0);
scene.add(glow);

// A photographic-style flare: sharp star rays, an anamorphic streak, rings and ghost reflections.
function makeFlare(color) {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const ctx = c.getContext("2d");
  const cx = 256;
  const cy = 256;

  // Soft outer bloom.
  const bloom = ctx.createRadialGradient(cx, cy, 0, cx, cy, 145);
  bloom.addColorStop(0, "rgba(255,255,255,1)");
  bloom.addColorStop(0.018, "rgba(255,255,255,.98)");
  bloom.addColorStop(0.055, color);
  bloom.addColorStop(0.16, color.replace("1)", ".38)"));
  bloom.addColorStop(0.34, color.replace("1)", ".075)"));
  bloom.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, 512, 512);

  // Long horizontal anamorphic streak.
  const streak = ctx.createLinearGradient(22, 0, 490, 0);
  streak.addColorStop(0, "rgba(255,255,255,0)");
  streak.addColorStop(0.28, color.replace("1)", ".08)"));
  streak.addColorStop(0.47, "rgba(255,255,255,.92)");
  streak.addColorStop(0.53, "rgba(255,255,255,.92)");
  streak.addColorStop(0.72, color.replace("1)", ".08)"));
  streak.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = streak;
  ctx.fillRect(12, cy - 1.4, 488, 2.8);

  const vertical = ctx.createLinearGradient(0, 42, 0, 470);
  vertical.addColorStop(0, "rgba(255,255,255,0)");
  vertical.addColorStop(0.48, "rgba(255,255,255,.72)");
  vertical.addColorStop(0.52, "rgba(255,255,255,.72)");
  vertical.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = vertical;
  ctx.fillRect(cx - 1.1, 34, 2.2, 444);

  // Eight-point diffraction star with thin, tapered rays.
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    const length = i % 2 === 0 ? 150 : 78;
    const ray = ctx.createLinearGradient(0, 0, length, 0);
    ray.addColorStop(0, "rgba(255,255,255,.88)");
    ray.addColorStop(0.16, color.replace("1)", ".62)"));
    ray.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(0, -1.15);
    ctx.lineTo(length, 0);
    ctx.lineTo(0, 1.15);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Subtle concentric diffraction rings.
  ctx.strokeStyle = color.replace("1)", ".22)");
  ctx.lineWidth = 1.2;
  [32, 54, 84].forEach((radius) => {
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Small optical ghosts along the horizontal axis.
  [0.22, 0.78].forEach((position, index) => {
    const x = 256 + (position === 0.22 ? -1 : 1) * (index === 0 ? 118 : 142);
    const radius = index === 0 ? 13 : 8;
    const ghost = ctx.createRadialGradient(x, cy, 0, x, cy, radius * 2.5);
    ghost.addColorStop(0, "rgba(255,255,255,.38)");
    ghost.addColorStop(0.4, color.replace("1)", ".22)"));
    ghost.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = ghost;
    ctx.fillRect(x - radius * 2.5, cy - radius * 2.5, radius * 5, radius * 5);
  });

  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;

  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: texture,
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false
  }));
  sprite.scale.set(2.9, 2.9, 1);
  scene.add(sprite);
  return sprite;
}

const amberFlare = makeFlare("rgba(255,190,25,1)");
const whiteFlare = makeFlare("rgba(255,255,255,1)");
const goldFlare = makeFlare("rgba(255,194,68,1)");

// Screen-space bloom gives the light a soft, frame-wide fade.
const flareOverlay = document.createElement("canvas");
flareOverlay.setAttribute("aria-hidden", "true");
Object.assign(flareOverlay.style, { position: "fixed", inset: "0", width: "100%", height: "100%", pointerEvents: "none", zIndex: "2" });
document.body.appendChild(flareOverlay);
const flareContext = flareOverlay.getContext("2d");
let flareWidth = 0, flareHeight = 0;
function resizeFlareOverlay() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  flareWidth = window.innerWidth; flareHeight = window.innerHeight;
  flareOverlay.width = Math.round(flareWidth * dpr); flareOverlay.height = Math.round(flareHeight * dpr);
  flareContext.setTransform(dpr, 0, 0, dpr, 0, 0);
}
function drawScreenFlares(amber, white, gold, returnGlow, phase) {
  const ctx = flareContext, w = flareWidth, h = flareHeight;
  ctx.clearRect(0, 0, w, h); ctx.globalCompositeOperation = "screen";
  const cx = w * (0.5 + Math.sin(phase * Math.PI * 2) * 0.035), cy = h * 0.43;
  const radius = Math.max(w, h) * 0.78;
  const bloom = (x, y, r, rgb, strength) => {
    if (strength <= 0.002) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(" + rgb + "," + (0.13 * strength) + ")");
    g.addColorStop(0.22, "rgba(" + rgb + "," + (0.075 * strength) + ")");
    g.addColorStop(0.58, "rgba(" + rgb + "," + (0.025 * strength) + ")");
    g.addColorStop(1, "rgba(" + rgb + ",0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  };
  bloom(cx - w * 0.12, cy, radius, "255,185,20", Math.max(red, returnGlow * 0.72));
  bloom(cx + w * 0.08, cy - h * 0.04, radius * 0.82, "255,255,255", white * 1.25);
  bloom(cx + w * 0.17, cy + h * 0.04, radius * 0.72, "255,190,75", gold * 0.9);
  const strength = Math.min(1, amber * 0.48 + white * 0.68 + gold * 0.32 + returnGlow * 0.22);
  if (strength > 0.002) {
    const beam = ctx.createLinearGradient(0, 0, w, 0);
    beam.addColorStop(0, "rgba(255,255,255,0)");
    beam.addColorStop(0.18, "rgba(255,190,30," + (0.018 * strength) + ")");
    beam.addColorStop(0.43, "rgba(255,246,210," + (0.045 * strength) + ")");
    beam.addColorStop(0.56, "rgba(255,255,255," + (0.055 * strength) + ")");
    beam.addColorStop(0.78, "rgba(255,205,55," + (0.025 * strength) + ")");
    beam.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = beam; ctx.fillRect(0, cy - h * 0.19, w, h * 0.38);
    const vertical = ctx.createLinearGradient(0, cy - h * 0.42, 0, cy + h * 0.42);
    vertical.addColorStop(0, "rgba(255,255,255,0)");
    vertical.addColorStop(0.5, "rgba(255,245,210," + (0.025 * strength) + ")");
    vertical.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = vertical; ctx.fillRect(0, cy - h * 0.42, w, h * 0.84);
  }
  ctx.globalCompositeOperation = "source-over";
}

const clock = new THREE.Clock();
const cycleDuration = 12.5;

function smoothPulse(value, center, width) {
  const distance = Math.abs(value - center);
  const wrapped = Math.min(distance, 1 - distance);
  const t = THREE.MathUtils.clamp(1 - wrapped / width, 0, 1);
  return t * t * (3 - 2 * t);
}

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;

  if (height > width) {
    camera.position.set(5.2, 10.5, 11.8);
    camera.fov = 38;
  } else {
    camera.position.set(4.8, 8.2, 9.5);
    camera.fov = 31;
  }

  camera.lookAt(0, -0.493, 0);
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}

window.addEventListener("resize", resize, { passive: true });
window.addEventListener("resize", resizeFlareOverlay, { passive: true });
resizeFlareOverlay();
resize();

function animate() {
  requestAnimationFrame(animate);

  const elapsed = clock.getElapsedTime();
  const phase = (elapsed % cycleDuration) / cycleDuration;

  // A slow, steady in-place turn reveals the two inscriptions in sequence.
  prism.rotation.y = elapsed * (Math.PI * 2 / cycleDuration);

  const amber = smoothPulse(phase, 0.24, 0.19);
  const white = smoothPulse(phase, 0.32, 0.15);
  const gold = smoothPulse(phase, 0.39, 0.13);
  const returnGlow = smoothPulse(phase, 0.77, 0.17);

  goldenLight.intensity = 3.4 * Math.max(amber, returnGlow * 0.35);
  whiteLight.intensity = 4.2 * white;
  warmLight.intensity = 2.2 * gold;

  const flareX = Math.sin(phase * Math.PI * 2) * 1.05;
  const flareY = 0.1 + Math.sin(phase * Math.PI * 4) * 0.22;
  const flareZ = 1.45;

  amberFlare.position.set(flareX, flareY, flareZ);
  whiteFlare.position.set(flareX * 0.72 + 0.18, flareY + 0.08, flareZ + 0.08);
  goldFlare.position.set(flareX * 0.5 + 0.35, flareY - 0.12, flareZ + 0.12);

  amberFlare.material.opacity = Math.min(0.92, amber * 0.9 + returnGlow * 0.24);
  whiteFlare.material.opacity = white * 0.96;
  goldFlare.material.opacity = gold * 0.82;

  const flareScale = 1.8 + white * 0.7;
  whiteFlare.scale.set(flareScale * 1.45, flareScale * 0.9, 1);
  amberFlare.scale.set((1.9 + amber * 0.45) * 1.65, 1.9 + amber * 0.45, 1);
  goldFlare.scale.set(1.9, 1.15, 1);

  glow.material.opacity = 0.12 + amber * 0.2 + gold * 0.06;

  renderer.render(scene, camera);
  drawScreenFlares(amber, white, gold, returnGlow, phase);
}

animate();
