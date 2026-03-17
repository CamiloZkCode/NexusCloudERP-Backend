// routes/auth.routes.js
const express = require('express');
const router = express.Router();

const { 
  login, 
  logout, 
  verifySession, 
  refreshToken 
} = require('../controllers/auth.controller');

const { verificarToken } = require('../middlewares/auth.middlewares');

router.post('/login', login);
router.post('/logout', logout);
router.get('/verify', verificarToken, verifySession);
router.post('/refresh', refreshToken);

module.exports = router;