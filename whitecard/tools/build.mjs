// Rebuilds whitecard/index.html from whitecard/src: keeps the existing <style> (base + vars) and appends fresh Tailwind utilities.
// Uso: in una cartella con npm i react react-dom framer-motion lucide-react qrcode-generator @supabase/supabase-js esbuild tailwindcss@3
//      copia questo file lì ed esegui: node build.mjs /percorso/whitecard
import { build } from 'esbuild'
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const W = process.argv[2]
const here = path.dirname(new URL(import.meta.url).pathname)
const html = fs.readFileSync(path.join(W, 'index.html'), 'utf8')
const oldCss = html.match(/<style>([\s\S]*?)<\/style>/)[1]
const headRest = html.slice(html.indexOf('</style>') + 8, html.indexOf('<body>'))

fs.writeFileSync(path.join(here, 'tw.css'), '@tailwind utilities;')
fs.writeFileSync(path.join(here, 'tailwind.config.cjs'), `module.exports={content:[${JSON.stringify(path.join(W, 'src/**/*.{ts,tsx}'))}],corePlugins:{preflight:false}}`)
execSync(`npx tailwindcss -c tailwind.config.cjs -i tw.css -o out.css --minify`, { cwd: here, stdio: 'inherit' })
const { default: postcss } = await import(path.join(here, 'node_modules/postcss/lib/postcss.js'))
const oldRoot = postcss.parse(oldCss), have = new Set()
oldRoot.walkRules(r => have.add((r.parent.type === 'atrule' ? '@' + r.parent.params : '') + r.selector))
const plain = [], media = []
postcss.parse(fs.readFileSync(path.join(here, 'out.css'), 'utf8')).each(n => {
  if (n.type === 'rule' && !have.has(n.selector)) plain.push(n.toString())
  if (n.type === 'atrule' && n.name === 'media') { n.each(r => { if (r.type === 'rule' && have.has('@' + n.params + r.selector)) r.remove() }); if (n.nodes.length) media.push(n.toString()) }
})
const cut = oldCss.indexOf('.sr-only{')
const css = oldCss.slice(0, cut) + plain.join('') + oldCss.slice(cut) + media.join('')

const r = await build({
  entryPoints: [path.join(W, 'src/main.tsx')], bundle: true, write: false, format: 'esm', minify: true, jsx: 'automatic',
  nodePaths: [path.join(here, 'node_modules')], loader: { '.css': 'empty' }, define: { 'process.env.NODE_ENV': '"production"' }, legalComments: 'none', plugins: [{ name: 'nocss', setup(b) { b.onResolve({ filter: /\.css$/ }, a => ({ path: a.path, namespace: 'nocss' })); b.onLoad({ filter: /.*/, namespace: 'nocss' }, () => ({ contents: '', loader: 'js' })) } }],
})
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
const out = `<!DOCTYPE html><html lang=it><style>${css}</style>${headRest}<body>\n    <div id=root></div>\n    <script type="module">${js}</script>\n  \n`
fs.writeFileSync(path.join(W, 'index.html'), out)
console.log('ok', (out.length / 1024).toFixed(0) + ' KB')
