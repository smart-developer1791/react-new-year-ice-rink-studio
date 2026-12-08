import { between, distance, distanceToSegment, keepOnIce, type Point } from './geometry.ts'
import type { Project } from './model.ts'

export type Leg = { to: number; line: Point[]; length: number }
export type Course = { legs: Leg[]; total: number; distance: number }

function reflected(a: Point,b: Point): Point {
  return { x:2*a.x-b.x,y:2*a.y-b.y }
}

export function interpolate(a: Point,b: Point,c: Point,d: Point,fraction: number) {
  const t0 = 0
  const t1 = Math.max(.001,Math.sqrt(distance(a,b)))
  const t2 = t1+Math.max(.001,Math.sqrt(distance(b,c)))
  const t3 = t2+Math.max(.001,Math.sqrt(distance(c,d)))
  const t = t1+(t2-t1)*fraction
  const ab=between(a,b,(t-t0)/(t1-t0))
  const bc=between(b,c,(t-t1)/(t2-t1))
  const cd=between(c,d,(t-t2)/(t3-t2))
  const abc=between(ab,bc,(t-t0)/(t2-t0))
  const bcd=between(bc,cd,(t-t1)/(t3-t1))
  return between(abc,bcd,(t-t1)/(t2-t1))
}

export function makeCourse(project: Project): Course {
  const { points, closed }=project
  if (points.length<2) return { legs:[],total:0,distance:0 }
  const last=closed ? points.length : points.length-1
  const legs=Array.from({ length:last },(_,from): Leg => {
    const to=(from+1)%points.length
    const a=points[from]
    const b=points[to]
    const beyond=closed ? points[(to+1)%points.length] : points[to+1] ?? reflected(b,a)
    const former=closed ? points[(from+points.length-1)%points.length] : points[from-1] ?? reflected(a,b)
    const line=Array.from({length:25},(_,index) => keepOnIce(interpolate(former,a,b,beyond,index/24),13))
    let length=0
    for (let index=1;index<line.length;index++) length+=distance(line[index-1],line[index])
    return { to,line,length }
  })
  const laps=closed ? project.laps : 1
  return { legs,total:legs.length*laps,distance:legs.reduce((sum,leg) => sum+leg.length,0)*laps }
}

export function distanceToLeg(p: Point, leg: Leg) {
  let nearest=Infinity
  for (let index=1;index<leg.line.length;index++) {
    nearest=Math.min(nearest,distanceToSegment(p,leg.line[index-1],leg.line[index]))
  }
  return nearest
}
