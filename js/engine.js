// PickingPro · engine.js
// Motor de optimización portado de la preview (validado con 1000+ tests Node).
// A* sobre grid + Nearest Neighbor + 2-opt con doble punto de partida.
//
// Expone:  window.PP.engine = { createEngine }
//
// `grid` es Array2D donde grid[y][x] === 1 es estantería (obstáculo) y 0 transitable.

(function () {
  const PP = (window.PP = window.PP || {});

  function createEngine(grid) {
    const ROWS = grid.length;
    const COLS = grid[0].length;

    function heur(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }

    function aStar(start, goal) {
      if (start.x === goal.x && start.y === goal.y) return [{ x: start.x, y: start.y }];
      const open = [{ x: start.x, y: start.y, g: 0, h: heur(start, goal), f: heur(start, goal), parent: null }];
      const closed = new Set();
      const seen = new Map();
      const key = (n) => `${n.x},${n.y}`;
      seen.set(key(start), open[0]);

      while (open.length > 0) {
        open.sort((a, b) => a.f - b.f);
        const cur = open.shift();
        if (cur.x === goal.x && cur.y === goal.y) {
          const path = [];
          let n = cur;
          while (n) { path.unshift({ x: n.x, y: n.y }); n = n.parent; }
          return path;
        }
        closed.add(key(cur));

        for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
          const nx = cur.x + dx, ny = cur.y + dy;
          if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) continue;
          if (grid[ny][nx] === 1) continue;
          const k = `${nx},${ny}`;
          if (closed.has(k)) continue;
          const g = cur.g + 1;
          const exist = seen.get(k);
          if (exist && g >= exist.g) continue;
          const node = { x: nx, y: ny, g, h: heur({ x: nx, y: ny }, goal), f: g + heur({ x: nx, y: ny }, goal), parent: cur };
          seen.set(k, node);
          const idx = open.findIndex(n => n.x === nx && n.y === ny);
          if (idx >= 0) open[idx] = node;
          else open.push(node);
        }
      }
      return null;
    }

    const distCache = new Map();
    function distance(a, b) {
      const k1 = `${a.x},${a.y}|${b.x},${b.y}`;
      if (distCache.has(k1)) return distCache.get(k1);
      const path = aStar(a, b);
      const d = path ? path.length - 1 : Infinity;
      distCache.set(k1, d);
      distCache.set(`${b.x},${b.y}|${a.x},${a.y}`, d);
      return d;
    }
    function clearCache() { distCache.clear(); }

    function routePoint(w) {
      return w.accessX !== undefined ? { x: w.accessX, y: w.accessY } : { x: w.x, y: w.y };
    }

    function naiveRoute(start, stops) {
      return [start, ...stops, start];
    }

    function nearestNeighbor(start, stops) {
      const remaining = stops.slice();
      const route = [start];
      let cur = start;
      while (remaining.length > 0) {
        let best = 0, bestD = Infinity;
        for (let i = 0; i < remaining.length; i++) {
          const d = distance(routePoint(cur), routePoint(remaining[i]));
          if (d < bestD) { bestD = d; best = i; }
        }
        cur = remaining.splice(best, 1)[0];
        route.push(cur);
      }
      route.push(start);
      return route;
    }

    function routeDistance(route) {
      let total = 0;
      for (let i = 0; i < route.length - 1; i++) {
        total += distance(routePoint(route[i]), routePoint(route[i + 1]));
      }
      return total;
    }

    function twoOpt(route) {
      const r = route.slice();
      let improved = true;
      let bestDist = routeDistance(r);
      let iters = 0;
      while (improved && iters < 50) {
        improved = false;
        iters++;
        for (let i = 1; i < r.length - 2; i++) {
          for (let j = i + 1; j < r.length - 1; j++) {
            const newR = r.slice(0, i).concat(r.slice(i, j + 1).reverse(), r.slice(j + 1));
            const d = routeDistance(newR);
            if (d < bestDist) {
              r.splice(0, r.length, ...newR);
              bestDist = d;
              improved = true;
            }
          }
        }
      }
      return r;
    }

    function optimizedRoute(start, stops) {
      if (stops.length === 0) return [start, start];
      const optFromNN    = twoOpt(nearestNeighbor(start, stops));
      const optFromNaive = twoOpt(naiveRoute(start, stops));
      return routeDistance(optFromNN) <= routeDistance(optFromNaive) ? optFromNN : optFromNaive;
    }

    function buildFullPath(routeWaypoints) {
      const waypoints = routeWaypoints.map(routePoint);
      const full = [];
      for (let i = 0; i < waypoints.length - 1; i++) {
        const path = aStar(waypoints[i], waypoints[i + 1]) || [waypoints[i + 1]];
        if (i === 0) full.push(...path);
        else full.push(...path.slice(1));
      }
      return full;
    }

    return {
      aStar, distance, clearCache,
      naiveRoute, nearestNeighbor, twoOpt, optimizedRoute,
      routeDistance, buildFullPath,
      cols: COLS, rows: ROWS,
    };
  }

  PP.engine = { createEngine };
})();
