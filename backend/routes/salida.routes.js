const express = require('express');
const salidaController = require('../controllers/salida.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const { authorizeRoles } = require('../middlewares/role.middleware');

const router = express.Router();

router.post('/destinos/:destinoId/salidas', authenticate, authorizeRoles('OPERADOR'), salidaController.createSalida);
router.put('/salidas/:id', authenticate, authorizeRoles('OPERADOR'), salidaController.updateSalida);

module.exports = router;
