const express = require('express');
const reservaController = require('../controllers/reserva.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const { authorizeRoles } = require('../middlewares/role.middleware');

const router = express.Router();

// Visitante
router.get('/reservas/mias', authenticate, authorizeRoles('VISITANTE'), reservaController.listMisReservas);
router.post('/reservas', authenticate, authorizeRoles('VISITANTE'), reservaController.crearReserva);
router.post('/reservas/:id/cancelar', authenticate, authorizeRoles('VISITANTE'), reservaController.cancelarReserva);

// Operador
router.get('/operador/salidas/:salidaId/reservas', authenticate, authorizeRoles('OPERADOR'), reservaController.listReservasBySalida);
router.post('/reservas/:id/asistencia', authenticate, authorizeRoles('OPERADOR'), reservaController.marcarAsistencia);

module.exports = router;
