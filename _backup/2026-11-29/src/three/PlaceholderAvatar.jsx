import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { getStickerTextures } from './textures'
import { weight } from './keyframes'
import { store } from '../scrollStore'

// A stylised, fully procedural stand-in for the real avatar.
// Swap it out by dropping a model at public/models/avatar.glb (see README).

const SKIN = '#c98d6c'
const HAIR = '#2a2826'
const SHIRT = '#3d443b'

const HEAD_C = new THREE.Vector3(0, 0.92, 0)
const HEAD_R = new THREE.Vector3(0.54, 0.68, 0.56)

// deterministic random so the hair looks the same every load
function rng(seed) {
  let s = seed
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
}

/** Point + normal on the head ellipsoid for a direction (x right, y up, z forward) */
function onHead(dx, dy, dz, lift = 0.004) {
  const d = new THREE.Vector3(dx, dy, dz).normalize()
  const p = new THREE.Vector3(d.x * HEAD_R.x, d.y * HEAD_R.y, d.z * HEAD_R.z)
  const n = new THREE.Vector3(p.x / HEAD_R.x ** 2, p.y / HEAD_R.y ** 2, p.z / HEAD_R.z ** 2).normalize()
  p.add(HEAD_C).addScaledVector(n, lift)
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n)
  return { p, q, n }
}

function Hair() {
  const tufts = useMemo(() => {
    const r = rng(7)
    const out = []
    for (let i = 0; i < 70; i++) {
      const theta = r() * 1.25 // angle from the top of the head
      const phi = r() * Math.PI * 2
      const front = Math.cos(phi) // +1 = forehead side
      // keep the forehead / face clear
      if (front > 0.3 && theta > 0.75) continue
      const dx = Math.sin(theta) * Math.sin(phi)
      const dz = Math.sin(theta) * Math.cos(phi)
      const dy = Math.cos(theta) - (front < -0.2 ? 0.35 : 0)
      const { p, q } = onHead(dx, dy, dz, 0.02)
      const s = 0.16 + r() * 0.13
      out.push({ p, q, s, rot: r() * Math.PI })
    }
    // spiky tufts on top
    for (let i = 0; i < 16; i++) {
      const phi = r() * Math.PI * 2
      const theta = r() * 0.8
      const { p, n } = onHead(Math.sin(theta) * Math.sin(phi), Math.cos(theta), Math.sin(theta) * Math.cos(phi), 0.1)
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n.clone().add(new THREE.Vector3((r() - 0.5) * 0.6, 0.3, (r() - 0.3) * 0.6)).normalize())
      out.push({ p, q, s: 0, cone: 0.09 + r() * 0.07, h: 0.22 + r() * 0.18 })
    }
    return out
  }, [])

  return (
    <group>
      {tufts.map((t, i) =>
        t.cone ? (
          <mesh key={i} position={t.p} quaternion={t.q} castShadow>
            <coneGeometry args={[t.cone, t.h, 7]} />
            <meshStandardMaterial color={HAIR} roughness={0.85} />
          </mesh>
        ) : (
          <mesh key={i} position={t.p} quaternion={t.q} scale={[t.s * 1.15, t.s, t.s * 0.75]} rotation-z={t.rot} castShadow>
            <sphereGeometry args={[1, 14, 12]} />
            <meshStandardMaterial color={HAIR} roughness={0.85} />
          </mesh>
        ),
      )}
    </group>
  )
}

function Stickers() {
  const tex = getStickerTextures()
  const items = useMemo(
    () => [
      { t: tex.js, d: [-0.28, 0.62, 1], w: 0.15, h: 0.15, rz: 0.08 },
      { t: tex.react, d: [0.42, 0.62, 1], w: 0.14, h: 0.14, rz: 0 },
      { t: tex.html, d: [0.95, 0.2, 0.75], w: 0.1, h: 0.12, rz: -0.2 },
      { t: tex.blob1, d: [-0.6, 0.6, 1], w: 0.07, h: 0.09, rz: 0.3 },
      { t: tex.reactWord, d: [-0.5, -0.12, 1], w: 0.2, h: 0.08, rz: 0.08 },
      { t: tex.bolt, d: [0.08, -0.02, 1], w: 0.1, h: 0.1, rz: 0.2 },
      { t: tex.love, d: [0.55, -0.18, 1], w: 0.24, h: 0.085, rz: -0.06 },
      { t: tex.blob2, d: [-0.72, -0.3, 0.9], w: 0.09, h: 0.09, rz: 0 },
      { t: tex.blob3, d: [-0.55, -0.35, 1], w: 0.06, h: 0.06, rz: 0 },
      { t: tex.warn, d: [0.72, -0.5, 0.9], w: 0.09, h: 0.09, rz: 0.2 },
    ],
    [tex],
  )
  return items.map((s, i) => {
    const { p, q } = onHead(...s.d, 0.006)
    return (
      <group key={i} position={p} quaternion={q}>
        <mesh rotation-z={s.rz}>
          <planeGeometry args={[s.w, s.h]} />
          <meshStandardMaterial map={s.t} transparent alphaTest={0.05} roughness={0.5} polygonOffset polygonOffsetFactor={-2} />
        </mesh>
      </group>
    )
  })
}

function Eye({ side, eyeRef }) {
  return (
    <group position={[side * 0.2, 0.96, 0.42]}>
      {/* eyeball — rotated to look around */}
      <group ref={eyeRef}>
        <mesh>
          <sphereGeometry args={[0.135, 32, 24]} />
          <meshPhysicalMaterial color="#f4f1ea" roughness={0.15} clearcoat={1} />
        </mesh>
        <mesh position={[0, 0, 0.105]} scale={[1, 1, 0.45]}>
          <sphereGeometry args={[0.072, 24, 16]} />
          <meshStandardMaterial color="#4a3324" roughness={0.3} />
        </mesh>
        <mesh position={[0, 0, 0.128]} scale={[1, 1, 0.4]}>
          <sphereGeometry args={[0.04, 16, 12]} />
          <meshStandardMaterial color="#0d0b0a" roughness={0.1} />
        </mesh>
        <mesh position={[0.025, 0.03, 0.135]}>
          <sphereGeometry args={[0.012, 8, 8]} />
          <meshBasicMaterial color="#fff" />
        </mesh>
      </group>
      {/* heavy upper lid gives the cartoon look */}
      <mesh rotation-x={-0.25}>
        <sphereGeometry args={[0.142, 32, 16, 0, Math.PI * 2, 0, 0.95]} />
        <meshStandardMaterial color={SKIN} roughness={0.6} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

export default function PlaceholderAvatar({ live }) {
  const eyeL = useRef()
  const eyeR = useRef()
  const browL = useRef()
  const browR = useRef()
  const smile = useRef()
  const mouthOpen = useRef()
  const props = useRef()

  useFrame(() => {
    const lx = THREE.MathUtils.clamp(live.lookX, -1, 1)
    const ly = THREE.MathUtils.clamp(live.lookY, -1, 1)
    for (const e of [eyeL.current, eyeR.current]) {
      e.rotation.y = lx * 0.55
      e.rotation.x = -ly * 0.4
    }
    browL.current.position.y = 1.16 + live.brow * 0.035
    browR.current.position.y = 1.16 + live.brow * 0.035
    // capsules are vertical by default → +π/2 lays them flat
    browL.current.rotation.z = Math.PI / 2 - 0.12 - live.brow * 0.1
    browR.current.rotation.z = Math.PI / 2 + 0.12 + live.brow * 0.1 + (live.brow < 0 ? live.brow * 0.3 : 0) // one-sided smirk brow
    smile.current.scale.set(1, 0.4 + live.smile * 0.7, 1)
    smile.current.visible = live.open < 0.5
    const o = Math.max(0.0001, live.open)
    mouthOpen.current.scale.set(1.25, o, 0.5)
    mouthOpen.current.visible = live.open >= 0.5
    // laptop & mug only during the experience section
    const w = weight(store.progress, 2)
    props.current.scale.setScalar(Math.max(0.0001, w))
    props.current.visible = w > 0.01
  })

  return (
    <group>
      {/* head */}
      <mesh position={HEAD_C} scale={HEAD_R} castShadow>
        <sphereGeometry args={[1, 64, 48]} />
        <meshStandardMaterial color={SKIN} roughness={0.55} />
      </mesh>
      {/* ears */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.53, 0.9, -0.02]} scale={[0.07, 0.15, 0.11]}>
          <sphereGeometry args={[1, 20, 16]} />
          <meshStandardMaterial color="#c2846a" roughness={0.6} />
        </mesh>
      ))}
      {/* nose */}
      <mesh position={[0, 0.8, 0.56]} scale={[0.085, 0.1, 0.1]}>
        <sphereGeometry args={[1, 24, 16]} />
        <meshStandardMaterial color="#c4816a" roughness={0.5} />
      </mesh>

      <Eye side={-1} eyeRef={eyeL} />
      <Eye side={1} eyeRef={eyeR} />

      {/* brows */}
      <mesh ref={browL} position={[-0.21, 1.16, 0.5]} rotation={[-0.3, -0.25, -0.12]}>
        <capsuleGeometry args={[0.03, 0.17, 6, 12]} />
        <meshStandardMaterial color={HAIR} roughness={0.9} />
      </mesh>
      <mesh ref={browR} position={[0.21, 1.16, 0.5]} rotation={[-0.3, 0.25, 0.12]}>
        <capsuleGeometry args={[0.03, 0.17, 6, 12]} />
        <meshStandardMaterial color={HAIR} roughness={0.9} />
      </mesh>

      {/* mouth: smile arc + open mouth */}
      <group position={[0.02, 0.62, 0.5]} rotation-x={-0.35}>
        <mesh ref={smile} rotation-z={Math.PI + 0.12}>
          <torusGeometry args={[0.11, 0.016, 8, 32, Math.PI * 0.8]} />
          <meshStandardMaterial color="#7a3f35" roughness={0.6} />
        </mesh>
        <mesh ref={mouthOpen} position={[0, -0.02, 0]}>
          <sphereGeometry args={[0.1, 24, 16]} />
          <meshStandardMaterial color="#4a1d1d" roughness={0.7} />
        </mesh>
      </group>

      <Hair />
      <Stickers />

      {/* neck */}
      <mesh position={[0, 0.22, -0.02]}>
        <cylinderGeometry args={[0.17, 0.2, 0.6, 24]} />
        <meshStandardMaterial color="#bf8466" roughness={0.6} />
      </mesh>
      {/* t-shirt */}
      <mesh position={[0, -0.72, -0.05]} scale={[1.55, 1, 0.75]} castShadow>
        <capsuleGeometry args={[0.55, 0.9, 12, 32]} />
        <meshStandardMaterial color={SHIRT} roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.0, -0.03]} rotation-x={Math.PI / 2 + 0.15} scale={[1, 0.8, 1]}>
        <torusGeometry args={[0.23, 0.045, 12, 32]} />
        <meshStandardMaterial color={SHIRT} roughness={0.9} />
      </mesh>

      {/* experience props: laptop + mug */}
      <group ref={props} position={[0, -0.55, 0.95]}>
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[1.0, 0.035, 0.66]} />
          <meshStandardMaterial color="#b9bcbf" metalness={0.6} roughness={0.35} />
        </mesh>
        <group position={[0, 0.02, 0.33]} rotation-x={0.25}>
          <mesh position={[0, 0.33, 0]}>
            <boxGeometry args={[1.0, 0.66, 0.025]} />
            <meshStandardMaterial color="#c9cbce" metalness={0.6} roughness={0.3} />
          </mesh>
        </group>
        <mesh position={[0.78, 0.08, 0.2]}>
          <cylinderGeometry args={[0.09, 0.08, 0.2, 24]} />
          <meshStandardMaterial color="#e6dfd2" roughness={0.5} />
        </mesh>
      </group>
    </group>
  )
}
