import * as THREE from 'three';
import { LOT, HOUSE, GRID } from './blueprint.js';
import {
  createGrassTextures,
  createCeramicTileTextures,
  createPaverTextures,
  createStuccoTextures,
  createAsphaltTextures,
} from './textures.js';

/**
 * Builds the entire lot landscaping, walkways, stepping stones, driveway,
 * perimeter walls/gates, tropical gardens, trees, and subtle neighborhood ground.
 */
export function buildLandscape() {
  const group = new THREE.Group();
  group.name = 'Landscape';
  const colliders = [];
  const gardenLights = [];

  const grassPbr = createGrassTextures();
  const patioPbr = createCeramicTileTextures('#e1dbd0', '#bfb6a5', 3, 165);
  const drivewayPbr = createPaverTextures();
  const wallPbr = createStuccoTextures('#e7e2d8', 613, 1.0);
  const asphaltPbr = createAsphaltTextures();

  // 1. Wide surrounding ground plane (neighborhood grass/earth so horizon is seamless)
  const outerGround = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 240),
    new THREE.MeshStandardMaterial({ color: 0x567742, roughness: 0.96 })
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.set(6, -0.06, 12.5);
  outerGround.receiveShadow = true;
  group.add(outerGround);

  // Street & Sidewalk in front of lot (Z > 25.0)
  const sidewalk = new THREE.Mesh(
    new THREE.BoxGeometry(64, 0.09, 2.2),
    new THREE.MeshStandardMaterial({
      color: 0xd0cbc2,
      normalMap: wallPbr.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.9,
    })
  );
  sidewalk.position.set(6, -0.015, LOT.depth + 1.1);
  sidewalk.receiveShadow = true;
  group.add(sidewalk);

  const streetMat = new THREE.MeshStandardMaterial({
    map: asphaltPbr.map,
    normalMap: asphaltPbr.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.94,
  });
  streetMat.userData = { classicColorOnly: true, classicColor: 0x3b3f46 };
  const street = new THREE.Mesh(new THREE.PlaneGeometry(120, 9.5), streetMat);
  street.rotation.x = -Math.PI / 2;
  street.position.set(6, -0.045, LOT.depth + 6.95);
  street.receiveShadow = true;
  group.add(street);

  // Street center dashed stripes
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xebcb5b, roughness: 0.85 });
  for (let sx = -32; sx <= 44; sx += 5.5) {
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.14), stripeMat);
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.set(sx, -0.04, LOT.depth + 6.95);
    group.add(stripe);
  }

  // 2. Main Lot Lawn (12m x 25m)
  const lotGrass = new THREE.Mesh(
    new THREE.PlaneGeometry(LOT.width, LOT.depth),
    new THREE.MeshStandardMaterial({
      map: grassPbr.map,
      normalMap: grassPbr.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.94,
    })
  );
  lotGrass.rotation.x = -Math.PI / 2;
  lotGrass.position.set(LOT.width / 2, 0.0, LOT.depth / 2);
  lotGrass.receiveShadow = true;
  group.add(lotGrass);

  // 3. Exterior Porcelain Perimeter Walkway (calçada bege ao redor da casa — matches plan!)
  function addPatio(x1, z1, x2, z2) {
    const w = x2 - x1;
    const d = z2 - z1;
    const map = patioPbr.map.clone();
    map.repeat.set(w / 1.5, d / 1.5);
    map.needsUpdate = true;
    const normalMap = patioPbr.normalMap.clone();
    normalMap.repeat.set(w / 1.5, d / 1.5);
    normalMap.needsUpdate = true;
    const roughnessMap = patioPbr.roughnessMap.clone();
    roughnessMap.repeat.set(w / 1.5, d / 1.5);
    roughnessMap.needsUpdate = true;
    const patioMat = new THREE.MeshStandardMaterial({
      map,
      normalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughnessMap,
      roughness: 0.95,
    });
    patioMat.userData.classicRoughness = 0.72;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.045, d), patioMat);
    mesh.position.set((x1 + x2) / 2, 0.022, (z1 + z2) / 2);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  // Strictly disjoint patio rectangles (zero overlapping faces / zero z-fighting)
  // Along left side of Rear Wing (Suíte..Escritório)
  addPatio(6.50, 4.00, 7.50, 14.30);
  // Behind Suíte walkway strip
  addPatio(6.50, 3.30, 12.00, 4.00);
  // Courtyard terrace above Cozinha + Sala
  addPatio(0.95, 14.30, 7.50, 15.30);
  // Left border of Cozinha
  addPatio(0.95, 15.30, 1.60, 21.30);
  // Front walkway along Cozinha + Sala
  addPatio(0.95, 21.30, 7.20, 21.90);

  // 4. Interlocking Paver Driveway (front of Garage -> front gate)
  {
    const w = LOT.width - GRID.xSalaGarWall;
    const d = LOT.depth - GRID.zGarFront + 0.15;
    const map = drivewayPbr.map.clone();
    map.repeat.set(w / 1.6, d / 1.6);
    map.needsUpdate = true;
    const normalMap = drivewayPbr.normalMap.clone();
    normalMap.repeat.set(w / 1.6, d / 1.6);
    normalMap.needsUpdate = true;
    const roughnessMap = drivewayPbr.roughnessMap.clone();
    roughnessMap.repeat.set(w / 1.6, d / 1.6);
    roughnessMap.needsUpdate = true;
    const driveMat = new THREE.MeshStandardMaterial({
      map,
      normalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap,
      roughness: 0.96,
    });
    driveMat.userData.classicRoughness = 0.88;
    const drive = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), driveMat);
    drive.position.set(GRID.xSalaGarWall + w / 2, 0.025, GRID.zGarFront + d / 2 - 0.05);
    drive.receiveShadow = true;
    group.add(drive);
  }

  // 5. Concrete Stepping Stones (pisantes — exact 3 paths from floor plan!)
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xc2beb6, roughness: 0.85 });
  function addSteppingStone(x, z, w = 0.72, d = 0.34) {
    const stone = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), stoneMat);
    stone.position.set(x, 0.02, z);
    stone.receiveShadow = true;
    stone.castShadow = true;
    group.add(stone);
  }
  // Front garden path (pedestrian gate -> main front door)
  for (let i = 0; i < 4; i++) {
    addSteppingStone(4.55, 22.35 + i * 0.66, 0.85, 0.36);
  }
  // Left side garden stepping stones
  for (let i = 0; i < 9; i++) {
    addSteppingStone(0.62, 15.45 + i * 0.72, 0.56, 0.36);
  }
  // Central courtyard stepping stones alongside rear wing
  for (let i = 0; i < 6; i++) {
    addSteppingStone(5.95, 10.65 + i * 0.65, 0.62, 0.36);
  }

  // 6. Perimeter Boundary Walls (Muros) + Front Gates
  const muroMat = new THREE.MeshStandardMaterial({
    map: wallPbr.map,
    normalMap: wallPbr.normalMap,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.90,
  });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xa8a39a, roughness: 0.8 });
  const gateMat = new THREE.MeshStandardMaterial({ color: 0x333840, roughness: 0.45, metalness: 0.55 });
  const mh = LOT.wallHeight;

  function addMuro(x1, z1, x2, z2, h = mh, withCollider = true) {
    const w = Math.abs(x2 - x1);
    const d = Math.abs(z2 - z1);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), muroMat);
    mesh.position.set((x1 + x2) / 2, h / 2, (z1 + z2) / 2);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    // Coping stone cap
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, 0.06, d + 0.05), capMat);
    cap.position.set((x1 + x2) / 2, h + 0.03, (z1 + z2) / 2);
    cap.castShadow = true;
    group.add(cap);

    if (withCollider) {
      colliders.push({
        minX: Math.min(x1, x2),
        maxX: Math.max(x1, x2),
        minZ: Math.min(z1, z2),
        maxZ: Math.max(z1, z2),
        id: 'muro',
      });
    }
  }

  // Back wall (Z = 0)
  addMuro(0, -0.15, LOT.width, 0.02);
  // Left wall (X = 0)
  addMuro(-0.15, -0.15, 0.02, LOT.depth);
  // Right wall behind Suíte (Z = 0..4.0) and in front of Garage (Z = 21.5..25.0)
  addMuro(LOT.width - 0.02, -0.15, LOT.width + 0.15, GRID.zSuiteTop + 0.1);
  addMuro(LOT.width - 0.02, GRID.zGarFront, LOT.width + 0.15, LOT.depth);

  // Front wall (Z = 25.0) with pedestrian gate opening (X = 4.0..5.1) & wide open garage driveway (X = 7.35..11.90)
  addMuro(-0.15, LOT.depth - 0.14, 4.00, LOT.depth + 0.04, 1.75);
  addMuro(5.10, LOT.depth - 0.14, 7.35, LOT.depth + 0.04, 1.75);

  // Pedestrian Gate Frame (ajar/open slightly so user can walk right in from street too!)
  const pedGatePivot = new THREE.Group();
  pedGatePivot.position.set(4.02, 0, LOT.depth - 0.05);
  const pedFrame = new THREE.Mesh(new THREE.BoxGeometry(1.04, 1.72, 0.05), gateMat);
  pedFrame.position.set(0.52, 0.86, 0);
  pedFrame.castShadow = true;
  pedGatePivot.add(pedFrame);
  pedGatePivot.rotation.y = Math.PI * 0.42; // Welcoming open pedestrian gate
  group.add(pedGatePivot);

  // Modern open overhead tilt-up garage gate (portão basculante aberto) strictly spanning driveway (X = 7.35..11.95)
  // Leaves pedestrian gate walkway (X = 4.00..5.10) 100% clear!
  const garPostL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.35, 0.12), gateMat);
  garPostL.position.set(7.41, 1.175, LOT.depth - 0.05);
  const garPostR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.35, 0.12), gateMat);
  garPostR.position.set(11.90, 1.175, LOT.depth - 0.05);
  const garHeader = new THREE.Mesh(new THREE.BoxGeometry(4.62, 0.14, 0.14), gateMat);
  garHeader.position.set(9.655, 2.32, LOT.depth - 0.05);
  // Tilted-open garage leaf tucked neatly overhead
  const garLeafOpen = new THREE.Mesh(new THREE.BoxGeometry(4.42, 0.06, 1.35), gateMat);
  garLeafOpen.position.set(9.655, 2.24, LOT.depth - 0.52);
  garLeafOpen.rotation.x = 0.08;
  garPostL.castShadow = true;
  garPostR.castShadow = true;
  garHeader.castShadow = true;
  garLeafOpen.castShadow = true;
  group.add(garPostL, garPostR, garHeader, garLeafOpen);

  // 7. Garden Beds (Canteiros), Tropical Plants, Shrubs & Trees matching Floor Plan
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x4b382a, roughness: 0.98 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4c35, roughness: 0.92 });
  const leafDark = new THREE.MeshStandardMaterial({ color: 0x2f612b, roughness: 0.82 });
  const leafMid = new THREE.MeshStandardMaterial({ color: 0x487d35, roughness: 0.8 });
  const leafBright = new THREE.MeshStandardMaterial({ color: 0x699b3d, roughness: 0.78 });
  const flowerWarm = new THREE.MeshStandardMaterial({ color: 0xd96b43, roughness: 0.7 });

  function addBed(x1, z1, x2, z2) {
    const w = x2 - x1;
    const d = z2 - z1;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), soilMat);
    m.position.set((x1 + x2) / 2, 0.025, (z1 + z2) / 2);
    m.receiveShadow = true;
    group.add(m);
  }
  // Rear garden flowerbed (behind Suíte along back wall)
  addBed(6.6, 0.05, 11.9, 1.15);
  // Left boundary garden strip
  addBed(0.05, 10.6, 0.45, 24.8);
  // Front-left corner garden bed
  addBed(0.05, 24.1, 3.8, 24.85);
  // Courtyard top curved bed
  addBed(0.45, 9.85, 5.2, 10.65);

  function addTree(x, z, scale = 1.0) {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.10 * scale, 0.17 * scale, 2.0 * scale, 8),
      trunkMat
    );
    trunk.position.y = 1.0 * scale;
    trunk.castShadow = true;
    tree.add(trunk);

    const crowns = [
      { ox: 0, oy: 2.35, oz: 0, r: 1.05, mat: leafMid },
      { ox: 0.55, oy: 2.05, oz: 0.35, r: 0.75, mat: leafDark },
      { ox: -0.5, oy: 2.1, oz: -0.3, r: 0.78, mat: leafBright },
      { ox: 0.15, oy: 2.75, oz: -0.25, r: 0.72, mat: leafBright },
    ];
    for (const c of crowns) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(c.r * scale, 1), c.mat);
      puff.position.set(c.ox * scale, c.oy * scale, c.oz * scale);
      puff.castShadow = true;
      puff.receiveShadow = true;
      tree.add(puff);
    }
    tree.position.set(x, 0, z);
    group.add(tree);
  }

  function addPalm(x, z, scale = 1.0) {
    const palm = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07 * scale, 0.12 * scale, 2.4 * scale, 7),
      trunkMat
    );
    trunk.position.y = 1.2 * scale;
    trunk.castShadow = true;
    palm.add(trunk);

    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const frond = new THREE.Mesh(
        new THREE.ConeGeometry(0.28 * scale, 1.55 * scale, 4),
        i % 2 === 0 ? leafMid : leafBright
      );
      frond.position.set(Math.cos(ang) * 0.55 * scale, 2.45 * scale, Math.sin(ang) * 0.55 * scale);
      frond.rotation.z = -Math.cos(ang) * 1.12;
      frond.rotation.x = Math.sin(ang) * 1.12;
      frond.castShadow = true;
      palm.add(frond);
    }
    palm.position.set(x, 0, z);
    group.add(palm);
  }

  function addShrub(x, z, r = 0.36, mat = leafMid, withFlower = false) {
    const s = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), mat);
    s.scale.set(1.15, 0.72, 1.15);
    s.position.set(x, r * 0.55, z);
    s.castShadow = true;
    s.receiveShadow = true;
    group.add(s);
    if (withFlower) {
      const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(r * 0.38, 0), flowerWarm);
      fl.position.set(x + r * 0.25, r * 0.92, z);
      group.add(fl);
    }
  }

  // Major trees matching floor plan locations:
  addTree(0.95, 24.05, 0.88);  // Front-left corner tree (trimmed to keep facade unobstructed)
  addTree(0.95, 11.15, 1.0);   // Courtyard-left tree
  addPalm(11.15, 1.05, 1.15);  // Rear-right tropical palm/tree

  // Rear garden shrubs (behind Suíte)
  addShrub(7.2, 0.55, 0.42, leafDark, true);
  addShrub(8.2, 0.65, 0.38, leafBright);
  addShrub(9.1, 0.55, 0.45, leafMid, true);
  addShrub(10.0, 0.72, 0.36, leafDark);
  addShrub(11.35, 2.25, 0.40, leafBright);

  // Courtyard top flowerbed shrubs
  addShrub(2.1, 10.35, 0.44, leafBright);
  addShrub(2.9, 10.25, 0.36, leafMid, true);
  addShrub(3.8, 10.30, 0.42, leafDark);
  addShrub(4.6, 10.45, 0.38, leafMid, true);

  // Left wall lush hedge & ornamental plants (inset safely inside left muro so zero foliage clips outside)
  for (let lz = 12.6; lz <= 23.0; lz += 1.45) {
    addShrub(0.42, lz, 0.26 + (lz % 0.08), lz % 2.9 < 1.45 ? leafDark : leafBright, Math.floor(lz) % 3 === 0);
  }

  // Front yard accent shrubs
  addShrub(2.25, 24.45, 0.38, leafMid, true);
  addShrub(3.15, 24.50, 0.34, leafBright);

  // 8. Low Exterior Garden Bollard Lights along pathways (glow warmly at night)
  const bollardBodyMat = new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.5, metalness: 0.4 });
  const bollardCoords = [
    [3.88, 22.9],
    [5.22, 24.1],
    [5.35, 11.9],
    [5.35, 13.8],
    [7.05, 2.9],
  ];
  for (const [bx, bz] of bollardCoords) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.46, 10), bollardBodyMat);
    post.position.set(bx, 0.23, bz);
    post.castShadow = true;
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d6,
      emissive: new THREE.Color(0xffb759),
      emissiveIntensity: 0.1,
    });
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.11, 10), bulbMat);
    lens.position.set(bx, 0.48, bz);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 10), bollardBodyMat);
    cap.position.set(bx, 0.55, bz);
    group.add(post, lens, cap);

    const light = new THREE.PointLight(0xffb85c, 0, 4.2, 2.0);
    light.position.set(bx, 0.56, bz);
    group.add(light);
    gardenLights.push({ light, bulbMat, baseIntensity: 0.9 });
  }

  return { group, colliders, gardenLights };
}
