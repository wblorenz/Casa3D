import * as THREE from 'three';
import { createClayTileTextures, createDarkWoodTextures } from './textures.js';

/**
 * Builds a mathematically watertight, traditional Brazilian L-shaped colonial
 * clay-tile hip roof (telhado tradicional de telhas de barro / cerâmica),
 * complete with:
 * - 6 exact straight-skeleton planar roof slopes (constant 22.8° / 42% pitch)
 * - Per-face oriented UVs so curved barrel tiles ALWAYS run perpendicular to eaves
 * - 3D rounded terracotta ridge caps (cumeeiras) and hip caps (espigões)
 * - Metallic valley flashing (água-furtada) where the two wings intersect
 * - Wooden eaves soffit (forro de madeira), fascia (testeira), and rafters (caibros)
 * - Perimeter rain gutters (calhas)
 */
export function buildTraditionalClayRoof() {
  const group = new THREE.Group();
  group.name = 'TraditionalClayRoof';

  const { map: tileMap, normalMap: tileNormal, roughnessMap: tileRough } = createClayTileTextures();
  const woodSoffit = createDarkWoodTextures('#8a5a34', 821);

  const roofTileMat = new THREE.MeshStandardMaterial({
    map: tileMap,
    normalMap: tileNormal,
    normalScale: new THREE.Vector2(1.35, 1.35),
    roughnessMap: tileRough,
    roughness: 0.92,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  roofTileMat.userData.classicRoughness = 0.82;

  const ridgeCapMat = new THREE.MeshStandardMaterial({
    color: 0xb24a28,
    normalMap: woodSoffit.normalMap,
    normalScale: new THREE.Vector2(0.18, 0.18),
    roughness: 0.72,
    metalness: 0.04,
  });

  const fasciaMat = new THREE.MeshStandardMaterial({
    map: woodSoffit.map,
    normalMap: woodSoffit.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.62,
  });

  const soffitMat = new THREE.MeshStandardMaterial({
    map: woodSoffit.map,
    normalMap: woodSoffit.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.68,
  });

  const gutterMat = new THREE.MeshStandardMaterial({
    color: 0x5c534c,
    roughness: 0.45,
    metalness: 0.55,
  });

  // Exact straight-skeleton L-roof coordinates (all in meters)
  const yE = 3.02;     // Eave elevation cleanly clearing 3.00 m wall plate & 2.98 m inset ceiling
  const slope = 0.42;  // 42% pitch (~22.8°) — classic Brazilian colonial clay roof
  const yA = yE + 3.70 * slope; // 4.554 m (front wing ridge)
  const yB = yE + 2.55 * slope; // 4.071 m (rear wing ridge)

  // Eave vertices
  const E_SW = new THREE.Vector3(1.00, yE, 22.10);
  const E_SE = new THREE.Vector3(12.00, yE, 22.10);
  const E_NW = new THREE.Vector3(1.00, yE, 14.70);
  const E_IC = new THREE.Vector3(6.90, yE, 14.70); // Inner courtyard valley corner
  const E_BW = new THREE.Vector3(6.90, yE, 3.40);
  const E_BE = new THREE.Vector3(12.00, yE, 3.40);

  // Ridge / hip vertices
  const P_A1 = new THREE.Vector3(4.70, yA, 18.40); // Front-left hip apex
  const P_A2 = new THREE.Vector3(8.30, yA, 18.40); // Front-right hip apex
  const P_J  = new THREE.Vector3(9.45, yB, 17.25); // Triple junction (East, North-A, West-B)
  const P_B  = new THREE.Vector3(9.45, yB, 5.95);  // Back hip apex (Suíte)

  /**
   * Builds a planar polygon roof slope with UVs aligned to:
   * - U along the horizontal eave direction (so barrel tiles run down the slope)
   * - V along the up-slope direction (so overlapping tile courses run horizontally)
   * Tile texture scale: 1 U repeat = 2.1 m (~10 barrel tiles), 1 V repeat = 2.6 m (~8 courses)
   */
  function addRoofSlope(points, eaveOrigin, eaveDir, upSlopeDir, name) {
    const uScale = 1 / 2.1;
    const vScale = 1 / 2.6;
    const uAxis = eaveDir.clone().normalize();
    const vAxis = upSlopeDir.clone().normalize();

    const positions = [];
    const uvs = [];
    const indices = [];

    for (const p of points) {
      positions.push(p.x, p.y, p.z);
      const rel = p.clone().sub(eaveOrigin);
      uvs.push(rel.dot(uAxis) * uScale, rel.dot(vAxis) * vScale);
    }

    // Fan triangulation from vertex 0 (ensure outward normal points +Y)
    const v0 = points[0];
    const v1 = points[1];
    const v2 = points[2];
    const normal = new THREE.Vector3().subVectors(v1, v0).cross(new THREE.Vector3().subVectors(v2, v0));
    const flip = normal.y < 0;

    for (let i = 1; i < points.length - 1; i++) {
      if (flip) {
        indices.push(0, i + 1, i);
      } else {
        indices.push(0, i, i + 1);
      }
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    geom.computeVertexNormals();

    const mesh = new THREE.Mesh(geom, roofTileMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = name;
    group.add(mesh);
  }

  // Slope vectors for each cardinal facing (unit vectors along eave & up-slope)
  const upNorth = new THREE.Vector3(0, slope, -1).normalize(); // Slopes up toward -Z (South-facing face)
  const upSouth = new THREE.Vector3(0, slope, 1).normalize();  // Slopes up toward +Z (North-facing face)
  const upEast  = new THREE.Vector3(1, slope, 0).normalize();  // Slopes up toward +X (West-facing face)
  const upWest  = new THREE.Vector3(-1, slope, 0).normalize(); // Slopes up toward -X (East-facing face)

  // 1. South (Front) main face
  addRoofSlope(
    [E_SW, E_SE, P_A2, P_A1],
    E_SW,
    new THREE.Vector3(1, 0, 0),
    upNorth,
    'Slope_Front_South'
  );

  // 2. Front-Left (West) hip triangle
  addRoofSlope(
    [E_NW, E_SW, P_A1],
    E_NW,
    new THREE.Vector3(0, 0, 1),
    upEast,
    'Slope_Front_West'
  );

  // 3. Courtyard-Front (North) face (5-gon: E_NW -> P_A1 -> P_A2 -> P_J -> E_IC)
  addRoofSlope(
    [E_NW, P_A1, P_A2, P_J, E_IC],
    E_NW,
    new THREE.Vector3(1, 0, 0),
    upSouth,
    'Slope_Courtyard_North'
  );

  // 4. Rear-Wing (West) face (4-gon: E_BW -> E_IC -> P_J -> P_B)
  addRoofSlope(
    [E_BW, E_IC, P_J, P_B],
    E_BW,
    new THREE.Vector3(0, 0, 1),
    upEast,
    'Slope_Rear_West'
  );

  // 5. Rear (North) hip triangle behind Suíte
  addRoofSlope(
    [E_BE, E_BW, P_B],
    E_BW,
    new THREE.Vector3(1, 0, 0),
    upSouth,
    'Slope_Rear_North'
  );

  // 6. Continuous East (Right) face along property line (5-gon: E_SE -> E_BE -> P_B -> P_J -> P_A2)
  addRoofSlope(
    [E_SE, E_BE, P_B, P_J, P_A2],
    E_BE,
    new THREE.Vector3(0, 0, 1),
    upWest,
    'Slope_East_Full'
  );

  // =========================================================================
  // 3D Terracotta Ridge Caps (Cumeeiras) & Hip Caps (Espigões)
  // =========================================================================
  function addRidgeCap(pStart, pEnd, radius = 0.115, mat = ridgeCapMat) {
    const dir = new THREE.Vector3().subVectors(pEnd, pStart);
    const len = dir.length();
    const mid = new THREE.Vector3().addVectors(pStart, pEnd).multiplyScalar(0.5);

    // Segmented half-cylinder ceramic cap tiles along the ridge/hip
    const capGroup = new THREE.Group();
    const geom = new THREE.CylinderGeometry(radius, radius * 1.04, len + 0.08, 12, 1, false, 0, Math.PI * 2);
    const mesh = new THREE.Mesh(geom, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    capGroup.add(mesh);

    // Subtle overlapping terracotta collar rings every ~0.38m for handcrafted detail
    const count = Math.max(2, Math.floor(len / 0.42));
    for (let i = 0; i <= count; i++) {
      const t = (i / count - 0.5) * len;
      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 1.12, radius * 1.12, 0.04, 10),
        mat
      );
      ring.position.y = t;
      capGroup.add(ring);
    }

    capGroup.position.copy(mid);
    capGroup.position.y += 0.035;
    capGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    group.add(capGroup);
  }

  // Horizontal main ridges (cumeeiras)
  addRidgeCap(P_A1, P_A2, 0.125); // Front wing ridge
  addRidgeCap(P_B, P_J, 0.12);    // Rear wing ridge

  // Sloped hip ridges (espigões)
  addRidgeCap(E_SW, P_A1, 0.105);
  addRidgeCap(E_NW, P_A1, 0.105);
  addRidgeCap(E_SE, P_A2, 0.105);
  addRidgeCap(P_J, P_A2, 0.11);
  addRidgeCap(E_BW, P_B, 0.105);
  addRidgeCap(E_BE, P_B, 0.105);

  // Metallic valley flashing (calha de água-furtada) in inner courtyard corner
  addRidgeCap(E_IC, P_J, 0.065, gutterMat);

  // =========================================================================
  // Wooden Eaves Soffit (Forro de Madeira), Fascia (Testeira) & Rain Gutters
  // =========================================================================
  function addSoffit(x1, z1, x2, z2) {
    const w = x2 - x1;
    const d = z2 - z1;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), soffitMat);
    m.position.set((x1 + x2) / 2, yE - 0.02, (z1 + z2) / 2);
    m.receiveShadow = true;
    m.castShadow = true;
    group.add(m);
  }
  // Soffit closing overhanging eaves cleanly (inset 2cm from East property line to avoid wall z-fighting)
  addSoffit(1.00, 14.70, 11.98, 22.10);
  addSoffit(6.90, 3.40, 11.98, 14.70);

  // Fascia board (testeira) & rain gutter along every eave edge
  const eaveSegments = [
    [E_SW, E_SE, true],
    [E_NW, E_SW, true],
    [E_NW, E_IC, true],
    [E_BW, E_IC, true],
    [E_BW, E_BE, true],
    [E_BE, E_SE, false], // Right lot boundary gutter (calha de divisa)
  ];

  for (const [a, b, withWoodenFascia] of eaveSegments) {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    const angle = Math.atan2(dir.x, dir.z);

    if (withWoodenFascia) {
      const fascia = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.15, len + 0.04), fasciaMat);
      fascia.position.set(mid.x, yE - 0.03, mid.z);
      fascia.rotation.y = angle;
      fascia.castShadow = true;
      group.add(fascia);
    }

    // Rain gutter channel slightly proud of eave
    const gutter = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, len + 0.08), gutterMat);
    gutter.position.set(mid.x, yE - 0.02, mid.z);
    gutter.rotation.y = angle;
    group.add(gutter);
  }

  // Decorative exposed wooden rafters (caibros) under front & courtyard eaves (anchored into exterior walls)
  const rafterGeoFrontHouse = new THREE.BoxGeometry(0.06, 0.08, 0.76);
  const rafterGeoFrontGar = new THREE.BoxGeometry(0.06, 0.08, 0.56);
  for (let rx = 1.35; rx <= 11.7; rx += 0.68) {
    if (rx < 7.2) {
      const rFront = new THREE.Mesh(rafterGeoFrontHouse, fasciaMat);
      rFront.position.set(rx, yE - 0.055, 21.72);
      group.add(rFront);
    } else {
      const rFront = new THREE.Mesh(rafterGeoFrontGar, fasciaMat);
      rFront.position.set(rx, yE - 0.055, 21.82);
      group.add(rFront);
    }
  }
  const rafterGeoX = new THREE.BoxGeometry(0.56, 0.08, 0.06);
  for (let rz = 3.8; rz <= 14.4; rz += 0.72) {
    const rSide = new THREE.Mesh(rafterGeoX, fasciaMat);
    rSide.position.set(7.20, yE - 0.055, rz);
    group.add(rSide);
  }

  return group;
}
