import { useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { GestureMode, GestureState } from '../types'

export type GestureStatus = 'off' | 'loading' | 'on' | 'error'

// MediaPipe runtime and model are bundled under public/mediapipe/.
const BASE = import.meta.env.BASE_URL
const WASM_URL = `${BASE}mediapipe/wasm`
const MODEL_URL = `${BASE}mediapipe/hand_landmarker.task`

type Landmark = { x: number; y: number; z?: number }

function friendlyError(error: unknown) {
  const name = error instanceof DOMException ? error.name : ''
  const message = error instanceof Error ? error.message : String(error)
  if (name === 'NotReadableError' || /device in use|could not start video/i.test(message)) {
    return '摄像头被其他程序或标签页占用，请关闭后重试'
  }
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return '摄像头权限被拒绝，请在地址栏允许'
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return '没有检测到摄像头'
  }
  return message
}

/**
 * 把 MediaPipe 的标签换成「用户真实的左手/右手」。
 * MediaPipe 假设输入是镜像自拍画面：
 *  - 摄像头帧已镜像 → 标签直接就是真实左右手
 *  - 摄像头帧未镜像 → 标签要交换
 */
function userSide(label: string | undefined, hand: Landmark[], mirrored: boolean): 'left' | 'right' {
  const labelIsLeft = label === 'Left'
  if (label === 'Left' || label === 'Right') {
    return (labelIsLeft === mirrored) ? 'left' : 'right'
  }
  // 没有标签时按画面位置兜底：
  // 镜像画面里左手在画面左侧；未镜像画面里左手在画面右侧
  const onLeftOfImage = hand[9].x < 0.5
  return (onLeftOfImage === mirrored) ? 'left' : 'right'
}

/**
 * 双手分工：
 * 左手 → 控制圣诞树（张开散开 / 握拳聚合 / 移动旋转）
 * 右手 → 控制照片（拇指食指捏合抓一张 / 松开放回）
 * mirrored 表示送进 MediaPipe 的摄像头帧是否已被镜像；切换时不会重启摄像头。
 * 加载失败时自动降级为鼠标操作。
 */
export function useHandGesture(
  onGesture: (g: GestureState) => void,
  videoRef: RefObject<HTMLVideoElement>,
  mirrored: boolean,
) {
  // Camera access starts only after an explicit button click.
  const [enabled, setEnabled] = useState(false)
  const [status, setStatus] = useState<GestureStatus>('off')
  const [errorMessage, setErrorMessage] = useState('')
  const mirroredRef = useRef(mirrored)
  mirroredRef.current = mirrored

  useEffect(() => {
    if (!enabled) return

    const video = videoRef.current
    if (!video) return

    let cancelled = false
    let raf = 0
    let stream: MediaStream | null = null
    let landmarker: { detectForVideo: (v: HTMLVideoElement, t: number) => any; close: () => void } | null = null

    const releaseCamera = () => {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop())
        stream = null
      }
      video.srcObject = null
    }

    const start = async () => {
      try {
        setStatus('loading')
        const vision = await import('@mediapipe/tasks-vision')
        const fileset = await vision.FilesetResolver.forVisionTasks(WASM_URL)
        landmarker = await vision.HandLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numHands: 2,
        })
        // React StrictMode 会立即卸载再挂载一次，这里必须释放已创建的资源
        if (cancelled) {
          landmarker.close()
          landmarker = null
          return
        }

        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480, facingMode: 'user' },
        })
        if (cancelled) {
          releaseCamera()
          return
        }
        video.srcObject = stream
        await video.play()
        if (cancelled) {
          releaseCamera()
          landmarker?.close()
          landmarker = null
          return
        }
        setStatus('on')

        let lastTime = 0
        let wasPinching = false
        const loop = () => {
          if (cancelled) return
          const now = performance.now()
          if (landmarker && video.readyState >= 2 && now - lastTime > 40) {
            lastTime = now
            const result = landmarker.detectForVideo(video, now)
            const landmarks: Landmark[][] = result?.landmarks ?? []
            const handedness = result?.handedness ?? []
            const isMirrored = mirroredRef.current

            let leftHand: Landmark[] | null = null
            let rightHand: Landmark[] | null = null
            for (let i = 0; i < landmarks.length; i++) {
              const label: string | undefined = handedness[i]?.[0]?.categoryName
              const side = userSide(label, landmarks[i], isMirrored)
              if (side === 'left' && !leftHand) leftHand = landmarks[i]
              if (side === 'right' && !rightHand) rightHand = landmarks[i]
            }

            // 左手：张开 / 握拳 / 移动
            let mode: GestureMode = 'idle'
            let x = 0
            let y = 0
            if (leftHand) {
              const extended = [8, 12, 16, 20].filter((tip) => leftHand![tip].y < leftHand![tip - 2].y).length
              mode = extended >= 4 ? 'open' : extended === 0 ? 'fist' : 'move'
              // 镜像画面里手往右移动时画面 x 也变大，需要反向才能和直觉一致
              const horizontalFlip = isMirrored ? -1 : 1
              x = Math.max(-1, Math.min(1, (0.5 - leftHand[9].x) * 2 * horizontalFlip))
              y = Math.max(-1, Math.min(1, (0.5 - leftHand[9].y) * 2))
            }

            // 右手：捏合抓照片。用双阈值滞回，避免临界点疯狂抖动
            let pinching = false
            if (rightHand) {
              const pinchDistance = Math.hypot(rightHand[4].x - rightHand[8].x, rightHand[4].y - rightHand[8].y)
              const palmSize = Math.hypot(rightHand[9].x - rightHand[0].x, rightHand[9].y - rightHand[0].y) || 1
              const ratio = pinchDistance / palmSize
              pinching = wasPinching ? ratio < 0.48 : ratio < 0.35
            }
            wasPinching = pinching

            onGesture({ mode, pinching, x, y })
          }
          raf = requestAnimationFrame(loop)
        }
        loop()
      } catch (error) {
        console.warn('[手势识别] 启动失败，已降级为鼠标操作：', error)
        if (!cancelled) {
          setErrorMessage(friendlyError(error))
          setStatus('error')
        }
      }
    }

    void start()

    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      releaseCamera()
      landmarker?.close()
      landmarker = null
      setStatus('off')
    }
  }, [enabled, onGesture, videoRef])

  const toggle = useCallback(() => setEnabled((v) => !v), [])
  const retry = useCallback(() => {
    setEnabled(false)
    window.setTimeout(() => setEnabled(true), 30)
  }, [])

  return { enabled, status, errorMessage, toggle, retry }
}
