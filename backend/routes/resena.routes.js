const express = require('express');
const resenaController = require('../controllers/resena.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const { authorizeRoles } = require('../middlewares/role.middleware');

const router = express.Router();

// Visitante
router.post('/resenas', authenticate, authorizeRoles('VISITANTE'), resenaController.crearResena);
router.put('/resenas/:id', authenticate, authorizeRoles('VISITANTE'), resenaController.editarResena);

// Administrador
router.get('/admin/resenas', authenticate, authorizeRoles('ADMIN'), resenaController.listForAdmin);
router.post('/admin/resenas/:id/ocultar', authenticate, authorizeRoles('ADMIN'), resenaController.ocultarResena);

module.exports = router;
