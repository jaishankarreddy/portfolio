import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { store } from '../scrollStore'
import { sample } from './keyframes'
import PlaceholderAvatar from './PlaceholderAvatar'
import GltfAvatar, { AVATAR_URL } from './GltfAvatar'
import TechIcons from './TechIcons'

// Checks if public/models/avatar.glb exists (Vite's dev server answers
// missing files with index.html, so we sniff the "glTF" magic bytes).
function useHasModel() {
  const [has, setHas] = useState(false)
  useEffect(() => {
    fetch(AVATAR_URL, { headers: { Range: 'bytes=0-3' } })
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((b) => b && setHas(new TextDecoder().decode(new Uint8Array(b, 0, 4)) === 'glTF'))
      .catch(() => {})
  }, [])
  return has
}

/** Moves / turns / scales the avatar following the scroll keyframes, with damping. */
function Rig({ hasModel }) {
  const root = useRef()
  const head = useRef()
  const { viewport, size } = useThree()
  const live = useMemo(() => ({ ...sample(0) }), [])

  useFrame((state, dt) => {
    const target = sample(store.progress)
    const k = 1 - Math.exp(-dt * 5) // frame-rate independent damping
    for (const key in target) live[key] += (target[key] - live[key]) * k

    // eyes: mix the section's "look" with the cursor
    const m = store.mouse
    live.lookX += (THREE.MathUtils.clamp(target.lookX * 0.45 + m.x * 0.75, -1, 1) - live.lookX) * k
    live.lookY += (THREE.MathUtils.clamp(target.lookY * 0.45 + m.y * 0.6, -1, 1) - live.lookY) * k

    const mobile = size.width / size.height < 0.85
    const t = state.clock.elapsedTime
    const g = root.current
    g.position.x = live.x * (viewport.width / 2) * (mobile ? 0.12 : 1)
    g.position.y = live.y + (mobile ? -1.05 : 0) + Math.sin(t * 1.4) * 0.012 // breathing
    g.scale.setScalar(live.scale * (mobile ? 0.82 : 1))
    g.rotation.y = live.rotY + m.x * 0.12
    g.rotation.x = -m.y * 0.04
    g.rotation.z = live.tilt * 0.4
    head.current.rotation.z = live.tilt
  })

  return (
    <group ref={root}>
      <group ref={head}>
        {hasModel ? (
          <Suspense fallback={<PlaceholderAvatar live={live} />}>
            <GltfAvatar live={live} />
          </Suspense>
        ) : (
          <PlaceholderAvatar live={live} />
        )}
      </group>
    </group>
  )
}

export default function Scene() {
  const hasModel = useHasModel()
  return (
    <Canvas
      className="scene"
      dpr={[1, 2]}
      camera={{ position: [0, 0, 6], fov: 30 }}
      gl={{ antialias: true, alpha: true }}
      shadows
    >
      <hemisphereLight args={['#fff6e8', '#7d8f6e', 1.3]} />
      <directionalLight
        position={[3, 4, 5]}
        intensity={2.2}
        color="#fff1df"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      <directionalLight position={[-4, 2, -3]} intensity={1.2} color="#dfeee0" />
      <directionalLight position={[0, -2, 4]} intensity={0.35} />
      <Rig hasModel={hasModel} />
      <TechIcons />
    </Canvas>
  )
}
