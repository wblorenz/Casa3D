import * as THREE from 'three';
import { HOUSE, GRID } from './blueprint.js';
import {
  createDarkWoodTextures,
  createGraniteTexture,
  createFabricTextures,
} from './textures.js';

/**
 * Populates every room with faithful 3D furniture & fixtures matching the floor plan:
 * - Cozinha + Lavanderia: L-countertop, sink, stove, fridge, washer, utility sink, island + 3 stools
 * - Sala: Area rug, 3-seat sofa, side table + lamp, coffee table, TV + console, 2 armchairs
 * - Escritório: Desk + computer + swivel chair, wall shelving/credenza
 * - Quarto: Built-in wardrobe, twin bed + pillows + nightstand
 * - Banheiro Social & Banheiro Suíte: Glass shower stall, toilet, vanity sink + mirror
 * - Suíte: Queen bed + 2 nightstands + lamps + rug + built-in wardrobe
 * - Garagem: 2 detailed parked cars (pearl white & metallic silver)
 */
export function buildFurniture() {
  const group = new THREE.Group();
  group.name = 'HouseFurniture';

  const fy = HOUSE.floorY;
  const woodDark = createDarkWoodTextures('#8a5d3b', 811);
  const woodLight = createDarkWoodTextures('#c2996b', 847);
  const graniteTex = createGraniteTexture('#dbd7cf');
  const fabricBeige = createFabricTextures('#d9cfc1', 2041);
  const fabricTaupe = createFabricTextures('#b8a590', 2117);
  const fabricRug = createFabricTextures('#e3dacb', 2289);

  // Shared PBR furniture materials
  const matWoodDark = new THREE.MeshStandardMaterial({
    map: woodDark.map,
    normalMap: woodDark.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.48,
  });
  const matWoodLight = new THREE.MeshStandardMaterial({
    map: woodLight.map,
    normalMap: woodLight.normalMap,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughness: 0.50,
  });
  const matWhiteCab = new THREE.MeshStandardMaterial({ color: 0xf4f2ed, roughness: 0.36, metalness: 0.03 });
  const matGranite = new THREE.MeshStandardMaterial({ map: graniteTex, roughness: 0.18, metalness: 0.12 });
  matGranite.userData = { classicColorOnly: true, classicColor: 0xd8d5cf, classicRoughness: 0.28 };
  const matDarkGranite = new THREE.MeshStandardMaterial({ color: 0x3b3e42, roughness: 0.22, metalness: 0.16 });
  const matSteel = new THREE.MeshStandardMaterial({ color: 0xd4d9df, roughness: 0.24, metalness: 0.85 });
  const matChrome = new THREE.MeshStandardMaterial({ color: 0xeef2f6, roughness: 0.14, metalness: 0.95 });
  const matCeramic = new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.14 });
  const matFabricBeige = new THREE.MeshStandardMaterial({
    map: fabricBeige.map,
    normalMap: fabricBeige.normalMap,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.92,
  });
  matFabricBeige.userData = { classicColorOnly: true, classicColor: 0xd9cfc1 };
  const matFabricTaupe = new THREE.MeshStandardMaterial({
    map: fabricTaupe.map,
    normalMap: fabricTaupe.normalMap,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.90,
  });
  matFabricTaupe.userData = { classicColorOnly: true, classicColor: 0xbba995 };
  const matFabricPillow = new THREE.MeshStandardMaterial({
    color: 0xf3ede3,
    normalMap: fabricBeige.normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.88,
  });
  const matRug = new THREE.MeshStandardMaterial({
    map: fabricRug.map,
    normalMap: fabricRug.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.96,
  });
  matRug.userData = { classicColorOnly: true, classicColor: 0xe3dacb };
  const matBlack = new THREE.MeshStandardMaterial({ color: 0x1e2126, roughness: 0.45, metalness: 0.25 });
  const matScreen = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.15, metalness: 0.3 });
  const matGlassShower = new THREE.MeshPhysicalMaterial({
    color: 0xdcf2f9,
    transparent: true,
    opacity: 0.34,
    roughness: 0.08,
    metalness: 0.05,
    depthWrite: false,
  });
  const matMirror = new THREE.MeshStandardMaterial({ color: 0xdbe7f0, roughness: 0.06, metalness: 0.92 });
  const matLeaf = new THREE.MeshStandardMaterial({ color: 0x3f7a38, roughness: 0.8 });

  function addBox(w, h, d, x, y, z, mat, parent = group) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  // =========================================================================
  // 1. COZINHA + LAVANDERIA (X: 1.68..4.15, Z: 15.38..21.22)
  // =========================================================================
  {
    const xWall = GRID.xCozLeft + 0.09; // 1.69
    const zFront = GRID.zFrontWall - 0.09; // 21.21

    // Laundry corner (top-left of kitchen): Utility sink (tanque) & washing machine
    // Utility sink at Z = 15.85
    addBox(0.58, 0.85, 0.56, xWall + 0.30, fy + 0.425, 15.85, matWhiteCab);
    addBox(0.46, 0.04, 0.42, xWall + 0.30, fy + 0.86, 15.85, matSteel);
    // Washing machine at Z = 16.58
    addBox(0.60, 0.86, 0.62, xWall + 0.31, fy + 0.43, 16.58, matWhiteCab);
    const washerDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 20), matBlack);
    washerDrum.position.set(xWall + 0.31, fy + 0.87, 16.58);
    group.add(washerDrum);

    // Stainless Refrigerator at Z = 17.50
    addBox(0.68, 1.78, 0.72, xWall + 0.35, fy + 0.89, 17.50, matSteel);
    addBox(0.025, 0.55, 0.025, xWall + 0.70, fy + 1.25, 17.24, matChrome);
    addBox(0.025, 0.42, 0.025, xWall + 0.70, fy + 0.55, 17.24, matChrome);

    // 4-burner Stove / Oven at Z = 18.45
    addBox(0.64, 0.88, 0.68, xWall + 0.33, fy + 0.44, 18.45, matSteel);
    addBox(0.56, 0.03, 0.60, xWall + 0.33, fy + 0.89, 18.45, matBlack);
    for (const bx of [-0.14, 0.14]) {
      for (const bz of [-0.15, 0.15]) {
        const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.025, 14), matBlack);
        burner.position.set(xWall + 0.33 + bx, fy + 0.915, 18.45 + bz);
        group.add(burner);
      }
    }
    // Oven glass door
    addBox(0.02, 0.42, 0.50, xWall + 0.655, fy + 0.42, 18.45, matBlack);

    // Lower counter along left wall (Z = 18.85..21.20)
    addBox(0.60, 0.86, 2.35, xWall + 0.30, fy + 0.43, 20.02, matWhiteCab);
    addBox(0.63, 0.04, 2.38, xWall + 0.315, fy + 0.88, 20.02, matGranite);

    // L-Counter along front wall (under kitchen window, X = 2.28..3.85)
    addBox(1.58, 0.86, 0.60, 3.07, fy + 0.43, zFront - 0.30, matWhiteCab);
    addBox(1.62, 0.04, 0.63, 3.07, fy + 0.88, zFront - 0.315, matGranite);

    // Kitchen Sink & Faucet centered under front window (X = 2.95)
    addBox(0.58, 0.03, 0.38, 2.95, fy + 0.905, zFront - 0.32, matSteel);
    addBox(0.03, 0.26, 0.03, 2.95, fy + 1.03, zFront - 0.14, matChrome);
    addBox(0.03, 0.03, 0.16, 2.95, fy + 1.15, zFront - 0.21, matChrome);

    // Upper cabinets on left wall above counter
    addBox(0.36, 0.65, 1.95, xWall + 0.18, fy + 1.85, 19.85, matWhiteCab);

    // Kitchen Island / Breakfast Bar (X = 3.55, Z = 17.2..19.2)
    addBox(0.72, 0.90, 2.00, 3.58, fy + 0.45, 18.25, matWhiteCab);
    addBox(0.84, 0.045, 2.08, 3.62, fy + 0.92, 18.25, matGranite);

    // Potted green herb/plant on island
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.14, 14), matCeramic);
    pot.position.set(3.58, fy + 1.01, 18.25);
    group.add(pot);
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 1), matLeaf);
    bush.position.set(3.58, fy + 1.16, 18.25);
    group.add(bush);

    // 3 Bar Stools on the Sala side of the island (X = 4.18)
    for (const sz of [17.65, 18.25, 18.85]) {
      const stool = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.16, 0.05, 16), matWoodDark);
      seat.position.y = 0.65;
      seat.castShadow = true;
      stool.add(seat);
      const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.28), matWoodDark);
      backrest.position.set(0.15, 0.76, 0);
      stool.add(backrest);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.65, 10), matBlack);
      leg.position.y = 0.325;
      stool.add(leg);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.025, 14), matBlack);
      base.position.y = 0.013;
      stool.add(base);
      stool.position.set(4.18, fy, sz);
      group.add(stool);
    }
  }

  // =========================================================================
  // 2. SALA DE ESTAR (X: 4.15..7.13, Z: 15.38..21.22)
  // =========================================================================
  {
    // Area Rug centered in Sala
    addBox(2.05, 0.015, 2.75, 5.72, fy + 0.008, 18.45, matRug);

    // 3-Seat Sofa facing right (+X, toward TV on dividing wall)
    const sofaX = 4.95;
    const sofaZ = 18.45;
    addBox(0.86, 0.24, 2.15, sofaX, fy + 0.17, sofaZ, matFabricBeige); // Base
    addBox(0.20, 0.64, 2.15, sofaX - 0.34, fy + 0.48, sofaZ, matFabricBeige); // Backrest
    addBox(0.86, 0.42, 0.16, sofaX, fy + 0.36, sofaZ - 1.00, matFabricBeige); // Left arm
    addBox(0.86, 0.42, 0.16, sofaX, fy + 0.36, sofaZ + 1.00, matFabricBeige); // Right arm
    // 3 seat cushions + 3 back pillows
    for (const dz of [-0.62, 0, 0.62]) {
      addBox(0.68, 0.14, 0.59, sofaX + 0.08, fy + 0.35, sofaZ + dz, matFabricTaupe);
      addBox(0.14, 0.32, 0.52, sofaX - 0.18, fy + 0.58, sofaZ + dz, matFabricPillow);
    }

    // Small round side table + warm lamp with base/stem above sofa (Z = 17.02)
    const sideTable = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.035, 18), matWoodLight);
    sideTable.position.set(4.95, fy + 0.52, 17.02);
    sideTable.castShadow = true;
    const stLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.52, 10), matWoodDark);
    stLeg.position.set(4.95, fy + 0.26, 17.02);
    const stLampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.14, 14), matWoodDark);
    stLampBase.position.set(4.95, fy + 0.60, 17.02);
    const lampShade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.16, 0.20, 16),
      new THREE.MeshStandardMaterial({ color: 0xfff5e0, emissive: 0xffc97a, emissiveIntensity: 0.25 })
    );
    lampShade.position.set(4.95, fy + 0.74, 17.02);
    group.add(sideTable, stLeg, stLampBase, lampShade);

    // Wooden Coffee Table in center of rug
    addBox(0.65, 0.05, 1.12, 5.95, fy + 0.38, 18.45, matWoodLight);
    for (const dx of [-0.26, 0.26]) {
      for (const dz of [-0.48, 0.48]) {
        addBox(0.04, 0.36, 0.04, 5.95 + dx, fy + 0.18, 18.45 + dz, matWoodDark);
      }
    }

    // TV Media Console + Wall-Mounted Flat TV against right wall (X = 7.10)
    const tvWallX = GRID.xSalaGarWall - 0.10;
    addBox(0.38, 0.48, 1.85, tvWallX - 0.20, fy + 0.24, 18.45, matWoodDark);
    // Flat-screen TV
    addBox(0.05, 0.82, 1.42, tvWallX - 0.04, fy + 1.25, 18.45, matBlack);
    addBox(0.01, 0.76, 1.36, tvWallX - 0.068, fy + 1.25, 18.45, matScreen);

    // Armchair 1: Front-right near front window (facing -Z)
    function makeArmchair(x, z, rotY) {
      const chair = new THREE.Group();
      addBox(0.76, 0.24, 0.74, 0, 0.18, 0, matFabricBeige, chair);
      addBox(0.76, 0.56, 0.16, 0, 0.44, 0.29, matFabricBeige, chair);
      addBox(0.14, 0.42, 0.74, -0.31, 0.36, 0, matFabricBeige, chair);
      addBox(0.14, 0.42, 0.74, 0.31, 0.36, 0, matFabricBeige, chair);
      addBox(0.50, 0.12, 0.54, 0, 0.35, -0.05, matFabricTaupe, chair);
      chair.position.set(x, fy, z);
      chair.rotation.y = rotY;
      group.add(chair);
    }
    makeArmchair(5.98, 20.52, 0);          // Against front window facing sofa/center
    makeArmchair(5.98, 16.40, Math.PI * 0.82); // Angled upper-right armchair like plan
  }

  // =========================================================================
  // 3. ESCRITÓRIO (X: 7.58..10.68, Z: 13.37..15.23)
  // =========================================================================
  {
    // Desk against bottom wall (Z = 15.23)
    addBox(1.45, 0.05, 0.62, 8.85, fy + 0.74, 14.85, matWoodLight);
    addBox(0.05, 0.74, 0.58, 8.16, fy + 0.37, 14.85, matWoodDark);
    addBox(0.42, 0.74, 0.58, 9.35, fy + 0.37, 14.85, matWoodDark); // Drawer pedestal

    // Monitor & Keyboard on desk
    addBox(0.56, 0.34, 0.03, 8.75, fy + 1.02, 15.05, matBlack);
    addBox(0.06, 0.16, 0.06, 8.75, fy + 0.82, 15.05, matBlack);
    addBox(0.38, 0.02, 0.14, 8.75, fy + 0.775, 14.78, matBlack);

    // Swivel Office Chair
    const ch = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.05, 12), matBlack);
    base.position.y = 0.04;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 10), matBlack);
    stem.position.y = 0.25;
    ch.add(base, stem);
    addBox(0.46, 0.08, 0.46, 0, 0.48, 0, matBlack, ch);
    addBox(0.44, 0.50, 0.07, 0, 0.76, -0.20, matBlack, ch);
    ch.position.set(8.75, fy, 14.25);
    group.add(ch);

    // Credenza / Bookcase along top wall of Escritório (Z = 13.45)
    addBox(1.90, 0.85, 0.36, 8.85, fy + 0.425, 13.56, matWoodDark);
    // Corner shelving unit on bottom-right of Escritório
    addBox(0.70, 1.55, 0.36, 10.22, fy + 0.775, 14.95, matWoodDark);
  }

  // =========================================================================
  // 4. QUARTO (X: 7.58..10.68, Z: 10.37..13.23)
  // =========================================================================
  {
    // Built-in Wardrobe along top wall (Z = 10.38)
    addBox(2.05, 2.25, 0.56, 8.72, fy + 1.125, 10.68, matWoodDark);
    // Sliding door seams
    for (const wx of [8.38, 9.06]) {
      addBox(0.015, 2.20, 0.02, wx, fy + 1.12, 10.97, matBlack);
    }

    // Single/Twin Bed in bottom-left (head against left wall X = 7.58, Z = 12.60)
    addBox(0.10, 0.92, 1.05, 7.66, fy + 0.46, 12.62, matWoodLight); // Headboard
    addBox(1.92, 0.26, 0.98, 8.64, fy + 0.18, 12.62, matWoodLight); // Frame
    addBox(1.88, 0.22, 0.94, 8.64, fy + 0.41, 12.62, matFabricPillow); // Mattress
    addBox(1.32, 0.24, 0.97, 8.93, fy + 0.42, 12.62, matFabricTaupe); // Duvet
    addBox(0.36, 0.13, 0.62, 7.94, fy + 0.57, 12.62, matFabricPillow); // Pillow

    // Nightstand beside bed (Z = 11.82)
    addBox(0.42, 0.52, 0.42, 7.86, fy + 0.26, 11.82, matWoodLight);
    const qLampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.10, 12), matWoodDark);
    qLampBase.position.set(7.86, fy + 0.57, 11.82);
    const qLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.16, 12), matFabricPillow);
    qLamp.position.set(7.86, fy + 0.67, 11.82);
    group.add(qLampBase, qLamp);
  }

  // =========================================================================
  // 5. BANHEIRO SOCIAL & BANHEIRO SUÍTE (Shared Wet Wall at Z = 8.85)
  // =========================================================================
  function buildBathroom(zMin, zMax, fixturesOnTop) {
    const zMid = (zMin + zMax) / 2;
    const zFix = fixturesOnTop ? zMin + 0.24 : zMax - 0.24;
    const zFace = fixturesOnTop ? 1 : -1;

    // Shower area on left (X = 7.60..8.58)
    // Tiled shower curb
    addBox(0.06, 0.08, zMax - zMin - 0.06, 8.58, fy + 0.04, zMid, matGranite);
    // Tempered Glass Shower Box Panel (fixed half + door)
    addBox(0.02, 1.98, zMax - zMin - 0.12, 8.58, fy + 1.04, zMid, matGlassShower);
    addBox(0.04, 0.04, zMax - zMin - 0.08, 8.58, fy + 2.04, zMid, matChrome);
    // Showerhead on left wall
    addBox(0.24, 0.03, 0.03, 7.72, fy + 2.08, zMid, matChrome);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.04, 14), matChrome);
    head.position.set(7.85, fy + 2.04, zMid);
    group.add(head);

    // Toilet (X = 9.22)
    addBox(0.38, 0.42, 0.18, 9.22, fy + 0.56, zFix - zFace * 0.10, matCeramic); // Tank
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.40, 16), matCeramic);
    bowl.position.set(9.22, fy + 0.20, zFix + zFace * 0.14);
    bowl.castShadow = true;
    group.add(bowl);

    // Vanity Cabinet, Countertop Basin & Mirror (X = 10.05)
    addBox(0.84, 0.78, 0.44, 10.05, fy + 0.39, zFix, matWhiteCab);
    addBox(0.88, 0.04, 0.48, 10.05, fy + 0.80, zFix, matGranite);
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.15, 0.11, 18), matCeramic);
    basin.position.set(10.05, fy + 0.87, zFix + zFace * 0.02);
    group.add(basin);
    addBox(0.025, 0.18, 0.025, 10.05, fy + 0.91, zFix - zFace * 0.15, matChrome);
    // Wall mirror
    addBox(0.78, 0.75, 0.02, 10.05, fy + 1.45, fixturesOnTop ? zMin + 0.03 : zMax - 0.03, matMirror);
  }

  // Banheiro Social (Z: 8.92..10.23) -> fixtures along top shared wet wall (Z = 8.92)
  buildBathroom(8.92, 10.23, true);
  // Banheiro Suíte (Z: 7.47..8.78) -> fixtures along bottom shared wet wall (Z = 8.78)
  buildBathroom(7.47, 8.78, false);

  // =========================================================================
  // 6. SUÍTE (X: 7.58..11.92, Z: 4.08..7.40)
  // =========================================================================
  {
    const bedX = 9.75;
    const zTop = GRID.zSuiteTop + 0.10; // 4.10

    // Area Rug under bed
    addBox(2.50, 0.015, 2.25, bedX, fy + 0.008, 5.42, matRug);

    // Queen/King Bed centered against top wall
    addBox(2.25, 1.05, 0.11, bedX, fy + 0.525, zTop + 0.06, matWoodLight); // Headboard
    addBox(1.74, 0.26, 2.05, bedX, fy + 0.18, zTop + 1.15, matWoodLight);  // Frame
    addBox(1.68, 0.24, 1.98, bedX, fy + 0.42, zTop + 1.15, matFabricPillow); // Mattress
    addBox(1.72, 0.25, 1.38, bedX, fy + 0.43, zTop + 1.47, matFabricTaupe);  // Duvet/throw
    // Pillows
    addBox(0.68, 0.15, 0.42, bedX - 0.40, fy + 0.60, zTop + 0.38, matFabricPillow);
    addBox(0.68, 0.15, 0.42, bedX + 0.40, fy + 0.60, zTop + 0.38, matFabricPillow);

    // Two Nightstands with grounded bedside lamps (base + shade)
    for (const side of [-1, 1]) {
      const nx = bedX + side * 1.14;
      addBox(0.46, 0.50, 0.44, nx, fy + 0.25, zTop + 0.30, matWoodLight);
      const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.068, 0.11, 14), matWoodDark);
      lampBase.position.set(nx, fy + 0.555, zTop + 0.30);
      const lamp = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.13, 0.19, 14),
        new THREE.MeshStandardMaterial({ color: 0xfff5e0, emissive: 0xffc97a, emissiveIntensity: 0.25 })
      );
      lamp.position.set(nx, fy + 0.68, zTop + 0.30);
      group.add(lampBase, lamp);
    }

    // Built-in Wardrobe along bottom wall of Suíte (backing onto Banheiro Suíte, Z = 7.30)
    addBox(2.45, 2.28, 0.58, 8.95, fy + 1.14, 7.03, matWoodDark);
    for (const wx of [8.55, 9.35]) {
      addBox(0.015, 2.22, 0.02, wx, fy + 1.14, 6.73, matBlack);
    }
  }

  // =========================================================================
  // 7. GARAGEM — Two Realistic Stylized Cars Parked Side-by-Side
  // =========================================================================
  function buildCar(x, z, bodyColor) {
    const car = new THREE.Group();
    const gy = HOUSE.garageFloorY;

    const paintMat = new THREE.MeshStandardMaterial({
      color: bodyColor,
      roughness: 0.24,
      metalness: 0.55,
    });
    const windMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.12,
      metalness: 0.75,
    });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x1b1d21, roughness: 0.88 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.3, metalness: 0.8 });
    const headLightMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff4d6,
      emissiveIntensity: 0.2,
    });
    const tailLightMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0x991b1b,
      emissiveIntensity: 0.25,
    });

    // Lower body chassis (length ~4.15m along Z, width ~1.72m along X)
    addBox(1.72, 0.52, 4.12, 0, 0.52, 0, paintMat, car);
    // Hood slightly tapered front (facing -Z, nose-in like floor plan)
    addBox(1.66, 0.14, 1.15, 0, 0.80, -1.30, paintMat, car);
    // Upper cabin
    addBox(1.48, 0.54, 1.98, 0, 1.04, 0.16, paintMat, car);
    // Windshield & Rear window (angled glass)
    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(1.40, 0.46, 0.72), windMat);
    frontGlass.position.set(0, 1.02, -0.78);
    frontGlass.rotation.x = 0.48;
    const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.44, 0.62), windMat);
    rearGlass.position.set(0, 1.02, 1.14);
    rearGlass.rotation.x = -0.46;
    // Side windows
    addBox(1.50, 0.36, 1.65, 0, 1.05, 0.16, windMat, car);
    car.add(frontGlass, rearGlass);

    // Side mirrors
    addBox(0.18, 0.09, 0.12, -0.88, 0.88, -0.58, paintMat, car);
    addBox(0.18, 0.09, 0.12, 0.88, 0.88, -0.58, paintMat, car);

    // Headlights (front = -Z) and taillights (rear = +Z)
    addBox(0.32, 0.12, 0.05, -0.58, 0.58, -2.06, headLightMat, car);
    addBox(0.32, 0.12, 0.05, 0.58, 0.58, -2.06, headLightMat, car);
    addBox(0.38, 0.12, 0.05, -0.56, 0.60, 2.06, tailLightMat, car);
    addBox(0.38, 0.12, 0.05, 0.56, 0.60, 2.06, tailLightMat, car);

    // 4 Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.31, 0.31, 0.22, 18);
    wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.235, 14);
    rimGeo.rotateZ(Math.PI / 2);

    for (const wx of [-0.82, 0.82]) {
      for (const wz of [-1.25, 1.25]) {
        const tire = new THREE.Mesh(wheelGeo, tireMat);
        tire.position.set(wx, 0.31, wz);
        tire.castShadow = true;
        const rim = new THREE.Mesh(rimGeo, rimMat);
        rim.position.set(wx, 0.31, wz);
        car.add(tire, rim);
      }
    }

    car.position.set(x, gy, z);
    group.add(car);
  }

  // Left car: Pearl White; Right car: Metallic Silver (positioned with clearance for inward-swinging garage door)
  buildCar(8.48, 19.40, 0xf2f4f7);
  buildCar(10.65, 19.40, 0x9ca3af);

  return group;
}
