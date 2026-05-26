# 🚚 OptiRuta — Sistema de Optimización de Rutas

Sistema visual de optimización logística con algoritmos: **Voraz, Backtracking, Programación Dinámica y Divide & Vencerás**.

---

## 📁 Estructura

```
optiruta/
├── frontend/
│   ├── index.html     → Interfaz principal con mapa Leaflet
│   ├── style.css      → Estilos (tema oscuro)
│   └── app.js         → Lógica del mapa, llamadas a la API, visualización
│
└── backend/
    ├── server.js      → Servidor Express + endpoints REST
    ├── package.json
    └── algorithms/
        ├── greedy.js        → Algoritmo Voraz O(n²)
        ├── backtracking.js  → Backtracking con poda O(n!)
        ├── dp.js            → Mochila 0/1 O(n×W) + MergeSort
        └── divideConquer.js → MergeSort, QuickSort, división por zonas
```

---

## 🚀 Cómo correr el proyecto

### Opción A — Solo el Frontend (sin backend)
Abre `frontend/index.html` directamente en el navegador.  
Carga automáticamente datos de ejemplo de Medellín y ejecuta el algoritmo Voraz.  
> ⚠️ Los botones de algoritmos necesitan el backend para funcionar completamente.

---

### Opción B — Con Backend (completo)

**Requisitos:** Node.js instalado

```bash
# 1. Entrar a la carpeta del backend
cd backend

# 2. Instalar dependencias
npm install

# 3. Iniciar el servidor
npm start
# → Corre en http://localhost:3000
```

Luego abre `http://localhost:3000` en el navegador (el backend sirve el frontend automáticamente).

---

## 📡 Endpoints de la API

| Método | Endpoint           | Descripción                              |
|--------|--------------------|------------------------------------------|
| GET    | `/api/demo`        | Datos de ejemplo (Medellín)              |
| POST   | `/api/greedy`      | Ruta voraz (vecino más cercano)          |
| POST   | `/api/backtracking`| Ruta óptima con backtracking + poda      |
| POST   | `/api/dp`          | Asignación de clientes por mochila 0/1   |
| POST   | `/api/dividir-zonas`| División geográfica por cuadrantes      |
| POST   | `/api/comparar`    | Greedy vs Backtracking en paralelo       |

---

## 🧠 Algoritmos implementados

### 1. Voraz (Greedy) — `greedy.js`
- **Estrategia:** Ir siempre al cliente no visitado más cercano
- **Complejidad:** O(n²)
- **Poda de capacidad:** no asigna clientes que excedan la carga del vehículo

### 2. Backtracking — `backtracking.js`
- **Estrategia:** Explorar todas las permutaciones posibles
- **Complejidad:** O(n!) sin poda
- **Podas implementadas:**
  - Capacidad excedida → cortar rama
  - Distancia parcial ≥ mejor conocida → cortar rama
  - Límite de tiempo → cortar exploración
- **Visualización:** árbol de exploración paso a paso

### 3. Programación Dinámica — `dp.js`
- **Problema:** Mochila 0/1 para selección de clientes por vehículo
- **Complejidad:** O(n × W)
- **Variables:** demanda (peso), prioridad (valor)
- **Traceback:** recupera exactamente qué clientes seleccionar

### 4. Divide y Vencerás — `divideConquer.js`
- **MergeSort:** O(n log n) — ordena por distancia al depósito
- **QuickSort:** O(n log n) promedio — ordena por prioridad
- **División por zonas:** divide clientes en 4 cuadrantes geográficos

---

## 📊 Tablas de rendimiento esperadas

| Clientes | Voraz (ms) | Backtracking (ms) |
|----------|------------|-------------------|
| 5        | < 1        | ~ 5               |
| 7        | < 1        | ~ 50              |
| 9        | < 1        | ~ 2000            |
| 10       | < 1        | ~ 10000           |
| > 10     | < 1        | ❌ No usar        |

| Clientes | Estados sin poda | Con poda (aprox.) |
|----------|------------------|--------------------|
| 7        | 5040             | ~300               |
| 8        | 40320            | ~1500              |
| 9        | 362880           | ~5000              |

---

## 🗺️ Cómo usar la interfaz

1. **Cargar ejemplo** → botón "📦 Cargar ejemplo" (datos de Medellín)
2. **Agregar clientes** → botón "📍 Cliente" y clic en el mapa
3. **Ejecutar algoritmos** → botones del panel izquierdo
4. **Ver comparación** → botón "⚖️ Comparar ambos"
5. **Ver árbol de exploración** → panel derecho (Backtracking)

### Colores en el mapa
- 🔵 Línea azul → Ruta Voraz
- 🟢 Línea verde → Ruta Óptima (Backtracking)
- 🟠 Marcador naranja → Depósito
- 🔴/🔵/⚫ Marcadores clientes → Prioridad (alta/media/baja)
