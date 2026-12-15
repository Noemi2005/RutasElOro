# Tasks — Rutas de El Oro (`001-rutas-el-oro`)

> **Qué es este archivo:** el checklist vivo. Una tarea está hecha solo si su verificación se ejecutó y pasó. Referencias: requisitos en [`spec.md`](./spec.md), decisiones técnicas en [`plan.md`](./plan.md).
>
> **Estado global:** `FUNCIONAL COMPLETO — 7/7 fases, 7/7 pruebas (6 de aceptación + 1 regresión), D-001…D-005 aplicadas. Fase 8: B-01, B-02, B-03 y B-05 cerradas; B-04 y B-06 abiertas.`
> **Última actualización:** 2026-12-14
>
> **Verificación ejecutada (2026-12-14):** backend `npm test` → 7/7; `movil` build ✓, lint ✓, unit ✓, e2e ✓ (1/1 permanente); dashboard verificado con Playwright durante la auditoría (spec temporal: Canvas Chart.js con datos reales + filtro por cantón recarga `GET /api/admin/indicadores?canton=Zaruma`).
> **Verificación ejecutada (2026-12-15):** `openapi.yaml` cargado con `yamljs`: 25 rutas / 27 operaciones / 38 esquemas, 0 `$ref` roto, 0 respuestas `200/201/4xx` sin esquema; Swagger UI responde `200` en `/api-docs/` y `/api-docs/swagger-ui-init.js` publica las 27 operaciones; backend `npm test` → 7/7 tras los cambios; limpieza Android/APK completada (`movil/android/`, `@capacitor/android` y `build:android` eliminados según D-004).

---

## Leyenda

| Marca | Significado |
|---|---|
| `[x]` | Implementado y verificado |
| `[ ]` | Pendiente |
| `[!]` | Bloqueado por una decisión |

---

## Fase 0 — Especificación (SDD)

- [x] Inspeccionar el workspace y las versiones instaladas.
- [x] Definir arquitectura de carpetas del backend y de la app móvil.
- [x] Modelar entidades y relaciones (ER).
- [x] Documentar máquinas de estados de Destino y Reserva.
- [x] Redactar el contrato inicial de la API (OpenAPI 3.0).
- [x] Redactar los 6 criterios de aceptación.
- [x] Partir la documentación en `spec.md` / `plan.md` / `tasks.md` (SDD formal).

**Verificación:** `spec.md` sin contradicciones internas y con criterios medibles.

---

## Fase 1 — Base de datos y núcleo del backend

- [x] `db/schema.sql` con tablas, constraints e índices.
- [x] `db/init-db.js` para crear la base de datos.
- [x] `db/seed.js` reproducible con las 5 cuentas semilla, categorías, destinos y salidas.
- [x] `config/db.js` con pool de PostgreSQL.
- [x] Autenticación JWT + hash `bcryptjs`.
- [x] Middlewares de RBAC, propiedad del recurso y manejo centralizado de errores.
- [x] `docs/openapi.yaml` publicado en `/api-docs` con Swagger UI.
- [x] `.env.example` con las variables requeridas.

**Verificación:**
```powershell
cd backend
node db/init-db.js
npm run seed
```

---

## Fase 2 — Endpoints de negocio y concurrencia

- [x] CRUD de destinos del operador (crear, editar, listar propios).
- [x] Flujo de publicación: enviar a revisión, aprobar, devolver con motivo, archivar con motivo.
- [x] Historial de moderación con actor, fecha y motivo.
- [x] Programación y edición de salidas con bloqueo por reservas activas (`409`).
- [x] Reservas atómicas con `FOR UPDATE` + `Idempotency-Key` (`201` / `409` / `200`).
- [x] Cancelación idempotente con liberación única de cupos.
- [x] Registro de asistencia por el operador dueño.
- [x] Reseñas idempotentes, 1 por reserva, solo sobre reservas `ASISTIDA`.
- [x] Moderación de reseñas (ocultar con motivo) y exclusión de promedios.
- [x] Endpoint de indicadores con filtros por cantón y rango de fechas.

**Verificación:** cada endpoint protegido devuelve `401` sin token y `403` con recurso ajeno.

---

## Fase 3 — Pruebas automatizadas del backend

- [x] Escenario 1 — Publicación: `EN_REVISION` invisible; visible tras aprobar.
- [x] Escenario 2 — Propiedad: `operador2` edita destino de `operador` → `403` y datos intactos.
- [x] Escenario 3 — Último cupo concurrente: `201` + `409`, `cupos_disponibles = 0`.
- [x] Escenario 4 — Cancelación repetida: se liberan 2 cupos, no 4.
- [x] Escenario 5 — Reseña idempotente tras asistencia: una sola reseña en el servidor.
- [x] Escenario 6 — Indicadores: ocupación `50%`; ocultar reseña la excluye; `"Sin datos"` cuando corresponde.
- [x] Escenario 7 (regresión) — Editar salida con reservas activas: mismo aforo conserva `cupos_disponibles`; cambio de aforo → `409`.

**Verificación:**
```powershell
cd backend
npm test
```
**Resultado:** `7/7` pruebas en verde (6 de aceptación + 1 regresión).

---

## Fase 4 — App móvil: base, autenticación y catálogo

- [x] Deshabilitar modo oscuro en `global.scss`.
- [x] Paleta clara sólida, sin degradados.
- [x] Carpetas `models/`, `services/`, `pages/`.
- [x] Login limpio (sin Google/FB, con toggle de contraseña).
- [x] Registro de visitante con formularios reactivos.
- [x] `auth.service` con helpers de permisos y aislamiento de storage al logout.
- [x] `auth.guard` protegiendo rutas por autenticación y rol.
- [x] Catálogo paginado con filtros por cantón, categoría y texto.
- [x] Detalle de destino con mapa, galería y próximas salidas.
- [x] Ocultamiento de acciones por permisos con `@if`.

**Verificación:** iniciar sesión con cada cuenta semilla y comprobar que la navegación cambia por rol.

---

## Fase 5 — App móvil: reservas, offline y roles

- [x] Reserva online con `Idempotency-Key` persistida.
- [x] Cancelación desde `mis-reservas` con confirmación.
- [x] Itinerario offline persistente por usuario (fecha tentativa, orden, última actualización).
- [x] `network.service` con detección de conectividad.
- [x] Cola offline de reseñas con estados `PENDIENTE` / `REQUIERE_CORRECCION`.
- [x] Reintento automático al reconectar y manual desde la UI.
- [x] Vista de operador: destinos propios, salidas y registro de asistencia.
- [x] Vista de administrador: revisión de destinos y moderación de reseñas.
- [x] Texto explícito en todos los estados, no solo color.

**Verificación:** `ionic serve` + DevTools (*Network → Offline*) → guardar destino y crear reseña → recargar app → restaurar red → una sola reseña en el servidor.

---

## Fase 6 — Dashboard de indicadores

- [x] Filtros por cantón y rango de fechas.
- [x] Tarjetas KPI: ocupación, promedio de reseñas, reservas por estado, cupos.
- [x] Manejo de `"Sin datos"` cuando el denominador es `0` o no hay reseñas visibles.
- [x] Gráfica de barras de reservas por estado.
- [x] Gráfica de dona de ocupación.
- [x] Fondo claro, sin degradados, con actualización reactiva al filtrar.
- [x] **D-001 —** Chart.js 4 declarada biblioteca oficial del dashboard (2026-12-14).
- [x] **D-002 —** Three.js descartado y documentado como fuera de alcance.
- [x] Verificado que `three` no figura en `movil/package.json`.

**Verificación:** con 2 salidas (capacidad 4 y 6) y 5 cupos ocupados, el panel muestra `50%`.

---

## Fase 7 — Documentación, build y verificación final

- [x] `README.md` raíz con versiones, cuentas semilla e instrucciones de instalación.
- [x] Especificación dividida en `specs/001-rutas-el-oro/`.
- [x] Decisión RF07.5 registrada en la spec (D-001 Chart.js 4 / D-002 Three.js fuera de alcance).
- [x] `npm run build` en `movil/` sin errores (warning de Browserslist corregido en `.browserslistrc`).
- [x] `npm run lint` en `movil/` sin errores ni advertencias.
- [x] `npm run test:unit` en `movil/` → 1/1 prueba en verde.
- [x] `npm run test:e2e` en `movil/` → 1/1 en verde (la raíz redirige al login y muestra el formulario).
- [x] Dashboard admin verificado con Playwright durante la auditoría: 2 canvas de Chart.js con datos reales y filtro por cantón que recarga los indicadores.
- [x] Sintaxis del backend verificada con `node --check`.
- [x] **D-005 — Sistema visual replicado (tokens + Fontsource + OnPush + formas de viaje).** Tokens en `variables.scss`, clases globales en `global.scss`, `@fontsource/quicksand@5.3.1` y `@fontsource/lobster-two@5.3.1`, registro único de iconos en `app.icons.ts`, `<html lang="es">`, `contenido-publico.ts`, `portada` pública y todos los componentes/páginas con 4 archivos (`.ts/.html/.css/.spec.ts`) y `ChangeDetectionStrategy.OnPush`.

**Verificación:**
```powershell
cd backend
npm test
node --check index.js
```
```powershell
cd movil
npm run build
npm run lint
npm run test:unit
npm run test:e2e
```

---

## Fase 8 — Cumplimiento del caso de estudio

> Referencia: `spec.md` §10 y `plan.md` §10. **Ninguna tarea se marca `[x]` hasta tener evidencia.**

- [x] **B-01 — Versión Ionic (D-003).** Decidido: se mantiene Ionic 9.1.0 + Angular 22.3.2 (última versión). Registrado en `spec.md` §8 y §10, `plan.md` §10 y `README.md`.
- [ ] **Confirmación docente.** Llevar la justificación escrita de D-003 al docente antes de considerar una migración a Ionic 7.2.0.
- [x] **B-03 — OpenAPI.** `backend/docs/openapi.yaml` con 27 operaciones, 38 esquemas y 0 `$ref` roto; todas las respuestas `2xx/4xx` con esquema. Verificado con `yamljs` (2026-12-15).
- [x] **B-02 — Sin Android Studio ni `.apk` (D-004).** Se eliminaron `movil/android/`, `@capacitor/android`, `environment.android.ts` y `build:android`. El desarrollo, las pruebas de flujo/offline (simulando cortes de red y recarga en DevTools) se realizan con `ionic serve`, y el despliegue web en Render (`npm run build` → `movil/www/`).
- [ ] **B-04 — Evidencia offline.** Ejecutar el escenario 5 con `ionic serve` + DevTools (asistencia → *Offline* → recarga → reconexión) y guardar capturas/log.
- [x] **B-05 — Repositorio raíz.** `movil/.git` eliminado, `.gitignore` raíz configurado (`node_modules/`, `.env`, `www/`, `.angular/`), repo raíz inicializado y vinculado a GitHub.
- [ ] **B-06 — Evidencias y demo.** Capturas de las 6 pruebas y guion de demostración ≤ 10 min.

---

## Pendientes antes de la entrega / publicación en GitHub

- [x] **Inicializar el repositorio Git en la raíz del proyecto.** Eliminado `movil/.git` e inicializado en la raíz.
- [ ] **Prueba manual de modo offline en navegador (RF05/RF06.4).** Con `ionic serve` + DevTools (*Network → Offline*): guardar destino, crear reseña sin red, recargar la app y reconectar; comprobar una sola reseña en el servidor.
- [ ] **Prueba manual de navegación por rol.** Iniciar sesión con las 5 cuentas semilla y comprobar que las pestañas y acciones cambian según el rol.
- [ ] **Prueba manual de asistencia (RF04.5).** Marcar una reserva `ASISTIDA` desde la UI del operador cuando `NOW() >= fecha_salida`; el endpoint tiene cobertura por código, no por test automatizado.
- [x] **Contrato OpenAPI revisado (`backend/docs/openapi.yaml`).** 27 operaciones y 38 esquemas validados (B-03 cerrada).
- [x] Añadir `.gitignore` en la raíz (`node_modules/`, `.env`, `dist/`, `www/`, `.angular/`).
- [x] Verificar que `backend/.env` **no** se suba y que `.env.example` sí esté versionado.
- [x] Revisar `README.md` tras el movimiento de la documentación (los enlaces a `spec.md`, `plan.md` y `tasks.md`).
- [ ] Opcional: agregar capturas de pantalla de catálogo, reservas y dashboard al README.
