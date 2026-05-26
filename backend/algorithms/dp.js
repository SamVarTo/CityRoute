/**
 * PROGRAMACIÓN DINÁMICA — Problema de la Mochila 0/1
 * Complejidad: O(n × W) donde W = capacidad del vehículo
 *
 * Problema: dado un vehículo con capacidad W y un conjunto de paquetes/clientes,
 * seleccionar cuáles llevar para MAXIMIZAR la prioridad total sin superar la capacidad.
 *
 * Cada cliente tiene:
 *   - demanda (peso del paquete)
 *   - prioridad (valor del paquete: 1=baja, 2=media, 3=alta)
 */

/**
 * @param {number} capacidad - capacidad máxima del vehículo (entero)
 * @param {Array}  clientes  - [{ id, nombre, demanda, prioridad }]
 * @returns {Object} selección óptima, tabla DP y métricas
 */
function mochila01(capacidad, clientes) {
  const inicio = Date.now();
  const n = clientes.length;

  // Asegurar que la capacidad es entera para la tabla DP
  const W = Math.floor(capacidad);

  // ── Construir tabla DP ──
  // dp[i][w] = máxima prioridad usando los primeros i clientes con capacidad w
  const dp = Array.from({ length: n + 1 }, () => new Array(W + 1).fill(0));

  for (let i = 1; i <= n; i++) {
    const cliente = clientes[i - 1];
    const peso = Math.floor(cliente.demanda);
    const valor = cliente.prioridad;

    for (let w = 0; w <= W; w++) {
      // No incluir el cliente i
      dp[i][w] = dp[i - 1][w];

      // Incluir el cliente i (si cabe)
      if (peso <= w) {
        const conCliente = dp[i - 1][w - peso] + valor;
        if (conCliente > dp[i][w]) {
          dp[i][w] = conCliente;
        }
      }
    }
  }

  // ── Recuperar qué clientes se seleccionaron (traceback) ──
  const seleccionados = [];
  const noSeleccionados = [];
  let w = W;

  for (let i = n; i >= 1; i--) {
    if (dp[i][w] !== dp[i - 1][w]) {
      seleccionados.push(clientes[i - 1]);
      w -= Math.floor(clientes[i - 1].demanda);
    } else {
      noSeleccionados.push(clientes[i - 1]);
    }
  }

  seleccionados.reverse();

  // ── Estadísticas ──
  const prioridadTotal = dp[n][W];
  const capacidadUsada = seleccionados.reduce(
    (s, c) => s + Math.floor(c.demanda),
    0
  );
  const tiempoMs = Date.now() - inicio;

  // Tabla DP simplificada para visualización (solo últimas 2 filas para no sobrecargar)
  const tablaResumen = dp.map((fila, i) => ({
    cliente: i === 0 ? "base" : clientes[i - 1].nombre,
    valorMaximo: fila[W],
  }));

  return {
    algoritmo: "dp_mochila",
    seleccionados,
    noSeleccionados,
    prioridadTotal,
    capacidadUsada,
    capacidadTotal: W,
    eficiencia: ((capacidadUsada / W) * 100).toFixed(1),
    tablaResumen,
    tiempoMs,
    complejidad: `O(n×W) = O(${n}×${W}) = O(${n * W})`,
  };
}

/**
 * Asigna clientes a múltiples vehículos usando DP para cada uno.
 * Estrategia: ordenar clientes por prioridad descendente, luego asignar.
 *
 * @param {Array} vehiculos - [{ id, capacidad }]
 * @param {Array} clientes  - [{ id, nombre, demanda, prioridad }]
 * @returns {Object} asignación por vehículo
 */
function asignarVehiculos(vehiculos, clientes) {
  const inicio = Date.now();
  const asignaciones = [];
  let clientesRestantes = [...clientes];

  // Ordenar vehículos por capacidad descendente (Divide y Vencerás — MergeSort)
  const vehiculosOrdenados = mergeSort(vehiculos, (a, b) => b.capacidad - a.capacidad);

  for (const vehiculo of vehiculosOrdenados) {
    if (clientesRestantes.length === 0) break;

    const resultado = mochila01(vehiculo.capacidad, clientesRestantes);

    asignaciones.push({
      vehiculoId: vehiculo.id,
      capacidad: vehiculo.capacidad,
      ...resultado,
    });

    // Remover los clientes asignados
    const idsAsignados = new Set(resultado.seleccionados.map((c) => c.id));
    clientesRestantes = clientesRestantes.filter((c) => !idsAsignados.has(c.id));
  }

  return {
    algoritmo: "dp_asignacion_multivehiculo",
    asignaciones,
    clientesSinAsignar: clientesRestantes,
    tiempoMs: Date.now() - inicio,
  };
}

// ─── Divide y Vencerás: MergeSort ───────────────────────────────────────────
/**
 * MergeSort genérico
 * Complejidad: O(n log n)
 *
 * @param {Array}    arr  - array a ordenar
 * @param {Function} cmp  - comparador (a, b) => number
 */
function mergeSort(arr, cmp) {
  if (arr.length <= 1) return arr;

  const mid = Math.floor(arr.length / 2);
  const izq = mergeSort(arr.slice(0, mid), cmp);
  const der = mergeSort(arr.slice(mid), cmp);

  return merge(izq, der, cmp);
}

function merge(izq, der, cmp) {
  const resultado = [];
  let i = 0,
    j = 0;

  while (i < izq.length && j < der.length) {
    if (cmp(izq[i], der[j]) <= 0) {
      resultado.push(izq[i++]);
    } else {
      resultado.push(der[j++]);
    }
  }

  return resultado.concat(izq.slice(i)).concat(der.slice(j));
}

module.exports = { mochila01, asignarVehiculos, mergeSort };
