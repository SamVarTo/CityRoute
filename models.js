/**
 * models.js — RouteForge POO Classes
 * Clases: Pedido, Vehiculo, Ruta, EmpresaLogistica
 */

"use strict";

/* ═══════════════════════════════════════════════
   CLASS: Pedido
   ═══════════════════════════════════════════════ */
class Pedido {
  static #counter = 0;

  constructor({ direccion, lat, lng, peso, volumen, prioridad = "media" }) {
    if (peso < 0 || volumen < 0)
      throw new Error("Peso y volumen deben ser positivos");
    if (!lat || !lng) throw new Error("Coordenadas requeridas");
    this.id = ++Pedido.#counter;
    this.direccion = direccion || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    this.lat = parseFloat(lat);
    this.lng = parseFloat(lng);
    this.peso = parseFloat(peso);
    this.volumen = parseFloat(volumen);
    this.prioridad = prioridad;
    this.createdAt = new Date();
    this.asignado = false;
  }

  get valor() {
    const priorityMap = { alta: 3, media: 2, baja: 1 };
    return (priorityMap[this.prioridad] || 1) * (this.peso + this.volumen * 10);
  }

  toPoint() {
    return { lat: this.lat, lng: this.lng };
  }

  toString() {
    return `Pedido#${this.id} [${this.prioridad}] ${this.direccion} | ${this.peso}kg / ${this.volumen}m³`;
  }

  static resetCounter() {
    Pedido.#counter = 0;
  }
}

/* ═══════════════════════════════════════════════
   CLASS: Vehiculo
   ═══════════════════════════════════════════════ */
class Vehiculo {
  static #DEFAULTS = {
    moto: {
      capPeso: 30,
      capVolumen: 0.15,
      consumo: 3.0,
      icon: "🏍️",
      speed: 35,
    },
    van: { capPeso: 500, capVolumen: 5.0, consumo: 8.0, icon: "🚐", speed: 45 },
    camion: {
      capPeso: 5000,
      capVolumen: 30.0,
      consumo: 25.0,
      icon: "🚚",
      speed: 40,
    },
  };
  static #counter = 0;

  constructor({ tipo, capPeso, capVolumen, consumo }) {
    if (!Vehiculo.#DEFAULTS[tipo])
      throw new Error(`Tipo de vehículo desconocido: ${tipo}`);
    const defaults = Vehiculo.#DEFAULTS[tipo];
    this.id = ++Vehiculo.#counter;
    this.tipo = tipo;
    this.capPeso = parseFloat(capPeso) || defaults.capPeso;
    this.capVolumen = parseFloat(capVolumen) || defaults.capVolumen;
    this.consumo = parseFloat(consumo) || defaults.consumo;
    this.icon = defaults.icon;
    this.speed = defaults.speed;
    this.disponible = true;
  }

  canCarry(peso, volumen) {
    return peso <= this.capPeso && volumen <= this.capVolumen;
  }

  calcFuel(distKm) {
    return distKm * (this.consumo / 100);
  }

  calcTime(distKm) {
    return (distKm / this.speed) * 60; // minutes
  }

  toString() {
    return `${this.icon} ${this.tipo.toUpperCase()} #${this.id} | ${this.capPeso}kg / ${this.capVolumen}m³`;
  }

  static getDefaults() {
    return { ...Vehiculo.#DEFAULTS };
  }
  static resetCounter() {
    Vehiculo.#counter = 0;
  }
}

/* ═══════════════════════════════════════════════
   CLASS: Ruta
   ═══════════════════════════════════════════════ */
class Ruta {
  constructor({
    vehiculo,
    pedidos,
    puntos,
    distKm,
    algoritmo = "voraz",
    btData = null,
    greedyData = null,
  }) {
    this.vehiculo = vehiculo;
    this.pedidos = pedidos;
    this.puntos = puntos; // [{lat, lng}, ...]
    this.distKm = distKm;
    this.algoritmo = algoritmo;
    this.btData = btData;
    this.greedyData = greedyData;
    this.calculadaEn = new Date();
    this._polylines = []; // leaflet layers
  }

  get timeMin() {
    return this.vehiculo.calcTime(this.distKm);
  }
  get fuelL() {
    return this.vehiculo.calcFuel(this.distKm);
  }

  get pesoTotal() {
    return this.pedidos.reduce((s, p) => s + p.peso, 0);
  }
  get volumenTotal() {
    return this.pedidos.reduce((s, p) => s + p.volumen, 0);
  }
  get cargaPesoRatio() {
    return this.pesoTotal / this.vehiculo.capPeso;
  }

  summary() {
    return {
      vehiculo: this.vehiculo.toString(),
      pedidos: this.pedidos.length,
      distancia: `${this.distKm.toFixed(2)} km`,
      tiempo: `${Math.round(this.timeMin)} min`,
      combustible: `${this.fuelL.toFixed(2)} L`,
      pesoTotal: `${this.pesoTotal.toFixed(1)} kg`,
      algoritmo: this.algoritmo,
    };
  }

  toString() {
    const stops = this.puntos
      .map((p, i) =>
        i === 0 || i === this.puntos.length - 1 ? "Depósito" : `C${i}`,
      )
      .join(" → ");
    return `Ruta [${this.vehiculo.tipo}] ${stops} | ${this.distKm.toFixed(2)}km`;
  }
}

/* ═══════════════════════════════════════════════
   CLASS: EmpresaLogistica
   ═══════════════════════════════════════════════ */
class EmpresaLogistica {
  constructor(nombre = "RouteForge Logistics") {
    this.nombre = nombre;
    this.pedidos = [];
    this.vehiculos = [];
    this.rutas = [];
    this.deposito = { lat: 6.2442, lng: -75.5812 }; // Medellín default
    this.precioCombustible = 5800; // COP/L
    this._log = [];
  }

  /* ── Pedidos ── */
  agregarPedido(data) {
    const p = new Pedido(data);
    this.pedidos.push(p);
    return p;
  }
  eliminarPedido(id) {
    this.pedidos = this.pedidos.filter((p) => p.id !== id);
  }
  limpiarPedidos() {
    this.pedidos = [];
    Pedido.resetCounter();
  }

  /* ── Vehículos ── */
  agregarVehiculo(data) {
    const v = new Vehiculo(data);
    this.vehiculos.push(v);
    return v;
  }
  eliminarVehiculo(id) {
    this.vehiculos = this.vehiculos.filter((v) => v.id !== id);
  }

  setDeposito(lat, lng) {
    this.deposito = { lat: parseFloat(lat), lng: parseFloat(lng) };
  }

  /* ── Optimización principal ── */
  optimizar(algoritmo = "backtracking") {
    this._log = [];
    if (this.pedidos.length === 0) throw new Error("Sin pedidos");
    if (this.vehiculos.length === 0) throw new Error("Sin vehículos");

    this._log.push(`[EmpresaLogistica] Iniciando optimización: ${algoritmo}`);
    this._log.push(
      `[EmpresaLogistica] Depósito: ${this.deposito.lat.toFixed(4)}, ${this.deposito.lng.toFixed(4)}`,
    );

    const rawResults = solveCVRP({
      depot: this.deposito,
      orders: this.pedidos,
      vehicles: this.vehiculos,
      algorithm: algoritmo,
      log: this._log,
    });

    this.rutas = rawResults.map(
      (r) =>
        new Ruta({
          vehiculo: r.vehicle,
          pedidos: r.selectedOrders,
          puntos: r.routePoints,
          distKm: r.distKm,
          algoritmo: algoritmo === "ambos" ? "backtracking" : algoritmo,
          btData: r.btResult,
          greedyData: r.greedyResult,
        }),
    );

    this._log.push(`[EmpresaLogistica] ${this.rutas.length} rutas creadas`);
    return this.rutas;
  }

  /* ── Estadísticas globales ── */
  getStats(precioCombustible = this.precioCombustible) {
    if (this.rutas.length === 0) return null;
    const distTotal = this.rutas.reduce((s, r) => s + r.distKm, 0);
    const timeTotal = this.rutas.reduce((s, r) => s + r.timeMin, 0);
    const fuelTotal = this.rutas.reduce((s, r) => s + r.fuelL, 0);
    const costoTotal = fuelTotal * precioCombustible;

    // Naive: all vehicles go to each client individually
    const naiveDist = this.pedidos.reduce(
      (s, p) => s + 2 * haversine(this.deposito, p.toPoint()),
      0,
    );
    const naiveFuel = (naiveDist * (this.vehiculos[0]?.consumo || 8)) / 100;
    const ahorroDist = naiveDist - distTotal;
    const ahorroFuel = naiveFuel - fuelTotal;
    const ahorroMoney = ahorroFuel * precioCombustible;

    // Comparison data for 'ambos' mode
    let comparison = null;
    const rutaConComparacion = this.rutas.find((r) => r.btData && r.greedyData);
    if (rutaConComparacion) {
      comparison = {
        btCost: rutaConComparacion.btData.cost,
        greedyCost: rutaConComparacion.greedyData.cost,
        btIterations: rutaConComparacion.btData.iterations,
      };
    }

    return {
      distTotal,
      timeTotal,
      fuelTotal,
      costoTotal,
      viajes: this.rutas.length,
      pedidosAsignados: this.rutas.reduce((s, r) => s + r.pedidos.length, 0),
      ahorroDist,
      ahorroFuel,
      ahorroMoney,
      naiveDist,
      comparison,
    };
  }

  get log() {
    return [...this._log];
  }
}
