import * as THREE from 'three'

export type BodyKind = 'earth' | 'moon' | 'mercury' | 'venus' | 'mars' | 'jupiter' | 'saturn' | 'uranus' | 'neptune'

const TYPE: Record<BodyKind, number> = {
  earth: 0,
  moon: 1,
  mercury: 2,
  venus: 3,
  mars: 4,
  jupiter: 5,
  saturn: 6,
  uranus: 7,
  neptune: 8,
}

const VERT = /* glsl */ `
varying vec3 vObj;
varying vec3 vN;
varying vec3 vP;
void main() {
  vObj = position;
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vP = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`

/** One shader for every body: the surface is procedural 3D noise on the unit sphere. */
const FRAG = /* glsl */ `
precision highp float;
varying vec3 vObj;
varying vec3 vN;
varying vec3 vP;
uniform vec3 uLight;
uniform vec3 uCam;
uniform float uTime;
uniform int uType;
uniform float uSeed;

float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
float vnoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash13(i), hash13(i + vec3(1.0, 0.0, 0.0)), f.x), mix(hash13(i + vec3(0.0, 1.0, 0.0)), hash13(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(hash13(i + vec3(0.0, 0.0, 1.0)), hash13(i + vec3(1.0, 0.0, 1.0)), f.x), mix(hash13(i + vec3(0.0, 1.0, 1.0)), hash13(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
    f.z);
}
float fbm(vec3 p) {
  float f = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) { f += a * vnoise(p); p = p * 2.03 + 11.3; a *= 0.5; }
  return f;
}
// Cellular bump field: bright rims, sunken bowls.
float crater(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  float h = 0.0;
  for (int x = -1; x <= 1; x++)
  for (int y = -1; y <= 1; y++)
  for (int z = -1; z <= 1; z++) {
    vec3 g = vec3(float(x), float(y), float(z));
    vec3 o = vec3(hash13(i + g + 3.1), hash13(i + g + 7.7), hash13(i + g + 13.9));
    float d = length(g + o - f);
    float r = 0.22 + 0.30 * hash13(i + g + 29.3);
    float q = d / r;
    h += 0.55 * smoothstep(0.80, 1.0, q) * (1.0 - smoothstep(1.0, 1.35, q)) - 0.45 * (1.0 - smoothstep(0.0, 0.80, q));
  }
  return h;
}
vec3 rotY(vec3 v, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec3(c * v.x + s * v.z, v.y, -s * v.x + c * v.z);
}

void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(uCam - vP);
  vec3 L = normalize(uLight);
  float spin = uTime * 0.012 + uSeed;
  vec3 p = rotY(normalize(vObj), spin);
  float ndl = dot(N, L);
  float day = smoothstep(-0.10, 0.24, ndl);
  float fres = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);
  float lat = asin(clamp(p.y, -1.0, 1.0));

  vec3 albedo = vec3(0.5);
  vec3 atm = vec3(0.0);
  float atmK = 0.0;
  float spec = 0.0;
  float night = 0.0;

  if (uType == 0) {
    // Earth: continents, ice caps, drifting clouds, city lights on the night side
    float c = fbm(p * 2.3 + 3.0);
    float land = smoothstep(0.49, 0.55, c + 0.06 * fbm(p * 7.0));
    float al = abs(p.y);
    vec3 ocean = mix(vec3(0.006, 0.035, 0.14), vec3(0.02, 0.16, 0.38), smoothstep(0.36, 0.49, c));
    float veg = fbm(p * 4.5 + 9.0);
    vec3 landC = mix(vec3(0.07, 0.20, 0.05), vec3(0.42, 0.33, 0.15), smoothstep(0.35, 0.65, veg));
    landC = mix(landC, vec3(0.50, 0.42, 0.30), smoothstep(0.60, 0.85, al));
    float ice = smoothstep(0.90, 0.96, al + 0.04 * fbm(p * 9.0));
    albedo = mix(ocean, landC, land);
    albedo = mix(albedo, vec3(0.93, 0.96, 1.0), ice);
    float cl = fbm(rotY(p, uTime * 0.006) * 3.2 + 20.0);
    float clouds = smoothstep(0.50, 0.72, cl);
    albedo = mix(albedo, vec3(0.96), clouds);
    spec = (1.0 - land) * (1.0 - clouds) * pow(max(dot(reflect(-L, N), V), 0.0), 48.0) * 0.9;
    night = (1.0 - day) * land * (1.0 - ice) * smoothstep(0.62, 0.80, fbm(p * 34.0)) * smoothstep(0.08, 0.30, al * (1.0 - al) * 4.0);
    atm = vec3(0.25, 0.55, 1.0);
    atmK = 1.1;
  } else if (uType == 1 || uType == 2) {
    // Moon and Mercury: maria, craters shaded by their sun-facing slope
    vec3 q = p * 5.0 + uSeed;
    float maria = smoothstep(0.42, 0.62, fbm(p * 2.1 + uSeed * 2.0));
    float c1 = crater(q);
    float c2 = crater(p * 14.0 + uSeed);
    float rough = vnoise(p * 60.0);
    vec3 light = (uType == 1) ? vec3(0.62, 0.61, 0.60) : vec3(0.58, 0.53, 0.47);
    vec3 dark = (uType == 1) ? vec3(0.30, 0.30, 0.31) : vec3(0.36, 0.32, 0.28);
    albedo = mix(light, dark, maria);
    albedo *= 0.88 + 0.22 * rough + 0.10 * c2;
    vec3 Lt = rotY(normalize(L - N * dot(L, N) + vec3(1e-4)), spin);
    float slope = crater(q + Lt * 0.12) - c1;
    albedo *= 1.0 + slope * 0.9 + c1 * 0.12;
  } else if (uType == 3) {
    // Venus: sulphuric cloud deck swept into a chevron
    float sw = fbm(vec3(p.x, p.y * 3.0, p.z) * 2.5 + uSeed + 0.4 * fbm(p * 5.0));
    float bands = 0.5 + 0.5 * sin(p.y * 11.0 + sw * 4.0);
    albedo = mix(vec3(0.86, 0.70, 0.40), vec3(0.98, 0.90, 0.68), clamp(bands * 0.7 + sw * 0.3, 0.0, 1.0));
    atm = vec3(1.0, 0.90, 0.62);
    atmK = 0.7;
  } else if (uType == 4) {
    // Mars: rust plains, dark basalt, polar caps
    float n1 = fbm(p * 3.0 + uSeed);
    float n2 = fbm(p * 9.0 + 3.0);
    albedo = mix(vec3(0.62, 0.27, 0.12), vec3(0.90, 0.56, 0.30), n1);
    float darkm = smoothstep(0.50, 0.64, fbm(p * 2.2 + 8.0 + uSeed));
    albedo = mix(albedo, albedo * vec3(0.55, 0.52, 0.50), darkm * 0.8);
    albedo *= 0.90 + 0.20 * n2;
    float cap = smoothstep(0.86, 0.93, abs(p.y) + 0.02 * n2);
    albedo = mix(albedo, vec3(0.96, 0.94, 0.92), cap);
    atm = vec3(0.95, 0.60, 0.45);
    atmK = 0.35;
  } else if (uType == 5) {
    // Jupiter: turbulent belts and zones, the Great Red Spot
    float turb = fbm(vec3(p.x, p.y * 6.0, p.z) * 4.0);
    float y = lat + (turb - 0.48) * 0.12;
    float s = sin(y * 15.0 + 1.2 * sin(y * 5.3 + 0.7) + 0.35 * sin(y * 29.0));
    albedo = mix(vec3(0.56, 0.36, 0.24), vec3(0.86, 0.77, 0.64), smoothstep(-0.6, 0.6, s));
    albedo = mix(albedo, vec3(0.62, 0.56, 0.50), smoothstep(0.75, 1.15, abs(lat)));
    albedo *= 0.92 + 0.16 * turb;
    float lon = atan(p.z, p.x);
    vec2 g = vec2(atan(sin(lon - 1.0), cos(lon - 1.0)) * 0.45, (lat + 0.38) * 2.4);
    float grs = 1.0 - smoothstep(0.012, 0.035, dot(g, g));
    albedo = mix(albedo, vec3(0.80, 0.36, 0.22), grs);
  } else if (uType == 6) {
    // Saturn: soft pastel bands
    float turb = fbm(vec3(p.x, p.y * 6.0, p.z) * 3.0);
    float s = sin(lat * 14.0 + 0.8 * sin(lat * 4.0) + turb * 0.8);
    albedo = mix(vec3(0.74, 0.62, 0.40), vec3(0.93, 0.85, 0.64), smoothstep(-0.7, 0.7, s));
    albedo = mix(albedo, vec3(0.60, 0.62, 0.62), smoothstep(0.85, 1.2, abs(lat)) * 0.6);
    atm = vec3(0.98, 0.88, 0.62);
    atmK = 0.35;
  } else if (uType == 7) {
    // Uranus: pale methane haze
    float s = sin(lat * 9.0 + fbm(p * 6.0));
    albedo = mix(vec3(0.52, 0.84, 0.86), vec3(0.72, 0.94, 0.94), smoothstep(-0.5, 0.5, s));
    atm = vec3(0.60, 0.95, 1.0);
    atmK = 0.6;
  } else {
    // Neptune: deep blue with bright methane streaks and a dark storm
    float turb = fbm(vec3(p.x, p.y * 8.0, p.z) * 4.0);
    float s = sin(lat * 11.0 + turb * 1.2);
    albedo = mix(vec3(0.08, 0.20, 0.80), vec3(0.30, 0.48, 1.00), smoothstep(-0.7, 0.7, s));
    albedo = mix(albedo, vec3(0.90, 0.95, 1.0), smoothstep(0.68, 0.75, fbm(p * vec3(6.0, 14.0, 6.0) + 4.0)) * 0.6);
    float lon = atan(p.z, p.x);
    vec2 g = vec2(atan(sin(lon - 2.0), cos(lon - 2.0)) * 0.4, (lat + 0.35) * 2.6);
    albedo = mix(albedo, vec3(0.04, 0.09, 0.45), 1.0 - smoothstep(0.010, 0.030, dot(g, g)));
    atm = vec3(0.35, 0.55, 1.0);
    atmK = 0.9;
  }

  vec3 col = albedo * (day * 1.35 + 0.012);
  col += atm * fres * smoothstep(-0.50, 0.50, ndl) * atmK;
  col += vec3(1.0, 0.72, 0.40) * night;
  col += vec3(1.0) * spec * day;
  col = col / (1.0 + 0.10 * col);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`

const RING_VERT = /* glsl */ `
varying vec2 vLocal;
varying vec3 vP;
void main() {
  vLocal = position.xy;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vP = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`

/** Rings with the classic C / B / Cassini / A structure, darkened by the planet's shadow. */
const RING_FRAG = /* glsl */ `
precision highp float;
varying vec2 vLocal;
varying vec3 vP;
uniform vec3 uPlanetPos;
uniform float uPlanetR;
uniform vec3 uLight;
uniform float uInner;
uniform float uOuter;
uniform float uOpacity;
void main() {
  float t = (length(vLocal) - uInner) / (uOuter - uInner);
  float a = 0.25 * smoothstep(0.0, 0.05, t) * (1.0 - smoothstep(0.14, 0.20, t));
  a += smoothstep(0.16, 0.21, t) * (1.0 - smoothstep(0.55, 0.60, t));
  a += 0.75 * smoothstep(0.63, 0.67, t) * (1.0 - smoothstep(0.95, 1.0, t));
  a *= 1.0 - 0.95 * exp(-pow((t - 0.60) / 0.02, 2.0));
  a *= 1.0 - 0.9 * exp(-pow((t - 0.865) / 0.006, 2.0));
  a *= 0.80 + 0.20 * sin(t * 260.0) * sin(t * 71.0 + 1.3);
  a *= smoothstep(0.0, 0.01, t) * (1.0 - smoothstep(0.985, 1.0, t));
  vec3 col = mix(vec3(0.62, 0.55, 0.44), vec3(0.92, 0.84, 0.68), smoothstep(0.1, 0.4, t));
  float along = dot(vP - uPlanetPos, uLight);
  vec3 perp = (vP - uPlanetPos) - uLight * along;
  float shadow = along < 0.0 ? smoothstep(uPlanetR * 0.92, uPlanetR * 1.08, length(perp)) : 1.0;
  gl_FragColor = vec4(col * (0.30 + 0.70 * shadow), a * uOpacity);
  #include <colorspace_fragment>
}`

const ORB_VERT = /* glsl */ `
varying vec2 vP;
void main() {
  vP = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`

/** The blazing photosphere you pull up next to when the destination is a star. */
const ORB_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uColor;
uniform float uIntensity;
varying vec2 vP;
void main() {
  float r = length(vP);
  float core = exp(-r * r * 40.0);
  float glow = exp(-r * 4.5) * 0.7;
  float spikes = (exp(-abs(vP.x) * 30.0) + exp(-abs(vP.y) * 30.0)) * exp(-r * 3.0) * 0.35;
  float a = (core * 1.6 + glow + spikes) * uIntensity * smoothstep(1.0, 0.8, r);
  gl_FragColor = vec4(mix(uColor, vec3(1.0), core), a);
  #include <colorspace_fragment>
}`

export interface Planet {
  readonly group: THREE.Group
  setRadius(radius: number): void
  update(time: number, cameraPos: THREE.Vector3): void
  dispose(): void
}

export function createPlanet(body: BodyKind, radius: number, lightDir: THREE.Vector3): Planet {
  const group = new THREE.Group()
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: lightDir.clone() },
      uCam: { value: new THREE.Vector3() },
      uTime: { value: 0 },
      uType: { value: TYPE[body] },
      uSeed: { value: body.length * 1.37 },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
  })
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(1, 72, 48), material)
  sphere.scale.setScalar(radius)
  group.add(sphere)
  const disposables: { dispose(): void }[] = [sphere.geometry, material]
  let ring: THREE.Mesh | null = null
  let ringMat: THREE.ShaderMaterial | null = null

  if (body === 'saturn' || body === 'uranus') {
    const inner = body === 'saturn' ? 1.3 : 1.6
    const outer = body === 'saturn' ? 2.4 : 1.9
    ringMat = new THREE.ShaderMaterial({
      uniforms: {
        uPlanetPos: { value: new THREE.Vector3() },
        uPlanetR: { value: radius },
        uLight: { value: lightDir.clone() },
        uInner: { value: inner },
        uOuter: { value: outer },
        uOpacity: { value: body === 'saturn' ? 0.95 : 0.22 },
      },
      vertexShader: RING_VERT,
      fragmentShader: RING_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    const ringGeo = new THREE.RingGeometry(inner, outer, 180, 2)
    ringGeo.rotateX(-Math.PI / 2)
    ring = new THREE.Mesh(ringGeo, ringMat)
    ring.scale.setScalar(radius)
    group.add(ring)
    disposables.push(ringGeo, ringMat)
    // tilt the whole planet so the rings open up towards the viewer
    if (body === 'saturn') group.rotation.set(-0.5, 0.25, 0.38)
    else group.rotation.set(0.3, 0, 1.45)
  }

  return {
    group,
    setRadius(r) {
      sphere.scale.setScalar(r)
      ring?.scale.setScalar(r)
      if (ringMat) ringMat.uniforms.uPlanetR.value = r
    },
    update(time, cameraPos) {
      material.uniforms.uTime.value = time
      material.uniforms.uCam.value.copy(cameraPos)
      if (ringMat) sphere.getWorldPosition(ringMat.uniforms.uPlanetPos.value)
    },
    dispose() {
      disposables.forEach((d) => d.dispose())
    },
  }
}

export function createStarOrb(color: string): Planet {
  const group = new THREE.Group()
  const material = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uIntensity: { value: 0 } },
    vertexShader: ORB_VERT,
    fragmentShader: ORB_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const geo = new THREE.PlaneGeometry(2, 2)
  const quad = new THREE.Mesh(geo, material)
  group.add(quad)
  return {
    group,
    setRadius() {},
    update(_time, cameraPos) {
      group.lookAt(cameraPos)
    },
    dispose() {
      geo.dispose()
      material.dispose()
    },
  }
}

export function setOrbIntensity(orb: Planet, v: number) {
  const mesh = orb.group.children[0] as THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  mesh.material.uniforms.uIntensity.value = v
}
