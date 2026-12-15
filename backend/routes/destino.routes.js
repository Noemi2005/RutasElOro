const express = require('express');
const destinoController = require('../controllers/destino.controller');
const { authenticate, optionalAuth } = require('../middlewares/auth.middleware');
const { authorizeRoles } = require('../middlewares/role.middleware');

const router = express.Router();

// Catálogo público y utilidades
router.get('/categorias', destinoController.listCategorias);
router.get('/cantones', destinoController.listCantones);
router.get('/destinos', optionalAuth, destinoController.listCatalogo);
router.get('/destinos/:id', optionalAuth, destinoController.getDetalle);

// Operador y Administrador (CRUD destinos)
router.get('/operador/destinos', authenticate, authorizeRoles('OPERADOR'), destinoController.listOperadorDestinos);
router.post('/destinos', authenticate, authorizeRoles('OPERADOR', 'ADMIN'), destinoController.createDestino);
router.put('/destinos/:id', authenticate, authorizeRoles('OPERADOR', 'ADMIN'), destinoController.updateDestino);
router.post('/destinos/:id/enviar-revision', authenticate, authorizeRoles('OPERADOR'), destinoController.enviarARevision);

// Administrador
router.get('/admin/destinos', authenticate, authorizeRoles('ADMIN'), destinoController.listAdminDestinos);
router.post('/admin/destinos/:id/aprobar', authenticate, authorizeRoles('ADMIN'), destinoController.aprobarDestino);
router.post('/admin/destinos/:id/devolver', authenticate, authorizeRoles('ADMIN'), destinoController.devolverDestino);
router.post('/admin/destinos/:id/archivar', authenticate, authorizeRoles('ADMIN'), destinoController.archivarDestino);

module.exports = router;
