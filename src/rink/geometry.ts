export type Point = { x: number; y: number }
export const world = { width: 1000, height: 600 }
export const bounds = { left: 60, right: 940, top: 57, bottom: 543, radius: 185 }
export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
export const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)
export const mix = (a: number, b: number, t: number) => a+(b-a)*t
export const between = (a: Point, b: Point, t: number): Point => ({ x: mix(a.x,b.x,t), y: mix(a.y,b.y,t) })
export const halfTurn = (radians: number) => Math.atan2(Math.sin(radians),Math.cos(radians))

export function keepOnIce(p: Point, padding = 12): Point {
  const { left, right, top, bottom, radius } = bounds
  const x = clamp(p.x,left+radius,right-radius)
  const y = clamp(p.y,top+radius,bottom-radius)
  const d = Math.hypot(p.x-x,p.y-y)
  const allowed = radius-padding
  if (d <= allowed) return p
  return { x: x+(p.x-x)*allowed/d, y:y+(p.y-y)*allowed/d }
}

export function approach(a: number, b: number, speed: number, dt: number) {
  return a+(b-a)*(1-Math.exp(-speed*dt))
}

export function distanceToSegment(p: Point, a: Point, b: Point) {
  const x=b.x-a.x, y=b.y-a.y
  const along = clamp(((p.x-a.x)*x+(p.y-a.y)*y)/(x*x+y*y || 1),0,1)
  return Math.hypot(a.x+x*along-p.x,a.y+y*along-p.y)
}

export function enterCircle(a: Point, b: Point, center: Point, radius: number): number | undefined {
  const dx=b.x-a.x, dy=b.y-a.y, x=a.x-center.x, y=a.y-center.y
  const space = x*x+y*y-radius*radius
  if (space <= 0) return 0
  const length = dx*dx+dy*dy
  if (!length) return undefined
  const projected = x*dx+y*dy
  const discriminant = projected*projected-length*space
  if (discriminant < 0) return undefined
  const time = (-projected-Math.sqrt(discriminant))/length
  return time >= 0 && time <= 1 ? time : undefined
}

export function boundaryAt(fraction: number, padding = 0): Point {
  const { left, right, top, bottom, radius } = bounds
  const r = radius+padding
  const horizontal = right-left-2*radius
  const vertical = bottom-top-2*radius
  const arc = r*Math.PI/2
  const loop = 2*(horizontal+vertical)+4*arc
  let at=((fraction%1+1)%1)*loop
  if (at < horizontal) return { x:left+radius+at,y:top-padding }
  at-=horizontal
  if (at < arc) return polar(right-radius,top+radius,r,-Math.PI/2+at/r)
  at-=arc
  if (at < vertical) return { x:right+padding,y:top+radius+at }
  at-=vertical
  if (at < arc) return polar(right-radius,bottom-radius,r,at/r)
  at-=arc
  if (at < horizontal) return { x:right-radius-at,y:bottom+padding }
  at-=horizontal
  if (at < arc) return polar(left+radius,bottom-radius,r,Math.PI/2+at/r)
  at-=arc
  if (at < vertical) return { x:left-padding,y:bottom-radius-at }
  return polar(left+radius,top+radius,r,Math.PI+(at-vertical)/r)
}

function polar(x: number,y: number,r: number,angle: number): Point {
  return { x:x+Math.cos(angle)*r,y:y+Math.sin(angle)*r }
}
