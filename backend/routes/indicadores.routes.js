const express = require('express');
const indicadoresController = require('../controllers/indicadores.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const { authorizeRoles } = require('../middlewares/role.middleware');

const router = express.Router();

router.get('/admin/indicadores', authenticate, authorizeRoles('ADMIN'), indicadoresController.getIndicadores);

module.exports = router;
