const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { pool } = require('../config/db');

async function seed() {
  const client = await pool.connect();
  try {
    console.log('Aplicando esquema SQL...');
    const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
    await client.query(schemaSql);
    await client.query(`ALTER TABLE destinos ADD COLUMN IF NOT EXISTS imagenes JSONB NOT NULL DEFAULT '[]'::jsonb`);

    await client.query('BEGIN');

    // Limpiar datos previos para que el seed sea 100% reproducible
    await client.query(`
      TRUNCATE TABLE historial_moderacion, resenas, reservas, salidas, destinos, categorias, usuarios
      RESTART IDENTITY CASCADE
    `);

    console.log('Insertando usuarios semilla...');
    const hashVisitante = await bcrypt.hash('visitante', 10);
    const hashOperador = await bcrypt.hash('operador', 10);
    const hashAdmin = await bcrypt.hash('admin', 10);

    const usersRes = await client.query(
      `INSERT INTO usuarios (nombre, email, password_hash, rol) VALUES
        ('Visitante Demo', 'visitante@gmail.com', $1, 'VISITANTE'),
        ('Visitante Dos', 'visitante2@gmail.com', $1, 'VISITANTE'),
        ('Operador El Oro', 'operador@gmail.com', $2, 'OPERADOR'),
        ('Operador Sur', 'operador2@gmail.com', $2, 'OPERADOR'),
        ('Administrador General', 'admin@gmail.com', $3, 'ADMIN')
       RETURNING id, email, rol`,
      [hashVisitante, hashOperador, hashAdmin]
    );

    const byEmail = Object.fromEntries(usersRes.rows.map((u) => [u.email, u]));

    console.log('Insertando categorías...');
    const catRes = await client.query(`
      INSERT INTO categorias (nombre, icono) VALUES
        ('Naturaleza', 'leaf-outline'),
        ('Patrimonio Cultural', 'business-outline'),
        ('Playa y Manglar', 'water-outline'),
        ('Aventura', 'trail-sign-outline'),
        ('Gastronomía', 'restaurant-outline')
      RETURNING id, nombre
    `);
    const catByName = Object.fromEntries(catRes.rows.map((c) => [c.nombre, c.id]));

    console.log('Insertando destinos de El Oro...');
    const destinosRes = await client.query(
      `INSERT INTO destinos (operador_id, categoria_id, titulo, descripcion, canton, imagen_url, latitud, longitud, estado, revisado_por, revisado_en) VALUES
        ($1, $3, 'Centro Histórico de Zaruma y Mina El Sexmo',
         'Recorrido guiado por la arquitectura republicana patrimonial de Zaruma, mirador del Cerro El Calvario y visita a la histórica Mina Turística El Sexmo con degustación de café zarumeño.',
         'Zaruma', 'https://images.unsplash.com/photo-1518548419970-58e3b4079ab2?auto=format&fit=crop&w=900&q=80', -3.691400, -79.611700, 'PUBLICADO', $8, NOW()),
        ($1, $4, 'Isla Jambelí y Ruta del Manglar',
         'Navegación desde Puerto Bolívar hacia las playas de Isla Jambelí, observación de aves marinas en el ecosistema de manglar y gastronomía marina local.',
         'Santa Rosa', 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80', -3.237500, -80.044200, 'PUBLICADO', $8, NOW()),
        ($1, $5, 'Bosque Petrificado de Puyango',
         'Caminata interpretativa entre árboles fosilizados de más de 100 millones de años, senderos de bosque seco tropical y pozas naturales del río Puyango.',
         'Las Lajas', 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=900&q=80', -3.882500, -80.080600, 'PUBLICADO', $8, NOW()),
        ($2, $5, 'Reserva Biológica Buenaventura',
         'Avistamiento del perico de El Oro y colibríes endémicos en el bosque nublado de Piñas, con guía especializado en conservación y fotografía de naturaleza.',
         'Piñas', 'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=900&q=80', -3.653100, -79.763900, 'PUBLICADO', $8, NOW()),
        ($2, $6, 'Cascadas de Manuel y Sendero de Buenavista',
         'Ruta de senderismo y aventura hacia las cascadas cristalinas de Pasaje, ideal para turismo comunitario y baño en pozas naturales.',
         'Pasaje', 'https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=900&q=80', -3.325800, -79.806900, 'PUBLICADO', $8, NOW()),
        ($1, $7, 'Ruta Gastronómica del Malecón de Puerto Bolívar',
         'Experiencia culinaria por los muelles tradicionales de Machala con degustación de ceviche de concha prieta y atardecer frente al estero.',
         'Machala', 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=900&q=80', -3.266400, -79.998300, 'EN_REVISION', NULL, NULL)
       RETURNING id, titulo, canton`,
      [
        byEmail['operador@gmail.com'].id,
        byEmail['operador2@gmail.com'].id,
        catByName['Patrimonio Cultural'],
        catByName['Playa y Manglar'],
        catByName['Naturaleza'],
        catByName['Aventura'],
        catByName['Gastronomía'],
        byEmail['admin@gmail.com'].id,
      ]
    );

    const dZaruma = destinosRes.rows[0].id;
    const dJambeli = destinosRes.rows[1].id;
    const dPuyango = destinosRes.rows[2].id;
    const dBuenaventura = destinosRes.rows[3].id;
    const dPasaje = destinosRes.rows[4].id;

    // Inicializar galería de múltiples imágenes para cada destino semilla
    await client.query(`
      UPDATE destinos
      SET imagenes = jsonb_build_array(
        imagen_url,
        'https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=900&q=80',
        'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=900&q=80'
      )
    `);

    console.log('Insertando salidas programadas...');
    const now = Date.now();
    const hour = 3600 * 1000;
    const day = 24 * hour;

    const salidasRes = await client.query(
      `INSERT INTO salidas (destino_id, fecha_salida, fecha_cierre_reservas, capacidad_total, cupos_disponibles) VALUES
        -- Salida 1 (Zaruma): ya iniciada (hace 3 horas) para probar asistencia y reseñas
        ($1, $6, $7, 6, 4),
        -- Salida 2 (Zaruma): próxima con 1 solo cupo disponible (ideal para demo de último cupo)
        ($1, $8, $9, 4, 1),
        -- Salida 3 (Jambelí): próxima con 10 cupos
        ($2, $10, $11, 10, 8),
        -- Salida 4 (Puyango): próxima con 8 cupos
        ($3, $12, $13, 8, 8),
        -- Salida 5 (Buenaventura): próxima con 6 cupos
        ($4, $10, $11, 6, 6),
        -- Salida 6 (Pasaje): próxima con 12 cupos
        ($5, $12, $13, 12, 12)
       RETURNING id, destino_id`,
      [
        dZaruma,
        dJambeli,
        dPuyango,
        dBuenaventura,
        dPasaje,
        new Date(now - 3 * hour).toISOString(),
        new Date(now - 5 * hour).toISOString(),
        new Date(now + 2 * day).toISOString(),
        new Date(now + 1 * day).toISOString(),
        new Date(now + 4 * day).toISOString(),
        new Date(now + 3 * day).toISOString(),
        new Date(now + 7 * day).toISOString(),
        new Date(now + 6 * day).toISOString(),
      ]
    );

    const sZarumaPasada = salidasRes.rows[0].id;
    const sZarumaUltimoCupo = salidasRes.rows[1].id;
    const sJambeli = salidasRes.rows[2].id;

    console.log('Insertando reservas y reseña inicial...');
    const reservasRes = await client.query(
      `INSERT INTO reservas (salida_id, visitante_id, cantidad_cupos, estado, idempotency_key, asistida_en) VALUES
        ($1, $4, 2, 'ASISTIDA', 'seed-reserva-asistida-1', NOW()),
        ($2, $5, 3, 'CONFIRMADA', 'seed-reserva-confirmada-zaruma', NULL),
        ($3, $4, 2, 'CONFIRMADA', 'seed-reserva-confirmada-jambeli', NULL)
       RETURNING id`,
      [
        sZarumaPasada,
        sZarumaUltimoCupo,
        sJambeli,
        byEmail['visitante@gmail.com'].id,
        byEmail['visitante2@gmail.com'].id,
      ]
    );

    // Una reseña visible inicial para Zaruma no ligada a la reserva de visitante1 (dejamos libre la de visitante1 para que pueda probar reseña offline)
    // Creamos una reserva asistida para visitante2 en Zaruma pasada y su reseña
    const resV2 = await client.query(
      `INSERT INTO reservas (salida_id, visitante_id, cantidad_cupos, estado, idempotency_key, asistida_en)
       VALUES ($1, $2, 1, 'ASISTIDA', 'seed-reserva-asistida-v2', NOW())
       RETURNING id`,
      [sZarumaPasada, byEmail['visitante2@gmail.com'].id]
    );
    await client.query(
      `UPDATE salidas SET cupos_disponibles = cupos_disponibles - 1 WHERE id = $1`,
      [sZarumaPasada]
    );

    await client.query(
      `INSERT INTO resenas (reserva_id, destino_id, visitante_id, calificacion, comentario, idempotency_key, visible)
       VALUES ($1, $2, $3, 5, 'Excelente recorrido por Zaruma, el guía conocía toda la historia minera y el café fue espectacular.', 'seed-resena-zaruma-1', TRUE)`,
      [resV2.rows[0].id, dZaruma, byEmail['visitante2@gmail.com'].id]
    );

    await client.query('COMMIT');
    console.log('Seed completado con éxito.');
    console.log('Cuentas disponibles:');
    console.log('  - Visitante: visitante@gmail.com / visitante');
    console.log('  - Operador:  operador@gmail.com / operador');
    console.log('  - Admin:     admin@gmail.com / admin');
    console.log(`Reservas semilla creadas: ${reservasRes.rows.length + 1}`);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error ejecutando seed:', err);
    throw err;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  seed()
    .then(() => pool.end())
    .catch(() => {
      pool.end();
      process.exit(1);
    });
}

module.exports = { seed };
