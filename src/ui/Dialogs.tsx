import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Copy, FileDown, Upload, X } from 'lucide-react'
import { finishes, jackets, normalize, type Finish, type Project } from '../rink/model.ts'
import { scriptFile } from '../runtime/integration.ts'
import { embedSnippet, makeScript, scriptPath, targetId, testPage } from '../studio/export.ts'
import { downloadText } from '../studio/file.ts'
import { packProject, unpackProject } from '../studio/project.ts'

type Props = { project: Project; close: () => void }

function Dialog({ title, children, close, wide }: {
  title: string; children: ReactNode; close: () => void; wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const label = useId()
  useEffect(() => { ref.current?.showModal() }, [])
  return <dialog ref={ref} aria-labelledby={label} className={wide ? 'dialog wide' : 'dialog'} onCancel={close}>
    <header className="dialog-heading">
      <h2 id={label}>{title}</h2>
      <button className="icon-button" type="button" aria-label="Close dialog" onClick={close}><X size={21} aria-hidden="true" /></button>
    </header>
    {children}
  </dialog>
}

export function SettingsDialog({ project, close, change }: Props & { change: (project: Project) => void }) {
  const [draft,setDraft]=useState(project)
  const patch=(part:Partial<Project>)=>setDraft(current=>({...current,...part}))
  return <Dialog title="Course settings" close={close}>
    <form className="dialog-body" onSubmit={event => {
      event.preventDefault()
      if(!draft.title.trim()) return
      change(normalize(draft))
      close()
    }}>
      <label className="field">Course title
        <input required maxLength={54} value={draft.title} onChange={event=>patch({title:event.currentTarget.value})} />
      </label>
      <label className="field">New Year greeting
        <textarea rows={2} maxLength={145} value={draft.greeting} onChange={event=>patch({greeting:event.currentTarget.value})} />
      </label>
      <div className="split">
        <div className="field">
          <label htmlFor="course-type">Course type</label>
          <select id="course-type" value={draft.closed ? 'loop' : 'sprint'} onChange={event=>patch({closed:event.currentTarget.value==='loop'})}>
            <option value="loop">Closed loop</option><option value="sprint">Point-to-point sprint</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="laps">Laps</label>
          <select id="laps" disabled={!draft.closed} value={draft.closed?draft.laps:1} onChange={event=>patch({laps:Number(event.currentTarget.value)})}>
            <option value="1">1 lap</option><option value="2">2 laps</option><option value="3">3 laps</option>
          </select>
        </div>
      </div>
      <div className="split">
        <label className="range"><span>Gate size <span aria-hidden="true">{draft.radius}</span></span>
          <input type="range" min="24" max="64" value={draft.radius} aria-label="Gate size" onChange={event=>patch({radius:event.currentTarget.valueAsNumber})} />
        </label>
        <label className="range"><span>Ice grip <span aria-hidden="true">{Math.round(draft.grip*100)}%</span></span>
          <input type="range" min="25" max="95" value={draft.grip*100} aria-label="Ice grip"
            onChange={event=>patch({grip:event.currentTarget.valueAsNumber/100})} />
        </label>
      </div>
      <div className="split">
        <div className="field">
          <label htmlFor="ice-finish">Ice finish</label>
          <select id="ice-finish" value={draft.finish} onChange={event=>patch({finish:event.currentTarget.value as Finish})}>
            {Object.entries(finishes).map(([id,title])=><option key={id} value={id}>{title}</option>)}
          </select>
        </div>
        <div className="field"><span>Skater jacket</span>
          <div className="jackets" role="group" aria-label="Skater jacket">
            {jackets.map(({title,color})=><button type="button" key={title} aria-label={title} title={title}
              aria-pressed={draft.jacket===color} style={{backgroundColor:color}} onClick={()=>patch({jacket:color})} />)}
            <input type="color" aria-label="Custom jacket color" value={draft.jacket} onChange={event=>patch({jacket:event.currentTarget.value})} />
          </div>
        </div>
      </div>
      <label className="check"><input type="checkbox" checked={draft.guide} onChange={event=>patch({guide:event.currentTarget.checked})} /> Show the course line</label>
      <label className="check"><input type="checkbox" checked={draft.free} onChange={event=>patch({free:event.currentTarget.checked})} /> Let visitors free skate</label>
      <div className="toolbar"><button type="submit" className="button filled" disabled={!draft.title.trim()}>Apply settings</button></div>
    </form>
  </Dialog>
}

export function ProjectDialog({ project, close, load }: Props & { load: (project: Project) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  return <Dialog title="Project files" close={close}>
    <div className="dialog-body">
      <p>Save your editable course or reopen an Ice Rink Studio project.</p>
      <div className="toolbar">
        <button type="button" className="button filled"
          onClick={() => downloadText(packProject(project), 'application/json', 'ice-rink.project.json')}>
          <FileDown size={17} aria-hidden="true" /> Download project JSON
        </button>
        <button type="button" className="button" onClick={() => input.current?.click()}><Upload size={17} aria-hidden="true" /> Open JSON</button>
      </div>
      <input ref={input} type="file" accept=".json,application/json" hidden aria-label="Open project JSON"
        onChange={async event => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          if (!file) return
          try {
            if (file.size > 200_000) throw new Error('Choose a project JSON file under 200 KB.')
            load(unpackProject(await file.text()))
            close()
          } catch (problem) {
            setError(problem instanceof SyntaxError ? 'The file could not be read as JSON.' :
              problem instanceof Error ? problem.message : 'The project could not be opened.')
          }
        }} />
      {error && <p className="notice" role="alert">{error}</p>}
    </div>
  </Dialog>
}

export function ExportDialog({ project, close }: Props) {
  const [path, setPath] = useState(scriptPath)
  const [id, setId] = useState(targetId)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const field = useRef<HTMLTextAreaElement>(null)
  let snippet = ''
  let issue = ''
  try { snippet = embedSnippet(path, id) } catch (problem) { issue = (problem as Error).message }
  return <Dialog title="Export widget" close={close}>
    <div className="dialog-body">
      <p>Upload the JavaScript file to your site and add this snippet where the rink should appear.</p>
      <label className="field">Script path or URL
        <input spellCheck={false} value={path} onChange={event => { setPath(event.currentTarget.value); setStatus('') }} />
      </label>
      <label className="field">Element ID
        <input spellCheck={false} value={id} onChange={event => { setId(event.currentTarget.value); setStatus('') }} />
      </label>
      <label className="field">Embed code
        <textarea className="code" ref={field} rows={4} readOnly value={snippet} />
      </label>
      <div className="toolbar">
        <button type="button" className="button filled" disabled={busy} onClick={async () => {
          setBusy(true)
          setError('')
          try { downloadText(await makeScript(project), 'text/javascript', scriptFile) }
          catch (problem) { setError((problem as Error).message) }
          finally { setBusy(false) }
        }}><FileDown size={17} aria-hidden="true" /> {busy ? 'Preparing…' : 'Download JS'}</button>
        <button type="button" className="button" disabled={!snippet} onClick={async () => {
          try {
            await navigator.clipboard.writeText(snippet)
            setStatus('Embed code copied.')
          } catch {
            field.current?.focus()
            field.current?.select()
            setStatus('Embed code selected for copying.')
          }
        }}><Copy size={17} aria-hidden="true" /> Copy embed code</button>
      </div>
      {(issue || error) && <p className="notice" role="alert">{issue || error}</p>}
      {status && <p role="status">{status}</p>}
    </div>
  </Dialog>
}

export function TestDialog({ project, close }: Props) {
  const [page, setPage] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    void makeScript(project).then(script => {
      if (active) setPage(testPage(script))
    }).catch(problem => {
      if (active) setError(problem.message)
    })
    return () => { active = false }
  }, [project])

  return <Dialog title="Test on a plain HTML page" close={close} wide>
    <div className="dialog-body">
      <div className="test-tools">
        <p>Try skating in a narrow container or open a standalone page offline.</p>
        <button type="button" className="button" disabled={!page}
          onClick={() => downloadText(page, 'text/html', 'ice-rink-test.html')}>
          <FileDown size={17} aria-hidden="true" /> Download test HTML
        </button>
      </div>
      {error && <p className="notice" role="alert">{error}</p>}
      {!error && !page && <p role="status">Preparing the test page…</p>}
      {page && <iframe className="test-frame" title="Standalone ice rink test" sandbox="allow-scripts" srcDoc={page} />}
    </div>
  </Dialog>
}
