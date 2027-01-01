/**
 * Casa3D Architectural Blueprint (Single Source of Truth)
 * Units: meters (1 Three.js unit = 1 meter)
 * Coordinate frame:
 *   +X = Right on floor plan (East-ish)
 *   +Z = Bottom on floor plan (Street / Front, South-ish)
 *   -Z = Top on floor plan (Back garden / Suíte, North-ish)
 *   +Y = Up
 *
 * North orientation: -90° from -Z (pointing left / -X, parallel to the street).
 *   - North = Left side (-X, courtyard / side garden & bedroom windows)
 *   - East  = Rear (-Z, sunrise behind Suíte)
 *   - South = Right side (+X, garage / right boundary wall)
 *   - West  = Front (+Z, sunset on street facade)
 * Lot width: 12.00 m (X: 0 -> 12.00)
 * Modeled lot depth: 25.00 m (Z: 0 -> 25.00)
 * Total built area:
 *   - Front Left (Cozinha + Sala): 5.60 m x 6.00 m = 33.60 m²
 *   - Garage: 4.80 m x 5.00 m = 24.00 m²
 *   - Rear Wing + Hallway: 4.50 m x 12.50 m = 56.25 m² (incl. hallway behind garage)
 *   Total ~ 111.7 m² (matches "ÁREA TOTAL: ~111 m²")
 */

export const LOT = {
  width: 12.0,
  depth: 25.0,
  wallHeight: 2.15,
};

export const HOUSE = {
  floorY: 0.14,       // Raised finished floor elevation above grass
  garageFloorY: 0.06, // Slightly lower garage floor for vehicular access
  wallHeight: 2.86,   // Floor-to-top-of-wall height (ceiling at 2.80m)
  ceilingY: 2.94,     // floorY + 2.80
  extWallT: 0.16,
  intWallT: 0.14,
  doorHeight: 2.12,
  northAngleDeg: -90, // North points left (-X), parallel to the street
};

// Key architectural X and Z gridlines (centerlines / outer references)
export const GRID = {
  // X coordinates
  xCozLeft: 1.60,     // Left outer wall of Cozinha
  xCozSalaSplit: 4.15,// Floor material transition Cozinha (tile) -> Sala (wood)
  xSalaGarWall: 7.20, // Dividing wall between Sala and Garagem
  xRearLeft: 7.50,    // Left outer wall of Rear Wing (Suíte..Escritório)
  xCorridorWall: 10.75,// Wall separating rooms from Corredor
  xRightWall: 12.00,  // Right lot boundary wall (divisa direita)

  // Z coordinates (from back to street)
  zSuiteTop: 4.00,    // Back outer wall of Suíte
  zSuiteBot: 7.40,    // Wall between Suíte and Banheiro Suíte (3.40 m)
  zBanhSuiteBot: 8.85,// Shared wet wall between Banheiro Suíte and Banheiro Social (1.45 m)
  zBanhSocBot: 10.30, // Wall between Banheiro Social and Quarto (1.45 m)
  zQuartoBot: 13.30,  // Wall between Quarto and Escritório (3.00 m)
  zEscrBot: 15.30,    // Bottom wall of Escritório == Top outer wall of Cozinha/Sala (2.00 m)
  zGarTop: 16.50,     // Top wall of Garagem (1.20 m horizontal hallway behind garage)
  zFrontWall: 21.30,  // Front outer wall of Cozinha & Sala (6.00 m deep!)
  zGarFront: 21.50,   // Front column/beam line of Garagem (5.00 m deep!)
};

/**
 * Room definitions (interior bounding boxes for flooring, labels, and lighting)
 */
export const ROOMS = [
  { id: 'cozinha',         name: 'Cozinha',         x1: 1.68, z1: 15.38, x2: 4.15, z2: 21.22, floor: 'tile',    y: HOUSE.floorY },
  { id: 'sala',            name: 'Sala de Estar',   x1: 4.15, z1: 15.38, x2: 7.13, z2: 21.22, floor: 'wood',    y: HOUSE.floorY },
  { id: 'hall',            name: 'Hall / Corredor', x1: 7.13, z1: 15.38, x2: 11.92, z2: 16.43, floor: 'wood',   y: HOUSE.floorY },
  { id: 'corredor',        name: 'Corredor',        x1: 10.82, z1: 7.40, x2: 11.92, z2: 15.38, floor: 'wood',   y: HOUSE.floorY },
  { id: 'escritorio',      name: 'Escritório',      x1: 7.58, z1: 13.37, x2: 10.68, z2: 15.23, floor: 'wood',   y: HOUSE.floorY },
  { id: 'quarto',          name: 'Quarto',          x1: 7.58, z1: 10.37, x2: 10.68, z2: 13.23, floor: 'wood',   y: HOUSE.floorY },
  { id: 'banheiro_social', name: 'Banheiro Social', x1: 7.58, z1: 8.92,  x2: 10.68, z2: 10.23, floor: 'tile',   y: HOUSE.floorY },
  { id: 'banheiro_suite',  name: 'Banheiro Suíte',  x1: 7.58, z1: 7.47,  x2: 10.68, z2: 8.78,  floor: 'tile',   y: HOUSE.floorY },
  { id: 'suite',           name: 'Suíte',           x1: 7.58, z1: 4.08,  x2: 11.92, z2: 7.40,  floor: 'wood',   y: HOUSE.floorY },
  { id: 'garagem',         name: 'Garagem',         x1: 7.28, z1: 16.58, x2: 11.92, z2: 21.50, floor: 'garage', y: HOUSE.garageFloorY },
];

/**
 * Wall specifications with openings (doors & windows).
 * Each wall is axis-aligned along X ('h') or Z ('v'):
 *   - For 'h' (horizontal, constant z): start/end are X coordinates, pos is Z.
 *   - For 'v' (vertical, constant x): start/end are Z coordinates, pos is X.
 * Openings are intervals [from, to] along the wall axis:
 *   - type: 'door' | 'window' | 'pass' (open passage)
 *   - sill: bottom height above floorY (0 for door/pass)
 *   - head: top height above floorY
 *   - doorMeta (for 'door'): { id, hingeAt: 'from'|'to', swingDir: 1|-1, material }
 */
export const WALLS = [
  // ================= FRONT BLOCK (COZINHA + SALA) =================
  // Front wall (Z = 21.30): Cozinha sink window, Main front door, Sala window
  {
    id: 'front_south',
    axis: 'h',
    pos: GRID.zFrontWall,
    start: GRID.xCozLeft - HOUSE.extWallT / 2,
    end: GRID.xSalaGarWall + HOUSE.extWallT / 2,
    thickness: HOUSE.extWallT,
    exterior: true,
    openings: [
      { type: 'window', from: 2.15, to: 3.55, sill: 1.05, head: 2.15 },
      {
        type: 'door',
        from: 4.10,
        to: 5.00,
        sill: 0,
        head: HOUSE.doorHeight,
        doorMeta: { id: 'door_main', hingeAt: 'from', swingDir: -1, style: 'front' },
      },
      { type: 'window', from: 5.35, to: 6.85, sill: 0.75, head: 2.15 },
    ],
  },
  // Left wall of Cozinha (X = 1.60)
  {
    id: 'cozinha_west',
    axis: 'v',
    pos: GRID.xCozLeft,
    start: GRID.zEscrBot,
    end: GRID.zFrontWall,
    thickness: HOUSE.extWallT,
    exterior: true,
    openings: [
      { type: 'window', from: 16.00, to: 17.20, sill: 1.10, head: 2.15 },
    ],
  },
  // Top wall of Cozinha + Sala (Z = 15.30), running from X=1.60 to X=7.50 (meets Escritório left wall)
  {
    id: 'front_north',
    axis: 'h',
    pos: GRID.zEscrBot,
    start: GRID.xCozLeft - HOUSE.extWallT / 2,
    end: GRID.xRearLeft + HOUSE.extWallT / 2,
    thickness: HOUSE.extWallT,
    exterior: true,
    openings: [
      // Sliding glass door connecting Cozinha directly to the courtyard garden
      {
        type: 'door',
        from: 2.40,
        to: 3.90,
        sill: 0,
        head: 2.18,
        doorMeta: { id: 'door_cozinha_jardim', kind: 'sliding_glass', slideDir: -1 },
      },
      // Wide courtyard sliding glass / terrace window for Sala
      { type: 'window', from: 4.55, to: 6.55, sill: 0.35, head: 2.18, sliding: true },
    ],
  },
  // Wall dividing Sala and Garagem (X = 7.20), runs from Z=16.50 to Z=21.30
  // Note: Z=15.30..16.50 is completely OPEN passage connecting Sala to Horizontal Hallway & Corredor!
  {
    id: 'sala_garage_div',
    axis: 'v',
    pos: GRID.xSalaGarWall,
    start: GRID.zGarTop,
    end: GRID.zFrontWall,
    thickness: HOUSE.extWallT,
    exterior: true,
    openings: [],
  },
  // Wall dividing Horizontal Hallway and Garagem (Z = 16.50), with internal door from Garage
  {
    id: 'garage_north',
    axis: 'h',
    pos: GRID.zGarTop,
    start: GRID.xSalaGarWall - HOUSE.extWallT / 2,
    end: GRID.xRightWall - HOUSE.extWallT,
    thickness: HOUSE.extWallT,
    exterior: true,
    openings: [
      {
        type: 'door',
        from: 7.50,
        to: 8.35,
        sill: 0,
        head: HOUSE.doorHeight,
        doorMeta: { id: 'door_garage', hingeAt: 'from', swingDir: 1, style: 'interior' },
      },
    ],
  },

  // ================= REAR WING EXTERIOR WALLS =================
  // Left outer wall of Rear Wing (X = 7.50) from Suíte top (4.00) to Escritório bottom (15.30)
  {
    id: 'rear_west',
    axis: 'v',
    pos: GRID.xRearLeft,
    start: GRID.zSuiteTop,
    end: GRID.zEscrBot,
    thickness: HOUSE.extWallT,
    exterior: true,
    openings: [
      // Suíte window
      { type: 'window', from: 4.65, to: 6.45, sill: 0.85, head: 2.15 },
      // Banheiro Suíte high frosted window
      { type: 'window', from: 7.70, to: 8.50, sill: 1.50, head: 2.15, frosted: true },
      // Banheiro Social high frosted window
      { type: 'window', from: 9.20, to: 10.00, sill: 1.50, head: 2.15, frosted: true },
      // Quarto window
      { type: 'window', from: 11.10, to: 12.60, sill: 0.85, head: 2.15 },
      // Escritório window
      { type: 'window', from: 13.75, to: 14.95, sill: 0.90, head: 2.15 },
    ],
  },
  // Back outer wall of Suíte (Z = 4.00)
  {
    id: 'suite_north',
    axis: 'h',
    pos: GRID.zSuiteTop,
    start: GRID.xRearLeft - HOUSE.extWallT / 2,
    end: GRID.xRightWall - HOUSE.extWallT,
    thickness: HOUSE.extWallT,
    exterior: true,
    openings: [],
  },
  // Right outer wall along lot boundary (X = 12.00 - half thickness -> 11.92) from Suíte top to Garage front pillar
  {
    id: 'house_east',
    axis: 'v',
    pos: GRID.xRightWall - HOUSE.extWallT / 2,
    start: GRID.zSuiteTop - HOUSE.extWallT / 2,
    end: GRID.zFrontWall,
    thickness: HOUSE.extWallT,
    exterior: true,
    openings: [],
  },

  // ================= REAR WING INTERIOR PARTITIONS =================
  // Bottom wall of Escritório (Z = 15.30) from X=7.50 to Corridor wall (10.75)
  {
    id: 'escritorio_south',
    axis: 'h',
    pos: GRID.zEscrBot,
    start: GRID.xRearLeft,
    end: GRID.xCorridorWall + 0.07,
    thickness: HOUSE.intWallT,
    exterior: false,
    openings: [],
  },
  // Wall between Escritório and Quarto (Z = 13.30)
  {
    id: 'quarto_escritorio_div',
    axis: 'h',
    pos: GRID.zQuartoBot,
    start: GRID.xRearLeft,
    end: GRID.xCorridorWall,
    thickness: HOUSE.intWallT,
    exterior: false,
    openings: [],
  },
  // Wall between Quarto and Banheiro Social (Z = 10.30)
  {
    id: 'banhsoc_quarto_div',
    axis: 'h',
    pos: GRID.zBanhSocBot,
    start: GRID.xRearLeft,
    end: GRID.xCorridorWall,
    thickness: HOUSE.intWallT,
    exterior: false,
    openings: [],
  },
  // Shared wet wall between Banheiro Suíte and Banheiro Social (Z = 8.85)
  {
    id: 'banh_wet_wall',
    axis: 'h',
    pos: GRID.zBanhSuiteBot,
    start: GRID.xRearLeft,
    end: GRID.xCorridorWall,
    thickness: HOUSE.intWallT,
    exterior: false,
    openings: [],
  },
  // Wall between Suíte and Banheiro Suíte (Z = 7.40), stops at X=10.75 so private vestibule opens directly into Suíte!
  {
    id: 'suite_banh_div',
    axis: 'h',
    pos: GRID.zSuiteBot,
    start: GRID.xRearLeft,
    end: GRID.xCorridorWall + 0.07,
    thickness: HOUSE.intWallT,
    exterior: false,
    openings: [],
  },
  // Corridor Partition Wall (X = 10.75) from Z=7.40 to Z=15.30 with doors to Banheiro Suíte, Banheiro Social, Quarto, Escritório
  {
    id: 'corridor_west',
    axis: 'v',
    pos: GRID.xCorridorWall,
    start: GRID.zSuiteBot,
    end: GRID.zEscrBot,
    thickness: HOUSE.intWallT,
    exterior: false,
    openings: [
      // Banheiro Suíte door (inside private suite hall)
      {
        type: 'door',
        from: 7.58,
        to: 8.28,
        sill: 0,
        head: HOUSE.doorHeight,
        doorMeta: { id: 'door_banh_suite', hingeAt: 'from', swingDir: -1, style: 'interior' },
      },
      // Banheiro Social door (from corridor)
      {
        type: 'door',
        from: 9.45,
        to: 10.15,
        sill: 0,
        head: HOUSE.doorHeight,
        doorMeta: { id: 'door_banh_social', hingeAt: 'to', swingDir: -1, style: 'interior' },
      },
      // Quarto door (from corridor)
      {
        type: 'door',
        from: 10.55,
        to: 11.35,
        sill: 0,
        head: HOUSE.doorHeight,
        doorMeta: { id: 'door_quarto', hingeAt: 'from', swingDir: -1, style: 'interior' },
      },
      // Escritório door (from corridor)
      {
        type: 'door',
        from: 13.60,
        to: 14.40,
        sill: 0,
        head: HOUSE.doorHeight,
        doorMeta: { id: 'door_escritorio', hingeAt: 'from', swingDir: -1, style: 'interior' },
      },
    ],
  },
  // Private Suíte Entrance Door spanning across the Corridor at Z = 8.85 (separating public Corredor from Suíte + Banheiro Suíte!)
  {
    id: 'suite_corridor_door_wall',
    axis: 'h',
    pos: GRID.zBanhSuiteBot,
    start: GRID.xCorridorWall,
    end: GRID.xRightWall - HOUSE.extWallT,
    thickness: HOUSE.intWallT,
    exterior: false,
    openings: [
      {
        type: 'door',
        from: 10.90,
        to: 11.72,
        sill: 0,
        head: HOUSE.doorHeight,
        doorMeta: { id: 'door_suite', hingeAt: 'to', swingDir: -1, style: 'interior' },
      },
    ],
  },
];

/**
 * Quick teleport presets for smooth room exploration
 * yaw: radians (0 looks toward -Z; Math.PI looks toward +Z; -Math.PI/2 looks +X; +Math.PI/2 looks -X)
 */
export const TELEPORTS = {
  fachada: {
    mode: 'orbit',
    pos: [-0.4, 9.2, 30.2],
    target: [6.4, 1.8, 13.5],
  },
  sala: {
    mode: 'walk',
    pos: [5.2, HOUSE.floorY + 1.65, 20.1],
    yaw: 0.15,
    pitch: -0.05,
  },
  cozinha: {
    mode: 'walk',
    pos: [2.75, HOUSE.floorY + 1.65, 19.7],
    yaw: 0.28,
    pitch: -0.06,
  },
  garagem: {
    mode: 'walk',
    pos: [9.5, HOUSE.garageFloorY + 1.65, 23.0],
    yaw: 0.0,
    pitch: -0.05,
  },
  corredor: {
    mode: 'walk',
    pos: [11.35, HOUSE.floorY + 1.65, 15.8],
    yaw: 0.0,
    pitch: -0.03,
  },
  escritorio: {
    mode: 'walk',
    pos: [9.7, HOUSE.floorY + 1.65, 14.1],
    yaw: 1.75,
    pitch: -0.1,
  },
  quarto: {
    mode: 'walk',
    pos: [9.9, HOUSE.floorY + 1.65, 11.4],
    yaw: 1.15,
    pitch: -0.1,
  },
  banheiro_social: {
    mode: 'walk',
    pos: [10.1, HOUSE.floorY + 1.65, 9.75],
    yaw: 1.45,
    pitch: -0.12,
  },
  suite: {
    mode: 'walk',
    pos: [11.1, HOUSE.floorY + 1.65, 6.7],
    yaw: 0.85,
    pitch: -0.08,
  },
  jardim: {
    mode: 'walk',
    pos: [3.6, 1.65, 12.2],
    yaw: -1.1,
    pitch: -0.02,
  },
};
