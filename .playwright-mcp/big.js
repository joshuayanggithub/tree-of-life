async (page) => {
  const S = '/Users/joshuayang/Documents/Tree of Life/.playwright-mcp/shots/big-';
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  await page.setViewportSize({ width: 1400, height: 900 }); await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('http://localhost:5173/'); await page.waitForTimeout(800);
  const press = (name) => page.getByRole('button', { name, exact: true }).click();
  await press('Tree'); await press('At bottom');
  const saved = await page.evaluate(() => JSON.stringify(window.tol.state().doc));
  // A larger tree: 3 roots, about 45 nodes, with some nodes that have two parents.
  await page.evaluate(() => {
    const d = window.tol.state().doc; let z = 1; const nodes = {}, edges = {};
    const N = (id, title, notes = '') => { nodes[id] = { id, title, notes, x: 0, y: 0, w: 220, h: 64, style: {}, z: 100 + z++ }; };
    const E = (p, c, text) => { const id = p + '-' + c; edges[id] = { id, parent: p, child: c, kind: 'curved', bend: null, card: text ? { text, dx: 0, dy: 0, w: 170 } : null, style: {}, z: -(z++) }; };
    const goals = { work: ['Do work that matters', ['Become a strong engineer', ['Read one paper each week', 'Ship a side project each quarter', 'Ask for a code review each week']], ['Lead a small team', ['Mentor one new colleague', 'Take the management course']], ['Earn enough to give', ['Negotiate my pay in March', 'Track my expenses each month']]],
      people: ['Be close to the people I love', ['Be a present parent', ['Dinner at home five days a week', 'One day trip each month', 'Read aloud each night']], ['Keep old friendships', ['Call one friend each Sunday', 'Plan the yearly reunion']], ['Care for my parents', ['Visit each second weekend', 'Organise their documents']]],
      body: ['Stay healthy for a long life', ['Move each day', ['Run three times a week', 'Stretch each morning']], ['Eat well', ['Cook on Sundays for the week', 'No sugar on weekdays']], ['Sleep enough', ['In bed before eleven']]] };
    for (const [rid, [rt, ...mids]] of Object.entries(goals)) { N(rid, rt); mids.forEach(([mt, leaves], i) => { const mid = rid + i; N(mid, mt); E(rid, mid, i === 0 ? 'This is where most of my effort goes' : ''); leaves.forEach((lt, j) => { const lid = mid + '-' + j; N(lid, lt); E(mid, lid, j === 0 && i === 1 ? 'Small and regular' : ''); }); }); }
    E('body', 'people0-0', 'Good food is also time together'); E('people', 'work1-0');
    nodes['body0-0'].done = true; nodes['people1-0'].done = true; nodes['work0-1'].done = true;
    window.tol.setDoc({ ...d, nodes, edges });
  });
  await page.waitForTimeout(400); await press('Tidy'); await page.waitForTimeout(600); await page.mouse.click(1385, 700);
  await page.screenshot({ path: S + 'tree.png' });
  const ov = await page.evaluate(() => { const ns = Object.values(window.tol.state().doc.nodes); const o = []; for (const a of ns) for (const b of ns) if (a.id < b.id && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) o.push([a.id, b.id]); return { overlaps: o, zoom: window.tol.state().view.k }; });
  await press('Minimal'); await page.waitForTimeout(300); await press('Tidy'); await page.waitForTimeout(600); await page.mouse.click(1385, 700); await page.screenshot({ path: S + 'min.png' });
  await press('Tree'); await page.keyboard.press('Meta+z'); await page.waitForTimeout(300); await press('Fit'); await page.waitForTimeout(200);
  // Restore the document that was there.
  if (await page.evaluate(() => !!window.__keepBig) === false) await page.evaluate((saved) => window.tol.setDoc(JSON.parse(saved)), saved);
  return JSON.stringify({ ...ov, errors });
}
