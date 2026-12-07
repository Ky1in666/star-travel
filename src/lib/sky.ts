import * as THREE from 'three'

const DEG = Math.PI / 180

/** Radius of the celestial dome, centred on the camera pivot. */
export const SKY_RADIUS = 1500

/**
 * Where the dome is centred on first load: the summer triangle, so the Milky Way
 * runs from Deneb through Albireo down towards the galactic centre.
 * Right ascension in hours, declination in degrees (J2000).
 */
export const VIEW_CENTER = { ra: 19.35, dec: 24 }

export interface CatStar {
  key: string
  ra: number
  dec: number
  mag: number
  /** Chinese star-name label, only set where it is well attested. */
  name?: string
  /** Which side of the star the label sits on. */
  side?: 'r' | 'l' | 'b'
}

const S = (key: string, ra: number, dec: number, mag: number, name?: string, side?: CatStar['side']): CatStar => ({
  key,
  ra,
  dec,
  mag,
  name,
  side,
})

/** Bright stars of the summer sky and its surroundings, positions in hours / degrees. */
export const CATALOG: CatStar[] = [
  // 天琴座 Lyra
  S('a Lyr', 18.6156, 38.7837, 0.03, '织女一'),
  S('z Lyr', 18.7463, 37.605, 4.34),
  S('b Lyr', 18.8347, 33.3627, 3.52, '渐台二'),
  S('g Lyr', 18.9824, 32.6896, 3.25, '渐台三'),
  S('d Lyr', 18.9085, 37.104, 4.3),
  // 天鹅座 Cygnus
  S('a Cyg', 20.6905, 45.2803, 1.25, '天津四', 'b'),
  S('g Cyg', 20.3705, 40.2567, 2.23, '天津一'),
  S('e Cyg', 20.7702, 33.9703, 2.48, '天津九'),
  S('d Cyg', 19.7495, 45.1308, 2.87, '天津二', 'l'),
  S('b Cyg', 19.512, 27.9597, 3.18, '辇道增七'),
  S('z Cyg', 21.2156, 30.2269, 3.21),
  S('k Cyg', 19.2854, 53.3681, 3.8),
  S('i Cyg', 19.4951, 51.7287, 3.79),
  // 天鹰座 Aquila
  S('a Aql', 19.8464, 8.8683, 0.76, '河鼓二', 'r'),
  S('g Aql', 19.771, 10.6133, 2.72, '河鼓三', 'l'),
  S('b Aql', 19.9219, 6.4068, 3.71),
  S('z Aql', 19.0902, 13.8635, 2.99),
  S('t Aql', 19.0931, -0.8203, 3.23),
  S('d Aql', 19.425, 3.1148, 3.36),
  S('l Aql', 19.1041, -4.8825, 3.43),
  S('e Aql', 19.1153, 1.0055, 3.87),
  // 天箭座 Sagitta
  S('a Sge', 19.6735, 17.9633, 3.97, '左旗一'),
  S('b Sge', 19.6858, 17.4825, 4.37),
  S('g Sge', 19.9783, 16.434, 3.47),
  S('d Sge', 19.4875, 18.1995, 3.68),
  // 海豚座 Delphinus
  S('a Del', 20.6553, 15.9127, 3.77),
  S('b Del', 20.6509, 14.6128, 3.63),
  S('g Del', 20.6661, 16.1241, 4.27),
  S('d Del', 20.7028, 15.0749, 4.43),
  S('e Del', 20.7723, 16.6241, 4.94),
  // 武仙座 Hercules
  S('a Her', 17.2442, 14.3903, 3.48, '帝座'),
  S('b Her', 16.5036, 21.4897, 2.78, '河中'),
  S('z Her', 16.688, 31.6036, 2.81),
  S('e Her', 17.0047, 30.9258, 3.92),
  S('pi Her', 17.2506, 36.813, 3.16),
  S('eta Her', 16.7161, 38.9189, 3.53),
  S('d Her', 17.25, 24.835, 3.12),
  // 蛇夫座 Ophiuchus
  S('a Oph', 17.5822, 12.56, 2.08, '侯'),
  S('b Oph', 17.7244, 4.5671, 2.76),
  S('d Oph', 16.239, -3.6944, 2.73),
  S('e Oph', 16.3053, -4.6926, 3.23),
  S('eta Oph', 17.173, -15.7249, 2.43),
  // 盾牌座 Scutum
  S('a Sct', 18.5867, -8.2667, 3.85),
  S('b Sct', 18.7467, -4.7444, 4.22),
  S('g Sct', 18.7122, -14.5222, 4.67),
  S('d Sct', 18.7045, -9.3811, 4.72),
  S('e Sct', 18.8214, -8.2589, 4.9),
  // 人马座 Sagittarius (the teapot, reached by dragging the sky down)
  S('g Sgr', 18.0968, -30.4241, 2.99),
  S('d Sgr', 18.3499, -29.8281, 2.7),
  S('e Sgr', 18.4029, -34.3846, 1.85),
  S('l Sgr', 18.7795, -25.4217, 2.81),
  S('f Sgr', 18.761, -26.9908, 3.17),
  S('s Sgr', 18.9211, -26.2967, 2.02),
  S('t Sgr', 19.1156, -27.6696, 3.32),
  S('z Sgr', 19.0436, -29.8801, 2.59),
  // 天龙座 Draco
  S('g Dra', 17.9434, 51.4889, 2.23, '天棓四'),
  S('b Dra', 17.5072, 52.3014, 2.79, '天棓三'),
  S('eta Dra', 16.4002, 61.5142, 2.73),
  S('i Dra', 15.4156, 58.9664, 3.29, '左枢'),
  S('a Dra', 14.0731, 64.3758, 3.65, '右枢'),
  // 仙王座 Cepheus
  S('a Cep', 21.3097, 62.5856, 2.45, '天钩五'),
  S('b Cep', 21.4778, 70.5607, 3.23),
  S('g Cep', 23.6556, 77.6323, 3.21),
  S('z Cep', 22.1808, 58.201, 3.35),
  S('eta Cep', 20.7547, 61.8388, 3.43),
  S('i Cep', 22.8281, 66.2009, 3.52),
  S('d Cep', 22.4861, 58.4153, 4.0),
  // 天蝎座 Scorpius
  S('a Sco', 16.4901, -26.432, 1.06, '心宿二'),
]

/** Constellation stick figures as pairs of catalog keys. */
export const CONSTELLATIONS: [string, string][] = [
  ['z Lyr', 'a Lyr'],
  ['b Lyr', 'g Lyr'],
  ['g Lyr', 'z Lyr'],
  ['z Lyr', 'd Lyr'],
  ['d Lyr', 'b Lyr'],
  ['a Cyg', 'g Cyg'],
  ['g Cyg', 'b Cyg'],
  ['d Cyg', 'g Cyg'],
  ['g Cyg', 'e Cyg'],
  ['a Aql', 'b Aql'],
  ['a Aql', 'g Aql'],
  ['g Aql', 'z Aql'],
  ['z Aql', 'd Aql'],
  ['d Aql', 'e Aql'],
  ['d Aql', 't Aql'],
  ['t Aql', 'l Aql'],
  ['d Sge', 'g Sge'],
  ['g Sge', 'a Sge'],
  ['a Sge', 'b Sge'],
  ['g Del', 'd Del'],
  ['d Del', 'b Del'],
  ['b Del', 'a Del'],
  ['a Del', 'g Del'],
  ['g Del', 'e Del'],
  ['z Her', 'eta Her'],
  ['eta Her', 'pi Her'],
  ['pi Her', 'e Her'],
  ['e Her', 'z Her'],
  ['eta Her', 'b Her'],
  ['e Her', 'd Her'],
  ['pi Her', 'd Her'],
  ['a Oph', 'b Oph'],
  ['b Oph', 'd Oph'],
  ['b Oph', 'e Oph'],
  ['d Oph', 'eta Oph'],
  ['b Sct', 'd Sct'],
  ['d Sct', 'a Sct'],
  ['a Sct', 'e Sct'],
  ['d Sct', 'g Sct'],
  ['g Sgr', 'd Sgr'],
  ['d Sgr', 'e Sgr'],
  ['e Sgr', 's Sgr'],
  ['s Sgr', 'f Sgr'],
  ['f Sgr', 'l Sgr'],
  ['g Sgr', 'l Sgr'],
  ['d Sgr', 'z Sgr'],
  ['z Sgr', 't Sgr'],
  ['t Sgr', 's Sgr'],
  ['g Dra', 'b Dra'],
  ['b Dra', 'eta Dra'],
  ['eta Dra', 'i Dra'],
  ['i Dra', 'a Dra'],
  ['a Cep', 'b Cep'],
  ['b Cep', 'g Cep'],
  ['g Cep', 'z Cep'],
  ['z Cep', 'i Cep'],
  ['i Cep', 'a Cep'],
  ['z Cep', 'd Cep'],
  ['d Cep', 'a Cep'],
]

export interface Dso {
  id: string
  code: string
  name: string
  ra: number
  dec: number
  /** Apparent size in degrees (drawn larger than life so it reads as a map symbol). */
  size: number
  type: 'ring' | 'nebula' | 'globular' | 'cluster'
  color: string
}

/** Deep-sky objects that appear as soft glows once you zoom into the sky. */
export const DSOS: Dso[] = [
  { id: 'm27', code: 'M27', name: '哑铃星云', ra: 19.9635, dec: 22.7211, size: 1.3, type: 'nebula', color: '#8fe8dc' },
  { id: 'm57', code: 'M57', name: '环状星云', ra: 18.8931, dec: 33.0289, size: 0.7, type: 'ring', color: '#cfe0ff' },
  { id: 'm13', code: 'M13', name: '武仙座球状星团', ra: 16.6949, dec: 36.4613, size: 1.1, type: 'globular', color: '#ffe9c4' },
  { id: 'm11', code: 'M11', name: '野鸭星团', ra: 18.8512, dec: -6.2672, size: 0.9, type: 'cluster', color: '#fff3d6' },
  { id: 'm29', code: 'M29', name: '天鹅座疏散星团', ra: 20.3988, dec: 38.5233, size: 0.6, type: 'cluster', color: '#e8eeff' },
  { id: 'cr399', code: 'CR 399', name: '衣钩星团', ra: 19.4167, dec: 20.1667, size: 1.6, type: 'cluster', color: '#f4f0ff' },
]

/** Unit vector on the celestial sphere: x = RA 0h, y = RA 6h, z = north celestial pole. */
export function eqDir(raHours: number, decDeg: number, out = new THREE.Vector3()): THREE.Vector3 {
  const ra = raHours * 15 * DEG
  const dec = decDeg * DEG
  return out.set(Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec))
}

/** Maps equatorial directions into the scene's world space (x right, y up, -z into the screen). */
export class SkyFrame {
  private readonly r = new THREE.Vector3()
  private readonly u = new THREE.Vector3()
  private readonly f = new THREE.Vector3()
  private readonly tmp = new THREE.Vector3()
  /** Galactic north pole, galactic centre, and the tangent completing a right-handed basis. */
  readonly galN: THREE.Vector3
  readonly galC: THREE.Vector3
  readonly galT: THREE.Vector3

  constructor() {
    const ncp = new THREE.Vector3(0, 0, 1)
    eqDir(VIEW_CENTER.ra, VIEW_CENTER.dec, this.f)
    this.u.copy(ncp).addScaledVector(this.f, -ncp.dot(this.f)).normalize()
    this.r.copy(this.f).cross(this.u).normalize()
    this.galN = this.dir(192.85948 / 15, 27.12825)
    this.galC = this.dir(266.405 / 15, -28.936)
    this.galT = new THREE.Vector3().crossVectors(this.galN, this.galC).normalize()
  }

  toWorld(e: THREE.Vector3, out = new THREE.Vector3()): THREE.Vector3 {
    return out.set(e.dot(this.r), e.dot(this.u), -e.dot(this.f))
  }

  dir(raHours: number, decDeg: number, out = new THREE.Vector3()): THREE.Vector3 {
    return this.toWorld(eqDir(raHours, decDeg, this.tmp), out)
  }
}
