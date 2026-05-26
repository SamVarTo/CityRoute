/**
 * OptiRuta — Servidor Express
 * Expone los algoritmos como API REST
 *
 * Endpoints:
 *   POST /api/greedy         → ruta voraz
 *   POST /api/backtracking   → ruta óptima con backtracking
 *   POST /api/dp             → asignación de paquetes (mochila 0/1)
 *   POST /api/dividir-zonas  → división geográfica de clientes
 *   POST /api/comparar       → ejecuta greedy + backtracking y compara
 *   GET  /api/demo           → datos de ejemplo listos para probar
 */

const express = require("express");
const cors = require("cors");

const { greedy } = require("./algorithms/greedy");
const { backtracking } = require("./algorithms/backtracking");
const { asignarVehiculos } = require("./algorithms/dp");
const { dividirEnZonas, ordenarPorPrioridad } = require("./algorithms/divideConquer");

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static("../frontend")); // sirve el frontend

// ─── Datos de demo (Medellín) ─────────────────────────────────────────────────
const DEMO = {
  deposito: { id: "deposito", nombre: "Depósito Central", lat: 6.2442, lng: -75.5812 },
  clientes: [
    { id: "c1", nombre: "El Poblado",    lat: 6.2087, lng: -75.5662, demanda: 10, prioridad: 3 },
    { id: "c2", nombre: "Laureles",      lat: 6.2446, lng: -75.5950, demanda: 15, prioridad: 2 },
    { id: "c3", nombre: "Belén",         lat: 6.2268, lng: -75.5882, demanda: 8,  prioridad: 1 },
    { id: "c4", nombre: "Envigado",      lat: 6.1751, lng: -75.5942, demanda: 20, prioridad: 3 },
    { id: "c5", nombre: "Itagüí",        lat: 6.1845, lng: -75.5996, demanda: 12, prioridad: 2 },
    { id: "c6", nombre: "Sabaneta",      lat: 6.1511, lng: -75.6168, demanda: 9,  prioridad: 1 },
    { id: "c7", nombre: "Bello",         lat: 6.3393, lng: -75.5578, demanda: 18, prioridad: 2 },
  ],
  vehiculos: [
    { id: "v1", nombre: "Camión A", capacidad: 50 },
    { id: "v2", nombre: "Camión B", capacidad: 40 },
  ],
};

// ─── Endpoints ────────────────────────────────────────────────────────────────

app.get("/api/demo", (req, res) => {
  res.json(DEMO);
});

app.post("/api/greedy", (req, res) => {
  try {
    const { deposito, clientes, vehiculos } = req.body;
    const resultado = greedy(deposito, clientes, vehiculos);
    res.json(resultado);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post("/api/backtracking", (req, res) => {
  try {
    const { deposito, clientes, capacidad, maxMs = 10000 } = req.body;

    if (clientes.length > 10) {
      return res.status(400).json({
        error: "Backtracking limitado a 10 clientes máximo (O(n!) explota con más)",
        sugerencia: "Usa el algoritmo voraz para instancias grandes",
      });
    }

    const resultado = backtracking(deposito, clientes, capacidad, maxMs);
    res.json(resultado);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post("/api/dp", (req, res) => {
  try {
    const { vehiculos, clientes } = req.body;
    const resultado = asignarVehiculos(vehiculos, clientes);
    res.json(resultado);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post("/api/dividir-zonas", (req, res) => {
  try {
    const { deposito, clientes } = req.body;
    const porZona   = dividirEnZonas(clientes, deposito);
    const porPrioridad = ordenarPorPrioridad(clientes);
    res.json({ zonas: porZona, prioridad: porPrioridad });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Endpoint especial: compara greedy vs backtracking en el mismo conjunto
app.post("/api/comparar", (req, res) => {
  try {
    const { deposito, clientes, vehiculos, capacidad } = req.body;

    if (clientes.length > 10) {
      return res.status(400).json({
        error: "Comparación disponible para máximo 10 clientes",
      });
    }

    const resultadoGreedy = greedy(deposito, clientes, vehiculos);
    const resultadoBt = backtracking(deposito, clientes, capacidad || vehiculos[0].capacidad);

    const mejorAlgoritmo =
      resultadoBt.mejorDistancia !== null &&
      resultadoBt.mejorDistancia < resultadoGreedy.distanciaTotal
        ? "backtracking"
        : "greedy";

    res.json({
      greedy: resultadoGreedy,
      backtracking: resultadoBt,
      comparacion: {
        mejorAlgoritmo,
        distanciaGreedy: resultadoGreedy.distanciaTotal,
        distanciaBacktracking: resultadoBt.mejorDistancia,
        tiempoGreedy: resultadoGreedy.tiempoMs,
        tiempoBacktracking: resultadoBt.tiempoMs,
        ahorroDistancia:
          resultadoBt.mejorDistancia !== null
            ? (resultadoGreedy.distanciaTotal - resultadoBt.mejorDistancia).toFixed(4)
            : "N/A",
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Arrancar servidor ────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n🚚 OptiRuta corriendo en http://localhost:${PORT}`);
  console.log(`📡 API disponible en http://localhost:${PORT}/api/demo\n`);
});

module.exports = app;
