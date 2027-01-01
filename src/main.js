import * as THREE from 'three';
import { HOUSE } from './blueprint.js';
import { buildHouse } from './house.js';
import { buildFurniture } from './furniture.js';
import { buildLandscape } from './landscape.js';
import { buildTraditionalClayRoof } from './roof.js';
import { createSolarSystem } from './sky.js';
import { createNavigationController } from './controls.js';
import { createArchitecturalEnvMap } from './textures.js';

// =========================================================================
// 1. Renderer, Scene & Camera Setup
// =========================================================================
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.08, 280);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;
container.appendChild(renderer.domElement);

// Lightweight procedural sky/studio PMREM reflection map (glass, cars, stainless steel, porcelain)
const pbrEnvMap = createArchitecturalEnvMap(renderer);
scene.environment = pbrEnvMap;
scene.environmentIntensity = 0.32;

// =========================================================================
// 2. Build Architectural World
// =========================================================================
const solar = createSolarSystem(scene);
const house = buildHouse();
const furniture = buildFurniture();
const landscape = buildLandscape();
const roof = buildTraditionalClayRoof();

scene.add(landscape.group);
scene.add(house.group);
scene.add(furniture);
scene.add(roof);

const allColliders = [...house.colliders, ...landscape.colliders];
const allInteriorLights = house.interiorLights;
const allExteriorLights = [...house.exteriorLights, ...landscape.gardenLights];

// =========================================================================
// 3. Navigation & Controls
// =========================================================================
const btnModeOrbit = document.getElementById('btn-mode-orbit');
const btnModeWalk = document.getElementById('btn-mode-walk');
const hintOrbit = document.getElementById('hint-orbit');
const hintWalk = document.getElementById('hint-walk');
const roomBadge = document.getElementById('room-indicator');
const touchDpad = document.getElementById('touch-dpad');
const isTouchDevice = () =>
  window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 820;

const nav = createNavigationController({
  camera,
  domElement: renderer.domElement,
  colliders: allColliders,
  doors: house.doors,
  onModeChange: (mode) => {
    btnModeOrbit.classList.toggle('active', mode === 'orbit');
    btnModeWalk.classList.toggle('active', mode === 'walk');
    hintOrbit.classList.toggle('hidden', mode !== 'orbit');
    hintWalk.classList.toggle('hidden', mode !== 'walk');
    touchDpad.classList.toggle('hidden', !(mode === 'walk' && isTouchDevice()));
    if (mode === 'orbit') {
      roomBadge.textContent = 'Vista Externa (Órbita)';
    }
  },
  onRoomChange: (roomName) => {
    roomBadge.textContent = roomName;
  },
});

// Collapsible panels (on phones, start collapsed so the 3D house gets full screen right away!)
function setupCollapse(panelId, btnId, startCollapsedOnMobile = false) {
  const panel = document.getElementById(panelId);
  const btn = document.getElementById(btnId);
  if (!panel || !btn) return;
  const setCollapsed = (collapsed) => {
    panel.classList.toggle('collapsed', collapsed);
    btn.textContent = collapsed ? '+' : '−';
  };
  if (startCollapsedOnMobile && window.innerWidth <= 780) {
    setCollapsed(true);
  }
  btn.addEventListener('click', () => {
    setCollapsed(!panel.classList.contains('collapsed'));
    btn.blur();
  });
  return setCollapsed;
}
const setNavCollapsed = setupCollapse('panel-nav', 'btn-collapse-nav', true);
setupCollapse('panel-solar', 'btn-collapse-solar', false);

// Touch D-Pad controls for mobile first-person walking
document.querySelectorAll('.dpad-btn').forEach((btn) => {
  const code = btn.dataset.key;
  const press = (e) => {
    e.preventDefault();
    btn.classList.add('pressed');
    nav.setVirtualKey(code, true);
  };
  const release = (e) => {
    e.preventDefault();
    btn.classList.remove('pressed');
    nav.setVirtualKey(code, false);
  };
  btn.addEventListener('pointerdown', press);
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointerleave', release);
  btn.addEventListener('pointercancel', release);
});

btnModeOrbit.addEventListener('click', () => {
  nav.setMode('orbit');
  btnModeOrbit.blur();
});
btnModeWalk.addEventListener('click', () => {
  nav.setMode('walk');
  btnModeWalk.blur();
});
document.getElementById('btn-pointer-lock').addEventListener('click', () => nav.requestPointerLock());

// Quick Room Teleport Buttons (on mobile, auto-collapse nav menu after picking a room!)
document.querySelectorAll('.room-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    nav.teleportTo(btn.dataset.room);
    if (window.innerWidth <= 780 && setNavCollapsed) {
      setNavCollapsed(true);
    }
    btn.blur();
  });
});

// Roof visibility toggle (shows traditional clay roof by default; can hide to inspect floor plan!)
let roofVisible = true;
const btnToggleRoof = document.getElementById('btn-toggle-roof');

function setRoofVisible(visible) {
  roofVisible = visible;
  roof.visible = visible;
  house.ceilingGroup.visible = visible;
  btnToggleRoof.classList.toggle('active', visible);
  btnToggleRoof.textContent = visible ? 'Telhado: Visível' : 'Telhado: Oculto';
}

btnToggleRoof.addEventListener('click', () => {
  setRoofVisible(!roofVisible);
  btnToggleRoof.blur();
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyR') {
    setRoofVisible(!roofVisible);
  }
});

// =========================================================================
// 3B. Graphics Quality Switcher (PBR New vs Classic Old — instant toggle!)
// =========================================================================
const trackedMaterials = new Set();
scene.traverse((obj) => {
  if (!obj.isMesh || !obj.material) return;
  const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
  for (const m of mats) {
    if (!m.isMeshStandardMaterial && !m.isMeshPhysicalMaterial) continue;
    if (trackedMaterials.has(m)) continue;
    trackedMaterials.add(m);
    m.userData._pbr = {
      map: m.map,
      color: m.color.clone(),
      normalMap: m.normalMap,
      roughnessMap: m.roughnessMap,
      roughness: m.roughness,
      metalness: m.metalness,
    };
  }
});

let graphicsMode = 'pbr'; // 'pbr' | 'classic'
const btnToggleGraphics = document.getElementById('btn-toggle-graphics');

function setGraphicsMode(nextMode) {
  graphicsMode = nextMode === 'classic' ? 'classic' : 'pbr';
  const isPbr = graphicsMode === 'pbr';

  scene.environment = isPbr ? pbrEnvMap : null;

  for (const m of trackedMaterials) {
    const pbr = m.userData._pbr;
    if (!pbr) continue;
    if (isPbr) {
      m.map = pbr.map;
      m.color.copy(pbr.color);
      m.normalMap = pbr.normalMap;
      m.roughnessMap = pbr.roughnessMap;
      m.roughness = pbr.roughness;
      m.metalness = pbr.metalness;
    } else {
      m.normalMap = null;
      m.roughnessMap = null;
      if (m.userData.classicColorOnly) {
        m.map = null;
        if (m.userData.classicColor !== undefined) {
          m.color.setHex(m.userData.classicColor);
        }
      }
      if (m.userData.classicRoughness !== undefined) {
        m.roughness = m.userData.classicRoughness;
      }
    }
    m.needsUpdate = true;
  }

  if (btnToggleGraphics) {
    btnToggleGraphics.classList.toggle('active', isPbr);
    btnToggleGraphics.textContent = isPbr ? 'Gráficos: PBR (Novo)' : 'Gráficos: Clássico';
  }
  if (typeof applySolarHour === 'function') {
    applySolarHour(solarHour);
  }
}

if (btnToggleGraphics) {
  btnToggleGraphics.addEventListener('click', () => {
    setGraphicsMode(graphicsMode === 'pbr' ? 'classic' : 'pbr');
    btnToggleGraphics.blur();
  });
}

window.addEventListener('keydown', (e) => {
  if (document.activeElement?.tagName === 'INPUT') return;
  if (e.code === 'KeyG') {
    setGraphicsMode(graphicsMode === 'pbr' ? 'classic' : 'pbr');
  }
});

// Doors mode toggle button
const btnToggleDoors = document.getElementById('btn-toggle-doors');
function updateDoorsButtonLabel() {
  const dm = nav.getDoorsMode();
  const labels = { auto: 'Portas: Auto', open: 'Portas: Abertas', closed: 'Portas: Fechadas' };
  btnToggleDoors.textContent = labels[dm];
  btnToggleDoors.classList.toggle('active', dm === 'open');
}
btnToggleDoors.addEventListener('click', () => {
  nav.cycleDoorsMode();
  updateDoorsButtonLabel();
  btnToggleDoors.blur();
});
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyF') {
    setTimeout(updateDoorsButtonLabel, 0);
  }
});

// =========================================================================
// 4. Day / Night Solar Cycle UI & Lighting Coupling
// =========================================================================
const solarSlider = document.getElementById('solar-slider');
const solarTimeDisplay = document.getElementById('solar-time-display');
const solarPeriodDisplay = document.getElementById('solar-period');
const solarAnglesDisplay = document.getElementById('solar-angles');
const btnSolarPlay = document.getElementById('btn-solar-play');
const compassNeedleGroup = document.getElementById('compass-needle-group');
const compassNorthLabel = document.getElementById('compass-north-label');
const compassSunDot = document.getElementById('compass-sun-dot');

// Align compass needle & upright "N" label to lot North (-90° = left, parallel to street)
compassNeedleGroup.setAttribute('transform', `rotate(${HOUSE.northAngleDeg}, 30, 30)`);
if (compassNorthLabel) {
  const nRad = THREE.MathUtils.degToRad(HOUSE.northAngleDeg);
  const lx = 30 + Math.sin(nRad) * 28.5;
  const ly = 30 - Math.cos(nRad) * 28.5 + 3.2;
  compassNorthLabel.setAttribute('x', lx.toFixed(1));
  compassNorthLabel.setAttribute('y', ly.toFixed(1));
}

let solarHour = 9.5; // Default 09:30 crisp morning sun
let solarPlaying = false;

function formatHour(h) {
  const norm = ((h % 24) + 24) % 24;
  const hh = Math.floor(norm);
  const mm = Math.floor((norm - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function applySolarHour(hour) {
  solarHour = ((hour % 24) + 24) % 24;
  solarSlider.value = solarHour.toFixed(2);

  const isPbr = graphicsMode === 'pbr';
  const state = solar.updateSolarTime(solarHour, isPbr);
  solarTimeDisplay.textContent = formatHour(solarHour);
  solarPeriodDisplay.textContent = state.periodLabel;
  solarAnglesDisplay.textContent = `Elevação: ${Math.round(state.elevationDeg)}° · Azimute: ${Math.round(state.azimuthDeg)}°`;

  // Update sun dot on mini compass (projected onto horizontal XZ plane)
  const dotRadius = 21;
  const sx = 30 + state.sunDir.x * dotRadius;
  const sy = 30 + state.sunDir.z * dotRadius;
  compassSunDot.setAttribute('cx', sx.toFixed(1));
  compassSunDot.setAttribute('cy', sy.toFixed(1));
  compassSunDot.setAttribute('fill', state.elevationDeg > 0 ? '#fbbf24' : '#64748b');

  // Smoothly drive interior & exterior architectural lights and environment reflections at dusk/night
  const nf = state.nightFactor;
  if (isPbr) {
    scene.environmentIntensity = 0.08 + (1 - nf) * 0.24;
  }
  for (const item of allInteriorLights) {
    // Keep subtle warm fill inside even during cloudy/late afternoon, full warm glow at night
    const level = 0.08 + nf * 0.92;
    item.light.intensity = item.baseIntensity * level;
    item.bulbMat.emissiveIntensity = 0.15 + nf * 1.45;
  }
  for (const item of allExteriorLights) {
    item.light.intensity = item.baseIntensity * nf;
    item.bulbMat.emissiveIntensity = 0.08 + nf * 1.65;
  }
}

solarSlider.addEventListener('input', (e) => {
  solarPlaying = false;
  btnSolarPlay.classList.remove('playing');
  btnSolarPlay.textContent = '▶ Animar';
  applySolarHour(parseFloat(e.target.value));
});
// Blur slider after pointer release so keyboard arrows return to navigation
solarSlider.addEventListener('change', () => solarSlider.blur());

btnSolarPlay.addEventListener('click', () => {
  solarPlaying = !solarPlaying;
  btnSolarPlay.classList.toggle('playing', solarPlaying);
  btnSolarPlay.textContent = solarPlaying ? '❚❚ Pausar' : '▶ Animar';
  btnSolarPlay.blur();
});

document.querySelectorAll('.preset-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    solarPlaying = false;
    btnSolarPlay.classList.remove('playing');
    btnSolarPlay.textContent = '▶ Animar';
    applySolarHour(parseFloat(btn.dataset.hour));
    btn.blur();
  });
});

// Apply initial morning lighting
applySolarHour(solarHour);

// =========================================================================
// 5. Resize & Animation Loop
// =========================================================================
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  touchDpad.classList.toggle('hidden', !(nav.getMode() === 'walk' && isTouchDevice()));
});

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();

  if (solarPlaying) {
    applySolarHour(solarHour + dt * 1.35); // Full 24h cycle in ~18 seconds
  }

  nav.update(dt);
  renderer.render(scene, camera);
}

animate();

// Expose clean inspection API for automated QA & debugging
window.__CASA3D__ = {
  setSolarHour: applySolarHour,
  setRoofVisible,
  setGraphicsMode,
  teleportTo: nav.teleportTo,
  setMode: nav.setMode,
  setOrbitView: (pos, target) => {
    nav.setMode('orbit', true);
    camera.position.set(...pos);
    nav.orbit.target.set(...target);
    nav.orbit.update();
  },
  getState: () => ({
    mode: nav.getMode(),
    roofVisible,
    graphicsMode,
    solarHour,
    cameraPos: camera.position.toArray(),
    doorCount: house.doors.length,
    colliderCount: allColliders.length,
  }),
};
