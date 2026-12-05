import { CONFIG } from '../config'

/** 开场动画状态。用 ref 保存，避免每帧触发 React 重渲染 */
export interface IntroState {
  time: number
  done: boolean
}

export function createIntroState(): IntroState {
  return { time: 0, done: !CONFIG.intro.enabled }
}

export function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value))
}

/** 先快后慢，落位更柔和 */
export function easeOutCubic(value: number): number {
  const t = clamp01(value)
  return 1 - (1 - t) * (1 - t) * (1 - t)
}

/**
 * 整体聚合曲线：1 = 全散开，0 = 完全归位。
 * 给照片 / 星星用（树身粒子有更细的分层曲线）。
 */
export function introSpread(time: number): number {
  const { drift, duration } = CONFIG.intro
  if (time <= drift) return 1
  const gatherEnd = duration - 0.18
  return 1 - easeOutCubic((time - drift) / (gatherEnd - drift))
}

/** 照片 / 星星在开场最后阶段淡入，避免开场时悬在半空 */
export function introFade(time: number): number {
  const { fadeStart, fadeEnd } = CONFIG.intro
  return easeOutCubic((time - fadeStart) / (fadeEnd - fadeStart))
}
