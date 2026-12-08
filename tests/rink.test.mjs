import assert from 'node:assert/strict'
import test from 'node:test'
import { distanceToLeg, interpolate, makeCourse } from '../src/rink/course.ts'
import { boundaryAt, distance, enterCircle, keepOnIce } from '../src/rink/geometry.ts'
import { gateLimit, layoutIssue, normalize, presetProject, presets, starter } from '../src/rink/model.ts'
import { makeRace, readFrame, skate, startingPose, stepTime } from '../src/rink/race.ts'
import { embedSnippet, testPage } from '../src/studio/export.ts'
import { commit, history, redo, undo } from '../src/studio/history.ts'
import { packProject, unpackProject } from '../src/studio/project.ts'

function close(a,b,tolerance=1e-8) {
  assert.ok(Math.abs(a-b)<tolerance, a+' differs from '+b)
}

function follow(race,project) {
  let result
  for(let n=0;n<8000 && !result;n++) result=race.step({target:project.points[race.view.current?.to??0]})
  assert.ok(result)
  return result
}

test('the rounded boards contain skaters and share the perimeter used to place the lights', () => {
  for(let n=0;n<78;n++) {
    const at=boundaryAt(n/78)
    close(distance(at,keepOnIce(at,0)),0)
  }
  close(distance(boundaryAt(0),boundaryAt(1)),0)
  assert.deepEqual(keepOnIce({x:20,y:300}),{x:72,y:300})
  const corner=keepOnIce({x:0,y:0})
  assert.ok(corner.x>72 && corner.y>69)
  assert.equal(keepOnIce(corner),corner)
})

test('crossing a gate is detected even if both sampled positions are outside it', () => {
  const ring={x:170,y:240}
  close(enterCircle({x:80,y:240},{x:280,y:240},ring,25),.325)
  assert.equal(enterCircle({x:80,y:210},{x:280,y:210},ring,25),undefined)
  assert.equal(enterCircle({x:170,y:240},{x:170,y:240},ring,25),0)
  assert.equal(enterCircle({x:80,y:240},{x:81,y:240},ring,25),undefined)
})

test('the centripetal curve meets the gates and produces ordered loop or sprint legs', () => {
  const [a,b,c,d]=starter.points
  assert.deepEqual(interpolate(a,b,c,d,0),b)
  close(distance(interpolate(a,b,c,d,1),c),0)
  const loop=makeCourse({...starter,laps:2})
  assert.equal(loop.total,starter.points.length*2)
  assert.equal(loop.legs.at(-1).to,0)
  const sprint=makeCourse({...starter,closed:false})
  assert.equal(sprint.total,starter.points.length-1)
  assert.equal(sprint.legs.at(-1).to,starter.points.length-1)
  for(const [index,leg] of loop.legs.entries()) {
    close(distance(leg.line[0],starter.points[index]),0)
    close(distance(leg.line.at(-1),starter.points[leg.to]),0)
    close(distanceToLeg(leg.line[11],leg),0)
    assert.ok(leg.length>=distance(starter.points[index],starter.points[leg.to]))
  }
})

test('the skater coasts on release, brakes faster, and stops against the boards', () => {
  let state={...startingPose(starter),at:{x:420,y:300}}
  for(let n=0;n<90;n++) state=skate(state,{direction:{x:1,y:0}},.62,stepTime)
  assert.ok(state.velocity.x>220)
  const coast=skate(state,{},.62,.08)
  const brake=skate(state,{brake:true},.62,.08)
  assert.ok(coast.at.x>state.at.x && coast.velocity.x>brake.velocity.x)
  assert.ok(brake.at.x<coast.at.x)
  for(let n=0;n<350;n++) state=skate(state,{direction:{x:1,y:0}},.62,stepTime)
  close(state.at.x,927)
  close(state.velocity.x,0)
})

test('preset races finish deterministically while a free skate keeps its gates and replays untouched', () => {
  for(const preset of presets) {
    const p=presetProject(preset)
    assert.equal(layoutIssue(p),undefined)
    const course=makeCourse(p)
    const race=makeRace(p,course)
    const result=follow(race,p)
    assert.equal(result.gates,course.total)
    assert.ok(result.seconds>2 && result.precision>=75)
    assert.equal(race.view.last.frames.at(-1).passed,course.total)
    assert.equal(race.view.best.result,result)
    race.reset()
    assert.deepEqual(follow(race,p),result)
    race.reset('free')
    for(let n=0;n<220;n++) assert.equal(race.step({direction:{x:0,y:-1}}),undefined)
    assert.equal(race.view.mode,'free')
    assert.equal(race.view.passed,0)
    assert.equal(race.view.last.result.seconds,result.seconds)
  }
})

test('pause freezes the race and replay samples the recorded run without another finish', () => {
  const p={...starter,laps:2}
  const race=makeRace(p,makeCourse(p))
  for(let n=0;n<28;n++) race.step({target:p.points[1]})
  assert.equal(race.pause(),true)
  const held=race.view
  race.step({target:p.points[1]})
  assert.deepEqual(race.view,held)
  assert.equal(race.resume(),true)
  const result=follow(race,p)
  assert.equal(result.laps,2)
  assert.equal(result.gates,p.points.length*2)
  assert.equal(race.replay(),true)
  const record=race.view.last
  for(let n=0;n<8000 && race.view.phase==='replay';n++) assert.equal(race.step({}),undefined)
  assert.equal(race.view.phase,'finished')
  assert.equal(race.view.elapsed,result.seconds)
  assert.equal(race.view.passed,result.gates)
  assert.equal(race.view.last,record)
  const [a,b]=record.frames
  const middle=readFrame(record.frames,(a.time+b.time)/2)
  close(middle.pose.at.x,(a.pose.at.x+b.pose.at.x)/2)
})

test('precision drops when traveled distance leaves the current leg', () => {
  const p={...starter,closed:false,points:[{x:220,y:310},{x:470,y:310},{x:740,y:310}]}
  const normal=makeRace(p,makeCourse(p))
  const target=follow(normal,p)
  const detour=makeRace(p,makeCourse(p))
  for(let n=0;n<180;n++) detour.step({target:{x:300,y:150}})
  assert.equal(detour.view.passed,0)
  const result=follow(detour,p)
  assert.equal(result.gates,2)
  assert.ok(result.precision<target.precision-12)
  assert.ok(result.seconds>target.seconds)
})

test('project normalization sanitizes gates and protects the editor from overlapping legs', () => {
  const project=normalize({title:'  Snow  Sprint ',closed:false,laps:9,finish:'constructor',radius:500,grip:-1,jacket:'#AAFF00',
    points:[{x:0,y:0},{x:610,y:410},{x:'hello',y:5},...Array(20).fill({x:500,y:300})],guide:false,free:false})
  assert.equal(project.title,'Snow Sprint')
  assert.equal(project.laps,1)
  assert.equal(project.points.length,gateLimit-1)
  assert.equal(project.finish,'blue')
  assert.equal(project.radius,64)
  assert.equal(project.grip,.25)
  assert.equal(project.jacket,'#aaff00')
  assert.equal(project.guide,false)
  assert.equal(project.free,false)
  assert.match(layoutIssue(project),/farther apart/)
  assert.match(layoutIssue({...project,points:[]}),/two gates/)
})

test('project files round-trip a finished course or a blank board, with reversible edits', () => {
  for(const preset of presets.map(presetProject)) assert.deepEqual(unpackProject(packProject(preset)),preset)
  const blank={...starter,points:[]}
  assert.deepEqual(unpackProject(packProject(blank)),blank)
  const newer=JSON.parse(packProject(blank))
  assert.throws(()=>unpackProject(JSON.stringify({...newer,version:3})),/project JSON/)
  assert.throws(()=>unpackProject(JSON.stringify({...newer,project:{...blank,points:[{}]}})),/project JSON/)
  const added=commit(history(starter),blank)
  assert.equal(undo(added).present,starter)
  assert.equal(redo(undo(added)).present,blank)
})

test('the portable snippet validates its target and HTML escape boundaries', () => {
  const code=embedSnippet('/assets/rink.js?v=1&edition=2','rink-2')
  assert.match(code,/src="\/assets\/rink\.js\?v=1&amp;edition=2" data-target="#rink-2"/)
  assert.throws(()=>embedSnippet('javascript:alert(1)','rink'),/HTTP/)
  assert.throws(()=>embedSnippet('/rink.js','x " y'),/element ID/)
  const html=testPage('window.echo = "</script>";')
  assert.ok(html.includes('window.echo = "<\\/script>";'))
  assert.ok(html.includes('data-target="#rink-mount"'))
  assert.ok(html.includes('new-year-ice-rink:finish'))
})
