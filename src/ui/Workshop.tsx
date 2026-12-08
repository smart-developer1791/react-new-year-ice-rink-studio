import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Flag, Plus, Redo2, RotateCcw, Trash2, Undo2 } from 'lucide-react'
import { makeCourse } from '../rink/course.ts'
import { distance, world, type Point } from '../rink/geometry.ts'
import { canvasPoint } from '../rink/input.ts'
import { gate, gateLimit, layoutIssue, type Project } from '../rink/model.ts'
import { painter, texture } from '../rink/paint.ts'
import { startingPose } from '../rink/race.ts'
import { mountRink } from '../runtime/widget.ts'

export function Rink({project,obscured}:{ project:Project; obscured:boolean }) {
  const box=useRef<HTMLDivElement>(null)
  const rink=useRef<ReturnType<typeof mountRink>|null>(null)
  useEffect(() => {
    const mounted=mountRink(box.current!,project)
    rink.current=mounted
    return () => { mounted.destroy(); rink.current=null }
  },[project])
  useEffect(() => { if(obscured) rink.current?.pause() },[obscured])
  return <div ref={box} />
}

type Props = {
  project: Project
  change: (project: Project) => void
  undo: () => void
  redo: () => void
  canUndo: boolean
  canRedo: boolean
}
type Gesture = { id:number; index:number; from:Point; start:Point; next?:Point[] }
const arrows:Record<string,Point>={ ArrowUp:{x:0,y:-1},ArrowDown:{x:0,y:1},ArrowLeft:{x:-1,y:0},ArrowRight:{x:1,y:0} }

export function Workshop({project,change,undo,redo,canUndo,canRedo}:Props) {
  const main=useRef<HTMLCanvasElement>(null)
  const stage=useRef<ReturnType<typeof painter>|null>(null)
  const gesture=useRef<Gesture|undefined>(undefined)
  const [picked,setPicked]=useState(0)
  const [placing,setPlacing]=useState(false)
  const [draft,setDraft]=useState<Point[]>()
  const current=draft ? {...project,points:draft} : project
  const scene=useRef({project:current,picked})
  const selected=current.points[picked]
  const issue=layoutIssue(current)

  function draw() {
    const current=scene.current
    stage.current?.draw({ project:current.project,route:makeCourse(current.project),selected:current.picked,edit:true },
      current.project.points.length ? startingPose(current.project) : undefined)
  }

  useLayoutEffect(() => {
    const canvas=main.current!
    const brush=painter(canvas)
    stage.current=brush
    function resize() { brush.resize(); draw() }
    const size=new ResizeObserver(resize)
    size.observe(canvas)
    resize()
    let alive=true
    void texture().then(bitmap => {
      if(!alive || !bitmap) return
      brush.texture(bitmap)
      draw()
      canvas.dataset.texture='ready'
    })
    return () => { size.disconnect(); stage.current=null; alive=false }
  },[])
  useLayoutEffect(() => {
    scene.current={project:current,picked}
    draw()
  },[current,picked])

  function points(next: Point[]) {
    change({...project,points:next})
  }

  function place(at:Point) {
    if(project.points.length>=gateLimit) return
    points([...project.points,gate(at)])
    setPicked(project.points.length)
    setPlacing(false)
  }

  function move(delta:number) {
    const next=[...project.points]
    const destination=picked+delta
    if(!next[picked] || !next[destination]) return
    ;[next[picked],next[destination]]=[next[destination],next[picked]]
    points(next)
    setPicked(destination)
  }

  return <section className="course-editor" aria-label="Course editor">
    <div className="editor-header">
      <div><h2>{project.title}</h2><p>{current.points.length} gates · {current.closed?'Loop':'Sprint'}</p></div>
      <div className="toolbar">
        <button type="button" className="icon-button" disabled={!canUndo} aria-label="Undo course edit" title="Undo course edit" onClick={undo}><Undo2 size={17} aria-hidden="true" /></button>
        <button type="button" className="icon-button" disabled={!canRedo} aria-label="Redo course edit" title="Redo course edit" onClick={redo}><Redo2 size={17} aria-hidden="true" /></button>
        <button type="button" className="button filled" aria-pressed={placing} disabled={project.points.length>=gateLimit}
          onClick={() => {setPlacing(value=>!value);main.current?.focus({preventScroll:true})}}><Plus size={16} aria-hidden="true" /> Place gate</button>
      </div>
    </div>
    <canvas className="course-canvas" ref={main} tabIndex={0} aria-label="Course editor map"
      aria-describedby="course-hint" data-placing={placing}
      onPointerDown={event => {
        if(event.button!==0 || !event.isPrimary || gesture.current) return
        const at=canvasPoint(event.currentTarget,event.clientX,event.clientY)
        if(placing) { place(at); return }
        const index=project.points.findIndex(point => distance(point,at)<27)
        if(index<0) return
        setPicked(index)
        gesture.current={ id:event.pointerId,index,from:at,start:project.points[index] }
        event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onPointerMove={event => {
        const drag=gesture.current
        if(drag?.id!==event.pointerId) return
        const at=canvasPoint(event.currentTarget,event.clientX,event.clientY)
        if(!drag.next && distance(drag.from,at)<2.9) return
        const point=gate({ x:drag.start.x+at.x-drag.from.x,y:drag.start.y+at.y-drag.from.y })
        drag.next=project.points.map((value,index) => index===drag.index ? point : value)
        setDraft(drag.next)
      }}
      onPointerUp={event => {
        const drag=gesture.current
        if(drag?.id!==event.pointerId) return
        gesture.current=undefined
        setDraft(undefined)
        if(drag.next) points(drag.next)
      }}
      onLostPointerCapture={event => {
        if(gesture.current?.id!==event.pointerId) return
        gesture.current=undefined
        setDraft(undefined)
      }}
      onKeyDown={event => {
        if(placing && event.key==='Enter') {
          event.preventDefault()
          place({x:world.width/2,y:world.height/2})
          return
        }
        if(event.key==='Escape' && placing) { event.preventDefault(); setPlacing(false); return }
        const axis=arrows[event.key]
        if(!selected || !axis || gesture.current) return
        event.preventDefault()
        const amount=event.shiftKey ? 24 : 6
        points(project.points.map((point,index) => index!==picked ? point : gate({x:point.x+axis.x*amount,y:point.y+axis.y*amount})))
      }} />
    <div className="editor-tools">
      <div className="gate-control">
        <div className="field">
          <label htmlFor="gate-select">Selected gate</label>
          <select id="gate-select" value={selected ? picked : ''} disabled={!project.points.length}
            onChange={event => setPicked(event.currentTarget.value === '' ? -1 : Number(event.currentTarget.value))}>
            <option value="">Choose a gate</option>
            {project.points.map((_,index) => <option value={index} key={index}>{index+1}{index===0 ? ' · Start' : ''}</option>)}
          </select>
        </div>
        <div className="toolbar">
          <button type="button" className="icon-button" disabled={!selected || picked===0} aria-label="Move gate earlier" title="Move gate earlier" onClick={()=>move(-1)}><ArrowUp size={17} aria-hidden="true" /></button>
          <button type="button" className="icon-button" disabled={!selected || picked===project.points.length-1} aria-label="Move gate later" title="Move gate later" onClick={()=>move(1)}><ArrowDown size={17} aria-hidden="true" /></button>
          <button type="button" className="icon-button" disabled={!selected} aria-label="Remove gate" title="Remove gate" onClick={()=>{
            points(project.points.filter((_,index)=>index!==picked))
            setPicked(Math.min(picked,project.points.length-2))
          }}><Trash2 size={16} aria-hidden="true" /></button>
        </div>
      </div>
      <div className="toolbar order-actions">
        <button type="button" className="button" disabled={!selected || picked===0} onClick={()=>{
          points([...project.points.slice(picked),...project.points.slice(0,picked)])
          setPicked(0)
        }}><Flag size={16} aria-hidden="true" /> Make start</button>
        <button type="button" className="button" disabled={project.points.length<2} onClick={()=>{
          const [start,...rest]=project.points
          points(project.closed ? [start,...rest.reverse()] : [...project.points].reverse())
          setPicked(0)
        }}><RotateCcw size={15} aria-hidden="true" /> Reverse course</button>
        <button type="button" className="button plain" disabled={!project.points.length} onClick={()=>{points([]);setPicked(0)}}>Clear gates</button>
      </div>
    </div>
    <div className="editor-note">
      <p id="course-hint">{placing ? 'Click the ice to place a gate, or press Enter to place it at center.' :
        'Drag a gate to reshape the route. Use the arrow keys to nudge the selected gate.'}</p>
      <p className={issue ? 'invalid' : 'valid'} role="status">{issue || 'Course ready to skate.'}</p>
    </div>
  </section>
}
