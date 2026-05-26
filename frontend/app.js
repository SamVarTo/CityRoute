/**
 * OptiRuta — app.js
 * Lógica del frontend: mapa Leaflet, interacción, llamadas a la API,
 * y visualización de rutas + árbol de backtracking.
 */

// ── Config ────────────────────────────────────────────────────────────────────
const API = "http://localhost:3000/api";

// Colores de rutas
const COLORES_RUTAS = ["#3b82f6", "#22c55e", "#f97316", "#a855f7", "#eab308"];

// ── Estado global ─────────────────────────────────────────────────────────────
let modoActual = null; // 'cliente' | 'deposito' | null
let deposito = null;
let clientes = [];
let vehiculos = [
  { id: "v1", nombre: "Vehículo 1", capacidad: 50 },
  { id: "v2", nombre: "Vehículo 2", capacidad: 40 },
];
let capturaPendiente = null; // coordenadas en espera del modal

// Capas del mapa
let capaDeposito = null;
const capasClientes = {};
const capasRutas = { greedy: [], backtracking: [], dp: [] };

// ── Inicializar mapa ──────────────────────────────────────────────────────────
const map = L.map("map", {
  center: [6.2442, -75.5812], // Medellín
  zoom: 12,
  zoomControl: true,
});

L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: "© OpenStreetMap",
  maxZoom: 19,
}).addTo(map);

// Leyenda
const leyenda = document.createElement("div");
leyenda.className = "map-legend";
leyenda.innerHTML = `
  <div class="legend-item"><div class="legend-line" style="background:#3b82f6"></div> Ruta Voraz</div>
  <div class="legend-item"><div class="legend-line" style="background:#22c55e"></div> Ruta Óptima</div>
  <div class="legend-item"><div class="legend-line" style="background:#ef4444; border-top: 2px dashed #ef4444; background:none"></div> Poda</div>
`;
document.querySelector(".map-container").appendChild(leyenda);

// ── Click en mapa ─────────────────────────────────────────────────────────────
map.on("click", (e) => {
  if (!modoActual) return;

  if (modoActual === "deposito") {
    colocarDeposito(e.latlng);
    setModo(null);
    return;
  }

  if (modoActual === "cliente") {
    capturaPendiente = e.latlng;
    document.getElementById("modal-nombre").value = `Cliente ${clientes.length + 1}`;
    document.getElementById("modal-cliente").classList.remove("hidden");
  }
});

// ── Modo ──────────────────────────────────────────────────────────────────────
function setModo(modo) {
  modoActual = modo;
  const indicator = document.getElementById("map-mode-indicator");
  const btnClient = document.getElementById("btn-add-client");
  const btnDepot  = document.getElementById("btn-add-depot");

  btnClient.classList.remove("active");
  btnDepot.classList.remove("active");

  if (modo) {
    indicator.classList.remove("hidden");
    map.getContainer().style.cursor = "crosshair";
    if (modo === "cliente") {
      indicator.textContent = "Modo: Agregar Cliente — clic en el mapa";
      btnClient.classList.add("active");
    } else {
      indicator.textContent = "Modo: Colocar Depósito — clic en el mapa";
      btnDepot.classList.add("active");
    }
  } else {
    indicator.classList.add("hidden");
    map.getContainer().style.cursor = "";
  }
}

// ── Depósito ──────────────────────────────────────────────────────────────────
function colocarDeposito(latlng) {
  if (capaDeposito) map.removeLayer(capaDeposito);

  deposito = { id: "deposito", nombre: "Depósito", lat: latlng.lat, lng: latlng.lng };

  const icono = L.divIcon({
    className: "",
    html: `<div style="
      background:#f97316; color:#fff; width:32px; height:32px;
      border-radius:6px; display:flex; align-items:center; justify-content:center;
      font-size:16px; box-shadow:0 2px 8px rgba(0,0,0,0.5);
      border:2px solid #fff;">🏭</div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });

  capaDeposito = L.marker([latlng.lat, latlng.lng], { icon: icono })
    .addTo(map)
    .bindPopup(`<b>Depósito</b><br>${latlng.lat.toFixed(4)}, ${latlng.lng.toFixed(4)}`);
}

// ── Modal cliente ─────────────────────────────────────────────────────────────
function confirmarCliente() {
  if (!capturaPendiente) return;

  const nombre   = document.getElementById("modal-nombre").value || `Cliente ${clientes.length + 1}`;
  const demanda  = parseInt(document.getElementById("modal-demanda").value) || 10;
  const prioridad = parseInt(document.getElementById("modal-prioridad").value) || 2;
  const id = `c${Date.now()}`;

  const cliente = {
    id, nombre, demanda, prioridad,
    lat: capturaPendiente.lat,
    lng: capturaPendiente.lng,
  };

  clientes.push(cliente);
  agregarMarcadorCliente(cliente);
  renderizarListaClientes();

  document.getElementById("modal-cliente").classList.add("hidden");
  capturaPendiente = null;
}

function cancelarModal() {
  document.getElementById("modal-cliente").classList.add("hidden");
  capturaPendiente = null;
}

// ── Marcadores ────────────────────────────────────────────────────────────────
const PRIORIDAD_COLORS = { 1: "#6b7280", 2: "#3b82f6", 3: "#ef4444" };

function agregarMarcadorCliente(cliente) {
  const color = PRIORIDAD_COLORS[cliente.prioridad] || "#3b82f6";

  const icono = L.divIcon({
    className: "",
    html: `<div style="
      background:${color}; color:#fff; width:26px; height:26px;
      border-radius:50%; display:flex; align-items:center; justify-content:center;
      font-size:11px; font-weight:700; box-shadow:0 2px 6px rgba(0,0,0,0.4);
      border:2px solid rgba(255,255,255,0.3);">${cliente.demanda}</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });

  const marker = L.marker([cliente.lat, cliente.lng], { icon: icono })
    .addTo(map)
    .bindPopup(`
      <b>${cliente.nombre}</b><br>
      Demanda: ${cliente.demanda} kg<br>
      Prioridad: ${"⭐".repeat(cliente.prioridad)}<br>
      <small>${cliente.lat.toFixed(4)}, ${cliente.lng.toFixed(4)}</small>
    `);

  capasClientes[cliente.id] = marker;
}

function eliminarCliente(id) {
  if (capasClientes[id]) {
    map.removeLayer(capasClientes[id]);
    delete capasClientes[id];
  }
  clientes = clientes.filter((c) => c.id !== id);
  renderizarListaClientes();
}

// ── UI: lista de clientes ─────────────────────────────────────────────────────
function renderizarListaClientes() {
  const lista = document.getElementById("clientes-list");
  document.getElementById("count-clientes").textContent = clientes.length;

  lista.innerHTML = clientes.map((c) => `
    <div class="item-card">
      <div class="item-dot" style="background:${PRIORIDAD_COLORS[c.prioridad]}"></div>
      <div class="item-name">${c.nombre}</div>
      <div class="item-meta">${c.demanda}kg P${c.prioridad}</div>
      <button class="item-delete" onclick="eliminarCliente('${c.id}')">×</button>
    </div>
  `).join("");
}

// ── UI: vehículos ─────────────────────────────────────────────────────────────
function renderizarVehiculos() {
  const lista = document.getElementById("vehiculos-list");
  lista.innerHTML = vehiculos.map((v, i) => `
    <div class="vehiculo-card">
      <span style="color:${COLORES_RUTAS[i % COLORES_RUTAS.length]}">🚚</span>
      <span style="flex:1">${v.nombre}</span>
      <input type="number" value="${v.capacidad}" min="1" max="999"
        onchange="vehiculos[${i}].capacidad = parseInt(this.value)"
        title="Capacidad (kg)" />
      <span style="color:#6b7280; font-size:10px">kg</span>
    </div>
  `).join("");
}

function agregarVehiculo() {
  const id = `v${vehiculos.length + 1}`;
  vehiculos.push({ id, nombre: `Vehículo ${vehiculos.length + 1}`, capacidad: 40 });
  renderizarVehiculos();
}

// ── Limpiar rutas del mapa ────────────────────────────────────────────────────
function limpiarRutas(tipo) {
  (capasRutas[tipo] || []).forEach((c) => map.removeLayer(c));
  capasRutas[tipo] = [];
}

function limpiarTodasRutas() {
  Object.keys(capasRutas).forEach(limpiarRutas);
}

// ── Dibujar ruta en mapa ──────────────────────────────────────────────────────
function dibujarRuta(ruta, color, dashArray = null, tipo = "greedy") {
  if (!ruta || ruta.length < 2) return;
  const coords = ruta.map((n) => [n.lat, n.lng]);
  const linea = L.polyline(coords, {
    color,
    weight: 3,
    opacity: 0.85,
    dashArray,
    smoothFactor: 1,
  }).addTo(map);

  capasRutas[tipo].push(linea);
}

// ── Animación: dibujar paso a paso ────────────────────────────────────────────
function animarRuta(ruta, color, tipo = "greedy") {
  if (!ruta || ruta.length < 2) return;
  let i = 0;

  function siguiente() {
    if (i >= ruta.length - 1) return;
    const segmento = L.polyline(
      [[ruta[i].lat, ruta[i].lng], [ruta[i + 1].lat, ruta[i + 1].lng]],
      { color, weight: 3, opacity: 0, smoothFactor: 1 }
    ).addTo(map);

    capasRutas[tipo].push(segmento);

    // Fade in
    let op = 0;
    const fade = setInterval(() => {
      op += 0.15;
      segmento.setStyle({ opacity: Math.min(op, 0.9) });
      if (op >= 0.9) clearInterval(fade);
    }, 30);

    i++;
    setTimeout(siguiente, 180);
  }

  siguiente();
}

// ── GREEDY ────────────────────────────────────────────────────────────────────
async function ejecutarGreedy() {
  if (!validarEntrada()) return;
  setBadge("running", "Ejecutando Greedy...");
  limpiarRutas("greedy");

  try {
    const res = await llamarAPI("/greedy", { deposito, clientes, vehiculos });

    // Dibujar cada ruta de vehículo con animación
    res.rutas.forEach((r, i) => {
      const color = COLORES_RUTAS[i % COLORES_RUTAS.length];
      animarRuta(r.ruta, color, "greedy");
    });

    mostrarResultadosGreedy(res);
    actualizarMetricas("greedy", res);
    setBadge("done", "Greedy ✓");
  } catch (e) {
    mostrarError(e.message);
    setBadge("error", "Error");
  }
}

// ── BACKTRACKING ──────────────────────────────────────────────────────────────
async function ejecutarBacktracking() {
  if (!validarEntrada()) return;
  if (clientes.length > 10) {
    mostrarError("Backtracking limitado a 10 clientes (O(n!) explota con más). Usa el ejemplo o reduce clientes.");
    return;
  }

  setBadge("running", "Backtracking...");
  limpiarRutas("backtracking");
  document.getElementById("tree-log").innerHTML = "";

  try {
    const capacidad = vehiculos[0]?.capacidad || 50;
    const res = await llamarAPI("/backtracking", { deposito, clientes, capacidad, maxMs: 8000 });

    if (res.mejorRuta) {
      animarRuta(res.mejorRuta, "#22c55e", "backtracking");
    }

    renderizarArbol(res.arbolExploracion);
    mostrarResultadosBacktracking(res);
    actualizarMetricas("backtracking", res);
    setBadge("done", `BT ✓ ${res.estadosExplorados} estados`);
  } catch (e) {
    mostrarError(e.message);
    setBadge("error", "Error");
  }
}

// ── DP ────────────────────────────────────────────────────────────────────────
async function ejecutarDP() {
  if (!validarEntrada()) return;
  setBadge("running", "DP Mochila...");

  try {
    const res = await llamarAPI("/dp", { vehiculos, clientes });
    mostrarResultadosDP(res);
    setBadge("done", "DP ✓");
  } catch (e) {
    mostrarError(e.message);
    setBadge("error", "Error");
  }
}

// ── COMPARAR ──────────────────────────────────────────────────────────────────
async function ejecutarComparar() {
  if (!validarEntrada()) return;
  if (clientes.length > 10) {
    mostrarError("Comparación disponible para máximo 10 clientes.");
    return;
  }

  setBadge("running", "Comparando...");
  limpiarTodasRutas();

  try {
    const capacidad = vehiculos[0]?.capacidad || 50;
    const res = await llamarAPI("/comparar", { deposito, clientes, vehiculos, capacidad });

    // Dibujar ambas rutas
    res.greedy.rutas.forEach((r, i) => {
      dibujarRuta(r.ruta, "#3b82f6", "8,4", "greedy");
    });
    if (res.backtracking.mejorRuta) {
      dibujarRuta(res.backtracking.mejorRuta, "#22c55e", null, "backtracking");
    }

    mostrarResultadosComparacion(res);
    actualizarMetricas("greedy", res.greedy);
    actualizarMetricas("backtracking", res.backtracking);
    setBadge("done", `Ganó: ${res.comparacion.mejorAlgoritmo}`);
  } catch (e) {
    mostrarError(e.message);
    setBadge("error", "Error");
  }
}

// ── Árbol de exploración ──────────────────────────────────────────────────────
function renderizarArbol(pasos) {
  const log = document.getElementById("tree-log");
  log.innerHTML = "";

  const MAX_PASOS = 200; // no saturar el DOM
  const muestra = pasos.slice(0, MAX_PASOS);

  muestra.forEach((paso) => {
    const div = document.createElement("div");
    const indent = "  ".repeat((paso.profundidad || 0));

    if (paso.tipo === "visita") {
      div.className = "log-visita";
      div.textContent = `${indent}→ Cliente ${paso.clienteId} (dist: ${paso.distanciaActual}, cap: ${paso.capacidadUsada})`;
    } else if (paso.tipo === "backtrack") {
      div.className = "log-backtrack";
      div.textContent = `${indent}↩ Backtrack desde ${paso.clienteId}`;
    } else if (paso.tipo.startsWith("poda")) {
      div.className = "log-poda";
      div.textContent = `${indent}✂ PODA [${paso.tipo === "poda_capacidad" ? "CAP" : "DIST"}] → ${paso.razon}`;
    } else if (paso.tipo === "nueva_mejor") {
      div.className = "log-mejor";
      div.textContent = `★ NUEVA MEJOR RUTA: dist=${paso.distancia} | [${paso.ruta.join("→")}]`;
    }

    log.appendChild(div);
  });

  if (pasos.length > MAX_PASOS) {
    const div = document.createElement("div");
    div.style.color = "#6b7280";
    div.textContent = `... y ${pasos.length - MAX_PASOS} pasos más (omitidos)`;
    log.appendChild(div);
  }
}

// ── Mostrar resultados ────────────────────────────────────────────────────────
function mostrarResultadosGreedy(res) {
  const cont = document.getElementById("results-content");
  document.getElementById("results-empty").classList.add("hidden");
  cont.classList.remove("hidden");

  cont.innerHTML = `
    <div class="result-block">
      <h4>⚡ Resultado Voraz</h4>
      <div class="result-row"><span>Distancia total</span><span class="val">${res.distanciaTotal.toFixed(4)}</span></div>
      <div class="result-row"><span>Tiempo</span><span class="val">${res.tiempoMs} ms</span></div>
      <div class="result-row"><span>Complejidad</span><span class="val">${res.complejidad}</span></div>
      <div class="result-row"><span>Sin atender</span><span class="val ${res.clientesNoAtendidos.length > 0 ? "val-bad" : "val-good"}">${res.clientesNoAtendidos.length}</span></div>
    </div>
    ${res.rutas.map((r, i) => `
      <div class="result-block">
        <h4 style="color:${COLORES_RUTAS[i % COLORES_RUTAS.length]}">🚚 Vehículo ${r.vehiculoId}</h4>
        <div class="result-row"><span>Clientes</span><span class="val">${r.clientesAtendidos}</span></div>
        <div class="result-row"><span>Distancia</span><span class="val">${r.distancia.toFixed(4)}</span></div>
      </div>
    `).join("")}
  `;
}

function mostrarResultadosBacktracking(res) {
  const cont = document.getElementById("results-content");
  document.getElementById("results-empty").classList.add("hidden");
  cont.classList.remove("hidden");

  cont.innerHTML += `
    <div class="result-block">
      <h4>🔍 Resultado Backtracking</h4>
      <div class="result-row"><span>Distancia óptima</span><span class="val-good">${res.mejorDistancia?.toFixed(4) ?? "N/A"}</span></div>
      <div class="result-row"><span>Tiempo</span><span class="val">${res.tiempoMs} ms</span></div>
      <div class="result-row"><span>Estados explorados</span><span class="val">${res.estadosExplorados}</span></div>
      <div class="result-row"><span>Podas realizadas</span><span class="val-good">${res.estadosPodados}</span></div>
      <div class="result-row"><span>% Podado</span><span class="val-good">${res.porcentajePodado}%</span></div>
      ${res.tiempoAgotado ? `<div class="result-row"><span>⚠ Tiempo agotado</span><span class="val-bad">Solución parcial</span></div>` : ""}
    </div>
  `;
}

function mostrarResultadosDP(res) {
  const cont = document.getElementById("results-content");
  document.getElementById("results-empty").classList.add("hidden");
  cont.classList.remove("hidden");

  cont.innerHTML = res.asignaciones.map((a) => `
    <div class="result-block">
      <h4>🧮 DP — Vehículo ${a.vehiculoId}</h4>
      <div class="result-row"><span>Prioridad total</span><span class="val-good">${a.prioridadTotal}</span></div>
      <div class="result-row"><span>Capacidad usada</span><span class="val">${a.capacidadUsada}/${a.capacidadTotal} kg (${a.eficiencia}%)</span></div>
      <div class="result-row"><span>Clientes asignados</span><span class="val">${a.seleccionados.map(c => c.nombre).join(", ") || "—"}</span></div>
      <div class="result-row"><span>Complejidad</span><span class="val">${a.complejidad}</span></div>
    </div>
  `).join("") + (res.clientesSinAsignar.length > 0 ? `
    <div class="result-block">
      <div class="result-row"><span>Sin asignar</span><span class="val-bad">${res.clientesSinAsignar.map(c => c.nombre).join(", ")}</span></div>
    </div>
  ` : "");
}

function mostrarResultadosComparacion(res) {
  const c = res.comparacion;
  const cont = document.getElementById("results-content");
  document.getElementById("results-empty").classList.add("hidden");
  cont.classList.remove("hidden");

  cont.innerHTML = `
    <div class="result-block">
      <h4>⚖️ Comparación</h4>
      <div class="result-row"><span>🏆 Mejor algoritmo</span><span class="val-good">${c.mejorAlgoritmo.toUpperCase()}</span></div>
      <div class="result-row"><span>Dist. Voraz</span><span style="color:#3b82f6">${Number(c.distanciaGreedy).toFixed(4)}</span></div>
      <div class="result-row"><span>Dist. Backtracking</span><span style="color:#22c55e">${c.distanciaBacktracking ? Number(c.distanciaBacktracking).toFixed(4) : "N/A"}</span></div>
      <div class="result-row"><span>Ahorro en dist.</span><span class="val-good">${c.ahorroDistancia}</span></div>
      <div class="result-row"><span>Tiempo Voraz</span><span class="val">${c.tiempoGreedy} ms</span></div>
      <div class="result-row"><span>Tiempo BT</span><span class="val">${c.tiempoBacktracking} ms</span></div>
    </div>
  `;
}

// ── Métricas ──────────────────────────────────────────────────────────────────
function actualizarMetricas(tipo, res) {
  if (tipo === "greedy") {
    document.getElementById("m-dist-g").textContent = res.distanciaTotal?.toFixed(3) ?? "—";
    document.getElementById("m-time-g").textContent = res.tiempoMs ?? "—";
    document.getElementById("m-states-g").textContent = "O(n²)";
    document.getElementById("m-prune-g").textContent = "N/A";
  } else {
    document.getElementById("m-dist-b").textContent = res.mejorDistancia?.toFixed(3) ?? "—";
    document.getElementById("m-time-b").textContent = res.tiempoMs ?? "—";
    document.getElementById("m-states-b").textContent = res.estadosExplorados ?? "—";
    document.getElementById("m-prune-b").textContent = res.estadosPodados ?? "—";
  }
}

// ── Comunicación con API ──────────────────────────────────────────────────────
async function llamarAPI(endpoint, datos) {
  const res = await fetch(`${API}${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(datos),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || "Error en la API");
  return json;
}

// ── Demo ──────────────────────────────────────────────────────────────────────
async function cargarDemo() {
  try {
    const res = await fetch(`${API}/demo`);
    const demo = await res.json();

    limpiarTodo();

    deposito = demo.deposito;
    colocarDeposito({ lat: deposito.lat, lng: deposito.lng });

    demo.clientes.forEach((c) => {
      clientes.push(c);
      agregarMarcadorCliente(c);
    });

    vehiculos = demo.vehiculos;
    renderizarListaClientes();
    renderizarVehiculos();
    map.setView([deposito.lat, deposito.lng], 12);

    setBadge("done", "Demo cargado");
  } catch {
    // Si no hay backend corriendo, cargar datos localmente
    cargarDemoLocal();
  }
}

function cargarDemoLocal() {
  limpiarTodo();

  deposito = { id: "deposito", nombre: "Depósito Central", lat: 6.2442, lng: -75.5812 };
  colocarDeposito({ lat: deposito.lat, lng: deposito.lng });

  const clientesDemo = [
    { id: "c1", nombre: "El Poblado",  lat: 6.2087, lng: -75.5662, demanda: 10, prioridad: 3 },
    { id: "c2", nombre: "Laureles",    lat: 6.2446, lng: -75.5950, demanda: 15, prioridad: 2 },
    { id: "c3", nombre: "Belén",       lat: 6.2268, lng: -75.5882, demanda: 8,  prioridad: 1 },
    { id: "c4", nombre: "Envigado",    lat: 6.1751, lng: -75.5942, demanda: 20, prioridad: 3 },
    { id: "c5", nombre: "Itagüí",      lat: 6.1845, lng: -75.5996, demanda: 12, prioridad: 2 },
    { id: "c6", nombre: "Sabaneta",    lat: 6.1511, lng: -75.6168, demanda: 9,  prioridad: 1 },
    { id: "c7", nombre: "Bello",       lat: 6.3393, lng: -75.5578, demanda: 18, prioridad: 2 },
  ];

  clientesDemo.forEach((c) => {
    clientes.push(c);
    agregarMarcadorCliente(c);
  });

  vehiculos = [
    { id: "v1", nombre: "Camión A", capacidad: 50 },
    { id: "v2", nombre: "Camión B", capacidad: 40 },
  ];

  renderizarListaClientes();
  renderizarVehiculos();
  map.setView([deposito.lat, deposito.lng], 12);
  setBadge("done", "Demo local cargado");

  // Ejecutar greedy automáticamente para mostrar algo visual
  setTimeout(ejecutarGreedy, 500);
}

// ── Limpiar ───────────────────────────────────────────────────────────────────
function limpiarTodo() {
  // Limpiar mapa
  if (capaDeposito) { map.removeLayer(capaDeposito); capaDeposito = null; }
  Object.values(capasClientes).forEach((m) => map.removeLayer(m));
  Object.keys(capasClientes).forEach((k) => delete capasClientes[k]);
  limpiarTodasRutas();

  // Limpiar estado
  deposito = null;
  clientes = [];
  vehiculos = [
    { id: "v1", nombre: "Vehículo 1", capacidad: 50 },
    { id: "v2", nombre: "Vehículo 2", capacidad: 40 },
  ];

  renderizarListaClientes();
  renderizarVehiculos();

  document.getElementById("results-content").classList.add("hidden");
  document.getElementById("results-empty").classList.remove("hidden");
  document.getElementById("tree-log").innerHTML = '<span class="log-empty">Ejecuta Backtracking para ver la exploración</span>';

  ["m-dist-g","m-dist-b","m-time-g","m-time-b","m-states-g","m-states-b","m-prune-g","m-prune-b"]
    .forEach(id => document.getElementById(id).textContent = "—");

  setBadge("idle", "Listo");
}

// ── Validación ────────────────────────────────────────────────────────────────
function validarEntrada() {
  if (!deposito) {
    mostrarError("Primero coloca un depósito en el mapa (🏭)");
    return false;
  }
  if (clientes.length === 0) {
    mostrarError("Agrega al menos un cliente al mapa");
    return false;
  }
  if (vehiculos.length === 0) {
    mostrarError("Agrega al menos un vehículo");
    return false;
  }
  return true;
}

function mostrarError(msg) {
  const cont = document.getElementById("results-content");
  document.getElementById("results-empty").classList.add("hidden");
  cont.classList.remove("hidden");
  cont.innerHTML = `<div class="result-block" style="border-color:#ef4444">
    <div style="color:#ef4444; font-size:12px">⚠ ${msg}</div>
  </div>`;
}

// ── Badge ─────────────────────────────────────────────────────────────────────
function setBadge(tipo, texto) {
  const b = document.getElementById("status-badge");
  b.className = `badge badge-${tipo}`;
  b.textContent = texto;
}

// ── Init ──────────────────────────────────────────────────────────────────────
renderizarVehiculos();
cargarDemoLocal(); // carga el ejemplo automáticamente al abrir
