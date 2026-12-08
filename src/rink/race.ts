import { distanceToLeg, type Course } from './course.ts'
import { approach, between, clamp, distance, enterCircle, halfTurn, keepOnIce, mix, type Point } from './geometry.ts'
import type { Project } from './model.ts'

export const stepTime = 1 / 120
export type Mode = 'course' | 'free'
export type Phase = 'ready' | 'running' | 'paused' | 'finished' | 'replay'
export type Input = { direction?: Point; target?: Point; brake?: boolean }
export type Pose = { at: Point; velocity: Point; heading: number; stride: number }
export type Frame = { time: number; pose: Pose; passed: number }
export type Result = { seconds: number; precision: number; gates: number; laps: number }
export type Run = { result: Result; frames: Frame[] }

export function startingPose(project: Project): Pose {
  const at=project.points[0] ?? {x:500,y:300}
  const next=project.points[1] ?? {x:at.x+1,y:at.y}
  return { at,velocity:{x:0,y:0},heading:Math.atan2(next.y-at.y,next.x-at.x),stride:0 }
}

function aim(at: Point,input: Input) {
  if (input.direction) return { ...input.direction, reach:Infinity }
  if (!input.target) return { x:0,y:0,reach:0 }
  const x=input.target.x-at.x, y=input.target.y-at.y
  return {x,y,reach:Math.hypot(x,y)}
}

export function skate(pose: Pose, input: Input, grip: number, dt: number): Pose {
  const { x, y, reach }=aim(pose.at,input)
  const length=Math.hypot(x,y)
  const top=247
  const speed=input.brake || length<(input.direction ? .01 : 4) ? 0 : Math.min(top,reach*3.0)
  const power=input.brake ? 12 : speed ? 2.45+grip*4.3 : 1.12+grip
  let vx=approach(pose.velocity.x,speed*x/(length||1),power,dt)
  let vy=approach(pose.velocity.y,speed*y/(length||1),power,dt)
  if (!speed && Math.hypot(vx,vy)<1.9) vx=vy=0
  const next={ x:pose.at.x+vx*dt,y:pose.at.y+vy*dt }
  const at=keepOnIce(next,13)
  if (at !== next) {
    const shift=distance(at,next)
    const nx=(next.x-at.x)/shift, ny=(next.y-at.y)/shift
    const outward=Math.max(0,vx*nx+vy*ny)
    vx=(vx-outward*nx)*.91
    vy=(vy-outward*ny)*.91
  }
  const moving=Math.hypot(vx,vy)
  const angle=moving>3 ? Math.atan2(vy,vx) : pose.heading
  const heading=pose.heading+halfTurn(angle-pose.heading)*(1-Math.exp(-dt*12.5))
  return { at,velocity:{x:vx,y:vy},heading,stride:pose.stride+distance(pose.at,at)*.057 }
}

export function readFrame(frames: Frame[], time: number): Frame {
  let first=0, last=frames.length-1
  if (time <= frames[first].time) return frames[first]
  if (time >= frames[last].time) return frames[last]
  while (last-first>1) {
    const center=(last+first)>>>1
    if (frames[center].time<=time) first=center
    else last=center
  }
  const a=frames[first], b=frames[last]
  const t=(time-a.time)/(b.time-a.time)
  return {
    time,passed:a.passed,
    pose:{
      at:between(a.pose.at,b.pose.at,t),
      velocity:between(a.pose.velocity,b.pose.velocity,t),
      heading:a.pose.heading+halfTurn(b.pose.heading-a.pose.heading)*t,
      stride:mix(a.pose.stride,b.pose.stride,t),
    },
  }
}

export function makeRace(project: Project, course: Course) {
  let mode: Mode='course'
  let phase: Phase='ready'
  let beforePause: 'running'|'replay'='running'
  let pose=startingPose(project)
  let elapsed=0, passed=0
  let travel=0, aligned=0
  let recording: Frame[]=[]
  let interval=.05, savedAt=0
  let result: Result | undefined
  let last: Run | undefined
  let best: Run | undefined

  function save() {
    const snapshot={time:elapsed,pose,passed}
    if (recording.at(-1)?.time===elapsed) {
      recording[recording.length-1]=snapshot
      return
    }
    if (recording.length>=6600) {
      recording=recording.filter((_,index)=>index%2===0)
      interval*=2
    }
    recording.push(snapshot)
    savedAt=elapsed
  }

  function reset(next: Mode = mode) {
    mode=next
    phase='ready'
    pose=startingPose(project)
    elapsed=passed=travel=aligned=savedAt=0
    recording=[]
    interval=.05
    result=undefined
  }

  return {
    get view() {
      const current=mode==='course' && passed<course.total ? course.legs[passed%course.legs.length] : undefined
      return { mode,phase,pose,elapsed,passed,total:course.total,current,
        lap: Math.min(project.laps,Math.floor(passed/(course.legs.length||1))+1),
        result,last,best,
      }
    },
    reset,
    step(input: Input, dt = stepTime): Result | undefined {
      if (phase==='paused' || phase==='finished') return undefined
      if (phase==='replay' && last) {
        elapsed=Math.min(elapsed+dt,last.result.seconds)
        const at=readFrame(last.frames,elapsed)
        pose=at.pose
        passed=at.passed
        if (elapsed>=last.result.seconds) phase='finished'
        return undefined
      }
      if (phase==='ready') {
        const {x,y}=aim(pose.at,input)
        if (Math.hypot(x,y)<(input.direction ? .05 : 5) || input.brake) return undefined
        phase='running'
        if (mode==='course') save()
      }

      const previous=pose
      pose=skate(previous,input,project.grip,dt)
      if (mode==='free') { elapsed+=dt; return undefined }
      const leg=course.legs[passed%course.legs.length]
      if (!leg) return undefined
      const contact=enterCircle(previous.at,pose.at,project.points[leg.to],project.radius)
      const finished=contact !== undefined && passed===course.total-1
      if (finished) pose={ ...pose,at:between(previous.at,pose.at,contact),velocity:{x:0,y:0} }
      elapsed+=finished ? dt*contact : dt
      const moved=distance(pose.at,previous.at)
      travel+=moved
      const error=distanceToLeg(between(previous.at,pose.at,.5),leg)
      aligned+=moved*clamp((project.radius*1.3-error)/(project.radius*.5),0,1)
      if (contact!==undefined) passed++
      if (finished || elapsed-savedAt>=interval) save()
      if (!finished) return undefined
      result={ seconds:elapsed,precision:travel ? Math.round(100*aligned/travel) : 0,gates:passed,laps:project.laps }
      last={ result,frames:recording }
      if (!best || elapsed<best.result.seconds) best=last
      phase='finished'
      return result
    },
    pause() {
      if (phase!=='running' && phase!=='replay') return false
      beforePause=phase
      phase='paused'
      return true
    },
    resume() {
      if (phase!=='paused') return false
      phase=beforePause
      return true
    },
    replay() {
      if (!last || phase==='running' || phase==='replay' || mode!=='course') return false
      result=last.result
      elapsed=passed=0
      pose=last.frames[0].pose
      phase='replay'
      return true
    },
  }
}

export const seconds = (value: number) => value.toFixed(2) + ' s'
