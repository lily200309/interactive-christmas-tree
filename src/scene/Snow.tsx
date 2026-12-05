import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { CONFIG } from '../config'

export default function Snow() {
  const count = CONFIG.counts.snow
  const pointsRef = useRef<THREE.Points>(null)

  const { geometry, speeds } = useMemo(() => {
    const positions = new Float32Array(count * 3)
    const speeds = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 34
      positions[i * 3 + 1] = Math.random() * 20
      positions[i * 3 + 2] = (Math.random() - 0.5) * 34
      speeds[i] = 0.35 + Math.random() * 0.9
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    return { geometry: g, speeds }
  }, [count])

  useFrame((state, delta) => {
    const attr = geometry.getAttribute('position') as THREE.BufferAttribute
    const arr = attr.array as Float32Array
    for (let i = 0; i < count; i++) {
      arr[i * 3 + 1] -= speeds[i] * delta
      arr[i * 3] += Math.sin(state.clock.elapsedTime * 0.4 + i) * delta * 0.06
      if (arr[i * 3 + 1] < -0.5) arr[i * 3 + 1] = 20
    }
    attr.needsUpdate = true
    if (pointsRef.current) pointsRef.current.frustumCulled = false
  })

  return (
    <points ref={pointsRef} geometry={geometry}>
      <pointsMaterial color="#e8f3ff" size={0.09} transparent opacity={0.75} depthWrite={false} sizeAttenuation />
    </points>
  )
}
