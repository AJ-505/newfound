import { spawn } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'

const FLAGS = [
  '--no-sandbox',
  '--disable-gpu',
  '--mute-audio',
  '--hide-scrollbars',
  '--remote-debugging-port=0',
]
const KEY_CODES = { Tab: 9, Enter: 13, Escape: 27, ' ': 32 }
const KEY_TEXT = { Enter: '\r', ' ': ' ' }

export const wait = (ms) => new Promise((done) => setTimeout(done, ms))

export function scoreboard() {
  const score = { passed: 0, failed: 0 }
  const check = (name, ok, detail = '') => {
    score[ok ? 'passed' : 'failed']++
    console.log(ok ? 'PASS' : 'FAIL', name, detail)
  }
  return { score, check }
}

export async function withChrome({ page, out, limit = 420000 }, work) {
  if (!process.env.CHROME)
    throw new Error('Set CHROME to the path of chrome-headless-shell')
  mkdirSync(out, { recursive: true })
  const profile = `${out}/profile`
  const chrome = spawn(
    process.env.CHROME,
    [...FLAGS, `--user-data-dir=${profile}`, 'about:blank'],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  )
  const stop = setTimeout(() => {
    console.log('TIMEOUT')
    chrome.kill('SIGKILL')
    process.exit(2)
  }, limit)
  try {
    return await work(await connect(chrome, page, out))
  } finally {
    clearTimeout(stop)
    chrome.kill()
    await new Promise((done) => {
      chrome.once('exit', done)
      setTimeout(done, 3000)
    })
    rmSync(profile, { recursive: true, force: true })
  }
}

async function connect(chrome, page, out) {
  const port = await new Promise((done) => {
    let text = ''
    chrome.stderr.on('data', (part) => {
      text += part
      const hit = text.match(/127\.0\.0\.1:(\d+)/)
      if (hit) done(hit[1])
    })
  })
  const target = (
    await (await fetch(`http://127.0.0.1:${port}/json`)).json()
  ).find((item) => item.type === 'page')
  const socket = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((done) => {
    socket.onopen = done
  })

  let next = 0
  const waiting = new Map()
  const problems = []
  const outside = []
  const origin = new URL(page).origin
  const isLocal = (url) =>
    /^(file|data|blob|about):/.test(url) || url.startsWith(`${origin}/`)
  const events = {
    'Runtime.exceptionThrown': ({ exceptionDetails }) =>
      problems.push(
        exceptionDetails.exception?.description || exceptionDetails.text,
      ),
    'Log.entryAdded': ({ entry }) => {
      if (entry.level === 'error')
        problems.push(`${entry.text} ${entry.url || ''}`)
    },
    'Network.requestWillBeSent': ({ request }) => {
      if (!isLocal(request.url)) outside.push(request.url)
    },
  }
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data)
    if (!message.id) return events[message.method]?.(message.params)
    const { done, fail } = waiting.get(message.id)
    waiting.delete(message.id)
    if (message.error) fail(new Error(message.error.message))
    else done(message.result)
  }

  const send = (method, params = {}) =>
    new Promise((done, fail) => {
      const id = ++next
      waiting.set(id, { done, fail })
      socket.send(JSON.stringify({ id, method, params }))
    })
  const run = async (code) => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', {
      expression: `(async()=>{${code}})()`,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true,
    })
    if (exceptionDetails)
      throw new Error(exceptionDetails.exception?.description)
    return result.value
  }
  const press = async (key) => {
    const base = {
      key,
      code: key === ' ' ? 'Space' : key,
      windowsVirtualKeyCode: KEY_CODES[key],
    }
    await send('Input.dispatchKeyEvent', {
      type: 'keyDown',
      ...base,
      ...(KEY_TEXT[key] && { text: KEY_TEXT[key] }),
    })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base })
    await wait(60)
  }
  const clickAt = async (x, y) => {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
    for (const type of ['mousePressed', 'mouseReleased'])
      await send('Input.dispatchMouseEvent', {
        type,
        x,
        y,
        button: 'left',
        clickCount: 1,
      })
    await wait(150)
  }
  const click = async (selector) => {
    const at = await run(
      `const el=document.querySelector(${JSON.stringify(selector)});const b=el.getBoundingClientRect();const x=b.left+b.width/2,y=b.top+b.height/2;const hit=document.elementFromPoint(x,y);return {x,y,ok:!!hit&&(el.contains(hit)||hit.contains(el))}`,
    )
    if (!at.ok) console.log('  covered:', selector)
    await clickAt(at.x, at.y)
  }
  const settle = () =>
    run(
      `const end=performance.now()+6000;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));while(performance.now()<end&&document.getAnimations().some(a=>a.playState==="running"&&a.effect.getComputedTiming().iterations!==Infinity))await new Promise(r=>setTimeout(r,50))`,
    )
  const pictures = () =>
    run(
      `const near=[...document.images].filter(i=>{const b=i.getBoundingClientRect();return b.top<innerHeight&&b.bottom>0});await Promise.race([Promise.all(near.map(i=>{i.loading="eager";return i.decode().catch(()=>{})})),new Promise(r=>setTimeout(r,15000))])`,
    )
  const shot = async (name) => {
    await pictures()
    await settle()
    const { data } = await send('Page.captureScreenshot', { format: 'png' })
    writeFileSync(`${out}/${name}.png`, Buffer.from(data, 'base64'))
  }
  const open = async (hash, width, height, phone) => {
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: phone ? 2 : 1,
      mobile: !!phone,
    })
    await send('Page.navigate', { url: 'about:blank' })
    await wait(150)
    await send('Page.navigate', { url: page + hash })
    await wait(1200)
    for (
      let turn = 0;
      turn < 60 &&
      !(await run(
        `return document.readyState==="complete"&&!!(document.querySelector(".login-card")||document.querySelector(".top")||document.querySelector(".studio-card"))`,
      ));
      turn++
    )
      await wait(250)
    await run(`await document.fonts.ready`)
    await pictures()
    await wait(300)
  }

  for (const domain of ['Page', 'Runtime', 'Log', 'Network'])
    await send(`${domain}.enable`)
  return {
    send,
    run,
    press,
    clickAt,
    click,
    settle,
    pictures,
    shot,
    open,
    problems,
    outside,
  }
}
