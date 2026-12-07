export type Body =
  | 'earth'
  | 'moon'
  | 'venus'
  | 'mars'
  | 'jupiter'
  | 'saturn'
  | 'mercury'
  | 'uranus'
  | 'neptune'
  | 'star'

export interface Dest {
  id: string
  name: string
  sub: string
  body: Body
  /** Can be used as a pickup point. */
  canOrigin?: boolean
  /** Layout on screen: x/y normalised inside the visible map area, depth = distance from the camera pivot. */
  map?: { x: number; y: number; depth: number }
  /** Fixed on the celestial dome instead: right ascension in hours, declination in degrees. */
  sky?: { ra: number; dec: number }
  /** Visual diameter in css px at the reference viewport height. */
  px: number
  /** Distance in km, for the live read-outs during a trip. */
  km: number
  kmText: string
  lightText: string
  fare: number
  hot?: boolean
  tags: string[]
  keywords: string[]
  blurb: string
}

export const DESTS: Dest[] = [
  {
    id: 'earth',
    name: '地球',
    sub: '文昌航天港',
    body: 'earth',
    canOrigin: true,
    map: { x: 0, y: -0.6, depth: 80 },
    px: 36,
    km: 0,
    kmText: '当前位置',
    lightText: '0 光秒',
    fare: 0,
    tags: [],
    keywords: ['diqiu', 'earth', '地球', '文昌', 'wenchang', 'home'],
    blurb: '起飞的地方',
  },
  {
    id: 'moon',
    name: '月球',
    sub: '静海基地',
    body: 'moon',
    canOrigin: true,
    map: { x: -0.6, y: -0.2, depth: 86 },
    px: 20,
    km: 384400,
    kmText: '38.4万公里',
    lightText: '1.3 光秒',
    fare: 29,
    hot: true,
    tags: ['热门', '短途'],
    keywords: ['yueqiu', 'moon', '月球', '静海', 'jinghai'],
    blurb: '最近的邻居，在静海基地看地球升起',
  },
  {
    id: 'venus',
    name: '金星',
    sub: '云顶浮空城',
    body: 'venus',
    canOrigin: true,
    map: { x: 0.72, y: -0.36, depth: 94 },
    px: 24,
    km: 4.1e+07,
    kmText: '4100万公里',
    lightText: '2.3 光分',
    fare: 46,
    tags: ['云海'],
    keywords: ['jinxing', 'venus', '金星', '云顶'],
    blurb: '悬在云海之上的浮空城',
  },
  {
    id: 'mars',
    name: '火星',
    sub: '乌托邦平原',
    body: 'mars',
    canOrigin: true,
    map: { x: -0.78, y: 0.42, depth: 104 },
    px: 22,
    km: 5.5e+07,
    kmText: '5500万公里',
    lightText: '3.1 光分',
    fare: 58,
    hot: true,
    tags: ['热门'],
    keywords: ['huoxing', 'mars', '火星', '乌托邦'],
    blurb: '红色荒原上的第一座移民城市',
  },
  {
    id: 'jupiter',
    name: '木星',
    sub: '大红斑观光站',
    body: 'jupiter',
    canOrigin: true,
    map: { x: 0.6, y: 0.5, depth: 150 },
    px: 46,
    km: 6.3e+08,
    kmText: '6.3亿公里',
    lightText: '35 光分',
    fare: 88,
    hot: true,
    tags: ['热门', '亲子'],
    keywords: ['muxing', 'jupiter', '木星', '大红斑'],
    blurb: '贴着大红斑边缘飞行的观光环带',
  },
  {
    id: 'saturn',
    name: '土星',
    sub: '星环度假区',
    body: 'saturn',
    canOrigin: true,
    map: { x: 0.08, y: 0.9, depth: 176 },
    px: 32,
    km: 1.28e+09,
    kmText: '12.8亿公里',
    lightText: '71 光分',
    fare: 126,
    tags: ['蜜月'],
    keywords: ['tuxing', 'saturn', '土星', '星环'],
    blurb: '在冰环的缝隙里看土星升起',
  },
  {
    id: 'mercury',
    name: '水星',
    sub: '太阳观测站',
    body: 'mercury',
    canOrigin: true,
    map: { x: -0.78, y: 0.92, depth: 120 },
    px: 14,
    km: 9.1e+07,
    kmText: '9100万公里',
    lightText: '5.1 光分',
    fare: 52,
    tags: ['小众'],
    keywords: ['shuixing', 'mercury', '水星', '观测'],
    blurb: '离太阳最近的前哨站',
  },
  {
    id: 'uranus',
    name: '天王星',
    sub: '冰环驿站',
    body: 'uranus',
    canOrigin: true,
    map: { x: 1.2, y: 0.3, depth: 170 },
    px: 20,
    km: 2.87e+09,
    kmText: '28.7亿公里',
    lightText: '2.7 光时',
    fare: 168,
    tags: ['小众'],
    keywords: ['tianwangxing', 'uranus', '天王星', '冰环'],
    blurb: '侧躺着旋转的冰巨星',
  },
  {
    id: 'neptune',
    name: '海王星',
    sub: '深蓝科考站',
    body: 'neptune',
    canOrigin: true,
    map: { x: -1.2, y: -0.6, depth: 200 },
    px: 20,
    km: 4.35e+09,
    kmText: '43.5亿公里',
    lightText: '4.2 光时',
    fare: 216,
    tags: ['小众'],
    keywords: ['haiwangxing', 'neptune', '海王星', '深蓝'],
    blurb: '太阳系边缘的最后一站',
  },
  {
    id: 'vega',
    name: '织女星',
    sub: '天琴座',
    body: 'star',
    sky: { ra: 18.6156, dec: 38.7837 },
    px: 0,
    km: 2.37e+14,
    kmText: '25 光年',
    lightText: '25 光年',
    fare: 299,
    hot: true,
    tags: ['鹊桥', '蜜月'],
    keywords: ['zhinüxing', 'zhinvxing', 'vega', '织女', '天琴'],
    blurb: '银河西岸，一年一次的鹊桥相会',
  },
  {
    id: 'altair',
    name: '牛郎星',
    sub: '天鹰座',
    body: 'star',
    sky: { ra: 19.8464, dec: 8.8683 },
    px: 0,
    km: 1.58e+14,
    kmText: '16.7 光年',
    lightText: '16.7 光年',
    fare: 268,
    tags: ['鹊桥'],
    keywords: ['niulangxing', 'altair', '牛郎', '河鼓', '天鹰'],
    blurb: '银河东岸，担着一双儿女',
  },
  {
    id: 'deneb',
    name: '天津四',
    sub: '天鹅座',
    body: 'star',
    sky: { ra: 20.6905, dec: 45.2803 },
    px: 0,
    km: 2.46e+16,
    kmText: '约 2600 光年',
    lightText: '2600 光年',
    fare: 399,
    tags: ['跨星系'],
    keywords: ['tianjinsi', 'deneb', '天津四', '天鹅'],
    blurb: '银河渡口最亮的那盏灯',
  },
]

export const byId = (id: string) => DESTS.find((d) => d.id === id)

export const EARTH: Dest = byId('earth')!
export const DEFAULT_DEST: Dest = byId('jupiter')!

export interface RideType {
  id: string
  name: string
  desc: string
  mult: number
  pickup: string
  seats: number
  featured?: boolean
}

export const RIDE_TYPES: RideType[] = [
  { id: 'express', name: '极速打车', desc: '全星域呼叫', mult: 1, pickup: '1分钟', seats: 4, featured: true },
  { id: 'pool', name: '星际拼舱', desc: '共享星梭 · 一人一座', mult: 0.72, pickup: '4分钟', seats: 6 },
  { id: 'premium', name: '星轨优享', desc: '独立座舱 · 静音巡航', mult: 1.35, pickup: '2分钟', seats: 4 },
  { id: 'lux', name: '曲速专车', desc: '专属舰长 · 虫洞直达', mult: 1.9, pickup: '3分钟', seats: 3 },
  { id: 'xl', name: '六座舰船', desc: '小队同行 · 载重更强', mult: 1.6, pickup: '3分钟', seats: 6 },
]

export const estimate = (dest: Dest | null, rideId: string) => {
  if (!dest) return 0
  const type = RIDE_TYPES.find((t) => t.id === rideId) ?? RIDE_TYPES[0]
  return Math.round(dest.fare * type.mult)
}

export interface Captain {
  name: string
  rating: string
  orders: number
  praise: string
  ship: string
  plate: string
  color: string
  years: number
  hue: [string, string]
}

export const CAPTAINS: Captain[] = [
  { name: '凌云', rating: '4.9', orders: 1286, praise: '98%', ship: '逐光号 X7', plate: '星A·7K88', color: '银河白', years: 8, hue: ['#3d8bff', '#8f6bff'] },
  { name: '白露', rating: '4.8', orders: 942, praise: '97%', ship: '白鲸级 S2', plate: '星B·2L06', color: '极光青', years: 6, hue: ['#22c1c3', '#6a5cff'] },
  { name: '玄武', rating: '4.9', orders: 2103, praise: '99%', ship: '玄铁级 T9', plate: '星K·9T21', color: '曜石黑', years: 12, hue: ['#7c6bff', '#1e2b6b'] },
  { name: '苏晴', rating: '5.0', orders: 611, praise: '100%', ship: '流萤号 M3', plate: '星H·3M57', color: '落日橙', years: 4, hue: ['#ff9a5a', '#ff4d8d'] },
  { name: '路远', rating: '4.7', orders: 1577, praise: '96%', ship: '远航级 V5', plate: '星C·5V30', color: '星云紫', years: 9, hue: ['#b06bff', '#3d8bff'] },
]

export function fmtKm(km: number) {
  if (km <= 0) return '0公里'
  if (km < 1e4) return `${Math.round(km)}公里`
  if (km < 1e8) return `${km < 1e6 ? (km / 1e4).toFixed(1) : Math.round(km / 1e4)}万公里`
  if (km < 1e12) return `${(km / 1e8).toFixed(1)}亿公里`
  const ly = km / 9.4607e12
  return ly < 1000 ? `${ly.toFixed(1)}光年` : `${Math.round(ly).toLocaleString('en-US')}光年`
}
