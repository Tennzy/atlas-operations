// PickingPro · costModel.js
// Modelo de tiempo realista para picking.
//
// Diferencia entre:
//   · SUELO  (alturas 1..floorMaxLevel): transpaleta a nivel suelo, rápido.
//   · ALTURA (alturas floorMaxLevel+1..N): trilateral guiada por hilo magnético,
//     entrada/salida de pasillo lentas, elevación, pick lento.
//
// Reglas:
//   · Recorremos la ruta animada celda a celda.
//   · El tiempo de movimiento usa una velocidad que depende de si la celda
//     está en un pasillo guiado (velocidad lenta) o en cruce/embarque (rápida).
//   · Por cada parada sumamos pick time + tiempo de elevación según altura.
//   · Por cada GRUPO contiguo de paradas en pasillo de altura, sumamos una
//     entrada y una salida de pasillo (vinculación al hilo magnético).
//
// Expone:  window.PP.costModel = { DEFAULT_PARAMS, estimateRouteTime, estimateOperator }

(function () {
  const PP = (window.PP = window.PP || {});

  const DEFAULT_PARAMS = {
    floorMaxLevel: 2,            // hasta qué altura es "suelo" (cosmético, lo lee de layout)
    metersPerCell: 1.0,           // equivalencia 1 celda ↔ X metros lineales
    floorSpeed: 1.4,              // m/s · transpaleta a nivel suelo, recto
    aisleSpeed: 0.6,              // m/s · trilateral dentro del pasillo guiado
    crossSpeed: 1.2,              // m/s · transpaleta/trilateral en cruces verticales y embarque
    aisleEntryTime: 15,           // s · tiempo en vincularse al hilo magnético al entrar al pasillo
    aisleExitTime: 10,            // s · tiempo en desvincularse al salir
    levelLiftTime: 4,             // s por nivel (sube y baja se cuentan ambos)
    floorPickTime: 6,             // s · coger caja a nivel suelo
    heightPickTime: 12,           // s · coger caja en altura (pinza, carro auxiliar)
    setupTimePerOrder: 30,        // s · tiempo fijo de preparación por pedido (login, albaran)
  };

  function paramsWithDefaults(params, layout) {
    const out = { ...DEFAULT_PARAMS, ...(params || {}) };
    if (layout && layout.config) {
      out.floorMaxLevel = layout.config.floorMaxLevel;
    }
    return out;
  }

  function isInGuidedAisle(layout, x, y) {
    return layout.isAisleCell(x, y);
  }

  // Devuelve el "track de pasillo" por el que va la trilateral: para que dos
  // paradas consecutivas en altura del mismo pasillo se cuenten como una
  // entrada/salida única.
  function aisleIdAt(layout, x, y) {
    if (!isInGuidedAisle(layout, x, y)) return null;
    return layout.aisleNumberFromY(y);
  }

  function estimateOperator(operator, layout, params) {
    const p = paramsWithDefaults(params, layout);
    const path = operator.path || [];
    const route = operator.route || [];

    // 1) Tiempo de movimiento celda a celda
    let moveTime = 0;
    let inAisle = false;
    let currentAisleId = null;
    let aisleEntries = 0;
    let aisleExits = 0;
    let aisleMeters = 0;
    let crossMeters = 0;

    for (let i = 1; i < path.length; i++) {
      const prev = path[i - 1];
      const cur = path[i];
      const dCells = Math.abs(prev.x - cur.x) + Math.abs(prev.y - cur.y);
      const meters = dCells * p.metersPerCell;
      const aisleNow = aisleIdAt(layout, cur.x, cur.y);

      if (aisleNow != null) {
        // Estamos en pasillo guiado
        if (!inAisle || aisleNow !== currentAisleId) {
          aisleEntries++;
          moveTime += p.aisleEntryTime;
        }
        inAisle = true;
        currentAisleId = aisleNow;
        aisleMeters += meters;
        moveTime += meters / p.aisleSpeed;
      } else {
        // Cruce / embarque
        if (inAisle) {
          aisleExits++;
          moveTime += p.aisleExitTime;
        }
        inAisle = false;
        currentAisleId = null;
        crossMeters += meters;
        moveTime += meters / p.crossSpeed;
      }
    }
    if (inAisle) {
      aisleExits++;
      moveTime += p.aisleExitTime;
    }

    // 2) Tiempo de paradas (pick + elevación)
    let pickTime = 0;
    let liftTime = 0;
    let floorStops = 0;
    let heightStops = 0;
    for (let i = 1; i < route.length - 1; i++) {
      const wp = route[i];
      const slot = wp.slot || wp;
      if (!slot || slot.height == null) continue;
      const items = wp.items && wp.items.length ? wp.items.length : 1;
      const isFloor = slot.height <= p.floorMaxLevel;
      if (isFloor) {
        floorStops++;
        pickTime += p.floorPickTime * items;
      } else {
        heightStops++;
        // Subir y bajar: 2 × (altura - floorMax) × levelLiftTime
        const levels = slot.height - p.floorMaxLevel;
        liftTime += 2 * levels * p.levelLiftTime;
        pickTime += p.heightPickTime * items;
      }
    }

    const total = p.setupTimePerOrder + moveTime + pickTime + liftTime;

    return {
      total: Math.round(total),
      breakdown: {
        setup: p.setupTimePerOrder,
        movement: Math.round(moveTime),
        pick: Math.round(pickTime),
        lift: Math.round(liftTime),
      },
      counters: {
        aisleEntries, aisleExits,
        aisleMeters: Math.round(aisleMeters),
        crossMeters: Math.round(crossMeters),
        floorStops, heightStops,
      },
    };
  }

  function estimateRouteTime(operators, layout, params) {
    return operators.map(op => estimateOperator(op, layout, params));
  }

  PP.costModel = { DEFAULT_PARAMS, estimateOperator, estimateRouteTime, paramsWithDefaults };
})();
