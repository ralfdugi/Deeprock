import * as THREE from 'three';
import type { BiomeDef } from './types';

function noise3(x: number, y: number, z: number, seed: number): number {
  const s = seed * 1.73;
  const n1 = Math.sin(x * 0.9 + s) * Math.cos(y * 0.85 - s * 0.6) * Math.sin(z * 0.92 + s * 0.4);
  const n2 = Math.sin(x * 2.15 + z * 1.4 - s) * Math.cos(y * 2.4 + x * 0.8) * 0.5;
  const n3 = Math.cos(z * 3.9 - x * 2.8 + y * 3.1 + s * 1.3) * 0.25;
  return (n1 + n2 + n3) / 1.75;
}

/** Shared analytical terrain height so trees, grass, rocks, ore veins & FPP eye height sit flush on ground */
export function getOutdoorTerrainHeight(x: number, z: number, arenaRadius: number): number {
  const dist = Math.hypot(x, z);
  const innerFlat = THREE.MathUtils.smoothstep(dist, 7.5, arenaRadius - 3.0);
  const ridgeRise = THREE.MathUtils.smoothstep(dist, arenaRadius - 1.5, arenaRadius + 24.0);
  const farMountain = THREE.MathUtils.smoothstep(dist, arenaRadius + 28.0, arenaRadius + 92.0);

  const micro =
    (Math.sin(x * 0.16) * Math.cos(z * 0.18) * 0.12 +
      noise3(x * 0.11, 0, z * 0.11, 4.2) * 0.16) *
    innerFlat *
    (1 - ridgeRise * 0.4);

  const bermNoise = 0.55 + 0.45 * noise3(x * 0.055, 0.2, z * 0.055, 3.1);
  const berm = Math.pow(ridgeRise, 1.25) * (5.2 + bermNoise * 6.8);

  const mNoise =
    0.55 +
    0.45 * Math.abs(noise3(x * 0.025, 0.6, z * 0.025, 8.7)) +
    0.2 * noise3(x * 0.06, 0.1, z * 0.06, 12.4);
  const mountains = Math.pow(farMountain, 1.35) * (14 + mNoise * 22);

  return micro + berm + mountains;
}

/** Expansive sunlit rolling terrain mesh with natural grass / dirt / gravel / cliff vertex blending */
export function createOutdoorTerrainGeometry(
  arenaRadius: number,
  biomeId: BiomeDef['id'],
): THREE.BufferGeometry {
  const size = (arenaRadius + 96) * 2;
  const segs = 104;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  const grassLow =
    biomeId === 'glacial'
      ? new THREE.Color(0xd2e3ee)
      : biomeId === 'magma'
        ? new THREE.Color(0x523c33)
        : biomeId === 'radioactive'
          ? new THREE.Color(0x636b42)
          : new THREE.Color(0x5c723f);

  const grassLush =
    biomeId === 'glacial'
      ? new THREE.Color(0xeef6fb)
      : biomeId === 'magma'
        ? new THREE.Color(0x704e3d)
        : biomeId === 'radioactive'
          ? new THREE.Color(0x7a7d4a)
          : new THREE.Color(0x76874a);

  const dirtColor =
    biomeId === 'glacial'
      ? new THREE.Color(0x647888)
      : biomeId === 'magma'
        ? new THREE.Color(0x3a2d27)
        : biomeId === 'radioactive'
          ? new THREE.Color(0x594e3a)
          : new THREE.Color(0x6b5640);

  const ridgeRock =
    biomeId === 'glacial'
      ? new THREE.Color(0x516070)
      : biomeId === 'magma'
        ? new THREE.Color(0x2e2624)
        : new THREE.Color(0x5c574d);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getOutdoorTerrainHeight(x, z, arenaRadius);
    pos.setY(i, y);

    const dist = Math.hypot(x, z);
    const slope =
      Math.abs(getOutdoorTerrainHeight(x + 1.5, z, arenaRadius) - getOutdoorTerrainHeight(x - 1.5, z, arenaRadius)) +
      Math.abs(getOutdoorTerrainHeight(x, z + 1.5, arenaRadius) - getOutdoorTerrainHeight(x, z - 1.5, arenaRadius));
    const patch = 0.5 + 0.5 * noise3(x * 0.08, y * 0.06, z * 0.08, 6.3);
    c.copy(grassLow).lerp(grassLush, patch);

    const dirtFactor = THREE.MathUtils.clamp(
      (slope - 0.55) * 0.65 + (patch > 0.64 && dist < arenaRadius + 10 ? 0.42 : 0),
      0,
      0.88,
    );
    c.lerp(dirtColor, dirtFactor);

    const rockFactor = THREE.MathUtils.clamp((y - 9.0) * 0.055 + (slope - 1.6) * 0.35, 0, 0.85);
    c.lerp(ridgeRock, rockFactor);

    const ao = THREE.MathUtils.clamp(0.86 + noise3(x * 0.14, 0, z * 0.14, 9.1) * 0.14, 0.72, 1.04);
    c.multiplyScalar(ao);

    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Sunlit outdoor sky dome shader with atmospheric scattering, golden solar disc, and cumulus cloud streaks */
export function createOutdoorSkyDome(biomeId: BiomeDef['id']): THREE.Mesh {
  const palette =
    biomeId === 'glacial'
      ? { zenith: 0x4d88ba, horizon: 0xd9ebf5, ground: 0x8ea9ba, sun: 0xfff8e6, cloud: 0xf4f9fc }
      : biomeId === 'magma'
        ? { zenith: 0x463a42, horizon: 0xd8935d, ground: 0x5c3c2e, sun: 0xffd18c, cloud: 0x6b5650 }
        : biomeId === 'radioactive'
          ? { zenith: 0x5c756b, horizon: 0xc9d4b4, ground: 0x5f644d, sun: 0xfff1c2, cloud: 0xd5dac8 }
          : { zenith: 0x548bbd, horizon: 0xdde7ec, ground: 0x697055, sun: 0xfff2cf, cloud: 0xeaf0f2 };

  const sunDir = new THREE.Vector3(0.46, 0.34, -0.82).normalize();
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uZenith: { value: new THREE.Color(palette.zenith) },
      uHorizon: { value: new THREE.Color(palette.horizon) },
      uGround: { value: new THREE.Color(palette.ground) },
      uSunColor: { value: new THREE.Color(palette.sun) },
      uCloudColor: { value: new THREE.Color(palette.cloud) },
      uSunDir: { value: sunDir },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uGround;
      uniform vec3 uSunColor;
      uniform vec3 uCloudColor;
      uniform vec3 uSunDir;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * vnoise(p);
          p *= 2.05;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = dir.y;
        vec3 sky = h >= 0.0
          ? mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.58))
          : mix(uHorizon, uGround, pow(clamp(-h * 2.4, 0.0, 1.0), 0.8));

        if (h > 0.02) {
          vec2 cuv = dir.xz / (h + 0.24) * 1.4;
          float c = fbm(cuv + vec2(1.7, -0.8));
          float cloudMask = smoothstep(0.45, 0.78, c) * smoothstep(0.02, 0.18, h) * smoothstep(0.95, 0.35, h);
          float cLit = 0.72 + 0.28 * max(0.0, dot(dir, uSunDir));
          sky = mix(sky, uCloudColor * cLit, cloudMask * 0.62);
        }

        float sunAmt = max(dot(dir, uSunDir), 0.0);
        sky += uSunColor * pow(sunAmt, 14.0) * 0.42;
        sky += uSunColor * pow(sunAmt, 240.0) * 1.4;
        float horizonGlow = exp(-abs(h) * 6.5) * (0.24 + 0.22 * pow(sunAmt, 2.0));
        sky = mix(sky, uSunColor * 0.92, clamp(horizonGlow * 0.3, 0.0, 0.38));

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });

  const dome = new THREE.Mesh(new THREE.SphereGeometry(220, 28, 18), mat);
  dome.renderOrder = -10;
  return dome;
}

/** Bright sunlit outdoor HDR environment map for crisp metallic gunmetal, rails & holographic glass */
export function createOutdoorEnvMap(
  renderer: THREE.WebGLRenderer,
  biomeId: BiomeDef['id'],
): THREE.WebGLRenderTarget {
  const envScene = new THREE.Scene();
  const topHex =
    biomeId === 'glacial' ? 0x7cb8e6 : biomeId === 'magma' ? 0x7d5d52 : biomeId === 'radioactive' ? 0x7fa089 : 0x6ea6d8;
  const horHex =
    biomeId === 'glacial' ? 0xddeef8 : biomeId === 'magma' ? 0xe6a167 : biomeId === 'radioactive' ? 0xd4deb8 : 0xe4eef2;
  const gndHex =
    biomeId === 'glacial' ? 0x7892a4 : biomeId === 'magma' ? 0x4b3528 : biomeId === 'radioactive' ? 0x4b5239 : 0x525a3a;
  const sunHex = biomeId === 'magma' ? 0xffd08a : 0xfff3d4;

  envScene.background = new THREE.Color(horHex);

  const upper = new THREE.Mesh(
    new THREE.SphereGeometry(18, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
    new THREE.MeshBasicMaterial({ color: topHex, side: THREE.BackSide }),
  );
  envScene.add(upper);

  const lower = new THREE.Mesh(
    new THREE.SphereGeometry(18, 24, 12, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52),
    new THREE.MeshBasicMaterial({ color: gndHex, side: THREE.BackSide }),
  );
  envScene.add(lower);

  const sunCard = new THREE.Mesh(
    new THREE.CircleGeometry(3.8, 20),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(sunHex).multiplyScalar(3.2), side: THREE.DoubleSide }),
  );
  sunCard.position.set(8, 7.5, -13);
  sunCard.lookAt(0, 0, 0);
  envScene.add(sunCard);

  const fillBand = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 4.5),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(horHex).multiplyScalar(1.2), side: THREE.DoubleSide }),
  );
  fillBand.position.set(-10, 4.5, 10);
  fillBand.lookAt(0, 0, 0);
  envScene.add(fillBand);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();

  envScene.traverse(obj => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (obj.material instanceof THREE.Material) obj.material.dispose();
    }
  });
  return rt;
}

/** Crisp alpha-cutout broadleaf foliage cluster texture for branching trees */
export function createLeafCanopyTexture(biomeId: BiomeDef['id']): THREE.CanvasTexture {
  const size = 256;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const base =
    biomeId === 'glacial'
      ? ['#2d4d4c', '#3c6662', '#527f7a', '#d7e9f2']
      : biomeId === 'magma'
        ? ['#3b3329', '#574232', '#6e4e35', '#875f3d']
        : biomeId === 'radioactive'
          ? ['#3f4d2d', '#586939', '#738246', '#949e56']
          : ['#2e4626', '#466432', '#627d3b', '#87964a'];

  ctx.strokeStyle = '#33291f';
  ctx.lineWidth = 4;
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI * 0.85 + (i / 5) * Math.PI * 0.7;
    ctx.beginPath();
    ctx.moveTo(size * 0.5, size * 0.78);
    ctx.lineTo(size * 0.5 + Math.cos(a) * 78, size * 0.52 + Math.sin(a) * 72);
    ctx.stroke();
  }

  for (let i = 0; i < 95; i++) {
    const ang = (i * 2.39996) % (Math.PI * 2);
    const rad = Math.sqrt(i / 95) * 92;
    const lx = size * 0.5 + Math.cos(ang) * rad;
    const ly = size * 0.48 + Math.sin(ang) * rad * 0.86;
    const rw = 16 + (i % 4) * 5;
    const rh = 7 + (i % 3) * 3;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(ang + ((i % 7) - 3) * 0.25);
    ctx.fillStyle = base[Math.min(base.length - 1, Math.floor((1 - ly / size) * base.length + (i % 2) * 0.45))];
    ctx.beginPath();
    ctx.ellipse(0, 0, rw, rh, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Crisp radiating dry-gold & olive meadow grass tuft texture (alphaTest cutout) */
export function createGrassTuftTexture(biomeId: BiomeDef['id']): THREE.CanvasTexture {
  const size = 256;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const palettes =
    biomeId === 'glacial'
      ? ['#6a7d84', '#8ea0a6', '#c5d7e0']
      : biomeId === 'magma'
        ? ['#4b392e', '#694e3a', '#8f6b4b']
        : ['#495d2d', '#6f7b3b', '#b59d58'];

  for (let i = 0; i < 42; i++) {
    const bx = size * 0.14 + (i / 41) * size * 0.72 + Math.sin(i * 4.1) * 8;
    const h = 72 + ((i * 37) % 135);
    const sway = Math.sin(i * 2.7) * 44;
    const grad = ctx.createLinearGradient(bx, size, bx + sway, size - h);
    grad.addColorStop(0, '#2b331d');
    grad.addColorStop(0.45, palettes[i % palettes.length]);
    grad.addColorStop(1, palettes[palettes.length - 1]);

    ctx.strokeStyle = grad;
    ctx.lineWidth = 4.5 + (i % 3) * 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx, size);
    ctx.quadraticCurveTo(bx + sway * 0.35, size - h * 0.55, bx + sway, size - h);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Soft layered billowing battlefield smoke cloud texture */
export function createSmokePlumeTexture(): THREE.CanvasTexture {
  const size = 256;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const puffs = [
    [128, 134, 86, 0.42],
    [88, 122, 62, 0.32],
    [168, 128, 66, 0.34],
    [122, 86, 68, 0.36],
    [102, 162, 58, 0.25],
    [156, 164, 54, 0.24],
  ];
  for (const [cx, cy, r, a] of puffs) {
    const g = ctx.createRadialGradient(cx, cy - r * 0.16, r * 0.08, cx, cy, r);
    g.addColorStop(0, `rgba(218, 214, 208, ${a})`);
    g.addColorStop(0.55, `rgba(116, 118, 124, ${a * 0.72})`);
    g.addColorStop(1, 'rgba(65, 68, 76, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface SmokePlumeHandle {
  sprite: THREE.Sprite;
  baseY: number;
  baseX: number;
  baseZ: number;
  phase: number;
  speed: number;
  scaleBase: number;
}

/** Towering distant billowing smoke columns behind the ridges */
export function createHorizonSmokePlumes(
  arenaRadius: number,
  biomeId: BiomeDef['id'],
): { group: THREE.Group; handles: SmokePlumeHandle[] } {
  const group = new THREE.Group();
  const handles: SmokePlumeHandle[] = [];
  const tex = createSmokePlumeTexture();

  const tintHex =
    biomeId === 'magma' ? 0x6a554c : biomeId === 'glacial' ? 0xcfdce6 : biomeId === 'radioactive' ? 0x87917a : 0x8e9296;

  const bankAngles = [-0.55, -0.18, 0.42, 2.35];
  bankAngles.forEach((baseAngle, bIdx) => {
    const dist = arenaRadius + 46 + (bIdx % 2) * 18;
    const cx = Math.cos(baseAngle - Math.PI / 2) * dist;
    const cz = Math.sin(baseAngle - Math.PI / 2) * dist;
    const groundY = getOutdoorTerrainHeight(cx, cz, arenaRadius);

    for (let i = 0; i < 6; i++) {
      const mat = new THREE.SpriteMaterial({
        map: tex,
        color: i >= 3 ? new THREE.Color(tintHex).lerp(new THREE.Color(0xe6e0d4), 0.35) : tintHex,
        transparent: true,
        opacity: 0.48 - i * 0.045,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      const sx = cx + Math.sin(i * 3.1 + bIdx) * 8;
      const sy = groundY + 7 + i * 7.5;
      const sz = cz + Math.cos(i * 2.4 + bIdx) * 7;
      const sc = 24 + i * 7.2 + bIdx * 1.8;
      sprite.position.set(sx, sy, sz);
      sprite.scale.set(sc * 1.25, sc, 1);
      group.add(sprite);
      handles.push({
        sprite,
        baseX: sx,
        baseY: sy,
        baseZ: sz,
        phase: bIdx * 1.7 + i * 0.9,
        speed: 0.28 + (i % 3) * 0.08,
        scaleBase: sc,
      });
    }
  });

  return { group, handles };
}

/**
 * High-performance branching trees + swaying grass tufts:
 * Uses InstancedMesh for ALL tree trunks/branches AND ALL leaf canopy cards
 * (only 3 total draw calls for the entire forest + meadow instead of 500+!).
 */
export function createOutdoorFoliageSet(
  arenaRadius: number,
  biomeId: BiomeDef['id'],
): { group: THREE.Group; grassMesh: THREE.InstancedMesh } {
  const group = new THREE.Group();
  const leafTex = createLeafCanopyTexture(biomeId);
  const grassTex = createGrassTuftTexture(biomeId);

  const barkMat = new THREE.MeshStandardMaterial({
    color: biomeId === 'glacial' ? 0x3b3532 : 0x453528,
    roughness: 0.95,
    metalness: 0.02,
  });

  const leafMat = new THREE.MeshStandardMaterial({
    map: leafTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.84,
    metalness: 0.01,
  });

  const treeCount = 28;
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.42, 6.2, 7);
  trunkGeo.translate(0, 3.0, 0);
  const branchGeo = new THREE.CylinderGeometry(0.08, 0.19, 3.4, 6);
  branchGeo.translate(0, 1.7, 0);
  const leafCardGeo = new THREE.PlaneGeometry(4.5, 3.9);

  const trunkInst = new THREE.InstancedMesh(trunkGeo, barkMat, treeCount);
  const branchInst = new THREE.InstancedMesh(branchGeo, barkMat, treeCount * 3);
  const leafInst = new THREE.InstancedMesh(leafCardGeo, leafMat, treeCount * 10);

  const dummy = new THREE.Object3D();
  const leafColor = new THREE.Color();
  let bIdx = 0;
  let lIdx = 0;

  for (let i = 0; i < treeCount; i++) {
    const a = (i / treeCount) * Math.PI * 2 + Math.sin(i * 4.7) * 0.08;
    const dist = arenaRadius + 7.5 + (i % 4) * 10.5;
    const tx = Math.cos(a) * dist;
    const tz = Math.sin(a) * dist;
    const ty = getOutdoorTerrainHeight(tx, tz, arenaRadius);
    const sc = 0.98 + ((i * 19) % 10) * 0.11;

    // Trunk
    dummy.position.set(tx, ty - 0.3, tz);
    dummy.rotation.set(Math.sin(i * 2.1) * 0.05, i * 1.4, Math.cos(i * 1.7) * 0.05);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    // 3 forked branches + canopy cards
    for (let b = 0; b < 3; b++) {
      const ba = (b / 3) * Math.PI * 2 + i * 0.7;
      dummy.position.set(tx, ty + (3.6 + b * 0.45) * sc, tz);
      dummy.rotation.set(Math.sin(ba) * 0.62, ba, -Math.cos(ba) * 0.62);
      dummy.scale.setScalar(sc * (0.9 + (b % 2) * 0.18));
      dummy.updateMatrix();
      branchInst.setMatrixAt(bIdx++, dummy.matrix);

      // 2 crossed angled leaf clusters per branch tip
      const tipX = tx + Math.cos(ba) * 2.1 * sc;
      const tipZ = tz + Math.sin(ba) * 2.1 * sc;
      const tipY = ty + (5.9 + b * 0.55) * sc;
      for (let c = 0; c < 2; c++) {
        dummy.position.set(tipX, tipY + c * 0.55 * sc, tipZ);
        dummy.rotation.set((c - 0.5) * 0.45, ba + c * 1.25, ((b % 2) - 0.5) * 0.25);
        dummy.scale.setScalar(sc * (0.95 + c * 0.22));
        dummy.updateMatrix();
        leafInst.setMatrixAt(lIdx, dummy.matrix);
        const shade = 0.84 + ((i + b + c) % 5) * 0.06;
        leafColor.setRGB(shade * 1.02, shade * 1.04, shade * 0.92);
        leafInst.setColorAt(lIdx, leafColor);
        lIdx++;
      }
    }

    // 4 dense upper crown leaf cards per tree
    for (let c = 0; c < 4; c++) {
      const ca = (c / 4) * Math.PI + i * 0.4;
      dummy.position.set(tx + Math.cos(ca) * 0.55 * sc, ty + (7.2 + (c % 2) * 0.7) * sc, tz + Math.sin(ca) * 0.55 * sc);
      dummy.rotation.set(c === 0 ? 0.55 : -0.32, ca, 0.14);
      dummy.scale.setScalar(sc * 1.28);
      dummy.updateMatrix();
      leafInst.setMatrixAt(lIdx, dummy.matrix);
      const shade = 0.92 + (c % 3) * 0.07;
      leafColor.setRGB(shade * 1.04, shade * 1.06, shade * 0.94);
      leafInst.setColorAt(lIdx, leafColor);
      lIdx++;
    }
  }
  trunkInst.instanceMatrix.needsUpdate = true;
  branchInst.instanceMatrix.needsUpdate = true;
  leafInst.instanceMatrix.needsUpdate = true;
  if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  branchInst.computeBoundingSphere();
  leafInst.computeBoundingSphere();
  group.add(trunkInst, branchInst, leafInst);

  // Dense instanced crossed grass tufts (420 tufts, 1 draw call!)
  const grassCount = 420;
  const g1 = new THREE.PlaneGeometry(1.25, 1.0);
  g1.translate(0, 0.46, 0);
  const g2 = g1.clone();
  g2.rotateY(Math.PI / 2);

  const pos1 = g1.attributes.position.array as Float32Array;
  const pos2 = g2.attributes.position.array as Float32Array;
  const uv1 = g1.attributes.uv.array as Float32Array;
  const uv2 = g2.attributes.uv.array as Float32Array;
  const n1 = g1.attributes.normal.array as Float32Array;
  const n2 = g2.attributes.normal.array as Float32Array;
  const idx1 = g1.index!.array;
  const idx2 = g2.index!.array;

  const crossedGeo = new THREE.BufferGeometry();
  const mergedPos = new Float32Array(pos1.length + pos2.length);
  mergedPos.set(pos1, 0);
  mergedPos.set(pos2, pos1.length);
  const mergedUv = new Float32Array(uv1.length + uv2.length);
  mergedUv.set(uv1, 0);
  mergedUv.set(uv2, uv1.length);
  const mergedNrm = new Float32Array(n1.length + n2.length);
  mergedNrm.set(n1, 0);
  mergedNrm.set(n2, n1.length);
  const mergedIdx = new Uint16Array(idx1.length + idx2.length);
  mergedIdx.set(idx1, 0);
  const vOffset = pos1.length / 3;
  for (let i = 0; i < idx2.length; i++) mergedIdx[idx1.length + i] = idx2[i] + vOffset;

  crossedGeo.setAttribute('position', new THREE.BufferAttribute(mergedPos, 3));
  crossedGeo.setAttribute('uv', new THREE.BufferAttribute(mergedUv, 2));
  crossedGeo.setAttribute('normal', new THREE.BufferAttribute(mergedNrm, 3));
  crossedGeo.setIndex(new THREE.BufferAttribute(mergedIdx, 1));
  g1.dispose();
  g2.dispose();

  const grassMat = new THREE.MeshStandardMaterial({
    map: grassTex,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.9,
    metalness: 0.0,
  });
  const grassMesh = new THREE.InstancedMesh(crossedGeo, grassMat, grassCount);
  const color = new THREE.Color();

  for (let i = 0; i < grassCount; i++) {
    const a = (i * 2.39996) % (Math.PI * 2);
    const t = Math.pow((i + 1) / grassCount, 0.72);
    const dist = 6.2 + t * (arenaRadius + 24);
    const gx = Math.cos(a) * dist + Math.sin(i * 11.3) * 1.4;
    const gz = Math.sin(a) * dist + Math.cos(i * 9.7) * 1.4;
    const gy = getOutdoorTerrainHeight(gx, gz, arenaRadius);
    const sc = 0.72 + ((i * 31) % 10) * 0.14 + (dist > arenaRadius - 4 ? 0.38 : 0);

    dummy.position.set(gx, gy - 0.04, gz);
    dummy.rotation.set(Math.sin(i * 2.1) * 0.08, i * 1.7, Math.cos(i * 1.9) * 0.08);
    dummy.scale.set(sc * 1.15, sc * (0.72 + ((i * 7) % 5) * 0.12), sc * 1.15);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(i, dummy.matrix);

    const warmth = ((i * 17) % 10) / 10;
    if (biomeId === 'glacial') {
      color.setRGB(0.84 + warmth * 0.14, 0.89 + warmth * 0.1, 0.92 + warmth * 0.08);
    } else if (biomeId === 'magma') {
      color.setRGB(0.75 + warmth * 0.25, 0.62 + warmth * 0.16, 0.48 + warmth * 0.12);
    } else {
      color.setRGB(0.72 + warmth * 0.34, 0.78 + warmth * 0.2, 0.52 + warmth * 0.18);
    }
    grassMesh.setColorAt(i, color);
  }
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  grassMesh.computeBoundingSphere();
  group.add(grassMesh);

  return { group, grassMesh };
}
