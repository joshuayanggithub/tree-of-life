async (page) => {
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto('http://localhost:5173/'); await page.waitForTimeout(800);
  const out = await page.evaluate(async () => {
    const { routeEdges, placeCards, growTree, applyPositions, tidy } = await import('/src/graph/layout.ts');
    const { sampleDocument } = await import('/src/graph/sample.ts');
    const base = sampleDocument();
    // A graph with 150 nodes: 5 roots, 4 levels, and some cross links.
    const nodes = {}; const edges = {}; let n = 0, e = 0;
    const mk = (title) => { const id = 'n' + n++; nodes[id] = { ...base.nodes.world, id, title, x: (n * 37) % 1400, y: (n * 53) % 900, w: 220, h: 64, done: false }; return id; };
    const link = (p, c) => { const id = 'e' + e++; edges[id] = { ...base.edges['world-hunger'], id, parent: p, child: c, bend: null, card: { ...(base.edges['world-hunger'].card || { w: 160, dx: 0, dy: 0 }), text: 'Reason ' + id } }; };
    const level = [];
    for (let r = 0; r < 5; r++) level.push(mk('Root ' + r));
    let prev = level;
    for (let d = 0; d < 3; d++) { const next = []; for (const p of prev) for (let k = 0; k < (d === 0 ? 3 : 2); k++) { const c = mk('Node ' + d + k); link(p, c); next.push(c); } prev = next; }
    for (let i = 0; i < 10; i++) link('n' + (5 + i), 'n' + (60 + i * 3));
    const doc = { ...base, nodes, edges };
    const t0 = performance.now(); const grown = applyPositions(doc, growTree(doc)); const t1 = performance.now();
    const routed = routeEdges(grown, true); const t2 = performance.now();
    placeCards(routed, true); const t3 = performance.now();
    const laid = applyPositions(doc, tidy(doc, { gapX: 60, gapY: 130 })); const t4 = performance.now();
    routeEdges(laid, false); const t5 = performance.now();
    return { nodes: Object.keys(nodes).length, edges: Object.keys(edges).length, grow: Math.round(t1 - t0), routeTree: Math.round(t2 - t1), cards: Math.round(t3 - t2), tidy: Math.round(t4 - t3), routePlain: Math.round(t5 - t4) };
  });
  out.errors = errors; return JSON.stringify(out);
}
