#!/usr/bin/env bash
set -euo pipefail
TIMEFORMAT='real %3R user %3U sys %3S'
time cd "$(dirname "$0")"

: "${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL}"
: "${CAPTURE_DIR:?Set CAPTURE_DIR to an output directory outside the source tree}"
/usr/bin/time -p mkdir -p "$CAPTURE_DIR"
/usr/bin/time -p node --input-type=module <<'NODE'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const runtime = join(process.env.HOME, '.local/share/omgithub-playwright')
const require = createRequire(join(runtime, 'package.json'))
const { chromium } = require('playwright')
const config = JSON.parse(readFileSync(join(runtime, process.platform === 'darwin' ? 'metal.json' : 'linux.json'), 'utf8'))
if (process.platform === 'linux') process.env.DISPLAY ||= ':' + readFileSync(join(runtime, 'display'), 'utf8').trim()
const url = process.env.CAPTURE_URL
const output = process.env.CAPTURE_DIR
const origin = new URL(url).origin
let browser
let exitCode = 1
const transient = error => {
  error.exitCode = 75
  throw error
}
try {
  browser = await chromium.launch({ ...config.browser.launchOptions, timeout: 30000 }).catch(transient)
  for (const [name, width, height] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 }).catch(transient)
    page.setDefaultTimeout(30000)
    const appErrors = []
    page.on('pageerror', error => appErrors.push(error.message))
    page.on('response', response => {
      if (response.status() >= 400 && new URL(response.url()).origin === origin && !new URL(response.url()).pathname.endsWith('/favicon.ico')) {
        appErrors.push(`HTTP ${response.status()}: ${response.url()}`)
      }
    })
    let response
    try {
      response = await page.goto(url, { waitUntil: 'load', timeout: 45000 })
    } catch (error) {
      transient(error)
    }
    if (!response) transient(new Error(`No response loading ${url}`))
    if (!response.ok()) {
      const error = new Error(`HTTP ${response.status()} loading preview`)
      error.exitCode = [408, 429, 500, 502, 503, 504].includes(response.status()) ? 75 : 1
      throw error
    }
    // Wait for actual game UI and its canvas, not merely an empty document body.
    await page.locator('#start h1').waitFor({ state: 'visible' })
    await page.waitForFunction(() => {
      const canvas = document.querySelector('#game')
      return canvas instanceof HTMLCanvasElement && canvas.width > 0 && canvas.height > 0 && document.fonts.status === 'loaded'
    })
    await page.waitForTimeout(1000)
    if (appErrors.length) throw new Error(`App rendering failed: ${appErrors.join('; ')}`)
    await page.screenshot({ path: join(output, `final-${name}.png`), timeout: 30000 }).catch(error => {
      if (error.name === 'TimeoutError' || !browser.isConnected()) transient(error)
      throw error
    })
    console.log(`Saved ${name} screenshot: ${join(output, `final-${name}.png`)}`)
    await page.close()
  }
  exitCode = 0
} catch (error) {
  console.error(error)
  exitCode = error.exitCode || 1
} finally {
  try {
    await browser?.close()
  } catch (error) {
    console.error(`Could not close capture browser: ${error}`)
    if (exitCode === 0) exitCode = 75
  }
}
process.exitCode = exitCode
NODE
