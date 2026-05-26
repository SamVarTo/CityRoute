/**
 * ALGORITMO BACKTRACKING con PODA
 * Complejidad: O(n!) sin poda — con poda se reduce drásticamente
 *
 * Busca la permutación óptima de clientes para UN vehículo.
 * Podas implementadas:
 *   1. Capacidad: si la demanda acumulada supera la capacidad → podar
 *   2. Distancia: si la distancia parcial ya supera la mejor conocida → podar
 *   3. Límite de tiempo: corta si tarda más de maxMs milisegundos
 *
 * Para múltiples vehículos se aplica de forma secuencial (simplificación académica).
 */

const { distancia, distanciaTotal } = require("./greedy");

/**
 * @param {Object} deposito  - { id, lat, lng }
 * @param {Array}  clientes  - [{ id, lat, lng, demanda }]
 * @param {number} capacidad - capacidad máxima del vehículo
 * @param {number} maxMs     - tiempo máximo en ms antes de cortar (default: 10000)
 * @returns {Object} resultado con mejor ruta, métricas y árbol de exploración
 */
function backtracking(deposito, clientes, capacidad, maxMs = 10000) {
  const inicio = Date.now();

  let mejorRuta = null;
  let mejorDistancia = Infinity;
  let estadosExplorados = 0;
  let estadosPodados = 0;
  const arbolExploracion = []; // para visualización
  let tiempoAgotado = false;

  const visitados = new Array(clientes.length).fill(false);

  /**
   * @param {Array}  rutaActual       - nodos recorridos hasta ahora
   * @param {number} distanciaActual  - distancia acumulada
   * @param {number} capacidadUsada   - demanda acumulada
   * @param {number} profundidad      - nivel en el árbol
   */
  function explorar(rutaActual, distanciaActual, capacidadUsada, profundidad) {
    // Límite de tiempo
    if (Date.now() - inicio > maxMs) {
      tiempoAgotado = true;
      return;
    }

    estadosExplorados++;

    // Caso base: todos los clientes visitados (o los que caben)
    const clientesEnRuta = rutaActual.length - 1; // sin el depósito inicial
    if (clientesEnRuta === clientes.filter((_, i) => visitados[i] || rutaActual.slice(1).includes(clientes[i])).length) {
      // calcular vuelta al depósito
    }

    // Si ya visitamos todos
    const todosVisitados = visitados.every((v) => v);
    if (todosVisitados) {
      const distFinal =
        distanciaActual + distancia(rutaActual[rutaActual.length - 1], deposito);
      if (distFinal < mejorDistancia) {
        mejorDistancia = distFinal;
        mejorRuta = [...rutaActual, deposito];
        arbolExploracion.push({
          tipo: "nueva_mejor",
          ruta: mejorRuta.map((n) => n.id),
          distancia: distFinal.toFixed(4),
          profundidad,
        });
      }
      return;
    }

    for (let i = 0; i < clientes.length; i++) {
      if (visitados[i]) continue;
      if (tiempoAgotado) return;

      const cliente = clientes[i];
      const nuevaCapacidad = capacidadUsada + cliente.demanda;
      const ultimo = rutaActual[rutaActual.length - 1];
      const nuevaDist = distanciaActual + distancia(ultimo, cliente);

      // ── PODA 1: capacidad excedida ──
      if (nuevaCapacidad > capacidad) {
        estadosPodados++;
        arbolExploracion.push({
          tipo: "poda_capacidad",
          clienteId: cliente.id,
          profundidad,
          razon: `demanda acumulada ${nuevaCapacidad} > capacidad ${capacidad}`,
        });
        continue;
      }

      // ── PODA 2: distancia parcial ya supera la mejor conocida ──
      // Estimación optimista: solo la distancia hasta aquí (sin vuelta al depósito)
      if (nuevaDist >= mejorDistancia) {
        estadosPodados++;
        arbolExploracion.push({
          tipo: "poda_distancia",
          clienteId: cliente.id,
          profundidad,
          razon: `dist parcial ${nuevaDist.toFixed(4)} >= mejor ${mejorDistancia.toFixed(4)}`,
        });
        continue;
      }

      // Explorar este cliente
      visitados[i] = true;
      rutaActual.push(cliente);

      arbolExploracion.push({
        tipo: "visita",
        clienteId: cliente.id,
        profundidad,
        distanciaActual: nuevaDist.toFixed(4),
        capacidadUsada: nuevaCapacidad,
      });

      explorar(rutaActual, nuevaDist, nuevaCapacidad, profundidad + 1);

      // Backtrack
      visitados[i] = false;
      rutaActual.pop();

      arbolExploracion.push({
        tipo: "backtrack",
        clienteId: cliente.id,
        profundidad,
        mensaje: `Retrocediendo desde cliente ${cliente.id}`,
      });
    }
  }

  explorar([deposito], 0, 0, 0);

  const tiempoMs = Date.now() - inicio;

  return {
    algoritmo: "backtracking",
    mejorRuta,
    mejorDistancia: mejorDistancia === Infinity ? null : mejorDistancia,
    estadosExplorados,
    estadosPodados,
    porcentajePodado:
      estadosExplorados > 0
        ? (
            (estadosPodados / (estadosExplorados + estadosPodados)) *
            100
          ).toFixed(1)
        : 0,
    tiempoAgotado,
    tiempoMs,
    arbolExploracion,
    complejidad: "O(n!) sin poda",
  };
}

module.exports = { backtracking };
