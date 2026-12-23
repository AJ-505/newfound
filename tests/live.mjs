import { fileURLToPath } from 'node:url'
import { scoreboard, wait, withChrome } from './chrome.mjs'

const page = process.argv[2]
if (!page)
  throw new Error('Usage: node tests/live.mjs https://address/ [folder]')
const out =
  process.argv[3] || fileURLToPath(new URL('../captures', import.meta.url))
const { score, check } = scoreboard()

try {
  await withChrome(
    { page, out, limit: 180000 },
    async ({ run, shot, open, problems, outside }) => {
      await open('', 1440, 900, false)
      const base = await run(
        `return {title:document.title,robots:document.querySelector('meta[name="robots"]')?.content,description:document.querySelector('meta[name="description"]')?.content,hasCard:!!document.querySelector('.login-card'),hasTop:!!document.querySelector('.top'),button:[...document.querySelectorAll('button')].map(b=>b.textContent.trim()).find(t=>t.includes('Google'))||'',dash:/[\\u2013\\u2014]/.test(document.body.innerText),overflow:document.documentElement.scrollWidth-innerWidth}`,
      )
      check(
        'the live page is Newfound',
        base.title === 'Newfound' && base.description?.includes('Newfound'),
      )
      check('noindex meta is still on', base.robots === 'noindex, nofollow')
      check(
        'the sign-in screen opens',
        base.hasCard && base.button.length > 0,
        base.button,
      )
      check('no long dash on the page', !base.dash)
      check(
        'no side scroll on desktop',
        base.overflow <= 0,
        String(base.overflow),
      )
      const fonts = await run(
        `return {loaded:[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family),failed:[...document.fonts].filter(f=>f.status==='error').map(f=>f.family)}`,
      )
      check(
        'fonts load',
        fonts.loaded.length > 0 && fonts.failed.length === 0,
        JSON.stringify(fonts),
      )
      const files = await run(
        `const list=['/','/img/1547357812-4a336d835928.webp','/audio/ogbete.mp3','/fonts/inter-tight.woff2','/studio','/invite/not-a-real-code'];const rows=[];for(const f of list){const r=await fetch(f,{method:'GET',redirect:'follow'});rows.push({f,status:r.status,robots:r.headers.get('x-robots-tag')||'',cache:r.headers.get('cache-control')||''})}return rows`,
      )
      check(
        'every live address answers',
        files.every((row) => row.status === 200),
        JSON.stringify(files.map((row) => `${row.f}:${row.status}`)),
      )
      check(
        'noindex header is still on',
        files.every((row) => row.robots.includes('noindex')),
        files.map((row) => row.robots).join(' | '),
      )
      check(
        'media has a long cache',
        files
          .filter(
            (row) =>
              row.f.startsWith('/img/') ||
              row.f.startsWith('/audio/') ||
              row.f.startsWith('/fonts/'),
          )
          .every((row) => row.cache.includes('max-age=86400')),
      )
      await shot('live-login-desktop')
      await open('', 390, 844, true)
      const phone = await run(
        `return {overflow:document.documentElement.scrollWidth-innerWidth,card:document.querySelector('.login-card')?.getBoundingClientRect().width||0,viewport:innerWidth}`,
      )
      check(
        'the phone page has no side scroll',
        phone.overflow <= 0 && phone.card > 0 && phone.card <= phone.viewport,
      )
      await shot('live-login-phone')
      check(
        'no console errors',
        problems.length === 0,
        problems.slice(0, 5).join(' / '),
      )
      const external = outside.filter((url) => !/clerk/i.test(url))
      check(
        'no outside requests beside Clerk',
        external.length === 0,
        external.slice(0, 3).join(' '),
      )
      await wait(100)
    },
  )
} catch (error) {
  score.failed++
  console.log('FAIL crash', error.stack)
}
console.log(`${score.passed} passed, ${score.failed} failed`)
process.exit(score.failed ? 1 : 0)
