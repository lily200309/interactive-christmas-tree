import { useFrame, useLoader } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { MutableRefObject } from 'react'
import * as THREE from 'three'
import { CONFIG, PHOTO_CAPTIONS } from '../config'
import { introFade, type IntroState } from './intro'

interface PhotosProps {
  spreadRef: MutableRefObject<number>
  introRef: MutableRefObject<IntroState>
  onPhotoClick?: (index: number) => void
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** 把一张照片画成「拍立得」：白边 + 照片 + 手写小字 */
function makePolaroid(image: HTMLImageElement, caption: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 640
  const ctx = canvas.getContext('2d')!

  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = 26
  ctx.fillStyle = '#fffdf7'
  roundRect(ctx, 18, 18, 476, 604, 12)
  ctx.fill()
  ctx.shadowBlur = 0

  ctx.save()
  ctx.beginPath()
  ctx.rect(44, 44, 424, 424)
  ctx.clip()
  const iw = image.width || 512
  const ih = image.height || 512
  const scale = Math.max(424 / iw, 424 / ih)
  const w = iw * scale
  const h = ih * scale
  ctx.drawImage(image, 44 + (424 - w) / 2, 44 + (424 - h) / 2, w, h)
  ctx.restore()

  ctx.fillStyle = '#574b45'
  ctx.font = 'italic 30px Georgia, serif'
  ctx.textAlign = 'center'
  ctx.fillText(caption, 256, 552)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export default function Photos({ spreadRef, introRef, onPhotoClick }: PhotosProps) {
  const urls = useMemo(
    () => Array.from({ length: CONFIG.photos.count }, (_, i) => `${import.meta.env.BASE_URL}photos/${i + 1}.jpg`),
    [],
  )
  const loaded = useLoader(THREE.TextureLoader, urls) as THREE.Texture[]
  const textures = useMemo(
    () => loaded.map((texture, i) => makePolaroid(texture.image as HTMLImageElement, PHOTO_CAPTIONS[i % PHOTO_CAPTIONS.length])),
    [loaded],
  )

  const layout = useMemo(() => {
    const { height, radius } = CONFIG.tree
    const count = textures.length
    return textures.map((_, i) => {
      const y = 1 + ((i + 0.7) / (count + 1)) * (height - 2.5)
      const angle = i * 2.39996323 + 0.9
      const r = radius * (1 - y / height) + 0.75
      const base = new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r)
      const far = new THREE.Vector3(
        Math.cos(angle) * (r + 9 + (i % 4) * 2),
        y + ((i % 5) - 2) * 1.6,
        Math.sin(angle) * (r + 9 + (i % 4) * 2),
      )
      return { base, far, rotation: angle + Math.PI / 2, phase: i * 1.7 }
    })
  }, [textures])

  const groups = useRef<(THREE.Group | null)[]>([])
  const materials = useRef<(THREE.MeshBasicMaterial | null)[]>([])
  const tmp = useMemo(() => new THREE.Vector3(), [])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    const spread = spreadRef.current
    // 开场末尾才淡入，避免照片一开始悬在半空
    const fade = introRef.current.done ? 1 : introFade(introRef.current.time)
    layout.forEach((item, i) => {
      const group = groups.current[i]
      if (!group) return
      group.visible = fade > 0.01
      const mat = materials.current[i]
      if (mat) mat.opacity = fade
      tmp.copy(item.base).lerp(item.far, spread)
      tmp.y += Math.sin(t * 1.1 + item.phase) * 0.13
      group.position.copy(tmp)
      group.rotation.y = item.rotation + spread * Math.sin(t * 0.5 + item.phase) * 0.8
      group.rotation.z = Math.sin(t * 0.7 + item.phase) * 0.035
    })
  })

  return (
    <group>
      {textures.map((texture, i) => (
        <group
          key={i}
          ref={(node) => { groups.current[i] = node }}
          onClick={(event) => {
            event.stopPropagation()
            onPhotoClick?.(i)
          }}
          onPointerOver={() => { document.body.style.cursor = 'zoom-in' }}
          onPointerOut={() => { document.body.style.cursor = 'auto' }}
        >
          <mesh>
            <planeGeometry args={[1.45, 1.8]} />
            <meshBasicMaterial
              ref={(node) => { materials.current[i] = node }}
              map={texture}
              side={THREE.DoubleSide}
              transparent
              opacity={1}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
    </group>
  )
}
