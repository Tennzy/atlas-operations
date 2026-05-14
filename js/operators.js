// PickingPro · operators.js
// Reparto de un pedido entre N operarios + optimización por operario.
//
// Estrategias:
//   'single'   - todo a un operario
//   'zones'    - reparto por zonas/pasillos contiguos (zone picking)
//   'balanced' - reparto greedy minimizando la distancia máxima entre operarios
//
// Expone:  window.PP.operators = { dispatch, compareNaive }

(function () {
  const PP = (window.PP = window.PP || {});

  function buildStops(orderLines) {
    return PP.orders.groupByLocation(orderLines).map(g => ({
      slot: g.slot,
      items: g.items,
      accessX: g.slot.accessX,
      accessY: g.slot.accessY,
    }));
  }

  function assignByZones(stops, nOps, layout) {
    const totalAisles = layout.config.nAisles;
    const perOp = Math.ceil(totalAisles / nOps);
    const buckets = Array.from({ length: nOps }, () => []);
    for (const stop of stops) {
      const opIdx = Math.min(nOps - 1, Math.floor((stop.slot.aisle - 1) / perOp));
      buckets[opIdx].push(stop);
    }
    return buckets;
  }

  function assignBalanced(stops, nOps, engine, start) {
    const buckets = Array.from({ length: nOps }, () => []);
    const sorted = stops.slice().sort((a, b) => {
      return engine.distance({ x: b.accessX, y: b.accessY }, start) -
             engine.distance({ x: a.accessX, y: a.accessY }, start);
    });

    for (const stop of sorted) {
      let bestOp = 0, bestMax = Infinity;
      for (let i = 0; i < nOps; i++) {
        buckets[i].push(stop);
        const est = buckets.map(b => {
          if (b.length === 0) return 0;
          return engine.routeDistance(engine.nearestNeighbor(start, b));
        });
        const maxD = Math.max(...est);
        if (maxD < bestMax) { bestMax = maxD; bestOp = i; }
        buckets[i].pop();
      }
      buckets[bestOp].push(stop);
    }
    return buckets;
  }

  function dispatch(orderLines, opts, engine, layout) {
    const { strategy = 'balanced', nOperators = 1 } = opts || {};
    const start = layout.start;
    const stops = buildStops(orderLines);

    if (stops.length === 0) {
      return {
        strategy,
        nOperators,
        operators: Array.from({ length: nOperators }, (_, i) => ({
          id: i + 1, stops: [], route: [start, start], path: [start],
          distance: 0, timeSeconds: 0, items: [],
        })),
        total: { distance: 0, timeSeconds: 0, stopCount: 0 },
      };
    }

    let buckets;
    if (strategy === 'single' || nOperators === 1) {
      buckets = [stops];
    } else if (strategy === 'zones') {
      buckets = assignByZones(stops, nOperators, layout);
    } else {
      buckets = assignBalanced(stops, nOperators, engine, start);
    }

    while (buckets.length < nOperators) buckets.push([]);
    if (buckets.length > nOperators) {
      while (buckets.length > nOperators) {
        const last = buckets.pop();
        buckets[buckets.length - 1].push(...last);
      }
    }

    const operators = buckets.map((opStops, i) => {
      const route = engine.optimizedRoute(start, opStops);
      const path = engine.buildFullPath(route);
      const distance = engine.routeDistance(route);
      const items = opStops.flatMap(s => s.items);
      return {
        id: i + 1,
        stops: opStops,
        route, path, distance,
        timeSeconds: Math.round(distance / 1.2 + opStops.length * 8),
        items,
      };
    });

    const total = {
      distance: operators.reduce((s, o) => s + o.distance, 0),
      timeSeconds: Math.max(...operators.map(o => o.timeSeconds), 0),
      stopCount: stops.length,
    };

    return { strategy, nOperators, operators, total };
  }

  function compareNaive(orderLines, engine, layout) {
    const stops = buildStops(orderLines);
    if (stops.length === 0) return { naive: 0, optimized: 0, savings: 0 };
    const naive  = engine.routeDistance(engine.naiveRoute(layout.start, stops));
    const optimal = engine.routeDistance(engine.optimizedRoute(layout.start, stops));
    const savings = naive === 0 ? 0 : Math.round((1 - optimal / naive) * 100);
    return { naive, optimized: optimal, savings };
  }

  PP.operators = { dispatch, compareNaive };
})();
