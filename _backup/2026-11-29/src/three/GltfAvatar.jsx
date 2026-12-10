import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { store, SECTION_IDS } from '../scrollStore'
import { weight } from './keyframes'

// Loads YOUR model from public/models/avatar.glb.
//
// Naming conventions (set these object names in Blender before exporting):
//   Eye_L / Eye_R            → eyeballs; rotated to follow the cursor
//   only_<sectionId>         → shown only around that section, e.g. only_experience (laptop + mug)
//   shape keys smile / open / browUp / browDown → driven by keyframes.js (smile, open, brow)
//   any baked animation      → scrubbed by scroll: start of clip = first section, end = last section
//
// The model is auto-centred and scaled so its height matches the placeholder.

export const AVATAR_URL = '/models/avatar.glb'
const TARGET_HEIGHT = 3.3 // world units, top of hair ≈ +1.85

export default function GltfAvatar({ live }) {
  const { scene, animations } = useGLTF(AVATAR_URL)
  const model = useMemo(() => scene.clone(true), [scene])
  const mixer = useRef()
  const clipDuration = useRef(0)

  const { eyes, props, morphs, waves, fit } = useMemo(() => {
    const eyes = []
    const props = []
    const morphs = []
    const waves = []
    model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true
        o.receiveShadow = true
        if (o.morphTargetDictionary) morphs.push(o)
      }
      if (/^eye[_.]?(l|r|left|right)/i.test(o.name)) eyes.push({ node: o, base: o.quaternion.clone() })
      const m = o.name.match(/^only_(\w+)/)
      if (m) props.push({ node: o, index: SECTION_IDS.indexOf(m[1]), base: o.scale.clone() })
      if (o.name === 'Wave') waves.push({ node: o, base: o.rotation.z })
    })
    // fit to the character only: section props (e.g. the waving arm) must not shift the centre
    const box = new THREE.Box3()
    model.updateWorldMatrix(true, true)
    model.traverse((o) => {
      if (!o.isMesh) return
      for (let p = o; p; p = p.parent) if (/^only_/.test(p.name)) return
      box.expandByObject(o)
    })
    const size = box.getSize(new THREE.Vector3())
    const s = TARGET_HEIGHT / size.y
    const fit = { scale: s, offset: new THREE.Vector3(-(box.min.x + box.max.x) / 2, 1.85 / s - box.max.y, -(box.min.z + box.max.z) / 2) }
    return { eyes, props, morphs, waves, fit }
  }, [model])

  useEffect(() => {
    if (!animations.length) return
    const m = new THREE.AnimationMixer(model)
    animations.forEach((clip) => {
      const a = m.clipAction(clip)
      a.play()
      a.paused = true
      clipDuration.current = Math.max(clipDuration.current, clip.duration)
    })
    mixer.current = m
    return () => m.stopAllAction()
  }, [animations, model])

  const look = useMemo(() => new THREE.Quaternion(), [])
  const euler = useMemo(() => new THREE.Euler(), [])

  useFrame((state) => {
    // waving arm: gentle side-to-side swing around the elbow
    const t = state.clock.elapsedTime
    for (const w of waves) w.node.rotation.z = w.base + Math.sin(t * 5) * 0.14
    if (mixer.current) {
      const t = (store.progress / (SECTION_IDS.length - 1)) * clipDuration.current
      mixer.current.setTime(Math.min(t, clipDuration.current - 1e-4))
    }
    euler.set(-THREE.MathUtils.clamp(live.lookY, -1, 1) * 0.4, THREE.MathUtils.clamp(live.lookX, -1, 1) * 0.55, 0)
    look.setFromEuler(euler)
    for (const e of eyes) e.node.quaternion.copy(e.base).multiply(look)

    // facial expression: shape keys exported from Blender as morph targets
    // (rest pose = skeptical smirk; smile / open / browUp / browDown blend on top)
    const expr = {
      smile: THREE.MathUtils.clamp(live.smile, 0, 1),
      open: THREE.MathUtils.clamp(live.open, 0, 1),
      browUp: Math.max(0, live.brow),
      browDown: Math.max(0, -live.brow),
    }
    for (const m of morphs) {
      for (const name in expr) {
        const i = m.morphTargetDictionary[name]
        if (i !== undefined) m.morphTargetInfluences[i] = expr[name]
      }
    }
    for (const p of props) {
      const w = p.index < 0 ? 1 : weight(store.progress, p.index)
      p.node.visible = w > 0.01
      p.node.scale.copy(p.base).multiplyScalar(Math.max(1e-4, w))
    }
  })

  return (
    <group scale={fit.scale}>
      <primitive object={model} position={fit.offset} />
    </group>
  )
}
