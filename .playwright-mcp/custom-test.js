async (page) => {
  const SHOT = '/Users/joshuayang/Documents/Tree of Life/.playwright-mcp/shots/';
  const out = {}; const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.setViewportSize({ width: 1400, height: 900 }); await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('http://localhost:5173/custom'); await page.waitForTimeout(800);
  await page.getByRole('button', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'Load the example' }).click(); await page.waitForTimeout(300);
  const st = () => page.evaluate(() => { const s = window.tol.state(); return JSON.parse(JSON.stringify({ doc: s.doc, sel: s.selection, view: s.view, editing: s.editing, refusal: s.refusal, toast: s.toast, past: s.past.length })); });
  const nodeC = async (id) => { const b = await page.locator(`[data-kind="node"][data-id="${id}"]`).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, b }; };
  const edgeMid = async (id) => page.evaluate((id) => { const p = document.querySelector(`[data-kind="edge"][data-id="${id}"]`); const len = p.getTotalLength(); const pt = p.getPointAtLength(len / 2); const m = p.getScreenCTM(); return { x: pt.x * m.a + m.e, y: pt.y * m.d + m.f }; }, id);
  const blank = async () => { await page.mouse.click(1385, 700); };
  // task 2: edit title
  let c = await nodeC('world'); await page.mouse.dblclick(c.x, c.y); await page.waitForTimeout(100);
  out.t2_editing = (await st()).editing; await page.keyboard.type('I want to change the world'); await page.keyboard.press('Enter');
  out.t2_title = (await st()).doc.nodes.world.title;
  // task 3: plus
  c = await nodeC('exercise'); await page.mouse.move(c.x, c.y); await page.waitForTimeout(200);
  const plus = await page.locator('[data-kind="plus"][data-id="exercise"]').boundingBox();
  await page.mouse.click(plus.x + plus.width / 2, plus.y + plus.height / 2); await page.waitForTimeout(150);
  await page.keyboard.type('Sleep eight hours'); await page.keyboard.press('Enter'); await page.waitForTimeout(100);
  let s = await st(); out.t3_nodes = Object.keys(s.doc.nodes).length; out.t3_edges = Object.keys(s.doc.edges).length; out.t3_title = s.doc.nodes[s.sel[0]]?.title;
  // keyboard: Tab child, Enter sibling
  await page.keyboard.press('Tab'); await page.keyboard.type('No screens after ten'); await page.keyboard.press('Enter'); await page.keyboard.press('Enter'); await page.keyboard.type('Dark room'); await page.keyboard.press('Enter');
  s = await st(); out.kb_nodes = Object.keys(s.doc.nodes).length; out.kb_edges = Object.keys(s.doc.edges).length;
  const overlaps = []; const ns = Object.values(s.doc.nodes); for (const a of ns) for (const b of ns) if (a.id < b.id && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) overlaps.push([a.title, b.title]); out.kb_overlaps = overlaps;
  // task 4: card on edge
  await blank();
  let m = await edgeMid('world-knowledge'); await page.mouse.dblclick(m.x, m.y); await page.waitForTimeout(100);
  await page.keyboard.type('Knowledge compounds'); await page.keyboard.press('Enter'); await page.waitForTimeout(100);
  s = await st(); out.t4_card = s.doc.edges['world-knowledge'].card;
  const card = await page.locator('[data-kind="card"][data-id="world-knowledge"]').boundingBox();
  await page.mouse.move(card.x + card.width - 14, card.y + card.height / 2); await page.mouse.down(); await page.mouse.move(card.x + 70, card.y - 20, { steps: 5 }); await page.mouse.move(card.x + 150, card.y - 50, { steps: 5 }); await page.mouse.up();
  s = await st(); out.t4_card_moved = { dx: s.doc.edges['world-knowledge'].card.dx, dy: s.doc.edges['world-knowledge'].card.dy }; out.t4_leader = await page.locator('svg[data-edge="world-knowledge"] .cp-leader').count();
  // task 5: bend
  await blank();
  m = await edgeMid('world-knowledge'); await page.mouse.click(m.x, m.y); await page.waitForTimeout(100); s = await st(); out.t5_sel = s.sel;
  const bh = await page.locator('[data-kind="bend"]').boundingBox(); out.t5_handle = !!bh;
  if (bh) { await page.mouse.move(bh.x + 7, bh.y + 7); await page.mouse.down(); await page.mouse.move(bh.x + 60, bh.y - 20, { steps: 5 }); await page.mouse.move(bh.x + 130, bh.y - 60, { steps: 5 }); await page.mouse.up(); }
  s = await st(); out.t5_bend = s.doc.edges['world-knowledge'].bend; const bendBefore = JSON.stringify(out.t5_bend);
  await page.screenshot({ path: SHOT + 'custom-2.png' });
  c = await nodeC('knowledge'); await page.mouse.move(c.x, c.y); await page.mouse.down(); await page.mouse.move(c.x + 40, c.y + 20, { steps: 4 }); await page.mouse.move(c.x + 120, c.y + 60, { steps: 4 }); await page.mouse.up();
  s = await st(); out.t5_bend_same_after_move = JSON.stringify(s.doc.edges['world-knowledge'].bend) === bendBefore;
  await page.screenshot({ path: SHOT + 'custom-2b.png' });
  // task 6: group and send to back
  await blank(); await page.getByText('Fit', { exact: true }).click(); await page.waitForTimeout(150);
  c = await nodeC('foodbank'); await page.mouse.click(c.x, c.y); const c2 = await nodeC('give'); await page.keyboard.down('Shift'); await page.mouse.click(c2.x, c2.y); await page.keyboard.up('Shift');
  await page.keyboard.press('Meta+g'); s = await st(); out.t6_group_same = !!s.doc.nodes.foodbank.groupId && s.doc.nodes.foodbank.groupId === s.doc.nodes.give.groupId;
  await blank(); s = await st(); out.t6_cleared = s.sel.length; c = await nodeC('foodbank'); await page.mouse.click(c.x, c.y); s = await st(); out.t6_click_selects = s.sel.map(id => s.doc.nodes[id]?.title ?? id).sort();
  const before6 = { x: s.doc.nodes.give.x, y: s.doc.nodes.give.y };
  await page.mouse.move(c.x, c.y); await page.mouse.down(); await page.mouse.move(c.x + 10, c.y + 30, { steps: 3 }); await page.mouse.move(c.x + 20, c.y + 60, { steps: 3 }); await page.mouse.up(); s = await st(); out.t6_group_moved_together = s.doc.nodes.give.y - before6.y;
  await page.keyboard.press('['); s = await st(); const zs = [...Object.values(s.doc.nodes), ...Object.values(s.doc.edges)].map(i => i.z).sort((a, b) => a - b); out.t6_back = [s.doc.nodes.foodbank.z, s.doc.nodes.give.z].sort((a, b) => a - b).join() === zs.slice(0, 2).join();
  // task 7: loop refusal
  await page.mouse.click(1350, 120);
  c = await nodeC('give'); await page.mouse.move(c.x, c.y); await page.waitForTimeout(150); const p2 = await page.locator('[data-kind="plus"][data-id="give"]').boundingBox(); const w = await nodeC('world');
  const edgesBefore = Object.keys((await st()).doc.edges).length;
  await page.mouse.move(p2.x + 11, p2.y + 11); await page.mouse.down(); await page.mouse.move(p2.x + 60, p2.y - 100, { steps: 5 }); await page.mouse.move(w.x, w.y, { steps: 8 }); await page.waitForTimeout(100);
  out.t7_target_marked_bad = await page.locator('[data-kind="node"][data-id="world"].cp-danger').count();
  await page.mouse.up(); await page.waitForTimeout(150); s = await st(); out.t7_refusal = s.refusal; out.t7_toast = s.toast?.text; out.t7_edges_same = Object.keys(s.doc.edges).length === edgesBefore;
  await page.screenshot({ path: SHOT + 'custom-3.png' });
  await page.waitForTimeout(3400);
  c = await nodeC('knowledge'); await page.mouse.move(c.x, c.y); await page.waitForTimeout(150); const p3 = await page.locator('[data-kind="plus"][data-id="knowledge"]').boundingBox(); const g = await nodeC('give');
  await page.mouse.move(p3.x + 11, p3.y + 11); await page.mouse.down(); await page.mouse.move(p3.x - 60, p3.y + 60, { steps: 5 }); await page.mouse.move(g.x, g.y, { steps: 8 }); await page.mouse.up(); s = await st(); out.t7_valid_added = Object.keys(s.doc.edges).length === edgesBefore + 1;
  // task 8: free colour
  await page.mouse.click(1350, 120); c = await nodeC('career'); await page.mouse.click(c.x, c.y); await page.waitForTimeout(100);
  out.t8_toolbar = await page.getByTestId('selection-toolbar').count();
  await page.getByTestId('free-color').fill('#ff7a59'); await page.waitForTimeout(100); s = await st(); out.t8_node_fill = s.doc.nodes.career.style.fill;
  await page.mouse.click(1350, 120); m = await edgeMid('knowledge-research'); await page.mouse.click(m.x, m.y); await page.waitForTimeout(100); await page.getByTestId('free-color').fill('#8a2be2'); s = await st(); out.t8_edge_color = s.doc.edges['knowledge-research'].style.color;
  const before = (await st()).past; await page.keyboard.press('Meta+z'); s = await st(); out.undo = { before, after: s.past, edgeColor: s.doc.edges['knowledge-research'].style.color ?? null };
  // zoom and pan
  const v0 = (await st()).view; await page.mouse.move(700, 500); await page.mouse.wheel(40, 60); let v1 = (await st()).view; out.pan = { dx: v1.x - v0.x, dy: v1.y - v0.y };
  await page.keyboard.down('Meta'); await page.mouse.wheel(0, -30); await page.keyboard.up('Meta'); v1 = (await st()).view; out.zoom = [v0.k, v1.k];
  await page.getByText('Fit', { exact: true }).click();
  await blank(); await page.waitForTimeout(100); await page.screenshot({ path: SHOT + 'custom-4.png' });
  // reload keeps the document
  const titleBefore = (await st()).doc.nodes.world.title; await page.waitForTimeout(400); await page.reload(); await page.waitForTimeout(800); s = await st(); out.reload_keeps = s.doc.nodes.world.title === titleBefore && !!s.doc.edges['world-knowledge'].card;
  out.errors = errors; return JSON.stringify(out, null, 1);
}
