import { makeCourse } from '../rink/course.ts'
import { keepOnIce, type Point } from '../rink/geometry.ts'
import { canvasPoint } from '../rink/input.ts'
import { layoutIssue, normalize } from '../rink/model.ts'
import { painter, texture } from '../rink/paint.ts'
import { makeRace, readFrame, seconds, stepTime, type Input, type Mode } from '../rink/race.ts'
import stylesheet from './widget.css?inline'

const templateText = [
  '<section class="ice-rink" aria-label="New Year ice rink">',
  '<header class="rink-header">',
  '<div class="rink-title"><h2></h2><p></p></div>',
  '<dl class="scoreboard">',
  '<div><dt>Lap</dt><dd class="game-lap"></dd></div>',
  '<div><dt>Gates</dt><dd class="game-gates"></dd></div>',
  '<div><dt class="game-clock-label">Time</dt><dd class="game-clock"></dd></div>',
  '</dl></header>',
  '<canvas class="skating-surface" aria-label="Ice rink. Hold and drag, or use the arrow keys to skate." aria-describedby="rink-help" tabindex="0"></canvas>',
  '<div class="rink-toolbar">',
  '<div class="transport"><button type="button" class="game-pause">Pause</button>',
  '<button type="button" class="game-reset">Restart</button>',
  '<button type="button" class="game-replay">Replay</button></div>',
  '<div class="transport options"><button type="button" class="game-ghost" aria-pressed="true" disabled>Ghost</button>',
  '<button type="button" class="game-free" aria-pressed="false">Free skate</button></div>',
  '</div>',
  '<p id="rink-help" class="rink-help">Hold and steer on the ice, or use the arrow keys. Space brakes.</p>',
  '<div class="finish-note" role="status" hidden><div><h3>Course complete</h3><p></p></div><strong></strong></div>',
  '</section>',
].join('')

const directions: Record<string,Point> = {
  ArrowLeft:{x:-1,y:0}, ArrowRight:{x:1,y:0}, ArrowUp:{x:0,y:-1}, ArrowDown:{x:0,y:1},
  a:{x:-1,y:0}, d:{x:1,y:0}, w:{x:0,y:-1}, s:{x:0,y:1},
}

export const finishEvent = 'new-year-ice-rink:finish'

export function mountRink(host: HTMLElement,value: unknown,nonce?: string) {
  const root=host.shadowRoot ?? host.attachShadow({mode:'open'})
  const style=document.createElement('style')
  style.textContent=stylesheet
  if(nonce) style.nonce=nonce
  const template=document.createElement('template')
  template.innerHTML=templateText
  root.replaceChildren(style,template.content)
  const find=<T extends HTMLElement>(name: string) => root.querySelector<T>(name)!
  const project=normalize(value)
  const canvas=find<HTMLCanvasElement>('.skating-surface')
  const board=find('.ice-rink')
  const note=find('.rink-help')
  find('h2').textContent=project.title
  find('.rink-title p').textContent=project.closed ? 'Loop course' : 'Point-to-point sprint'
  const issue=layoutIssue(project)
  if(issue) {
    canvas.hidden=true
    find('.rink-toolbar').hidden=true
    find('.scoreboard').hidden=true
    note.textContent=issue
    return { pause() {},destroy() { root.replaceChildren() } }
  }

  const events=new AbortController()
  const listen={signal:events.signal}
  const course=makeCourse(project)
  const race=makeRace(project,course)
  const stage=painter(canvas)
  const keys=new Set<string>()
  const pauseButton=find<HTMLButtonElement>('.game-pause')
  const replayButton=find<HTMLButtonElement>('.game-replay')
  const ghostButton=find<HTMLButtonElement>('.game-ghost')
  const freeButton=find<HTMLButtonElement>('.game-free')
  const finish=find('.finish-note')
  const lap=find('.game-lap'), gates=find('.game-gates'), clock=find('.game-clock'), clockLabel=find('.game-clock-label')
  let pointer: {id:number;at:Point} | undefined
  let ghost=true
  let visible=true
  let nextFrame=0
  let previousTime=0
  let carry=0
  let material=false

  freeButton.hidden=!project.free
  function input(): Input {
    let x=0,y=0
    for(const key of keys) {
      const axis=directions[key]
      if(axis) { x+=axis.x; y+=axis.y }
    }
    const direction=x||y ? {x,y} : undefined
    return { direction,target:pointer?.at,brake:keys.has(' ') }
  }

  function clockText(node: HTMLElement,text: string) {
    if(node.textContent!==text) node.textContent=text
  }

  function guide(redraw=true) {
    const { pose,phase,mode,elapsed,passed,current,total,lap:round,best,last,result }=race.view
    if(redraw) {
      const visited=new Set([0])
      for(let index=0;index<Math.min(passed,course.legs.length);index++) visited.add(course.legs[index].to)
      const phantom=ghost && phase==='running' && mode==='course' && best && elapsed<best.result.seconds
        ? readFrame(best.frames,elapsed).pose : undefined
      stage.draw({ project,route:course,next:current?.to,visited,free:mode==='free',target:pointer?.at },pose,phantom)
      board.dataset.texture=material ? 'ready' : 'plain'
    }
    board.dataset.phase=phase
    board.dataset.mode=mode
    board.dataset.passed=String(passed)
    board.dataset.x=String(Math.round(pose.at.x*10)/10)
    board.dataset.y=String(Math.round(pose.at.y*10)/10)
    clockText(lap,mode==='free' ? '–' : round+' / '+project.laps)
    clockText(gates,mode==='free' ? '–' : passed+' / '+total)
    clockText(clockLabel,mode==='free' ? 'Speed' : 'Time')
    clockText(clock,mode==='free' ? Math.round(Math.hypot(pose.velocity.x,pose.velocity.y)*.105)+' km/h' : seconds(elapsed))
    pauseButton.disabled=phase!=='paused' && phase!=='running' && phase!=='replay'
    clockText(pauseButton,phase==='paused' ? 'Resume' : 'Pause')
    replayButton.disabled=!last || mode==='free' || phase==='running' || phase==='replay'
    ghostButton.disabled=!best || mode==='free'
    ghostButton.setAttribute('aria-pressed',String(ghost))
    freeButton.setAttribute('aria-pressed',String(mode==='free'))
    finish.hidden=phase!=='finished' || !result
    if(!finish.hidden && result) {
      clockText(finish.querySelector('p')!,project.greeting)
      clockText(finish.querySelector('strong')!,seconds(result.seconds)+' · '+result.precision+'% on line')
    }
    const help=phase==='paused' ? 'Run paused. Resume when you’re ready.' :
      phase==='replay' ? 'Watching your last run.' :
      phase==='running' && mode==='course' && current ? 'Next gate '+(current.to+1)+'. Follow the line for precision.' :
      'Hold and steer on the ice, or use the arrow keys. Space brakes.'
    clockText(note,help)
  }

  function queue() {
    if(!nextFrame && visible && !document.hidden) nextFrame=requestAnimationFrame(draw)
  }

  function draw(now: number) {
    nextFrame=0
    if(!visible || document.hidden) { carry=previousTime=0; return }
    const start=race.view
    const active=input()
    carry+=previousTime ? Math.min((now-previousTime)/1000,.065) : stepTime
    previousTime=now
    let completed
    while(carry>=stepTime) {
      const result=race.step(active,stepTime)
      if(result) completed=result
      carry-=stepTime
    }
    const end=race.view
    if(start.phase==='running' || start.phase==='replay' || end.phase==='running') stage.engrave(start.pose,end.pose)
    guide()
    if(completed) host.dispatchEvent(new CustomEvent(finishEvent,{
      bubbles:true,composed:true,
      detail:{ title:project.title,...completed,seconds:Math.round(completed.seconds*100)/100 },
    }))
    const skating=end.phase==='running' && (end.mode==='course' || active.direction || active.target ||
      Math.hypot(end.pose.velocity.x,end.pose.velocity.y)>1.9)
    if(skating || end.phase==='replay') queue()
    else carry=previousTime=0
  }

  function forgetInput() {
    keys.clear()
    const active=pointer
    pointer=undefined
    if(active && canvas.hasPointerCapture(active.id)) canvas.releasePointerCapture(active.id)
  }

  function reset(mode?: Mode) {
    forgetInput()
    race.reset(mode)
    stage.clear()
    carry=previousTime=0
    guide(false)
    queue()
  }

  function pause() {
    forgetInput()
    if(race.pause()) {
      carry=previousTime=0
      guide(visible && !document.hidden)
    }
  }

  function point(event: PointerEvent) {
    return keepOnIce(canvasPoint(canvas,event.clientX,event.clientY),13)
  }

  canvas.addEventListener('pointerdown',event => {
    if(event.button!==0 || !event.isPrimary || pointer || race.view.phase==='finished' ||
      race.view.phase==='paused' || race.view.phase==='replay') return
    canvas.focus({preventScroll:true})
    pointer={ id:event.pointerId,at:point(event) }
    canvas.setPointerCapture(event.pointerId)
    queue()
  },listen)
  canvas.addEventListener('pointermove',event => {
    if(pointer?.id!==event.pointerId) return
    pointer.at=point(event)
    queue()
  },listen)
  function release(event: PointerEvent) {
    if(pointer?.id!==event.pointerId) return
    pointer=undefined
    queue()
  }
  canvas.addEventListener('pointerup',release,listen)
  canvas.addEventListener('pointercancel',release,listen)
  canvas.addEventListener('lostpointercapture',release,listen)
  canvas.addEventListener('keydown',event => {
    const key=event.key.length===1 ? event.key.toLowerCase() : event.key
    if(!Object.hasOwn(directions,key) && key!==' ') return
    event.preventDefault()
    if(race.view.phase==='paused' || race.view.phase==='finished' || race.view.phase==='replay') return
    keys.add(key)
    queue()
  },listen)
  canvas.addEventListener('keyup',event => {
    keys.delete(event.key.length===1 ? event.key.toLowerCase() : event.key)
    queue()
  },listen)
  canvas.addEventListener('blur',forgetInput,listen)
  window.addEventListener('blur',forgetInput,listen)
  pauseButton.addEventListener('click',() => {
    if(race.resume()) { guide(false); queue() }
    else pause()
  },listen)
  find('.game-reset').addEventListener('click',() => { reset(); canvas.focus({preventScroll:true}) },listen)
  replayButton.addEventListener('click',() => {
    forgetInput()
    if(!race.replay()) return
    stage.clear()
    carry=previousTime=0
    guide(false)
    queue()
  },listen)
  freeButton.addEventListener('click',() => reset(race.view.mode==='free' ? 'course' : 'free'),listen)
  ghostButton.addEventListener('click',() => { ghost=!ghost; guide(false); queue() },listen)

  const observer=new ResizeObserver(() => { stage.resize(); queue() })
  const windowView=new IntersectionObserver(entries => {
    visible=entries[0].isIntersecting
    if(visible) queue()
    else pause()
  })
  observer.observe(canvas)
  windowView.observe(canvas)
  document.addEventListener('visibilitychange',() => { if(document.hidden) pause(); else queue() },listen)
  stage.resize()
  guide()
  void texture().then(bitmap => {
    if(!bitmap || events.signal.aborted) return
    stage.texture(bitmap)
    material=true
    queue()
  })

  return {
    pause,
    destroy() {
      events.abort()
      observer.disconnect()
      windowView.disconnect()
      if(nextFrame) cancelAnimationFrame(nextFrame)
      forgetInput()
      root.replaceChildren()
    },
  }
}
