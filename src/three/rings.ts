import * as THREE from 'three'

const VERT = /* glsl */ `
varying vec2 vP;
void main() {
  vP = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`

/**
 * The "you are here" beacon: one slow ring when idle, three fast rings while hailing,
 * like the radar sweep of a ride-hailing map.
 */
const FRAG = /* glsl */ `
precision highp float;
uniform float uTime;
uniform float uHail;
uniform float uOpacity;
uniform vec3 uColor;
varying vec2 vP;
void main() {
  float r = length(vP);
  float speed = mix(0.22, 0.62, uHail);
  float ring = 0.0;
  for (int i = 0; i < 3; i++) {
    float ph = fract(uTime * speed + float(i) / 3.0);
    float w = 0.012 + ph * 0.022;
    float head = (i == 0) ? 1.0 : uHail;
    ring += smoothstep(w, 0.0, abs(r - ph)) * (1.0 - ph) * head;
  }
  float disc = smoothstep(0.24, 0.0, r) * mix(0.10, 0.16, uHail);
  float a = (ring * mix(0.55, 1.0, uHail) + disc) * uOpacity;
  gl_FragColor = vec4(uColor, a);
  #include <colorspace_fragment>
}`

export class RippleRings {
  readonly mesh: THREE.Mesh
  private readonly material: THREE.ShaderMaterial
  private hail = 0

  constructor() {
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uHail: { value: 0 },
        uOpacity: { value: 1 },
        uColor: { value: new THREE.Color('#3d8bff') },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    })
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material)
    this.mesh.renderOrder = 3
    this.mesh.frustumCulled = false
  }

  setHail(v: number) {
    this.hail = v
  }

  update(dt: number, time: number, cameraQuat: THREE.Quaternion) {
    const u = this.material.uniforms
    u.uTime.value = time
    const cur = u.uHail.value
    u.uHail.value = cur + (this.hail - cur) * (1 - Math.exp(-Math.min(dt, 0.05) * 3))
    this.mesh.quaternion.copy(cameraQuat)
  }

  dispose() {
    this.mesh.geometry.dispose()
    this.material.dispose()
  }
}
