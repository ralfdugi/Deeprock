import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Generates a realistic moody subterranean HDR environment map via PMREMGenerator.
 * Replaces the washed-out white RoomEnvironment studio box so metallic gunmetal,
 * wet basalt puddles, brass hardware, steel rails, and clearcoat chitin reflect
 * warm amber firelight + cool cyan crystal glows with authentic Unreal-style depth.
 */
export function createCavernEnvMap(
  renderer: THREE.WebGLRenderer,
  accentHex = 0x56b4ff,
  warmHex = 0xff9438,
): THREE.WebGLRenderTarget {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x09080e);

  // Dark enclosing stone dome
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(20, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0x16141f, side: THREE.BackSide }),
  );
  envScene.add(dome);

  // Ground bounce band (warm dark stone)
  const floorBounce = new THREE.Mesh(
    new THREE.CircleGeometry(18, 24),
    new THREE.MeshBasicMaterial({ color: 0x1f1920 }),
  );
  floorBounce.rotation.x = -Math.PI / 2;
  floorBounce.position.y = -4;
  envScene.add(floorBounce);

  // Overhead cool subterranean skylight slit (gives crisp top bevel highlights on gunmetal & rails!)
  const skyPanelMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xb8c8ff).multiplyScalar(1.9),
    side: THREE.DoubleSide,
  });
  const topSlit = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.8), skyPanelMat);
  topSlit.position.set(0, 12, -2);
  topSlit.rotation.x = Math.PI / 2;
  envScene.add(topSlit);

  // Secondary warm directional rim strips (simulates braziers & hanging industrial lamps)
  const warmMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(warmHex).multiplyScalar(3.4),
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 2.2), warmMat);
    strip.position.set(Math.cos(a) * 14, 1.5 + (i % 2) * 2.5, Math.sin(a) * 14);
    strip.lookAt(0, 0, 0);
    envScene.add(strip);
  }

  // Cool crystal glow panels around perimeter (creates rich warm-vs-cool fresnel contrast!)
  const coolMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(accentHex).multiplyScalar(2.6),
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.8), coolMat);
    panel.position.set(Math.cos(a) * 15, 5.5, Math.sin(a) * 15);
    panel.lookAt(0, 2, 0);
    envScene.add(panel);
  }

  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();

  // Cleanup temp geometries/materials
  envScene.traverse(obj => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (obj.material instanceof THREE.Material) obj.material.dispose();
    }
  });

  return rt;
}

/** Smooth multi-octave 3D pseudo-noise for organic sculpted rock, cliffs & terrain */
function rockNoise3(x: number, y: number, z: number, seed: number): number {
  const s = seed * 1.73;
  const n1 = Math.sin(x * 0.9 + s) * Math.cos(y * 0.85 - s * 0.6) * Math.sin(z * 0.92 + s * 0.4);
  const n2 = Math.sin(x * 2.15 + z * 1.4 - s) * Math.cos(y * 2.4 + x * 0.8) * 0.5;
  const n3 = Math.cos(z * 3.9 - x * 2.8 + y * 3.1 + s * 1.3) * 0.25;
  return (n1 + n2 + n3) / 1.75;
}

/** High-segment organically sculpted rock formation (smooth normals + stratified fractures — ZERO Minecraft blocks!) */
export function createOrganicRockGeo(
  radius: number,
  detail: number,
  seed: number,
  amp = 0.28,
  flattenBottom = true,
  stretchY = 1.0,
): THREE.BufferGeometry {
  const raw = new THREE.IcosahedronGeometry(radius, detail);
  // IcosahedronGeometry is non-indexed; delete flat normals and weld vertices for true smooth AAA rock sculpting
  raw.deleteAttribute('normal');
  const geo = mergeVertices(raw, 1e-3);
  raw.dispose();

  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const n = rockNoise3((x / radius) * 1.6, (y / radius) * 1.6, (z / radius) * 1.6, seed);
    // Geological horizontal bedding strata
    const strata = Math.sin(y * 3.1 + seed) * 0.055;
    const scale = 1 + n * amp + strata;
    x *= scale;
    z *= scale;
    y *= scale * stretchY;
    if (flattenBottom && y < -radius * 0.35 * stretchY) {
      y = -radius * 0.35 * stretchY + (y + radius * 0.35 * stretchY) * 0.25;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Real 3D sculpted subterranean cavern terrain mesh:
 * Flat playable sanctum floor inside arenaRadius (smoothstepped at edge),
 * seamlessly rising into organic layered rolling rock hills, ridges & cliff amphitheater!
 */
export function createCavernTerrainGeometry(arenaRadius: number): THREE.BufferGeometry {
  const size = (arenaRadius + 32) * 2;
  const segs = 96;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const dist = Math.hypot(x, z);

    // Subtle micro-undulation on outer playable ground; 100% flat inside central pad (r < 6)
    const innerFlat = THREE.MathUtils.smoothstep(dist, 6.0, arenaRadius - 2.0);
    const rimRise = THREE.MathUtils.smoothstep(dist, arenaRadius - 1.5, arenaRadius + 16.0);
    const micro = (Math.sin(x * 0.22) * Math.cos(z * 0.24) * 0.08 + rockNoise3(x * 0.14, 0, z * 0.14, 7.1) * 0.12) * innerFlat;

    // Towering sculpted amphitheater cavern walls seamlessly merging upward into the vaulted ceiling
    const ridgeNoise = 0.55 + 0.45 * rockNoise3(x * 0.085, 0.5, z * 0.085, 2.4);
    const wallH = Math.pow(rimRise, 1.35) * (9.5 + ridgeNoise * 11.5);
    const y = micro * (1 - rimRise * 0.5) + wallH;

    pos.setY(i, y);

    // Vertex ambient occlusion & mineral strata tinting (deepens crevices & damp basin)
    const ao = Math.max(0.42, Math.min(1.0, 0.72 + (y < 0.02 ? -0.1 : 0.08) + rockNoise3(x * 0.12, y * 0.1, z * 0.12, 11.2) * 0.22));
    const wallDark = 1.0 - rimRise * 0.28;
    c.setRGB(ao * wallDark, ao * wallDark * 0.98, ao * wallDark * 1.04);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Procedural diagonal carbon-fiber / tactical rubber knurl texture for gun grips & handguards */
export function createCarbonGripTexture(): THREE.CanvasTexture {
  const size = 128;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#181a20';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 8) {
    for (let x = 0; x < size; x += 8) {
      const alt = ((x + y) / 8) % 2 === 0;
      ctx.fillStyle = alt ? '#23262e' : '#12141a';
      ctx.fillRect(x, y, 7, 7);
      ctx.fillStyle = alt ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.22)';
      ctx.fillRect(x, y, 7, 2);
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Creates a smooth rounded tactical chamfered ExtrudeGeometry profile in the YZ plane (centered on X) */
export function createBeveledProfile(
  points: Array<[number, number]>,
  thickness: number,
  bevelSize = 0.008,
  bevelSegments = 3,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments,
    curveSegments: 8,
  });
  // Center along extrusion depth and align so shape X->Z (length forward), shape Y->Y (up), extrusion->X (width)
  geo.translate(0, 0, -thickness * 0.5);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Creates a hexagonal beveled translucent crystal shard (gemstone silhouette, NOT a sharp low-poly cone!) */
export function createGemShardGeometry(radius: number, height: number): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(radius * 0.92, height * 0.06),
    new THREE.Vector2(radius, height * 0.45),
    new THREE.Vector2(radius * 0.86, height * 0.72),
    new THREE.Vector2(radius * 0.35, height * 0.92),
    new THREE.Vector2(0.001, height),
  ];
  const geo = new THREE.LatheGeometry(pts, 6);
  geo.computeVertexNormals();
  return geo;
}

/** Creates a soft drifting radial mist sheet texture for low-lying subterranean volumetric fog */
export function createVolumetricMistTexture(): THREE.CanvasTexture {
  const size = 256;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d')!;
  const c = size / 2;
  const g = ctx.createRadialGradient(c, c, 10, c, c, c);
  g.addColorStop(0, 'rgba(200,210,240,0.45)');
  g.addColorStop(0.45, 'rgba(155,165,205,0.22)');
  g.addColorStop(1, 'rgba(100,110,150,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(cv);
  tex.needsUpdate = true;
  return tex;
}

/** Smooth GLSL Fresnel + vertical fade ShaderMaterial for volumetric god-rays & lamp cones (zero hard cone edges!) */
export function createVolumetricRayMaterial(colorHex: number, opacity = 0.14): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        float ndotv = abs(dot(normalize(vNormalView), normalize(vViewPos)));
        float edgeFade = pow(ndotv, 2.3);
        float vertFade = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.52, vUv.y);
        float alpha = uOpacity * edgeFade * vertFade;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}
