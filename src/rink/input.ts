import { world, type Point } from './geometry.ts'

export function canvasPoint(canvas: HTMLCanvasElement, clientX: number, clientY: number): Point {
  const box=canvas.getBoundingClientRect()
  return { x:(clientX-box.left)*world.width/box.width, y:(clientY-box.top)*world.height/box.height }
}
