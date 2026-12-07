import * as THREE from 'three'
import { damp } from './util'

const ease = (t: number) => t * t * (3 - 2 * t)

/**
 * Owns the perspective camera. In "orbit" mode it pans and dollies around a pivot at the
 * world origin, exactly like dragging and zooming a map. In "follow" mode it chases the
 * ship; `follow` blends between the two poses so switching never cuts.
 */
export class CameraRig {
  readonly camera = new THREE.PerspectiveCamera(58, 1, 0.1, 6000)

  yaw = 0
  pitch = 0
  dolly = 0
  tyaw = 0
  tpitch = 0
  tdolly = 0

  baseFov = 58
  /** Extra field of view added by warp, smoothed by the scene. */
  fovAdd = 0
  shake = 0

  follow = 0
  followTarget = 0
  readonly followPos = new THREE.Vector3()
  readonly followQuat = new THREE.Quaternion()

  private readonly orbitPos = new THREE.Vector3()
  private readonly orbitQuat = new THREE.Quaternion()
  private readonly euler = new THREE.Euler(0, 0, 0, 'YXZ')

  update(dt: number, time: number) {
    const k = damp(dt, 7.5)
    this.yaw += (this.tyaw - this.yaw) * k
    this.pitch += (this.tpitch - this.pitch) * k
    this.dolly += (this.tdolly - this.dolly) * k
    this.follow += (this.followTarget - this.follow) * damp(dt, 2.3)

    const cp = Math.cos(this.pitch)
    this.orbitPos
      .set(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp)
      .multiplyScalar(this.dolly)
    this.orbitQuat.setFromEuler(this.euler.set(this.pitch, this.yaw, 0, 'YXZ'))

    const t = ease(this.follow)
    if (t < 0.001) {
      this.camera.position.copy(this.orbitPos)
      this.camera.quaternion.copy(this.orbitQuat)
    } else {
      this.camera.position.lerpVectors(this.orbitPos, this.followPos, t)
      this.camera.quaternion.slerpQuaternions(this.orbitQuat, this.followQuat, t)
    }

    if (this.shake > 0.001) {
      const s = this.shake
      this.camera.position.x += Math.sin(time * 31.3) * 0.05 * s + Math.sin(time * 17.7) * 0.03 * s
      this.camera.position.y += Math.cos(time * 27.1) * 0.04 * s
    }

    const fov = this.baseFov + this.fovAdd
    if (Math.abs(fov - this.camera.fov) > 0.01) {
      this.camera.fov = fov
      this.camera.updateProjectionMatrix()
    }
  }

  /** World units covered by one css pixel at the given depth from the pivot. */
  worldPerPixel(height: number, depth: number) {
    const d = Math.max(depth - this.dolly, 0.1)
    return (2 * Math.tan((this.camera.fov * Math.PI) / 360) * d) / height
  }
}
