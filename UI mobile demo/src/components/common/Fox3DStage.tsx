import React, { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { FoxBoneOps, FoxIdleVariation } from './foxIdleMotion'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

export type FoxTouchZone = 'head' | 'body' | 'tail'

interface Fox3DStageProps {
  width?: number
  height?: number
  isNightMode?: boolean
  rotationYDeg?: number
  rotationXDeg?: number
  zoom?: number
  equippedCosmetics?: string[]
  interactive?: boolean
  onInteract?: (zone: FoxTouchZone, clipName: string) => void
}

export const Fox3DStage: React.FC<Fox3DStageProps> = ({
  width = 290,
  height = 310,
  isNightMode = false,
  rotationYDeg = 0,
  rotationXDeg = 0,
  zoom = 1,
  equippedCosmetics = [],
  interactive = true,
  onInteract
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [loadFailed, setLoadFailed] = useState(false)

  // Refs synced into the 60fps Three.js render loop without recreating the scene
  const targetRotYRef = useRef((rotationYDeg * Math.PI) / 180)
  const targetRotXRef = useRef((rotationXDeg * Math.PI) / 180)
  const targetZoomRef = useRef(zoom)
  targetRotYRef.current = (rotationYDeg * Math.PI) / 180
  targetRotXRef.current = (rotationXDeg * Math.PI) / 180
  targetZoomRef.current = zoom

  const playOneShotRef = useRef<((clipName: string) => boolean) | null>(null)
  const setBaseClipRef = useRef<((clipName: string) => void) | null>(null)
  const syncCosmeticsRef = useRef<((ids: string[]) => void) | null>(null)
  const bodyClickIdxRef = useRef(0)
  const lastTouchRef = useRef(-Infinity)
  const pointerOverFoxRef = useRef(false)
  const nightModeRef = useRef(isNightMode)
  nightModeRef.current = isNightMode

  const cosmeticsKey = equippedCosmetics.slice().sort().join(',')

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    let disposed = false
    let animFrameId = 0

    // 1. Scene & Camera (True 3D Face-to-Face framing)
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 20)
    const baseCameraZ = 2.25
    camera.position.set(0, 0.48, baseCameraZ)
    camera.lookAt(0, 0.44, 0)

    // 2. Transparent WebGL Renderer
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance'
      })
    } catch {
      setLoadFailed(true)
      return
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.08
    renderer.domElement.style.display = 'block'
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'
    container.innerHTML = ''
    container.appendChild(renderer.domElement)

    // 3. Warm 3-Point Room / Studio Lighting
    const hemiLight = new THREE.HemisphereLight(0xfff7ed, 0xd8a06e, 1.45)
    scene.add(hemiLight)

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.55)
    keyLight.position.set(-2.2, 3.0, 2.6)
    scene.add(keyLight)

    const fillLight = new THREE.DirectionalLight(0xffe8d4, 0.7)
    fillLight.position.set(2.2, 1.6, 2.2)
    scene.add(fillLight)

    const rimLight = new THREE.DirectionalLight(0xc2f0ff, 0.55)
    rimLight.position.set(1.2, 2.2, -2.5)
    scene.add(rimLight)

    // 4. Pivot Group for true 360° rotation
    const pivot = new THREE.Group()
    scene.add(pivot)

    // 5. Animation Mixer & Cosmetic Binding State
    let mixer: THREE.AnimationMixer | null = null
    let foxRootRef: THREE.Object3D | null = null
    const foxBones = new Map<string, THREE.Bone>()
    const actions = new Map<string, THREE.AnimationAction>()
    const attachedCosmetics = new Map<string, THREE.Object3D>()
    let currentBaseName = 'idle'
    let activeAction: THREE.AnimationAction | null = null
    let isPlayingOneShot = false
    let idleVariation: FoxIdleVariation | undefined
    const idleBones: { bone: THREE.Bone; pose: THREE.Quaternion }[] = []
    const idleEyes: { mesh: THREE.Mesh; blink: number; weight: number }[] = []
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

    const loader = new GLTFLoader()

    const switchToBase = (baseName: string, fadeDuration = 0.25) => {
      const target = actions.get(baseName) || actions.get('idle')
      if (!target) return
      currentBaseName = actions.has(baseName) ? baseName : 'idle'
      if (isPlayingOneShot) return
      if (activeAction === target) return

      target.reset()
      target.setLoop(THREE.LoopRepeat, Infinity)
      target.fadeIn(fadeDuration)
      target.play()
      if (activeAction) {
        activeAction.fadeOut(fadeDuration)
      }
      activeAction = target
    }

    const playOneShot = (clipName: string): boolean => {
      const action = actions.get(clipName)
      if (!action || !mixer || isPlayingOneShot || nightModeRef.current) return false

      isPlayingOneShot = true
      action.reset()
      action.setLoop(THREE.LoopOnce, 1)
      action.clampWhenFinished = true
      action.fadeIn(0.18)
      action.play()
      if (activeAction && activeAction !== action) {
        activeAction.fadeOut(0.18)
      }
      activeAction = action
      return true
    }

    // Bind real 3D cosmetic GLBs directly onto Fox's skeleton bones by joint name
    const syncCosmetics = (itemIds: string[]) => {
      if (!foxRootRef || foxBones.size === 0) return
      const desired = new Set(itemIds)

      // Remove unequipped cosmetics
      for (const [id, obj] of attachedCosmetics.entries()) {
        if (!desired.has(id)) {
          foxRootRef.remove(obj)
          attachedCosmetics.delete(id)
        }
      }

      // Load and bind newly equipped cosmetics
      for (const id of desired) {
        if (attachedCosmetics.has(id)) continue
        const placeholder = new THREE.Group()
        attachedCosmetics.set(id, placeholder)

        loader.load(
          `/models/cosmetics/${id}.glb`,
          (cGltf) => {
            if (disposed || !foxRootRef || !attachedCosmetics.has(id)) return

            const group = new THREE.Group()
            group.name = `cosmetic_${id}`
            cGltf.scene.updateMatrixWorld(true)

            const skinnedMeshes: THREE.SkinnedMesh[] = []
            cGltf.scene.traverse((obj) => {
              if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
                skinnedMeshes.push(obj as THREE.SkinnedMesh)
              }
            })

            if (skinnedMeshes.length > 0) {
              for (const srcMesh of skinnedMeshes) {
                const origSkel = srcMesh.skeleton
                const mappedBones: THREE.Bone[] = []
                const mappedInverses: THREE.Matrix4[] = []
                let allFound = true

                for (let i = 0; i < origSkel.bones.length; i++) {
                  const boneName = origSkel.bones[i].name
                  const foxBone = foxBones.get(boneName)
                  if (!foxBone) {
                    allFound = false
                    break
                  }
                  mappedBones.push(foxBone)
                  mappedInverses.push(origSkel.boneInverses[i].clone())
                }

                if (allFound && mappedBones.length > 0) {
                  const boundMesh = new THREE.SkinnedMesh(srcMesh.geometry, srcMesh.material)
                  boundMesh.frustumCulled = false
                  const newSkel = new THREE.Skeleton(mappedBones, mappedInverses)
                  boundMesh.bind(newSkel, srcMesh.bindMatrix.clone())
                  group.add(boundMesh)
                }
              }
            } else {
              group.add(cGltf.scene)
            }

            foxRootRef.add(group)
            attachedCosmetics.set(id, group)
          },
          undefined,
          () => {
            // Silently ignore if cosmetic GLB file doesn't exist for a given ID
            attachedCosmetics.delete(id)
          }
        )
      }
    }

    playOneShotRef.current = playOneShot
    setBaseClipRef.current = (baseName: string) => switchToBase(baseName, 0.35)
    syncCosmeticsRef.current = syncCosmetics

    // 6. Load Core Rigged 3D Fox Model
    loader.load(
      '/models/fox_v2_anim_e2.glb',
      (gltf) => {
        if (disposed) return

        const foxRoot = gltf.scene
        foxRoot.position.set(0, 0, 0)
        foxRoot.rotation.set(0, 0, 0)
        pivot.add(foxRoot)
        foxRootRef = foxRoot

        // Index all skeleton bones for cosmetic binding
        foxRoot.traverse((obj) => {
          if ((obj as THREE.Bone).isBone) {
            foxBones.set(obj.name, obj as THREE.Bone)
          }
        })

        mixer = new THREE.AnimationMixer(foxRoot)
        for (const clip of gltf.animations) {
          actions.set(clip.name, mixer.clipAction(clip))
        }

        mixer.addEventListener('finished', () => {
          isPlayingOneShot = false
          const base = actions.get(currentBaseName) || actions.get('idle')
          if (base && activeAction !== base) {
            base.reset()
            base.setLoop(THREE.LoopRepeat, Infinity)
            base.fadeIn(0.24)
            base.play()
            if (activeAction) activeAction.fadeOut(0.24)
            activeAction = base
          }
        })

        const idleBoneNames = ['NECK', 'EAR_L_01', 'EAR_R_01', 'TAIL_01', 'TAIL_02', 'TAIL_03', 'TAIL_04']
        if (idleBoneNames.every(name => foxBones.has(name))) {
          for (const name of idleBoneNames) {
            idleBones.push({ bone: foxBones.get(name)!, pose: new THREE.Quaternion() })
          }
          foxRoot.traverse(object => {
            const mesh = object as THREE.Mesh
            const blink = mesh.morphTargetDictionary?.Blink
            if (mesh.isMesh && blink !== undefined && mesh.morphTargetInfluences) {
              idleEyes.push({ mesh, blink, weight: 0 })
            }
          })
          idleVariation = new FoxIdleVariation(new FoxBoneOps(foxRoot), Object.fromEntries(foxBones), idleEyes.map(eye => eye.mesh))
        }

        switchToBase('idle', 0.1)
        if (equippedCosmetics.length > 0) {
          syncCosmetics(equippedCosmetics)
        }
        setLoaded(true)

        // Lazily load extra animation modules
        const extraModules = [
          '/models/modules/fox_v2_g3_challenge_social.anim.glb',
          '/models/modules/fox_v2_g2_1_daily_life.anim.glb'
        ]
        for (const url of extraModules) {
          loader.load(
            url,
            (modGltf) => {
              if (disposed || !mixer) return
              for (const clip of modGltf.animations) {
                if (!actions.has(clip.name)) {
                  actions.set(clip.name, mixer.clipAction(clip))
                }
              }
              if (nightModeRef.current && actions.has('sleep_loop')) switchToBase('sleep_loop', 0.35)
            },
            undefined,
            () => {}
          )
        }
      },
      undefined,
      () => {
        if (!disposed) setLoadFailed(true)
      }
    )

    // 7. 60fps Render Loop with Smooth 3D Rotation & Zoom Interpolation
    const clock = new THREE.Clock()
    const animate = () => {
      if (disposed) return
      animFrameId = requestAnimationFrame(animate)
      const delta = Math.min(clock.getDelta(), 0.05)

      if (mixer) mixer.update(delta)

      const idle = actions.get('idle')
      if (idle && idleVariation) {
        for (const { bone, pose } of idleBones) pose.copy(bone.quaternion)
        for (const eye of idleEyes) eye.weight = eye.mesh.morphTargetInfluences![eye.blink]
        idleVariation.enabled = !reducedMotion.matches && !nightModeRef.current
        idleVariation.update(delta, {
          idleWeight: idle.getEffectiveWeight(),
          oneShotWeight: isPlayingOneShot ? activeAction?.getEffectiveWeight() ?? 0 : 0,
          oneShotActive: isPlayingOneShot,
          hovering: pointerOverFoxRef.current,
          pointerDown: false,
          tracking: false,
          idleTime: idle.time
        })
        idle.setEffectiveTimeScale(idleVariation.enabled ? idleVariation.tempo : 1)
        idleVariation.applyBlink(0)
      }

      // Smoothly interpolate real 3D rotation (full 360° Y + gentle X tilt)
      pivot.rotation.y += (targetRotYRef.current - pivot.rotation.y) * 0.24
      pivot.rotation.x += (targetRotXRef.current - pivot.rotation.x) * 0.24

      // Smoothly interpolate real 3D camera zoom
      const desiredZ = baseCameraZ / Math.max(0.65, Math.min(1.85, targetZoomRef.current))
      camera.position.z += (desiredZ - camera.position.z) * 0.2

      renderer.render(scene, camera)
      // The procedural pose is render-only. Restore the mixer pose before advancing again.
      for (const { bone, pose } of idleBones) bone.quaternion.copy(pose)
      for (const { mesh, blink, weight } of idleEyes) mesh.morphTargetInfluences![blink] = weight
    }
    animate()

    return () => {
      disposed = true
      cancelAnimationFrame(animFrameId)
      playOneShotRef.current = null
      setBaseClipRef.current = null
      syncCosmeticsRef.current = null
      if (mixer) mixer.stopAllAction()
      renderer.dispose()
    }
  }, [width, height])

  // Sync night mode
  useEffect(() => {
    if (!loaded) return
    setBaseClipRef.current?.(isNightMode ? 'sleep_loop' : 'idle')
  }, [isNightMode, loaded])

  // Sync equipped 3D cosmetics whenever Wardrobe selection changes
  useEffect(() => {
    if (!loaded) return
    syncCosmeticsRef.current?.(equippedCosmetics)
  }, [cosmeticsKey, loaded])

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!interactive) return
    const rect = e.currentTarget.getBoundingClientRect()
    const relY = (e.clientY - rect.top) / rect.height

    let zone: FoxTouchZone = 'body'
    let clipToPlay = 'wave'

    if (relY < 0.44) {
      zone = 'head'
      clipToPlay = 'head_pet'
    } else if (relY > 0.74) {
      zone = 'tail'
      clipToPlay = 'tail_touch'
    } else {
      zone = 'body'
      const bodyClips = ['wave', 'happy', 'friend_greet', 'photo_reaction']
      clipToPlay = bodyClips[bodyClickIdxRef.current % bodyClips.length]
      bodyClickIdxRef.current += 1
    }

    const now = performance.now()
    if (now - lastTouchRef.current < 600) return
    const play = playOneShotRef.current
    if (!play) return
    if (play(clipToPlay)) {
      lastTouchRef.current = now
      onInteract?.(zone, clipToPlay)
    } else if (zone === 'body' && clipToPlay !== 'happy' && play('happy')) {
      lastTouchRef.current = now
      onInteract?.(zone, 'happy')
    }
  }

  return (
    <div
      style={{
        position: 'relative',
        width,
        height,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none'
      }}
    >
      {(!loaded || loadFailed) && (
        <img
          src="/assets/fox/fox-cp3-center-static.webp"
          alt="Bé Cáo LifeQuest"
          style={{
            position: 'absolute',
            width: Math.min(width, height) * 0.8,
            height: Math.min(width, height) * 0.8,
            objectFit: 'contain',
            pointerEvents: 'none'
          }}
        />
      )}

      <div
        ref={containerRef}
        style={{
          width: '100%',
          height: '100%',
          opacity: loaded && !loadFailed ? 1 : 0,
          transition: 'opacity 0.25s ease',
          pointerEvents: 'none'
        }}
      />

      {/* Tight Hitbox fitted strictly around Fox's body (leaves surrounding room props 100% clickable) */}
      {interactive && (
        <div
          onClick={handleStageClick}
          onPointerEnter={event => { pointerOverFoxRef.current = event.pointerType === 'mouse' }}
          onPointerLeave={() => { pointerOverFoxRef.current = false }}
          title="Chạm đầu, người hoặc chân để tương tác với Fox"
          style={{
            position: 'absolute',
            width: Math.round(width * 0.5),
            height: Math.round(height * 0.62),
            bottom: Math.round(height * 0.1),
            left: '50%',
            transform: 'translateX(-50%)',
            borderRadius: '44% 44% 38% 38%',
            cursor: 'pointer',
            pointerEvents: 'auto',
            zIndex: 5
          }}
        />
      )}
    </div>
  )
}

export default Fox3DStage
