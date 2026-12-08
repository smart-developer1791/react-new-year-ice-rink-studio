import textureUrl from './winter-ice.webp?inline'
import { type Course } from './course.ts'
import { boundaryAt, bounds, distance, world, type Point } from './geometry.ts'
import type { Finish, Project } from './model.ts'
import type { Pose } from './race.ts'

type Ink = CanvasRenderingContext2D
const iceColors: Record<Finish,[string,string,string,string]> = {
  blue: ['#294e68','#74b1d5','#dceffc','#98cbe4'],
  aurora: ['#245054','#7fbcb9','#e2f5ee','#a6dbc8'],
  rose: ['#4c4669','#a3a4ca','#f0effb','#d9c4e7'],
}

let image: Promise<ImageBitmap|null> | undefined
export function texture() {
  image ??= (async () => {
    if (!window.createImageBitmap) return null
    try {
      const encoded=textureUrl.slice(textureUrl.indexOf(',')+1)
      const bytes=Uint8Array.from(atob(encoded),letter => letter.charCodeAt(0))
      return await createImageBitmap(new Blob([bytes],{ type:'image/webp' }))
    } catch { return null }
  })()
  return image
}

function randomFrom(seed: number) {
  return () => {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/0x100000000
  }
}

function circle(ctx: Ink,x: number,y: number,r: number) {
  ctx.beginPath()
  ctx.arc(x,y,r,0,Math.PI*2)
}

function rinkPath(ctx: Ink,padding = 0) {
  ctx.beginPath()
  ctx.roundRect(bounds.left-padding,bounds.top-padding,bounds.right-bounds.left+2*padding,
    bounds.bottom-bounds.top+2*padding,bounds.radius+padding)
}

function ribbon(ctx: Ink, points: Point[]) {
  ctx.beginPath()
  ctx.moveTo(points[0].x,points[0].y)
  for (let index=1;index<points.length;index++) ctx.lineTo(points[index].x,points[index].y)
}

function tint(hex: string, light: number, strength: number) {
  const value=Number.parseInt(hex.slice(1),16)
  const channel=(shift: number) => Math.round(((value>>>shift)&255)*(1-strength)+light*strength)
  return 'rgb('+channel(16)+','+channel(8)+','+channel(0)+')'
}

function paintGround(ctx: Ink, project: Project, photograph: ImageBitmap|null) {
  const [dark,ice,light,trim]=iceColors[project.finish]
  const backdrop=ctx.createRadialGradient(590,280,42,509,285,572)
  backdrop.addColorStop(0,dark)
  backdrop.addColorStop(.93,'#193349')
  backdrop.addColorStop(1,'#132b40')
  ctx.fillStyle=backdrop
  ctx.fillRect(0,0,world.width,world.height)
  const random=randomFrom(2207)
  const scatter=(n: number) => {
    for(let i=0;i<n;i++) {
      const x=random()*1000, y=random()*600
      ctx.fillStyle=i%2 ? '#f2fcff25' : '#d0efff15'
      circle(ctx,x,y,.3+random()**3*1.9)
      ctx.fill()
    }
  }
  scatter(3300)
  ctx.save()
  const scale=ctx.getTransform().a
  ctx.shadowColor='#081729bb'
  ctx.shadowBlur=26*scale
  ctx.shadowOffsetY=8*scale
  rinkPath(ctx,15)
  ctx.fillStyle='#15394f'
  ctx.fill()
  ctx.restore()

  const rubber=ctx.createLinearGradient(170,68,775,563)
  rubber.addColorStop(0,'#e1f3fc')
  rubber.addColorStop(.38,trim)
  rubber.addColorStop(.65,'#7096ae')
  rubber.addColorStop(1,'#bcdceb')
  rinkPath(ctx,10)
  ctx.fillStyle=rubber
  ctx.fill()
  rinkPath(ctx,7)
  ctx.strokeStyle='#dbf0faa3'
  ctx.lineWidth=1.5
  ctx.stroke()
  rinkPath(ctx,3)
  ctx.fillStyle='#274b65'
  ctx.fill()
  ctx.save()
  rinkPath(ctx)
  ctx.clip()
  ctx.fillStyle=ice
  ctx.fillRect(0,0,1000,600)
  if (photograph) ctx.drawImage(photograph,bounds.left,bounds.top,bounds.right-bounds.left,bounds.bottom-bounds.top)
  ctx.globalCompositeOperation='multiply'
  ctx.globalAlpha=.27
  ctx.fillStyle=ice
  ctx.fillRect(0,0,1000,600)
  ctx.globalAlpha=1
  ctx.globalCompositeOperation='source-over'
  const glaze=ctx.createRadialGradient(449,236,36,490,300,563)
  glaze.addColorStop(0,light+'c6')
  glaze.addColorStop(.55,light+'59')
  glaze.addColorStop(1,dark+'bf')
  ctx.fillStyle=glaze
  ctx.fillRect(0,0,1000,600)
  rinkPath(ctx,-4)
  ctx.strokeStyle='#243f569e'
  ctx.lineWidth=8
  ctx.stroke()
  rinkPath(ctx,-10)
  ctx.strokeStyle='#eefaff41'
  ctx.lineWidth=1.5
  ctx.stroke()
  // Light from the perimeter spills onto the ice in shallow pools.
  for(let n=0;n<26;n++) {
    const {x,y}=boundaryAt(n/26,-15)
    const glow=ctx.createRadialGradient(x,y,0,x,y,69)
    glow.addColorStop(0,n%3===0 ? '#e5f8ff79' : '#ffd99d78')
    glow.addColorStop(.39,n%3===0 ? '#ccedff30' : '#ffd19b26')
    glow.addColorStop(1,'#ffffff00')
    ctx.fillStyle=glow
    ctx.fillRect(x-69,y-69,138,138)
  }
  ctx.restore()

  for(let n=0;n<78;n++) {
    const {x,y}=boundaryAt(n/78,11)
    const gold=n%4!==0
    const glow=ctx.createRadialGradient(x,y,0,x,y,10)
    glow.addColorStop(0,gold ? '#ffd59cab' : '#bdecffad')
    glow.addColorStop(1,'#ffffff00')
    ctx.fillStyle=glow
    ctx.fillRect(x-10,y-10,20,20)
    circle(ctx,x,y,n%6===0 ? 3.2 : 2.15)
    ctx.fillStyle=gold ? '#fff1c8' : '#e1fbff'
    ctx.fill()
  }
}

function paintSkater(ctx: Ink, pose: Pose, jacket: string, display: number, ghost = false) {
  const { at,velocity,heading,stride }=pose
  const speed=Math.hypot(velocity.x,velocity.y)
  const step=Math.sin(stride)*Math.min(1,speed/150)
  ctx.save()
  ctx.translate(at.x,at.y)
  ctx.scale(display,display)
  if (ghost) ctx.globalAlpha=.58
  if (!ghost) {
    ctx.fillStyle='#152a4290'
    ctx.beginPath()
    ctx.ellipse(6,7,22,12,.28,0,Math.PI*2)
    ctx.fill()
  }
  ctx.rotate(heading)
  const coat=ctx.createLinearGradient(-7,-12,9,13)
  coat.addColorStop(0,tint(jacket,255,.29))
  coat.addColorStop(.39,jacket)
  coat.addColorStop(1,tint(jacket,17,.51))
  const scarf=ctx.createLinearGradient(-27,8,7,3)
  scarf.addColorStop(0,ghost?'#a1f2ff':'#f48167')
  scarf.addColorStop(.56,ghost?'#79cfee':'#fa5055')
  scarf.addColorStop(1,ghost?'#83c2e9':'#a42135')

  // Opposite limbs alternate as the skater pushes from each blade.
  for (const sign of [-1,1]) {
    const lean=step*sign
    ctx.lineCap='round'
    ctx.strokeStyle=ghost?'#486b98':'#233348'
    ctx.lineWidth=6.9
    ctx.beginPath()
    ctx.moveTo(-2,sign*4.4)
    ctx.quadraticCurveTo(-11+lean*2,sign*6.3,-15+lean*8,sign*8.6)
    ctx.stroke()
    ctx.fillStyle='#e7f3fa'
    ctx.beginPath()
    ctx.roundRect(-20+lean*8,sign*8.6-2.7,14,5.4,2.1)
    ctx.fill()
    ctx.strokeStyle='#879eae'
    ctx.lineWidth=1.2
    ctx.beginPath()
    ctx.moveTo(-20+lean*8,sign*8.6+2.55)
    ctx.lineTo(-7+lean*8,sign*8.6+2.55)
    ctx.stroke()
    ctx.strokeStyle=coat
    ctx.lineWidth=6
    ctx.beginPath()
    ctx.moveTo(3,sign*7)
    ctx.quadraticCurveTo(-4+lean*2,sign*14,-10-lean*5,sign*(15+Math.abs(lean)*2))
    ctx.stroke()
    ctx.fillStyle='#263a50'
    circle(ctx,-10-lean*5,sign*(15+Math.abs(lean)*2),3.2)
    ctx.fill()
  }
  ctx.fillStyle=coat
  ctx.beginPath()
  ctx.ellipse(0,0,13,9.3,.04,0,Math.PI*2)
  ctx.fill()
  ctx.strokeStyle='#ffffff68'
  ctx.lineWidth=1.3
  ctx.beginPath()
  ctx.moveTo(-7,-5.5)
  ctx.quadraticCurveTo(-1,-8.6,6,-6.8)
  ctx.stroke()

  ctx.strokeStyle=scarf
  ctx.lineWidth=4.8
  ctx.beginPath()
  ctx.moveTo(5,5.3)
  ctx.bezierCurveTo(-2,10.5,-11,2+step*4,-28-speed*.047,7+step*6)
  ctx.stroke()
  const cap=ctx.createRadialGradient(9.8,-3.1,.4,11,0,8.1)
  cap.addColorStop(0,'#fff5de')
  cap.addColorStop(.58,ghost?'#91dcf4':'#eecfa3')
  cap.addColorStop(1,ghost?'#557da2':'#997867')
  circle(ctx,11,0,7.6)
  ctx.fillStyle=cap
  ctx.fill()
  ctx.strokeStyle='#fff9e9a1'
  ctx.lineWidth=1.3
  ctx.beginPath()
  ctx.moveTo(13,-6.1)
  ctx.quadraticCurveTo(8,0,13,6.1)
  ctx.stroke()
  ctx.restore()
}

type Chart = { project: Project; route: Course; next?: number; visited?: Set<number>; selected?: number; edit?: boolean; free?: boolean; target?: Point }

function paintCourse(ctx: Ink, chart: Chart, display: number) {
  const { project,route,next,visited,selected,edit,free,target }=chart
  if (!free && (project.guide || edit)) for (const leg of route.legs) {
    ctx.lineJoin='round'
    ctx.lineCap='round'
    ribbon(ctx,leg.line)
    ctx.lineWidth=9.5
    ctx.strokeStyle='#d5faff58'
    ctx.stroke()
    ctx.lineWidth=2.7*Math.sqrt(display)
    ctx.strokeStyle='#245780a7'
    ctx.setLineDash([6,8])
    ctx.stroke()
    ctx.setLineDash([])
  }

  if (!free) for (const [index,p] of project.points.entries()) {
    const active=next===index
    const chosen=edit && selected===index
    const crossed=visited?.has(index) ?? false
    const bright=active || chosen
    if (bright || edit) {
      circle(ctx,p.x,p.y,project.radius)
      ctx.fillStyle=bright?'#ffeeaf47':'#eaf6ff27'
      ctx.fill()
      ctx.strokeStyle=bright?'#fff4c4e6':'#4267867b'
      ctx.lineWidth=bright?2.45:1.55
      ctx.stroke()
    }
    const bead=(bright?18.5:15.5)*display
    ctx.shadowColor='#18395973'
    ctx.shadowBlur=5
    circle(ctx,p.x,p.y,bead)
    ctx.fillStyle=bright?'#f7d486':crossed?'#cbe8ef':'#356889'
    ctx.fill()
    ctx.shadowBlur=0
    ctx.strokeStyle='#f8fdffdb'
    ctx.lineWidth=1.45
    ctx.stroke()
    ctx.fillStyle=bright||crossed?'#19374c':'#f9fcff'
    ctx.font='750 '+Math.round(18*display)+'px system-ui, sans-serif'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.fillText(String(index+1),p.x,p.y+.5)
  }

  if (target) {
    circle(ctx,target.x,target.y,12)
    ctx.lineWidth=1.75
    ctx.strokeStyle='#174e7fb8'
    ctx.stroke()
    circle(ctx,target.x,target.y,9)
    ctx.strokeStyle='#fffaf1c6'
    ctx.stroke()
  }
}

export function fitCanvas(canvas: HTMLCanvasElement, width: number) {
  if (canvas.width===width && canvas.height===Math.round(width*.6)) return false
  canvas.width=width
  canvas.height=Math.round(width*.6)
  return true
}

function pen(canvas: HTMLCanvasElement) {
  const ctx=canvas.getContext('2d')!
  ctx.setTransform(canvas.width/world.width,0,0,canvas.height/world.height,0,0)
  return ctx
}

export function painter(canvas: HTMLCanvasElement) {
  const ground=document.createElement('canvas')
  const blade=document.createElement('canvas')
  let finish: Finish | undefined
  let media: ImageBitmap|null = null
  let painted = false

  function resize() {
    const width=Math.min(1450,Math.max(1,Math.round(canvas.clientWidth*Math.min(devicePixelRatio||1,1.65))))
    if (!fitCanvas(canvas,width)) return
    const old=document.createElement('canvas')
    if (painted) {
      old.width=blade.width
      old.height=blade.height
      old.getContext('2d')!.drawImage(blade,0,0)
    }
    fitCanvas(ground,width)
    fitCanvas(blade,width)
    if (painted) pen(blade).drawImage(old,0,0,world.width,world.height)
    finish=undefined
  }

  return {
    resize,
    texture(image: ImageBitmap) { media=image; finish=undefined },
    clear() { pen(blade).clearRect(0,0,world.width,world.height); painted=false },
    engrave(a: Pose,b: Pose) {
      if (distance(a.at,b.at)<.36) return
      painted=true
      const ctx=pen(blade)
      for (const sign of [-1,1]) {
        const edge=(pose: Pose) => {
          const side=(6.3+Math.sin(pose.stride)*1.1)*sign
          return {
            x:pose.at.x-Math.cos(pose.heading)*13-Math.sin(pose.heading)*side,
            y:pose.at.y-Math.sin(pose.heading)*13+Math.cos(pose.heading)*side,
          }
        }
        const from=edge(a), to=edge(b)
        ribbon(ctx,[from,to])
        ctx.lineWidth=2.6
        ctx.strokeStyle='#2e608129'
        ctx.stroke()
        ctx.lineWidth=1.1
        ctx.strokeStyle='#f3fcffad'
        ctx.stroke()
      }
    },
    draw(chart: Chart, pose?: Pose, ghost?: Pose) {
      if (!canvas.clientWidth) return
      if (finish!==chart.project.finish) {
        fitCanvas(ground,canvas.width)
        fitCanvas(blade,canvas.width)
        paintGround(pen(ground),chart.project,media)
        finish=chart.project.finish
      }
      const ctx=pen(canvas)
      ctx.drawImage(ground,0,0,world.width,world.height)
      ctx.save()
      rinkPath(ctx,-1)
      ctx.clip()
      if (painted) ctx.drawImage(blade,0,0,world.width,world.height)
      const medium=Math.max(1,Math.min(1.48,460/canvas.clientWidth))
      paintCourse(ctx,chart,medium)
      if (ghost) paintSkater(ctx,ghost,'#538dc5',medium,true)
      if (pose) paintSkater(ctx,pose,chart.project.jacket,medium)
      ctx.restore()
    },
  }
}
