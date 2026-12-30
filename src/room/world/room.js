import * as THREE from 'three'
import { palette } from '../palette'
import { floorTexture, noiseTexture } from '../textures'
import { DEG, group, place, standard } from './kit'

// What the desk stands on: an oak-plank floor that fades into the night at
// its edges, so the desk, the chair, the dog's corner and the laundry basket
// read as one island in the dark, and a rug under the chair. There are no
// walls: see docs/adr/0009-the-room-drops-its-walls.md.

// The floor's middle, between the laundry basket on the left and the dog's
// corner on the right, and how far it reaches before it has faded out.
const FLOOR_CENTRE = [20, 60]
const FLOOR_SIZE = 640

// White where the floor is solid, falling to black at its edge: used as an
// alpha map, so the planks thin out into the background instead of ending.
function fadeOut() {
  const element = document.createElement('canvas')
  element.width = 256
  element.height = 256
  const ctx = element.getContext('2d')
  const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  gradient.addColorStop(0, '#ffffff')
  gradient.addColorStop(0.62, '#ffffff')
  gradient.addColorStop(0.86, '#3a3a3a')
  gradient.addColorStop(1, '#000000')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 256, 256)
  return new THREE.CanvasTexture(element)
}

export function buildRoom() {
  const floor = standard('#ffffff', {
    map: floorTexture(),
    alphaMap: fadeOut(),
    transparent: true,
    roughness: 0.42,
    metalness: 0,
  })
  const ground = place(new THREE.PlaneGeometry(FLOOR_SIZE, FLOOR_SIZE), floor, {
    at: [FLOOR_CENTRE[0], 0, FLOOR_CENTRE[1]],
    rotate: [-90 * DEG, 0, 0],
    cast: false,
  })
  // See-through at its edge, so it is sorted with the glass; it lies under
  // everything, so it is drawn first, and no glass above it is painted over.
  ground.renderOrder = -1

  // The rug under the chair, a dense low pile.
  const rug = place(
    new THREE.CircleGeometry(95, 64),
    standard(palette.rug, {
      roughness: 1,
      bumpMap: noiseTexture({ seed: 23, contrast: 0.9, repeat: [10, 10] }),
      bumpScale: 0.6,
    }),
    { at: [22, 0.25, 82], rotate: [-90 * DEG, 0, 0], cast: false },
  )

  return group([ground, rug], { name: 'room' })
}
