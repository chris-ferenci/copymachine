import * as esbuild from 'esbuild'
import { readFileSync, writeFileSync, watch } from 'node:fs'

const isWatch = process.argv.includes('--watch')

const shared = {
  bundle: true,
  format: 'iife',
  target: 'es2020',
  logLevel: 'info',
}

async function buildCode() {
  await esbuild.build({
    ...shared,
    entryPoints: ['src/code.ts'],
    outfile: 'code.js',
  })
}

async function buildUi() {
  const result = await esbuild.build({
    ...shared,
    entryPoints: ['src/ui/ui.ts'],
    write: false,
    loader: { '.svg': 'text' },
  })
  const js = result.outputFiles[0].text
  const css = readFileSync('src/ui/ui.css', 'utf8')
  const template = readFileSync('src/ui/ui.html', 'utf8')
  const html = template
    .replace('/* INJECT_CSS */', css)
    .replace('/* INJECT_JS */', js)
  writeFileSync('ui.html', html)
}

let building = false
let queued = false

async function buildAll() {
  if (building) {
    queued = true
    return
  }
  building = true
  try {
    await buildCode()
    await buildUi()
    console.log(`[${new Date().toLocaleTimeString()}] built code.js and ui.html`)
  } catch (error) {
    console.error(error)
    if (!isWatch) process.exitCode = 1
  } finally {
    building = false
    if (queued) {
      queued = false
      await buildAll()
    }
  }
}

await buildAll()

if (isWatch) {
  console.log('Watching src/ for changes…')
  watch('src', { recursive: true }, () => {
    void buildAll()
  })
  watch('logomark.svg', () => {
    void buildAll()
  })
}
