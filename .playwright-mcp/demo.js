async (page) => {
  // Records the demo videos. Each scenario runs in its own browser context with video on,
  // so that each one is a separate file and starts with an empty local store.
  // A visible pointer, a ring at each click, and a caption are drawn on the page:
  // a headless recording does not show the real pointer.
  // Playwright writes each video here as a .webm file. Convert it with ffmpeg to the MP4 files in demo/.
  const DIR = globalThis.DEMO_DIR ?? '/Users/joshuayang/Documents/Tree of Life/.playwright-mcp/shots/video'
  // The committed version of the app runs on its own port, so that work in progress cannot change the demo.
  const BASE = globalThis.DEMO_BASE ?? 'http://localhost:5173/'
  const which = (globalThis.DEMO_ONLY ?? [1, 2, 3])
  const overlay = () => {
    addEventListener('DOMContentLoaded', () => {
      const st = document.createElement('style')
      st.textContent = `
        #demo-cursor{position:fixed;left:-40px;top:-40px;width:24px;height:24px;z-index:2147483647;pointer-events:none;transform:translate(-4px,-3px)}
        #demo-cap{position:fixed;left:50%;bottom:76px;transform:translateX(-50%);z-index:2147483646;pointer-events:none;background:rgba(18,32,24,.93);color:#fff;font:600 16px/1.4 -apple-system,system-ui,sans-serif;padding:10px 18px;border-radius:11px;box-shadow:0 8px 24px rgba(0,0,0,.28);max-width:78%;text-align:center;transition:opacity .25s;white-space:nowrap}
        #demo-cap kbd{display:inline-block;margin:0 2px;padding:0 6px;border-radius:5px;background:#fff;color:#123;font:700 13px/20px ui-monospace,monospace}
        .demo-ring{position:fixed;width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;border:2.5px solid #2f6fed;z-index:2147483646;pointer-events:none;animation:demo-ring .55s ease-out forwards}
        @keyframes demo-ring{from{transform:scale(.3);opacity:1}to{transform:scale(1.7);opacity:0}}`
      document.head.append(st)
      const c = document.createElement('div')
      c.id = 'demo-cursor'
      c.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24"><path d="M4 2.5l14.5 8.6-6.3 1.6 3.6 7.3-2.9 1.4-3.6-7.3-5.3 3.9z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>'
      document.body.append(c)
      const cap = document.createElement('div')
      cap.id = 'demo-cap'
      cap.style.opacity = '0'
      document.body.append(cap)
      addEventListener('mousemove', (e) => { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px' }, true)
      addEventListener('pointerdown', (e) => {
        const r = document.createElement('div')
        r.className = 'demo-ring'
        r.style.left = e.clientX + 'px'
        r.style.top = e.clientY + 'px'
        document.body.append(r)
        setTimeout(() => r.remove(), 700)
      }, true)
      window.__cap = (html) => { cap.innerHTML = html; cap.style.opacity = html ? '1' : '0' }
    })
  }

  const record = async (name, scenario, setup) => {
    const ctx = await page.context().browser().newContext({ viewport: { width: 1280, height: 800 }, recordVideo: { dir: DIR, size: { width: 1280, height: 800 } } })
    await ctx.addInitScript(overlay)
    if (setup) await ctx.addInitScript(setup)
    const p = await ctx.newPage()
    const wait = (ms) => p.waitForTimeout(ms)
    const cap = (html) => p.evaluate((h) => window.__cap(h), html)
    const move = (x, y, steps = 22) => p.mouse.move(x, y, { steps })
    const centre = async (locator) => {
      const b = await locator.first().boundingBox()
      return { x: b.x + b.width / 2, y: b.y + b.height / 2, b }
    }
    const clickOn = async (locator, opts) => {
      const { x, y } = await centre(locator)
      await move(x, y)
      await wait(180)
      await p.mouse.click(x, y, opts)
    }
    const button = (name) => p.getByRole('button', { name, exact: true })
    const node = (text) => p.locator('[data-kind="node"]', { hasText: text })
    const type = (text) => p.keyboard.type(text, { delay: 55 })
    const key = async (k) => { await wait(250); await p.keyboard.press(k) }
    const byId = (id) => p.locator(`[data-kind="node"][data-id="${id}"]`)
    const drag = async (from, to, steps = 30) => {
      await move(from.x, from.y)
      await wait(250)
      await p.mouse.down()
      await p.mouse.move(to.x, to.y, { steps })
      await wait(150)
      await p.mouse.up()
    }
    const h = { p, wait, cap, move, centre, clickOn, button, node, type, key, byId, drag }
    await p.goto(BASE)
    await wait(900)
    await move(640, 420, 1)
    try {
      await scenario(h)
    } finally {
      const video = p.video()
      await ctx.close()
      const path = await video.path()
      return { name, path }
    }
  }

  // 1. Build a tree from an empty canvas.
  const build = async ({ p, wait, cap, move, centre, clickOn, button, node, type, key }) => {
    await cap('Tree of Life: your goals, as a graph that you edit like a drawing')
    await wait(1800)
    await clickOn(button('File'))
    await wait(500)
    await clickOn(p.getByRole('menuitem', { name: 'New empty tree' }))
    await wait(700)
    await cap('Double-click the canvas to add a root goal: a primary cause')
    await move(600, 520)
    await wait(500)
    await p.mouse.dblclick(600, 520)
    await wait(500)
    await type('I want a long and healthy life')
    await key('Enter')
    await wait(500)
    await cap('<kbd>Tab</kbd> adds a more specific goal below it')
    await key('Tab')
    await wait(400)
    await type('Sleep well')
    await key('Enter')
    await cap('<kbd>Enter</kbd> adds a sibling')
    await key('Enter')
    await wait(400)
    await type('Stay strong and mobile')
    await key('Enter')
    await wait(500)
    await cap('Goals branch down to actions: the leaves of the tree')
    await clickOn(node('Sleep well'))
    await key('Tab')
    await wait(400)
    await type('Lights out at 23:00 on weeknights')
    await key('Enter')
    await wait(300)
    await clickOn(node('Stay strong and mobile'))
    await key('Tab')
    await wait(400)
    await type('Lift weights three times a week')
    await key('Enter')
    await key('Enter')
    await wait(400)
    await type('Walk 8,000 steps a day')
    await key('Enter')
    await wait(700)
    await cap('Double-click an edge to write the reason that links two goals')
    const sleepId = await node('Sleep well').first().getAttribute('data-id')
    const link = p.locator(`svg.cp-edge[data-child="${sleepId}"] .cp-edge-hit`)
    // A point on the middle of the edge.
    const mid = await link.evaluate((el) => { const path = el; const len = path.getTotalLength(); const pt = path.getPointAtLength(len / 2); const m = path.getScreenCTM(); return { x: pt.x * m.a + m.e, y: pt.y * m.d + m.f } })
    await move(mid.x, mid.y)
    await wait(300)
    await p.mouse.dblclick(mid.x, mid.y)
    await wait(400)
    await type('Each other need rests on sleep')
    await key('Enter')
    await wait(900)
    await cap('Switch to the Tree mode: goals become knots of wood, actions grow in leaves')
    await clickOn(button('Tree'))
    await wait(900)
    await clickOn(button('At bottom'))
    await wait(1000)
    await clickOn(button('Tidy'))
    await wait(1600)
    await cap('Click the circle of an action to mark it as done: it bears fruit')
    const check = node('Lights out at 23:00').locator('.cp-check')
    await clickOn(node('Lights out at 23:00'))
    await wait(400)
    await clickOn(check)
    await wait(1600)
    await move(40, 320)
    await p.mouse.click(40, 320)
    await cap('The top bar counts the actions that are done')
    await move(1180, 22)
    await wait(2200)
    await cap('')
    await wait(500)
  }

  // 2. Find your way in a large plan with the focus view.
  const focus = async ({ p, wait, cap, move, clickOn, button, key, byId, drag, centre }) => {
    await clickOn(button('Tree'))
    await wait(500)
    await clickOn(button('At bottom'))
    await wait(500)
    await clickOn(button('File'))
    await wait(400)
    await clickOn(p.getByRole('menuitem', { name: /Maslow/ }))
    await wait(1400)
    await p.locator('.cp-art-pick select').selectOption('plate')
    await cap('A large plan: Maslow’s hierarchy of needs, 80 goals and actions')
    await move(700, 420)
    await wait(2600)
    await cap('Click an action: its path to the root stays clear, through each of its parents')
    await clickOn(byId('running-club'))
    await wait(2600)
    await cap('Focus, then “Show in the window”: the view fits the path')
    await clickOn(p.getByRole('button', { name: /^Focus/ }))
    await wait(900)
    await clickOn(button('Show in the window'))
    await wait(2200)
    await cap('<kbd>⌥</kbd> <kbd>↓</kbd> walks toward the root. The focus follows')
    await key('Alt+ArrowDown')
    await wait(1500)
    await key('Alt+ArrowDown')
    await wait(2000)
    await cap('Descendants: everything that a goal leads to')
    await clickOn(p.getByRole('button', { name: /^Focus/ }))
    await wait(600)
    await clickOn(p.getByRole('radio', { name: /^Descendants/ }))
    await wait(900)
    await clickOn(p.getByRole('button', { name: /^Focus/ }))
    await wait(1800)
    await cap('Nearest: the goals a few steps away, in each direction')
    await clickOn(p.getByRole('button', { name: /^Focus/ }))
    await wait(600)
    await clickOn(p.getByRole('radio', { name: /^Nearest/ }))
    await wait(900)
    await clickOn(p.getByRole('button', { name: /^Focus/ }))
    await wait(1800)
    await cap('The Hand tool <kbd>H</kbd>: a drag anywhere moves the view')
    await key('h')
    await wait(500)
    await drag({ x: 760, y: 380 }, { x: 520, y: 470 }, 40)
    await wait(600)
    await drag({ x: 500, y: 300 }, { x: 760, y: 360 }, 40)
    await wait(900)
    await cap('A click on a dimmed goal moves the focus there')
    const target = await centre(byId('food'))
    await move(target.x, target.y)
    await wait(300)
    await p.mouse.click(target.x, target.y)
    await wait(2000)
    await key('v')
    await cap('<kbd>Escape</kbd> clears the selection, and the full tree shows again')
    await key('Escape')
    await wait(2200)
    await cap('')
    await wait(400)
  }

  // 3. Make it yours: art, turn and scale, Tidy, and the Minimal mode.
  const style = async ({ p, wait, cap, move, clickOn, button, byId, drag, centre, key }) => {
    await clickOn(button('Tree'))
    await wait(500)
    await clickOn(button('At bottom'))
    await wait(900)
    await clickOn(button('File'))
    await wait(400)
    await clickOn(p.getByRole('menuitem', { name: 'Load the example' }))
    await wait(1400)
    await cap('Five art styles. The arrows step through them')
    await wait(1200)
    for (let i = 0; i < 5; i++) {
      await clickOn(button('The next art'))
      await wait(1700)
    }
    await cap('Select a goal, then drag the round handle to turn it')
    await clickOn(byId('impact'))
    await wait(700)
    const knob = await centre(p.locator('.cp-rotate'))
    const mid = await centre(byId('impact'))
    // An arc about the centre of the goal.
    await move(knob.x, knob.y)
    await wait(300)
    await p.mouse.down()
    const r = Math.hypot(knob.x - mid.x, knob.y - mid.y)
    const a0 = Math.atan2(knob.y - mid.y, knob.x - mid.x)
    for (let i = 1; i <= 24; i++) {
      const a = a0 + (i / 24) * 0.42
      await p.mouse.move(mid.x + Math.cos(a) * r, mid.y + Math.sin(a) * r)
      await wait(25)
    }
    await p.mouse.up()
    await wait(1200)
    await cap('Drag a corner to scale the box and its text together')
    const corner = await centre(p.locator('.cp-corner-br'))
    await drag(corner, { x: corner.x + 70, y: corner.y + 34 }, 30)
    await wait(1400)
    await cap('Tidy arranges the whole tree again')
    await p.keyboard.press('Escape')
    await clickOn(button('Tidy'))
    await wait(2200)
    await cap('Minimal mode: the same graph, as a plain diagram')
    await clickOn(button('Minimal'))
    await wait(2400)
    await cap('Roots at the top or at the bottom')
    await clickOn(button('At top'))
    await wait(2200)
    await cap('')
    await wait(400)
  }

  // In the first video the focus view is off: it shows while you build, and the dim would hide the tree.
  const focusOff = () => localStorage.setItem('tree-of-life-focus', JSON.stringify({ on: false, mode: 'path', levels: { path: 2, up: 0, down: 0, near: 2 } }))
  const out = []
  if (which.includes(1)) out.push(await record('01-build-a-tree', build, focusOff))
  if (which.includes(2)) out.push(await record('02-focus-on-a-goal', focus))
  if (which.includes(3)) out.push(await record('03-make-it-yours', style))
  return JSON.stringify(out)
}
