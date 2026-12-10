import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { store } from '../scrollStore'
import { weight } from './keyframes'
import { labelTexture } from './textures'

// Floating 3D logos that pop in around the avatar on the "Tech Stack" section.
const TECH_INDEX = 4

function ReactAtom() {
  return (
    <group>
      {[0, 1, 2].map((i) => (
        <mesh key={i} rotation-z={(i * Math.PI) / 3} scale={[1, 0.38, 1]}>
          <torusGeometry args={[0.42, 0.045, 16, 64]} />
          <meshPhysicalMaterial color="#5cb8e6" roughness={0.25} clearcoat={1} />
        </mesh>
      ))}
      <mesh>
        <sphereGeometry args={[0.09, 24, 16]} />
        <meshPhysicalMaterial color="#5cb8e6" roughness={0.25} clearcoat={1} />
      </mesh>
    </group>
  )
}

function Angular() {
  const tex = useMemo(() => labelTexture('A', { font: 'bold 300px Inter, Arial' }), [])
  return (
    <group>
      <mesh rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.36, 0.36, 0.16, 6]} />
        <meshPhysicalMaterial color="#d5323d" roughness={0.3} clearcoat={0.8} />
      </mesh>
      <mesh position-z={0.082}>
        <planeGeometry args={[0.5, 0.5]} />
        <meshStandardMaterial map={tex} transparent color="#f3f3f3" metalness={0.3} roughness={0.3} />
      </mesh>
    </group>
  )
}

function NextJs() {
  const tex = useMemo(() => labelTexture('NEXT', { font: 'bold 150px Inter, Arial', sub: '.JS' }), [])
  return (
    <group>
      <mesh rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.42, 0.42, 0.1, 48]} />
        <meshPhysicalMaterial color="#0c0c0c" roughness={0.3} clearcoat={1} />
      </mesh>
      <mesh>
        <torusGeometry args={[0.43, 0.05, 16, 64]} />
        <meshStandardMaterial color="#efefe9" roughness={0.4} />
      </mesh>
      <mesh position-z={0.052}>
        <planeGeometry args={[0.7, 0.7]} />
        <meshBasicMaterial map={tex} transparent />
      </mesh>
    </group>
  )
}

function NodeHex() {
  return (
    <group>
      <mesh rotation-z={Math.PI / 6}>
        <torusGeometry args={[0.34, 0.08, 6, 6]} />
        <meshPhysicalMaterial color="#62a947" roughness={0.35} clearcoat={0.6} />
      </mesh>
      <mesh rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.17, 0.17, 0.2, 6]} />
        <meshPhysicalMaterial color="#4f8f3a" roughness={0.35} clearcoat={0.6} />
      </mesh>
    </group>
  )
}

function Prism() {
  const edges = useMemo(() => new THREE.EdgesGeometry(new THREE.TetrahedronGeometry(0.42)), [])
  const tubes = useMemo(() => {
    const pos = edges.attributes.position
    const out = []
    for (let i = 0; i < pos.count; i += 2) {
      const a = new THREE.Vector3().fromBufferAttribute(pos, i)
      const b = new THREE.Vector3().fromBufferAttribute(pos, i + 1)
      const mid = a.clone().add(b).multiplyScalar(0.5)
      const len = a.distanceTo(b)
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())
      out.push({ mid, len, q })
    }
    return out
  }, [edges])
  return (
    <group>
      {tubes.map((t, i) => (
        <mesh key={i} position={t.mid} quaternion={t.q}>
          <cylinderGeometry args={[0.025, 0.025, t.len, 10]} />
          <meshStandardMaterial color="#8f9696" metalness={0.9} roughness={0.25} />
        </mesh>
      ))}
    </group>
  )
}

const ICONS = [
  { C: ReactAtom, x: -0.62, y: -0.28, s: 0.9, spin: 0.4, delay: 0 },
  { C: Angular, x: -0.4, y: -0.6, s: 0.85, spin: -0.3, delay: 0.08 },
  { C: NextJs, x: 0.46, y: 0.52, s: 0.9, spin: 0.25, delay: 0.04 },
  { C: Prism, x: 0.72, y: 0.02, s: 0.85, spin: 0.5, delay: 0.12 },
  { C: NodeHex, x: 0.5, y: -0.62, s: 0.9, spin: -0.35, delay: 0.16 },
]

export default function TechIcons() {
  const refs = useRef([])
  const { viewport, size } = useThree()
  const mobile = size.width / size.height < 0.85

  useFrame((state) => {
    const t = state.clock.elapsedTime
    ICONS.forEach((icon, i) => {
      const g = refs.current[i]
      if (!g) return
      // staggered pop-in
      const w = THREE.MathUtils.clamp((weight(store.progress, TECH_INDEX) - icon.delay) / (1 - icon.delay), 0, 1)
      const pop = w * w * (3 - 2 * w)
      const targetS = icon.s * pop * (mobile ? 0.6 : 1)
      g.scale.setScalar(THREE.MathUtils.lerp(g.scale.x, Math.max(1e-4, targetS), 0.15))
      g.visible = g.scale.x > 0.01
      const spreadX = mobile ? 0.85 : 1
      g.position.set(
        icon.x * spreadX * (viewport.width / 2) + Math.sin(t * 0.7 + i) * 0.05,
        icon.y * (viewport.height / 2) + Math.sin(t * 1.1 + i * 2) * 0.08 + (1 - pop) * -0.6,
        0.6,
      )
      g.rotation.y = Math.sin(t * icon.spin + i) * 0.6 + store.mouse.x * 0.3
      g.rotation.x = Math.cos(t * icon.spin * 0.8 + i) * 0.3 - store.mouse.y * 0.2
    })
  })

  return ICONS.map(({ C }, i) => (
    <group key={i} ref={(el) => (refs.current[i] = el)} scale={0.0001}>
      <C />
    </group>
  ))
}
