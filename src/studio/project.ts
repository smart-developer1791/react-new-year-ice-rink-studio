import { normalize, presetProject, record, type Project } from '../rink/model.ts'

const key='new-year-ice-rink/draft/v1'
const kind='new-year-ice-rink'

export function packProject(project: Project) {
  return JSON.stringify({kind,version:1,project:normalize(project)},null,2)+'\n'
}

export function unpackProject(source: string) {
  const file=record(JSON.parse(source))
  const project=record(file.project)
  if(file.kind!==kind || file.version!==1 || typeof project.title!=='string' || !project.title.trim() ||
    !Array.isArray(project.points) || project.points.some(value => {
      const {x,y}=record(value)
      return typeof x!=='number' || typeof y!=='number'
    })) throw new Error('Choose an Ice Rink Studio project JSON file.')
  return normalize(project)
}

export function readDraft() {
  try {
    const saved=localStorage.getItem(key)
    if(saved) return unpackProject(saved)
  } catch {
    // The studio can also open a fresh draft when storage is unavailable.
  }
  return presetProject()
}

export function saveDraft(project: Project) {
  try { localStorage.setItem(key,packProject(project)) } catch { /* Storage is optional. */ }
}
