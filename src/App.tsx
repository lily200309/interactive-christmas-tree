import { useCallback, useEffect, useRef, useState } from 'react'
import { CONFIG, PHOTO_CAPTIONS } from './config'
import { useHandGesture } from './hooks/useHandGesture'
import { createIntroState } from './scene/intro'
import Scene from './scene/Scene'
import { IDLE_GESTURE, type GestureState } from './types'

const GESTURE_LABEL: Record<string, string> = {
  off: '开启手势控制',
  loading: '正在加载手势…',
  on: '关闭手势控制',
  error: '手势不可用（点此重试）',
}

const PHOTO_INDICES = [-1, ...Array.from({ length: CONFIG.photos.count }, (_, i) => i)]

const BASE = import.meta.env.BASE_URL

function photoUrl(index: number) {
  return index === -1 ? CONFIG.photos.top : `${BASE}photos/${index + 1}.jpg`
}

function photoCaption(index: number) {
  return index === -1 ? '树顶的照片' : PHOTO_CAPTIONS[index % PHOTO_CAPTIONS.length]
}

export default function App() {
  const [gesture, setGesture] = useState<GestureState>(IDLE_GESTURE)
  const [spreadRef] = useState(() => ({ current: 0 }))
  // 开场动画进度用 ref 保存，避免每帧触发 React 重渲染
  const [introRef] = useState(() => ({ current: createIntroState() }))
  const [introDone, setIntroDone] = useState(() => !CONFIG.intro.enabled)
  const [revealed, setRevealed] = useState(false)
  const [showLetter, setShowLetter] = useState(false)
  const [activePhoto, setActivePhoto] = useState<number | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const burstTimer = useRef<number | null>(null)
  const letterTimer = useRef<number | null>(null)
  const pinching = useRef(false)
  const photoFromPinch = useRef(false)
  // 前置摄像头通常给的是镜像画面；不同设备不一致，允许一键切换并记住选择
  const [mirrored, setMirrored] = useState(() => {
    const saved = window.localStorage.getItem('christmas-tree-mirrored')
    return saved === null ? true : saved === 'true'
  })
  const { enabled, status, errorMessage, toggle, retry } = useHandGesture(setGesture, videoRef, mirrored)

  useEffect(() => {
    window.localStorage.setItem('christmas-tree-mirrored', String(mirrored))
  }, [mirrored])

  const handleIntroEnd = useCallback(() => setIntroDone(true), [])

  const reveal = useCallback(() => {
    if (!introDone) return // 开场动画期间不响应点击
    if (burstTimer.current !== null) window.clearTimeout(burstTimer.current)
    if (letterTimer.current !== null) window.clearTimeout(letterTimer.current)
    setShowLetter(false)
    setRevealed(false)
    // 先放爱心烟花，等它绽放一会儿再弹出信件，避免瞬间被遮住
    burstTimer.current = window.setTimeout(() => setRevealed(true), 60)
    letterTimer.current = window.setTimeout(() => setShowLetter(true), 800) // Delay before the letter popup (ms)
  }, [introDone])

  useEffect(() => () => {
    if (burstTimer.current !== null) window.clearTimeout(burstTimer.current)
    if (letterTimer.current !== null) window.clearTimeout(letterTimer.current)
  }, [])

  const handleGestureToggle = useCallback(() => {
    if (status === 'error') retry()
    else toggle()
    setGesture(IDLE_GESTURE)
  }, [toggle, retry, status])

  // 拇指+食指捏合：随机抓一张树上的照片；松开：放回去
  useEffect(() => {
    const isPinching = gesture.pinching
    if (!introDone) {
      // 开场期间只记录状态，不放照片，避免动画一结束就误触发
      pinching.current = isPinching
      return
    }
    if (isPinching && !pinching.current) {
      photoFromPinch.current = true
      setActivePhoto(Math.floor(Math.random() * CONFIG.photos.count))
    } else if (!isPinching && pinching.current && photoFromPinch.current) {
      setActivePhoto(null)
      photoFromPinch.current = false
    }
    pinching.current = isPinching
  }, [gesture.pinching, introDone])

  const openPhoto = useCallback((index: number) => {
    if (introDone) setActivePhoto(index)
  }, [introDone])
  const openTopPhoto = useCallback(() => {
    if (introDone) setActivePhoto(-1)
  }, [introDone])

  const stepPhoto = useCallback((direction: number) => {
    setActivePhoto((current) => {
      if (current === null) return current
      const position = PHOTO_INDICES.indexOf(current)
      const next = (position + direction + PHOTO_INDICES.length) % PHOTO_INDICES.length
      return PHOTO_INDICES[next]
    })
  }, [])

  useEffect(() => {
    if (activePhoto === null) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setActivePhoto(null)
      else if (event.key === 'ArrowLeft') stepPhoto(-1)
      else if (event.key === 'ArrowRight') stepPhoto(1)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activePhoto, stepPhoto])

  return (
    <div className="app">
      <Scene
        gesture={gesture}
        spreadRef={spreadRef}
        introRef={introRef}
        onIntroEnd={handleIntroEnd}
        revealed={revealed}
        onReveal={reveal}
        onPhotoClick={openPhoto}
        onTopPhotoClick={openTopPhoto}
      />

      <div className="ui-layer">
        <header className="hero">
          <div className="eyebrow">TO · {CONFIG.text.to}</div>
          <h1>{CONFIG.text.title}</h1>
          <p>{CONFIG.text.subtitle}</p>
        </header>

        <button className="center-cta" onClick={reveal} disabled={!introDone}>
          <span>点击圣诞树，收下这份惊喜</span>
          <span className="spark">✦</span>
        </button>

        <div className="hint">
          {introDone ? (
            <>
              拖动旋转 · 滚轮缩放 · 点击树上的照片可放大
              {enabled ? ' · 左手张开/握拳/移动控制树 · 右手捏合抓照片、松开放回' : ''}
            </>
          ) : (
            '✦ 星尘正在聚成一棵树…'
          )}
        </div>

        {(enabled && status !== 'error' || status === 'loading') && (
          <div className="camera-panel">
            <video ref={videoRef} autoPlay muted playsInline className={mirrored ? '' : 'flip'} />
            <div className="camera-caption">
              {status === 'loading' ? '正在加载手势识别…' : '左手：张开 / 握拳 / 旋转　右手：捏合抓照片'}
            </div>
            <button className="mirror-toggle" onClick={() => setMirrored((v) => !v)}>
              左右手反了？点此切换（当前：{mirrored ? '镜像画面' : '原始画面'}）
            </button>
          </div>
        )}

        <div className="controls">
          <button className={`pill ${enabled ? 'active' : ''}`} onClick={handleGestureToggle} disabled={status === 'loading'}>
            <span className="dot" />
            {GESTURE_LABEL[status]}
          </button>
        </div>

        {status === 'error' && (
          <div className="toast">手势启动失败：{errorMessage || '未知错误'}。仍可用鼠标操作，点按钮可重试。</div>
        )}
      </div>

      {showLetter && (
        <div className="letter-backdrop" onClick={() => setShowLetter(false)}>
          <div className="letter" onClick={(e) => e.stopPropagation()}>
            <div className="letter-deco">✦ ✧ ✦</div>
            <h2>{CONFIG.text.surpriseTitle}</h2>
            <div className="letter-body">
              {CONFIG.text.surprise.map((line, i) => <p key={i}>{line}</p>)}
            </div>
            <div className="letter-sign">—— {CONFIG.text.from}</div>
            <button className="close-btn" onClick={() => setShowLetter(false)}>关闭</button>
          </div>
        </div>
      )}

      {activePhoto !== null && (
        <div className="photo-viewer" onClick={() => setActivePhoto(null)}>
          <div className="viewer-inner" onClick={(e) => e.stopPropagation()}>
            <button className="viewer-close" onClick={() => setActivePhoto(null)} aria-label="关闭">×</button>
            <button className="viewer-nav left" onClick={() => stepPhoto(-1)} aria-label="上一张">‹</button>
            <figure className="viewer-card">
              <img src={photoUrl(activePhoto)} alt={photoCaption(activePhoto)} />
              <figcaption>{photoCaption(activePhoto)}</figcaption>
            </figure>
            <button className="viewer-nav right" onClick={() => stepPhoto(1)} aria-label="下一张">›</button>
            <div className="viewer-thumbs">
              {PHOTO_INDICES.map((index) => (
                <button
                  key={index}
                  className={`thumb ${index === activePhoto ? 'active' : ''}`}
                  onClick={() => setActivePhoto(index)}
                >
                  <img src={photoUrl(index)} alt={photoCaption(index)} />
                </button>
              ))}
            </div>
            <div className="viewer-counter">
              {PHOTO_INDICES.indexOf(activePhoto) + 1} / {PHOTO_INDICES.length} · ← → 切换 · Esc 关闭
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
