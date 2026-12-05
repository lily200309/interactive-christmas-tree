import * as THREE from 'three'
import { CONFIG } from '../config'

/** 固定种子的随机数，保证每次刷新树长得一样 */
function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface ParticleSet {
  base: Float32Array
  /** 左手张手散开时的位置（独立范围参数，同样不规则、发散） */
  scatter: Float32Array
  /** 开场起点：相机空间中位于屏幕外的归一化坐标 */
  introStart: Float32Array
  colors: Float32Array
  sizes: Float32Array
}

interface NebulaOptions {
  radiusMin: number
  radiusMax: number
  density: number
  irregularity: number
}

// 保留给通用星云函数的可选云絮参数，现有手势散开传 null
interface Clump {
  x: number
  y: number
  z: number
  spread: number
}

/**
 * 通用星云生成器（开场星云和手势散开共用同一套「不规整」逻辑）：
 * 1) 幂律半径 → density>1 中心密集、四周稀疏；density=1 接近均匀；
 * 2) 低频角度扰动 → 把规整球壳揉成不规则、发散的轮廓；
 * 3) 传入 clumps 时再叠加云絮抖动（开场用；散开传 null）。
 *
 * 注意：clumps 为 null 时每颗粒子只消耗 3 次 rnd，与旧版 makeScatter
 * 完全一致，所以树形和彩灯位置一点都不会变。
 */
function makeNebula(
  count: number,
  rnd: () => number,
  opts: NebulaOptions,
  clumps: Clump[] | null,
): Float32Array {
  const arr = new Float32Array(count * 3)
  const centerY = CONFIG.tree.height * 0.48
  const span = opts.radiusMax - opts.radiusMin

  for (let i = 0; i < count; i++) {
    const theta = rnd() * Math.PI * 2
    const phi = Math.acos(2 * rnd() - 1)
    const sinPhi = Math.sin(phi)

    const u = Math.pow(rnd(), opts.density)
    // theta 的系数取整数，保证绕一圈无缝衔接
    const wobble =
      1 +
      opts.irregularity *
        (0.62 * Math.sin(theta * 3 + phi * 2.1) +
          0.38 * Math.cos(phi * 3.7 - theta * 2))
    const r = (opts.radiusMin + span * u) * wobble

    let ox = 0
    let oy = 0
    let oz = 0
    if (clumps) {
      const clump = clumps[Math.floor(rnd() * clumps.length)]
      const jitter = clump.spread * opts.radiusMax * 0.26
      ox = clump.x * 0.24 + (rnd() + rnd() - 1) * jitter
      oy = clump.y * 0.24 + (rnd() + rnd() - 1) * jitter * 0.72
      oz = clump.z * 0.24 + (rnd() + rnd() - 1) * jitter
    }

    arr[i * 3] = sinPhi * Math.cos(theta) * r + ox
    arr[i * 3 + 1] = centerY + Math.cos(phi) * r * 0.72 + oy
    arr[i * 3 + 2] = sinPhi * Math.sin(theta) * r + oz
  }
  return arr
}

/**
 * 开场起点：屏幕四边与四角之外的相机空间坐标。
 * x/y 以 NDC 表示，着色器再按实时视野换算成世界坐标，
 * 因此窗口变宽/变窄后，起点仍然在画面外。
 */
function makeIntroStart(count: number): Float32Array {
  const rnd = mulberry32(20261202)
  const { entryMargin, entrySpread } = CONFIG.intro
  const arr = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const edge = Math.floor(rnd() * 4)
    let along = rnd() * 2 - 1
    const outside = entryMargin + rnd() * entrySpread
    // 少量粒子从四角外进入，让轮廓更丰富
    if (rnd() < 0.22) along *= 1 + outside * 0.35
    let x: number
    let y: number
    if (edge === 0) { x = -1 - outside; y = along }
    else if (edge === 1) { x = 1 + outside; y = along }
    else if (edge === 2) { x = along; y = -1 - outside }
    else { x = along; y = 1 + outside }
    arr[i * 3] = x
    arr[i * 3 + 1] = y
    arr[i * 3 + 2] = (rnd() - 0.5) * 5
  }
  return arr
}

/** 左手张手散开：同样不规则、发散，范围由 CONFIG.scatter 独立控制 */
function makeScatter(count: number, rnd: () => number): Float32Array {
  const { radiusMin, radiusMax, density, irregularity } = CONFIG.scatter
  return makeNebula(count, rnd, { radiusMin, radiusMax, density, irregularity }, null)
}

/** 生成树叶粒子：沿圆锥表面用黄金角螺旋排布 */
function createFoliage(rnd: () => number): ParticleSet {
  const { foliage: count } = CONFIG.counts
  const { height, radius } = CONFIG.tree
  const base = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  const sizes = new Float32Array(count)
  const deep = new THREE.Color(CONFIG.colors.deepGreen)
  const mid = new THREE.Color(CONFIG.colors.midGreen)
  const light = new THREE.Color(CONFIG.colors.lightGreen)
  const gold = new THREE.Color(CONFIG.colors.gold)
  const c = new THREE.Color()

  for (let i = 0; i < count; i++) {
    const t = Math.pow(rnd(), 0.85)
    const y = 0.25 + t * height
    const maxR = radius * (1 - t)
    const angle = i * 2.39996323 + rnd() * 0.25
    const inner = rnd() < 0.22 ? 0.45 + rnd() * 0.5 : 0.88 + rnd() * 0.12
    const r = maxR * inner
    base[i * 3] = Math.cos(angle) * r
    base[i * 3 + 1] = y
    base[i * 3 + 2] = Math.sin(angle) * r

    const pick = rnd()
    if (pick < 0.05) c.copy(gold)
    else if (pick < 0.28) c.copy(light)
    else c.copy(deep).lerp(mid, rnd())
    c.multiplyScalar(0.75 + rnd() * 0.35)
    colors[i * 3] = c.r
    colors[i * 3 + 1] = c.g
    colors[i * 3 + 2] = c.b

    sizes[i] = 1.1 + rnd() * 1.7
  }
  return {
    base,
    scatter: makeScatter(count, rnd),
    introStart: makeIntroStart(count),
    colors,
    sizes,
  }
}

/** 生成彩灯：贴在树的外表面 */
function createLights(rnd: () => number): ParticleSet {
  const { lights: count } = CONFIG.counts
  const { height, radius } = CONFIG.tree
  const base = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  const sizes = new Float32Array(count)
  const palette = ['#ff5f6d', '#ffd166', '#6ee7ff', '#ff8fb1', '#c4f57a'].map((hex) => new THREE.Color(hex))

  for (let i = 0; i < count; i++) {
    const t = rnd() * 0.95
    const y = 0.6 + t * height
    const angle = i * 2.39996323 + rnd() * 0.4
    const r = radius * (1 - t) + 0.16
    base[i * 3] = Math.cos(angle) * r
    base[i * 3 + 1] = y
    base[i * 3 + 2] = Math.sin(angle) * r

    const c = palette[Math.floor(rnd() * palette.length)]
    colors[i * 3] = c.r
    colors[i * 3 + 1] = c.g
    colors[i * 3 + 2] = c.b
    sizes[i] = 4 + rnd() * 3.5
  }
  return {
    base,
    scatter: makeScatter(count, rnd),
    introStart: makeIntroStart(count),
    colors,
    sizes,
  }
}

export function createTreeData() {
  const rnd = mulberry32(20251225)
  return { foliage: createFoliage(rnd), lights: createLights(rnd) }
}

export type TreeData = ReturnType<typeof createTreeData>
