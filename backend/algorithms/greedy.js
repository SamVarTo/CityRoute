/**
 * ALGORITMO VORAZ (Greedy) — Vecino más cercano
 * Complejidad: O(n²)
 *
 * Estrategia: desde el depósito, siempre ir al cliente no visitado más cercano.
 * Es rápido pero no garantiza la solución óptima.
 */

function distancia(a, b) {
  const dx = a.lat - b.lat;
  const dy = a.lng - b.lng;
  return Math.sqrt(dx * dx + dy * dy);
}

function distanciaTotal(ruta) {
  let total = 0;
  for (let i = 0; i < ruta.length - 1; i++) {
    total += distancia(ruta[i], ruta[i + 1]);
  }
  return total;
}

/**
 * @param {Object} deposito  - { id, lat, lng, nombre }
 * @param {Array}  clientes  - [{ id, lat, lng, nombre, demanda }]
 * @param {Array}  vehiculos - [{ id, capacidad }]
 * @returns {Object} resultado con rutas por vehículo y métricas
 */
function greedy(deposito, clientes, vehiculos) {
  const inicio = Date.now();
  const pasos = []; // para visualización paso a paso

  const clientesPendientes = [...clientes];
  const rutasVehiculos = [];

  for (const vehiculo of vehiculos) {
    if (clientesPendientes.length === 0) break;

    const ruta = [deposito];
    let capacidadRestante = vehiculo.capacidad;
    let posicionActual = deposito;

    pasos.push({
      tipo: "inicio_vehiculo",
      vehiculoId: vehiculo.id,
      mensaje: `Vehículo ${vehiculo.id} sale del depósito (capacidad: ${vehiculo.capacidad})`,
    });

    while (clientesPendientes.length > 0) {
      // Filtrar clientes que caben en la capacidad restante
      const alcanzables = clientesPendientes.filter(
        (c) => c.demanda <= capacidadRestante
      );
      if (alcanzables.length === 0) break;

      // Elegir el más cercano
      let masCercano = null;
      let menorDist = Infinity;
      for (const cliente of alcanzables) {
        const d = distancia(posicionActual, cliente);
        if (d < menorDist) {
          menorDist = d;
          masCercano = cliente;
        }
      }

      // Agregar a la ruta
      ruta.push(masCercano);
      capacidadRestante -= masCercano.demanda;
      posicionActual = masCercano;

      pasos.push({
        tipo: "visita",
        vehiculoId: vehiculo.id,
        clienteId: masCercano.id,
        distancia: menorDist.toFixed(4),
        capacidadRestante,
        mensaje: `→ Cliente ${masCercano.nombre} (dist: ${menorDist.toFixed(4)}, demanda: ${masCercano.demanda}, cap. restante: ${capacidadRestante})`,
      });

      // Remover de pendientes
      const idx = clientesPendientes.indexOf(masCercano);
      clientesPendientes.splice(idx, 1);
    }

    // Regresar al depósito
    ruta.push(deposito);
    pasos.push({
      tipo: "regreso",
      vehiculoId: vehiculo.id,
      mensaje: `Vehículo ${vehiculo.id} regresa al depósito`,
    });

    rutasVehiculos.push({
      vehiculoId: vehiculo.id,
      ruta,
      distancia: distanciaTotal(ruta),
      clientesAtendidos: ruta.length - 2, // sin contar los dos depósitos
    });
  }

  const tiempoMs = Date.now() - inicio;
  const distanciaGlobal = rutasVehiculos.reduce((s, r) => s + r.distancia, 0);

  return {
    algoritmo: "greedy",
    rutas: rutasVehiculos,
    distanciaTotal: distanciaGlobal,
    clientesNoAtendidos: clientesPendientes.map((c) => c.id),
    pasos,
    tiempoMs,
    complejidad: "O(n²)",
  };
}

module.exports = { greedy, distancia, distanciaTotal };
