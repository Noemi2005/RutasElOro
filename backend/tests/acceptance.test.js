import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import path from 'path';
import dotenv from 'dotenv';
import app from '../app.js';
import { seed } from '../db/seed.js';
import { pool } from '../config/db.js';

dotenv.config({ path: path.join(process.cwd(), '.env') });

async function loginAs(email, password) {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  expect(res.status).toBe(200);
  return { token: res.body.token, usuario: res.body.usuario };
}

describe('Pruebas de Aceptación — Rutas de El Oro API', () => {
  let visitante1;
  let visitante2;
  let operador1;
  let operador2;
  let admin;
  let categoriaId;

  beforeAll(async () => {
    await seed();
    visitante1 = await loginAs('visitante@gmail.com', 'visitante');
    visitante2 = await loginAs('visitante2@gmail.com', 'visitante');
    operador1 = await loginAs('operador@gmail.com', 'operador');
    operador2 = await loginAs('operador2@gmail.com', 'operador');
    admin = await loginAs('admin@gmail.com', 'admin');

    const catRes = await request(app).get('/api/categorias');
    expect(catRes.status).toBe(200);
    categoriaId = catRes.body.categorias[0].id;
  });

  afterAll(async () => {
    await pool.end();
  });

  it('1. Publicación: un destino en revisión permanece fuera del catálogo y tras aprobarlo aparece con sus próximas salidas', async () => {
    // Operador crea destino en BORRADOR
    const createRes = await request(app)
      .post('/api/destinos')
      .set('Authorization', `Bearer ${operador1.token}`)
      .send({
        categoriaId,
        titulo: 'Mirador El Calvario Prueba',
        descripcion: 'Destino de prueba para verificar el flujo de revisión y publicación.',
        canton: 'Arenillas',
        imagenUrl: 'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=800&q=80',
        latitud: -3.5501,
        longitud: -80.0602,
      });
    expect(createRes.status).toBe(201);
    const destinoId = createRes.body.destino.id;

    // Programar próxima salida
    const futureSalida = new Date(Date.now() + 72 * 3600 * 1000).toISOString();
    const futureCierre = new Date(Date.now() + 48 * 3600 * 1000).toISOString();
    const salidaRes = await request(app)
      .post(`/api/destinos/${destinoId}/salidas`)
      .set('Authorization', `Bearer ${operador1.token}`)
      .send({
        fechaSalida: futureSalida,
        fechaCierreReservas: futureCierre,
        capacidadTotal: 5,
      });
    expect(salidaRes.status).toBe(201);

    // Enviar a revisión
    const revRes = await request(app)
      .post(`/api/destinos/${destinoId}/enviar-revision`)
      .set('Authorization', `Bearer ${operador1.token}`);
    expect(revRes.status).toBe(200);
    expect(revRes.body.destino.estado).toBe('EN_REVISION');

    // Verificar que NO está en el catálogo público
    const catBefore = await request(app).get('/api/destinos?q=Calvario%20Prueba');
    expect(catBefore.status).toBe(200);
    expect(catBefore.body.items.some((d) => d.id === destinoId)).toBe(false);

    // Admin aprueba
    const approveRes = await request(app)
      .post(`/api/admin/destinos/${destinoId}/aprobar`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.destino.estado).toBe('PUBLICADO');

    // Verificar que AHORA sí aparece en catálogo y detalle con su salida
    const catAfter = await request(app).get('/api/destinos?q=Calvario%20Prueba');
    expect(catAfter.status).toBe(200);
    expect(catAfter.body.items.some((d) => d.id === destinoId)).toBe(true);

    const detAfter = await request(app).get(`/api/destinos/${destinoId}`);
    expect(detAfter.status).toBe(200);
    expect(detAfter.body.destino.salidas.length).toBe(1);
  });

  it('2. Propiedad de recursos: el operador B intenta editar un destino de A -> API devuelve 403 y el destino conserva sus datos', async () => {
    const misDestinos = await request(app)
      .get('/api/operador/destinos')
      .set('Authorization', `Bearer ${operador1.token}`);
    const destinoA = misDestinos.body.destinos[0];
    const originalTitle = destinoA.titulo;

    const editAttempt = await request(app)
      .put(`/api/destinos/${destinoA.id}`)
      .set('Authorization', `Bearer ${operador2.token}`)
      .send({ titulo: 'Título Hackeado por Operador B' });

    expect(editAttempt.status).toBe(403);

    const checkRes = await request(app)
      .get(`/api/destinos/${destinoA.id}`)
      .set('Authorization', `Bearer ${operador1.token}`);
    expect(checkRes.status).toBe(200);
    expect(checkRes.body.destino.titulo).toBe(originalTitle);
  });

  it('3. Último cupo concurrente: dos visitantes compiten por el último cupo -> 201 y 409, cupos en 0, e idempotencia', async () => {
    // Crear destino publicado y salida con capacidad 1
    const dRes = await request(app)
      .post('/api/destinos')
      .set('Authorization', `Bearer ${operador1.token}`)
      .send({
        categoriaId,
        titulo: 'Ruta Concurrencia Último Cupo',
        descripcion: 'Prueba de concurrencia atómica.',
        canton: 'Huaquillas',
        imagenUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80',
        latitud: -3.475,
        longitud: -80.23,
      });
    const destinoId = dRes.body.destino.id;
    await request(app)
      .post(`/api/destinos/${destinoId}/enviar-revision`)
      .set('Authorization', `Bearer ${operador1.token}`);
    await request(app)
      .post(`/api/admin/destinos/${destinoId}/aprobar`)
      .set('Authorization', `Bearer ${admin.token}`);

    const sRes = await request(app)
      .post(`/api/destinos/${destinoId}/salidas`)
      .set('Authorization', `Bearer ${operador1.token}`)
      .send({
        fechaSalida: new Date(Date.now() + 72 * 3600 * 1000).toISOString(),
        fechaCierreReservas: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
        capacidadTotal: 1,
      });
    const salidaId = sRes.body.salida.id;

    // Dos solicitudes simultáneas
    const [r1, r2] = await Promise.all([
      request(app)
        .post('/api/reservas')
        .set('Authorization', `Bearer ${visitante1.token}`)
        .set('Idempotency-Key', 'test-race-v1')
        .send({ salidaId, cantidadCupos: 1 }),
      request(app)
        .post('/api/reservas')
        .set('Authorization', `Bearer ${visitante2.token}`)
        .set('Idempotency-Key', 'test-race-v2')
        .send({ salidaId, cantidadCupos: 1 }),
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    // Verificar que los cupos quedaron en 0
    const det = await request(app).get(`/api/destinos/${destinoId}`);
    expect(det.body.destino.salidas[0].cupos_disponibles).toBe(0);

    // Repetir con la misma clave de idempotencia del ganador devuelve 200 sin crear segunda reserva
    const winner = r1.status === 201 ? { token: visitante1.token, key: 'test-race-v1', id: r1.body.reserva.id } : { token: visitante2.token, key: 'test-race-v2', id: r2.body.reserva.id };
    const replay = await request(app)
      .post('/api/reservas')
      .set('Authorization', `Bearer ${winner.token}`)
      .set('Idempotency-Key', winner.key)
      .send({ salidaId, cantidadCupos: 1 });
    expect(replay.status).toBe(200);
    expect(replay.body.reserva.id).toBe(winner.id);
    expect(replay.body.idempotent).toBe(true);
  });

  it('4. Cancelación repetida: cancelar dos veces una reserva de 2 cupos libera exactamente 2 cupos', async () => {
    const dRes = await request(app)
      .post('/api/destinos')
      .set('Authorization', `Bearer ${operador1.token}`)
      .send({
        categoriaId,
        titulo: 'Ruta Cancelación Idempotente',
        descripcion: 'Prueba de cancelación repetida.',
        canton: 'Machala',
        imagenUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80',
        latitud: -3.258,
        longitud: -79.955,
      });
    const destinoId = dRes.body.destino.id;
    await request(app)
      .post(`/api/destinos/${destinoId}/enviar-revision`)
      .set('Authorization', `Bearer ${operador1.token}`);
    await request(app)
      .post(`/api/admin/destinos/${destinoId}/aprobar`)
      .set('Authorization', `Bearer ${admin.token}`);

    const sRes = await request(app)
      .post(`/api/destinos/${destinoId}/salidas`)
      .set('Authorization', `Bearer ${operador1.token}`)
      .send({
        fechaSalida: new Date(Date.now() + 72 * 3600 * 1000).toISOString(),
        fechaCierreReservas: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
        capacidadTotal: 5,
      });
    const salidaId = sRes.body.salida.id;

    // Reservar 2 cupos -> quedan 3
    const resCreate = await request(app)
      .post('/api/reservas')
      .set('Authorization', `Bearer ${visitante1.token}`)
      .set('Idempotency-Key', 'test-cancel-idemp')
      .send({ salidaId, cantidadCupos: 2 });
    expect(resCreate.status).toBe(201);
    const reservaId = resCreate.body.reserva.id;

    // Primera cancelación
    const cancel1 = await request(app)
      .post(`/api/reservas/${reservaId}/cancelar`)
      .set('Authorization', `Bearer ${visitante1.token}`);
    expect(cancel1.status).toBe(200);
    expect(cancel1.body.reserva.estado).toBe('CANCELADA');

    // Segunda cancelación (repetida)
    const cancel2 = await request(app)
      .post(`/api/reservas/${reservaId}/cancelar`)
      .set('Authorization', `Bearer ${visitante1.token}`);
    expect(cancel2.status).toBe(200);
    expect(cancel2.body.alreadyCanceled).toBe(true);

    // Cupos disponibles deben ser exactamente 5 (solo se liberaron 2 una vez)
    const det = await request(app).get(`/api/destinos/${destinoId}`);
    expect(det.body.destino.salidas[0].cupos_disponibles).toBe(5);
  });

  it('5. Reseña idempotente tras asistencia: reenvío con mismo identificador crea una sola reseña', async () => {
    const misReservas = await request(app)
      .get('/api/reservas/mias')
      .set('Authorization', `Bearer ${visitante1.token}`);
    const reservaAsistida = misReservas.body.reservas.find(
      (r) => r.estado === 'ASISTIDA' && !r.resena_id
    );
    expect(reservaAsistida).toBeTruthy();

    const key = 'offline-review-uuid-123';
    const first = await request(app)
      .post('/api/resenas')
      .set('Authorization', `Bearer ${visitante1.token}`)
      .set('Idempotency-Key', key)
      .send({
        reservaId: reservaAsistida.id,
        calificacion: 4,
        comentario: 'Reseña creada sin conexión y sincronizada al reconectar.',
      });
    expect(first.status).toBe(201);

    const retry = await request(app)
      .post('/api/resenas')
      .set('Authorization', `Bearer ${visitante1.token}`)
      .set('Idempotency-Key', key)
      .send({
        reservaId: reservaAsistida.id,
        calificacion: 4,
        comentario: 'Reseña creada sin conexión y sincronizada al reconectar.',
      });
    expect(retry.status).toBe(200);
    expect(retry.body.idempotent).toBe(true);
    expect(retry.body.resena.id).toBe(first.body.resena.id);
  });

  it('6. Indicadores: 2 salidas (capacidad 4 y 6) con 5 cupos confirmados/asistidos = 50% y ocultar reseña la excluye del promedio', async () => {
    const cantonTest = 'Balsas';
    const dRes = await request(app)
      .post('/api/destinos')
      .set('Authorization', `Bearer ${operador1.token}`)
      .send({
        categoriaId,
        titulo: 'Ruta Indicadores Balsas',
        descripcion: 'Destino dedicado para probar cálculo exacto de KPIs.',
        canton: cantonTest,
        imagenUrl: 'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=800&q=80',
        latitud: -3.760,
        longitud: -79.826,
      });
    const destinoId = dRes.body.destino.id;
    await request(app)
      .post(`/api/destinos/${destinoId}/enviar-revision`)
      .set('Authorization', `Bearer ${operador1.token}`);
    await request(app)
      .post(`/api/admin/destinos/${destinoId}/aprobar`)
      .set('Authorization', `Bearer ${admin.token}`);

    // Salida 1 (capacidad 4) y Salida 2 (capacidad 6) -> total capacidad 10
    const s1 = await request(app)
      .post(`/api/destinos/${destinoId}/salidas`)
      .set('Authorization', `Bearer ${operador1.token}`)
      .send({
        fechaSalida: new Date(Date.now() + 96 * 3600 * 1000).toISOString(),
        fechaCierreReservas: new Date(Date.now() + 72 * 3600 * 1000).toISOString(),
        capacidadTotal: 4,
      });
    const s2 = await request(app)
      .post(`/api/destinos/${destinoId}/salidas`)
      .set('Authorization', `Bearer ${operador1.token}`)
      .send({
        fechaSalida: new Date(Date.now() + 120 * 3600 * 1000).toISOString(),
        fechaCierreReservas: new Date(Date.now() + 96 * 3600 * 1000).toISOString(),
        capacidadTotal: 6,
      });

    // Reservar 2 en s1 y 3 en s2 -> total 5 cupos ocupados de 10 = 50%
    const r1 = await request(app)
      .post('/api/reservas')
      .set('Authorization', `Bearer ${visitante1.token}`)
      .set('Idempotency-Key', 'kpi-r1')
      .send({ salidaId: s1.body.salida.id, cantidadCupos: 2 });
    const r2 = await request(app)
      .post('/api/reservas')
      .set('Authorization', `Bearer ${visitante2.token}`)
      .set('Idempotency-Key', 'kpi-r2')
      .send({ salidaId: s2.body.salida.id, cantidadCupos: 3 });

    expect(r1.status).toBe(201);
    expect(r2.status).toBe(201);

    // Simular asistencia para crear 2 reseñas (5 y 1 -> promedio 3.0) y luego ocultar la de 1 (-> promedio 5.0)
    await pool.query(`UPDATE reservas SET estado = 'ASISTIDA', asistida_en = NOW() WHERE id IN ($1, $2)`, [
      r1.body.reserva.id,
      r2.body.reserva.id,
    ]);

    const rev1 = await request(app)
      .post('/api/resenas')
      .set('Authorization', `Bearer ${visitante1.token}`)
      .set('Idempotency-Key', 'kpi-rev-1')
      .send({ reservaId: r1.body.reserva.id, calificacion: 5, comentario: 'Excelente' });
    const rev2 = await request(app)
      .post('/api/resenas')
      .set('Authorization', `Bearer ${visitante2.token}`)
      .set('Idempotency-Key', 'kpi-rev-2')
      .send({ reservaId: r2.body.reserva.id, calificacion: 1, comentario: 'Comentario spam' });

    const kpiBefore = await request(app)
      .get(`/api/admin/indicadores?canton=${cantonTest}`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(kpiBefore.status).toBe(200);
    expect(kpiBefore.body.porcentajeOcupacion).toBe(50);
    expect(kpiBefore.body.calificacionPromedio).toBe(3);

    // Ocultar reseña de calificación 1
    const hideRes = await request(app)
      .post(`/api/admin/resenas/${rev2.body.resena.id}/ocultar`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ motivo: 'Contenido inapropiado' });
    expect(hideRes.status).toBe(200);

    const kpiAfter = await request(app)
      .get(`/api/admin/indicadores?canton=${cantonTest}`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(kpiAfter.status).toBe(200);
    expect(kpiAfter.body.calificacionPromedio).toBe(5);
    expect(kpiAfter.body.totalResenasVisibles).toBe(1);

    // Sin datos cuando no hay salidas para un cantón inexistente
    const kpiEmpty = await request(app)
      .get('/api/admin/indicadores?canton=CantonSinSalidas')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(kpiEmpty.status).toBe(200);
    expect(kpiEmpty.body.porcentajeOcupacion).toBeNull();
    expect(kpiEmpty.body.porcentajeOcupacionTexto).toBe('Sin datos');
    expect(kpiEmpty.body.calificacionPromedio).toBeNull();
    expect(kpiEmpty.body.calificacionPromedioTexto).toBe('Sin datos');

    expect(rev1.status).toBe(201);
  });

  it('7. Editar salida con reservas activas: reenviar el mismo aforo conserva los cupos disponibles y cambiar el aforo devuelve 409', async () => {
    const dRes = await request(app)
      .post('/api/destinos')
      .set('Authorization', `Bearer ${operador1.token}`)
      .send({
        categoriaId,
        titulo: 'Ruta Edición de Salida',
        descripcion: 'Destino para verificar que editar fechas no reinicia los cupos.',
        canton: 'Pasaje',
        imagenUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80',
        latitud: -3.325,
        longitud: -79.805,
      });
    const destinoId = dRes.body.destino.id;
    await request(app)
      .post(`/api/destinos/${destinoId}/enviar-revision`)
      .set('Authorization', `Bearer ${operador1.token}`);
    await request(app)
      .post(`/api/admin/destinos/${destinoId}/aprobar`)
      .set('Authorization', `Bearer ${admin.token}`);

    const fechaSalida = new Date(Date.now() + 96 * 3600 * 1000).toISOString();
    const fechaCierre = new Date(Date.now() + 72 * 3600 * 1000).toISOString();
    const sRes = await request(app)
      .post(`/api/destinos/${destinoId}/salidas`)
      .set('Authorization', `Bearer ${operador1.token}`)
      .send({ fechaSalida, fechaCierreReservas: fechaCierre, capacidadTotal: 5 });
    const salidaId = sRes.body.salida.id;

    const reserva = await request(app)
      .post('/api/reservas')
      .set('Authorization', `Bearer ${visitante1.token}`)
      .set('Idempotency-Key', 'test-edit-salida')
      .send({ salidaId, cantidadCupos: 2 });
    expect(reserva.status).toBe(201);

    // Reenviar el mismo aforo no debe reiniciar cupos_disponibles (3 restantes)
    const noOp = await request(app)
      .put(`/api/salidas/${salidaId}`)
      .set('Authorization', `Bearer ${operador1.token}`)
      .send({ fechaSalida, fechaCierreReservas: fechaCierre, capacidadTotal: 5 });
    expect(noOp.status).toBe(200);
    expect(noOp.body.salida.cupos_disponibles).toBe(3);

    // Cambiar el aforo con reservas activas debe bloquearse
    const capChange = await request(app)
      .put(`/api/salidas/${salidaId}`)
      .set('Authorization', `Bearer ${operador1.token}`)
      .send({ capacidadTotal: 8 });
    expect(capChange.status).toBe(409);

    const det = await request(app).get(`/api/destinos/${destinoId}`);
    const salidaFinal = det.body.destino.salidas.find((s) => s.id === salidaId);
    expect(salidaFinal.cupos_disponibles).toBe(3);
  });
});
