# Rutas de El Oro — Plataforma Turística Móvil y API REST

Aplicación móvil en **Ionic + Angular + Capacitor** respaldada por una **API REST en Node.js (Express + PostgreSQL)** para explorar destinos turísticos de la provincia de El Oro, reservar salidas guiadas con control de concurrencia atómico, consultar itinerarios sin conexión, sincronizar reseñas mediante cola persistente y monitorear indicadores en un dashboard 2D con **Chart.js 4**.

---

## Versiones Exactas del Entorno

| Herramienta / Paquete       | Versión                      |
| --------------------------- | ---------------------------- |
| Node.js                     | `v24.22.1`                   |
| npm                         | `11.19.1`                    |
| PostgreSQL                  | `17.5` (`postgresql-x64-17`) |
| Express (`backend`)         | `^5.3.0`                     |
| `pg` (`backend`)            | `^8.23.1`                    |
| `@ionic/angular` (`movil`)  | `^9.0.0`                     |
| `@angular/core` (`movil`)   | `22.3.2`                     |
| `@capacitor/core` (`movil`) | `9.2.0`                      |
| `chart.js` (`movil`)        | `^4.x`                       |

> **Nota de cumplimiento (D-003):** el caso de estudio exige **Ionic 7.2.0**. El proyecto usa `@ionic/angular 9.1.0` + Angular `22.3.2` por decisión expresa (última versión estable). La desviación está justificada en [`spec.md` §8](./specs/001-rutas-el-oro/spec.md#8-registro-de-decisiones) y hay que trasladarla por escrito al docente.

## Cuentas Semilla de Prueba (RF01)

| Rol                                      | Correo                 | Contraseña  |
| ---------------------------------------- | ---------------------- | ----------- |
| **Visitante**                            | `visitante@gmail.com`  | `visitante` |
| **Visitante 2** _(pruebas concurrencia)_ | `visitante2@gmail.com` | `visitante` |
| **Operador**                             | `operador@gmail.com`   | `operador`  |
| **Operador 2** _(pruebas propiedad 403)_ | `operador2@gmail.com`  | `operador`  |
| **Administrador**                        | `admin@gmail.com`      | `admin`     |

---

## Instalación y Ejecución

### 1. Backend (Node.js + PostgreSQL)

1. Configura tus variables de entorno copiando `backend/.env.example` a `backend/.env` y ajusta tu usuario/contraseña de PostgreSQL en `DATABASE_URL`:
   ```env
   PORT=3000
   DATABASE_URL=postgres://<usuario>:<clave>@localhost:5432/rutas_el_oro
   JWT_SECRET=tu_secreto_seguro
   JWT_EXPIRES_IN=7d
   ```
2. Instala dependencias, crea la base de datos y carga el esquema + datos semilla:
   ```powershell
   cd backend
   npm install
   node db/init-db.js
   npm run seed
   ```
3. Inicia la API:
   ```powershell
   npm run dev
   ```

   - API base: `http://localhost:3000/api`
   - Contrato OpenAPI / Swagger UI: `http://localhost:3000/api-docs`
   - Archivo fuente OpenAPI: `backend/docs/openapi.yaml`

### 2. Pruebas Automatizadas de Aceptación (Backend)

Verifica automáticamente los 6 escenarios exigidos (publicación, propiedad `403`, último cupo concurrente `201`/`409` + idempotencia, cancelación repetida, reseña idempotente tras asistencia e indicadores `50%` / `"Sin datos"`), más una prueba de regresión que asegura que reenviar el mismo aforo no reinicia los cupos de una salida con reservas activas:

```powershell
cd backend
npm test
```

### 3. Aplicación Web / Móvil (Ionic + Angular + Capacitor)

Para desarrollar, probar el modo offline en el navegador y desplegar la web en Render **no necesitas Android Studio ni generar `.apk`**.

```powershell
cd movil
npm install
ionic serve
# o: npm start
```

#### 3.1 Desarrollo, pruebas offline en navegador y despliegue en Render

- **Flujo y pruebas offline (`ionic serve` + DevTools):**
  1. Inicia el servidor local con `ionic serve` (o `npm start`) en `http://localhost:4200` (o `:8100` según configuración de Ionic CLI).
  2. Abre las **DevTools del navegador** (`F12` → pestaña **Network / Red**) y activa el modo **Offline** para simular cortes de red sin necesidad de emulador ni dispositivo Android.
  3. Recarga la app y verifica la persistencia local de `@capacitor/preferences` (itinerario y cola de reseñas en `localStorage`) y la detección de red de `@capacitor/network` (`navigator.onLine`), luego restaura la conexión para comprobar la sincronización idempotente.
- **Compilación web para producción (Render):**
  ```powershell
  cd movil
  npm run build
  ```
  El artefacto estático se genera en `movil/www/` usando `environment.prod.ts` para desplegarlo como Static Site / Web Service en Render.

| Entorno | `apiUrl` | Nota |
|---|---|---|
| Desarrollo local (`ionic serve` / `npm start`) | `http://localhost:3000/api` | `environment.ts` |
| Producción Web (Render) | `https://rutas-el-oro-api.onrender.com/api` | `environment.prod.ts` · build en `movil/www/` |

#### 3.2 Despliegue en Render

Dos servicios apuntando al mismo repositorio `Noemi2005/RutasElOro`:

| Servicio | Tipo | Root Directory | Build Command | Start / Publish | Variables |
|---|---|---|---|---|---|
| `rutas-el-oro-api` | Web Service (Node) | `backend` | `npm install` | `npm start` | `DATABASE_URL`, `JWT_SECRET` |
| `rutas-el-oro-web` | Static Site | `movil` | `npm install && npm run build` | `www` | — |

- **API:** al arrancar, `db/ensure-ready.js` crea las tablas y ejecuta el seed solo si la base está vacía, así que la primera conexión a la base de Render deja los datos semilla listos. Requiere `DATABASE_URL` con la *External Database URL* del PostgreSQL de Render y `JWT_SECRET`.
- **Web:** el `Publish Directory` es `movil/www` (relativo a la raíz del repo) y necesita una regla de **Rewrite** `/*` → `/index.html` para que las rutas de Angular (`/login`, `/tabs/...`) funcionen al recargar.
- Producción usa `environment.prod.ts`; el build local de desarrollo no se ve afectado.

---

## Documentación y Especificación (SDD)

El proyecto sigue **Spec-Driven Development**. La especificación está dividida en tres documentos bajo [`specs/001-rutas-el-oro/`](./specs/001-rutas-el-oro/):

| Documento                                     | Contenido                                                                                                |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| [spec.md](./specs/001-rutas-el-oro/spec.md)   | **Qué**: requisitos RF01–RF07, reglas de UI/UX, máquinas de estados y criterios de aceptación.           |
| [plan.md](./specs/001-rutas-el-oro/plan.md)   | **Cómo**: stack, arquitectura, modelo de datos (ER), contrato de la API, carpetas y decisiones técnicas. |
| [tasks.md](./specs/001-rutas-el-oro/tasks.md) | **Checklist**: avance por fases, verificaciones y pendientes.                                            |

### Cumplimiento del caso de estudio

| Requisito                             | Estado                                                |
| ------------------------------------- | ----------------------------------------------------- |
| RF01–RF07                             | ✅ Implementados                                      |
| Reservas atómicas + idempotencia      | ✅ Tests 3 y 4                                        |
| Escenario offline (itinerario + cola) | ✅ Código · ⚠️ falta evidencia manual                 |
| Indicadores `50%` / `"Sin datos"`     | ✅ Test 6 + Playwright                                |
| Ionic 7.2.0                           | ⚠️ Se usa 9.1.0 por decisión D-003 (justificar al docente) |
| Ejecución web / offline y Render      | ✅ Sin Android Studio ni `.apk`: `ionic serve` + DevTools (D-004 / B-02 cerrada) |
| OpenAPI completo                      | ✅ 27 operaciones y 38 esquemas, 0 `$ref` roto (B-03)  |
| Evidencias de las 6 pruebas + demo    | ❌ Pendiente (B-04/B-06)                              |
| Repositorio raíz                      | ✅ Inicializado en raíz con `.gitignore` y remoto GitHub (B-05 cerrada) |

Detalle y plan de corrección: [`spec.md` §10](./specs/001-rutas-el-oro/spec.md#10-trazabilidad-con-el-caso-de-estudio) y [`plan.md` §10](./specs/001-rutas-el-oro/plan.md#10-brechas-de-cumplimiento-del-caso-de-estudio-detalle-técnico).
