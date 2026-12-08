import { useEffect, useState } from 'react'
import { Code2, FlaskConical, FolderOpen, Route, Settings2, Snowflake } from 'lucide-react'
import { layoutIssue, presetProject, presets, type Project } from './rink/model.ts'
import { commit, history, redo, undo } from './studio/history.ts'
import { readDraft, saveDraft } from './studio/project.ts'
import { ExportDialog, ProjectDialog, SettingsDialog, TestDialog } from './ui/Dialogs.tsx'
import { Rink, Workshop } from './ui/Workshop.tsx'

type Panel = 'project'|'test'|'export'|'settings'
type View = 'skate'|'build'

export default function App() {
  const [edits,setEdits]=useState(()=>history(readDraft()))
  const {present:project,past,future}=edits
  const issue=layoutIssue(project)
  const [view,setView]=useState<View>(()=>issue?'build':'skate')
  const [panel,setPanel]=useState<Panel|null>(null)
  const close=()=>setPanel(null)
  useEffect(()=>{saveDraft(project)},[project])

  function change(next:Project) {
    setEdits(current=>commit(current,next))
    if(layoutIssue(next)) setView('build')
  }

  return <>
    <header className="topbar">
      <div className="shell topbar-inner">
        <div className="brand"><span className="brand-icon"><Snowflake size={22} aria-hidden="true" /></span> Ice Rink Studio</div>
        <nav className="toolbar top-actions" aria-label="Project actions">
          <button type="button" className="button plain" onClick={()=>setPanel('project')}><FolderOpen size={17} aria-hidden="true" /> Project</button>
          <button type="button" className="button" disabled={!!issue} onClick={()=>setPanel('test')}><FlaskConical size={17} aria-hidden="true" /> Test embed</button>
          <button type="button" className="button filled" disabled={!!issue} onClick={()=>setPanel('export')}><Code2 size={17} aria-hidden="true" /> Export widget</button>
        </nav>
      </div>
    </header>
    <main className="shell main">
      <div className="masthead">
        <div><h1>Skate the figure<span>.</span></h1><p>Glide through the gates and leave a new line on the ice.</p></div>
        <div className="mode-row">
          <div className="segments" role="group" aria-label="Studio mode">
            <button type="button" aria-pressed={view==='skate'} disabled={!!issue} onClick={()=>setView('skate')}>Skate</button>
            <button type="button" aria-pressed={view==='build'} onClick={()=>setView('build')}><Route size={16} aria-hidden="true" /> Build course</button>
          </div>
        </div>
      </div>
      <div className="course-bar">
        <div className="field preset">
          <label htmlFor="rink-preset">Starting course</label>
          <select id="rink-preset" value="" onChange={event=>{
            if(!event.currentTarget.value) return
            const next=presetProject(presets[Number(event.currentTarget.value)-1])
            change({...next,greeting:project.greeting})
          }}>
            <option value="">Load a course</option>
            {presets.map((preset,index)=><option key={preset.title} value={index+1}>{preset.title}</option>)}
          </select>
        </div>
        <button type="button" className="button" onClick={()=>setPanel('settings')}><Settings2 size={16} aria-hidden="true" /> Course settings</button>
      </div>
      {view==='skate' ? <Rink project={project} obscured={!!panel} /> :
        <Workshop project={project} change={change} canUndo={!!past.length} canRedo={!!future.length}
          undo={()=>setEdits(undo)} redo={()=>setEdits(redo)} />}
    </main>
    {panel==='settings' && <SettingsDialog project={project} close={close} change={change} />}
    {panel==='project' && <ProjectDialog project={project} close={close} load={change} />}
    {panel==='test' && <TestDialog project={project} close={close} />}
    {panel==='export' && <ExportDialog project={project} close={close} />}
  </>
}
