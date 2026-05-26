/**
 * app.js — CityRoute UI Controller
 * Handles map (Leaflet + OSM), geocoding (Nominatim),
 * route drawing, and UI state management.
 */

"use strict";

/* ═══════════════════════════════════════════════
   APP STATE
   ═══════════════════════════════════════════════ */
const App = {
  empresa: new EmpresaLogistica("CityRoute Logistics"),
  map: null,
  markers: { depot: null, orders: [], routes: [] },
  currentPanel: "pedidos",
};

/* ═══════════════════════════════════════════════
   TOAST
   ═══════════════════════════════════════════════ */
function showToast(msg, type = "info", duration = 3000) {
  const toast = document.getElementById("toast");
  toast.textContent = msg;
  toast.className = `toast show ${type}`;
  setTimeout(() => {
    toast.className = "toast";
  }, duration);
}

/* ═══════════════════════════════════════════════
   STATUS
   ═══════════════════════════════════════════════ */
function setStatus(text) {
  document.getElementById("statusText").textContent = text;
}

/* ═══════════════════════════════════════════════
   MAP INIT
   ═══════════════════════════════════════════════ */
function initMap() {
  App.map = L.map("map", {
    center: [6.2442, -75.5812],
    zoom: 13,
    zoomControl: true,
  });

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "© OpenStreetMap contributors",
    maxZoom: 19,
  }).addTo(App.map);

  // Depot marker
  placeDepotMarker(6.2442, -75.5812);

  // Click on map to add order
  App.map.on("click", (e) => {
    const { lat, lng } = e.latlng;
    document.getElementById("inputLat").value = lat.toFixed(5);
    document.getElementById("inputLng").value = lng.toFixed(5);
    document.getElementById("inputDireccion").value =
      `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    showCoordRow(true);
    showToast("Coordenadas cargadas. Completa el formulario.", "info");
  });
}

function placeDepotMarker(lat, lng) {
  if (App.markers.depot) App.markers.depot.remove();
  const icon = L.divIcon({
    className: "",
    html: '<div class="marker-depot"></div>',
    iconSize: [32, 32],
    iconAnchor: [16, 32],
  });
  App.markers.depot = L.marker([lat, lng], { icon })
    .addTo(App.map)
    .bindPopup("<b>⬡ Depósito</b><br>Punto de origen");
}

function placeOrderMarker(pedido) {
  const icon = L.divIcon({
    className: "",
    html: `<div class="marker-order">${pedido.id}</div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
  const marker = L.marker([pedido.lat, pedido.lng], { icon }).addTo(App.map)
    .bindPopup(`
      <b>Pedido #${pedido.id}</b><br>
      📍 ${pedido.direccion}<br>
      ⚖️ ${pedido.peso} kg | 📦 ${pedido.volumen} m³<br>
      🏷️ Prioridad: ${pedido.prioridad}
    `);
  App.markers.orders.push({ id: pedido.id, marker });
}

function removeOrderMarker(id) {
  const idx = App.markers.orders.findIndex((m) => m.id === id);
  if (idx !== -1) {
    App.markers.orders[idx].marker.remove();
    App.markers.orders.splice(idx, 1);
  }
}

function clearRouteLines() {
  App.markers.routes.forEach((l) => l.remove());
  App.markers.routes = [];
}

function drawRoute(ruta, colorOverride = null) {
  const colors = {
    backtracking: "#f5a623",
    voraz: "#3b82f6",
    ambos: "#f5a623",
  };
  const color = colorOverride || colors[ruta.algoritmo] || "#f5a623";
  const latlngs = ruta.puntos.map((p) => [p.lat, p.lng]);

  const line = L.polyline(latlngs, {
    color: "#7c3aed",
    weight: 6,
    opacity: 0.95,
    dashArray: ruta.algoritmo === "voraz" ? "8,4" : null,
  }).addTo(App.map);

  // Arrows via decorators fallback (simple circles at midpoints)
  const mid = Math.floor(latlngs.length / 2);
  if (latlngs[mid]) {
    L.circleMarker(latlngs[mid], {
      radius: 5,
      color,
      fillColor: color,
      fillOpacity: 1,
      weight: 1,
    }).addTo(App.map);
    App.markers.routes.push(line);
  }

  App.markers.routes.push(line);
  App.map.fitBounds(line.getBounds(), { padding: [40, 40] });
}

/* ═══════════════════════════════════════════════
   GEOCODING (Nominatim)
   ═══════════════════════════════════════════════ */
async function geocode(query) {
  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1`;
  const res = await fetch(url, { headers: { "Accept-Language": "es" } });
  const data = await res.json();
  if (data.length === 0) throw new Error("Dirección no encontrada");
  return {
    lat: parseFloat(data[0].lat),
    lng: parseFloat(data[0].lon),
    display: data[0].display_name,
  };
}

/* ═══════════════════════════════════════════════
   OPENROUTESERVICE — get real road geometry
   Falls back to straight lines if no API key
   ═══════════════════════════════════════════════ */
const ORS_API_KEY = ""; // Set your OpenRouteService key here if available

async function getORSRoute(points) {
  if (!ORS_API_KEY || points.length < 2) return null;
  try {
    const coords = points.map((p) => [p.lng, p.lat]);
    const res = await fetch(
      "https://api.openrouteservice.org/v2/directions/driving-car/geojson",
      {
        method: "POST",
        headers: {
          Authorization: ORS_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ coordinates: coords }),
      },
    );
    if (!res.ok) return null;
    const data = await res.json();
    const coords2 = data.features[0].geometry.coordinates;
    return coords2.map(([lng, lat]) => ({ lat, lng }));
  } catch {
    return null;
  }
}

/* ═══════════════════════════════════════════════
   UI HELPERS
   ═══════════════════════════════════════════════ */
function showCoordRow(show) {
  document.getElementById("coordsRow").style.display = show ? "flex" : "none";
}

function updateCounters() {
  document.getElementById("counterPedidos").textContent =
    `${App.empresa.pedidos.length} pedido${App.empresa.pedidos.length !== 1 ? "s" : ""}`;
  document.getElementById("counterVehiculos").textContent =
    `${App.empresa.vehiculos.length} vehículo${App.empresa.vehiculos.length !== 1 ? "s" : ""}`;
}

function renderPedidosList() {
  const list = document.getElementById("pedidosList");
  const actions = document.getElementById("pedidoActions");

  if (App.empresa.pedidos.length === 0) {
    list.innerHTML = '<div class="empty-state">Sin pedidos registrados</div>';
    actions.style.display = "none";
    return;
  }

  actions.style.display = "flex";
  list.innerHTML = App.empresa.pedidos
    .map(
      (p) => `
    <div class="pedido-item" id="pitem-${p.id}">
      <span class="pedido-num">#${p.id}</span>
      <div class="pedido-info">
        <div class="pedido-addr" title="${p.direccion}">${p.direccion}</div>
        <div class="pedido-meta">${p.peso}kg · ${p.volumen}m³ · (${p.lat.toFixed(3)}, ${p.lng.toFixed(3)})</div>
      </div>
      <span class="pedido-badge badge-${p.prioridad}">${p.prioridad}</span>
      <button class="pedido-del" data-id="${p.id}" title="Eliminar">✕</button>
    </div>
  `,
    )
    .join("");

  list.querySelectorAll(".pedido-del").forEach((btn) => {
    btn.addEventListener("click", () =>
      eliminarPedido(parseInt(btn.dataset.id)),
    );
  });
}

function renderVehiculos() {
  const grid = document.getElementById("vehiculosGrid");
  if (App.empresa.vehiculos.length === 0) {
    grid.innerHTML = '<div class="empty-state">Sin vehículos en flota</div>';
    return;
  }
  grid.innerHTML = App.empresa.vehiculos
    .map(
      (v) => `
    <div class="vehiculo-card disponible">
      <span class="vehiculo-icon">${v.icon}</span>
      <div class="vehiculo-info">
        <div class="vehiculo-name">${v.tipo} #${v.id}</div>
        <div class="vehiculo-specs">
          ⚖️ ${v.capPeso}kg · 📦 ${v.capVolumen}m³<br>
          ⛽ ${v.consumo}L/100km · 🚗 ${v.speed}km/h
        </div>
      </div>
      <button class="vehiculo-del" data-id="${v.id}" title="Eliminar">✕</button>
    </div>
  `,
    )
    .join("");

  grid.querySelectorAll(".vehiculo-del").forEach((btn) => {
    btn.addEventListener("click", () => {
      App.empresa.eliminarVehiculo(parseInt(btn.dataset.id));
      renderVehiculos();
      updateCounters();
      showToast("Vehículo eliminado", "info");
    });
  });
}

function renderResultados(rutas) {
  const container = document.getElementById("resultadoRutas");
  if (rutas.length === 0) {
    container.innerHTML = '<div class="empty-state">Sin rutas generadas</div>';
    return;
  }

  container.innerHTML = rutas
    .map((r, i) => {
      const stopNames = r.puntos
        .map((_, j) =>
          j === 0 || j === r.puntos.length - 1
            ? `<span class="stop-depot">Dep.</span>`
            : `<span class="stop-client">C${r.pedidos[j - 1]?.id || j}</span>`,
        )
        .join('<span class="ruta-stop-arrow">→</span>');

      const algoLabel =
        r.algoritmo === "backtracking"
          ? "BT"
          : r.algoritmo === "voraz"
            ? "Voraz"
            : r.algoritmo;
      const badgeClass =
        r.algoritmo === "backtracking" ? "badge-bt" : "badge-gr";

      return `
      <div class="ruta-card">
        <div class="ruta-card-header">
          <span class="ruta-title">${r.vehiculo.icon} Ruta ${i + 1} — ${r.vehiculo.tipo}</span>
          <span class="ruta-badge-algo ${badgeClass}">${algoLabel}</span>
        </div>
        <div class="ruta-stops">${stopNames}</div>
        <div class="ruta-metrics">
          <span class="ruta-metric">📏 <strong>${r.distKm.toFixed(2)} km</strong></span>
          <span class="ruta-metric">⏱️ <strong>${Math.round(r.timeMin)} min</strong></span>
          <span class="ruta-metric">⛽ <strong>${r.fuelL.toFixed(2)} L</strong></span>
          <span class="ruta-metric">📦 <strong>${r.pedidos.length} pedidos</strong></span>
        </div>
        ${
          r.btData && r.greedyData
            ? `
        <div class="ruta-metrics" style="margin-top:6px; padding-top:6px; border-top:1px solid var(--border)">
          <span class="ruta-metric">BT: <strong>${r.btData.cost.toFixed(2)}km</strong></span>
          <span class="ruta-metric">Voraz: <strong>${r.greedyData.cost.toFixed(2)}km</strong></span>
          <span class="ruta-metric" style="color:var(--green)">
            Mejora: <strong>${((1 - r.btData.cost / r.greedyData.cost) * 100).toFixed(1)}%</strong>
          </span>
        </div>`
            : ""
        }
        <button class="show-route-btn" data-route="${i}">👁 Ver en mapa</button>
      </div>
    `;
    })
    .join("");

  container.querySelectorAll(".show-route-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.route);
      clearRouteLines();
      drawRoute(rutas[idx]);
      showToast(`Mostrando Ruta ${idx + 1}`, "success");
    });
  });
}

function renderStats(stats) {
  if (!stats) return;
  document.getElementById("statDistancia").textContent =
    `${stats.distTotal.toFixed(1)} km`;
  document.getElementById("statTiempo").textContent =
    `${Math.round(stats.timeTotal)} min`;
  document.getElementById("statCombustible").textContent =
    `${stats.fuelTotal.toFixed(1)} L`;
  document.getElementById("statViajes").textContent = stats.viajes;
  document.getElementById("statCosto").textContent =
    `$${Math.round(stats.costoTotal).toLocaleString("es-CO")}`;
  document.getElementById("statAhorro").textContent =
    `${stats.ahorroDist.toFixed(1)} km`;

  if (stats.comparison) {
    const panel = document.getElementById("comparisonPanel");
    const table = document.getElementById("comparisonTable");
    panel.style.display = "block";
    const btBetter = stats.comparison.btCost <= stats.comparison.greedyCost;
    table.innerHTML = `
      <div class="ct-row header"><span>Métrica</span><span>Backtracking</span><span>Voraz</span></div>
      <div class="ct-row">
        <span>Distancia</span>
        <span class="${btBetter ? "ct-winner" : ""}">${stats.comparison.btCost.toFixed(2)} km</span>
        <span class="${!btBetter ? "ct-winner" : ""}">${stats.comparison.greedyCost.toFixed(2)} km</span>
      </div>
      <div class="ct-row">
        <span>Iteraciones</span>
        <span>${stats.comparison.btIterations?.toLocaleString() || "—"}</span>
        <span>1 (greedy)</span>
      </div>
      <div class="ct-row">
        <span>Calidad</span>
        <span>${btBetter ? "✅ Óptimo" : "—"}</span>
        <span>${!btBetter ? "✅ Mejor" : "Aproximado"}</span>
      </div>
    `;
  }
}

function renderLog(log) {
  const content = document.getElementById("logContent");
  if (log.length === 0) {
    content.innerHTML = '<span class="log-empty">Sin log disponible.</span>';
    return;
  }
  content.innerHTML = log
    .map((line) => {
      let cls = "log-line";
      if (line.startsWith("[BT]")) cls += " warn";
      else if (line.startsWith("[Knapsack]") || line.startsWith("[D&C]"))
        cls += " info";
      else if (line.includes("completada") || line.includes("creadas"))
        cls += " success";
      else if (
        line.startsWith("[CVRP]") ||
        line.startsWith("[EmpresaLogistica]")
      )
        cls += " section";
      return `<div class="${cls}">${line}</div>`;
    })
    .join("");
  content.scrollTop = content.scrollHeight;
}

/* ═══════════════════════════════════════════════
   PROGRESS BAR
   ═══════════════════════════════════════════════ */
function showProgress(visible, pct = 0, label = "") {
  const bar = document.getElementById("progressBar");
  bar.style.display = visible ? "block" : "none";
  document.getElementById("progressFill").style.width = `${pct}%`;
  document.getElementById("progressLabel").textContent = label;
}

async function animateProgress(steps) {
  for (const [pct, label] of steps) {
    showProgress(true, pct, label);
    await new Promise((r) => setTimeout(r, 120));
  }
}

/* ═══════════════════════════════════════════════
   ACTIONS
   ═══════════════════════════════════════════════ */
async function agregarPedido() {
  const direccion = document.getElementById("inputDireccion").value.trim();
  const peso = parseFloat(document.getElementById("inputPeso").value);
  const volumen = parseFloat(document.getElementById("inputVolumen").value);
  const prioridad =
    document.querySelector('input[name="prioridad"]:checked')?.value || "media";
  let lat = parseFloat(document.getElementById("inputLat").value);
  let lng = parseFloat(document.getElementById("inputLng").value);

  if (!peso || !volumen || peso <= 0 || volumen <= 0) {
    showToast("Peso y volumen son requeridos y deben ser > 0", "error");
    return;
  }

  // Try to geocode if no coords
  if (!lat || !lng) {
    if (!direccion) {
      showToast("Ingresa una dirección o coordenadas", "error");
      return;
    }
    setStatus("Geocodificando...");
    try {
      const geo = await geocode(direccion);
      lat = geo.lat;
      lng = geo.lng;
      showToast(`📍 ${geo.display.substring(0, 60)}...`, "success");
    } catch {
      showToast(
        "No se pudo geocodificar la dirección. Ingresa coordenadas manualmente.",
        "error",
      );
      setStatus("Sistema listo");
      return;
    }
    setStatus("Sistema listo");
  }

  try {
    const pedido = App.empresa.agregarPedido({
      direccion,
      lat,
      lng,
      peso,
      volumen,
      prioridad,
    });
    placeOrderMarker(pedido);
    App.map.panTo([lat, lng]);
    renderPedidosList();
    updateCounters();
    showToast(`Pedido #${pedido.id} agregado`, "success");

    // Reset form
    document.getElementById("inputDireccion").value = "";
    document.getElementById("inputLat").value = "";
    document.getElementById("inputLng").value = "";
    document.getElementById("inputPeso").value = "";
    document.getElementById("inputVolumen").value = "";
    showCoordRow(false);
  } catch (e) {
    showToast(e.message, "error");
  }
}

function eliminarPedido(id) {
  App.empresa.eliminarPedido(id);
  removeOrderMarker(id);
  renderPedidosList();
  updateCounters();
  showToast(`Pedido #${id} eliminado`, "info");
}

function limpiarPedidos() {
  App.empresa.limpiarPedidos();
  App.markers.orders.forEach((m) => m.marker.remove());
  App.markers.orders = [];
  clearRouteLines();
  renderPedidosList();
  updateCounters();
  document.getElementById("resultadoRutas").innerHTML = "";
  showToast("Pedidos eliminados", "info");
}

function cargarDemo() {
  const demoPedidos = [
    {
      direccion: "Centro Medellín",
      lat: 6.2518,
      lng: -75.5636,
      peso: 12,
      volumen: 0.3,
      prioridad: "alta",
    },
    {
      direccion: "El Poblado",
      lat: 6.2076,
      lng: -75.57,
      peso: 25,
      volumen: 0.8,
      prioridad: "media",
    },
    {
      direccion: "Laureles",
      lat: 6.2444,
      lng: -75.594,
      peso: 8,
      volumen: 0.2,
      prioridad: "baja",
    },
    {
      direccion: "Envigado",
      lat: 6.1752,
      lng: -75.5913,
      peso: 35,
      volumen: 1.2,
      prioridad: "alta",
    },
    {
      direccion: "Bello",
      lat: 6.3359,
      lng: -75.5587,
      peso: 15,
      volumen: 0.5,
      prioridad: "media",
    },
    {
      direccion: "Itagüí",
      lat: 6.1844,
      lng: -75.5997,
      peso: 20,
      volumen: 0.6,
      prioridad: "media",
    },
    {
      direccion: "Sabaneta",
      lat: 6.1513,
      lng: -75.6164,
      peso: 5,
      volumen: 0.1,
      prioridad: "baja",
    },
  ];

  limpiarPedidos();
  demoPedidos.forEach((d) => {
    const pedido = App.empresa.agregarPedido(d);
    placeOrderMarker(pedido);
  });

  App.map.setView([6.2442, -75.5812], 12);
  renderPedidosList();
  updateCounters();
  showToast("7 pedidos de demo cargados", "success");
}

async function optimizar() {
  if (App.empresa.pedidos.length === 0) {
    showToast("Agrega pedidos primero", "error");
    return;
  }
  if (App.empresa.vehiculos.length === 0) {
    showToast("Agrega vehículos primero", "error");
    return;
  }

  const algoritmo =
    document.querySelector('input[name="algoritmo"]:checked')?.value ||
    "backtracking";
  const depositoLat = parseFloat(document.getElementById("depositoLat").value);
  const depositoLng = parseFloat(document.getElementById("depositoLng").value);
  const precioCombustible =
    parseFloat(document.getElementById("inputPrecioCombustible").value) || 5800;

  if (!isNaN(depositoLat) && !isNaN(depositoLng)) {
    App.empresa.setDeposito(depositoLat, depositoLng);
    placeDepotMarker(depositoLat, depositoLng);
  }
  App.empresa.precioCombustible = precioCombustible;

  document.getElementById("btnOptimizar").disabled = true;
  clearRouteLines();

  await animateProgress([
    [15, "Construyendo matriz de distancias..."],
    [30, "Ejecutando Dijkstra..."],
    [45, "Calculando MST con Kruskal..."],
    [60, "Asignando pedidos (Knapsack DP)..."],
    [
      80,
      algoritmo === "backtracking"
        ? "Backtracking con poda..."
        : "Algoritmo Voraz...",
    ],
    [95, "Generando rutas..."],
  ]);

  try {
    // Run in setTimeout to allow UI to update
    await new Promise((resolve) =>
      setTimeout(async () => {
        const rutas = App.empresa.optimizar(algoritmo);
        showProgress(true, 100, "Completado");
        await new Promise((r) => setTimeout(r, 400));
        showProgress(false);

        // Draw all routes
        const colors = ["#f5a623", "#3b82f6", "#22c55e", "#a855f7", "#ef4444"];
        rutas.forEach((ruta, i) => drawRoute(ruta, colors[i % colors.length]));

        renderResultados(rutas);
        const stats = App.empresa.getStats();
        renderStats(stats);
        renderLog(App.empresa.log);

        // Switch to stats panel to show results
        showToast(
          `✅ ${rutas.length} ruta${rutas.length !== 1 ? "s" : ""} optimizada${rutas.length !== 1 ? "s" : ""}`,
          "success",
        );
        setStatus(`${rutas.length} rutas activas`);
        resolve();
      }, 50),
    );
  } catch (e) {
    showProgress(false);
    showToast(e.message, "error");
    setStatus("Error en optimización");
  }

  document.getElementById("btnOptimizar").disabled = false;
}

/* ═══════════════════════════════════════════════
   GEOCODE DEPOSIT
   ═══════════════════════════════════════════════ */
async function geocodeDeposito() {
  const q = document.getElementById("inputDepositoAddr").value.trim();
  if (!q) return;
  setStatus("Geocodificando depósito...");
  try {
    const geo = await geocode(q);
    document.getElementById("depositoLat").value = geo.lat.toFixed(5);
    document.getElementById("depositoLng").value = geo.lng.toFixed(5);
    placeDepotMarker(geo.lat, geo.lng);
    App.map.panTo([geo.lat, geo.lng]);
    showToast("Depósito actualizado", "success");
  } catch {
    showToast("No se encontró la dirección del depósito", "error");
  }
  setStatus("Sistema listo");
}

/* ═══════════════════════════════════════════════
   DEFAULT VEHICLES
   ═══════════════════════════════════════════════ */
function initDefaultVehiculos() {
  App.empresa.agregarVehiculo({
    tipo: "moto",
    capPeso: 30,
    capVolumen: 0.15,
    consumo: 3.0,
  });
  App.empresa.agregarVehiculo({
    tipo: "van",
    capPeso: 500,
    capVolumen: 5.0,
    consumo: 8.0,
  });
  App.empresa.agregarVehiculo({
    tipo: "camion",
    capPeso: 5000,
    capVolumen: 30.0,
    consumo: 25.0,
  });
  renderVehiculos();
  updateCounters();
}

/* ═══════════════════════════════════════════════
   EVENT LISTENERS
   ═══════════════════════════════════════════════ */
function bindEvents() {
  // Nav
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document
        .querySelectorAll(".nav-btn")
        .forEach((b) => b.classList.remove("active"));
      document
        .querySelectorAll(".panel")
        .forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      const panelId = `panel-${btn.dataset.panel}`;
      document.getElementById(panelId)?.classList.add("active");
      App.currentPanel = btn.dataset.panel;
    });
  });

  // Pedidos
  document
    .getElementById("btnAgregarPedido")
    .addEventListener("click", agregarPedido);
  document.getElementById("inputDireccion").addEventListener("keydown", (e) => {
    if (e.key === "Enter") agregarPedido();
  });
  document.getElementById("btnGeocode").addEventListener("click", async () => {
    const q = document.getElementById("inputDireccion").value.trim();
    if (!q) return;
    setStatus("Geocodificando...");
    try {
      const geo = await geocode(q);
      document.getElementById("inputLat").value = geo.lat.toFixed(5);
      document.getElementById("inputLng").value = geo.lng.toFixed(5);
      showCoordRow(true);
      App.map.panTo([geo.lat, geo.lng]);
      showToast(`📍 Ubicación encontrada`, "success");
    } catch {
      showToast("No se encontró la dirección", "error");
    }
    setStatus("Sistema listo");
  });
  document.getElementById("btnToggleCoords").addEventListener("click", () => {
    const row = document.getElementById("coordsRow");
    const visible = row.style.display !== "none";
    showCoordRow(!visible);
    document.getElementById("btnToggleCoords").textContent = visible
      ? "Ingresar coordenadas manualmente"
      : "Ocultar coordenadas";
  });
  document
    .getElementById("btnLimpiarPedidos")
    .addEventListener("click", limpiarPedidos);
  document.getElementById("btnDemoData").addEventListener("click", cargarDemo);

  // Vehículos
  document
    .getElementById("btnAgregarVehiculo")
    .addEventListener("click", () => {
      const tipo = document.getElementById("selectTipoVehiculo").value;
      const capPeso = parseFloat(document.getElementById("vCapPeso").value);
      const capVol = parseFloat(document.getElementById("vCapVol").value);
      const consumo = parseFloat(document.getElementById("vConsumo").value);
      try {
        const v = App.empresa.agregarVehiculo({
          tipo,
          capPeso,
          capVolumen: capVol,
          consumo,
        });
        renderVehiculos();
        updateCounters();
        showToast(`${v.icon} ${v.tipo} #${v.id} agregado`, "success");
      } catch (e) {
        showToast(e.message, "error");
      }
    });

  // Rutas
  document.getElementById("btnOptimizar").addEventListener("click", optimizar);
  document
    .getElementById("btnGeocodeDeposito")
    .addEventListener("click", geocodeDeposito);

  // Map controls
  document.getElementById("btnCenterMap").addEventListener("click", () => {
    App.map.setView([App.empresa.deposito.lat, App.empresa.deposito.lng], 13);
  });
  document.getElementById("btnClearRoutes").addEventListener("click", () => {
    clearRouteLines();
    document.getElementById("resultadoRutas").innerHTML = "";
    showToast("Rutas limpiadas", "info");
  });
}

/* ═══════════════════════════════════════════════
   BOOT
   ═══════════════════════════════════════════════ */
document.addEventListener("DOMContentLoaded", () => {
  initMap();
  initDefaultVehiculos();
  bindEvents();
  renderPedidosList();
  setStatus("Sistema listo");
  showToast(
    "CityRoute iniciado — Haz clic en el mapa para agregar puntos",
    "info",
    4000,
  );
});
