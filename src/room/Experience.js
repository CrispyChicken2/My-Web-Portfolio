import * as THREE from 'three'
import { CSS3DRenderer } from 'three/addons/renderers/CSS3DRenderer.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { palette } from './palette'
import { MOVES, createCamera, createRig } from './camera'
import { createScreen } from './screen'
import { createAudio } from './audio'
import { clamp01 } from './framing'
import { QUALITY, createQuality } from './quality'
import { buildRoom } from './world/room'
import { buildCables, buildDesk } from './world/desk'
import { buildMonitor } from './world/monitor'
import { KEYBOARD_X, buildKeyboard } from './world/keyboard'
import { buildMouse } from './world/mouse'
import { buildComputer } from './world/computer'
import { buildChair } from './world/chair'
import { buildProps } from './world/props'
import { buildDogCorner } from './world/dogbed'
import { buildLaundry, buildSlippers } from './world/laundry'
import { buildEnvironment, buildLighting } from './world/lighting'
import { mergeRigid, mergeStatic } from './world/merge'

// The Room: builds the scene, runs the loop, and wires the Visitor's input
// to the camera, the keyboard, the mouse and the sound.
//
// It owns no interface of its own. The loader, the overlay and the start
// button are React (./ui), and they talk to the Room through `events` and
// the handful of methods below.

const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()))

// The character a key on the overlay stands for, as the code of the key
// that types it — so the overlay typing itself out presses real keys.
function codeFor(character) {
  if (/[a-z]/i.test(character)) return `Key${character.toUpperCase()}`
  if (/[0-9]/.test(character)) return `Digit${character}`
  const map = { ' ': 'Space', ':': 'Semicolon', '.': 'Period', ',': 'Comma', '-': 'Minus', '/': 'Slash', '&': 'Digit7', "'": 'Quote' }
  return map[character] ?? null
}

export class Experience {
  constructor({ mount, events, reducedMotion }) {
    this.mount = mount
    this.events = events
    this.reducedMotion = reducedMotion
    this.started = false
    this.muted = readMuted()
    this.screenLevel = 0
    this.screenTarget = 0
  }

  async build(report) {
    // --- the engine ------------------------------------------------------
    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.05
    renderer.shadowMap.enabled = true
    // Not PCFSoftShadowMap: three.js has retired it, and swaps it for this
    // one on the first shadow pass — which would throw away every shader
    // compiled for the old type in build(), and compile them all again.
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.setSize(window.innerWidth, window.innerHeight)
    renderer.domElement.className = 'room-canvas'
    this.mount.appendChild(renderer.domElement)
    renderer.domElement.addEventListener('webglcontextlost', (event) => {
      event.preventDefault()
      this.events.emit('lost')
    })
    this.renderer = renderer

    const css = new CSS3DRenderer()
    css.setSize(window.innerWidth, window.innerHeight)
    css.domElement.className = 'room-css'
    this.mount.appendChild(css.domElement)
    this.css = css

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(palette.night)
    scene.fog = new THREE.Fog(palette.night, 520, 1300)
    this.scene = scene
    this.cssScene = new THREE.Scene()
    const camera = createCamera()
    this.camera = camera
    report('engine')
    await frame()

    // --- the world ---------------------------------------------------------
    const noAO = []
    scene.add(buildRoom())
    report('room')
    await frame()

    scene.add(buildDesk(), buildCables())
    report('desk')
    await frame()

    const { monitor, anchor } = buildMonitor()
    scene.add(monitor)
    scene.updateMatrixWorld(true)
    this.anchor = anchor

    // The Screen's page starts loading now, while the rest of the Room is
    // built. A CSS3D object only enters the document when it is first
    // rendered, so it is rendered once here; otherwise the iframe would not
    // load until the build had finished.
    const screen = createScreen(anchor, {
      onEnter: () => this.enterMonitor(),
      onLeave: () => this.leaveMonitor(),
      onKey: (code, down, repeat) => this.key(code, down, repeat),
      onPointer: (u, v) => this.mouse.point(u, v),
      onButton: (down) => {
        this.mouse.button(down)
        this.audio.click(down)
      },
      onMessage: (message) => this.message(message),
    })
    screen.place()
    this.cssScene.add(screen.object)
    this.screen = screen
    const screenLoaded = new Promise((resolve) => screen.iframe.addEventListener('load', resolve, { once: true }))
    css.render(this.cssScene, camera)
    report('monitor')
    await frame()

    const keyboard = buildKeyboard()
    const mouse = buildMouse()
    scene.add(keyboard.keyboard, mouse.mouse)
    noAO.push(keyboard.keyboard.children.at(-1))
    this.keyboard = keyboard
    this.mouse = mouse
    report('keyboard')
    await frame()

    const computer = buildComputer()
    scene.add(computer.computer)
    noAO.push(...computer.noAO)
    this.computer = computer
    report('computer')
    await frame()

    const chair = buildChair()
    scene.add(chair.chair)
    report('chair')
    await frame()

    const props = buildProps({ keyboardX: KEYBOARD_X })
    scene.add(props.props)
    noAO.push(...props.noAO)
    this.props = props
    const corner = buildDogCorner()
    const slippers = buildSlippers()
    scene.add(corner.corner, buildLaundry(), slippers.slippers)
    noAO.push(...corner.noAO, ...slippers.noAO)
    this.dog = corner
    report('props')
    await frame()

    const lighting = buildLighting(anchor)
    scene.add(lighting.lights)
    this.lighting = lighting
    await buildEnvironment(renderer, scene)
    report('lighting')
    await frame()

    // --- the camera and the Screen ----------------------------------------
    scene.updateMatrixWorld(true)
    // The dog's bed: where the dog Viewpoint looks, and the invisible
    // ellipsoid round the bed the pointer is tested against (cheaper than
    // the dog's own mesh, and a little larger, so the hover is easy to find).
    const bed = corner.corner.getObjectByName('dog-bed')
    const centre = bed.localToWorld(new THREE.Vector3(0, 16, 2))
    const from = new THREE.Vector3(-0.62, 0.52, 0.58).normalize()
    this.dogHit = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial())
    this.dogHit.position.copy(bed.localToWorld(new THREE.Vector3(0, 12, 0)))
    this.dogHit.quaternion.copy(bed.getWorldQuaternion(new THREE.Quaternion()))
    this.dogHit.scale.set(50, 26, 40)
    this.dogHit.updateMatrixWorld(true)
    this.rig = createRig(camera, anchor, { reducedMotion: this.reducedMotion, dog: { centre, from } })
    this.audio = createAudio()
    this.audio.setMuted(this.muted)

    await Promise.race([screenLoaded, new Promise((resolve) => setTimeout(resolve, 6000))])
    report('screen')
    await frame()

    // --- one mesh per material for everything that never moves ------------
    noAO.forEach((object) => {
      object.userData.keep = true
    })
    mergeStatic(scene)
    mergeRigid(scene)
    this.furs = []
    scene.traverse((object) => {
      if (object.name.endsWith('-fur')) this.furs.push(object)
    })

    // --- post-processing ---------------------------------------------------
    // The step to draw at, and the watch that steps it down: ./quality.js.
    this.quality = createQuality({
      gl: renderer.getContext(),
      navigator,
      search: window.location.search,
      deadline: MOVES.start.duration / 1000,
    })
    this.setupComposer(noAO)
    this.applyQuality()
    this.rig.update(0)
    // Every shader, compiled before the first frame for the state that frame
    // draws in: into the composer's target, not straight to the canvas. A
    // shader compiled for any other state is compiled again by the first
    // frame, and on a first visit that alone held the Start card back by
    // twenty seconds.
    renderer.setRenderTarget(this.composer.readBuffer)
    await renderer.compileAsync(scene, camera)
    renderer.setRenderTarget(null)
    this.compiled = programsOf(renderer, scene)
    report('shaders')

    this.listen()
    this.clock = new THREE.Timer()
    this.clock.connect?.(document)
    renderer.setAnimationLoop((time) => this.tick(time))
  }

  setupComposer(noAO) {
    const { renderer, scene, camera } = this
    const target = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, {
      type: THREE.HalfFloatType,
      samples: 4,
    })
    const composer = new EffectComposer(renderer, target)
    composer.addPass(new RenderPass(scene, camera))

    const ao = new GTAOPass(scene, camera, window.innerWidth, window.innerHeight)
    ao.updateGtaoMaterial({ radius: 9, distanceExponent: 1.6, thickness: 4, scale: 1.1, samples: 16 })
    ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 })
    ao.blendIntensity = 0.85
    // Glass, mesh, steam and legends are see-through: they must not occlude
    // what is behind them in the ambient-occlusion pass.
    const render = ao.render.bind(ao)
    ao.render = (...args) => {
      noAO.forEach((object) => {
        object.userData.wasVisible = object.visible
        object.visible = false
      })
      render(...args)
      noAO.forEach((object) => {
        object.visible = object.userData.wasVisible
      })
    }
    composer.addPass(ao)

    const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.55, 0.55, 0.92)
    composer.addPass(bloom)
    composer.addPass(new OutputPass())

    this.composer = composer
    this.passes = { ao, bloom }
  }

  applyQuality() {
    const quality = QUALITY[this.quality.step]
    const ratio = Math.min(window.devicePixelRatio || 1, quality.pixelRatio)
    this.renderer.setPixelRatio(ratio)
    this.composer.setPixelRatio(ratio)
    this.composer.setSize(window.innerWidth, window.innerHeight)
    this.passes.ao.enabled = quality.ao
    this.passes.bloom.enabled = quality.bloom
    this.furs.forEach((fur) => {
      fur.visible = quality.fur
    })
    this.scene.traverse((object) => {
      if (!object.isLight || !object.castShadow || object.shadow.mapSize.x === quality.shadow) return
      object.shadow.mapSize.set(quality.shadow, quality.shadow)
      object.shadow.map?.dispose()
      object.shadow.map = null
    })
    this.renderer.shadowMap.needsUpdate = true
  }

  listen() {
    this.onResize = () => {
      const { innerWidth: width, innerHeight: height } = window
      this.camera.aspect = width / height
      this.camera.updateProjectionMatrix()
      this.renderer.setSize(width, height)
      this.composer.setSize(width, height)
      this.css.setSize(width, height)
    }
    window.addEventListener('resize', this.onResize)

    // Pointing at the dog takes the camera to him, the way pointing at the
    // monitor does; pointing away brings it back to where it came from.
    const ray = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    const overDog = (event) => {
      ndc.set((event.clientX / window.innerWidth) * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1)
      ray.setFromCamera(ndc, this.camera)
      return ray.intersectObject(this.dogHit, false).length > 0
    }

    window.addEventListener('pointermove', (event) => {
      this.rig.setPointer((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1)
      if (!this.started || event.target.closest?.('[data-ui]')) return
      const view = this.rig.view
      const over = overDog(event)
      this.renderer.domElement.style.cursor = over && view !== 'monitor' ? 'zoom-in' : ''
      if (over && (view === 'idle' || view === 'desk')) this.enterDog()
      else if (!over && view === 'dog') this.leaveDog()
    })

    // A press anywhere that is not the Screen or the overlay moves between
    // standing back and sitting at the desk.
    window.addEventListener('pointerdown', (event) => {
      if (!this.started) return
      if (event.target.closest?.('[data-ui]')) return
      if (this.screen.container.contains(event.target)) return
      const view = this.rig.view
      if (view === 'idle') this.go('desk', MOVES.toggle)
      else if (view === 'desk') this.go('idle', MOVES.toggle)
      else if (view === 'monitor') this.go('desk', MOVES.leaveMonitor)
      // a tap on the dog on a touch screen goes to him; a tap elsewhere comes back
      else if (view === 'dog' && !overDog(event)) this.leaveDog()
      if (event.pointerType === 'touch' && view !== 'dog' && overDog(event)) this.enterDog()
    })

    window.addEventListener('keydown', (event) => this.keyboard.press(event.code, true))
    window.addEventListener('keyup', (event) => this.keyboard.press(event.code, false))
  }

  go(view, move) {
    this.rig.go(view, move)
    this.events.emit('view', view)
  }

  // --- the Visitor ---------------------------------------------------------

  start() {
    if (this.started) return
    this.started = true
    this.audio.start()
    this.go('idle', MOVES.start)
    setTimeout(() => this.powerOn(), this.reducedMotion ? 0 : 700)
  }

  powerOn() {
    this.screenTarget = 1
    this.screen.powerOn()
    this.screen.send({ type: 'screen:audio', muted: this.muted })
  }

  enterMonitor() {
    if (!this.started) return
    this.go('monitor', MOVES.enterMonitor)
  }

  leaveMonitor() {
    if (!this.started || this.rig.view !== 'monitor') return
    this.go('desk', MOVES.leaveMonitor)
  }

  enterDog() {
    if (!this.started || this.rig.view === 'dog') return
    this.returnFromDog = this.rig.view === 'desk' ? 'desk' : 'idle'
    this.go('dog', MOVES.enterDog)
  }

  leaveDog() {
    if (!this.started || this.rig.view !== 'dog') return
    this.go(this.returnFromDog ?? 'idle', MOVES.leaveDog)
  }

  key(code, down, repeat) {
    this.keyboard.press(code, down)
    if (!repeat) this.audio.key(code, down)
    // Esc steps back from the monitor, for a Visitor who came in by keyboard.
    if (code === 'Escape' && down && this.rig.view === 'monitor') this.go('desk', MOVES.leaveMonitor)
  }

  // The overlay types itself out on the Room's keyboard.
  type(character) {
    const code = codeFor(character)
    if (code) this.keyboard.tap(code)
    this.audio.tick()
  }

  setMuted(muted) {
    this.muted = muted
    this.audio.setMuted(muted)
    writeMuted(muted)
    this.screen?.send({ type: 'screen:audio', muted })
    this.events.emit('muted', muted)
  }

  message(message) {
    if (message.type === 'screen:hello') {
      if (this.screenTarget > 0) this.screen.powerOn()
      this.screen.send({ type: 'screen:audio', muted: this.muted })
    } else if (message.type === 'screen:mute') {
      this.setMuted(!this.muted)
    } else if (message.type === 'screen:booted') {
      this.audio.chime()
    }
  }

  // --- the loop ------------------------------------------------------------

  tick(time) {
    this.clock.update(time)
    const delta = Math.min(this.clock.getDelta(), 0.05)
    const elapsed = this.clock.getElapsed()

    this.rig.update(delta)
    this.keyboard.update(delta)
    this.mouse.update(delta)
    if (!this.reducedMotion) {
      this.computer.update(delta, elapsed)
      this.props.update(elapsed)
      this.dog.update(elapsed)
    }

    this.screenLevel += (this.screenTarget - this.screenLevel) * Math.min(1, delta * 1.6)
    this.lighting.setScreen(this.screenLevel)

    if (this.started) {
      const distance = this.rig.distanceTo(this.anchor.getWorldPosition(new THREE.Vector3()))
      this.audio.setDistance(clamp01((distance - 70) / 420))
    }

    this.composer.render(delta)
    this.css.render(this.cssScene, this.camera)
    if (this.compiled) this.checkCompiled()

    if (this.started) {
      const step = this.quality.step
      if (this.quality.frame(delta) !== step) {
        this.applyQuality()
        this.events.emit('quality', QUALITY[this.quality.step].name)
      }
    }
  }

  // After the first frame: did it compile a shader that build() had not?
  // Then the Loader waited for nothing — see build(). The count is left on
  // the stage as data-late-shaders, where the browser test reads it.
  checkCompiled() {
    const late = [...programsOf(this.renderer, this.scene)].filter(
      ([material, program]) => this.compiled.get(material) !== program,
    )
    this.compiled = null
    this.mount.dataset.lateShaders = String(late.length)
    if (late.length === 0) return
    console.warn(
      `Room: the first frame had to compile shaders for ${late.length} material(s), a stall on every first visit. ` +
        'Compile them in build(), for the state the frame draws in.',
      late.map(([material]) => material.name || material.type),
    )
  }
}

// Every material in the scene and the shader it is drawn with right now.
function programsOf(renderer, scene) {
  const programs = new Map()
  scene.traverse((object) => {
    const materials = Array.isArray(object.material) ? object.material : object.material ? [object.material] : []
    materials.forEach((material) => programs.set(material, renderer.properties.get(material).currentProgram))
  })
  return programs
}

const MUTE_KEY = 'room-muted'

function readMuted() {
  try {
    return localStorage.getItem(MUTE_KEY) === '1'
  } catch {
    return false
  }
}

function writeMuted(muted) {
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0')
  } catch {
    /* storage unavailable */
  }
}
