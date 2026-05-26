/**
 * DIVIDE Y VENCERÁS — Ordenamiento de clientes
 * 
 * Implementa MergeSort y QuickSort para ordenar clientes por:
 *   - distancia al depósito
 *   - prioridad
 *   - zona geográfica (cuadrante)
 *
 * MergeSort:  O(n log n) — estable, predecible
 * QuickSort:  O(n log n) promedio, O(n²) peor caso
 */

const { distancia } = require("./greedy");

// ─── MergeSort ────────────────────────────────────────────────────────────────

function mergeSort(arr, comparador) {
  if (arr.length <= 1) return arr;

  const mid = Math.floor(arr.length / 2);
  const izq = mergeSort(arr.slice(0, mid), comparador);
  const der = mergeSort(arr.slice(mid), comparador);

  return merge(izq, der, comparador);
}

function merge(izq, der, comparador) {
  const resultado = [];
  let i = 0, j = 0;

  while (i < izq.length && j < der.length) {
    if (comparador(izq[i], der[j]) <= 0) {
      resultado.push(izq[i++]);
    } else {
      resultado.push(der[j++]);
    }
  }

  return resultado.concat(izq.slice(i)).concat(der.slice(j));
}

// ─── QuickSort ────────────────────────────────────────────────────────────────

function quickSort(arr, comparador, bajo = 0, alto = arr.length - 1) {
  if (bajo < alto) {
    const pi = particion(arr, comparador, bajo, alto);
    quickSort(arr, comparador, bajo, pi - 1);
    quickSort(arr, comparador, pi + 1, alto);
  }
  return arr;
}

function particion(arr, comparador, bajo, alto) {
  const pivote = arr[alto];
  let i = bajo - 1;

  for (let j = bajo; j < alto; j++) {
    if (comparador(arr[j], pivote) <= 0) {
      i++;
      [arr[i], arr[j]] = [arr[j], arr[i]]; // swap
    }
  }

  [arr[i + 1], arr[alto]] = [arr[alto], arr[i + 1]];
  return i + 1;
}

// ─── Funciones de ordenamiento específicas ───────────────────────────────────

/**
 * Ordena clientes por distancia al depósito (MergeSort)
 */
function ordenarPorDistancia(clientes, deposito) {
  const inicio = Date.now();
  const conDistancia = clientes.map((c) => ({
    ...c,
    distanciaAlDeposito: distancia(c, deposito),
  }));

  const ordenados = mergeSort(conDistancia, (a, b) => a.distanciaAlDeposito - b.distanciaAlDeposito);

  return {
    algoritmo: "mergesort_distancia",
    resultado: ordenados,
    tiempoMs: Date.now() - inicio,
    complejidad: "O(n log n)",
  };
}

/**
 * Ordena clientes por prioridad descendente (QuickSort)
 */
function ordenarPorPrioridad(clientes) {
  const inicio = Date.now();
  const copia = [...clientes];
  const ordenados = quickSort(copia, (a, b) => b.prioridad - a.prioridad);

  return {
    algoritmo: "quicksort_prioridad",
    resultado: ordenados,
    tiempoMs: Date.now() - inicio,
    complejidad: "O(n log n) promedio",
  };
}

/**
 * Divide clientes en zonas geográficas (cuadrantes) respecto al depósito.
 * Luego ordena cada zona por distancia (MergeSort).
 * Esto es la parte "Divide" del paradigma.
 */
function dividirEnZonas(clientes, deposito) {
  const inicio = Date.now();

  // Dividir en 4 cuadrantes
  const zonas = { NE: [], NO: [], SE: [], SO: [] };

  for (const c of clientes) {
    const norte = c.lat >= deposito.lat;
    const este  = c.lng >= deposito.lng;

    if (norte && este)  zonas.NE.push(c);
    else if (norte)     zonas.NO.push(c);
    else if (este)      zonas.SE.push(c);
    else                zonas.SO.push(c);
  }

  // Ordenar cada zona por distancia (Vencer)
  const zonasOrdenadas = {};
  for (const [zona, lista] of Object.entries(zonas)) {
    zonasOrdenadas[zona] = mergeSort(
      lista.map((c) => ({ ...c, distanciaAlDeposito: distancia(c, deposito) })),
      (a, b) => a.distanciaAlDeposito - b.distanciaAlDeposito
    );
  }

  // Combinar zonas (Combinar)
  const resultado = [
    ...zonasOrdenadas.NE,
    ...zonasOrdenadas.NO,
    ...zonasOrdenadas.SE,
    ...zonasOrdenadas.SO,
  ];

  return {
    algoritmo: "divide_venceras_zonas",
    zonas: zonasOrdenadas,
    resultado,
    conteoZonas: {
      NE: zonasOrdenadas.NE.length,
      NO: zonasOrdenadas.NO.length,
      SE: zonasOrdenadas.SE.length,
      SO: zonasOrdenadas.SO.length,
    },
    tiempoMs: Date.now() - inicio,
    complejidad: "O(n log n)",
  };
}

module.exports = {
  mergeSort,
  quickSort,
  ordenarPorDistancia,
  ordenarPorPrioridad,
  dividirEnZonas,
};
