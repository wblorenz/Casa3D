import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { HOUSE, LOT, ROOMS, TELEPORTS } from './blueprint.js';

/**
 * Dual Camera Navigation System:
 * 1. Orbit Mode: Drag to orbit around house, scroll zoom, right-drag pan, PLUS WASD/Arrow keys move view!
 * 2. Walk Mode (First-Person Interior):
 *    - W / S or ArrowUp / ArrowDown: Walk forward / backward
 *    - A / D: Strafe left / right
 *    - ArrowLeft / ArrowRight or Q / E: Rotate view smoothly (pure keyboard navigation!)
 *    - Click-drag mouse OR Pointer Lock: Full 360° free look
 *    - Shift: Faster walk
 *    - Smooth circle-vs-AABB wall collision so doorways are effortlessly walkable
 *    - Proximity-triggered automatic door opening (or F key override)
 */
export function createNavigationController({ camera, domElement, colliders, doors, onModeChange, onRoomChange }) {
  const orbit = new OrbitControls(camera, domElement);
  orbit.enableDamping = true;
  orbit.dampingFactor = 0.07;
  orbit.maxPolarAngle = Math.PI * 0.485;
  orbit.minDistance = 2.0;
  orbit.maxDistance = 58.0;
  orbit.target.set(6.4, 1.8, 13.5);

  let mode = 'orbit'; // 'orbit' | 'walk'
  let doorsMode = 'auto'; // 'auto' | 'open' | 'closed'

  // First-person state
  const walkPos = new THREE.Vector3(4.55, HOUSE.floorY + 1.65, 22.8);
  let yaw = 0;      // 0 = looking -Z (into house from front yard)
  let pitch = -0.04;
  let isDragging = false;
  let lastMouseX = 0;
  let lastMouseY = 0;
  let isPointerLocked = false;
  let lastRoomName = 'Área Externa';

  const keys = new Set();
  const playerRadius = 0.27;

  // Initialize hero orbit camera
  camera.position.set(...TELEPORTS.fachada.pos);
  orbit.target.set(...TELEPORTS.fachada.target);
  orbit.update();

  // Keyboard listeners (ignore when an <input> like the solar range slider has focus)
  window.addEventListener('keydown', (e) => {
    if (document.activeElement?.tagName === 'INPUT') return;
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    keys.add(code);

    if (code === 'KeyV') {
      setMode(mode === 'orbit' ? 'walk' : 'orbit');
    } else if (code === 'KeyF') {
      cycleDoorsMode();
    }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  window.addEventListener('blur', () => {
    keys.clear();
    isDragging = false;
  });

  // Mouse drag look in Walk Mode (works even without Pointer Lock!)
  domElement.addEventListener('mousedown', (e) => {
    if (mode !== 'walk') return;
    if (e.button === 0) {
      isDragging = true;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
    }
  });

  window.addEventListener('mouseup', () => {
    isDragging = false;
  });

  window.addEventListener('mousemove', (e) => {
    if (mode !== 'walk') return;
    const sens = 0.0026;
    if (isPointerLocked) {
      yaw -= e.movementX * sens;
      pitch = THREE.MathUtils.clamp(pitch - e.movementY * sens, -1.25, 1.25);
    } else if (isDragging) {
      const dx = e.clientX - lastMouseX;
      const dy = e.clientY - lastMouseY;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      yaw -= dx * sens * 1.3;
      pitch = THREE.MathUtils.clamp(pitch - dy * sens * 1.3, -1.25, 1.25);
    }
  });

  // Touch drag look in Walk Mode (lets mobile users look 360° by swiping on screen)
  let activeTouchId = null;
  let lastTouchX = 0;
  let lastTouchY = 0;

  domElement.addEventListener('touchstart', (e) => {
    if (mode !== 'walk') return;
    if (activeTouchId === null && e.changedTouches.length > 0) {
      const t = e.changedTouches[0];
      activeTouchId = t.identifier;
      lastTouchX = t.clientX;
      lastTouchY = t.clientY;
    }
  }, { passive: true });

  domElement.addEventListener('touchmove', (e) => {
    if (mode !== 'walk' || activeTouchId === null) return;
    for (const t of e.changedTouches) {
      if (t.identifier === activeTouchId) {
        const dx = t.clientX - lastTouchX;
        const dy = t.clientY - lastTouchY;
        lastTouchX = t.clientX;
        lastTouchY = t.clientY;
        const sens = 0.0042;
        yaw -= dx * sens;
        pitch = THREE.MathUtils.clamp(pitch - dy * sens, -1.25, 1.25);
        break;
      }
    }
  }, { passive: true });

  const endTouch = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === activeTouchId) {
        activeTouchId = null;
        break;
      }
    }
  };
  domElement.addEventListener('touchend', endTouch, { passive: true });
  domElement.addEventListener('touchcancel', endTouch, { passive: true });

  function setVirtualKey(code, pressed) {
    if (pressed) keys.add(code);
    else keys.delete(code);
  }

  document.addEventListener('pointerlockchange', () => {
    isPointerLocked = document.pointerLockElement === domElement;
    const crosshair = document.getElementById('crosshair');
    if (crosshair) {
      crosshair.classList.toggle('hidden', !isPointerLocked);
    }
  });

  function requestPointerLock() {
    if (mode !== 'walk') setMode('walk');
    if (domElement.requestPointerLock) {
      domElement.requestPointerLock();
    }
  }

  function setMode(nextMode, keepPosition = false) {
    if (nextMode === mode && keepPosition) return;
    mode = nextMode;

    if (mode === 'orbit') {
      if (document.pointerLockElement === domElement) {
        document.exitPointerLock();
      }
      orbit.enabled = true;
      if (!keepPosition) {
        camera.position.set(...TELEPORTS.fachada.pos);
        orbit.target.set(...TELEPORTS.fachada.target);
        orbit.update();
      }
    } else {
      orbit.enabled = false;
      if (!keepPosition) {
        // Drop into Sala facing interior if coming fresh from far orbit
        const preset = TELEPORTS.sala;
        walkPos.set(...preset.pos);
        yaw = preset.yaw;
        pitch = preset.pitch;
      }
      applyWalkCamera();
    }

    onModeChange?.(mode);
  }

  function teleportTo(roomKey) {
    const tp = TELEPORTS[roomKey];
    if (!tp) return;
    if (tp.mode === 'orbit') {
      mode = 'orbit';
      if (document.pointerLockElement === domElement) document.exitPointerLock();
      orbit.enabled = true;
      camera.position.set(...tp.pos);
      orbit.target.set(...tp.target);
      orbit.update();
      onModeChange?.('orbit');
    } else {
      mode = 'walk';
      orbit.enabled = false;
      walkPos.set(...tp.pos);
      yaw = tp.yaw;
      pitch = tp.pitch;
      applyWalkCamera();
      onModeChange?.('walk');
    }
  }

  function cycleDoorsMode() {
    if (doorsMode === 'auto') doorsMode = 'open';
    else if (doorsMode === 'open') doorsMode = 'closed';
    else doorsMode = 'auto';
    return doorsMode;
  }

  function getDoorsMode() {
    return doorsMode;
  }

  function applyWalkCamera() {
    camera.position.copy(walkPos);
    const euler = new THREE.Euler(pitch, yaw, 0, 'YXZ');
    camera.quaternion.setFromEuler(euler);
  }

  /**
   * Resolves circle vs AABB collisions iteratively so player slides cleanly along walls
   * and walks effortlessly through doorways.
   */
  function resolveCollisions(pos) {
    // Keep inside reasonable neighborhood bounds
    pos.x = THREE.MathUtils.clamp(pos.x, -4, LOT.width + 4);
    pos.z = THREE.MathUtils.clamp(pos.z, -2, LOT.depth + 8);

    for (let iter = 0; iter < 3; iter++) {
      for (const box of colliders) {
        const closestX = THREE.MathUtils.clamp(pos.x, box.minX, box.maxX);
        const closestZ = THREE.MathUtils.clamp(pos.z, box.minZ, box.maxZ);
        const dx = pos.x - closestX;
        const dz = pos.z - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < playerRadius * playerRadius) {
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const push = playerRadius - dist;
            pos.x += (dx / dist) * push;
            pos.z += (dz / dist) * push;
          } else {
            // Center is inside box; push out along smallest penetration axis
            const penLeft = Math.abs(pos.x - box.minX);
            const penRight = Math.abs(box.maxX - pos.x);
            const penTop = Math.abs(pos.z - box.minZ);
            const penBot = Math.abs(box.maxZ - pos.z);
            const minPen = Math.min(penLeft, penRight, penTop, penBot);
            if (minPen === penLeft) pos.x = box.minX - playerRadius;
            else if (minPen === penRight) pos.x = box.maxX + playerRadius;
            else if (minPen === penTop) pos.z = box.minZ - playerRadius;
            else pos.z = box.maxZ + playerRadius;
          }
        }
      }
    }
  }

  function detectCurrentRoom(x, z) {
    for (const r of ROOMS) {
      if (x >= r.x1 - 0.12 && x <= r.x2 + 0.12 && z >= r.z1 - 0.12 && z <= r.z2 + 0.12) {
        return r;
      }
    }
    return null;
  }

  function update(dt) {
    const clampedDt = Math.min(dt, 0.05);

    if (mode === 'orbit') {
      // Allow keyboard WASD / Arrows to smoothly pan the camera + target in Orbit mode too
      const panSpeed = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 11.0 : 5.5) * clampedDt;
      const forward = new THREE.Vector3();
      camera.getWorldDirection(forward);
      forward.y = 0;
      if (forward.lengthSq() > 0.001) forward.normalize();
      const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

      const move = new THREE.Vector3();
      if (keys.has('KeyW') || keys.has('ArrowUp')) move.add(forward);
      if (keys.has('KeyS') || keys.has('ArrowDown')) move.sub(forward);
      if (keys.has('KeyD') || keys.has('ArrowRight')) move.add(right);
      if (keys.has('KeyA') || keys.has('ArrowLeft')) move.sub(right);

      if (move.lengthSq() > 0) {
        move.normalize().multiplyScalar(panSpeed);
        camera.position.add(move);
        orbit.target.add(move);
      }

      orbit.update();
    } else {
      // First-Person Keyboard Navigation
      const turnSpeed = 1.95 * clampedDt;
      if (keys.has('ArrowLeft') || keys.has('KeyQ')) yaw += turnSpeed;
      if (keys.has('ArrowRight') || keys.has('KeyE')) yaw -= turnSpeed;

      const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
      const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));

      const move = new THREE.Vector3();
      if (keys.has('KeyW') || keys.has('ArrowUp')) move.add(forward);
      if (keys.has('KeyS') || keys.has('ArrowDown')) move.sub(forward);
      if (keys.has('KeyD')) move.add(right);
      if (keys.has('KeyA')) move.sub(right);

      if (move.lengthSq() > 0) {
        const speed = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 4.4 : 2.55) * clampedDt;
        move.normalize().multiplyScalar(speed);
        walkPos.add(move);
        resolveCollisions(walkPos);
      }

      // Smoothly adapt eye height when stepping from garden -> garage -> interior floor
      const currentRoom = detectCurrentRoom(walkPos.x, walkPos.z);
      const targetFloorY = currentRoom ? currentRoom.y : 0.02;
      const targetEyeY = targetFloorY + 1.65;
      walkPos.y = THREE.MathUtils.lerp(walkPos.y, targetEyeY, Math.min(1, clampedDt * 12));

      applyWalkCamera();

      const roomLabel = currentRoom ? currentRoom.name : 'Jardim / Área Externa';
      if (roomLabel !== lastRoomName) {
        lastRoomName = roomLabel;
        onRoomChange?.(roomLabel);
      }
    }

    // Update hinged & sliding glass doors smoothly (proximity auto-open in walk mode, or manual override)
    const refPos = mode === 'walk' ? walkPos : orbit.target;
    for (const d of doors) {
      const triggerDist = d.triggerDist ?? 1.85;
      let targetProgress = 0;
      if (doorsMode === 'open') {
        targetProgress = 1;
      } else if (doorsMode === 'closed') {
        targetProgress = 0;
      } else {
        const dist = mode === 'walk' ? d.worldPos.distanceTo(refPos) : 99;
        targetProgress = dist < triggerDist ? 1 : 0;
      }
      d.progress = THREE.MathUtils.lerp(d.progress ?? 0, targetProgress, Math.min(1, clampedDt * 6.5));
      if (d.kind === 'sliding') {
        d.pivot.position.lerpVectors(d.closedPos, d.openPos, d.progress);
      } else {
        d.currentAngle = THREE.MathUtils.lerp(d.closedAngle, d.openAngle, d.progress);
        d.pivot.rotation.y = d.currentAngle;
      }
    }
  }

  return {
    update,
    setMode,
    getMode: () => mode,
    teleportTo,
    requestPointerLock,
    cycleDoorsMode,
    getDoorsMode,
    setVirtualKey,
    orbit,
  };
}
