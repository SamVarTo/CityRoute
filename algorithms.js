/**
 * algorithms.js — RouteForge CVRP Engine
 * Implements: Backtracking+Pruning, Greedy Nearest Neighbor,
 *             Knapsack DP, Dijkstra (adjacency matrix), Kruskal MST,
 *             Divide & Conquer sorting.
 */

"use strict";

/* ═══════════════════════════════════════════════
   UTILITY: Haversine distance (km) between two lat/lng points
   ═══════════════════════════════════════════════ */
function haversine(a, b) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const c =
    sinLat * sinLat +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      sinLng *
      sinLng;
  return R * 2 * Math.atan2(Math.sqrt(c), Math.sqrt(1 - c));
}

/* ═══════════════════════════════════════════════
   BUILD DISTANCE MATRIX
   ═══════════════════════════════════════════════ */
function buildDistMatrix(points) {
  const n = points.length;
  const dist = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const d = haversine(points[i], points[j]);
      dist[i][j] = d;
      dist[j][i] = d;
    }
  }
  return dist;
}

/* ═══════════════════════════════════════════════
   DIJKSTRA — Shortest path from depot (idx 0)
   ═══════════════════════════════════════════════ */
function dijkstra(distMatrix, source = 0) {
  const n = distMatrix.length;
  const dist = new Array(n).fill(Infinity);
  const prev = new Array(n).fill(-1);
  const visited = new Array(n).fill(false);
  dist[source] = 0;

  for (let iter = 0; iter < n; iter++) {
    // Find unvisited node with minimum distance
    let u = -1;
    for (let v = 0; v < n; v++) {
      if (!visited[v] && (u === -1 || dist[v] < dist[u])) u = v;
    }
    if (u === -1 || dist[u] === Infinity) break;
    visited[u] = true;

    for (let v = 0; v < n; v++) {
      if (!visited[v] && distMatrix[u][v] > 0) {
        const alt = dist[u] + distMatrix[u][v];
        if (alt < dist[v]) {
          dist[v] = alt;
          prev[v] = u;
        }
      }
    }
  }

  return { dist, prev };
}

/* ═══════════════════════════════════════════════
   KRUSKAL — Minimum Spanning Tree (for connectivity analysis)
   ═══════════════════════════════════════════════ */
function kruskal(distMatrix) {
  const n = distMatrix.length;
  const edges = [];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      edges.push({ u: i, v: j, w: distMatrix[i][j] });
    }
  }
  // Sort edges by weight (using merge sort via JS built-in Timsort)
  edges.sort((a, b) => a.w - b.w);

  // Union-Find
  const parent = Array.from({ length: n }, (_, i) => i);
  const rank = new Array(n).fill(0);
  function find(x) {
    if (parent[x] !== x) parent[x] = find(parent[x]);
    return parent[x];
  }
  function union(x, y) {
    const rx = find(x),
      ry = find(y);
    if (rx === ry) return false;
    if (rank[rx] < rank[ry]) parent[rx] = ry;
    else if (rank[rx] > rank[ry]) parent[ry] = rx;
    else {
      parent[ry] = rx;
      rank[rx]++;
    }
    return true;
  }

  const mst = [];
  let totalWeight = 0;
  for (const edge of edges) {
    if (union(edge.u, edge.v)) {
      mst.push(edge);
      totalWeight += edge.w;
      if (mst.length === n - 1) break;
    }
  }
  return { mst, totalWeight };
}

/* ═══════════════════════════════════════════════
   KNAPSACK DP — assign packages to vehicles
   Input: items = [{weight, volume, value, id}], maxWeight, maxVolume
   Returns: selected indices
   ═══════════════════════════════════════════════ */
function knapsack2D(items, maxWeight, maxVolume) {
  const n = items.length;
  // Discretize: use integer steps of 0.1 kg / 0.01 m³
  const W = Math.floor(maxWeight * 10); // weight in units of 0.1kg
  const V = Math.floor(maxVolume * 100); // volume in units of 0.01m³

  // DP table [item][weight][volume] — too large for big inputs;
  // use 1D weight only when volume is fine, else approximate
  if (W * V > 50000) {
    // Fallback: greedy by density (weight-only knapsack approximation)
    return knapsackGreedy(items, maxWeight, maxVolume);
  }

  // 2D DP
  const dp = Array.from({ length: W + 1 }, () => new Float32Array(V + 1));
  const keep = Array.from({ length: n }, () =>
    Array.from({ length: W + 1 }, () => new Uint8Array(V + 1)),
  );

  for (let i = 0; i < n; i++) {
    const iw = Math.ceil(items[i].weight * 10);
    const iv = Math.ceil(items[i].volume * 100);
    const val = items[i].value || items[i].weight + items[i].volume * 10;
    for (let w = W; w >= iw; w--) {
      for (let v = V; v >= iv; v--) {
        const candidate = dp[w - iw][v - iv] + val;
        if (candidate > dp[w][v]) {
          dp[w][v] = candidate;
          keep[i][w][v] = 1;
        }
      }
    }
  }

  // Backtrack to find selected items
  const selected = [];
  let w = W,
    v = V;
  for (let i = n - 1; i >= 0; i--) {
    const iw = Math.ceil(items[i].weight * 10);
    const iv = Math.ceil(items[i].volume * 100);
    if (keep[i][w][v]) {
      selected.push(i);
      w -= iw;
      v -= iv;
    }
  }
  return selected.reverse();
}

function knapsackGreedy(items, maxWeight, maxVolume) {
  const indexed = items.map((it, i) => ({
    ...it,
    i,
    density:
      (it.value || it.weight + it.volume * 10) /
      (it.weight + it.volume * 10 + 0.001),
  }));
  indexed.sort((a, b) => b.density - a.density);
  let tw = 0,
    tv = 0;
  const sel = [];
  for (const it of indexed) {
    if (tw + it.weight <= maxWeight && tv + it.volume <= maxVolume) {
      sel.push(it.i);
      tw += it.weight;
      tv += it.volume;
    }
  }
  return sel.sort((a, b) => a - b);
}

/* ═══════════════════════════════════════════════
   BACKTRACKING CVRP
   Finds optimal permutation of clients for ONE vehicle route.
   With capacity pruning + distance pruning.
   ═══════════════════════════════════════════════ */
function backtrackingCVRP(distMatrix, demands, capacity, log = []) {
  const n = distMatrix.length; // includes depot at index 0
  const clients = Array.from({ length: n - 1 }, (_, i) => i + 1);
  let bestCost = Infinity;
  let bestRoute = null;
  let iterations = 0;
  const MAX_ITER = 200000;

  function bt(route, visited, currentWeight, currentDist) {
    iterations++;
    if (iterations > MAX_ITER) return; // safety cap

    if (route.length === clients.length) {
      // Complete route: return to depot
      const totalDist = currentDist + distMatrix[route[route.length - 1]][0];
      if (totalDist < bestCost) {
        bestCost = totalDist;
        bestRoute = [0, ...route, 0];
        log.push(
          `[BT] Nueva mejor ruta: dist=${totalDist.toFixed(2)}km iter=${iterations}`,
        );
      }
      return;
    }

    const last = route.length > 0 ? route[route.length - 1] : 0;

    for (const client of clients) {
      if (visited[client]) continue;

      // Capacity pruning
      const newWeight = currentWeight + demands[client].weight;
      if (newWeight > capacity.weight) continue;
      const newVolume = (currentWeight.vol || 0) + demands[client].volume;
      // Distance pruning
      const stepDist = distMatrix[last][client];
      const minReturn = distMatrix[client][0];
      const newDist = currentDist + stepDist;
      if (newDist + minReturn >= bestCost) continue; // prune

      visited[client] = true;
      route.push(client);
      bt(route, visited, { weight: newWeight, vol: newVolume }, newDist);
      route.pop();
      visited[client] = false;
    }
  }

  const visited = new Array(n).fill(false);
  visited[0] = true;
  bt([], visited, { weight: 0, vol: 0 }, 0);
  log.push(`[BT] Total iteraciones: ${iterations}`);
  return { route: bestRoute || [0, ...clients, 0], cost: bestCost, iterations };
}

/* ═══════════════════════════════════════════════
   GREEDY NEAREST NEIGHBOR
   ═══════════════════════════════════════════════ */
function greedyNearestNeighbor(distMatrix, demands, capacity, log = []) {
  const n = distMatrix.length;
  const visited = new Array(n).fill(false);
  visited[0] = true;
  const route = [0];
  let totalDist = 0;
  let currentWeight = 0,
    currentVolume = 0;
  let current = 0;

  while (route.length < n) {
    let nearest = -1;
    let nearestDist = Infinity;

    for (let j = 1; j < n; j++) {
      if (visited[j]) continue;
      const w = demands[j]?.weight || 0;
      const v = demands[j]?.volume || 0;
      if (currentWeight + w > capacity.weight) continue;
      if (currentVolume + v > capacity.volume) continue;
      if (distMatrix[current][j] < nearestDist) {
        nearestDist = distMatrix[current][j];
        nearest = j;
      }
    }

    if (nearest === -1) break; // No feasible neighbor
    visited[nearest] = true;
    route.push(nearest);
    totalDist += nearestDist;
    currentWeight += demands[nearest]?.weight || 0;
    currentVolume += demands[nearest]?.volume || 0;
    current = nearest;
    log.push(
      `[Voraz] Visitando nodo ${nearest} dist_parcial=${totalDist.toFixed(2)}km`,
    );
  }

  // Return to depot
  totalDist += distMatrix[current][0];
  route.push(0);
  log.push(`[Voraz] Ruta completada: dist=${totalDist.toFixed(2)}km`);
  return { route, cost: totalDist };
}

/* ═══════════════════════════════════════════════
   DIVIDE & CONQUER — Sort points by x (lng) for sweep
   ═══════════════════════════════════════════════ */
function mergeSort(arr, key = "lng") {
  if (arr.length <= 1) return arr;
  const mid = Math.floor(arr.length / 2);
  const left = mergeSort(arr.slice(0, mid), key);
  const right = mergeSort(arr.slice(mid), key);
  return merge(left, right, key);
}

function merge(left, right, key) {
  const result = [];
  let i = 0,
    j = 0;
  while (i < left.length && j < right.length) {
    if (left[i][key] <= right[j][key]) result.push(left[i++]);
    else result.push(right[j++]);
  }
  return result.concat(left.slice(i)).concat(right.slice(j));
}

/* ═══════════════════════════════════════════════
   FULL CVRP SOLVER
   Splits all orders into feasible vehicle routes.
   Each route: pick best vehicle via knapsack, then route via BT or greedy.
   ═══════════════════════════════════════════════ */
function solveCVRP({
  depot,
  orders,
  vehicles,
  algorithm = "backtracking",
  log = [],
}) {
  if (orders.length === 0) throw new Error("No hay pedidos para optimizar.");
  if (vehicles.length === 0) throw new Error("No hay vehículos disponibles.");

  log.push(
    `[CVRP] Iniciando con ${orders.length} pedidos y ${vehicles.length} vehículos`,
  );

  // Sort orders spatially (Divide & Conquer)
  const sortedOrders = mergeSort([...orders], "lng");
  log.push(`[D&C] Pedidos ordenados espacialmente por longitud`);

  // Build full point list: [depot, ...orders]
  const points = [depot, ...sortedOrders];
  const distMatrix = buildDistMatrix(points);
  log.push(
    `[Matrix] Matriz de distancias ${points.length}x${points.length} construida`,
  );

  // Dijkstra from depot
  const { dist: shortestFromDepot } = dijkstra(distMatrix, 0);
  log.push(`[Dijkstra] Distancias mínimas desde depósito calculadas`);

  // Kruskal for MST analysis
  const { totalWeight: mstWeight } = kruskal(distMatrix);
  log.push(
    `[Kruskal] MST peso total: ${mstWeight.toFixed(2)}km (cota inferior)`,
  );

  // Assign orders to vehicle trips using knapsack + routing
  const results = [];
  let remainingOrders = [...Array(sortedOrders.length).keys()].map(
    (i) => i + 1,
  ); // indices in distMatrix
  let tripNumber = 0;

  while (remainingOrders.length > 0) {
    // Pick best vehicle (sort by capacity)
    const vehiclesSorted = [...vehicles].sort(
      (a, b) =>
        b.capPeso + b.capVolumen * 100 - (a.capPeso + a.capVolumen * 100),
    );

    let assigned = false;
    for (const vehicle of vehiclesSorted) {
      // Knapsack: which orders fit in this vehicle?
      const candidateItems = remainingOrders.map((idx) => ({
        id: idx,
        weight: sortedOrders[idx - 1].peso,
        volume: sortedOrders[idx - 1].volumen,
        value:
          (sortedOrders[idx - 1].prioridad === "alta"
            ? 3
            : sortedOrders[idx - 1].prioridad === "media"
              ? 2
              : 1) *
            10 +
          shortestFromDepot[idx],
      }));

      log.push(
        `[Knapsack] Evaluando ${candidateItems.length} pedidos para ${vehicle.tipo}`,
      );
      const selectedLocal = knapsack2D(
        candidateItems,
        vehicle.capPeso,
        vehicle.capVolumen,
      );
      if (selectedLocal.length === 0) continue;

      const selectedIndices = selectedLocal.map((i) => candidateItems[i].id);
      log.push(
        `[Knapsack] Seleccionados ${selectedIndices.length} pedidos para ${vehicle.tipo}`,
      );

      // Sub-matrix for this trip
      const tripNodes = [0, ...selectedIndices]; // 0 = depot
      const subDist = tripNodes.map((i) =>
        tripNodes.map((j) => distMatrix[i][j]),
      );
      const demands = tripNodes.map((idx) =>
        idx === 0
          ? { weight: 0, volume: 0 }
          : {
              weight: sortedOrders[idx - 1].peso,
              volume: sortedOrders[idx - 1].volumen,
            },
      );
      const cap = { weight: vehicle.capPeso, volume: vehicle.capVolumen };

      tripNumber++;
      log.push(
        `[Trip ${tripNumber}] Vehículo: ${vehicle.tipo} | Algoritmo: ${algorithm}`,
      );

      let btResult = null,
        greedyResult = null;

      if (algorithm === "backtracking" || algorithm === "ambos") {
        if (selectedIndices.length <= 9) {
          log.push(
            `[BT] Explorando permutaciones para ${selectedIndices.length} clientes...`,
          );
          btResult = backtrackingCVRP(subDist, demands, cap, log);
        } else {
          log.push(
            `[BT] ${selectedIndices.length} clientes > 9, usando Voraz como fallback`,
          );
          btResult = greedyNearestNeighbor(subDist, demands, cap, log);
        }
      }

      if (algorithm === "voraz" || algorithm === "ambos") {
        greedyResult = greedyNearestNeighbor(subDist, demands, cap, log);
      }

      // Map sub-route indices back to global indices
      const mapRoute = (r) => r.map((i) => tripNodes[i]);

      const activeResult =
        algorithm === "voraz"
          ? greedyResult
          : algorithm === "backtracking"
            ? btResult
            : btResult || greedyResult; // 'ambos' -> show bt as primary

      const routeGlobal = mapRoute(activeResult.route);

      // Calculate metrics
      let totalDist = 0;
      for (let i = 0; i < activeResult.route.length - 1; i++) {
        const a = activeResult.route[i],
          b = activeResult.route[i + 1];
        totalDist += subDist[a][b];
      }
      const speed =
        vehicle.tipo === "moto" ? 35 : vehicle.tipo === "van" ? 45 : 40; // km/h avg city
      const timeHours = totalDist / speed;
      const fuel = totalDist * (vehicle.consumo / 100);

      results.push({
        tripNumber,
        vehicle,
        algorithm,
        routeGlobal, // global point indices (0=depot)
        routePoints: routeGlobal.map((i) => points[i]),
        selectedOrders: selectedIndices.map((i) => sortedOrders[i - 1]),
        distKm: totalDist,
        timeMin: timeHours * 60,
        fuelL: fuel,
        btResult: btResult
          ? {
              route: mapRoute(btResult.route),
              cost: btResult.cost,
              iterations: btResult.iterations,
            }
          : null,
        greedyResult: greedyResult
          ? { route: mapRoute(greedyResult.route), cost: greedyResult.cost }
          : null,
      });

      // Remove assigned orders
      remainingOrders = remainingOrders.filter(
        (idx) => !selectedIndices.includes(idx),
      );
      assigned = true;
      break;
    }

    if (!assigned) {
      log.push(
        `[WARN] ${remainingOrders.length} pedidos no pudieron asignarse (exceden capacidad)`,
      );
      break;
    }
  }

  log.push(`[CVRP] Solución completada: ${results.length} rutas generadas`);
  return results;
}
