export type GestureMode = 'idle' | 'open' | 'fist' | 'move'

export interface GestureState {
  /** 左手控制树：张开散开、握拳聚合、移动旋转 */
  mode: GestureMode
  /** 右手捏合抓照片、松开放回 */
  pinching: boolean
  /** 左手手掌横向位置，范围 -1 ~ 1 */
  x: number
  /** 左手手掌纵向位置，范围 -1 ~ 1 */
  y: number
}

export const IDLE_GESTURE: GestureState = { mode: 'idle', pinching: false, x: 0, y: 0 }
