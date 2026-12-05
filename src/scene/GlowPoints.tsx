import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { MutableRefObject } from 'react'
import * as THREE from 'three'
import { CONFIG } from '../config'
import type { IntroState } from './intro'

interface GlowPointsProps {
  /** 聚合时的位置（xyz 连续排列） */
  base: Float32Array
  /** 手势散开时的位置 */
  scatter: Float32Array
  /** 开场起点：相机空间中位于屏幕外的归一化坐标 */
  introStart?: Float32Array
  colors: Float32Array
  sizes: Float32Array
  spreadRef: MutableRefObject<number>
  scale?: number
  twinkle?: number
  followSpeed?: number
  introRef?: MutableRefObject<IntroState>
}

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uScale;
  uniform float uTwinkle;
  uniform float uIntroActive;
  uniform float uIntroTime;
  uniform float uIntroDuration;
  uniform float uIntroDrift;
  uniform float uIntroSwirl;
  uniform float uIntroSway;
  uniform float uIntroAspect;
  uniform float uIntroTan;
  uniform float uIntroDepth;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aIntroStart;
  attribute float aIntroDelay;
  attribute float aIntroTurns;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;
    float tw = mix(1.0, 0.55 + 0.45 * sin(uTime * 2.2 + aPhase), uTwinkle);
    float appear = 1.0;
    vec4 mv;

    if (uIntroActive > 0.5) {
      float duration = max(0.1, uIntroDuration);
      float start = uIntroDrift + aIntroDelay * (duration - uIntroDrift) * 0.72;
      float span = max(0.001, duration - start);
      float p = clamp((uIntroTime - start) / span, 0.0, 1.0);
      // smootherstep：起步和落位都更柔和，没有突然的加减速
      float ease = p * p * p * (p * (p * 6.0 - 15.0) + 10.0);

      vec3 entry = vec3(
        aIntroStart.x * uIntroAspect * uIntroTan * uIntroDepth,
        aIntroStart.y * uIntroTan * uIntroDepth,
        -uIntroDepth + aIntroStart.z
      );
      // 每颗粒子绕 2 圈或 4 圈；正负号让相邻粒子反向旋转，科技感更强
      float remaining = pow(1.0 - ease, 1.18);
      float turn = aIntroTurns * 6.2831853 * remaining * uIntroSwirl
                 + aPhase * remaining * 0.35;
      float c = cos(turn);
      float s = sin(turn);
      entry.xy = mat2(c, -s, s, c) * entry.xy;

      vec3 target = (viewMatrix * modelMatrix * vec4(position, 1.0)).xyz;
      vec3 flying = mix(entry, target, ease);
      float arc = sin(ease * 3.14159265) * uIntroSway;
      flying.x += sin(aPhase + ease * 6.2831853) * arc;
      flying.y += cos(aPhase * 1.7 + ease * 5.0) * arc * 0.65;
      float drift = (1.0 - ease) * uIntroSway;
      flying.x += sin(uIntroTime * 1.35 + aPhase) * drift;
      flying.y += cos(uIntroTime * 1.1 + aPhase * 1.7) * drift * 0.7;
      appear = smoothstep(start, start + 0.28, uIntroTime);
      mv = vec4(flying, 1.0);
    } else {
      mv = modelViewMatrix * vec4(position, 1.0);
    }

    vAlpha = tw * appear;
    gl_PointSize = aSize * uScale * uPixelRatio * (160.0 / max(0.1, -mv.z)) * tw * appear;
    gl_Position = projectionMatrix * mv;
  }
`

const fragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float glow = smoothstep(0.5, 0.02, d);
    float core = smoothstep(0.22, 0.0, d);
    gl_FragColor = vec4(vColor * (0.85 + core * 0.9), glow * vAlpha);
  }
`

/** 一群会在「树形态」和「星尘形态」之间平滑过渡的发光粒子 */
export default function GlowPoints({
  base,
  scatter,
  introStart,
  colors,
  sizes,
  spreadRef,
  scale = 1,
  twinkle = 0.35,
  followSpeed = 2.2,
  introRef,
}: GlowPointsProps) {
  const pointsRef = useRef<THREE.Points>(null)

  // 开场出发顺序：从下往上 + 沿螺旋角扫过，形成有规律的波浪式汇聚
  const introDelays = useMemo(() => {
    const count = sizes.length
    const delays = new Float32Array(count)
    const { height } = CONFIG.tree
    for (let i = 0; i < count; i++) {
      const yNorm = Math.max(0, Math.min(1, (base[i * 3 + 1] - 0.25) / height))
      const angle = Math.atan2(base[i * 3 + 2], base[i * 3])
      const aNorm = (angle + Math.PI) / (Math.PI * 2)
      delays[i] = 0.18 * (1 - yNorm) + 0.5 * aNorm
    }
    return delays
  }, [base, sizes])

  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(base), 3))
    g.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
    g.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    const phases = new Float32Array(sizes.length)
    const turns = new Float32Array(sizes.length)
    for (let i = 0; i < sizes.length; i++) {
      phases[i] = Math.random() * Math.PI * 2
      // 稳定哈希分配 2 圈 / 4 圈，并交替旋转方向
      const hash = Math.sin(i * 12.9898 + 78.233) * 43758.5453
      const random = hash - Math.floor(hash)
      turns[i] = (random > 0.58 ? 4 : 2) * (i % 2 === 0 ? 1 : -1)
    }
    g.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1))
    g.setAttribute('aIntroTurns', new THREE.BufferAttribute(turns, 1))
    // 没有开场数据时给一个安全的屏幕外默认值
    const entries = introStart ?? new Float32Array(sizes.length * 3)
    for (let i = 0; i < sizes.length; i++) {
      if (!introStart) {
        entries[i * 3] = i % 2 === 0 ? -1.5 : 1.5
        entries[i * 3 + 1] = (i / sizes.length) * 2 - 1
      }
    }
    g.setAttribute('aIntroStart', new THREE.BufferAttribute(entries, 3))
    g.setAttribute('aIntroDelay', new THREE.BufferAttribute(introDelays, 1))
    return g
  }, [base, colors, sizes, introStart, introDelays])

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
          uScale: { value: scale },
          uTwinkle: { value: twinkle },
          uIntroActive: { value: introRef && !introRef.current.done ? 1 : 0 },
          uIntroTime: { value: 0 },
          uIntroDuration: { value: CONFIG.intro.duration },
          uIntroDrift: { value: CONFIG.intro.drift },
          uIntroSwirl: { value: CONFIG.intro.swirl },
          uIntroSway: { value: CONFIG.intro.entrySway },
          uIntroAspect: { value: 1 },
          uIntroTan: { value: Math.tan(THREE.MathUtils.degToRad(42 / 2)) },
          uIntroDepth: { value: CONFIG.intro.entryDepth },
        },
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [scale, twinkle, introRef],
  )

  useFrame((state, delta) => {
    material.uniforms.uTime.value = state.clock.elapsedTime
    material.uniforms.uIntroAspect.value = state.size.width / Math.max(1, state.size.height)
    if (state.camera instanceof THREE.PerspectiveCamera) {
      material.uniforms.uIntroTan.value = Math.tan(THREE.MathUtils.degToRad(state.camera.fov / 2))
    }

    // 开场期间所有位移都在 GPU 完成，CPU 只更新少量 uniform
    if (introRef && !introRef.current.done) {
      material.uniforms.uIntroActive.value = 1
      material.uniforms.uIntroTime.value = Math.min(introRef.current.time, CONFIG.intro.duration)
      if (pointsRef.current) pointsRef.current.frustumCulled = false
      return
    }

    material.uniforms.uIntroActive.value = 0
    const attr = geometry.getAttribute('position') as THREE.BufferAttribute
    const arr = attr.array as Float32Array

    // 常规：手势 / spreadRef 驱动的平滑过渡
    const spread = spreadRef.current
    const k = Math.min(1, delta * followSpeed)
    for (let i = 0; i < arr.length; i++) {
      const target = base[i] + (scatter[i] - base[i]) * spread
      arr[i] += (target - arr[i]) * k
    }
    attr.needsUpdate = true
    if (pointsRef.current) pointsRef.current.frustumCulled = false
  })

  return <points ref={pointsRef} geometry={geometry} material={material} />
}
