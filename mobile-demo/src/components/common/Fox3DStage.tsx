import React, { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

export type FoxTouchZone = 'head' | 'body' | 'tail'

interface Fox3DStageProps {
  width?: number
  height?: number
  isNightMode?: boolean
  onInteract?: (zone: FoxTouchZone, clipName: string) => void
}

export const Fox3DStage: React.FC<Fox3DStageProps> = ({
  width = 290,
  height = 310,
  isNightMode = false,
  onInteract
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [loadFailed, setLoadFailed] = useState(false)

  // Refs for triggering animations from React click/prop changes
  const playOneShotRef = useRef<((clipName: string) => boolean) | null>(null)
  const setBaseClipRef = useRef<((clipName: string) => void) | null>(null)
  const bodyClickIdxRef = useRef(0)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    let disposed = false
    let animFrameId = 0

    // 1. Scene & Camera (Face-to-Face framing)
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 20)
    camera.position.set(0, 0.48, 2.25)
    camera.lookAt(0, 0.44, 0)

    // 2. Transparent WebGL Renderer
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' })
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

    // 3. Warm Sunlit Room Lighting
    const hemiLight = new THREE.HemisphereLight(0xfff7ed, 0xd8a06e, 1.45)
    scene.add(hemiLight)

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.55)
    keyLight.position.set(-2.2, 3.0, 2.6) // Matches sunlit window on left
    scene.add(keyLight)

    const fillLight = new THREE.DirectionalLight(0xffe8d4, 0.65)
    fillLight.position.set(2.0, 1.5, 2.2)
    scene.add(fillLight)

    const rimLight = new THREE.DirectionalLight(0xc2f0ff, 0.48)
    rimLight.position.set(1.5, 2.2, -2.2)
    scene.add(rimLight)

    // 4. Animation Mixer & Clip Registry
    let mixer: THREE.AnimationMixer | null = null
    const actions = new Map<string, THREE.AnimationAction>()
    let currentBaseName = 'idle'
    let activeAction: THREE.AnimationAction | null = null
    let isPlayingOneShot = false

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
      if (!action || !mixer) return false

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

    playOneShotRef.current = playOneShot
    setBaseClipRef.current = (baseName: string) => {
      isPlayingOneShot = false
      switchToBase(baseName, 0.35)
    }

    // 5. Load Core Rigged 3D Fox Model (fox_v2_anim_e2.glb)
    const loader = new GLTFLoader()
    loader.load(
      '/models/fox_v2_anim_e2.glb',
      (gltf) => {
        if (disposed) return

        const foxRoot = gltf.scene
        // Ensure Fox faces directly forward toward the camera (+Z)
        foxRoot.position.set(0, 0, 0)
        foxRoot.rotation.set(0, 0, 0)
        scene.add(foxRoot)

        mixer = new THREE.AnimationMixer(foxRoot)

        // Register all core clips (idle, walk, run, happy, wave, head_pet, tail_touch)
        for (const clip of gltf.animations) {
          const action = mixer.clipAction(clip)
          actions.set(clip.name, action)
        }

        // Return smoothly to current base clip whenever a one-shot finishes
        mixer.addEventListener('finished', () => {
          isPlayingOneShot = false
          const base = actions.get(currentBaseName) || actions.get('idle')
          if (base && activeAction !== base) {
            base.reset()
            base.setLoop(THREE.LoopRepeat, Infinity)
            base.fadeIn(0.24)
            base.play()
            if (activeAction) {
              activeAction.fadeOut(0.24)
            }
            activeAction = base
          }
        })

        // Start in natural face-to-face idle loop
        switchToBase(isNightMode ? 'sleep_loop' : 'idle', 0.1)
        setLoaded(true)

        // Lazily load extra animation modules so Fox has rich natural interactions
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
            },
            undefined,
            () => {
              // Ignore optional module load failure silently
            }
          )
        }
      },
      undefined,
      () => {
        if (!disposed) setLoadFailed(true)
      }
    )

    // 6. Render Loop
    const clock = new THREE.Clock()
    const animate = () => {
      if (disposed) return
      animFrameId = requestAnimationFrame(animate)
      const delta = Math.min(clock.getDelta(), 0.05)
      if (mixer) mixer.update(delta)
      renderer.render(scene, camera)
    }
    animate()

    return () => {
      disposed = true
      cancelAnimationFrame(animFrameId)
      playOneShotRef.current = null
      setBaseClipRef.current = null
      if (mixer) mixer.stopAllAction()
      renderer.dispose()
    }
  }, [width, height])

  // Switch between idle & sleep_loop when Day/Night changes
  useEffect(() => {
    if (!loaded) return
    setBaseClipRef.current?.(isNightMode ? 'sleep_loop' : 'idle')
  }, [isNightMode, loaded])

  // Natural multi-zone touch interaction on the 3D Fox
  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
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
      const candidate = bodyClips[bodyClickIdxRef.current % bodyClips.length]
      bodyClickIdxRef.current += 1
      clipToPlay = candidate
    }

    const played = playOneShotRef.current?.(clipToPlay)
    if (!played) {
      // Fallback to guaranteed core clip if optional module hasn't loaded yet
      const fallbackClip = zone === 'head' ? 'head_pet' : zone === 'tail' ? 'tail_touch' : 'happy'
      playOneShotRef.current?.(fallbackClip)
      onInteract?.(zone, fallbackClip)
      return
    }
    onInteract?.(zone, clipToPlay)
  }

  return (
    <div
      onClick={handleStageClick}
      style={{
        position: 'relative',
        width,
        height,
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}
      title="Chạm đầu, người hoặc chân để tương tác với Fox"
    >
      {/* Fallback image while GLB loads or if WebGL is unavailable */}
      {(!loaded || loadFailed) && (
        <img
          src="/assets/fox/fox-cp3-center-anim.webp"
          alt="Bé Cáo LifeQuest"
          style={{
            position: 'absolute',
            width: 230,
            height: 230,
            objectFit: 'contain',
            pointerEvents: 'none'
          }}
        />
      )}

      {/* Real 3D WebGL Canvas */}
      <div
        ref={containerRef}
        style={{
          width: '100%',
          height: '100%',
          opacity: loaded && !loadFailed ? 1 : 0,
          transition: 'opacity 0.25s ease'
        }}
      />
    </div>
  )
}

export default Fox3DStage
