// The Room's quality: which of its three steps it is drawn at, the first
// guess at which one a machine can hold, and the watch that steps down while
// the first seconds run slow. Like ./framing.js, this module imports nothing
// from three.js, React or the DOM: what it reads from the browser — the GL
// context, the navigator, the query string — is passed in, which is what lets
// it be tested on its own. See issue #24.

// Three steps. `?quality=high|medium|low` forces one.
//   · high   — ambient occlusion, bloom, fur, up to 2× pixels;
//   · medium — bloom and fur, up to 1.5× pixels;
//   · low    — no post-processing, no fur (the fabrics keep their sheen),
//              smaller shadow maps, 1× pixels.
export const QUALITY = [
  { name: 'high', pixelRatio: 2, ao: true, bloom: true, fur: true, shadow: 2048 },
  { name: 'medium', pixelRatio: 1.5, ao: false, bloom: true, fur: true, shadow: 2048 },
  { name: 'low', pixelRatio: 1, ao: false, bloom: false, fur: false, shadow: 1024 },
]

const LIGHTEST = QUALITY.length - 1

// The step forced by the query string, or -1.
function forcedStep(search) {
  return QUALITY.findIndex(({ name }) => name === new URLSearchParams(search).get('quality'))
}

// A first guess from the graphics chip's name, so a weak laptop starts light
// instead of stuttering through seconds of the full Room before stepping
// down. Integrated Intel HD/UHD graphics, phones' and software renderers, or
// a machine with little memory or few cores: low. Recent integrated
// graphics (Iris Xe, Radeon integrated): medium. Anything else: high.
function guessStep(gl, navigator) {
  let chip = ''
  try {
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    chip = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : ''
  } catch {
    /* no chip name: guess from the machine */
  }
  const cores = navigator.hardwareConcurrency || 8
  const memory = navigator.deviceMemory || 8
  if (/SwiftShader|llvmpipe|Software|Mali|Adreno|PowerVR|Intel\(R\) (U)?HD|Intel (U)?HD/i.test(chip) || cores <= 4 || memory <= 4) return LIGHTEST
  if (/Iris|Radeon\(TM\) Graphics|Radeon Graphics|Vega/i.test(chip)) return 1
  return 0
}

// The frame rate the Room must hold on any step but the lightest: 40 fps.
const FRAME_BUDGET = 1 / 40

// `gl` is the renderer's WebGL context, `navigator` the browser's, and
// `search` the page's query string. `step` is the step to draw at, an index
// into QUALITY. Once the Visitor has pressed Start, call `frame(seconds)`
// after every frame with that frame's time; it returns the step to draw at.
export function createQuality({ gl, navigator, search }) {
  const forced = forcedStep(search)
  let step = forced >= 0 ? forced : guessStep(gl, navigator)
  let frames = []
  let settled = false

  // Sample a couple of seconds of frames and step the quality down once if
  // they are too slow; stop watching once a sample holds.
  const frame = (seconds) => {
    if (settled || step >= LIGHTEST) return step
    frames.push(seconds)
    if (frames.length < 90) return step
    const recent = frames.slice(-60)
    const average = recent.reduce((sum, value) => sum + value, 0) / recent.length
    frames = []
    if (average > FRAME_BUDGET) step += 1
    else settled = true
    return step
  }

  return {
    get step() {
      return step
    },
    frame,
  }
}
