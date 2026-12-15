-- Esquema de base de datos: Rutas de El Oro
-- gen_random_uuid() es nativo desde PostgreSQL 13, no requiere pgcrypto.
-- (En Render el usuario de la base no siempre puede crear extensiones.)

CREATE TABLE IF NOT EXISTS usuarios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  rol VARCHAR(20) NOT NULL CHECK (rol IN ('VISITANTE', 'OPERADOR', 'ADMIN')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS categorias (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(80) NOT NULL UNIQUE,
  icono VARCHAR(60) NOT NULL DEFAULT 'compass-outline'
);

CREATE TABLE IF NOT EXISTS destinos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  operador_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
  categoria_id INT NOT NULL REFERENCES categorias(id) ON DELETE RESTRICT,
  titulo VARCHAR(160) NOT NULL,
  descripcion TEXT NOT NULL,
  canton VARCHAR(80) NOT NULL,
  imagen_url TEXT NOT NULL,
  imagenes JSONB NOT NULL DEFAULT '[]'::jsonb,
  latitud NUMERIC(9, 6) NOT NULL CHECK (latitud BETWEEN -90 AND 90),
  longitud NUMERIC(9, 6) NOT NULL CHECK (longitud BETWEEN -180 AND 180),
  estado VARCHAR(20) NOT NULL DEFAULT 'BORRADOR' CHECK (estado IN ('BORRADOR', 'EN_REVISION', 'PUBLICADO', 'ARCHIVADO')),
  motivo_revision TEXT,
  revisado_por UUID REFERENCES usuarios(id) ON DELETE SET NULL,
  revisado_en TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_destinos_estado ON destinos(estado);
CREATE INDEX IF NOT EXISTS idx_destinos_canton ON destinos(canton);
CREATE INDEX IF NOT EXISTS idx_destinos_categoria ON destinos(categoria_id);
CREATE INDEX IF NOT EXISTS idx_destinos_operador ON destinos(operador_id);

CREATE TABLE IF NOT EXISTS salidas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  destino_id UUID NOT NULL REFERENCES destinos(id) ON DELETE CASCADE,
  fecha_salida TIMESTAMPTZ NOT NULL,
  fecha_cierre_reservas TIMESTAMPTZ NOT NULL,
  capacidad_total INT NOT NULL CHECK (capacidad_total > 0),
  cupos_disponibles INT NOT NULL CHECK (cupos_disponibles >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_salidas_cupos_validos CHECK (cupos_disponibles <= capacidad_total),
  CONSTRAINT chk_salidas_cierre_antes_salida CHECK (fecha_cierre_reservas <= fecha_salida)
);

CREATE INDEX IF NOT EXISTS idx_salidas_destino ON salidas(destino_id);
CREATE INDEX IF NOT EXISTS idx_salidas_fecha ON salidas(fecha_salida);

CREATE TABLE IF NOT EXISTS reservas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  salida_id UUID NOT NULL REFERENCES salidas(id) ON DELETE RESTRICT,
  visitante_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
  cantidad_cupos INT NOT NULL CHECK (cantidad_cupos > 0),
  estado VARCHAR(20) NOT NULL DEFAULT 'CONFIRMADA' CHECK (estado IN ('CONFIRMADA', 'CANCELADA', 'ASISTIDA')),
  idempotency_key VARCHAR(128) UNIQUE,
  cancelada_en TIMESTAMPTZ,
  asistida_en TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reservas_salida ON reservas(salida_id);
CREATE INDEX IF NOT EXISTS idx_reservas_visitante ON reservas(visitante_id);
CREATE INDEX IF NOT EXISTS idx_reservas_estado ON reservas(estado);

CREATE TABLE IF NOT EXISTS resenas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reserva_id UUID NOT NULL UNIQUE REFERENCES reservas(id) ON DELETE RESTRICT,
  destino_id UUID NOT NULL REFERENCES destinos(id) ON DELETE RESTRICT,
  visitante_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
  calificacion INT NOT NULL CHECK (calificacion BETWEEN 1 AND 5),
  comentario TEXT NOT NULL,
  idempotency_key VARCHAR(128) UNIQUE,
  visible BOOLEAN NOT NULL DEFAULT TRUE,
  motivo_ocultamiento TEXT,
  ocultada_por UUID REFERENCES usuarios(id) ON DELETE SET NULL,
  ocultada_en TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_resenas_destino_visible ON resenas(destino_id, visible);
CREATE INDEX IF NOT EXISTS idx_resenas_visitante ON resenas(visitante_id);

CREATE TABLE IF NOT EXISTS historial_moderacion (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entidad VARCHAR(20) NOT NULL CHECK (entidad IN ('DESTINO', 'RESENA')),
  entidad_id UUID NOT NULL,
  accion VARCHAR(30) NOT NULL,
  actor_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
  motivo TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
