# RouteForge — Sistema de Logística Inteligente CVRP

## Estructura del Proyecto

```
logistica_inteligente/
├── index.html      — Interfaz principal
├── styles.css      — Diseño dark industrial
├── algorithms.js   — Motor algorítmico
├── models.js       — Clases POO
└── app.js          — Controlador UI + Mapa
```

## Cómo usar

1. Abre `index.html` en un navegador moderno (Chrome, Firefox, Edge).
2. Haz clic en el mapa para seleccionar puntos de entrega o busca direcciones.
3. Configura los pedidos (peso, volumen, prioridad).
4. Revisa la flota en el panel **Flota** (hay 3 vehículos por defecto).
5. Ve al panel **Rutas**, elige el algoritmo y pulsa **Optimizar Rutas**.
6. Las rutas aparecen en el mapa y las estadísticas en el panel **Estadísticas**.

## Algoritmos Implementados

| Algoritmo | Archivo | Función | Complejidad |
|-----------|---------|---------|-------------|
| Dijkstra | algorithms.js | `dijkstra()` | O(V²) |
| Kruskal MST | algorithms.js | `kruskal()` | O(E log E) |
| Knapsack 2D DP | algorithms.js | `knapsack2D()` | O(n·W·V) |
| Backtracking+Poda | algorithms.js | `backtrackingCVRP()` | O(n!) con poda |
| Voraz Vecino Cercano | algorithms.js | `greedyNearestNeighbor()` | O(n²) |
| Divide y Vencerás | algorithms.js | `mergeSort()` | O(n log n) |

## Clases POO

### `Pedido`
- Atributos: `id`, `direccion`, `lat`, `lng`, `peso`, `volumen`, `prioridad`
- Métodos: `toPoint()`, `toString()`, getter `valor`

### `Vehiculo`
- Atributos: `tipo`, `capPeso`, `capVolumen`, `consumo`, `speed`
- Métodos: `canCarry()`, `calcFuel()`, `calcTime()`
- Defaults para moto/van/camión incluidos

### `Ruta`
- Atributos: `vehiculo`, `pedidos`, `puntos`, `distKm`, `algoritmo`
- Getters: `timeMin`, `fuelL`, `pesoTotal`, `volumenTotal`
- Método: `summary()`

### `EmpresaLogistica`
- Gestiona colecciones de `Pedido` y `Vehiculo`
- Método principal: `optimizar(algoritmo)` → llama a `solveCVRP()`
- Método: `getStats()` → estadísticas y comparación

## Flujo CVRP

```
Pedidos + Vehículos
        ↓
  mergeSort (D&C) — ordena espacialmente
        ↓
  buildDistMatrix — Haversine entre todos los puntos
        ↓
  dijkstra — distancias mínimas desde depósito
  kruskal — MST para cota inferior
        ↓
  knapsack2D — asigna pedidos a vehículo por viaje
        ↓
  backtrackingCVRP / greedyNearestNeighbor
        ↓
  Ruta óptima (o aproximada)
```

## Integración con APIs

- **OpenStreetMap + Leaflet.js** — Mapa interactivo
- **Nominatim** — Geocodificación de direcciones
- **OpenRouteService** — Rutas por calles reales (requiere API key)
  - Configura `ORS_API_KEY` en `app.js` para habilitar

## Notas Técnicas

- El backtracking es exacto pero solo factible para ≤ 9 clientes por ruta.
- Para más clientes, el sistema usa automáticamente el algoritmo voraz como fallback.
- El Knapsack 2D tiene fallback greedy cuando la tabla DP sería muy grande (>50K celdas).
- Las rutas se dibujan con polylines de Leaflet; las naranja son Backtracking, las azules son Voraz.
