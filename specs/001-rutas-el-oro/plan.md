# Plan Técnico — Rutas de El Oro

> **Qué es este archivo:** el **CÓMO**. Traduce los requisitos de [`spec.md`](./spec.md) a decisiones de arquitectura, modelo de datos, contratos y estructura de código. El avance por fases vive en [`tasks.md`](./tasks.md).
>
> **Change / feature ID:** `001-rutas-el-oro`
> **Última actualización:** 2026-12-14
> **Decisiones aplicadas:** D-001 (Chart.js 4 oficial) · D-002 (Three.js fuera de alcance) · D-003 (Ionic 9.1.0) · D-004 (Web sin Android Studio / sin `.apk`) · D-005 (Sistema visual con tokens y componentes OnPush)

---

## 1. Stack y versiones verificadas

| Componente | Versión | Notas |
|---|---|---|
| Node.js / npm | `v24.22.1` / `11.19.1` | Verificado en el workspace |
| Express | `^5.3.0` | API REST |
| `pg` | `^8.23.1` | Pool PostgreSQL |
| PostgreSQL | `17.5` (`postgresql-x64-17`) | Esquema SQL + seed reproducible |
| `@ionic/angular` | `^9.0.0` (instalado `9.1.0`) | Componentes oficiales únicamente |
| `@angular/core` | `22.3.2` | Standalone components + `@if` |
| `@capacitor/core` | `9.2.0` | Preferences y Network (con fallback web en navegador) |
| `chart.js` | `^4.6.3` | Gráficas del dashboard |
| Backend extra | `bcryptjs`, `jsonwebtoken`, `swagger-ui-express`, `yamljs`, `vitest`, `supertest` | Auth, contrato y pruebas |

> **Nota sobre la versión de Ionic (D-003):** el caso de estudio exige **Ionic 7.2.0**; el proyecto usa `@ionic/angular 9.1.0` + Angular `22.3.2` por decisión expresa (última versión disponible). La desviación queda documentada en `spec.md` §8 (D-003) y §10; solo falta trasladar la justificación al docente.

---

## 2. Arquitectura general

```mermaid
flowchart LR
    subgraph Cliente
        A["App móvil<br/>Ionic + Angular + Capacitor"]
        S["Storage local por usuario<br/>itinerario + cola de reseñas"]
    end
    subgraph Servidor
        B["API REST<br/>Express 5"]
        C["Middlewares<br/>JWT · RBAC · errores"]
        D["services<br/>lógica + transacciones"]
    end
    E[("PostgreSQL 17")]
    F["OpenAPI 3.0<br/>/api-docs"]

    A -->|"HTTPS + JWT"| B
    A <--> S
    B --> C --> D --> E
    B -.-> F
```

**Principios**

- Backend en capas `routes → controllers → services → models`: la ruta no contiene lógica de negocio.
- La app móvil **nunca** calcula disponibilidad definitiva: la decide el servidor dentro de una transacción.
- Todo lo que debe sobrevivir sin red se resuelve en el cliente con almacenamiento aislado por usuario.
- El contrato (`openapi.yaml`) es la fuente de verdad del cliente HTTP.

---

## 3. Modelo de datos (PostgreSQL)

```mermaid
erDiagram
    USUARIO ||--o{ DESTINO : "crea (operador_id)"
    CATEGORIA ||--o{ DESTINO : "clasifica"
    DESTINO ||--o{ SALIDA : "programa"
    SALIDA ||--o{ RESERVA : "recibe"
    USUARIO ||--o{ RESERVA : "realiza (visitante_id)"
    RESERVA ||--o| RESENA : "genera (1 a 1)"
    USUARIO ||--o{ RESENA : "escribe (visitante_id)"
    DESTINO ||--o{ HISTORIAL_MODERACION : "registra devoluciones/archivados"
    RESENA ||--o{ HISTORIAL_MODERACION : "registra ocultamientos"

    USUARIO {
        uuid id PK
        varchar nombre
        varchar email UK
        varchar password_hash
        varchar rol "VISITANTE | OPERADOR | ADMIN"
        timestamp created_at
    }
    CATEGORIA {
        serial id PK
        varchar nombre UK
        varchar icono
    }
    DESTINO {
        uuid id PK
        uuid operador_id FK
        int categoria_id FK
        varchar titulo
        text descripcion
        varchar canton
        varchar imagen_url
        jsonb imagenes "galería de múltiples URLs"
        numeric latitud
        numeric longitud
        varchar estado "BORRADOR | EN_REVISION | PUBLICADO | ARCHIVADO"
        text motivo_revision
        uuid revisado_por FK
        timestamp revisado_en
        timestamp created_at
        timestamp updated_at
    }
    SALIDA {
        uuid id PK
        uuid destino_id FK
        timestamp fecha_salida
        timestamp fecha_cierre_reservas
        int capacidad_total
        int cupos_disponibles
        timestamp created_at
    }
    RESERVA {
        uuid id PK
        uuid salida_id FK
        uuid visitante_id FK
        int cantidad_cupos
        varchar estado "CONFIRMADA | CANCELADA | ASISTIDA"
        varchar idempotency_key UK
        timestamp cancelada_en
        timestamp asistida_en
        timestamp created_at
    }
    RESENA {
        uuid id PK
        uuid reserva_id FK "UNIQUE"
        uuid destino_id FK
        uuid visitante_id FK
        int calificacion "1..5"
        text comentario
        varchar idempotency_key UK
        boolean visible "default true"
        text motivo_ocultamiento
        uuid ocultada_por FK
        timestamp ocultada_en
        timestamp created_at
        timestamp updated_at
    }
```

### 3.1 Reglas de integridad

- **Reservas atómicas (RF04.1–RF04.3):** transacción con `SELECT ... FROM salidas WHERE id = $1 FOR UPDATE`.
  - Si ya existe una reserva con el mismo `idempotency_key` del mismo usuario → devolver la existente (`200 OK`) sin descontar.
  - Si `cupos_disponibles < cantidad_cupos` → abortar con **`409 Conflict`**.
  - Si hay cupos → `cupos_disponibles = cupos_disponibles - cantidad_cupos` + insertar reserva `CONFIRMADA` (`201 Created`).
- **Cancelación idempotente (RF04.4):** transacción con bloqueo de fila sobre la reserva.
  - Si ya está `CANCELADA` → `200 OK` sin volver a sumar cupos.
  - Validar `NOW() < fecha_cierre_reservas` y estado `CONFIRMADA`; cambiar a `CANCELADA` y sumar exactamente `cantidad_cupos`.
- **Salidas con reservas activas (RF03.6):** si existen reservas `CONFIRMADA` o `ASISTIDA`, prohibir cambios en `fecha_salida` y `capacidad_total` (`409 Conflict`).
- **Asistencia (RF04.5):** solo el operador dueño del destino, solo `CONFIRMADA → ASISTIDA`, solo si `NOW() >= fecha_salida`.
- **Reseñas (RF06):** `UNIQUE (reserva_id)` + `UNIQUE (idempotency_key)`; solo si la reserva es del visitante y está `ASISTIDA`; reenvío con la misma clave → `200 OK` con la reseña existente.
- **Índices mínimos:** `destinos(estado, canton)`, `salidas(destino_id, fecha_salida)`, `reservas(salida_id, estado)`, `reservas(visitante_id)`, `resenas(destino_id, visible)`.

---

## 4. Contrato de la API REST (OpenAPI 3.0)

Fuente: `backend/docs/openapi.yaml` · UI: `http://localhost:3000/api-docs`

| Módulo | Método y ruta | Roles | Descripción |
|---|---|---|---|
| **Sesión (RF01)** | `POST /api/auth/register` | Público | Registro de nuevo `VISITANTE` |
| | `POST /api/auth/login` | Público | Autenticación y emisión de JWT |
| | `GET /api/auth/me` | Autenticado | Perfil y rol actual |
| **Catálogo (RF02)** | `GET /api/categorias` | Público/Auth | Lista de categorías (`{ categorias: [...] }`) |
| | `GET /api/cantones` | Público/Auth | Cantones con destinos registrados (`{ cantones: [...] }`), usado por los filtros |
| | `GET /api/destinos` | Público/Auth | Catálogo paginado (`page`, `limit`, `canton`, `categoriaId`, `q`) — solo `PUBLICADO` |
| | `GET /api/destinos/:id` | Público/Auth | Detalle con coordenadas, próximas salidas y reseñas visibles |
| **Gestión (RF03)** | `GET /api/operador/destinos` | `OPERADOR` | Destinos propios del operador |
| | `POST /api/destinos` | `OPERADOR`, `ADMIN` | Crear destino en `BORRADOR` |
| | `PUT /api/destinos/:id` | `OPERADOR` (dueño), `ADMIN` | Editar destino propio → `403` si no es dueño (el `ADMIN` puede editar cualquiera) |
| | `POST /api/destinos/:id/enviar-revision` | `OPERADOR` (dueño) | `BORRADOR → EN_REVISION` |
| | `POST /api/destinos/:id/salidas` | `OPERADOR` (dueño) | Programar salida (fecha, cierre, capacidad) |
| | `PUT /api/salidas/:id` | `OPERADOR` (dueño) | Editar salida; bloquea fecha/aforo con reservas activas → `409` |
| **Publicación (RF03)** | `GET /api/admin/destinos` | `ADMIN` | Listar destinos por estado |
| | `POST /api/admin/destinos/:id/aprobar` | `ADMIN` | `EN_REVISION → PUBLICADO` |
| | `POST /api/admin/destinos/:id/devolver` | `ADMIN` | `EN_REVISION → BORRADOR` (requiere `motivo`) |
| | `POST /api/admin/destinos/:id/archivar` | `ADMIN` | `→ ARCHIVADO` (requiere `motivo`, conserva historial) |
| **Reservas (RF04)** | `GET /api/reservas/mias` | `VISITANTE` | Reservas del visitante autenticado |
| | `POST /api/reservas` | `VISITANTE` | Reservar cupos (header `Idempotency-Key`, bloqueo atómico, `409` sin cupos) |
| | `POST /api/reservas/:id/cancelar` | `VISITANTE` (dueño) | Cancelar antes del cierre (idempotente) |
| | `GET /api/operador/salidas/:salidaId/reservas` | `OPERADOR` (dueño) | Ver reservas de su salida |
| | `POST /api/reservas/:id/asistencia` | `OPERADOR` (dueño) | Marcar `ASISTIDA` tras iniciar la salida |
| **Reseñas (RF06)** | `POST /api/resenas` | `VISITANTE` (dueño) | Crear reseña tras `ASISTIDA` (`Idempotency-Key`, 1 por reserva) |
| | `PUT /api/resenas/:id` | `VISITANTE` (dueño) | Editar reseña sincronizada |
| | `POST /api/admin/resenas/:id/ocultar` | `ADMIN` | Ocultar reseña con `motivo`, actor y fecha |
| | `GET /api/admin/resenas` | `ADMIN` | Listar reseñas para moderación |
| **Indicadores (RF07)** | `GET /api/admin/indicadores` | `ADMIN` | Filtros `canton`, `fechaDesde`, `fechaHasta`; reservas por estado, % ocupación, promedio de reseñas visibles (`null → "Sin datos"`) |

**Convenciones transversales**

- Autenticación: `Authorization: Bearer <jwt>`; expiración `7d`.
- Idempotencia: header `Idempotency-Key` (UUID generado por el cliente) en `POST /api/reservas` y `POST /api/resenas`.
- Errores: cuerpo uniforme `{ "error": "mensaje legible", "code"?: "CODIGO_OPCIONAL" }` con `400`, `401`, `403`, `404`, `409`, `422`, `500`.
- Paginación: `{ "items": [...], "pagination": { "page", "limit", "total", "totalPages" } }`.

---

## 5. Estructura de carpetas

### 5.1 Backend — `routes → controllers → services → models`

```text
backend/
├── index.js                      # Entrada Express, middlewares, Swagger UI (/api-docs)
├── app.js                        # Composición de la app (testeable)
├── .env.example                  # PORT, DATABASE_URL, JWT_SECRET, JWT_EXPIRES_IN
├── config/
│   └── db.js                     # Pool PostgreSQL (pg)
├── db/
│   ├── schema.sql                # Tablas, constraints, índices
│   ├── init-db.js                # Creación de la base de datos
│   └── seed.js                   # Datos semilla reproducibles
├── middlewares/
│   ├── auth.middleware.js        # Verificación JWT
│   ├── role.middleware.js        # Autorización por rol y propiedad
│   └── error.middleware.js       # Manejo centralizado de errores HTTP
├── models/                       # usuario, categoria, destino, salida, reserva, resena, indicadores
├── services/                     # auth, destino, salida, reserva (FOR UPDATE), resena (idempotencia), indicadores
├── controllers/                  # Un controlador por módulo
├── routes/                       # Un router por módulo
├── docs/
│   └── openapi.yaml              # Contrato OpenAPI 3.0
└── tests/
    └── acceptance.test.js        # 6 escenarios de aceptación + 1 regresión
```

### 5.2 Frontend móvil — `movil/`

```text
movil/
├── capacitor.config.ts           # appId, appName, webDir (www)
├── src/environments/
│   ├── environment.ts            # Desarrollo (localhost)
│   └── environment.prod.ts       # Build web / despliegue en Render (`npm run build`)
└── src/app/                      # contenido en el bloque siguiente
```

```text
movil/src/app/
├── app.icons.ts                  # Registro centralizado único de Ionicons (addIcons)
├── data/
│   └── contenido-publico.ts      # Textos de portada, login y registro
├── components/                   # 4 archivos (.ts/.html/.css/.spec.ts), OnPush
│   ├── aviso-estado/             # Mensajes de error, éxito, aviso e info con icono
│   ├── barra-navegacion/         # Encabezado público / autenticado con estado de red
│   ├── estado-vacio/             # Estado vacío con forma decorativa de viaje
│   └── forma-decorativa/         # SVGs temáticos de viaje (ruta, ola, montaña, sol, estrella...)
├── models/
│   ├── auth.model.ts             # Usuario, Rol, LoginRequest, AuthResponse
│   ├── destino.model.ts          # Destino, Categoria, Salida, EstadoDestino
│   ├── reserva.model.ts          # Reserva, EstadoReserva
│   ├── resena.model.ts           # Resena, ResenaPendiente (cola offline)
│   ├── itinerario.model.ts       # ItinerarioItem, ItinerarioLocal
│   └── indicadores.model.ts      # IndicadoresResponse, FiltrosIndicadores
├── services/
│   ├── auth.service.ts           # Sesión, helpers de permisos, aislamiento al logout; expone getAuthHeaders()
│   ├── auth.guard.ts             # Protección de rutas por autenticación y rol
│   ├── destino.service.ts        # Catálogo paginado, filtros, CRUD operador, revisión admin
│   ├── reserva.service.ts        # Reservas con Idempotency-Key, cancelación, asistencia
│   ├── resena.service.ts         # Reseñas online + cola offline persistente
│   ├── itinerario.service.ts     # Persistencia local por usuario
│   ├── network.service.ts        # Conectividad (Capacitor Network / navigator.onLine)
│   └── indicadores.service.ts    # KPIs filtrados por cantón y fecha
└── pages/                        # 4 archivos (.page.ts/.html/.css/.spec.ts), OnPush
    ├── portada/                  # Landing pública turística (contenido-publico.ts)
    ├── login/                    # Login limpio (contenido-publico.ts + toggle accesible)
    ├── register/                 # Registro de visitante (contenido-publico.ts)
    ├── tabs/                     # Navegación principal dinámica según rol
    ├── catalogo/                 # RF02: tarjetas paginadas + filtros
    ├── destino-detalle/          # RF02/RF04/RF05/RF06
    ├── itinerario/               # RF05: lista offline personal
    ├── mis-reservas/             # RF04/RF06: reservas, cancelar, reseñar, estado de cola
    ├── operador-destinos/        # RF03/RF04: gestión propia + asistencia
    ├── destino-form/             # RF03: crear/modificar destino (sin formas decorativas)
    ├── admin-revision/           # RF03/RF06: aprobar/devolver/archivar + moderar
    └── admin-dashboard/          # RF07: KPIs + gráficas 2D + filtros (sin formas decorativas)
```

---

## 6. Diseño del modo offline (RF05, RF06.4)

| Pieza | Mecanismo | Clave / detalle |
|---|---|---|
| Itinerario | `@capacitor/preferences` (fallback `localStorage` en web) | `rutas_el_oro:<userId>:itinerario` |
| Cola de reseñas | Array persistente con estado por ítem | `rutas_el_oro:<userId>:cola_resenas` |
| Detección de red | `@capacitor/network` + evento `navigator.onLine` | `network.service.ts` |
| Reintento | Al reconectar y al abrir `mis-reservas` | Idempotencia por `Idempotency-Key` persistida con el borrador |
| Estados del ítem | `PENDIENTE` → `SINCRONIZADA` \| `REQUIERE_CORRECCION` | `REQUIERE_CORRECCION` conserva el motivo del servidor |

**Regla de oro:** el `Idempotency-Key` se genera al crear el borrador y **se reutiliza** en cada reintento; así el servidor nunca duplica.

**Prueba y despliegue sin Android Studio (D-004):** para desarrollar, probar el flujo offline y desplegar la web en Render no se utiliza Android Studio ni `.apk`. Con `ionic serve` y las DevTools del navegador (`Network → Offline`) se simulan cortes de red, se recarga la app para verificar la persistencia en `localStorage` (`@capacitor/preferences`) y se valida la resincronización al restaurar la red. El build estático para Render se genera en `movil/www/` con `npm run build`.

---

## 7. Dashboard de indicadores (RF07)

**Decisión vigente (D-001): Chart.js 4, visualización 2D.** Three.js queda descartado (D-002).

1. **Filtros Ionic:** selector de cantón (Machala, Zaruma, Piñas, Santa Rosa, Pasaje, Arenillas, Huaquillas… + "Todos") y rango de fechas de salida (`ion-select`, `ion-input type="date"`).
2. **Tarjetas KPI (`ion-grid` + `ion-card`):**
   - Porcentaje de ocupación = `(confirmadas + asistidas) / capacidad_total * 100`, o `"Sin datos"` si el denominador es `0`.
   - Calificación promedio de reseñas visibles, o `"Sin datos"` si no hay ninguna.
   - Total de reservas por estado (`CONFIRMADA`, `ASISTIDA`, `CANCELADA`).
   - Total de salidas filtradas y cupos ocupados / capacidad total.
3. **Gráficas (`chart.js`, `admin-dashboard.page.ts`):**
   - Barras de reservas por estado.
   - Dona de ocupación proporcional al porcentaje filtrado.
   - Fondo claro sólido, sin degradados; recarga reactiva al cambiar filtros.

> ✅ **Decisión D-001 / D-002 — aceptada el 2026-12-14.** Se establece **Chart.js 4** como biblioteca oficial del dashboard y **Three.js queda fuera del alcance**.
>
> **Fundamento:** los indicadores del sistema requieren visualizaciones estadísticas **bidimensionales** (barras, líneas y circulares) que permitan interpretar y comparar los datos de forma clara e interactiva. Aunque el enunciado original menciona Three.js como alternativa 3D, se prioriza Chart.js por:
> - **Adecuación funcional:** RF07.1–RF07.4 se resuelven con gráficas 2D; el 3D no aporta información nueva.
> - **Menor complejidad:** sin escena, cámara, luces ni render loop que mantener.
> - **Compatibilidad:** `chart.js ^4.6.3` ya está instalado y en uso; `three` no está en `package.json`.
>
> **Consecuencia:** no se añade `three` ni `@types/three`. El registro formal de la decisión está en [`spec.md` §8](./spec.md#8-registro-de-decisiones).

---

## 8. Decisiones de arquitectura (ADR resumidos)

| # | Decisión | Motivo | Consecuencia |
|---|---|---|---|
| 1 | `FOR UPDATE` sobre la salida para reservar | Garantiza atomicidad real en PostgreSQL, no en la app | Serializa reservas de la misma salida; aceptable por volumen |
| 2 | Idempotencia por header generado en cliente | Los reintentos offline no deben duplicar reservas ni reseñas | El cliente debe persistir la clave junto al borrador |
| 3 | JWT stateless + RBAC en middleware | Simple, sin sesiones en servidor | No hay revocación inmediata de token (se asume expiración 7d) |
| 4 | `bcryptjs` para hash | Sin dependencias nativas, multiplataforma | Coste de CPU algo mayor que `bcrypt` nativo |
| 5 | Almacenamiento local namespaced por `userId` | Evita fugas de datos entre cuentas en el mismo dispositivo | Requiere limpieza explícita al hacer logout |
| 6 | Sistema visual por tokens (`variables.scss` + `global.scss`) y componentes `OnPush` (D-005) | Consistencia visual, contraste AA, fuentes locales (`Quicksand`, `Lobster Two`) y separación de maquetación | Cada componente tiene `.ts/.html/.css/.spec.ts`, usa `var(--...)` y `contenido-publico.ts` alimenta las vistas públicas |
| 7 | Capa `services` con toda la lógica | Controladores y rutas delgados, testeables | Más archivos, mejor separación |
| 8 | **Chart.js 4 como biblioteca de visualización (D-001)** | Los KPIs son 2D y Chart.js ya está integrado | Sin 3D; gráficas 2D reactivas sobre fondo claro |
| 9 | **Three.js descartado (D-002)** | No aporta valor funcional a RF07 y añade peso/complejidad | Se documenta como fuera de alcance en `spec.md` §7 |
| 10 | **Ejecución web sin Android Studio / sin `.apk` (D-004)** | `ionic serve` + DevTools cubren el flujo y pruebas offline; despliegue web en Render | Se elimina `movil/android/`, `@capacitor/android` y `build:android`; se mantienen `@capacitor/preferences` y `@capacitor/network` en modo web |
| 11 | **Sistema visual replicado en toda la app (D-005)** | Requerimiento de diseño explícito con tokens, fuentes locales, contraste AA y componentes `OnPush` | Tokens en `variables.scss`, clases en `global.scss`, formas de viaje en `forma-decorativa` y textos en `contenido-publico.ts` |

---

## 9. Riesgos y deuda técnica

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Contradicción Three.js vs Chart.js | **Resuelta** (D-001/D-002): Chart.js 4 es la biblioteca oficial | Sin acción pendiente; documentado en `spec.md` §8 |
| Repositorio Git en la raíz | **Resuelta** (B-05 cerrada): `movil/.git` eliminado y `.gitignore` raíz configurado | Repositorio único para `specs/`, `backend/` y `movil/` |
| Dependencia de PostgreSQL local para tests | `npm test` falla si la BD no está creada/sembrada | Documentado en `README.md`; ejecutar `node db/init-db.js` + `npm run seed` |
| `JWT_SECRET` en `.env` de ejemplo | Riesgo de filtrar secretos | Mantener `.env` en `.gitignore`, nunca commitear |
| Concurrencia probada solo con 2 peticiones | Casos de alta carga no cubiertos | Suficiente para el alcance académico; anotado como límite |
| **B-01** Versión Ionic 9.1.0 ≠ 7.2.0 exigida | Posible penalización de la rúbrica | **Cerrada (D-003):** se mantiene 9.1.0; llevar la justificación al docente |
| **B-02** Compilación Android / `.apk` | No aplica (descartado por D-004) | **Cerrada (D-004):** sin Android Studio ni `.apk`; desarrollo/pruebas offline con `ionic serve` + DevTools y despliegue en Render (ver §10) |
| **B-03** OpenAPI sin esquemas de respuesta | Contrato incompleto | **Cerrada:** 27 operaciones y 38 esquemas validados (ver §10) |
| **B-04** Escenario offline sin evidencia | Falta 1 de las 6 pruebas exigidas | Ejecución manual documentada con capturas/log |
| **B-05** Repo raíz no inicializado | **Cerrada:** `.gitignore` raíz y repo Git único configurados (ver §10) | `movil/.git` eliminado; `backend/.env` y `node_modules/` excluidos |
| **B-06** Sin evidencias ni demo | Entregable incompleto | Capturas de las 6 pruebas + guion de demo ≤ 10 min |

---

## 10. Brechas de cumplimiento del caso de estudio (detalle técnico)

### B-01 — Versión de Ionic · **CERRADA (D-003)**

- **Exigido:** Ionic **7.2.0** con Angular compatible.
- **Actual:** `@ionic/angular 9.1.0` + `@angular/core 22.3.2`.
- **Decisión del 2026-12-15:** se **mantiene la última versión** (Ionic 9.1.0) y se documenta la desviación (D-003 en `spec.md` §8). Motivos: la app cumple todos los RF sobre esta versión, migrar a 7.2.0 obligaría a bajar Angular a 16/17 y reescribir shell, guards funcionales, `@if`, `inject` y signals, con riesgo alto de romper lo ya verificado y sin ganancia funcional.
- **Pendiente:** llevar la justificación por escrito al docente. Si exige 7.2.0 de forma estricta, la migración debe hacerse en una rama aparte, no sobre la entrega actual.

### B-02 — Plataforma Android / `.apk` · **CERRADA (descartada por D-004)**

- **Decisión:** no se utiliza Android Studio, Android SDK, Gradle ni compilación `.apk`.
- **Limpieza realizada:** se eliminaron `movil/android/`, `movil/src/environments/environment.android.ts`, la configuración `"android"` en `movil/angular.json`, el script `"build:android"` en `movil/package.json` y la dependencia `@capacitor/android`.
- **Flujo vigente de desarrollo, pruebas offline y despliegue:**
  - Desarrollo y pruebas de flujo completo con `ionic serve` (`npm start`).
  - Simulación de cortes de red y recarga de la app desde las **DevTools del navegador** (*Network → Offline*), validando `@capacitor/preferences` (`localStorage`) y `@capacitor/network` (`navigator.onLine`).
  - Compilación web para **Render** con `npm run build` (salida estática en `movil/www/`).

### B-03 — OpenAPI · **CERRADA**

- **Hecho (2026-12-15):** `backend/docs/openapi.yaml` reescrito. Ahora tiene **27 operaciones** (25 rutas) y **38 esquemas** reutilizables (`Usuario`, `Destino`, `DestinoDetalle`, `Salida`, `Reserva`, `Resena`, `Indicadores`, `Pagination`, etc.).
- **Verificación:** todas las respuestas `200/201` referencian un esquema JSON, todos los `4xx` también, y los **38 `$ref` resuelven** (0 roto). Paridad 1:1 con los controladores: los envoltorios reales (`{destino}`, `{reservas}`, `{resena, idempotent}`, `{reserva, alreadyCanceled}`) coinciden con el contrato.
- **Verificación en ejecución (2026-12-15):** `GET /api-docs/` → `200` (Swagger UI) y `swagger-ui-init.js` publica las 27 operaciones con los esquemas nuevos. Comprobado también que `/api/health` y `/api/admin/indicadores` responden `200` con el contrato documentado.
- **Pendiente:** nada funcional; Swagger UI queda en `http://localhost:3000/api-docs`.

### B-04 — Evidencia del escenario offline (prueba 5)

- **Guion:** registrar asistencia → activar modo *Offline* en DevTools del navegador (`ionic serve`) → crear reseña → recargar la app → verificar itinerario y reseña `PENDIENTE` → restaurar red → reenviar → comprobar una sola reseña en el servidor.
- **Evidencia:** capturas de pantalla antes/después y consulta SQL `SELECT COUNT(*) FROM resenas WHERE reserva_id = ...`.

### B-05 — Repositorio raíz · **CERRADA**

- **Hecho:** eliminado `movil/.git`, creado `.gitignore` en la raíz (`node_modules/`, `.env`, `dist/`, `www/`, `.angular/`, reportes de prueba) e inicializado el repositorio Git raíz vinculado a `https://github.com/Noemi2005/RutasElOro.git`.

### B-06 — Evidencias y demostración

- **Evidencias:** una captura/log por cada una de las 6 pruebas de aceptación.
- **Demo:** guion ≤ 10 min con: login por rol, publicación, disputa por último cupo (`201`/`409`), cancelación repetida, reseña offline, dashboard `50%`.
