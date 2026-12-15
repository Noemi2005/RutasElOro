const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const usuarioModel = require('../models/usuario.model');
const { AppError } = require('../middlewares/error.middleware');

function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      nombre: user.nombre,
      rol: user.rol,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

async function register({ nombre, email, password }) {
  if (!nombre || !nombre.trim() || !email || !email.trim() || !password || password.length < 4) {
    throw new AppError('Nombre, correo válido y contraseña (mínimo 4 caracteres) son obligatorios', 400);
  }

  const existing = await usuarioModel.findByEmail(email.trim());
  if (existing) {
    throw new AppError('El correo electrónico ya está registrado', 409);
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await usuarioModel.create({
    nombre: nombre.trim(),
    email: email.trim().toLowerCase(),
    passwordHash,
    rol: 'VISITANTE',
  });

  const token = signToken(user);
  return { token, usuario: user };
}

async function login({ email, password }) {
  if (!email || !password) {
    throw new AppError('Correo y contraseña requeridos', 400);
  }

  const user = await usuarioModel.findByEmail(email.trim());
  if (!user) {
    throw new AppError('Credenciales inválidas', 401);
  }

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    throw new AppError('Credenciales inválidas', 401);
  }

  const safeUser = {
    id: user.id,
    nombre: user.nombre,
    email: user.email,
    rol: user.rol,
    created_at: user.created_at,
  };

  const token = signToken(safeUser);
  return { token, usuario: safeUser };
}

async function me(userId) {
  const user = await usuarioModel.findById(userId);
  if (!user) {
    throw new AppError('Usuario no encontrado', 404);
  }
  return user;
}

module.exports = { register, login, me };
