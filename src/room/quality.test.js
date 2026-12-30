import { describe, expect, it } from 'vitest'
import { QUALITY, createQuality } from './quality'

// Everything the module reads from the browser is passed in, so every test
// here hands it fakes: a GL context that names a graphics chip, a navigator
// with a core count and a memory size, and a query string.

const DEBUG_RENDERER = 0x9246 // WEBGL_debug_renderer_info.UNMASKED_RENDERER_WEBGL

// A fake GL context whose graphics chip is `name`.
const chip = (name) => ({
  getExtension: (extension) =>
    extension === 'WEBGL_debug_renderer_info' ? { UNMASKED_RENDERER_WEBGL: DEBUG_RENDERER } : null,
  getParameter: (parameter) => (parameter === DEBUG_RENDERER ? name : null),
})

const CHIPS = {
  uhd: 'ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11)',
  irisXe: 'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x00009A49) Direct3D11 vs_5_0 ps_5_0, D3D11)',
  radeon: 'ANGLE (AMD, AMD Radeon(TM) Graphics (0x00001638) Direct3D11 vs_5_0 ps_5_0, D3D11)',
  rtx: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Laptop GPU (0x00002560) Direct3D11 vs_5_0 ps_5_0, D3D11)',
  software: 'Google SwiftShader',
  phone: 'Mali-G78',
}

const ordinary = { hardwareConcurrency: 8, deviceMemory: 8 }

// The opening move lasts 2.6 s: MOVES.start in ./camera.js. The Experience
// passes that in; it is written out here so that the tests state the number.
const OPENING_MOVE = 2.6

const start = ({ gl = chip(CHIPS.rtx), navigator = ordinary, search = '' } = {}) =>
  createQuality({ gl, navigator, search, deadline: OPENING_MOVE })

const stepOf = (quality) => QUALITY[quality.step].name

describe('the first guess', () => {
  it('starts plain integrated Intel graphics, software renderers and phones on low', () => {
    expect(stepOf(start({ gl: chip(CHIPS.uhd) }))).toBe('low')
    expect(stepOf(start({ gl: chip(CHIPS.software) }))).toBe('low')
    expect(stepOf(start({ gl: chip(CHIPS.phone) }))).toBe('low')
  })

  it('starts recent integrated graphics on medium', () => {
    expect(stepOf(start({ gl: chip(CHIPS.irisXe) }))).toBe('medium')
    expect(stepOf(start({ gl: chip(CHIPS.radeon) }))).toBe('medium')
  })

  it('starts anything else on high', () => {
    expect(stepOf(start({ gl: chip(CHIPS.rtx) }))).toBe('high')
    expect(stepOf(start({ gl: chip('a chip nobody has heard of') }))).toBe('high')
  })

  it('starts a machine with four cores or 4 GB on low, whatever its chip', () => {
    expect(stepOf(start({ navigator: { hardwareConcurrency: 4, deviceMemory: 8 } }))).toBe('low')
    expect(stepOf(start({ navigator: { hardwareConcurrency: 8, deviceMemory: 4 } }))).toBe('low')
  })

  it('guesses from the machine when the chip cannot be named', () => {
    const silent = { getExtension: () => null, getParameter: () => null }
    expect(stepOf(start({ gl: silent }))).toBe('high')
    expect(stepOf(start({ gl: silent, navigator: { hardwareConcurrency: 4 } }))).toBe('low')
    const broken = {
      getExtension: () => {
        throw new Error('context lost')
      },
    }
    expect(stepOf(start({ gl: broken }))).toBe('high')
  })

  it('treats a browser that reports no cores or memory as an ordinary machine', () => {
    expect(stepOf(start({ navigator: {} }))).toBe('high')
  })

  it('starts on the step the query string forces, whatever the machine', () => {
    expect(stepOf(start({ gl: chip(CHIPS.uhd), search: '?quality=high' }))).toBe('high')
    expect(stepOf(start({ search: '?quality=medium' }))).toBe('medium')
    expect(stepOf(start({ search: '?quality=nonsense' }))).toBe('high')
  })
})

// A fake machine: it draws each step at the frame rate given for it, and hands
// the watch each frame's time, as the Room does once the Visitor has pressed
// Start. Returns the step it ends on, and when it first reached each step.
function drive(quality, rates, seconds = 10) {
  const fps = typeof rates === 'number' ? { high: rates, medium: rates, low: rates } : rates
  let elapsed = 0
  const reached = { [stepOf(quality)]: 0 }
  while (elapsed < seconds) {
    const frame = 1 / fps[stepOf(quality)]
    elapsed += frame
    quality.frame(frame)
    reached[stepOf(quality)] ??= elapsed
  }
  return { ends: stepOf(quality), reached }
}

describe('the watch', () => {
  it('steps a machine that cannot hold 40 fps down to the lightest step', () => {
    expect(drive(start(), 30).ends).toBe('low')
  })

  it('leaves a machine that holds 40 fps on the step it started on', () => {
    expect(drive(start(), 60).ends).toBe('high')
    expect(drive(start({ gl: chip(CHIPS.irisXe) }), 45).ends).toBe('medium')
  })

  it('stops on the first step the machine can hold', () => {
    expect(drive(start(), { high: 30, medium: 60, low: 60 }).ends).toBe('medium')
  })

  it('never goes past the lightest step', () => {
    const quality = start({ gl: chip(CHIPS.uhd) })
    expect(drive(quality, 10).ends).toBe('low')
    expect(quality.step).toBe(QUALITY.length - 1)
  })

  it('never steps down a step the query string forces', () => {
    expect(drive(start({ search: '?quality=high' }), 20).ends).toBe('high')
    expect(drive(start({ search: '?quality=medium' }), 20).ends).toBe('medium')
  })
})

// Issue #24: a machine that cannot hold 40 fps is on the lightest step by the
// time the opening move lands — the first frame on which 2.6 s is reached,
// which is less than one frame past 2.6 s. 20 fps is the slowest rate the
// watch can see: the Room caps a frame at 0.05 s before handing it over.
describe('the requirement', () => {
  it.each([30, 25, 20])(
    'puts a machine drawing every step at %i fps on the lightest step by the time the opening move lands',
    (fps) => {
      const { reached } = drive(start(), fps)
      expect(reached.low).toBeLessThan(OPENING_MOVE + 1 / fps)
    },
  )
})
