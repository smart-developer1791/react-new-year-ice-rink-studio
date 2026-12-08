import { layoutIssue, normalize, type Project } from '../rink/model.ts'
import { scriptFile, startMarker } from '../runtime/integration.ts'

export const scriptPath = '/assets/' + scriptFile
export const targetId = 'new-year-ice-rink'

export function embedSnippet(source: string, id: string) {
  const path = source.trim()
  if (!path || /[\s"'<>\\]/.test(path) || /^[#?]/.test(path)) {
    throw new Error('Enter a script path or an HTTP(S) URL.')
  }
  let url: URL
  try { url = new URL(path, 'https://example.invalid/') } catch { throw new Error('The script address is invalid.') }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('Use an HTTP(S) URL or a relative path.')
  if (!/^[a-zA-Z][\w-]{0,69}$/.test(id)) throw new Error('Start the element ID with a letter and use only letters, numbers, dashes, or underscores.')
  return '<div id="' + id + '"></div>\n<script defer src="' + path.replace(/&/g, '&amp;') + '" data-target="#' + id + '"></script>'
}

export async function makeScript(project: Project) {
  const issue = layoutIssue(project)
  if (issue) throw new Error(issue)
  const response = await fetch(import.meta.env.BASE_URL + scriptFile)
  if (!response.ok) throw new Error('The ice rink widget could not be loaded.')
  const runtime = (await response.text()).trimEnd()
  const marker = runtime.lastIndexOf(startMarker)
  if (marker === -1 || !runtime.endsWith(');')) throw new Error('The ice rink widget is incomplete.')
  return runtime.slice(0, marker) + startMarker + JSON.stringify(normalize(project)).replace(/</g, '\\u003c') + ');\n'
}

export function testPage(script: string) {
  return [
    '<!doctype html><html lang="en"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<title>Ice Rink embed test</title>',
    '<style>',
    '*{box-sizing:border-box}body{margin:0;color:#242b33;background:#eeeee9;font:16px/1.5 system-ui,sans-serif}',
    'main{max-width:760px;margin:auto;padding:16px 13px 26px}h1{font-size:1.25rem;margin:0 0 7px}',
    'details{margin:10px 0}summary{cursor:pointer}#narrow:checked~#rink-mount{max-width:320px;margin-inline:auto}',
    '</style></head><body><main>',
    '<h1>Ice Rink embed test</h1>',
    '<input id="narrow" type="checkbox"><label for="narrow"> Use a narrow container</label>',
    '<details><summary>Test a control on the host page</summary><p>This section belongs to the host page.</p></details>',
    '<div id="rink-mount"></div>',
    '<p role="status" id="receipt">The host is waiting for a completed run.</p>',
    '</main><script>',
    "document.addEventListener('new-year-ice-rink:finish', function (event) {",
    "  document.getElementById('receipt').textContent = 'Finished “' + event.detail.title + '” in ' + event.detail.seconds.toFixed(2) + ' s.';",
    '});',
    '</script>',
    '<script data-target="#rink-mount">' + script.replace(/<\/script/gi, '<\\/script') + '</script>',
    '</body></html>',
  ].join('\n')
}
