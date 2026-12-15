# Spec — Rutas de El Oro (Plataforma Turística Móvil y API REST)

> **Qué es este archivo:** la especificación funcional. Define **QUÉ** debe hacer el sistema y **cómo se comprueba** que lo hace. No contiene decisiones de implementación; eso vive en [`plan.md`](./plan.md).
>
> **Metodología:** Spec-Driven Development (SDD).
> **Fuente de requisitos:** `Caso_de_estudio_Ionic_Rutas_de_El_Oro.docx` (Prueba de Programación Móvil).
> **Estado:** `IMPLEMENTACIÓN FUNCIONAL COMPLETA — brechas de entrega del caso de estudio registradas en §10`.
> **Última actualización:** 2026-12-14
> **Decisiones registradas:** D-001 (Chart.js 4 oficial), D-002 (Three.js fuera de alcance), D-003 (Ionic 9.1.0), D-004 (Ejecución web sin Android Studio / sin APK), D-005 (Sistema visual con tokens globales, Quicksand/Lobster Two y componentes OnPush) — ver [§8](#8-registro-de-decisiones).
> **Change / feature ID:** `001-rutas-el-oro`

---

## 1. Contexto y objetivo

Aplicación móvil para explorar destinos turísticos de la provincia de El Oro (Ecuador), reservar salidas guiadas con control de concurrencia, consultar itinerarios sin conexión, sincronizar reseñas mediante cola persistente y monitorear indicadores en un panel administrativo.

**Problema que resuelve:** el turista no tiene un canal único para descubrir destinos, verificar cupos reales y reservar sin sobreventa; el operador no tiene control de sus salidas; el administrador no tiene visibilidad de la ocupación provincial.

**Objetivo medible:** un visitante completa el flujo *descubrir → guardar → reservar → cancelar* sin sobreventa de cupos, incluso con dos solicitudes simultáneas por el último cupo, y sin perder datos al reiniciar la app sin red.

---

## 2. Actores y cuentas semilla (RF01)

| Rol | Correo (seed) | Contraseña | Operaciones autorizadas |
|---|---|---|---|
| **Visitante** | `visitante@gmail.com` | `visitante` | Explorar catálogo, gestionar itinerario offline, reservar y cancelar sus reservas, crear/editar sus reseñas. |
| **Visitante 2** *(pruebas de concurrencia)* | `visitante2@gmail.com` | `visitante` | Mismos permisos; sirve para disputar el último cupo. |
| **Operador** | `operador@gmail.com` | `operador` | Crear/editar sus destinos y salidas, enviar destinos a revisión, registrar asistencia de sus propias salidas. |
| **Operador 2** *(pruebas de propiedad 403)* | `operador2@gmail.com` | `operador` | Mismos permisos, pero sobre sus propios recursos. |
| **Administrador** | `admin@gmail.com` | `admin` | Crear/modificar destinos, aprobar/devolver/archivar, moderar reseñas, consultar dashboard y KPIs globales. |

**Reglas de identidad**

- Las contraseñas se almacenan con hash `bcryptjs`; nunca en texto plano.
- El registro público crea cuentas **únicamente** con rol `VISITANTE`.
- Al cerrar sesión se limpia el token y se aísla el almacenamiento local por `userId`:
  - `rutas_el_oro:<userId>:itinerario`
  - `rutas_el_oro:<userId>:cola_resenas`

---

## 3. Requisitos funcionales

### RF01 — Sesión, roles y autorización

| ID | Requisito | Criterio de aceptación |
|---|---|---|
| RF01.1 | Registro público de visitante. | `POST /api/auth/register` crea usuario con rol `VISITANTE`; no permite elegir otro rol. |
| RF01.2 | Autenticación por correo y contraseña. | `POST /api/auth/login` devuelve JWT válido; credenciales incorrectas → `401`. |
| RF01.3 | Perfil del usuario autenticado. | `GET /api/auth/me` devuelve identidad y rol actuales. |
| RF01.4 | Autorización por rol y por propiedad del recurso. | Cada endpoint protegido valida JWT, rol y propiedad; responde `401` sin token y `403` cuando el recurso no es del usuario. |
| RF01.5 | Ocultamiento visual por permisos (RBAC en UI). | Si el usuario no puede ejecutar una acción, el botón o la sección **no se renderiza** (no se deshabilita). |

### RF02 — Catálogo y búsqueda de destinos

| ID | Requisito | Criterio de aceptación |
|---|---|---|
| RF02.1 | Catálogo paginado de destinos publicados. | `GET /api/destinos` acepta `page`, `limit`, `canton`, `categoriaId`, `q`; devuelve **solo** destinos en estado `PUBLICADO`. |
| RF02.2 | Filtros combinables. | Cantón + categoría + texto libre se aplican en conjunto y el resultado respeta la paginación. |
| RF02.3 | Detalle de destino. | `GET /api/destinos/:id` incluye coordenadas, galería, próximas salidas y reseñas visibles. La app permite **abrir la ubicación en un mapa** (OpenStreetMap) con las coordenadas del destino. |
| RF02.4 | Listado de categorías. | `GET /api/categorias` devuelve el catálogo de categorías con nombre e icono. |

### RF03 — Gestión y publicación de destinos

| ID | Requisito | Criterio de aceptación |
|---|---|---|
| RF03.1 | El operador crea destinos en `BORRADOR`. | `POST /api/destinos` (roles `OPERADOR` o `ADMIN`) crea el destino con `operador_id` del token y coordenadas validadas (`latitud` ∈ [-90, 90], `longitud` ∈ [-180, 180]). |
| RF03.2 | El operador edita solo sus destinos. | `PUT /api/destinos/:id` de un destino ajeno → **`403 Forbidden`** y los datos no cambian; el `ADMIN` puede editar cualquiera. |
| RF03.3 | El operador envía a revisión. | `POST /api/destinos/:id/enviar-revision` transita `BORRADOR → EN_REVISION`. |
| RF03.4 | El administrador aprueba, devuelve o archiva. | `aprobar` → `PUBLICADO`; `devolver` → `BORRADOR` (exige `motivo`); `archivar` → `ARCHIVADO` (exige `motivo`). Toda transición conserva actor, fecha y motivo en el historial de moderación. |
| RF03.5 | Programación de salidas. | `POST /api/destinos/:id/salidas` registra fecha de salida, fecha de cierre de reservas y capacidad total. |
| RF03.6 | Protección de salidas con reservas activas. | `PUT /api/salidas/:id` no permite modificar `fecha_salida` ni `capacidad_total` si existen reservas `CONFIRMADA` o `ASISTIDA` → **`409 Conflict`**. |
| RF03.7 | Un destino no publicado no es visible al público. | Un destino en `EN_REVISION` no aparece en `GET /api/destinos`; tras aprobarse, aparece con sus próximas salidas. |

### RF04 — Reservas con control de concurrencia

| ID | Requisito | Criterio de aceptación |
|---|---|---|
| RF04.1 | Reserva atómica de cupos. | `POST /api/reservas` bloquea la fila de la salida (`SELECT ... FOR UPDATE`), descuenta cupos y crea la reserva `CONFIRMADA` → `201 Created`. |
| RF04.2 | Sin sobreventa. | Si `cupos_disponibles < cantidad_cupos` → **`409 Conflict`** y `cupos_disponibles` no cambia. |
| RF04.3 | Idempotencia de creación. | Reenviar el mismo `Idempotency-Key` devuelve la reserva existente (`200 OK`) sin descontar cupos otra vez. |
| RF04.4 | Cancelación idempotente. | Cancelar antes de `fecha_cierre_reservas` pasa la reserva a `CANCELADA` y suma `cantidad_cupos` **una sola vez**; repetir la petición → `200 OK` sin volver a sumar. |
| RF04.5 | Registro de asistencia. | Solo el operador dueño del destino marca `ASISTIDA` una reserva `CONFIRMADA`, y únicamente cuando `NOW() >= fecha_salida`. |
| RF04.6 | Reservas propias. | `GET /api/reservas/mias` devuelve solo las reservas del visitante autenticado. |

### RF05 — Itinerario offline

| ID | Requisito | Criterio de aceptación |
|---|---|---|
| RF05.1 | Guardar destinos en un itinerario personal. | El visitante agrega/quita destinos y el itinerario persiste en el dispositivo. |
| RF05.2 | Datos del itinerario. | Cada ítem conserva fecha tentativa, orden y la marca de última actualización. |
| RF05.3 | Aislamiento por usuario. | Al cambiar de sesión, el itinerario de otro usuario no es visible. |
| RF05.4 | Supervivencia al reinicio sin red. | Tras cerrar y reabrir la app sin conexión, el itinerario sigue completo y legible. |
| RF05.5 | Reservas solo en línea. | Crear una reserva requiere conexión con el servidor; sin red, la acción de reservar está deshabilitada y se informa el motivo. |

### RF06 — Reseñas con idempotencia y moderación

| ID | Requisito | Criterio de aceptación |
|---|---|---|
| RF06.1 | Una reseña por reserva. | Restricción `UNIQUE (reserva_id)`; segundo intento sobre la misma reserva → `409`. |
| RF06.2 | Elegibilidad. | Solo el visitante dueño de una reserva `ASISTIDA` puede reseñar; en otro caso → `403` / `422`. |
| RF06.3 | Idempotencia de envío. | Reenviar el mismo `Idempotency-Key` devuelve la reseña ya creada (`200 OK`) y no duplica. |
| RF06.4 | Cola offline persistente. | Sin red, la reseña queda `PENDIENTE` y se reintenta al reconectar; si el servidor la rechaza por validación, pasa a `REQUIERE_CORRECCION` conservando el motivo devuelto. |
| RF06.5 | Moderación. | El administrador oculta una reseña con `motivo`, actor y fecha; la reseña oculta deja de mostrarse y se excluye de los promedios. |
| RF06.6 | Formato de reseña. | Calificación entera de **1 a 5** y texto obligatorio; la edición de una reseña ya sincronizada se realiza en línea. |

### RF07 — Indicadores y dashboard

| ID | Requisito | Criterio de aceptación |
|---|---|---|
| RF07.1 | Filtros de indicadores. | `GET /api/admin/indicadores` acepta `canton`, `fechaDesde`, `fechaHasta` y responde solo con datos del rango filtrado. |
| RF07.2 | Reservas por estado. | Devuelve totales de `CONFIRMADA`, `ASISTIDA` y `CANCELADA`. |
| RF07.3 | Porcentaje de ocupación. | `(confirmadas + asistidas) / capacidad_total * 100`; con denominador `0` responde `"Sin datos"`. |
| RF07.4 | Calificación promedio. | Promedio de reseñas **visibles** de las salidas filtradas; sin reseñas visibles → `"Sin datos"`. |
| RF07.5 | Visualización de indicadores. | El panel representa los KPIs con **Chart.js 4** en gráficas **bidimensionales** (barras, líneas y circulares) sobre fondo claro sólido, sin degradados, actualizándose de forma reactiva al cambiar los filtros. |
| RF07.6 | Biblioteca de visualización única. | **Chart.js 4** es la única biblioteca de gráficas del proyecto. No se incorpora **Three.js** ni ningún renderizado 3D: la dependencia `three` no debe aparecer en `movil/package.json`. |

> ✅ **Decisión registrada — RF07.5 (2026-12-14, aceptada):** se establece **Chart.js 4** como biblioteca oficial del dashboard. Los indicadores del sistema requieren visualizaciones estadísticas bidimensionales (barras, líneas y circulares) que permiten interpretar y comparar los datos de forma clara e interactiva. Aunque el enunciado original menciona Three.js como alternativa 3D, se prioriza Chart.js por su adecuación a los objetivos funcionales, su menor complejidad de implementación y su compatibilidad con las dependencias actuales. **Three.js queda fuera del alcance.** Fundamento completo en [`plan.md` §7](./plan.md#7-dashboard-de-indicadores-rf07) y registro en [§8](#8-registro-de-decisiones).

---

## 4. Requisitos no funcionales y reglas de diseño

1. **Arquitectura de componentes y organización (D-005).**
   - Cada componente y página vive en su carpeta con 4 archivos (`.ts`, `.html`, `.css`, `.spec.ts`), es standalone, usa `ChangeDetectionStrategy.OnPush`, y emplea `input()`, `output()` y `signal()`.
   - Los textos de las vistas públicas (`portada`, `login`, `register`) provienen de `movil/src/app/data/contenido-publico.ts`.
   - Ionicons se registran una sola vez en `movil/src/app/app.icons.ts` mediante `addIcons` y se invocan por nombre.
   - `<html lang="es">` e interfaz íntegramente en español.
2. **Tokens, fuentes locales y clases globales.**
   - Todos los colores, fuentes, tamaños, radios y espaciados viven en `:root` dentro de `movil/src/theme/variables.scss`. Ningún componente escribe colores o fuentes fijos: siempre `var(--...)`.
   - Las clases reutilizables (`.contenedor`, `.seccion`, `.encabezado-seccion`, `.boton*`, `.formulario`, `.campo*`, `.aviso*`, `.giro`, `.tarjeta*`, `.insignia*`) viven en `movil/src/global.scss`; el `.css` de cada componente contiene solo su maquetación.
   - Fuentes instaladas localmente con npm (`@fontsource/quicksand@5.3.1` y `@fontsource/lobster-two@5.3.1`, licencia SIL OFL 1.1), sin Google Fonts. En textos `<= 14px` se usa peso `500` o superior; `.cursiva` (`Lobster Two`, peso 700 itálica) se reserva para una palabra destacada en títulos grandes (`--color-accion` sobre blanco).
3. **Sin modo oscuro, sin degradados y con contraste AA.**
   - No se importa `dark.system.css` ni paletas oscuras de Ionic; fondo principal `#ffffff` (`--color-fondo`).
   - Sobre colores de marca (`--color-coral`, `--color-amarillo`, `--color-verde`, `--color-morado`, `--color-azul`, `--color-azul-claro`) el texto es siempre oscuro (`--color-texto`, `#1a1a1a`); el texto blanco solo va sobre `--color-accion` o `--color-peligro-texto`.
   - Prohibido `linear-gradient` / `radial-gradient` en toda la app y en cualquier canvas.
4. **Formas decorativas temáticas de viaje (`app-forma-decorativa`).**
   - Adaptadas al dominio turístico de Rutas de El Oro (`ruta`, `ola`, `espiral`, `montana`, `estrella`, `sol`, `mancha`), sin flores ni motivos escolares.
   - Solo se usan en portada, login, registro, banners y estados vacíos (`app-estado-vacio`); nunca en formularios largos (`destino-form`), tablas ni reportes (`admin-dashboard`), con máximo 3 por pantalla interna (1 en móvil).
5. **Pantalla de login y accesibilidad.**
   - Título **"Iniciar Sesión"** con palabra destacada en `.cursiva`, subtítulo breve, campos nativos `.campo__control` con icono, etiqueta explícita y toggle accesible (`aria-pressed`), botón `.boton--principal.boton--bloque` y enlace a registro. Sin botones de Google ni Facebook.
   - Todo estado (destino, reserva, red, cola offline) se comunica con **texto explícito e icono**, nunca solo con color.

---

## 5. Máquinas de estados

### 5.1 Estados de Destino (RF03)

```mermaid
stateDiagram-v2
    [*] --> BORRADOR : Operador crea destino
    BORRADOR --> EN_REVISION : Operador envía a revisión
    EN_REVISION --> BORRADOR : Admin devuelve (actor, fecha, motivo)
    EN_REVISION --> PUBLICADO : Admin aprueba
    PUBLICADO --> ARCHIVADO : Admin archiva (actor, fecha, motivo)
    BORRADOR --> ARCHIVADO : Admin archiva
    EN_REVISION --> ARCHIVADO : Admin archiva
```

**Invariantes:** ningún estado puede saltar a `PUBLICADO` sin pasar por `EN_REVISION`; toda salida de `EN_REVISION` hacia `BORRADOR` o `ARCHIVADO` exige `motivo`; `ARCHIVADO` es terminal.

### 5.2 Estados de Reserva (RF04)

```mermaid
stateDiagram-v2
    [*] --> CONFIRMADA : Visitante reserva en línea (atómico)
    CONFIRMADA --> CANCELADA : Visitante cancela antes del cierre (libera cupos 1 vez)
    CONFIRMADA --> ASISTIDA : Operador dueño marca asistencia tras iniciar salida
```

**Invariantes:** `CANCELADA` y `ASISTIDA` son terminales; solo se libera cupo en la transición `CONFIRMADA → CANCELADA`; la cancelación solo es válida antes de `fecha_cierre_reservas`.

---

## 6. Criterios de aceptación del cambio

| # | Escenario | Verificación | Resultado esperado |
|---|---|---|---|
| 1 | **Publicación (RF03)** | Automatizada + manual | Un destino `EN_REVISION` no aparece en `GET /api/destinos`; tras `POST /aprobar` aparece con sus próximas salidas. |
| 2 | **Propiedad de recursos (RF01/RF03)** | Automatizada (API) | `operador2` intenta editar un destino de `operador` → **`403`** y los datos no cambian. |
| 3 | **Último cupo concurrente (RF04)** | Automatizada (`Promise.all`) | Dos visitantes piden simultáneamente el último cupo → uno recibe **`201`**, el otro **`409`**; `cupos_disponibles` queda en **`0`**. |
| 4 | **Cancelación repetida (RF04)** | Automatizada (API) | Cancelar una reserva de 2 cupos y repetir la petición → se liberan exactamente **2** cupos, no 4. |
| 5 | **Reinicio y reconexión offline (RF05/RF06)** | Automatizada (idempotencia) + manual en app | Reseña creada sin red + reinicio de la app → itinerario visible y reseña `PENDIENTE`; al reconectar y reenviar existe **una sola** reseña en el servidor. |
| 6 | **Indicadores y moderación (RF07)** | Automatizada (API) + manual | Con 2 salidas (capacidad 4 y 6) y 5 cupos confirmados/asistidos → ocupación **`50%`**. Ocultar una reseña la excluye del promedio; sin reseñas visibles o capacidad 0 → **`"Sin datos"`**. |

**Definición de terminado:** los 6 escenarios exigidos en verde en `backend/tests/acceptance.test.js` (el archivo incluye además una prueba de regresión), `npm run build` en `movil/` sin errores, esta spec sin contradicciones internas y las decisiones D-001 / D-002 aplicadas en código y documentación.

---

## 7. Fuera de alcance

- Pasarela de pagos y facturación.
- Notificaciones push.
- Chat entre visitante y operador.
- Panel web de administración (solo app móvil).
- Internacionalización (solo español).
- **Visualización 3D con Three.js.** Descartada en favor de Chart.js 4 (ver decisión RF07.5 y §8).
- **Compilación nativa Android (`.apk` / Android Studio).** Descartada por decisión D-004: no se genera proyecto nativo Android ni APK; la app se desarrolla y prueba en navegador con `ionic serve` + DevTools y se despliega como aplicación web en Render.

---

## 8. Registro de decisiones

| ID | Fecha | Decisión | Estado | Fundamento |
|---|---|---|---|---|
| **D-001** | 2026-12-14 | **Chart.js 4** como biblioteca oficial del dashboard de indicadores (RF07.5). | Aceptada | Los indicadores requieren visualizaciones estadísticas bidimensionales (barras, líneas, circulares) que permiten interpretar y comparar datos de forma clara e interactiva. Menor complejidad de implementación y compatibilidad con las dependencias actuales frente a Three.js. |
| **D-002** | 2026-12-14 | **Three.js fuera del alcance** de la implementación actual (RF07.6). | Aceptada | El enunciado original lo menciona como alternativa 3D; no aporta valor funcional a los indicadores definidos en RF07.1–RF07.4 y añadiría peso y complejidad innecesarios. |
| **D-003** | 2026-12-15 | **Se mantiene Ionic 9.1.0 con Angular 22.3.2** (última versión estable) en lugar de Ionic 7.2.0. | Aceptada | El caso de estudio fija Ionic 7.2.0, pero la app ya cumple todos los RF sobre la versión actual. Migrar exigiría bajar Angular a 16/17 y reescribir shell, guards, `@if`, `inject` y signals, con riesgo alto de romper lo verificado y sin beneficio funcional. La desviación se justifica por escrito ante el docente. |
| **D-004** | 2026-12-14 | **Sin Android Studio ni `.apk`: ejecución web con `ionic serve`, pruebas offline en DevTools y despliegue en Render.** | Aceptada | Para desarrollar, probar el flujo offline en el navegador y desplegar la web en Render no se necesita Android Studio ni compilar un `.apk`. Con `ionic serve` y las DevTools del navegador (simulando cortes de red y recargando la app) se valida todo el flujo offline usando los fallbacks web de `@capacitor/preferences` y `@capacitor/network`. Se elimina `movil/android/`, `@capacitor/android` y la configuración de build Android. |
| **D-005** | 2026-12-14 | **Sistema visual replicado por tokens en `variables.scss`, clases en `global.scss`, fuentes Fontsource locales (`Quicksand` + `Lobster Two`), componentes `OnPush` de 4 archivos y formas decorativas de viaje.** | Aceptada | Unifica identidad visual, accesibilidad (contraste AA `#1a1a1a` sobre colores de marca, foco `:focus-visible`, textos+iconos en estados) y organización estricta de componentes standalone (`input()`, `output()`, `signal()`), adaptando portada y formas decorativas al dominio turístico de El Oro. |

**Efecto sobre el alcance:** la app no incluye escenas WebGL ni gráficos 3D. El dashboard cumple RF07 con gráficas 2D de Chart.js sobre fondo claro, sin degradados.

## 9. Glosario

| Término | Significado |
|---|---|
| **Salida** | Instancia programada de visita a un destino, con fecha, cierre de reservas y capacidad. |
| **Cupo** | Unidad de aforo de una salida; se descuenta al reservar y se libera al cancelar. |
| **Idempotencia** | Propiedad por la que repetir una petición con la misma clave no produce efectos duplicados. |
| **Itinerario** | Lista personal y offline de destinos guardados por el visitante. |
| **Cola de reseñas** | Almacén local persistente de reseñas pendientes de sincronizar. |

---

## 10. Trazabilidad con el caso de estudio

**Documento fuente:** `Caso_de_estudio_Ionic_Rutas_de_El_Oro.docx` — *Prueba de Programación Móvil*.

### 10.1 Restricciones y entregables

| Restricción del caso de estudio | Estado | Evidencia / brecha |
|---|---|---|
| App con **Ionic y Angular** | ✅ Cumple | `@ionic/angular 9.1.0` + `@angular/core 22.3.2` |
| **Ionic 7.2.0** con Angular compatible | ⚠️ **Desviación justificada (D-003)** | Ionic 9.1.0 + Angular 22.3.2; se mantiene la última versión y se justifica por escrito |
| Formularios reactivos, rutas protegidas y servicios tipados | ✅ Cumple | `ReactiveFormsModule`, `authGuard`/`roleGuard`, servicios tipados |
| Componentes Ionic para carga, vacío, validación y errores | ✅ Cumple | `ion-spinner`, estados vacíos, `errorText`, `ion-toast` |
| Demostración en **dispositivo o emulador Android con Capacitor** | ⚠️ **Desviación aplicada (D-004)** | Se descarta Android Studio y la compilación de `.apk`. La app se ejecuta y demuestra en navegador (`ionic serve` + DevTools para cortes de red y recarga) y se despliega como web en Render. Brecha **B-02** cerrada |
| API REST con backend y base de datos justificados | ✅ Cumple | Express 5 + PostgreSQL 17.5 |
| Rutas documentadas en **OpenAPI** | ✅ Cumple | 27 operaciones, 38 esquemas, 0 `$ref` roto; todas las respuestas con esquema (B-03 cerrada) |
| Esquema/migraciones y datos semilla reproducibles | ✅ Cumple | `db/schema.sql`, `db/seed.js` |
| Modelo mínimo: Usuario, Destino, Categoría, Salida, Reserva, Reseña | ✅ Cumple | 7 tablas, incluida `historial_moderacion` |
| Itinerario y cola de reseñas sobreviven al cierre | ✅ Cumple (código) | `@capacitor/preferences` por `userId`; falta evidencia manual. Brecha **B-04** |
| Registrar actor, fecha y motivo en devoluciones/ocultamientos | ✅ Cumple | `historial_moderacion` + campos de auditoría |
| Reservas atómicas, `409` en último cupo e idempotencia | ✅ Cumple | `FOR UPDATE`, test 3 |
| Una reseña por reserva, idempotencia y conservación de texto/motivo | ✅ Cumple | `UNIQUE (reserva_id)`, tests 5 y 6, cola offline |
| Hash de contraseñas y secretos fuera del repositorio | ✅ Cumple (config) | `bcryptjs`; `.env` en `.gitignore` del backend |
| Cerrar sesión y aislar datos locales por cuenta | ✅ Cumple | `auth.service.logout()` + claves por `userId` |
| Etiquetas y estados por texto además de color | ✅ Cumple | `label`, `errorText`, badges con texto explícito |
| **6 pruebas de aceptación** | ⚠️ 5/6 automatizadas | La prueba de **reinicio/reconexión offline** es manual y no tiene evidencia. Brecha **B-04** |
| Automatizar al menos propiedad, concurrencia y cancelación repetida | ✅ Cumple | Tests 2, 3 y 4 |
| Repositorio con cliente, servidor, seed y README | ✅ Cumple | Repositorio raíz inicializado con `.gitignore` y `movil/.git` eliminado (B-05 cerrada) |
| Evidencias de las 6 pruebas y demostración ≤ 10 min | ❌ **No cumple** | No hay capturas, videos ni guion de demo. Brecha **B-06** |
| Diagrama de datos y de estados de reserva | ✅ Cumple | §3 y §5 de esta spec |

### 10.2 Brechas abiertas

| ID | Brecha | Acción propuesta |
|---|---|---|
| **B-01** | Versión Ionic 9.1.0 en lugar de 7.2.0 | **Cerrada por D-003:** se mantiene 9.1.0; solo falta entregar la justificación escrita al docente |
| **B-02** | Compilación APK / Android Studio | **Cerrada por D-004:** no se utiliza Android Studio ni `.apk`. Se eliminaron `movil/android/`, `@capacitor/android` y `environment.android.ts`; se desarrolla y prueba en navegador (`ionic serve` + DevTools) y se despliega en Render |
| **B-03** | OpenAPI sin esquemas de respuesta completos | **Cerrada:** 27 operaciones con esquema de respuesta y 38 esquemas validados |
| **B-04** | Evidencia offline (reinicio + reconexión) | Ejecutar el escenario 5 y guardar capturas/log |
| **B-05** | Repo raíz no inicializado | **Cerrada:** `movil/.git` eliminado, `.gitignore` raíz creado (`node_modules/`, `.env`, `www/`, `.angular/`) y repositorio inicializado en la raíz |
| **B-06** | Sin evidencias ni demo | Generar capturas de las 6 pruebas y guion de demo ≤ 10 min |

> **Nota:** B-01, B-02, B-03 y B-05 quedaron cerradas por las decisiones D-003 (Ionic 9.1.0), D-004 (ejecución web con `ionic serve` + DevTools y despliegue en Render, sin Android Studio ni `.apk`), el contrato OpenAPI completo y la configuración del repositorio raíz. B-04 y B-06 siguen abiertas y registradas en [`tasks.md`](./tasks.md) (Fase 8); su detalle técnico está en [`plan.md`](./plan.md) §10. Nada se declara cumplido sin evidencia.
