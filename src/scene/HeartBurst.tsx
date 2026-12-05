import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'

const COUNT = 220  // Number of heart particles
const LIFE = 4.2

function makeHeartTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#ff6f9c'
  ctx.beginPath()
  ctx.moveTo(32, 56)
  ctx.bezierCurveTo(-6, 32, 8, 4, 32, 22)
  ctx.bezierCurveTo(56, 4, 70, 32, 32, 56)
  ctx.fill()
  return new THREE.CanvasTexture(canvas)
}

/** 点击圣诞树后从树心喷出的爱心烟花 */
export default function HeartBurst({ active }: { active: boolean }) {
  const pointsRef = useRef<THREE.Points>(null)
  const materialRef = useRef<THREE.PointsMaterial>(null)
  const elapsed = useRef(LIFE)

  const { geometry, velocities } = useMemo(() => {
    const positions = new Float32Array(COUNT * 3)
    const velocities = new Float32Array(COUNT * 3)
    for (let i = 0; i < COUNT; i++) {
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      const speed = 4 + Math.random() * 10  //炸开的范围，想铺得更开就调大
      velocities[i * 3] = Math.sin(phi) * Math.cos(theta) * speed
      velocities[i * 3 + 1] = Math.abs(Math.cos(phi)) * speed + 2
      velocities[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed
      positions[i * 3 + 1] = 4
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    return { geometry: g, velocities }
  }, [])

  const heart = useMemo(makeHeartTexture, [])

  useEffect(() => {
    if (!active) return
    elapsed.current = 0
    if (pointsRef.current) pointsRef.current.visible = true
    const arr = geometry.getAttribute('position').array as Float32Array
    for (let i = 0; i < COUNT; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 0.6
      arr[i * 3 + 1] = 4 + (Math.random() - 0.5) * 0.6
      arr[i * 3 + 2] = (Math.random() - 0.5) * 0.6
    }
    geometry.getAttribute('position').needsUpdate = true
  }, [active, geometry])

  useFrame((_, delta) => {
    if (!active) return
    elapsed.current += delta
    if (elapsed.current >= LIFE) {
      if (pointsRef.current) pointsRef.current.visible = false
      return
    }
    const t = elapsed.current
    const attr = geometry.getAttribute('position') as THREE.BufferAttribute
    const arr = attr.array as Float32Array
    for (let i = 0; i < COUNT; i++) {
      arr[i * 3] = velocities[i * 3] * t
      arr[i * 3 + 1] = 4 + velocities[i * 3 + 1] * t - 2.6 * t * t
      arr[i * 3 + 2] = velocities[i * 3 + 2] * t
    }
    attr.needsUpdate = true
    if (materialRef.current) materialRef.current.opacity = Math.max(0, 1 - t / LIFE)
  })

  return (
    <points ref={pointsRef} geometry={geometry} visible={false}>
      <pointsMaterial
        ref={materialRef}
        map={heart}
        color="#ffffff"
        size={0.9}  //爱心粒子的世界尺寸。
        transparent
        opacity={1}
        depthWrite={false}
        alphaTest={0.05}
        blending={THREE.AdditiveBlending}
        sizeAttenuation
      />
    </points>
  )
}
