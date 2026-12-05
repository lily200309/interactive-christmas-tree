import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { MutableRefObject } from 'react'
import * as THREE from 'three'
import { CONFIG } from '../config'
import type { GestureState } from '../types'
import GlowPoints from './GlowPoints'
import Photos from './Photos'
import Star from './Star'
import { createTreeData } from './treeData'
import { introSpread, type IntroState } from './intro'

interface TreeProps {
  gesture: GestureState
  spreadRef: MutableRefObject<number>
  introRef: MutableRefObject<IntroState>
  onIntroEnd: () => void
  onReveal: () => void
  onPhotoClick: (index: number) => void
  onTopPhotoClick: () => void
}

export default function Tree({
  gesture,
  spreadRef,
  introRef,
  onIntroEnd,
  onReveal,
  onPhotoClick,
  onTopPhotoClick,
}: TreeProps) {
  const groupRef = useRef<THREE.Group>(null)
  const targetSpread = useRef(0)
  const rotation = useRef({ x: 0, y: 0 })
  const data = useMemo(createTreeData, [])

  useFrame((_, delta) => {
    // ---------- 开场动画：暂时接管 spreadRef，结束后交还给手势 ----------
    if (!introRef.current.done) {
      introRef.current.time += delta
      const t = introRef.current.time
      const { duration } = CONFIG.intro
      spreadRef.current = introSpread(t)
      // 开场的螺旋运动由粒子着色器完成，树群组保持不动，避免坐标系叠加
      if (t >= duration) {
        introRef.current.done = true
        spreadRef.current = 0
        targetSpread.current = 0
        onIntroEnd()
      }
      return
    }

    // 张手 → 散开，握拳 → 聚合
    if (gesture.mode === 'open') targetSpread.current = 1
    else if (gesture.mode === 'fist') targetSpread.current = 0
    spreadRef.current += (targetSpread.current - spreadRef.current) * Math.min(1, delta * 1.8)

    // 手掌左右/上下移动 → 旋转树
    if (gesture.mode === 'move') {
      rotation.current.x = gesture.x * 0.7
      rotation.current.y = gesture.y * 0.3
    }
    if (groupRef.current) {
      const k = Math.min(1, delta * 1.8)
      groupRef.current.rotation.y += (rotation.current.x - groupRef.current.rotation.y) * k
      groupRef.current.rotation.x += (rotation.current.y - groupRef.current.rotation.x) * k
    }
  })

  return (
    <group ref={groupRef}>
      <GlowPoints {...data.foliage} spreadRef={spreadRef} introRef={introRef} scale={0.38} twinkle={0.25} />
      <GlowPoints {...data.lights} spreadRef={spreadRef} introRef={introRef} scale={0.34} twinkle={0.85} />
      <Photos spreadRef={spreadRef} introRef={introRef} onPhotoClick={onPhotoClick} />
      <Star spreadRef={spreadRef} introRef={introRef} onTopPhotoClick={onTopPhotoClick} />

      {/* 透明碰撞体：点击整棵树都能触发惊喜（开场动画期间不响应） */}
      <mesh
        position={[0, CONFIG.tree.height / 2, 0]}
        onClick={() => { if (introRef.current.done) onReveal() }}
        onPointerOver={() => { document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { document.body.style.cursor = 'auto' }}
      >
        <coneGeometry args={[CONFIG.tree.radius + 0.6, CONFIG.tree.height + 1, 16, 1, true]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}
