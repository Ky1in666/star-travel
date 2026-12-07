import * as THREE from 'three'
import type { SkyFrame } from '../lib/sky'

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 1.0, 1.0);
}`

/**
 * Procedural sky, evaluated per view ray in galactic coordinates so the Milky Way keeps a
 * coherent structure along its length: a wandering band of star clouds, bright filaments,
 * the Great Rift splitting it lengthwise, and pink emission regions riding on it.
 */
const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uNoise;
uniform mat3 uRot;
uniform vec2 uTan;
uniform float uTime;
uniform vec3 uGalN;
uniform vec3 uGalC;
uniform vec3 uNebA;
uniform vec3 uNebB;
uniform float uWarp;
varying vec2 vUv;

float ss(float a, float b, float x) { return smoothstep(a, b, x); }

float noise(in vec3 x) {
  vec3 p = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  vec2 uv = (p.xy + vec2(37.0, 239.0) * p.z) + f.xy;
  vec2 rg = textureLod(uNoise, (uv + 0.5) / 256.0, 0.0).yx;
  return mix(rg.x, rg.y, f.z) * 2.0 - 1.0;
}

const mat3 M3 = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);

float fbm5(vec3 p) {
  float f = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) { f += a * noise(p); p = M3 * p * 2.02; a *= 0.5; }
  return f;
}

float fbm3(vec3 p) {
  float f = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) { f += a * noise(p); p = M3 * p * 2.03; a *= 0.5; }
  return f;
}

void main() {
  vec2 ndc = vUv * 2.0 - 1.0;
  vec3 d = normalize(uRot * normalize(vec3(ndc * uTan, -1.0)));

  vec3 galT = normalize(cross(uGalN, uGalC));
  float sb = dot(d, uGalN);
  float l = atan(dot(d, galT), dot(d, uGalC));

  // deep sky, with just enough haze to keep it from going flat
  vec3 col = mix(vec3(0.0060, 0.0070, 0.0200), vec3(0.0015, 0.0020, 0.0075), ss(-0.4, 0.9, d.y));
  float nA = fbm5(d * 2.3 + vec3(3.1, 1.7, 0.0));
  float nB = fbm5(d * 1.6 + vec3(9.0, 4.2, 2.0));
  col += vec3(0.016, 0.008, 0.038) * ss(0.05, 0.60, nA);
  col += vec3(0.000, 0.010, 0.022) * ss(0.10, 0.65, nB);

  // the Milky Way, described in a ribbon domain stretched along the band
  float core = exp(-l * l / 0.45);
  vec3 q = vec3(l * 1.3, sb * 7.0, 0.4);
  float meander = fbm3(vec3(l * 2.2, 0.0, 7.3));
  float width = mix(0.085, 0.150, core) * (0.75 + 0.5 * fbm3(vec3(l * 1.7, 3.0, 1.0)));
  float bb = sb - meander * 0.025;
  float env = exp(-0.5 * (bb / width) * (bb / width));

  vec2 w = vec2(fbm5(q * 0.7 + vec3(0.0, 0.0, 1.7)), fbm5(q * 0.7 + vec3(5.2, 1.3, 0.0)));
  vec3 q2 = q + vec3(w, 0.0) * 0.9 + vec3(uTime * 0.002, 0.0, 0.0);
  float big = fbm5(q2 * 1.1);
  float fil = 1.0 - abs(fbm5(q2 * 2.9 + vec3(4.1)));
  float grain = fbm3(q2 * 9.0 + vec3(2.7));
  float fine = noise(q2 * 60.0);
  float clouds = ss(-0.30, 0.50, big);
  clouds += 0.35 * exp(-(l - 0.52) * (l - 0.52) / 0.035 - bb * bb / 0.0025);
  clouds += 0.30 * exp(-(l - 1.30) * (l - 1.30) / 0.05 - (bb - 0.03) * (bb - 0.03) / 0.003);

  // dust: the Great Rift splitting the band lengthwise, plus scattered dark clouds
  float riftC = 0.015 - 0.045 * (1.0 - ss(0.05, 1.25, l)) + fbm3(vec3(l * 6.0, 0.0, 4.4)) * 0.012;
  float riftW = mix(0.008, 0.040, 1.0 - ss(0.05, 1.30, l)) * (0.7 + 0.6 * fbm3(vec3(l * 4.0, 8.0, 0.0)));
  float rift = exp(-pow((bb - riftC) / riftW, 2.0));
  float dustN = ss(0.12, 0.50, fbm5(q2 * 1.9 + vec3(8.3, 1.1, 5.0)));
  float dust = clamp(rift * (0.75 + 0.35 * fil) + dustN * 0.55 * env, 0.0, 1.0);

  float body = env * clouds;
  float mw = body * (0.45 + 0.9 * ss(0.55, 1.0, fil)) * (0.78 + 0.44 * (grain * 0.5 + 0.5)) * (0.85 + 0.3 * fine);
  mw *= 1.0 - 0.92 * dust;
  mw = mw / (1.0 + 0.35 * mw);
  float glow = env * (0.45 + 0.55 * clouds) * (1.0 - 0.75 * dust);
  // a wide, faint blue-violet aura so the band sits in depth instead of on the sky
  float halo = exp(-0.5 * (bb / (width * 2.6)) * (bb / (width * 2.6))) * (0.5 + 0.5 * clouds);

  float warm = clamp(core * 0.85 + 0.2 * (grain * 0.5 + 0.5) - 0.1, 0.0, 1.0);
  vec3 mwc = mix(vec3(0.44, 0.58, 1.00), vec3(1.00, 0.84, 0.62), warm);
  col += vec3(0.38, 0.36, 0.85) * halo * 0.05;
  col += mwc * glow * 0.26;
  col += mwc * mw * 0.62;
  // dust lit from within: warm veils instead of pure black lanes
  col += vec3(0.16, 0.10, 0.08) * dust * env * clouds * 0.35;
  // small pink emission regions riding the band
  float hii = pow(ss(0.25, 0.75, fbm3(d * 55.0 + vec3(1.7))), 2.0) * env * (1.0 - dust);
  col += vec3(0.95, 0.30, 0.36) * hii * 0.22;

  // the North America and Gamma Cygni nebulae next to Deneb
  vec3 da = d - uNebA;
  vec3 db = d - uNebB;
  col += vec3(0.85, 0.22, 0.30) * exp(-dot(da, da) / 0.0016) * (0.10 + 0.55 * ss(0.0, 0.55, fbm3(d * 38.0)));
  col += vec3(0.80, 0.30, 0.42) * exp(-dot(db, db) / 0.0022) * (0.05 + 0.35 * fbm3(d * 46.0 + 3.0));

  col = mix(col, col * vec3(0.80, 0.92, 1.35), uWarp * 0.35);
  vec2 vc = ndc * vec2(1.0, 0.85);
  col *= 1.0 - 0.25 * dot(vc, vc);
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}`

function fullscreenTriangle() {
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
  return geo
}

/** Renders the nebula at half resolution into a linear HDR target. */
export class NebulaPass {
  readonly target: THREE.WebGLRenderTarget
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.Camera()
  private readonly material: THREE.ShaderMaterial
  private readonly rot = new THREE.Matrix3()
  private readonly tan = new THREE.Vector2()

  constructor(noise: THREE.Texture, frame: SkyFrame) {
    this.target = new THREE.WebGLRenderTarget(2, 2, {
      type: THREE.HalfFloatType,
      depthBuffer: false,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    })
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uNoise: { value: noise },
        uRot: { value: this.rot },
        uTan: { value: this.tan },
        uTime: { value: 0 },
        uGalN: { value: frame.galN },
        uGalC: { value: frame.galC },
        uNebA: { value: frame.dir(20.87, 44.33) },
        uNebB: { value: frame.dir(20.37, 40.6) },
        uWarp: { value: 0 },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      depthTest: false,
      depthWrite: false,
    })
    const mesh = new THREE.Mesh(fullscreenTriangle(), this.material)
    mesh.frustumCulled = false
    this.scene.add(mesh)
  }

  setSize(width: number, height: number) {
    this.target.setSize(Math.max(2, Math.round(width / 2)), Math.max(2, Math.round(height / 2)))
  }

  render(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, time: number, warp: number) {
    this.rot.setFromMatrix4(camera.matrixWorld)
    const tanY = Math.tan((camera.fov * Math.PI) / 360)
    this.tan.set(tanY * camera.aspect, tanY)
    this.material.uniforms.uTime.value = time
    this.material.uniforms.uWarp.value = warp
    renderer.setRenderTarget(this.target)
    renderer.render(this.scene, this.camera)
    renderer.setRenderTarget(null)
  }

  dispose() {
    this.target.dispose()
    this.material.dispose()
  }
}

/** Fullscreen quad in the main scene that shows the nebula target behind everything. */
export function createBackdrop(texture: THREE.Texture): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    uniforms: { uTex: { value: texture } },
    vertexShader: VERT,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex;
      varying vec2 vUv;
      void main() {
        gl_FragColor = vec4(texture2D(uTex, vUv).rgb, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        // dither after the sRGB conversion so the dark gradients do not band
        float dn = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        gl_FragColor.rgb += (dn - 0.5) * (1.5 / 255.0);
      }`,
    depthTest: false,
    depthWrite: false,
  })
  const mesh = new THREE.Mesh(fullscreenTriangle(), material)
  mesh.frustumCulled = false
  mesh.renderOrder = -1000
  return mesh
}
