import { Billboard, useTexture } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { MutableRefObject } from 'react'
import * as THREE from 'three'
import { CONFIG } from '../config'
import { introFade, type IntroState } from './intro'

function makeGlowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(128, 128, 4, 128, 128, 128)
  g.addColorStop(0, 'rgba(255,245,190,0.95)')
  g.addColorStop(0.25, 'rgba(255,205,90,0.42)')
  g.addColorStop(1, 'rgba(255,190,60,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 256)
  return new THREE.CanvasTexture(canvas)
}

function makeRoundTexture(source: THREE.Texture) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')!
  ctx.save()
  ctx.beginPath()
  ctx.arc(256, 256, 244, 0, Math.PI * 2)
  ctx.clip()
  const img = source.image as HTMLImageElement
  const iw = img.width || 512
  const ih = img.height || 512
  const scale = Math.max(512 / iw, 512 / ih)
  const w = iw * scale
  const h = ih * scale
  ctx.drawImage(img, (512 - w) / 2, (512 - h) / 2, w, h)
  ctx.restore()
  ctx.strokeStyle = '#ffd67e'
  ctx.lineWidth = 14
  ctx.beginPath()
  ctx.arc(256, 256, 238, 0, Math.PI * 2)
  ctx.stroke()
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

export default function Star({
  spreadRef,
  introRef,
  onTopPhotoClick,
}: {
  spreadRef: MutableRefObject<number>
  introRef: MutableRefObject<IntroState>
  onTopPhotoClick?: () => void
}) {
  const starRef = useRef<THREE.Mesh>(null)
  const starMatRef = useRef<THREE.MeshStandardMaterial>(null)
  const spriteMatRef = useRef<THREE.SpriteMaterial>(null)
  const topMatRef = useRef<THREE.MeshBasicMaterial>(null)
  const lightRef = useRef<THREE.PointLight>(null)
  const y = CONFIG.tree.height + 0.75

  const geometry = useMemo(() => {
    const shape = new THREE.Shape()
    for (let i = 0; i < 10; i++) {
      const angle = Math.PI / 2 + (i * Math.PI) / 5
      const r = i % 2 === 0 ? 1.15 : 0.48
      const x = Math.cos(angle) * r
      const py = Math.sin(angle) * r
      if (i === 0) shape.moveTo(x, py)
      else shape.lineTo(x, py)
    }
    shape.closePath()
    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.06,
      bevelSegments: 2,
    })
  }, [])

  const glow = useMemo(makeGlowTexture, [])
  const topTexture = useTexture(CONFIG.photos.top)
  const roundTop = useMemo(() => makeRoundTexture(topTexture), [topTexture])

  useFrame((state, delta) => {
    const fade = introRef.current.done ? 1 : introFade(introRef.current.time)
    if (starRef.current) {
      starRef.current.rotation.y += delta * 0.5
      const s = 1 + Math.sin(state.clock.elapsedTime * 2) * 0.05
      starRef.current.scale.setScalar(s * (1 - spreadRef.current * 0.35) * (0.65 + 0.35 * fade))
    }
    if (starMatRef.current) starMatRef.current.opacity = fade
    if (spriteMatRef.current) spriteMatRef.current.opacity = fade
    if (topMatRef.current) topMatRef.current.opacity = fade
    if (lightRef.current) lightRef.current.intensity = 35 * fade
  })

  return (
    <group position={[0, y, 0]}>
      <mesh ref={starRef} geometry={geometry}>
        <meshStandardMaterial
          ref={starMatRef}
          color={CONFIG.colors.star}
          emissive={CONFIG.colors.gold}
          emissiveIntensity={2.2}
          metalness={0.6}
          roughness={0.25}
          transparent
          opacity={1}
        />
      </mesh>
      <sprite scale={[6.5, 6.5, 1]}>
        <spriteMaterial
          ref={spriteMatRef}
          map={glow}
          transparent
          opacity={1}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
      <pointLight ref={lightRef} color={CONFIG.colors.gold} intensity={35} distance={18} decay={2} />
      <Billboard position={[2.9, 1.7, 0]}>
        <mesh
          onClick={(event) => {
            event.stopPropagation()
            onTopPhotoClick?.()
          }}
          onPointerOver={() => { document.body.style.cursor = 'zoom-in' }}
          onPointerOut={() => { document.body.style.cursor = 'auto' }}
        >
          <planeGeometry args={[1.9, 1.9]} />
          <meshBasicMaterial ref={topMatRef} map={roundTop} transparent opacity={1} toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
      </Billboard>
    </group>
  )
}
