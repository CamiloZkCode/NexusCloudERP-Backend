// routes/usuario.routes.js
const express = require('express');
const router = express.Router();

const { 
  registroUsuario,
  editarPerfilUsuario,
  obtenerPerfilUsuario,
  cambiarContrasena,
} = require('../controllers/usuario.controller');

const { verificarToken, verificarRoles } = require('../middlewares/auth.middlewares');

// Rutas públicas
router.post('/registro', registroUsuario); 

// Rutas protegidas (requieren autenticación)
router.get('/perfil/:id', verificarToken, obtenerPerfilUsuario); 
router.put('/perfil/:id', verificarToken, editarPerfilUsuario); 
router.put('/cambiar-contrasena/:id', verificarToken, cambiarContrasena); 

module.exports = router;