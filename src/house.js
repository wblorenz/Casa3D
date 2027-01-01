import * as THREE from 'three';
import { HOUSE, GRID, ROOMS, WALLS } from './blueprint.js';
import {
  createWoodFloorTextures,
  createCeramicTileTextures,
  createPaverTextures,
  createStuccoTextures,
  createDarkWoodTextures,
} from './textures.js';

/**
 * Builds the architectural shell of the house:
 * - Raised concrete plinth & per-room flooring matching the floor plan
 * - Exterior & interior walls with accurate window/door cutouts
 * - Windows with frames, sills, mullions, and realistic glass
 * - Interactive hinged doors (with smooth open/close state)
 * - Interior ceilings and warm LED ceiling fixtures + exterior wall sconces
 * - Collision AABB list for smooth keyboard first-person navigation
 */
export function buildHouse() {
  const group = new THREE.Group();
  group.name = 'HouseStructure';

  const colliders = [];   // { minX, maxX, minZ, maxZ, id }
  const doors = [];       // { id, pivot, worldPos, closedAngle, openAngle, currentAngle, targetAngle }
  const interiorLights = []; // { light, bulbMat, baseIntensity }
  const exteriorLights = []; // { light, bulbMat, baseIntensity }

  // Shared PBR material texture packs
  const extWallTex = createStuccoTextures('#f1ece2', 552, 0.95);
  const intWallTex = createStuccoTextures('#f7f5f0', 719, 0.42);
  const woodFloor = createWoodFloorTextures();
  const tileFloor = createCeramicTileTextures('#ebe7df', '#c2bbb0', 4, 72);
  const bathTile = createCeramicTileTextures('#eef1f3', '#c8d0d6', 5, 65);
  const garagePaver = createPaverTextures();
  const doorWood = createDarkWoodTextures('#8a5a36', 811);
  const frontDoorWood = createDarkWoodTextures('#6b3f22', 903);

  const extWallMat = new THREE.MeshStandardMaterial({
    map: extWallTex.map,
    normalMap: extWallTex.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.88,
    metalness: 0.02,
  });
  const intWallMat = new THREE.MeshStandardMaterial({
    map: intWallTex.map,
    normalMap: intWallTex.normalMap,
    normalScale: new THREE.Vector2(0.25, 0.25),
    roughness: 0.86,
    metalness: 0.01,
  });
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0xb7b1a6, roughness: 0.92 });
  const ceilingMat = new THREE.MeshStandardMaterial({ color: 0xfaf9f6, roughness: 0.9 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x3b3e45, roughness: 0.36, metalness: 0.48 });
  const whiteFrameMat = new THREE.MeshStandardMaterial({ color: 0xebeae6, roughness: 0.35, metalness: 0.22 });
  const sillMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.48 });
  const woodTrimMat = new THREE.MeshStandardMaterial({
    map: doorWood.map,
    normalMap: doorWood.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.52,
  });
  const handleMat = new THREE.MeshStandardMaterial({ color: 0xdbe0e6, roughness: 0.2, metalness: 0.9 });

  const clearGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdcf0fa,
    transparent: true,
    opacity: 0.30,
    roughness: 0.05,
    metalness: 0.08,
    reflectivity: 0.9,
    depthWrite: false,
  });
  const frostedGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6eff4,
    transparent: true,
    opacity: 0.68,
    roughness: 0.55,
    metalness: 0.02,
    depthWrite: false,
  });

  // 1. Raised Foundation Plinths (prevent gaps under walls and give realistic architectural step)
  function addPlinth(x1, z1, x2, z2, topY) {
    const w = x2 - x1;
    const d = z2 - z1;
    const h = topY + 0.04;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), plinthMat);
    mesh.position.set((x1 + x2) / 2, topY - h / 2 - 0.005, (z1 + z2) / 2);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    group.add(mesh);
  }
  addPlinth(GRID.xCozLeft - 0.08, GRID.zEscrBot - 0.08, GRID.xSalaGarWall + 0.08, GRID.zFrontWall + 0.08, HOUSE.floorY);
  addPlinth(GRID.xRearLeft - 0.08, GRID.zSuiteTop - 0.08, GRID.xRightWall, GRID.zGarTop + 0.08, HOUSE.floorY);
  // Bridge plinth under hallway / Sala-to-Corredor transition (closes 16 cm gap)
  addPlinth(GRID.xSalaGarWall + 0.08, GRID.zEscrBot - 0.08, GRID.xRearLeft - 0.08, GRID.zGarTop + 0.08, HOUSE.floorY);
  // Foundation curb under right garage wall (closes 8 cm gap between garage floor and house_east wall base)
  addPlinth(GRID.xRightWall - HOUSE.extWallT, GRID.zGarTop + 0.08, GRID.xRightWall, GRID.zFrontWall, HOUSE.floorY);
  addPlinth(GRID.xSalaGarWall, GRID.zGarTop, GRID.xRightWall - HOUSE.extWallT, GRID.zGarFront, HOUSE.garageFloorY);

  // Small concrete entrance step outside front door
  const frontStep = new THREE.Mesh(new THREE.BoxGeometry(1.15, HOUSE.floorY * 0.55, 0.42), plinthMat);
  frontStep.position.set(4.55, HOUSE.floorY * 0.275, GRID.zFrontWall + 0.24);
  frontStep.receiveShadow = true;
  frontStep.castShadow = true;
  group.add(frontStep);

  // 2. Per-Room PBR Floor Slabs (clone repeat per room without duplicating canvas memory!)
  function clonePbrSet(set, rx, ry) {
    const map = set.map.clone();
    map.repeat.set(rx, ry);
    map.needsUpdate = true;
    const normalMap = set.normalMap.clone();
    normalMap.repeat.set(rx, ry);
    normalMap.needsUpdate = true;
    const roughnessMap = set.roughnessMap.clone();
    roughnessMap.repeat.set(rx, ry);
    roughnessMap.needsUpdate = true;
    return { map, normalMap, roughnessMap };
  }

  for (const room of ROOMS) {
    const w = room.x2 - room.x1;
    const d = room.z2 - room.z1;
    let mat;
    if (room.floor === 'wood') {
      const pbr = clonePbrSet(woodFloor, w / 1.8, d / 2.2);
      mat = new THREE.MeshStandardMaterial({
        ...pbr,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughness: 0.95,
        metalness: 0.04,
      });
      mat.userData.classicRoughness = 0.58;
    } else if (room.floor === 'tile') {
      const isBath = room.id.startsWith('banheiro');
      const pbr = clonePbrSet(isBath ? bathTile : tileFloor, w / 1.4, d / 1.4);
      mat = new THREE.MeshStandardMaterial({
        ...pbr,
        normalScale: new THREE.Vector2(0.6, 0.6),
        roughness: 0.92,
        metalness: 0.06,
      });
      mat.userData.classicRoughness = 0.42;
    } else {
      const pbr = clonePbrSet(garagePaver, w / 1.6, d / 1.6);
      mat = new THREE.MeshStandardMaterial({
        ...pbr,
        normalScale: new THREE.Vector2(1.0, 1.0),
        roughness: 0.96,
        metalness: 0.02,
      });
      mat.userData.classicRoughness = 0.90;
    }

    const slab = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    slab.rotation.x = -Math.PI / 2;
    slab.position.set((room.x1 + room.x2) / 2, room.y + 0.002, (room.z1 + room.z2) / 2);
    slab.receiveShadow = true;
    slab.name = `Floor_${room.id}`;
    group.add(slab);
  }

  // 3. Build Walls with Exact Cutouts for Doors & Windows
  const wallBaseY = HOUSE.floorY;
  const wallTopY = HOUSE.floorY + HOUSE.wallHeight;

  function addWallBox(x1, y1, z1, x2, y2, z2, mat, addCollider = false, colliderId = '') {
    const w = Math.abs(x2 - x1);
    const h = Math.abs(y2 - y1);
    const d = Math.abs(z2 - z1);
    if (w < 0.005 || h < 0.005 || d < 0.005) return;

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    if (addCollider) {
      colliders.push({
        minX: Math.min(x1, x2),
        maxX: Math.max(x1, x2),
        minZ: Math.min(z1, z2),
        maxZ: Math.max(z1, z2),
        id: colliderId,
      });
    }
  }

  function buildWindow(wall, op) {
    const len = op.to - op.from;
    const h = op.head - op.sill;
    const mid = (op.from + op.to) / 2;
    const yMid = wallBaseY + op.sill + h / 2;
    const t = wall.thickness;
    const isH = wall.axis === 'h';

    const winGroup = new THREE.Group();
    const fMat = op.sliding ? frameMat : whiteFrameMat;
    const gMat = op.frosted ? frostedGlassMat : clearGlassMat;
    const frameBar = 0.045;
    const frameDepth = t + 0.02;

    // Outer frame rails (top, bottom, left, right)
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(len, frameBar, frameDepth), fMat);
    topBar.position.set(0, h / 2 - frameBar / 2, 0);
    const botBar = new THREE.Mesh(new THREE.BoxGeometry(len, frameBar, frameDepth), fMat);
    botBar.position.set(0, -h / 2 + frameBar / 2, 0);
    const leftBar = new THREE.Mesh(new THREE.BoxGeometry(frameBar, h, frameDepth), fMat);
    leftBar.position.set(-len / 2 + frameBar / 2, 0, 0);
    const rightBar = new THREE.Mesh(new THREE.BoxGeometry(frameBar, h, frameDepth), fMat);
    rightBar.position.set(len / 2 - frameBar / 2, 0, 0);
    winGroup.add(topBar, botBar, leftBar, rightBar);

    // Center mullion(s)
    if (len > 1.05) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.035, h - frameBar * 2, frameDepth * 0.7), fMat);
      winGroup.add(mullion);
    }

    // Stone sill (peitoril)
    const sill = new THREE.Mesh(new THREE.BoxGeometry(len + 0.08, 0.035, t + 0.09), sillMat);
    sill.position.set(0, -h / 2 - 0.012, 0);
    sill.castShadow = true;
    sill.receiveShadow = true;
    winGroup.add(sill);

    // Glass pane
    const pane = new THREE.Mesh(new THREE.BoxGeometry(len - frameBar * 1.6, h - frameBar * 1.6, 0.016), gMat);
    winGroup.add(pane);

    if (isH) {
      winGroup.position.set(mid, yMid, wall.pos);
    } else {
      winGroup.position.set(wall.pos, yMid, mid);
      winGroup.rotation.y = Math.PI / 2;
    }
    group.add(winGroup);
  }

  function buildSlidingGlassDoor(wall, op) {
    const len = op.to - op.from;
    const h = op.head;
    const t = wall.thickness;
    const isH = wall.axis === 'h';
    const meta = op.doorMeta;
    const mid = (op.from + op.to) / 2;
    const frameW = 0.045;
    const innerW = len - frameW * 2;
    const leafW = innerW * 0.52; // Slight overlap in the middle like real 2-track sliding doors
    const leafH = h - frameW * 1.5;
    const stileW = 0.045;
    const slideDir = meta.slideDir || -1; // -1: right leaf slides left over fixed left leaf

    // Outer aluminum frame + dual track + stone threshold (soleira)
    const frameGroup = new THREE.Group();
    const topTrack = new THREE.Mesh(new THREE.BoxGeometry(len + 0.02, frameW, t + 0.025), frameMat);
    topTrack.position.set(0, h - frameW / 2, 0);
    const botTrack = new THREE.Mesh(new THREE.BoxGeometry(len + 0.02, 0.024, t + 0.025), frameMat);
    botTrack.position.set(0, 0.012, 0);
    const leftJamb = new THREE.Mesh(new THREE.BoxGeometry(frameW, h, t + 0.025), frameMat);
    leftJamb.position.set(-len / 2 + frameW / 2, h / 2, 0);
    const rightJamb = new THREE.Mesh(new THREE.BoxGeometry(frameW, h, t + 0.025), frameMat);
    rightJamb.position.set(len / 2 - frameW / 2, h / 2, 0);
    const threshold = new THREE.Mesh(new THREE.BoxGeometry(len + 0.08, 0.03, t + 0.14), sillMat);
    threshold.position.set(0, -0.012, 0);
    threshold.receiveShadow = true;
    frameGroup.add(topTrack, botTrack, leftJamb, rightJamb, threshold);

    function makeGlassPanel(w, ph, withHandle) {
      const panel = new THREE.Group();
      const topR = new THREE.Mesh(new THREE.BoxGeometry(w, stileW, 0.032), frameMat);
      topR.position.set(0, ph / 2 - stileW / 2, 0);
      const botR = new THREE.Mesh(new THREE.BoxGeometry(w, stileW * 1.15, 0.032), frameMat);
      botR.position.set(0, -ph / 2 + (stileW * 1.15) / 2, 0);
      const leftR = new THREE.Mesh(new THREE.BoxGeometry(stileW, ph, 0.032), frameMat);
      leftR.position.set(-w / 2 + stileW / 2, 0, 0);
      const rightR = new THREE.Mesh(new THREE.BoxGeometry(stileW, ph, 0.032), frameMat);
      rightR.position.set(w / 2 - stileW / 2, 0, 0);
      const glass = new THREE.Mesh(
        new THREE.BoxGeometry(w - stileW * 1.8, ph - stileW * 2, 0.014),
        clearGlassMat
      );
      panel.add(topR, botR, leftR, rightR, glass);

      if (withHandle) {
        // Sleek vertical stainless steel pull bar on both faces
        const hx = slideDir < 0 ? w / 2 - stileW * 1.65 : -w / 2 + stileW * 1.65;
        for (const side of [-1, 1]) {
          const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.42, 10), handleMat);
          bar.position.set(hx, -0.04, side * 0.036);
          panel.add(bar);
        }
      }
      return panel;
    }

    // Fixed leaf on the side toward slideDir (outer track)
    const fixedOffset = (innerW / 2 - leafW / 2) * slideDir;
    const fixedLeaf = makeGlassPanel(leafW, leafH, false);
    fixedLeaf.position.set(fixedOffset, 0.024 + leafH / 2, -0.022);
    frameGroup.add(fixedLeaf);

    // Sliding leaf on the opposite side (inner track), slides cleanly over the fixed leaf
    const closedOffset = -fixedOffset;
    const openOffset = fixedOffset - slideDir * 0.02;
    const slidingLeaf = makeGlassPanel(leafW, leafH, true);
    slidingLeaf.position.set(closedOffset, 0.024 + leafH / 2, 0.022);
    frameGroup.add(slidingLeaf);

    if (isH) {
      frameGroup.position.set(mid, wallBaseY, wall.pos);
    } else {
      frameGroup.position.set(wall.pos, wallBaseY, mid);
      frameGroup.rotation.y = Math.PI / 2;
    }
    group.add(frameGroup);

    // Add a collider ONLY for the fixed glass panel so the user naturally walks through the open sliding side!
    const fixedStart = slideDir < 0 ? op.from : op.to - leafW;
    const fixedEnd = slideDir < 0 ? op.from + leafW * 0.94 : op.to;
    if (isH) {
      colliders.push({
        minX: fixedStart,
        maxX: fixedEnd,
        minZ: wall.pos - t / 2,
        maxZ: wall.pos + t / 2,
        id: `${meta.id}_fixed`,
      });
    } else {
      colliders.push({
        minX: wall.pos - t / 2,
        maxX: wall.pos + t / 2,
        minZ: fixedStart,
        maxZ: fixedEnd,
        id: `${meta.id}_fixed`,
      });
    }

    // Small exterior concrete step from courtyard patio (0.045m) up to kitchen floor (0.14m)
    const step = new THREE.Mesh(new THREE.BoxGeometry(len * 0.62, HOUSE.floorY * 0.55, 0.34), plinthMat);
    const stepX = slideDir < 0 ? op.to - (len * 0.31) : op.from + (len * 0.31);
    step.position.set(stepX, HOUSE.floorY * 0.275, wall.pos - t / 2 - 0.17);
    step.receiveShadow = true;
    step.castShadow = true;
    group.add(step);

    doors.push({
      id: meta.id,
      kind: 'sliding',
      pivot: slidingLeaf,
      worldPos: new THREE.Vector3(isH ? mid : wall.pos, wallBaseY + 1.0, isH ? wall.pos : mid),
      closedPos: new THREE.Vector3(closedOffset, 0.024 + leafH / 2, 0.022),
      openPos: new THREE.Vector3(openOffset, 0.024 + leafH / 2, 0.022),
      progress: 0,
      triggerDist: 2.25,
    });
  }

  function buildDoor(wall, op) {
    if (op.doorMeta?.kind === 'sliding_glass') {
      buildSlidingGlassDoor(wall, op);
      return;
    }
    const len = op.to - op.from;
    const h = op.head;
    const t = wall.thickness;
    const isH = wall.axis === 'h';
    const meta = op.doorMeta;
    const frameW = 0.045;
    const leafW = len - frameW * 2;
    const leafH = h - frameW;
    const leafT = 0.042;

    // Door frame (batente)
    const frameGroup = new THREE.Group();
    const topJamb = new THREE.Mesh(new THREE.BoxGeometry(len + 0.02, frameW, t + 0.025), woodTrimMat);
    topJamb.position.set(0, h - frameW / 2, 0);
    const leftJamb = new THREE.Mesh(new THREE.BoxGeometry(frameW, h, t + 0.025), woodTrimMat);
    leftJamb.position.set(-len / 2 + frameW / 2, h / 2, 0);
    const rightJamb = new THREE.Mesh(new THREE.BoxGeometry(frameW, h, t + 0.025), woodTrimMat);
    rightJamb.position.set(len / 2 - frameW / 2, h / 2, 0);
    frameGroup.add(topJamb, leftJamb, rightJamb);

    const mid = (op.from + op.to) / 2;
    if (isH) {
      frameGroup.position.set(mid, wallBaseY, wall.pos);
    } else {
      frameGroup.position.set(wall.pos, wallBaseY, mid);
      frameGroup.rotation.y = Math.PI / 2;
    }
    group.add(frameGroup);

    // Door leaf pivot at hinge edge
    const pivot = new THREE.Group();
    const hingePos = meta.hingeAt === 'from' ? op.from + frameW : op.to - frameW;
    const leafDir = meta.hingeAt === 'from' ? 1 : -1;

    if (isH) {
      pivot.position.set(hingePos, wallBaseY, wall.pos);
    } else {
      pivot.position.set(wall.pos, wallBaseY, hingePos);
    }

    const leafWood = meta.style === 'front' ? frontDoorWood : doorWood;
    const leafMat = new THREE.MeshStandardMaterial({
      map: leafWood.map,
      normalMap: leafWood.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: meta.style === 'front' ? 0.42 : 0.50,
      metalness: 0.05,
    });

    const leafGeo = isH
      ? new THREE.BoxGeometry(leafW, leafH, leafT)
      : new THREE.BoxGeometry(leafT, leafH, leafW);
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    if (isH) {
      leaf.position.set((leafW / 2) * leafDir, leafH / 2, 0);
    } else {
      leaf.position.set(0, leafH / 2, (leafW / 2) * leafDir);
    }
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    pivot.add(leaf);

    // Door handle on both sides
    const handleOffset = (leafW - 0.11) * leafDir;
    for (const side of [-1, 1]) {
      const handle = new THREE.Mesh(
        isH ? new THREE.BoxGeometry(0.12, 0.024, 0.045) : new THREE.BoxGeometry(0.045, 0.024, 0.12),
        handleMat
      );
      if (isH) {
        handle.position.set(handleOffset, 1.0, side * 0.038);
      } else {
        handle.position.set(side * 0.038, 1.0, handleOffset);
      }
      pivot.add(handle);
    }

    group.add(pivot);

    // Compute natural inward swing direction (85 degrees open) in right-handed +Y coordinates
    const swingAngle = (Math.PI * 0.47) * meta.swingDir * (isH ? -leafDir : leafDir);
    doors.push({
      id: meta.id,
      pivot,
      worldPos: new THREE.Vector3(
        isH ? mid : wall.pos,
        wallBaseY + 1.0,
        isH ? wall.pos : mid
      ),
      closedAngle: 0,
      openAngle: swingAngle,
      currentAngle: 0,
      targetAngle: 0,
    });
  }

  for (const wall of WALLS) {
    const mat = wall.exterior ? extWallMat : intWallMat;
    const halfT = wall.thickness / 2;
    const isH = wall.axis === 'h';
    const sorted = [...(wall.openings || [])].sort((a, b) => a.from - b.from);

    let cursor = wall.start;

    const addSeg = (a, b, yLow, yHigh, solidForCollider) => {
      if (b - a < 0.01) return;
      if (isH) {
        addWallBox(a, yLow, wall.pos - halfT, b, yHigh, wall.pos + halfT, mat, solidForCollider, wall.id);
      } else {
        addWallBox(wall.pos - halfT, yLow, a, wall.pos + halfT, yHigh, b, mat, solidForCollider, wall.id);
      }
    };

    for (const op of sorted) {
      // Solid full-height wall before opening
      addSeg(cursor, op.from, wallBaseY, wallTopY, true);

      // Header above opening
      addSeg(op.from, op.to, wallBaseY + op.head, wallTopY, false);

      if (op.type === 'window') {
        // Sill wall below window (blocks walking through windows!)
        addSeg(op.from, op.to, wallBaseY, wallBaseY + op.sill, true);
        buildWindow(wall, op);
      } else if (op.type === 'door') {
        buildDoor(wall, op);
      }

      cursor = op.to;
    }

    // Remaining wall after last opening
    addSeg(cursor, wall.end, wallBaseY, wallTopY, true);
  }

  // 4. Garage Front Architectural Pillars & Overhead Beam (open vehicular bay at Z = 21.50)
  const beamH = 0.42;
  // Left garage pillar (extension of sala/garage dividing wall to zGarFront)
  addWallBox(
    GRID.xSalaGarWall - 0.11,
    HOUSE.garageFloorY,
    GRID.zFrontWall,
    GRID.xSalaGarWall + 0.11,
    wallTopY,
    GRID.zGarFront + 0.05,
    extWallMat,
    true,
    'garage_pillar_left'
  );
  // Right garage pillar at right wall (starts cleanly at zFrontWall where house_east ends)
  addWallBox(
    GRID.xRightWall - 0.22,
    HOUSE.garageFloorY,
    GRID.zFrontWall,
    GRID.xRightWall,
    wallTopY,
    GRID.zGarFront + 0.05,
    extWallMat,
    true,
    'garage_pillar_right'
  );
  // Overhead lintel beam spanning the garage opening (strictly between pillars to prevent coplanar z-fighting)
  addWallBox(
    GRID.xSalaGarWall + 0.11,
    wallTopY - beamH,
    GRID.zGarFront - 0.16,
    GRID.xRightWall - 0.22,
    wallTopY,
    GRID.zGarFront + 0.05,
    extWallMat,
    false
  );

  // 5. Interior Ceiling Slabs (inset cleanly inside exterior walls so top stays strictly below clay roof)
  const ceilingGroup = new THREE.Group();
  ceilingGroup.name = 'HouseCeilings';

  function addCeiling(x1, z1, x2, z2) {
    const w = x2 - x1;
    const d = z2 - z1;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), ceilingMat);
    slab.position.set((x1 + x2) / 2, HOUSE.ceilingY + 0.02, (z1 + z2) / 2);
    slab.receiveShadow = true;
    ceilingGroup.add(slab);
  }
  const inset = HOUSE.extWallT / 2;
  addCeiling(GRID.xCozLeft + inset, GRID.zEscrBot + inset, GRID.xRightWall - HOUSE.extWallT, GRID.zFrontWall - inset);
  addCeiling(GRID.xSalaGarWall + inset, GRID.zFrontWall - inset, GRID.xRightWall - HOUSE.extWallT, GRID.zGarFront - 0.16);
  addCeiling(GRID.xRearLeft + inset, GRID.zSuiteTop + inset, GRID.xRightWall - HOUSE.extWallT, GRID.zEscrBot + inset);
  group.add(ceilingGroup);

  // 6. Interior Ceiling Lights (automatically illuminate rooms at dusk & night)
  const roomLightSpecs = [
    { x: 2.9,  z: 18.2, intensity: 1.8, dist: 7.0 },  // Cozinha
    { x: 5.7,  z: 18.2, intensity: 2.2, dist: 8.5 },  // Sala
    { x: 9.5,  z: 19.0, intensity: 1.8, dist: 7.5 },  // Garagem
    { x: 11.35, z: 12.2, intensity: 1.2, dist: 6.5 }, // Corredor
    { x: 9.1,  z: 14.3, intensity: 1.4, dist: 5.5 },  // Escritório
    { x: 9.1,  z: 11.8, intensity: 1.5, dist: 6.0 },  // Quarto
    { x: 9.1,  z: 9.55, intensity: 1.1, dist: 4.5 },  // Banheiro Social
    { x: 9.1,  z: 8.10, intensity: 1.1, dist: 4.5 },  // Banheiro Suíte
    { x: 9.7,  z: 5.70, intensity: 1.9, dist: 7.5 },  // Suíte
  ];

  const fixtureTrimMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.4 });
  for (const spec of roomLightSpecs) {
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e7,
      emissive: new THREE.Color(0xffd28a),
      emissiveIntensity: 0.15,
      roughness: 0.2,
    });
    const trim = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.025, 16), fixtureTrimMat);
    trim.position.set(spec.x, HOUSE.ceilingY - 0.01, spec.z);
    const diffuser = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 16), bulbMat);
    diffuser.position.set(spec.x, HOUSE.ceilingY - 0.016, spec.z);
    ceilingGroup.add(trim, diffuser);

    const light = new THREE.PointLight(0xffd699, 0, spec.dist, 1.6);
    light.position.set(spec.x, HOUSE.ceilingY - 0.25, spec.z);
    group.add(light);

    interiorLights.push({ light, bulbMat, baseIntensity: spec.intensity });
  }

  // Exterior Facade Wall Sconces (arandelas)
  const sconceSpecs = [
    { x: 3.85, y: 2.05, z: GRID.zFrontWall + 0.12 },  // Left of front door
    { x: 5.18, y: 2.05, z: GRID.zFrontWall + 0.12 },  // Right of front door
    { x: 7.20, y: 2.10, z: GRID.zGarFront + 0.10 },   // Garage pillar
    { x: GRID.xRearLeft - 0.12, y: 2.05, z: 12.9 },   // Courtyard walkway
    { x: GRID.xRearLeft - 0.12, y: 2.05, z: 6.9 },    // Rear walkway
  ];

  const sconceBodyMat = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.5, metalness: 0.5 });
  for (const s of sconceSpecs) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.24, 0.09), sconceBodyMat);
    body.position.set(s.x, s.y, s.z);
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xffefd6,
      emissive: new THREE.Color(0xffb85c),
      emissiveIntensity: 0.1,
    });
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.10), bulbMat);
    glow.position.set(s.x, s.y, s.z);
    group.add(body, glow);

    const light = new THREE.PointLight(0xffbe6b, 0, 5.5, 1.8);
    light.position.set(s.x, s.y - 0.15, s.z + 0.18);
    group.add(light);
    exteriorLights.push({ light, bulbMat, baseIntensity: 1.25 });
  }

  return {
    group,
    ceilingGroup,
    colliders,
    doors,
    interiorLights,
    exteriorLights,
  };
}
