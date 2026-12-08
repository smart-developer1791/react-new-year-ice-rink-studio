import { clamp, distance, keepOnIce, type Point } from './geometry.ts'

export const finishes = { blue: 'Blue hour', aurora: 'Mint frost', rose: 'Rose dusk' } as const
export const jackets = [
  { title: 'Cranberry', color: '#cf344d' },
  { title: 'Gold', color: '#e7aa3f' },
  { title: 'Glacier', color: '#288eaf' },
] as const
export type Finish = keyof typeof finishes
export type Project = {
  title: string
  greeting: string
  points: Point[]
  closed: boolean
  laps: number
  radius: number
  grip: number
  finish: Finish
  jacket: string
  guide: boolean
  free: boolean
}

export const gateLimit = 18
export const starter: Project = {
  title: 'Midnight Loop',
  greeting: 'Happy New Year! Here’s to a smooth start.',
  points: [
    { x:282,y:419 }, { x:166,y:298 }, { x:266,y:174 }, { x:505,y:143 },
    { x:722,y:169 }, { x:825,y:295 }, { x:725,y:422 }, { x:518,y:452 },
  ],
  closed: true, laps: 1, radius: 39, grip: .62, finish: 'blue', jacket: jackets[0].color, guide: true, free: true,
}

export const presets: Project[] = [
  starter,
  {
    ...starter, title: 'Figure Eight', finish: 'aurora', radius: 35, grip: .73, jacket: jackets[1].color,
    points: [
      {x:265,y:177},{x:421,y:235},{x:595,y:371},{x:744,y:421},{x:827,y:303},{x:747,y:188},
      {x:589,y:238},{x:410,y:374},{x:259,y:424},{x:173,y:309},
    ],
  },
  {
    ...starter, title: 'Northern Star', finish: 'rose', radius: 35, grip: .86, jacket: jackets[2].color,
    points: [
      {x:499,y:119},{x:554,y:233},{x:756,y:233},{x:607,y:327},{x:663,y:458},
      {x:499,y:374},{x:344,y:458},{x:393,y:327},{x:243,y:233},{x:447,y:233},
    ],
  },
]

export function record(value: unknown): Record<string,unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string,unknown> : {}
}

const cut = (n: number) => Math.round(n*100)/100
export function gate(p: Point): Point {
  const point=keepOnIce(p,25)
  return { x:cut(point.x),y:cut(point.y) }
}

function number(value: unknown, fallback: number, min: number, max: number) {
  return typeof value === 'number' && Number.isFinite(value) ? clamp(value,min,max) : fallback
}

function text(value: unknown, fallback: string, count: number) {
  return typeof value === 'string' ? Array.from(value.trim().replace(/\s+/gu,' ')).slice(0,count).join('') : fallback
}

export function normalize(value: unknown): Project {
  const raw=record(value)
  const closed=raw.closed!==false
  const points=Array.isArray(raw.points) ? raw.points.slice(0,gateLimit).flatMap(value => {
    const {x,y}=record(value)
    return typeof x==='number' && Number.isFinite(x) && typeof y==='number' && Number.isFinite(y) ? [gate({x,y})] : []
  }) : starter.points
  return {
    title: text(raw.title,starter.title,54) || starter.title,
    greeting: text(raw.greeting,starter.greeting,145),
    points, closed,
    laps: closed ? Math.round(number(raw.laps,1,1,3)) : 1,
    radius: Math.round(number(raw.radius,starter.radius,24,64)),
    grip: cut(number(raw.grip,starter.grip,.25,.95)),
    finish: typeof raw.finish==='string' && Object.hasOwn(finishes,raw.finish) ? raw.finish as Finish : starter.finish,
    jacket: typeof raw.jacket==='string' && /^#[\da-f]{6}$/i.test(raw.jacket) ? raw.jacket.toLowerCase() : starter.jacket,
    guide: raw.guide!==false,
    free: raw.free!==false,
  }
}

export function layoutIssue(project: Project) {
  const { points, radius, closed } = project
  if (points.length < (closed ? 3 : 2)) return closed ? 'Place at least three gates for a loop.' : 'Place at least two gates for a sprint.'
  const spacing = Math.max(43,radius*1.35)
  const last = closed ? points.length : points.length-1
  for (let index=0;index<last;index++) {
    const next=(index+1)%points.length
    if (distance(points[index],points[next]) < spacing) return 'Move gates ' + (index+1) + ' and ' + (next+1) + ' farther apart.'
  }
}

export function presetProject(project = starter) {
  return normalize(project)
}
