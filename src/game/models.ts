import * as THREE from 'three';
import type { BiomeDef, DwarfClassDef, EnemyKind, WeaponArch } from './types';
import {
  createBeveledProfile,
  createCarbonGripTexture,
  createGemShardGeometry,
  createOrganicRockGeo,
  createVolumetricMistTexture,
  createVolumetricRayMaterial,
} from './cavernEnv';

export interface SharedMaterialMaps {
  armorNormal: THREE.CanvasTexture;
  armorRoughness: THREE.CanvasTexture;
  chitinNormal: THREE.CanvasTexture;
  chitinRoughness: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
}

export interface DwarfRig {
  group: THREE.Group;
  body: THREE.Group;
  legL: THREE.Object3D;
  legR: THREE.Object3D;
  armR: THREE.Group;
  headlamp: THREE.Mesh;
  jetGlowL: THREE.Mesh;
  jetGlowR: THREE.Mesh;
  weaponMount: THREE.Group;
  muzzlePoint: THREE.Object3D;
  hitMaterials: THREE.MeshStandardMaterial[];
  setClassColors: (cls: DwarfClassDef) => void;
  setWeaponVisual: (arch: WeaponArch, elementColor: number) => void;
}

export interface BoscoRig {
  group: THREE.Group;
  rotor: THREE.Object3D;
  eye: THREE.Mesh;
  eyeMat: THREE.MeshStandardMaterial;
  ringMat: THREE.MeshStandardMaterial;
  thrusterMat: THREE.MeshStandardMaterial;
  muzzle: THREE.Object3D;
}

export interface EnemyRig {
  group: THREE.Group;
  body: THREE.Group;
  legs: THREE.Object3D[];
  glowSac?: THREE.Mesh;
  shieldCrest?: THREE.Mesh;
  telegraphRing: THREE.Mesh;
  telegraphMat: THREE.MeshBasicMaterial;
  shellMesh: THREE.Mesh;
  abdomenMesh: THREE.Mesh;
  headMesh: THREE.Mesh;
  baseScale: number;
  setTintState: (state: 'normal' | 'flash' | 'chill' | 'burn') => void;
}

export interface EnemyAssetCache {
  shadowGeo: THREE.BufferGeometry;
  shadowMat: THREE.MeshBasicMaterial;
  abdomenGeo: THREE.BufferGeometry;
  carapaceGeo: THREE.BufferGeometry;
  headGeo: THREE.BufferGeometry;
  fangGeo: THREE.BufferGeometry;
  eyeGeo: THREE.BufferGeometry;
  sacGeo: THREE.BufferGeometry;
  crestGeo: THREE.BufferGeometry;
  legGeo: THREE.BufferGeometry;
  hornGeo: THREE.BufferGeometry;
  ringGeoByKind: Record<EnemyKind | 'boss', THREE.BufferGeometry>;
  shellMatByKind: Record<EnemyKind | 'boss', THREE.MeshStandardMaterial>;
  underMatByKind: Record<EnemyKind | 'boss', THREE.MeshStandardMaterial>;
  eyeMatByKind: Record<EnemyKind | 'boss', THREE.MeshStandardMaterial>;
  sacMat: THREE.MeshStandardMaterial;
  bossSacMat: THREE.MeshStandardMaterial;
  crestMat: THREE.MeshStandardMaterial;
  flashMat: THREE.MeshBasicMaterial;
  chillMat: THREE.MeshStandardMaterial;
  burnMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createEnemyAssetCache(maps: SharedMaterialMaps): EnemyAssetCache {
  // Curved scythe mandible / fang using TubeGeometry along organic arc
  const fangCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.08, -0.02, 0.14),
    new THREE.Vector3(0.03, -0.05, 0.3),
    new THREE.Vector3(-0.07, -0.03, 0.38),
  ]);
  const fangGeo = new THREE.TubeGeometry(fangCurve, 10, 0.042, 7, false);

  const ringGeoByKind = {
    grunt: new THREE.RingGeometry(0.75, 1.0, 24),
    guard: new THREE.RingGeometry(0.98, 1.28, 24),
    praetorian: new THREE.RingGeometry(1.32, 1.72, 28),
    boss: new THREE.RingGeometry(2.05, 2.55, 32),
  };

  // Glistening wet clearcoat alien chitin (catches warm amber & cyan HDR reflections!)
  const makeShell = (color: number) =>
    new THREE.MeshPhysicalMaterial({
      color,
      metalness: 0.28,
      roughness: 0.3,
      clearcoat: 0.88,
      clearcoatRoughness: 0.16,
      normalMap: maps.chitinNormal,
      roughnessMap: maps.chitinRoughness,
    });
  const makeUnder = (color: number) =>
    new THREE.MeshPhysicalMaterial({
      color,
      metalness: 0.1,
      roughness: 0.56,
      clearcoat: 0.45,
      clearcoatRoughness: 0.32,
      normalMap: maps.chitinNormal,
    });
  const makeEye = (color: number) =>
    new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 2.2,
      roughness: 0.12,
      metalness: 0.1,
    });

  const shellMatByKind = {
    grunt: makeShell(0x612d20),
    guard: makeShell(0x3a284a),
    praetorian: makeShell(0x283f22),
    boss: makeShell(0x47161e),
  };
  const underMatByKind = {
    grunt: makeUnder(0x9a5438),
    guard: makeUnder(0x6b4e80),
    praetorian: makeUnder(0x4b7430),
    boss: makeUnder(0x8a2c2c),
  };
  const eyeMatByKind = {
    grunt: makeEye(0xff7235),
    guard: makeEye(0xffad2b),
    praetorian: makeEye(0x9dff45),
    boss: makeEye(0xff3058),
  };

  const shadowGeo = new THREE.CircleGeometry(1, 20);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: maps.contactShadow,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });

  // Sculpted organic tapered segmented abdomen (LatheGeometry — zero boxy primitives!)
  const abdPts = [
    new THREE.Vector2(0.001, -0.58),
    new THREE.Vector2(0.18, -0.46),
    new THREE.Vector2(0.36, -0.22),
    new THREE.Vector2(0.42, 0.04),
    new THREE.Vector2(0.34, 0.28),
    new THREE.Vector2(0.18, 0.44),
    new THREE.Vector2(0.001, 0.48),
  ];
  const abdomenGeo = new THREE.LatheGeometry(abdPts, 16);
  abdomenGeo.rotateX(Math.PI / 2);

  // Armored sloped alien thorax carapace (LatheGeometry shell)
  const capPts = [
    new THREE.Vector2(0.001, -0.44),
    new THREE.Vector2(0.34, -0.36),
    new THREE.Vector2(0.46, -0.1),
    new THREE.Vector2(0.44, 0.18),
    new THREE.Vector2(0.3, 0.38),
    new THREE.Vector2(0.001, 0.44),
  ];
  const carapaceGeo = new THREE.LatheGeometry(capPts, 16);
  carapaceGeo.rotateX(Math.PI / 2);

  // Sculpted organic browed head (high-segment displaced sphere, NOT BoxGeometry!)
  const headGeo = new THREE.SphereGeometry(0.24, 14, 10);
  headGeo.scale(1.18, 0.72, 1.05);

  const eyeGeo = new THREE.SphereGeometry(0.058, 10, 8);
  const sacGeo = new THREE.SphereGeometry(0.38, 14, 12);

  // Curved armored crest shield for Guards
  const crestGeo = createBeveledProfile(
    [
      [-0.22, -0.22],
      [0.24, -0.16],
      [0.34, 0.12],
      [0.18, 0.34],
      [-0.14, 0.28],
    ],
    0.72,
    0.04,
    3,
  );

  // Articulated 3-segment curved arachnid leg (TubeGeometry — real spider silhouette!)
  const legCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.24, 0.26, 0.04),
    new THREE.Vector3(0.5, -0.05, 0.08),
    new THREE.Vector3(0.62, -0.46, 0.1),
  ]);
  const legGeo = new THREE.TubeGeometry(legCurve, 12, 0.048, 7, false);

  // Curved Dreadnought boss horn
  const hornCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.12, 0.24, 0.16),
    new THREE.Vector3(0.04, 0.48, 0.38),
  ]);
  const hornGeo = new THREE.TubeGeometry(hornCurve, 10, 0.068, 8, false);

  const sacMat = new THREE.MeshPhysicalMaterial({
    color: 0x6dff4f,
    emissive: 0x3ce828,
    emissiveIntensity: 1.75,
    roughness: 0.16,
    clearcoat: 1.0,
  });
  const bossSacMat = new THREE.MeshPhysicalMaterial({
    color: 0xff5e2b,
    emissive: 0xff3b14,
    emissiveIntensity: 2.1,
    roughness: 0.16,
    clearcoat: 1.0,
  });
  const crestMat = new THREE.MeshPhysicalMaterial({
    color: 0x8f79a3,
    metalness: 0.42,
    roughness: 0.3,
    clearcoat: 0.72,
    normalMap: maps.chitinNormal,
  });
  const flashMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const chillMat = new THREE.MeshPhysicalMaterial({
    color: 0x67e8f9,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.95,
    roughness: 0.2,
    clearcoat: 0.9,
  });
  const burnMat = new THREE.MeshStandardMaterial({
    color: 0xff8a3d,
    emissive: 0xea580c,
    emissiveIntensity: 0.95,
    roughness: 0.45,
  });

  return {
    shadowGeo,
    shadowMat,
    abdomenGeo,
    carapaceGeo,
    headGeo,
    fangGeo,
    eyeGeo,
    sacGeo,
    crestGeo,
    legGeo,
    hornGeo,
    ringGeoByKind,
    shellMatByKind,
    underMatByKind,
    eyeMatByKind,
    sacMat,
    bossSacMat,
    crestMat,
    flashMat,
    chillMat,
    burnMat,
    dispose: () => {
      shadowGeo.dispose();
      shadowMat.dispose();
      abdomenGeo.dispose();
      carapaceGeo.dispose();
      headGeo.dispose();
      fangGeo.dispose();
      eyeGeo.dispose();
      sacGeo.dispose();
      crestGeo.dispose();
      legGeo.dispose();
      hornGeo.dispose();
      Object.values(ringGeoByKind).forEach(g => g.dispose());
      Object.values(shellMatByKind).forEach(m => m.dispose());
      Object.values(underMatByKind).forEach(m => m.dispose());
      Object.values(eyeMatByKind).forEach(m => m.dispose());
      sacMat.dispose();
      bossSacMat.dispose();
      crestMat.dispose();
      flashMat.dispose();
      chillMat.dispose();
      burnMat.dispose();
    },
  };
}

export function createContactShadowDisc(tex: THREE.CanvasTexture, radius: number, opacity = 0.45): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 18), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.018;
  return mesh;
}

function buildWeaponGroup(arch: WeaponArch, elementColor: number, maps: SharedMaterialMaps): THREE.Group {
  const g = new THREE.Group();
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x242830,
    metalness: 0.72,
    roughness: 0.36,
    normalMap: maps.armorNormal,
    roughnessMap: maps.armorRoughness,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x7b8698,
    metalness: 0.82,
    roughness: 0.25,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: elementColor,
    emissive: elementColor,
    emissiveIntensity: 1.6,
    roughness: 0.2,
    metalness: 0.2,
  });

  const receiverLen = arch === 'sniper' || arch === 'railgun' ? 0.92 : arch === 'minigun' ? 0.72 : arch === 'shotgun' ? 0.65 : 0.6;
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, receiverLen), darkMat);
  receiver.position.set(0, 0, receiverLen * 0.25);
  g.add(receiver);

  if (arch === 'minigun') {
    const barrelGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.78, 8);
    barrelGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const b = new THREE.Mesh(barrelGeo, trimMat);
      b.position.set(Math.cos(a) * 0.065, Math.sin(a) * 0.065, 0.56);
      g.add(b);
    }
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 10), trimMat);
    drum.position.set(-0.14, -0.1, 0.24);
    drum.rotation.z = Math.PI / 2;
    g.add(drum);
  } else if (arch === 'flamer' || arch === 'cryo') {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.42, 10), glowMat);
    tank.rotation.x = Math.PI / 2;
    tank.position.set(0, -0.11, 0.18);
    g.add(tank);
    const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.26, 8), trimMat);
    nozzle.rotation.x = -Math.PI / 2;
    nozzle.position.set(0, 0.02, 0.66);
    g.add(nozzle);
  } else if (arch === 'launcher') {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.78, 10), trimMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.02, 0.44);
    g.add(tube);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.132, 0.12, 10), glowMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.02, 0.72);
    g.add(band);
  } else if (arch === 'saw') {
    const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.035, 14), trimMat);
    blade.position.set(0, 0, 0.66);
    blade.rotation.z = Math.PI / 2;
    g.add(blade);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.055, 8), glowMat);
    core.position.set(0, 0, 0.66);
    core.rotation.z = Math.PI / 2;
    g.add(core);
  } else if (arch === 'sniper' || arch === 'railgun') {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.85, 8), trimMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, 0.82);
    g.add(barrel);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.68), glowMat);
    rail.position.set(0, 0.08, 0.64);
    g.add(rail);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.28, 8), darkMat);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.16, 0.24);
    g.add(scope);
  } else {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.56, 8), trimMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.03, 0.58);
    g.add(barrel);
    const coil = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.36), glowMat);
    coil.position.set(0, 0.11, 0.44);
    g.add(coil);
  }

  return g;
}

export function createDwarfModel(cls: DwarfClassDef, maps: SharedMaterialMaps): DwarfRig {
  const group = new THREE.Group();
  const shadow = createContactShadowDisc(maps.contactShadow, 0.92, 0.52);
  group.add(shadow);

  const body = new THREE.Group();
  group.add(body);

  const armorMat = new THREE.MeshPhysicalMaterial({
    color: cls.color,
    metalness: 0.56,
    roughness: 0.32,
    clearcoat: 0.65,
    clearcoatRoughness: 0.2,
    normalMap: maps.armorNormal,
    roughnessMap: maps.armorRoughness,
  });
  const accentMat = new THREE.MeshPhysicalMaterial({
    color: cls.accentColor,
    metalness: 0.82,
    roughness: 0.22,
    clearcoat: 0.55,
    normalMap: maps.armorNormal,
  });
  const underMat = new THREE.MeshStandardMaterial({
    color: 0x1e2128,
    metalness: 0.35,
    roughness: 0.72,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xdca582,
    metalness: 0.02,
    roughness: 0.68,
  });
  const beardMat = new THREE.MeshStandardMaterial({
    color: 0x8a451a,
    metalness: 0.04,
    roughness: 0.88,
  });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d4,
    emissive: 0xffd578,
    emissiveIntensity: 2.4,
    roughness: 0.12,
    metalness: 0.1,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x5bd8ff,
    emissive: 0x2299dd,
    emissiveIntensity: 0.9,
    roughness: 0.08,
    metalness: 0.85,
    clearcoat: 1.0,
  });

  // Sculpted armored boot profile (rounded steel-toe exo-boot)
  const bootGeo = createBeveledProfile(
    [
      [-0.22, -0.08],
      [0.24, -0.08],
      [0.3, -0.02],
      [0.22, 0.09],
      [-0.14, 0.12],
      [-0.22, 0.05],
    ],
    0.26,
    0.035,
    3,
  );
  const makeLeg = (xOff: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOff, 0.54, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.22, 6, 12), underMat);
    thigh.position.y = -0.17;
    thigh.castShadow = true;
    legPivot.add(thigh);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 8), accentMat);
    knee.position.set(0, -0.28, 0.08);
    legPivot.add(knee);
    const boot = new THREE.Mesh(bootGeo, armorMat);
    boot.position.set(0, -0.44, 0.06);
    boot.castShadow = true;
    legPivot.add(boot);
    return legPivot;
  };
  const legL = makeLeg(-0.22);
  const legR = makeLeg(0.22);
  body.add(legL, legR);

  // Sculpted tapered armored torso + beveled chest cuirass
  const torsoPts = [
    new THREE.Vector2(0.26, -0.34),
    new THREE.Vector2(0.38, -0.16),
    new THREE.Vector2(0.46, 0.16),
    new THREE.Vector2(0.4, 0.34),
    new THREE.Vector2(0.24, 0.38),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 16);
  torsoGeo.scale(1.08, 1.0, 0.78);
  const torso = new THREE.Mesh(torsoGeo, armorMat);
  torso.position.set(0, 0.88, 0);
  torso.castShadow = true;
  torso.receiveShadow = true;
  body.add(torso);

  const chestGeo = createBeveledProfile(
    [
      [-0.08, -0.2],
      [0.08, -0.22],
      [0.14, 0.05],
      [0.06, 0.24],
      [-0.1, 0.22],
    ],
    0.58,
    0.04,
    3,
  );
  const chestPlate = new THREE.Mesh(chestGeo, accentMat);
  chestPlate.position.set(0, 0.96, 0.26);
  chestPlate.castShadow = true;
  body.add(chestPlate);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.065, 8, 20), underMat);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.18, 0.9, 1.0);
  belt.position.set(0, 0.58, 0);
  body.add(belt);
  const buckle = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), accentMat);
  buckle.scale.set(1.25, 0.82, 0.55);
  buckle.position.set(0, 0.58, 0.34);
  body.add(buckle);

  const pauldronGeo = new THREE.SphereGeometry(0.3, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const pL = new THREE.Mesh(pauldronGeo, accentMat);
  pL.position.set(-0.5, 1.08, 0);
  pL.rotation.z = 0.42;
  pL.castShadow = true;
  const pR = new THREE.Mesh(pauldronGeo, accentMat);
  pR.position.set(0.5, 1.08, 0);
  pR.rotation.z = -0.42;
  pR.castShadow = true;
  body.add(pL, pR);

  // Contoured industrial mining reactor pack + twin curved hoses
  const packGeo = createBeveledProfile(
    [
      [-0.16, -0.28],
      [0.14, -0.26],
      [0.2, 0.05],
      [0.14, 0.3],
      [-0.14, 0.3],
    ],
    0.54,
    0.05,
    3,
  );
  const pack = new THREE.Mesh(packGeo, underMat);
  pack.position.set(0, 0.96, -0.36);
  pack.castShadow = true;
  body.add(pack);
  const jetGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffa842,
    emissive: 0xff7b1c,
    emissiveIntensity: 1.9,
    roughness: 0.16,
  });
  const jetGlowL = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.048, 0.22, 12), jetGlowMat);
  jetGlowL.position.set(-0.18, 0.62, -0.44);
  const jetGlowR = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.048, 0.22, 12), jetGlowMat);
  jetGlowR.position.set(0.18, 0.62, -0.44);
  body.add(jetGlowL, jetGlowR);

  // Sculpted head & curved mining helmet dome
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), skinMat);
  head.position.set(0, 1.38, 0.04);
  head.castShadow = true;
  body.add(head);

  const helmPts = [
    new THREE.Vector2(0.32, 0),
    new THREE.Vector2(0.33, 0.08),
    new THREE.Vector2(0.29, 0.22),
    new THREE.Vector2(0.18, 0.31),
    new THREE.Vector2(0.001, 0.34),
  ];
  const helmet = new THREE.Mesh(new THREE.LatheGeometry(helmPts, 18), armorMat);
  helmet.position.set(0, 1.38, 0.01);
  helmet.castShadow = true;
  body.add(helmet);

  const visorGeo = new THREE.CylinderGeometry(0.29, 0.285, 0.11, 16, 1, true, -0.78, 1.56);
  const visor = new THREE.Mesh(visorGeo, visorMat);
  visor.position.set(0, 1.43, 0.04);
  body.add(visor);

  const headlamp = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 0.14, 12), lampMat);
  headlamp.rotation.x = Math.PI / 2;
  headlamp.position.set(0, 1.63, 0.25);
  body.add(headlamp);

  // Braided curved dwarven beard strands (TubeGeometry — zero cone/box beard!)
  for (let b = -2; b <= 2; b++) {
    const spread = b * 0.095;
    const len = 0.42 - Math.abs(b) * 0.06;
    const strandCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(spread * 0.85, 1.28, 0.22),
      new THREE.Vector3(spread * 1.15, 1.12, 0.32),
      new THREE.Vector3(spread * 0.65, 1.28 - len, 0.26),
    ]);
    const strand = new THREE.Mesh(new THREE.TubeGeometry(strandCurve, 10, 0.055 - Math.abs(b) * 0.008, 8, false), beardMat);
    strand.castShadow = true;
    body.add(strand);
  }

  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.3, 6, 10), armorMat);
  armL.position.set(-0.54, 0.86, 0.18);
  armL.rotation.x = -0.65;
  armL.castShadow = true;
  body.add(armL);

  const armR = new THREE.Group();
  armR.position.set(0.52, 0.96, 0.12);
  const armMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.28, 6, 10), armorMat);
  armMesh.position.set(0, -0.04, 0.18);
  armMesh.rotation.x = Math.PI / 2;
  armMesh.castShadow = true;
  armR.add(armMesh);

  const weaponMount = new THREE.Group();
  weaponMount.position.set(0.04, -0.02, 0.26);
  armR.add(weaponMount);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0.04, 0.02, 1.15);
  armR.add(muzzlePoint);
  body.add(armR);

  const hitMaterials = [armorMat, accentMat];

  let currentArch: WeaponArch | null = null;
  let currentEl = -1;
  const setWeaponVisual = (arch: WeaponArch, elementColor: number) => {
    if (currentArch === arch && currentEl === elementColor) return;
    currentArch = arch;
    currentEl = elementColor;
    while (weaponMount.children.length > 0) {
      weaponMount.remove(weaponMount.children[0]);
    }
    weaponMount.add(buildWeaponGroup(arch, elementColor, maps));
  };

  setWeaponVisual('shotgun', 0xf4c44e);

  return {
    group,
    body,
    legL,
    legR,
    armR,
    headlamp,
    jetGlowL,
    jetGlowR,
    weaponMount,
    muzzlePoint,
    hitMaterials,
    setClassColors: (newCls: DwarfClassDef) => {
      armorMat.color.setHex(newCls.color);
      accentMat.color.setHex(newCls.accentColor);
    },
    setWeaponVisual,
  };
}

export function createBoscoModel(maps: SharedMaterialMaps): BoscoRig {
  const group = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x3b495e,
    metalness: 0.72,
    roughness: 0.34,
    normalMap: maps.armorNormal,
    roughnessMap: maps.armorRoughness,
  });
  const yellowMat = new THREE.MeshStandardMaterial({
    color: 0xe3a82b,
    metalness: 0.45,
    roughness: 0.42,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x53d1ff,
    emissive: 0x53d1ff,
    emissiveIntensity: 2.0,
    roughness: 0.1,
    metalness: 0.2,
  });
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xf4c44e,
    emissive: 0xf4c44e,
    emissiveIntensity: 0.85,
    roughness: 0.3,
    metalness: 0.5,
  });
  const thrusterMat = new THREE.MeshStandardMaterial({
    color: 0x6ce2ff,
    emissive: 0x2ec8ff,
    emissiveIntensity: 1.8,
    roughness: 0.15,
  });

  const core = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), hullMat);
  core.scale.set(1.05, 0.88, 1.15);
  core.castShadow = true;
  group.add(core);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.48), yellowMat);
  hood.position.set(0, 0.22, 0.02);
  group.add(hood);

  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), eyeMat);
  eye.position.set(0, 0.0, 0.34);
  group.add(eye);

  const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.42), yellowMat);
  wingL.position.set(-0.36, -0.02, -0.02);
  const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.42), yellowMat);
  wingR.position.set(0.36, -0.02, -0.02);
  group.add(wingL, wingR);

  const rotor = new THREE.Group();
  rotor.position.set(0, 0.38, 0);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 6, 18), ringMat);
  ring.rotation.x = Math.PI / 2;
  rotor.add(ring);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.02, 0.09), hullMat);
  rotor.add(blade);
  group.add(rotor);

  const thruster = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.28, 7), thrusterMat);
  thruster.rotation.x = Math.PI;
  thruster.position.set(0, -0.34, -0.06);
  group.add(thruster);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, -0.04, 0.45);
  group.add(muzzle);

  return { group, rotor, eye, eyeMat, ringMat, thrusterMat, muzzle };
}

export function createEnemyModelPooled(
  kind: EnemyKind,
  isBoss: boolean,
  cache: EnemyAssetCache,
): EnemyRig {
  const key = isBoss ? 'boss' : kind;
  const isPraet = kind === 'praetorian' || isBoss;
  const isGuard = kind === 'guard';
  const baseScale = isBoss ? 2.35 : kind === 'praetorian' ? 1.55 : isGuard ? 1.15 : 0.88;

  const group = new THREE.Group();
  const shadow = new THREE.Mesh(cache.shadowGeo, cache.shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.018;
  shadow.scale.setScalar(isBoss ? 2.4 : isPraet ? 1.55 : isGuard ? 1.05 : 0.78);
  group.add(shadow);

  // Per-enemy lightweight BasicMaterial only for opacity telegraph pulse
  const telegraphMat = new THREE.MeshBasicMaterial({
    color: isBoss ? 0xff3b30 : isPraet ? 0x6dff4f : 0xff5e2c,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const telegraphRing = new THREE.Mesh(cache.ringGeoByKind[key], telegraphMat);
  telegraphRing.rotation.x = -Math.PI / 2;
  telegraphRing.position.y = 0.04;
  group.add(telegraphRing);

  const body = new THREE.Group();
  body.scale.setScalar(baseScale);
  group.add(body);

  const baseShellMat = cache.shellMatByKind[key];
  const baseUnderMat = cache.underMatByKind[key];
  const eyeMat = cache.eyeMatByKind[key];

  const abdomenMesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material> = new THREE.Mesh(cache.abdomenGeo, baseUnderMat);
  abdomenMesh.scale.set(0.95, 0.72, 1.32);
  abdomenMesh.position.set(0, 0.52, -0.35);
  body.add(abdomenMesh);

  const shellMesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material> = new THREE.Mesh(cache.carapaceGeo, baseShellMat);
  shellMesh.scale.set(1.12, 0.68, 1.15);
  shellMesh.position.set(0, 0.62, 0.22);
  shellMesh.castShadow = isBoss || isPraet;
  body.add(shellMesh);

  const headMesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material> = new THREE.Mesh(cache.headGeo, baseShellMat);
  headMesh.position.set(0, 0.52, 0.68);
  body.add(headMesh);

  const fangL = new THREE.Mesh(cache.fangGeo, baseUnderMat);
  fangL.position.set(-0.18, 0.45, 0.94);
  fangL.rotation.y = 0.28;
  const fangR = new THREE.Mesh(cache.fangGeo, baseUnderMat);
  fangR.position.set(0.18, 0.45, 0.94);
  fangR.rotation.y = -0.28;
  body.add(fangL, fangR);

  const eyeL = new THREE.Mesh(cache.eyeGeo, eyeMat);
  eyeL.position.set(-0.14, 0.6, 0.85);
  const eyeR = new THREE.Mesh(cache.eyeGeo, eyeMat);
  eyeR.position.set(0.14, 0.6, 0.85);
  body.add(eyeL, eyeR);

  let glowSac: THREE.Mesh | undefined;
  let shieldCrest: THREE.Mesh | undefined;

  if (isPraet) {
    glowSac = new THREE.Mesh(cache.sacGeo, isBoss ? cache.bossSacMat : cache.sacMat);
    glowSac.position.set(0, 0.68, -0.58);
    glowSac.scale.set(1.15, 0.85, 1.2);
    body.add(glowSac);
    if (isBoss) {
      const hornL = new THREE.Mesh(cache.hornGeo, baseUnderMat);
      hornL.position.set(-0.32, 0.98, 0.48);
      hornL.rotation.set(0.4, 0, 0.35);
      const hornR = new THREE.Mesh(cache.hornGeo, baseUnderMat);
      hornR.position.set(0.32, 0.98, 0.48);
      hornR.rotation.set(0.4, 0, -0.35);
      body.add(hornL, hornR);
    }
  } else if (isGuard) {
    shieldCrest = new THREE.Mesh(cache.crestGeo, cache.crestMat);
    shieldCrest.position.set(0, 0.72, 0.68);
    shieldCrest.rotation.x = -0.35;
    body.add(shieldCrest);
  }

  // Dorsal armored chitin spine ridges for sharper 3D silhouette under headlamp
  for (let s = 0; s < 3; s++) {
    const spine = new THREE.Mesh(cache.fangGeo, baseShellMat);
    spine.scale.set(0.75, 0.85 + s * 0.14, 0.9);
    spine.position.set(0, 0.82 - s * 0.05, 0.36 - s * 0.24);
    spine.rotation.set(-0.65, 0, 0);
    body.add(spine);
  }

  const legs: THREE.Object3D[] = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.34, 0.48, 0.28 - i * 0.34);
      const legMesh = new THREE.Mesh(cache.legGeo, baseShellMat);
      if (side < 0) legMesh.scale.x = -1;
      legMesh.rotation.y = (i - 1) * side * 0.26;
      pivot.add(legMesh);
      legs.push(pivot);
      body.add(pivot);
    }
  }

  let curTint: 'normal' | 'flash' | 'chill' | 'burn' = 'normal';
  const setTintState = (next: 'normal' | 'flash' | 'chill' | 'burn') => {
    if (curTint === next) return;
    curTint = next;
    const targetShell =
      next === 'flash' ? cache.flashMat : next === 'chill' ? cache.chillMat : next === 'burn' ? cache.burnMat : baseShellMat;
    const targetUnder =
      next === 'flash' ? cache.flashMat : next === 'chill' ? cache.chillMat : next === 'burn' ? cache.burnMat : baseUnderMat;
    shellMesh.material = targetShell;
    headMesh.material = targetShell;
    abdomenMesh.material = targetUnder;
  };

  return {
    group,
    body,
    legs,
    glowSac,
    shieldCrest,
    telegraphRing,
    telegraphMat,
    shellMesh,
    abdomenMesh,
    headMesh,
    baseScale,
    setTintState,
  };
}

export function createCrystalCluster(colorHex: number, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.85,
    roughness: 0.1,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const count = 5;
  for (let i = 0; i < count; i++) {
    const h = (0.72 + ((i * 37) % 10) * 0.14) * scale;
    const r = (0.14 + (i % 2) * 0.07) * scale;
    const shard = new THREE.Mesh(createGemShardGeometry(r, h), mat);
    shard.position.set(
      Math.cos((i / count) * Math.PI * 2) * 0.24 * scale,
      0.02 * scale,
      Math.sin((i / count) * Math.PI * 2) * 0.24 * scale,
    );
    shard.rotation.z = (i % 2 === 0 ? 1 : -1) * (0.18 + i * 0.055);
    shard.rotation.x = (i - 2) * 0.12;
    g.add(shard);
  }
  return g;
}

export function createOreVeinModel(
  kind: 'nitra' | 'gold' | 'morkite',
  rockMat?: THREE.MeshStandardMaterial,
): {
  group: THREE.Group;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  crystalGroup: THREE.Group;
} {
  const group = new THREE.Group();
  const color = kind === 'nitra' ? 0xef4444 : kind === 'gold' ? 0xfacc15 : 0x22d3ee;

  const baseMat = rockMat
    ? rockMat.clone()
    : new THREE.MeshStandardMaterial({ color: 0x3b3544, roughness: 0.88, metalness: 0.08 });
  if (rockMat) {
    baseMat.color.setHex(0x8a8396);
    baseMat.roughness = 0.86;
  }
  const rockGeo = createOrganicRockGeo(0.92, 2, kind === 'nitra' ? 2.3 : kind === 'gold' ? 4.7 : 6.1, 0.25, true, 0.72);
  const rockBase = new THREE.Mesh(rockGeo, baseMat);
  rockBase.scale.set(1.14, 0.92, 1.06);
  rockBase.position.y = 0.28;
  group.add(rockBase);

  const crystalGroup = createCrystalCluster(color, 1.15);
  crystalGroup.position.y = 0.32;
  group.add(crystalGroup);

  const ringMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ringMesh = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.72, 24), ringMat);
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.035;
  group.add(ringMesh);

  return { group, ringMesh, ringMat, crystalGroup };
}

function displaceRockGeometry(geo: THREE.BufferGeometry, amp: number, seed: number) {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      Math.sin(x * 2.1 + seed * 1.7 + y * 1.4) * Math.cos(z * 1.9 - seed * 0.9) +
      0.45 * Math.sin(y * 3.8 + x * 1.6);
    const scale = 1 + n * amp;
    pos.setXYZ(i, x * scale, y, z * scale);
  }
  geo.computeVertexNormals();
}

export function createBiomePillar(biome: BiomeDef, rockMat: THREE.MeshStandardMaterial, radius: number, seed: number): THREE.Group {
  const g = new THREE.Group();
  const h = 4.8 + (seed % 5) * 1.1;

  const colMat = rockMat.clone();
  colMat.color.setHex(0x524e5d);
  colMat.roughness = 0.86;

  // High-segment organically sculpted stratified basalt rock mass (ZERO low-poly boxes/dodecahedra!)
  const baseGeo = createOrganicRockGeo(radius * 1.28, 3, seed * 1.3, 0.26, true, 0.72);
  const base = new THREE.Mesh(baseGeo, colMat);
  base.position.y = radius * 0.42;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const coreGeo = createOrganicRockGeo(radius * 0.92, 3, seed * 2.7 + 3.1, 0.28, false, h / (radius * 1.65));
  const shaft = new THREE.Mesh(coreGeo, colMat);
  shaft.position.y = h * 0.52;
  shaft.rotation.set((seed % 3 - 1) * 0.06, seed * 0.9, (seed % 2 - 0.5) * 0.05);
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);

  // Secondary fused rock shoulder mass for geological realism
  const shoulderGeo = createOrganicRockGeo(radius * 0.78, 2, seed * 3.1 + 7.4, 0.3, false, 1.35);
  const ba = seed * 2.1;
  const shoulder = new THREE.Mesh(shoulderGeo, colMat);
  shoulder.position.set(Math.cos(ba) * radius * 0.52, h * 0.42, Math.sin(ba) * radius * 0.52);
  shoulder.rotation.set(0.18, ba, -0.16);
  g.add(shoulder);

  // Smooth organic rounded rubble boulders grounding the pillar into wet cavern terrain
  for (let r = 0; r < 5; r++) {
    const ra = seed * 1.3 + r * 1.25;
    const rubbleGeo = createOrganicRockGeo(0.32 + (r % 3) * 0.14, 2, seed + r * 4.2, 0.28, true, 0.62);
    const rubble = new THREE.Mesh(rubbleGeo, colMat);
    rubble.position.set(Math.cos(ra) * (radius * 1.25), 0.12, Math.sin(ra) * (radius * 1.25));
    rubble.rotation.y = ra;
    g.add(rubble);
  }

  // Embedded glowing glassy hexagonal crystal clusters
  const crystalHex = seed % 2 === 0 ? biome.crystalA : biome.crystalB;
  const crystal = createCrystalCluster(crystalHex, 0.92);
  const a = seed * 1.7;
  crystal.position.set(Math.cos(a) * radius * 0.85, 0.12, Math.sin(a) * radius * 0.85);
  g.add(crystal);

  const veinCrystal = createCrystalCluster(crystalHex, 0.56);
  veinCrystal.position.set(-Math.cos(a) * radius * 0.72, h * 0.54, -Math.sin(a) * radius * 0.72);
  veinCrystal.rotation.set(0.55, a + Math.PI, 0.35);
  g.add(veinCrystal);

  return g;
}

export function createFlareMesh(): { group: THREE.Group; light: THREE.PointLight; glowMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.52, 8),
    new THREE.MeshStandardMaterial({ color: 0x333840, roughness: 0.6, metalness: 0.5 }),
  );
  body.rotation.z = Math.PI / 2;
  body.position.y = 0.12;
  group.add(body);

  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xb8ff70,
    emissive: 0x84ff3b,
    emissiveIntensity: 3.0,
    roughness: 0.1,
  });
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), glowMat);
  tip.position.set(0.28, 0.14, 0);
  group.add(tip);

  const light = new THREE.PointLight(0x9eff5a, 18, 22, 1.4);
  light.position.set(0, 1.3, 0);
  group.add(light);

  return { group, light, glowMat };
}

export interface BrazierHandle {
  group: THREE.Group;
  flameOuter: THREE.Object3D;
  flameInner: THREE.Mesh;
  light?: THREE.PointLight;
  phase: number;
}

export function createFireBrazier(
  flameHex = 0xff7b29,
  coreHex = 0xffe066,
  withLight = true,
  phase = 0,
): BrazierHandle {
  const group = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x26242c,
    metalness: 0.78,
    roughness: 0.36,
  });
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0xb88635,
    metalness: 0.82,
    roughness: 0.3,
  });
  const coalMat = new THREE.MeshStandardMaterial({
    color: 0x5c190c,
    emissive: flameHex,
    emissiveIntensity: 1.5,
    roughness: 0.65,
  });

  // Sculpted LatheGeometry gothic forged-iron brazier pedestal & bowl
  const bPts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.68, 0),
    new THREE.Vector2(0.64, 0.16),
    new THREE.Vector2(0.42, 0.36),
    new THREE.Vector2(0.28, 0.72),
    new THREE.Vector2(0.21, 1.32),
    new THREE.Vector2(0.36, 1.56),
    new THREE.Vector2(0.3, 1.66),
    new THREE.Vector2(0.56, 1.88),
    new THREE.Vector2(0.64, 2.08),
    new THREE.Vector2(0.54, 2.08),
    new THREE.Vector2(0.46, 1.92),
  ];
  const pedestal = new THREE.Mesh(new THREE.LatheGeometry(bPts, 20), ironMat);
  group.add(pedestal);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.052, 10, 20), bronzeMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.58;
  group.add(collar);

  // 4 curved forged wrought-iron claw prongs (TubeGeometry!)
  const prongCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.46, 1.82, 0),
    new THREE.Vector3(0.62, 2.04, 0),
    new THREE.Vector3(0.54, 2.34, 0),
  ]);
  const prongGeo = new THREE.TubeGeometry(prongCurve, 10, 0.036, 8, false);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const p = new THREE.Mesh(prongGeo, bronzeMat);
    p.rotation.y = a;
    group.add(p);
  }

  // Coal bed
  const coals = new THREE.Mesh(new THREE.SphereGeometry(0.48, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), coalMat);
  coals.position.y = 1.94;
  group.add(coals);

  // Realistic slimmer multi-tongue amber/orange flame plumes (zero bright white onion bulbs!)
  const fPts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.24, 0.14),
    new THREE.Vector2(0.28, 0.34),
    new THREE.Vector2(0.14, 0.68),
    new THREE.Vector2(0.04, 0.96),
    new THREE.Vector2(0.001, 1.18),
  ];
  const flameOuter = new THREE.Group();
  flameOuter.position.y = 1.94;
  const baseFlameGeo = new THREE.LatheGeometry(fPts, 12);
  const outerShellMat = new THREE.MeshBasicMaterial({
    color: flameHex,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const midMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(flameHex).lerp(new THREE.Color(coreHex), 0.45),
    transparent: true,
    opacity: 0.68,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mainTongue = new THREE.Mesh(baseFlameGeo, outerShellMat);
  flameOuter.add(mainTongue);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    const lick = new THREE.Mesh(baseFlameGeo, midMat);
    lick.scale.set(0.55, 0.68 + (i % 2) * 0.16, 0.55);
    lick.position.set(Math.cos(a) * 0.14, -0.02, Math.sin(a) * 0.14);
    lick.rotation.set(Math.sin(a) * 0.22, a, -Math.cos(a) * 0.22);
    flameOuter.add(lick);
  }
  group.add(flameOuter);

  const flameInner = new THREE.Mesh(
    new THREE.LatheGeometry(fPts, 10),
    new THREE.MeshBasicMaterial({
      color: coreHex,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  flameInner.scale.set(0.38, 0.48, 0.38);
  flameInner.position.y = 1.98;
  group.add(flameInner);

  const haloMat = new THREE.SpriteMaterial({
    map: createSoftGlowParticleTexture(),
    color: flameHex,
    transparent: true,
    opacity: 0.36,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.position.y = 2.48;
  halo.scale.set(3.4, 3.4, 1);
  group.add(halo);

  let light: THREE.PointLight | undefined;
  if (withLight) {
    light = new THREE.PointLight(flameHex, 28, 22, 1.4);
    light.position.y = 3.2;
    group.add(light);
  }

  return { group, flameOuter, flameInner, light, phase };
}

export function createGothicArch(
  rockMat: THREE.MeshStandardMaterial,
  runeHex: number,
  scale = 1,
): THREE.Group {
  const g = new THREE.Group();
  const ironMat = new THREE.MeshPhysicalMaterial({
    color: 0x2c303a,
    metalness: 0.82,
    roughness: 0.34,
    clearcoat: 0.4,
  });
  const runeMat = new THREE.MeshBasicMaterial({
    color: runeHex,
    transparent: true,
    opacity: 0.88,
  });

  // True curved pointed gothic stone archway using ExtrudeGeometry with bevels (NO tilted boxes!)
  const archShape = new THREE.Shape();
  archShape.moveTo(-4.4, 0);
  archShape.lineTo(-4.4, 6.2);
  archShape.quadraticCurveTo(-4.2, 9.6, 0, 10.6);
  archShape.quadraticCurveTo(4.2, 9.6, 4.4, 6.2);
  archShape.lineTo(4.4, 0);
  archShape.lineTo(2.75, 0);
  archShape.lineTo(2.75, 6.1);
  archShape.quadraticCurveTo(2.6, 8.2, 0, 8.95);
  archShape.quadraticCurveTo(-2.6, 8.2, -2.75, 6.1);
  archShape.lineTo(-2.75, 0);
  archShape.closePath();

  const archGeo = new THREE.ExtrudeGeometry(archShape, {
    depth: 1.55,
    bevelEnabled: true,
    bevelThickness: 0.22,
    bevelSize: 0.18,
    bevelSegments: 3,
    curveSegments: 16,
  });
  archGeo.translate(0, 0, -0.775);
  archGeo.computeVertexNormals();
  const archMesh = new THREE.Mesh(archGeo, rockMat);
  archMesh.castShadow = true;
  archMesh.receiveShadow = true;
  g.add(archMesh);

  // Curved iron reinforcement rib along outer arch edge
  const trimCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-3.05, 0, 0.85),
    new THREE.Vector3(-3.05, 6.1, 0.85),
    new THREE.Vector3(-1.85, 8.25, 0.85),
    new THREE.Vector3(0, 9.25, 0.85),
    new THREE.Vector3(1.85, 8.25, 0.85),
    new THREE.Vector3(3.05, 6.1, 0.85),
    new THREE.Vector3(3.05, 0, 0.85),
  ]);
  const trimTube = new THREE.Mesh(new THREE.TubeGeometry(trimCurve, 28, 0.16, 8, false), ironMat);
  g.add(trimTube);

  // Glowing carved rune strips flanking doorway
  for (const side of [-1, 1]) {
    const strip = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.8, 8), runeMat);
    strip.position.set(side * 3.55, 3.8, 0.92);
    g.add(strip);
  }

  const gem = new THREE.Mesh(createGemShardGeometry(0.36, 1.15), runeMat);
  gem.position.set(0, 9.15, 0.95);
  g.add(gem);

  g.scale.setScalar(scale);
  return g;
}

export function createRunicCircleTexture(primaryHex = '#f5b041', secondaryHex = '#ff6d1f'): THREE.CanvasTexture {
  const size = 256;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d')!;
  const c = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Soft outer glow halo
  const grad = ctx.createRadialGradient(c, c, 36, c, c, c - 4);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.6, 'rgba(245, 176, 65, 0.08)');
  grad.addColorStop(0.82, 'rgba(255, 109, 31, 0.24)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(c, c, c - 2, 0, Math.PI * 2);
  ctx.fill();

  // Concentric engraved rings
  ctx.strokeStyle = primaryHex;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(c, c, 108, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = secondaryHex;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(c, c, 90, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = primaryHex;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(c, c, 64, 0, Math.PI * 2);
  ctx.stroke();

  // Geometric dwarven octagram star
  ctx.save();
  ctx.translate(c, c);
  for (let s = 0; s < 2; s++) {
    ctx.strokeStyle = s === 0 ? primaryHex : secondaryHex;
    ctx.globalAlpha = s === 0 ? 0.6 : 0.45;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 4; i++) {
      const a = (i / 4) * Math.PI * 2 + (s * Math.PI) / 4;
      const x = Math.cos(a) * 90;
      const y = Math.sin(a) * 90;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Runic tick glyphs between outer rings
  ctx.globalAlpha = 0.92;
  ctx.strokeStyle = '#ffe599';
  ctx.lineWidth = 2.2;
  const glyphs = 16;
  for (let i = 0; i < glyphs; i++) {
    ctx.save();
    ctx.rotate((i / glyphs) * Math.PI * 2);
    ctx.beginPath();
    ctx.moveTo(0, -93);
    ctx.lineTo(0, -105);
    if (i % 2 === 0) {
      ctx.moveTo(-4, -97);
      ctx.lineTo(4, -101);
    } else {
      ctx.moveTo(-4, -102);
      ctx.lineTo(0, -96);
      ctx.lineTo(4, -102);
    }
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(cv);
  tex.needsUpdate = true;
  return tex;
}

export function createLootBeamTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 32;
  cv.height = 128;
  const ctx = cv.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 128, 0, 0);
  grad.addColorStop(0, 'rgba(255,255,255,0.92)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.52)');
  grad.addColorStop(0.7, 'rgba(255,255,255,0.12)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 128);
  const tex = new THREE.CanvasTexture(cv);
  tex.needsUpdate = true;
  return tex;
}

function createMuzzleFlashTexture(): THREE.CanvasTexture {
  const size = 256;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  ctx.clearRect(0, 0, size, size);

  // Soft outer radial glow well inside canvas bounds
  const outer = ctx.createRadialGradient(cx, cy, 4, cx, cy, size * 0.46);
  outer.addColorStop(0, 'rgba(255,255,255,1)');
  outer.addColorStop(0.22, 'rgba(255,235,160,0.92)');
  outer.addColorStop(0.55, 'rgba(255,160,55,0.42)');
  outer.addColorStop(1, 'rgba(255,110,20,0)');
  ctx.fillStyle = outer;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.46, 0, Math.PI * 2);
  ctx.fill();

  // Crisp directional muzzle burst spikes
  const rays = 10;
  for (let i = 0; i < rays; i++) {
    const angle = (i / rays) * Math.PI * 2 + (i % 2) * 0.12;
    const len = i % 2 === 0 ? size * 0.44 : size * 0.29;
    const width = i % 2 === 0 ? 15 : 10;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    const rg = ctx.createLinearGradient(0, 0, len, 0);
    rg.addColorStop(0, 'rgba(255,255,245,0.96)');
    rg.addColorStop(0.45, 'rgba(255,210,110,0.75)');
    rg.addColorStop(1, 'rgba(255,120,25,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(0, -width * 0.55);
    ctx.lineTo(len, 0);
    ctx.lineTo(0, width * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.needsUpdate = true;
  return tex;
}

export interface FppViewmodelRig {
  group: THREE.Group;
  weaponPivot: THREE.Group;
  barrelCluster: THREE.Group | null;
  muzzleFlash: THREE.Group;
  muzzleLight: THREE.PointLight;
  setWeaponVisual: (arch: WeaponArch, elementColor: number, classColor: number) => void;
  triggerMuzzleFlash: (colorHex: number) => void;
  updateFlash: (dt: number, recoil: number) => void;
}

export function createFppWeaponViewmodel(_maps: SharedMaterialMaps): FppViewmodelRig {
  const group = new THREE.Group();
  // Natural tactical FPS lower-right framing angled toward crosshair vanishing point
  group.position.set(0.28, -0.24, -0.46);
  group.rotation.set(0.015, 0.055, 0);

  const weaponPivot = new THREE.Group();
  group.add(weaponPivot);

  // Dark anodized parkerized micro-grain metal texture (matte realistic tactical gunmetal — no shiny chrome stripes!)
  const metalCv = document.createElement('canvas');
  metalCv.width = 128;
  metalCv.height = 128;
  const mctx = metalCv.getContext('2d')!;
  mctx.fillStyle = '#8b909a';
  mctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y++) {
    const shade = 128 + Math.round(Math.sin(y * 1.3) * 8 + (Math.random() - 0.5) * 16);
    mctx.fillStyle = `rgb(${shade},${shade},${shade + 3})`;
    mctx.fillRect(0, y, 128, 1);
  }
  const brushedMetalTex = new THREE.CanvasTexture(metalCv);
  brushedMetalTex.wrapS = THREE.RepeatWrapping;
  brushedMetalTex.wrapT = THREE.RepeatWrapping;

  const carbonGripTex = createCarbonGripTexture();
  const gunmetalMat = new THREE.MeshPhysicalMaterial({
    color: 0x262c36,
    map: brushedMetalTex,
    metalness: 0.88,
    roughness: 0.34,
    clearcoat: 0.35,
    clearcoatRoughness: 0.28,
  });
  const brushedTitaniumMat = new THREE.MeshPhysicalMaterial({
    color: 0x525d6e,
    map: brushedMetalTex,
    metalness: 0.92,
    roughness: 0.26,
    clearcoat: 0.42,
    clearcoatRoughness: 0.22,
  });
  const darkGripMat = new THREE.MeshStandardMaterial({
    color: 0x161920,
    map: carbonGripTex,
    metalness: 0.12,
    roughness: 0.82,
  });
  const weatheredBrassMat = new THREE.MeshPhysicalMaterial({
    color: 0xb88635,
    metalness: 0.92,
    roughness: 0.26,
    clearcoat: 0.38,
  });
  const chamberMat = new THREE.MeshStandardMaterial({
    color: 0x07080b,
    metalness: 0.65,
    roughness: 0.55,
  });
  const opticGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.2,
    roughness: 0.05,
    metalness: 0.1,
    clearcoat: 1.0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const underArmorMat = new THREE.MeshStandardMaterial({
    color: 0x1d2129,
    map: carbonGripTex,
    metalness: 0.28,
    roughness: 0.72,
  });

  // Live glowing digital ammo LCD texture for side-mounted tactical counter
  const lcdCv = document.createElement('canvas');
  lcdCv.width = 128;
  lcdCv.height = 48;
  const lctx = lcdCv.getContext('2d')!;
  lctx.fillStyle = '#07121a';
  lctx.fillRect(0, 0, 128, 48);
  lctx.strokeStyle = '#38bdf8';
  lctx.lineWidth = 3;
  lctx.strokeRect(2, 2, 124, 44);
  lctx.fillStyle = '#7dd3fc';
  lctx.font = 'bold 26px monospace';
  lctx.textAlign = 'center';
  lctx.textBaseline = 'middle';
  lctx.fillText('DRG·88', 64, 25);
  const lcdTex = new THREE.CanvasTexture(lcdCv);
  lcdTex.needsUpdate = true;
  const lcdMat = new THREE.MeshBasicMaterial({ map: lcdTex });

  // Crisp starburst additive 3D Muzzle Flash (NO square box!)
  const flashTex = createMuzzleFlashTexture();
  const muzzleFlash = new THREE.Group();
  muzzleFlash.position.set(0, 0.025, -0.78);
  muzzleFlash.visible = false;
  const flashMat = new THREE.MeshBasicMaterial({
    map: flashTex,
    color: 0xffd166,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const flashDisc = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.46), flashMat);
  flashDisc.position.z = -0.02;
  const flashCrossA = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.26), flashMat);
  flashCrossA.rotation.y = Math.PI / 2;
  flashCrossA.position.z = -0.18;
  const flashCrossB = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.26), flashMat);
  flashCrossB.rotation.y = Math.PI / 2;
  flashCrossB.rotation.x = Math.PI / 2;
  flashCrossB.position.z = -0.18;
  muzzleFlash.add(flashDisc, flashCrossA, flashCrossB);
  weaponPivot.add(muzzleFlash);

  const muzzleLight = new THREE.PointLight(0xffb84d, 0, 12, 1.8);
  muzzleLight.position.set(0, 0.06, -0.95);
  weaponPivot.add(muzzleLight);

  let barrelCluster: THREE.Group | null = null;
  let flashTimer = 0;
  let currentArch: WeaponArch | null = null;
  let currentEl = -1;
  let currentCls = -1;

  const weaponBody = new THREE.Group();
  weaponPivot.add(weaponBody);

  const addArmoredGauntlet = (parent: THREE.Group, isLeft: boolean, classColor: number) => {
    // Dark tactical slate armor plate — zero pastel neon sleeve under key light!
    const gloveMat = new THREE.MeshStandardMaterial({
      color: 0x222730,
      metalness: 0.42,
      roughness: 0.72,
    });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(classColor).multiplyScalar(0.32),
      metalness: 0.58,
      roughness: 0.54,
    });
    const arm = new THREE.Group();

    if (isLeft) {
      // Sculpted cylindrical forearm entering from lower-left to cup angled foregrip
      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.046, 0.34, 12), underArmorMat);
      forearm.rotation.set(Math.PI / 2 - 0.16, 0, -0.22);
      forearm.position.set(-0.125, -0.125, -0.02);
      arm.add(forearm);

      const armorPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.052, 0.18, 8), gloveMat);
      armorPlate.rotation.set(Math.PI / 2 - 0.16, 0, -0.22);
      armorPlate.position.set(-0.115, -0.11, -0.06);
      arm.add(armorPlate);

      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.049, 0.028, 12), stripeMat);
      cuff.rotation.set(Math.PI / 2 - 0.16, 0, -0.22);
      cuff.position.set(-0.088, -0.088, -0.145);
      arm.add(cuff);

      // Palm & 4 articulated curled armored fingers wrapping under foregrip
      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), darkGripMat);
      palm.scale.set(1.05, 0.72, 1.3);
      palm.position.set(-0.055, -0.072, -0.185);
      arm.add(palm);

      for (let f = 0; f < 4; f++) {
        const finger = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.01, 0.048, 8), gloveMat);
        finger.rotation.z = -Math.PI / 2 + 0.35;
        finger.position.set(-0.02, -0.07 + f * 0.002, -0.215 + f * 0.022);
        arm.add(finger);
      }
      const thumb = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.011, 0.046, 8), darkGripMat);
      thumb.rotation.set(0.3, 0, 0.65);
      thumb.position.set(-0.055, -0.042, -0.175);
      arm.add(thumb);
    } else {
      // Sculpted right wrist & armored gauntlet gripping the pistol grip
      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.052, 0.34, 12), underArmorMat);
      forearm.rotation.set(Math.PI / 2 + 0.25, 0, 0.18);
      forearm.position.set(0.068, -0.155, 0.28);
      arm.add(forearm);

      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.051, 0.032, 12), weatheredBrassMat);
      cuff.rotation.set(Math.PI / 2 + 0.25, 0, 0.18);
      cuff.position.set(0.042, -0.118, 0.165);
      arm.add(cuff);

      const backhand = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), gloveMat);
      backhand.scale.set(0.92, 0.86, 1.25);
      backhand.position.set(0.028, -0.095, 0.125);
      arm.add(backhand);

      // Angled rubberized pistol grip
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.145, 8), darkGripMat);
      grip.rotation.x = 0.28;
      grip.position.set(0, -0.095, 0.12);
      arm.add(grip);
    }

    parent.add(arm);
  };

  const setWeaponVisual = (arch: WeaponArch, elementColor: number, classColor: number) => {
    if (currentArch === arch && currentEl === elementColor && currentCls === classColor) return;
    currentArch = arch;
    currentEl = elementColor;
    currentCls = classColor;
    barrelCluster = null;

    while (weaponBody.children.length > 0) {
      weaponBody.remove(weaponBody.children[0]);
    }

    const glowMat = new THREE.MeshBasicMaterial({ color: elementColor });
    const reticleMat = new THREE.MeshBasicMaterial({
      color: elementColor === 0xf4c44e ? 0xff4d4f : elementColor,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    // Armored dwarven hands
    addArmoredGauntlet(weaponBody, true, classColor);
    addArmoredGauntlet(weaponBody, false, classColor);

    // Sculpted beveled ExtrudeGeometry heavy tactical firearm receiver (REAL curved machined contours — ZERO bricks!)
    const rxLen = arch === 'sniper' || arch === 'railgun' ? 0.56 : arch === 'minigun' ? 0.5 : 0.44;
    const rxHalf = rxLen * 0.5;
    const receiverGeo = createBeveledProfile(
      [
        [-rxHalf - 0.04, -0.045],
        [rxHalf - 0.02, -0.042],
        [rxHalf + 0.04, -0.012],
        [rxHalf + 0.03, 0.036],
        [rxHalf - 0.06, 0.058],
        [-rxHalf + 0.04, 0.058],
        [-rxHalf - 0.06, 0.03],
      ],
      0.072,
      0.011,
      3,
    );
    const receiverMesh = new THREE.Mesh(receiverGeo, gunmetalMat);
    receiverMesh.position.set(0, 0.008, 0.02);
    weaponBody.add(receiverMesh);

    // Sculpted titanium upper slide / dust cover spine
    const slideGeo = createBeveledProfile(
      [
        [-rxHalf + 0.02, 0.0],
        [rxHalf - 0.05, 0.0],
        [rxHalf - 0.08, 0.024],
        [-rxHalf + 0.06, 0.024],
      ],
      0.046,
      0.008,
      3,
    );
    const slideMesh = new THREE.Mesh(slideGeo, brushedTitaniumMat);
    slideMesh.position.set(0, 0.048, 0.02);
    weaponBody.add(slideMesh);

    // Curved braided hydraulic power conduit cable sweeping along side of receiver (TubeGeometry!)
    const cableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.048, 0.012, 0.14),
      new THREE.Vector3(-0.062, -0.015, 0.0),
      new THREE.Vector3(-0.056, -0.008, -0.14),
      new THREE.Vector3(-0.042, 0.018, -0.24),
    ]);
    const cable = new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 16, 0.0055, 8, false), weatheredBrassMat);
    weaponBody.add(cable);

    // Right-side recessed ejection port & machined brass bolt carrier
    const port = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.026, 0.105), chamberMat);
    port.position.set(0.042, 0.032, -0.02);
    weaponBody.add(port);
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.052, 12), weatheredBrassMat);
    bolt.rotation.z = Math.PI / 2;
    bolt.position.set(0.054, 0.032, 0.04);
    weaponBody.add(bolt);

    // Contoured polymer cheek pads, brass pins & subtle elemental LED lines
    for (const side of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, rxLen * 0.42, 4, 8), darkGripMat);
      cheek.rotation.x = Math.PI / 2;
      cheek.position.set(side * 0.046, -0.012, -0.02);
      weaponBody.add(cheek);

      const led = new THREE.Mesh(new THREE.CapsuleGeometry(0.0032, rxLen * 0.34, 4, 6), glowMat);
      led.rotation.x = Math.PI / 2;
      led.position.set(side * 0.049, 0.012, -0.04);
      weaponBody.add(led);

      for (const zOff of [-0.14, 0.09]) {
        const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.012, 10), weatheredBrassMat);
        pin.rotation.z = Math.PI / 2;
        pin.position.set(side * 0.047, -0.022, zOff);
        weaponBody.add(pin);
      }
    }

    // Ergonomic sculpted angled foregrip (beveled carbon-fiber profile)
    const fgGeo = createBeveledProfile(
      [
        [-0.03, -0.05],
        [0.01, -0.055],
        [0.032, 0.02],
        [-0.028, 0.02],
      ],
      0.03,
      0.006,
      2,
    );
    const foregrip = new THREE.Mesh(fgGeo, darkGripMat);
    foregrip.position.set(0, -0.06, -0.19);
    weaponBody.add(foregrip);

    // Sleek beveled Picatinny rail teeth
    const railBase = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.01, 0.28), gunmetalMat);
    railBase.position.set(0, 0.072, 0.0);
    weaponBody.add(railBase);
    for (let i = 0; i < 8; i++) {
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.007, 0.015), brushedTitaniumMat);
      tooth.position.set(0, 0.079, -0.108 + i * 0.031);
      weaponBody.add(tooth);
    }

    // Rounded arched OPEN-FRAME Holographic Reflex Sight (ExtrudeGeometry arch — ZERO blocky cube hood!)
    const holo = new THREE.Group();
    holo.position.set(0, 0.082, 0.045);
    const hoodShape = new THREE.Shape();
    hoodShape.moveTo(-0.031, 0);
    hoodShape.lineTo(-0.031, 0.044);
    hoodShape.quadraticCurveTo(-0.031, 0.064, 0, 0.066);
    hoodShape.quadraticCurveTo(0.031, 0.064, 0.031, 0.044);
    hoodShape.lineTo(0.031, 0);
    hoodShape.lineTo(0.024, 0);
    hoodShape.lineTo(0.024, 0.042);
    hoodShape.quadraticCurveTo(0.024, 0.056, 0, 0.058);
    hoodShape.quadraticCurveTo(-0.024, 0.056, -0.024, 0.042);
    hoodShape.lineTo(-0.024, 0);
    hoodShape.closePath();
    const hoodGeo = new THREE.ExtrudeGeometry(hoodShape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.003,
      bevelSegments: 2,
      curveSegments: 12,
    });
    hoodGeo.translate(0, 0, -0.018);
    const hoodMesh = new THREE.Mesh(hoodGeo, gunmetalMat);
    holo.add(hoodMesh);
    const holoBase = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.014, 12), brushedTitaniumMat);
    holoBase.scale.set(1.1, 1, 1.45);
    holo.add(holoBase);

    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.027, 20), opticGlassMat);
    glass.position.set(0, 0.032, -0.005);
    holo.add(glass);
    const retRing = new THREE.Mesh(new THREE.RingGeometry(0.01, 0.0135, 22), reticleMat);
    retRing.position.set(0, 0.032, -0.004);
    const retDot = new THREE.Mesh(new THREE.CircleGeometry(0.0036, 12), reticleMat);
    retDot.position.set(0, 0.032, -0.003);
    holo.add(retRing, retDot);
    weaponBody.add(holo);

    // Sleek angled ammo telemetry LCD pod clearly facing the player's eye on the left receiver rail
    const hudGroup = new THREE.Group();
    hudGroup.position.set(-0.072, 0.068, 0.048);
    hudGroup.rotation.set(-0.18, -0.28, 0);
    const hudPod = new THREE.Mesh(
      createBeveledProfile(
        [
          [-0.008, -0.017],
          [0.008, -0.017],
          [0.008, 0.017],
          [-0.008, 0.017],
        ],
        0.072,
        0.004,
        2,
      ),
      gunmetalMat,
    );
    // createBeveledProfile already maps thickness->X (width), shape Y->Y (height), shape X->Z (thin depth)
    hudGroup.add(hudPod);
    const hudScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.064, 0.025), lcdMat);
    hudScreen.position.set(0, 0, 0.013);
    hudGroup.add(hudScreen);
    weaponBody.add(hudGroup);

    // Tactical PEQ laser sight box + crisp 3D aiming laser beam downrange
    const laserBox = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.024, 0.088), darkGripMat);
    laserBox.position.set(0.056, 0.028, -0.22);
    weaponBody.add(laserBox);
    const laserCap = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.012, 8), glowMat);
    laserCap.rotation.x = Math.PI / 2;
    laserCap.position.set(0.058, 0.028, -0.268);
    weaponBody.add(laserCap);

    const beamMat = new THREE.MeshBasicMaterial({
      color: elementColor === 0xf4c44e ? 0xef4444 : elementColor,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const laserBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0038, 12, 6), beamMat);
    laserBeam.rotation.x = Math.PI / 2;
    laserBeam.position.set(0.058, 0.028, -6.27);
    weaponBody.add(laserBeam);

    // Curved angled magazine & trigger guard underneath receiver
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.14, 0.068), darkGripMat);
    mag.rotation.x = 0.22;
    mag.position.set(0, -0.098, -0.02);
    weaponBody.add(mag);
    const magBase = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.018, 0.076), weatheredBrassMat);
    magBase.rotation.x = 0.22;
    magBase.position.set(0, -0.165, -0.006);
    weaponBody.add(magBase);
    const tGuard = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.005, 6, 12, Math.PI), gunmetalMat);
    tGuard.rotation.y = Math.PI / 2;
    tGuard.rotation.z = Math.PI;
    tGuard.position.set(0, -0.056, 0.068);
    weaponBody.add(tGuard);

    // Archetype-specific high-detail barrels & hardware
    if (arch === 'minigun') {
      const cluster = new THREE.Group();
      cluster.position.set(0, 0.016, -0.44);
      const bGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.56, 10);
      bGeo.rotateX(Math.PI / 2);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const barrel = new THREE.Mesh(bGeo, brushedTitaniumMat);
        barrel.position.set(Math.cos(a) * 0.044, Math.sin(a) * 0.044, 0);
        cluster.add(barrel);
      }
      for (const zClamp of [-0.22, -0.02]) {
        const clamp = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.032, 16), weatheredBrassMat);
        clamp.rotation.x = Math.PI / 2;
        clamp.position.z = zClamp;
        cluster.add(clamp);
      }
      weaponBody.add(cluster);
      barrelCluster = cluster;

      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.14, 16), weatheredBrassMat);
      drum.position.set(-0.11, -0.06, -0.02);
      drum.rotation.z = Math.PI / 2;
      weaponBody.add(drum);
      muzzleFlash.position.set(0, 0.016, -0.76);
    } else if (arch === 'flamer' || arch === 'cryo') {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.34, 14), glowMat);
      tank.rotation.x = Math.PI / 2;
      tank.position.set(-0.082, -0.055, -0.06);
      weaponBody.add(tank);
      for (const zBand of [-0.17, 0.05]) {
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.024, 14), weatheredBrassMat);
        band.rotation.x = Math.PI / 2;
        band.position.set(-0.082, -0.055, zBand);
        weaponBody.add(band);
      }
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.44, 12), brushedTitaniumMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(0, 0.018, -0.4);
      weaponBody.add(pipe);
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.038, 0.15, 12), weatheredBrassMat);
      nozzle.rotation.x = Math.PI / 2;
      nozzle.position.set(0, 0.018, -0.62);
      weaponBody.add(nozzle);
      muzzleFlash.position.set(0, 0.018, -0.74);
    } else if (arch === 'sniper' || arch === 'railgun') {
      const longB = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.72, 12), brushedTitaniumMat);
      longB.rotation.x = Math.PI / 2;
      longB.position.set(0, 0.02, -0.56);
      weaponBody.add(longB);
      const railGlow = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.012, 0.56), glowMat);
      railGlow.position.set(0, 0.042, -0.5);
      weaponBody.add(railGlow);
      const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.24, 14), gunmetalMat);
      scope.rotation.x = Math.PI / 2;
      scope.position.set(0, 0.115, 0.0);
      weaponBody.add(scope);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.025, 14), opticGlassMat);
      lens.position.set(0, 0.115, 0.121);
      weaponBody.add(lens);
      muzzleFlash.position.set(0, 0.02, -0.94);
    } else if (arch === 'launcher') {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.076, 0.58, 16), brushedTitaniumMat);
      tube.rotation.x = Math.PI / 2;
      tube.position.set(0, 0.026, -0.34);
      weaponBody.add(tube);
      const muzzleBand = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.084, 0.048, 16), weatheredBrassMat);
      muzzleBand.rotation.x = Math.PI / 2;
      muzzleBand.position.set(0, 0.026, -0.58);
      weaponBody.add(muzzleBand);
      muzzleFlash.position.set(0, 0.026, -0.68);
    } else if (arch === 'saw') {
      const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.016, 24), brushedTitaniumMat);
      blade.rotation.z = Math.PI / 2;
      blade.position.set(0, 0.02, -0.5);
      weaponBody.add(blade);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.032, 12), glowMat);
      core.rotation.z = Math.PI / 2;
      core.position.set(0, 0.02, -0.5);
      weaponBody.add(core);
      muzzleFlash.position.set(0, 0.02, -0.64);
    } else {
      // Heavy Tactical Shotgun / Auto-Rifle (Warthog Auto 210)
      const mainBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.48, 12), brushedTitaniumMat);
      mainBarrel.rotation.x = Math.PI / 2;
      mainBarrel.position.set(0, 0.026, -0.44);
      weaponBody.add(mainBarrel);

      // Tubular magazine underneath
      const underTube = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.018, 0.42, 10), gunmetalMat);
      underTube.rotation.x = Math.PI / 2;
      underTube.position.set(0, -0.018, -0.39);
      weaponBody.add(underTube);

      // Sculpted cylindrical heat shroud with 6 cooling collar rings
      const shroudTube = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.036, 0.3, 12), gunmetalMat);
      shroudTube.rotation.x = Math.PI / 2;
      shroudTube.position.set(0, 0.026, -0.31);
      weaponBody.add(shroudTube);

      for (let i = 0; i < 6; i++) {
        const ring = new THREE.Mesh(
          new THREE.CylinderGeometry(0.038, 0.038, 0.012, 12),
          i === 0 || i === 5 ? weatheredBrassMat : brushedTitaniumMat,
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.set(0, 0.026, -0.19 - i * 0.048);
        weaponBody.add(ring);
      }

      // Slotted tactical muzzle brake
      const brake = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.082, 8), weatheredBrassMat);
      brake.rotation.x = Math.PI / 2;
      brake.position.set(0, 0.026, -0.66);
      weaponBody.add(brake);

      const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.02, 10), chamberMat);
      bore.rotation.x = Math.PI / 2;
      bore.position.set(0, 0.026, -0.695);
      weaponBody.add(bore);

      muzzleFlash.position.set(0, 0.026, -0.73);
    }
  };

  setWeaponVisual('shotgun', 0xf4c44e, 0x2e8540);

  const triggerMuzzleFlash = (colorHex: number) => {
    flashTimer = 0.065;
    flashMat.color.setHex(colorHex);
    muzzleLight.color.setHex(colorHex);
    muzzleLight.intensity = 14;
    muzzleFlash.visible = true;
    muzzleFlash.rotation.z = Math.random() * Math.PI * 2;
    const sc = 0.78 + Math.random() * 0.42;
    muzzleFlash.scale.set(sc, sc, 0.85 + Math.random() * 0.45);
  };

  const updateFlash = (dt: number, recoil: number) => {
    if (flashTimer > 0) {
      flashTimer -= dt;
      if (flashTimer <= 0) {
        muzzleFlash.visible = false;
        muzzleLight.intensity = 0;
      }
    }
    if (barrelCluster && recoil > 0.05) {
      barrelCluster.rotation.z += dt * (12 + recoil * 28);
    }
  };

  return { group, weaponPivot, barrelCluster, muzzleFlash, muzzleLight, setWeaponVisual, triggerMuzzleFlash, updateFlash };
}

export function createSoftGlowParticleTexture(): THREE.CanvasTexture {
  const size = 64;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d')!;
  const cx = size / 2;
  const grad = ctx.createRadialGradient(cx, cx, 1, cx, cx, cx - 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.28, 'rgba(255,245,220,0.85)');
  grad.addColorStop(0.6, 'rgba(255,200,150,0.28)');
  grad.addColorStop(1, 'rgba(255,180,100,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(cv);
  tex.needsUpdate = true;
  return tex;
}

export function createCavernCeiling(
  rockMat: THREE.MeshStandardMaterial,
  crystalHex: number,
  radius: number,
): THREE.Group {
  const g = new THREE.Group();

  const domeR = radius + 14;
  const domeHeight = 14.8;
  const domeBaseY = 0.0;

  // Enclosed vaulted rocky basalt cavern ceiling low enough to feel monumental & readable in FPP
  const domeGeo = new THREE.SphereGeometry(domeR, 36, 18, 0, Math.PI * 2, 0, Math.PI * 0.54);
  const posAttr = domeGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const bump = 1 + 0.055 * Math.sin(x * 0.16 + z * 0.13) * Math.cos(z * 0.18 - x * 0.11);
    posAttr.setXYZ(i, x * bump, (y / domeR) * domeHeight + domeBaseY, z * bump);
  }
  domeGeo.computeVertexNormals();

  const domeMat = rockMat.clone();
  domeMat.side = THREE.BackSide;
  domeMat.roughness = 0.94;
  domeMat.color.setHex(0x4c4756);
  domeMat.emissive = new THREE.Color(crystalHex).multiplyScalar(0.09).add(new THREE.Color(0x1b1926));
  domeMat.emissiveIntensity = 0.85;
  const dome = new THREE.Mesh(domeGeo, domeMat);
  g.add(dome);

  // Exact height function so every stalactite root grows solidly OUT of the vaulted rock dome
  const roofHeightAt = (dist: number): number => {
    const u = Math.min(0.95, dist / domeR);
    return domeBaseY + Math.sqrt(Math.max(0.01, 1 - u * u)) * domeHeight;
  };

  // Smooth organically tapered hanging stalactites fused firmly into the rock roof (ZERO floating spinning-tops!)
  const count = 42;
  const stPts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.22, 0.55),
    new THREE.Vector2(0.68, 1.8),
    new THREE.Vector2(1.45, 3.2),
    new THREE.Vector2(2.65, 4.9),
    new THREE.Vector2(3.15, 5.4),
  ];
  const geo = new THREE.LatheGeometry(stPts, 14);
  geo.translate(0, -4.4, 0);
  const stMat = domeMat.clone();
  stMat.side = THREE.FrontSide;
  const inst = new THREE.InstancedMesh(geo, stMat, count);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + (i % 5) * 0.09;
    const ringFrac = 0.36 + ((i * 37) % 100) / 155;
    const dist = ringFrac * (radius + 4);
    const scaleY = 0.52 + (i % 4) * 0.2;
    const scaleXZ = 0.85 + ((i * 7) % 5) * 0.22;
    const ry = roofHeightAt(dist) + 1.45;
    dummy.position.set(Math.cos(a) * dist, ry, Math.sin(a) * dist);
    dummy.rotation.set((i % 3 - 1) * 0.03, a, (i % 2 - 0.5) * 0.03);
    dummy.scale.set(scaleXZ, scaleY, scaleXZ);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.computeBoundingSphere();
  g.add(inst);

  // Smooth GLSL Fresnel volumetric light shafts descending from the cavern roof (zero sharp cone lines!)
  const shaftMat = createVolumetricRayMaterial(crystalHex, 0.14);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.35;
    const dist = 12 + (i % 2) * 8.5;
    const ry = roofHeightAt(dist);
    const ray = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 4.4, ry + 1.2, 20, 1, true), shaftMat);
    ray.position.set(Math.cos(a) * dist, ry * 0.5, Math.sin(a) * dist);
    ray.rotation.z = Math.cos(a) * 0.14;
    ray.rotation.x = Math.sin(a) * 0.14;
    g.add(ray);
    if (i % 2 === 0) {
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: createSoftGlowParticleTexture(),
          color: crystalHex,
          transparent: true,
          opacity: 0.26,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      glow.position.set(Math.cos(a) * dist, ry - 0.4, Math.sin(a) * dist);
      glow.scale.set(4.5, 4.5, 1);
      g.add(glow);
    }
  }

  return g;
}

/**
 * Dense industrial dwarven cavern architecture & environmental storytelling props
 * giving unmistakable 3D parallax, scale, and horizon relief in FPP.
 */
export function createIndustrialCavernSet(
  radius: number,
  rockMat: THREE.MeshStandardMaterial,
  accentHex: number,
): THREE.Group {
  const g = new THREE.Group();

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x353b47,
    metalness: 0.78,
    roughness: 0.44,
  });
  const shinyRailMat = new THREE.MeshStandardMaterial({
    color: 0x7b8494,
    metalness: 0.9,
    roughness: 0.24,
  });
  const rustMat = new THREE.MeshStandardMaterial({
    color: 0x5c4234,
    metalness: 0.46,
    roughness: 0.72,
  });
  const hazardMat = new THREE.MeshStandardMaterial({
    color: 0xd49a2a,
    metalness: 0.35,
    roughness: 0.5,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x2a1f16,
    metalness: 0.06,
    roughness: 0.92,
  });
  const ballastMat = new THREE.MeshStandardMaterial({
    color: 0x26242c,
    metalness: 0.05,
    roughness: 0.96,
  });
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xffcf6e });
  const lampHaloMat = new THREE.SpriteMaterial({
    map: createSoftGlowParticleTexture(),
    color: 0xffaa44,
    transparent: true,
    opacity: 0.44,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const lightConeMat = createVolumetricRayMaterial(0xffbb55, 0.16);
  const accentGlowMat = new THREE.MeshBasicMaterial({ color: accentHex });

  // 1) Flush Grounded Heavy-Steel Drop-Pod Docking Collar Plates hugging the circular sanctum rim (zero floating planks!)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const clamp = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.09, 0.86), steelMat);
    plate.position.set(0, 0.045, 3.62);
    clamp.add(plate);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.025, 0.22), hazardMat);
    stripe.position.set(0, 0.095, 3.86);
    clamp.add(stripe);
    clamp.rotation.y = a;
    g.add(clamp);
  }

  // 2) 4 Continuous Mining Rail Tracks anchored on gravel ballast running from the landing deck straight into the 4 Gothic Archways
  const tieGeo = new THREE.BoxGeometry(1.72, 0.055, 0.24);
  const startR = 3.2;
  const endR = radius + 2.8;
  const railLen = endR - startR;
  const railGeo = new THREE.BoxGeometry(0.11, 0.095, railLen);
  const ballastGeo = new THREE.BoxGeometry(2.15, 0.028, railLen);
  for (let i = 0; i < 4; i++) {
    const track = new THREE.Group();
    track.rotation.y = (i / 4) * Math.PI * 2;
    const ballast = new THREE.Mesh(ballastGeo, ballastMat);
    ballast.position.set(0, 0.014, startR + railLen * 0.5);
    track.add(ballast);

    const railL = new THREE.Mesh(railGeo, shinyRailMat);
    railL.position.set(-0.56, 0.068, startR + railLen * 0.5);
    const railR = new THREE.Mesh(railGeo, shinyRailMat);
    railR.position.set(0.56, 0.068, startR + railLen * 0.5);
    track.add(railL, railR);

    const tieCount = 22;
    const ties = new THREE.InstancedMesh(tieGeo, woodMat, tieCount);
    const dummy = new THREE.Object3D();
    for (let t = 0; t < tieCount; t++) {
      dummy.position.set(0, 0.032, startR + 0.6 + t * ((railLen - 1.2) / tieCount));
      dummy.updateMatrix();
      ties.setMatrixAt(t, dummy.matrix);
    }
    ties.instanceMatrix.needsUpdate = true;
    track.add(ties);
    g.add(track);
  }

  // 3) Monumental Forged-Steel Arched Rib Trusses spanning visibly across the lowered vaulted cavern + hanging amber floodlights
  const archSpan = radius + 2.5;
  for (let i = 0; i < 2; i++) {
    const ribGroup = new THREE.Group();
    ribGroup.rotation.y = (i * Math.PI) / 2 + Math.PI / 4;
    const ribR = archSpan * 0.92;
    const yScale = 0.42;
    const rib = new THREE.Mesh(new THREE.TorusGeometry(ribR, 0.56, 6, 30, Math.PI), steelMat);
    rib.scale.set(1.0, yScale, 1.0);
    rib.position.y = 0.2;
    ribGroup.add(rib);

    // Lower rust chord girder for true industrial bridge truss silhouette
    const innerRib = new THREE.Mesh(new THREE.TorusGeometry(ribR - 1.35, 0.24, 6, 30, Math.PI), rustMat);
    innerRib.scale.set(1.0, yScale, 1.0);
    innerRib.position.y = 0.2;
    ribGroup.add(innerRib);

    // Diagonal truss cross-braces between upper & lower chords
    const braceGeo = new THREE.BoxGeometry(0.14, 1.2, 0.14);
    for (let b = 1; b < 11; b++) {
      const ang = (b / 11) * Math.PI;
      const br = new THREE.Mesh(braceGeo, steelMat);
      br.position.set(
        Math.cos(ang) * (ribR - 0.68),
        Math.sin(ang) * (ribR - 0.68) * yScale + 0.2,
        0,
      );
      br.rotation.z = ang - Math.PI / 2 + (b % 2 === 0 ? 0.45 : -0.45);
      ribGroup.add(br);
    }

    // 3 prominent low-hanging industrial amber cage lamps with volumetric light cones
    for (const frac of [0.28, 0.5, 0.72]) {
      const ang = frac * Math.PI;
      const lx = Math.cos(ang) * (ribR - 1.35);
      const ly = Math.sin(ang) * (ribR - 1.35) * yScale + 0.2;
      const chainLen = 2.6;
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, chainLen, 6), steelMat);
      chain.position.set(lx, ly - chainLen * 0.5, 0);
      ribGroup.add(chain);

      const hood = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.42, 8, 1, true), steelMat);
      hood.position.set(lx, ly - chainLen, 0);
      ribGroup.add(hood);

      const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), lampGlowMat);
      bulb.position.set(lx, ly - chainLen - 0.18, 0);
      ribGroup.add(bulb);

      const halo = new THREE.Sprite(lampHaloMat);
      halo.position.set(lx, ly - chainLen - 0.18, 0);
      halo.scale.set(5.4, 5.4, 1);
      ribGroup.add(halo);

      const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 3.8, 8.2, 12, 1, true), lightConeMat);
      cone.position.set(lx, ly - chainLen - 4.2, 0);
      ribGroup.add(cone);
    }
    g.add(ribGroup);
  }

  // 4) Perimeter Industrial Mining Props (crates, pressurized tanks, floodlight tripods)
  const createCrate = (sc = 1): THREE.Group => {
    const cg = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.15 * sc, 0.82 * sc, 0.92 * sc), rustMat);
    box.position.y = 0.41 * sc;
    cg.add(box);
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.2 * sc, 0.14 * sc, 0.96 * sc), hazardMat);
    band.position.y = 0.68 * sc;
    cg.add(band);
    const latch = new THREE.Mesh(new THREE.BoxGeometry(0.24 * sc, 0.2 * sc, 0.1 * sc), steelMat);
    latch.position.set(0, 0.55 * sc, 0.46 * sc);
    cg.add(latch);
    return cg;
  };

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.32;
    const dist = radius - 1.6;
    const cluster = new THREE.Group();
    cluster.position.set(Math.cos(a) * dist, 0, Math.sin(a) * dist);
    cluster.rotation.y = -a + Math.PI / 2;

    const c1 = createCrate(1.0);
    cluster.add(c1);
    const c2 = createCrate(0.72);
    c2.position.set(0.95, 0, -0.2);
    c2.rotation.y = 0.4;
    cluster.add(c2);

    if (i % 2 === 0) {
      for (const tx of [-0.95, -1.35]) {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.35, 10), steelMat);
        tank.position.set(tx, 0.68, 0.15);
        cluster.add(tank);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 10), accentGlowMat);
        cap.position.set(tx, 1.18, 0.15);
        cluster.add(cap);
      }
    } else {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 3.2, 6), steelMat);
      pole.position.set(-1.1, 1.6, 0.1);
      cluster.add(pole);
      const lampHead = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.38, 0.24), steelMat);
      lampHead.position.set(-1.1, 3.15, 0.22);
      lampHead.rotation.x = 0.28;
      cluster.add(lampHead);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.26), lampGlowMat);
      face.position.set(-1.1, 3.13, 0.35);
      face.rotation.x = 0.28;
      cluster.add(face);
      const fHalo = new THREE.Sprite(lampHaloMat);
      fHalo.position.set(-1.1, 3.12, 0.45);
      fHalo.scale.set(4.5, 4.5, 1);
      cluster.add(fHalo);
    }
    g.add(cluster);
  }

  // 5) Rounded High-Segment Sculpted 3D Scree Boulders (NO sharp dodecahedra!)
  const screeCount = 112;
  const screeGeo = createOrganicRockGeo(0.46, 2, 17.3, 0.28, true, 0.56);
  const screeMat = rockMat.clone();
  screeMat.color.setHex(0x524c5c);
  const screeInst = new THREE.InstancedMesh(screeGeo, screeMat, screeCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < screeCount; i++) {
    const a = i * 2.39996;
    const r = 5.4 + Math.sqrt((i + 1) / screeCount) * (radius - 3.6);
    const sx = 0.48 + ((i * 13) % 7) * 0.18;
    const sy = 0.45 + ((i * 7) % 5) * 0.16;
    const sz = 0.48 + ((i * 17) % 6) * 0.18;
    dummy.position.set(Math.cos(a) * r, sy * 0.12, Math.sin(a) * r);
    dummy.rotation.set(0, a, (i % 3 - 1) * 0.08);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    screeInst.setMatrixAt(i, dummy.matrix);
  }
  screeInst.instanceMatrix.needsUpdate = true;
  screeInst.computeBoundingSphere();
  g.add(screeInst);

  // 6) Smooth Sculpted Layered Outer Cliff Amphitheater Walls
  const wallCount = 26;
  const wallGeo = createOrganicRockGeo(6.4, 3, 4.9, 0.3, false, 1.35);
  const wallMat = rockMat.clone();
  wallMat.color.setHex(0x3a3644);
  const wallInst = new THREE.InstancedMesh(wallGeo, wallMat, wallCount);
  for (let i = 0; i < wallCount; i++) {
    const a = (i / wallCount) * Math.PI * 2 + 0.08;
    const dist = radius + 8.5 + (i % 3) * 2.8;
    const sy = 0.95 + ((i * 11) % 7) * 0.24;
    const sx = 1.25 + ((i * 5) % 4) * 0.25;
    dummy.position.set(Math.cos(a) * dist, sy * 3.8, Math.sin(a) * dist);
    dummy.rotation.set((i % 3 - 1) * 0.12, a + (i % 5) * 0.35, (i % 2 - 0.5) * 0.08);
    dummy.scale.set(sx, sy, 0.95 + (i % 3) * 0.2);
    dummy.updateMatrix();
    wallInst.setMatrixAt(i, dummy.matrix);
  }
  wallInst.instanceMatrix.needsUpdate = true;
  wallInst.computeBoundingSphere();
  g.add(wallInst);

  // 7) Curved Industrial Steel Piping / Conduit Arteries arcing up cavern walls (TubeGeometry!)
  const pipeMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b424f,
    metalness: 0.88,
    roughness: 0.32,
    clearcoat: 0.35,
  });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const pipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * (radius + 2.5), -0.5, Math.sin(a) * (radius + 2.5)),
      new THREE.Vector3(Math.cos(a) * (radius - 0.5), 4.5, Math.sin(a) * (radius - 0.5)),
      new THREE.Vector3(Math.cos(a + 0.22) * (radius - 5.5), 9.6, Math.sin(a + 0.22) * (radius - 5.5)),
      new THREE.Vector3(Math.cos(a + 0.45) * (radius - 13.0), 12.2, Math.sin(a + 0.45) * (radius - 13.0)),
    ]);
    const pipe = new THREE.Mesh(new THREE.TubeGeometry(pipeCurve, 22, 0.28, 10, false), pipeMat);
    g.add(pipe);
  }

  // 8) Soft Low-Lying Volumetric Mist Planes hugging damp basalt floor for cinematic Unreal depth
  const mistTex = createVolumetricMistTexture();
  const mistMat = new THREE.MeshBasicMaterial({
    map: mistTex,
    color: accentHex,
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.25;
    const r = 10 + (i % 2) * 8.5;
    const mist = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), mistMat);
    mist.rotation.x = -Math.PI / 2;
    mist.position.set(Math.cos(a) * r, 0.28 + (i % 3) * 0.16, Math.sin(a) * r);
    g.add(mist);
  }

  return g;
}


