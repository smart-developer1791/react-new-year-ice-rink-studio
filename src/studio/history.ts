export type History<T> = { past: T[]; present: T; future: T[] }

export function history<T>(present: T): History<T> { return { past: [], present, future: [] } }

export function commit<T>(current: History<T>, next: T): History<T> {
  return current.present === next ? current : {
    past: [...current.past.slice(-49), current.present],
    present: next,
    future: [],
  }
}

export function undo<T>(current: History<T>): History<T> {
  const previous = current.past.at(-1)
  return previous === undefined ? current : { past: current.past.slice(0, -1), present: previous, future: [current.present, ...current.future] }
}

export function redo<T>(current: History<T>): History<T> {
  const next = current.future[0]
  return next === undefined ? current : { past: [...current.past, current.present], present: next, future: current.future.slice(1) }
}
