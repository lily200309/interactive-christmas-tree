import { OrbitControls, Stars } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'
import { Suspense } from 'react'
import type { MutableRefObject } from 'react'
import * as THREE from 'three'
import { CONFIG } from '../config'
import type { GestureState } from '../types'
import HeartBurst from './HeartBurst'
import type { IntroState } from './intro'
import Snow from './Snow'
import Tree from './Tree'

interface SceneProps {
  gesture: GestureState
  spreadRef: MutableRefObject<number>
  introRef: MutableRefObject<IntroState>
  onIntroEnd: () => void
  revealed: boolean
  onReveal: () => void
  onPhotoClick: (index: number) => void
  onTopPhotoClick: () => void
}

function Ground() {
  return (
    <group position={[0, -0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <mesh>
        <circleGeometry args={[7.6, 64]} />
        <meshBasicMaterial color="#08281c" transparent opacity={0.55} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0, 0.01]}>
        <ringGeometry args={[7.25, 7.5, 64]} />
        <meshBasicMaterial color={CONFIG.colors.gold} transparent opacity={0.28} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

export default function Scene({
  gesture,
  spreadRef,
  introRef,
  onIntroEnd,
  revealed,
  onReveal,
  onPhotoClick,
  onTopPhotoClick,
}: SceneProps) {
  return (
    <Canvas
      camera={{ position: [0, 8, 32], fov: 42, near: 0.1, far: 200 }}
      dpr={[1, 1.8]}
      gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
    >
      <color attach="background" args={[CONFIG.colors.background]} />
      <fog attach="fog" args={[CONFIG.colors.background, 34, 70]} />
      <ambientLight intensity={0.4} />
      <pointLight position={[9, 15, 12]} intensity={55} distance={50} decay={2} color="#9fd8ff" />
      <Stars radius={90} depth={45} count={3200} factor={3} saturation={0} fade speed={0.45} />

      <Suspense fallback={null}>
        <Tree
          gesture={gesture}
          spreadRef={spreadRef}
          introRef={introRef}
          onIntroEnd={onIntroEnd}
          onReveal={onReveal}
          onPhotoClick={onPhotoClick}
          onTopPhotoClick={onTopPhotoClick}
        />
      </Suspense>
      <Snow />
      <HeartBurst active={revealed} />
      <Ground />

      <OrbitControls
        makeDefault
        enablePan={false}
        enableDamping
        dampingFactor={0.06}
        minDistance={12}
        maxDistance={44}
        minPolarAngle={0.35}
        maxPolarAngle={Math.PI / 2.05}
        target={[0, 7, 0]}
        autoRotate={gesture.mode === 'idle'}
        autoRotateSpeed={0.35}
      />
      <EffectComposer multisampling={0}>
        <Bloom intensity={1.15} luminanceThreshold={0.18} luminanceSmoothing={0.45} mipmapBlur />
        <Vignette eskil={false} offset={0.25} darkness={0.72} />
      </EffectComposer>
    </Canvas>
  )
}
