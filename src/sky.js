import * as THREE from 'three';
import { HOUSE } from './blueprint.js';

/**
 * Physically-inspired Day/Night Solar Cycle Simulator aligned with the lot's
 * North orientation (NORTH_ANGLE_DEG = -90°, pointing left / -X, parallel to the street).
 *
 * Uses Southern Hemisphere (Brazil, lat = -23.5°) solar geometry:
 * - Sun rises in the East (~06:00, rear/-Z), arcs across the NORTHERN sky at noon (~12:00, left/-X),
 *   and sets in the West (~18:00, front street/+Z).
 * - Smooth atmospheric sky dome shader (day, golden hour, twilight, starry night)
 * - Visible glowing Sun disc & Moon disc
 * - Crisp real-time PCF shadows across the house, clay roof, and garden
 */
export function createSolarSystem(scene) {
  const group = new THREE.Group();
  group.name = 'SolarSkySystem';
  scene.add(group);

  // Align world axes with lot North (-90° from -Z => North = -X, East = -Z)
  const northRad = THREE.MathUtils.degToRad(HOUSE.northAngleDeg);
  const northVec = new THREE.Vector3(Math.sin(northRad), 0, -Math.cos(northRad)).normalize();
  const eastVec = new THREE.Vector3(Math.cos(northRad), 0, Math.sin(northRad)).normalize();
  const upVec = new THREE.Vector3(0, 1, 0);

  // 1. Procedural Atmospheric Sky Dome Shader
  const skyUniforms = {
    uZenithColor: { value: new THREE.Color(0x2d68c4) },
    uHorizonColor: { value: new THREE.Color(0xb9dcff) },
    uGroundColor: { value: new THREE.Color(0x4b5c43) },
    uSunDir: { value: new THREE.Vector3(0.5, 0.6, -0.3).normalize() },
    uSunGlowColor: { value: new THREE.Color(0xffdfa6) },
    uSunGlowStrength: { value: 0.55 },
    uStarIntensity: { value: 0.0 },
  };

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenithColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uGroundColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunGlowColor;
      uniform float uSunGlowStrength;
      uniform float uStarIntensity;
      varying vec3 vWorldDir;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = dir.y;
        vec3 col;
        if (h >= 0.0) {
          float t = pow(clamp(h, 0.0, 1.0), 0.52);
          col = mix(uHorizonColor, uZenithColor, t);
        } else {
          float t = pow(clamp(-h * 4.0, 0.0, 1.0), 0.7);
          col = mix(uHorizonColor, uGroundColor, t);
        }

        // Solar halo / golden-hour scatter
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        col += uSunGlowColor * pow(sunDot, 10.0) * (0.45 * uSunGlowStrength);
        col += uSunGlowColor * pow(sunDot, 180.0) * (1.25 * uSunGlowStrength);

        // Crisp pinpoint circular starfield at night
        if (uStarIntensity > 0.01 && h > 0.04) {
          vec3 scaled = dir * 240.0;
          vec3 cell = floor(scaled);
          vec3 f = fract(scaled) - 0.5;
          float rnd = hash(cell);
          if (rnd > 0.994) {
            float starDot = smoothstep(0.20, 0.03, length(f));
            float brightness = 0.5 + 0.5 * ((rnd - 0.994) / 0.006);
            col += vec3(0.90, 0.94, 1.0) * starDot * brightness * uStarIntensity * smoothstep(0.04, 0.24, h);
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(145, 36, 24), skyMat);
  skyDome.position.set(6.5, 0, 13.0);
  group.add(skyDome);

  // 2. Visible Sun & Moon Discs on Sky Sphere
  const sunDiscMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4, fog: false });
  const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(3.2, 20, 16), sunDiscMat);
  group.add(sunDisc);

  const moonDiscMat = new THREE.MeshBasicMaterial({ color: 0xdbeafe, fog: false });
  const moonDisc = new THREE.Mesh(new THREE.SphereGeometry(2.1, 18, 14), moonDiscMat);
  group.add(moonDisc);

  // 3. Directional Sun / Moon Light with Crisp PCF Soft Shadows
  const sunLight = new THREE.DirectionalLight(0xfff7e6, 2.5);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 95;
  const d = 22;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0002;
  sunLight.shadow.normalBias = 0.014;
  sunLight.target.position.set(6.5, 1.0, 13.0);
  scene.add(sunLight);
  scene.add(sunLight.target);

  // 4. Hemisphere & Ambient Fill Lights
  const hemiLight = new THREE.HemisphereLight(0x9bc5f2, 0x5c664a, 0.85);
  scene.add(hemiLight);

  const ambientLight = new THREE.AmbientLight(0xdce8f7, 0.25);
  scene.add(ambientLight);

  // Distance fog blending horizon softly
  scene.fog = new THREE.FogExp2(0xc4dff7, 0.0042);

  // Color stops for smooth solar transitions
  const cDayZenith = new THREE.Color(0x2867c7);
  const cDayHorizon = new THREE.Color(0xbce0ff);
  const cGoldenZenith = new THREE.Color(0x3a4d7a);
  const cGoldenHorizon = new THREE.Color(0xf5924c);
  const cTwilightZenith = new THREE.Color(0x131d38);
  const cTwilightHorizon = new THREE.Color(0x4b3b5c);
  const cNightZenith = new THREE.Color(0x060b18);
  const cNightHorizon = new THREE.Color(0x111c33);

  const cSunNoon = new THREE.Color(0xfff9ee);
  const cSunGolden = new THREE.Color(0xff9e4d);
  const cMoon = new THREE.Color(0x7aa2d8);

  const sceneCenter = new THREE.Vector3(6.5, 1.0, 13.0);

  /**
   * Computes solar elevation & azimuth for hour ∈ [0, 24] at latitude -23.5° (Southern Hemisphere, Equinox/Spring)
   * When pbrMode is active, lowers shadowless fill lights to compensate for the PMREM environment map
   * and boosts direct sun contrast so cast shadows stay crisp and pronounced.
   */
  function updateSolarTime(hourFloat, pbrMode = true) {
    const h = ((hourFloat % 24) + 24) % 24;
    // Hour angle: -90° at 06:00 (East), 0° at 12:00 (North meridian), +90° at 18:00 (West)
    const hourAngle = ((h - 12.0) / 12.0) * Math.PI;
    const lat = THREE.MathUtils.degToRad(-23.5);
    const decl = THREE.MathUtils.degToRad(-4.0); // Pleasant mid-season Brazilian sun

    const sinAlt = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(hourAngle);
    const alt = Math.asin(THREE.MathUtils.clamp(sinAlt, -1, 1));

    // Solar azimuth from North (0 = N, 90 = E, 180 = S, 270 = W)
    const cosAz = (Math.sin(decl) - Math.sin(alt) * Math.sin(lat)) / (Math.cos(alt) * Math.cos(lat) + 1e-6);
    let az = Math.acos(THREE.MathUtils.clamp(cosAz, -1, 1));
    if (Math.sin(hourAngle) > 0) {
      az = Math.PI * 2 - az; // Afternoon -> West (270°)
    }

    // Convert (alt, az) into world direction aligned with floor plan North arrow
    const horiz = Math.cos(alt);
    const sunDir = new THREE.Vector3()
      .addScaledVector(northVec, horiz * Math.cos(az))
      .addScaledVector(eastVec, horiz * Math.sin(az))
      .addScaledVector(upVec, Math.sin(alt))
      .normalize();

    const moonDir = sunDir.clone().negate();

    // Place sky visuals
    const skyR = 112;
    sunDisc.position.copy(sceneCenter).addScaledVector(sunDir, skyR);
    sunDisc.visible = alt > -0.08;
    moonDisc.position.copy(sceneCenter).addScaledVector(moonDir, skyR);
    moonDisc.visible = moonDir.y > -0.05;

    const altDeg = THREE.MathUtils.radToDeg(alt);
    const azDeg = THREE.MathUtils.radToDeg(az);

    // Smooth atmospheric interpolation factors
    const dayFactor = THREE.MathUtils.smoothstep(altDeg, 2, 24);
    const goldenFactor = Math.exp(-Math.pow((altDeg - 4.0) / 10.0, 2));
    const twilightFactor = THREE.MathUtils.smoothstep(altDeg, -14, 4) * (1 - dayFactor);
    const nightFactor = 1 - THREE.MathUtils.smoothstep(altDeg, -6, 10);

    // Sky colors
    const zenith = new THREE.Color().copy(cNightZenith);
    zenith.lerp(cTwilightZenith, twilightFactor);
    zenith.lerp(cGoldenZenith, goldenFactor * 0.7);
    zenith.lerp(cDayZenith, dayFactor);

    const horizon = new THREE.Color().copy(cNightHorizon);
    horizon.lerp(cTwilightHorizon, twilightFactor);
    horizon.lerp(cGoldenHorizon, goldenFactor * 0.92);
    horizon.lerp(cDayHorizon, dayFactor);

    skyUniforms.uZenithColor.value.copy(zenith);
    skyUniforms.uHorizonColor.value.copy(horizon);
    skyUniforms.uGroundColor.value.setRGB(
      0.06 + dayFactor * 0.24,
      0.08 + dayFactor * 0.28,
      0.08 + dayFactor * 0.16
    );
    skyUniforms.uSunDir.value.copy(sunDir);
    skyUniforms.uSunGlowColor.value.copy(cSunGolden).lerp(cSunNoon, dayFactor);
    skyUniforms.uSunGlowStrength.value = THREE.MathUtils.clamp(dayFactor + goldenFactor * 1.15, 0, 1.3);
    skyUniforms.uStarIntensity.value = THREE.MathUtils.smoothstep(-altDeg, 3, 18);

    // Fog matches horizon smoothly
    scene.fog.color.copy(horizon);

    // Directional light switches seamlessly between Sun (day/golden) and soft Moon (night)
    const lightDist = 42;
    if (altDeg > -2) {
      const clampedDir = sunDir.clone();
      clampedDir.y = Math.max(clampedDir.y, 0.08);
      clampedDir.normalize();
      sunLight.position.copy(sceneCenter).addScaledVector(clampedDir, lightDist);
      sunLight.color.copy(cSunGolden).lerp(cSunNoon, dayFactor);
      const sunStrength = THREE.MathUtils.smoothstep(altDeg, -2, 16);
      sunLight.intensity = pbrMode
        ? 0.40 + sunStrength * 3.15
        : 0.35 + sunStrength * 2.55;
      sunDiscMat.color.copy(cSunGolden).lerp(new THREE.Color(0xfffbe6), dayFactor);
    } else {
      const mDir = moonDir.clone();
      mDir.y = Math.max(mDir.y, 0.25);
      mDir.normalize();
      sunLight.position.copy(sceneCenter).addScaledVector(mDir, lightDist);
      sunLight.color.copy(cMoon);
      sunLight.intensity = pbrMode ? 0.46 : 0.42;
    }

    // Hemisphere & Ambient bounce fill (balanced in PBR mode so PMREM doesn't wash out shadows)
    hemiLight.color.copy(horizon).lerp(new THREE.Color(0xffffff), 0.25);
    hemiLight.groundColor.setRGB(
      0.10 + dayFactor * 0.28,
      0.11 + dayFactor * 0.28,
      0.12 + dayFactor * 0.18
    );
    if (pbrMode) {
      hemiLight.intensity = 0.16 + dayFactor * 0.34 + goldenFactor * 0.10;
      ambientLight.intensity = 0.07 + dayFactor * 0.05;
    } else {
      hemiLight.intensity = 0.28 + dayFactor * 0.72 + goldenFactor * 0.18;
      ambientLight.intensity = 0.16 + dayFactor * 0.16;
    }

    // Human-readable Portuguese time-of-day label
    let periodLabel = 'Noite';
    if (altDeg >= -4 && altDeg < 11) {
      periodLabel = h < 12 ? 'Amanhecer' : 'Pôr do sol';
    } else if (altDeg >= 11) {
      if (h < 11.2) periodLabel = 'Manhã';
      else if (h <= 13.8) periodLabel = 'Meio-dia';
      else periodLabel = 'Tarde';
    } else if (altDeg >= -12) {
      periodLabel = h < 12 ? 'Alvorada' : 'Crepúsculo';
    }

    return {
      hour: h,
      elevationDeg: altDeg,
      azimuthDeg: azDeg,
      periodLabel,
      nightFactor,
      sunDir,
    };
  }

  return {
    updateSolarTime,
    sunLight,
    northAngleDeg: HOUSE.northAngleDeg,
  };
}
