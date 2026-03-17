// controllers/auth.controller.js
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const db = require("../config/db.config");
const { getRolById, findByCorreo } = require("../models/usuario.models");
const { establecerCookieSegura, limpiarCookieAuth, establecerCookieRefresh } = require("../middlewares/auth.middlewares");

function generarTokens(usuario) {
  const accessToken = jwt.sign(
    {
      id_usuario: usuario.id_usuario,
      id_empresa: usuario.id_empresa,
      id_sucursal: usuario.id_sucursal,
      id_rol: usuario.id_rol,
      rol: usuario.rol,
      nombre: usuario.nombre,
      correo: usuario.correo,
      empresa_nombre: usuario.empresa_nombre,
      sucursal_nombre: usuario.sucursal_nombre,
      tipo: 'access'
    },
    process.env.JWT_SECRET,
    { expiresIn: '15m' }
  );

  const refreshToken = jwt.sign(
    {
      id_usuario: usuario.id_usuario,
      tipo: 'refresh'
    },
    process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET + '_refresh',
    { expiresIn: '7d' }
  );

  return { accessToken, refreshToken };
}

async function login(req, res) {
  if (!req.body) {
    return res.status(400).json({ 
      success: false,
      message: "Cuerpo de la solicitud no recibido"
    });
  }
  
  const { correo, contraseña_hash } = req.body;

  if (!correo || !contraseña_hash) {
    return res.status(400).json({ 
      success: false,
      message: "Correo y contraseña son requeridos"
    });
  }

  try {
    // Buscar usuario con datos de empresa y sucursal
    const user = await findByCorreo(correo);
    if (!user) {
      return res.status(401).json({ 
        success: false,
        message: "Credenciales inválidas" 
      });
    }

    // Validar contraseña
    const match = await bcrypt.compare(contraseña_hash, user.contraseña_hash);
    if (!match) {
      return res.status(401).json({ 
        success: false,
        message: "Credenciales inválidas" 
      });
    }

    const rol = await getRolById(user.id_rol);

    const usuarioData = {
      id_usuario: user.id_usuario,
      id_empresa: user.id_empresa,
      id_sucursal: user.id_sucursal,
      id_rol: user.id_rol,
      rol,
      nombre: user.nombre,
      correo: user.correo,
      empresa_nombre: user.empresa_nombre,
      sucursal_nombre: user.sucursal_nombre,
      plan: user.plan
    };

    const { accessToken, refreshToken } = generarTokens(usuarioData);

    establecerCookieSegura(res, 'auth_token', accessToken,
      { maxAge: 15 * 60 * 1000 } // 15 minutos
    );
    establecerCookieRefresh(res, 'refresh_token', refreshToken, {
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 días siempre
    });

    res.json({
      success: true,
      user: {
        id: user.id_usuario,
        nombre: user.nombre,
        rol,
        id_rol: user.id_rol,
        correo: user.correo,
        id_empresa: user.id_empresa,
        empresa_nombre: user.empresa_nombre,
        id_sucursal: user.id_sucursal,
        sucursal_nombre: user.sucursal_nombre
      }
    });

  } catch (error) {
    console.error("Error en login:", error);
    res.status(500).json({ 
      success: false,
      message: "Error interno del servidor" 
    });
  }
}

async function refreshToken(req, res) {
  try {
    const refreshToken = req.cookies.refresh_token;
    
    if (!refreshToken) {
      return res.status(401).json({
        success: false,
        message: "Refresh token no encontrado"
      });
    }

    const decoded = jwt.verify(
      refreshToken,
      process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET + '_refresh'
    );

    if (decoded.tipo !== 'refresh') {
      return res.status(401).json({
        success: false,
        message: "Token inválido"
      });
    }

    const [rows] = await db.query(`
      SELECT u.*, e.nombre as empresa_nombre, s.nombre as sucursal_nombre
      FROM usuarios u
      INNER JOIN empresas e ON u.id_empresa = e.id_empresa
      LEFT JOIN sucursales s ON u.id_sucursal = s.id_sucursal
      WHERE u.id_usuario = ?
    `, [decoded.id_usuario]);
    
    const user = rows[0];

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Usuario no encontrado"
      });
    }

    const rol = await getRolById(user.id_rol);
    
    const newAccessToken = jwt.sign(
      {
        id_usuario: user.id_usuario,
        id_empresa: user.id_empresa,
        id_sucursal: user.id_sucursal,
        id_rol: user.id_rol,
        rol,
        nombre: user.nombre,
        correo: user.correo,
        empresa_nombre: user.empresa_nombre,
        sucursal_nombre: user.sucursal_nombre,
        tipo: 'access'
      },
      process.env.JWT_SECRET,
      { expiresIn: '15m' }
    );

    establecerCookieSegura(res, 'auth_token', newAccessToken, {
      maxAge: 15 * 60 * 1000
    });

    res.json({
      success: true,
      message: "Token refrescado exitosamente"
    });

  } catch (error) {
    console.error("Error en refreshToken:", error);
    
    if (error.name === 'TokenExpiredError') {
      limpiarCookieAuth(res);
      return res.status(401).json({
        success: false,
        message: "Sesión expirada. Por favor, inicie sesión nuevamente.",
        redirect: '/login'
      });
    }
    
    res.status(401).json({
      success: false,
      message: "Token inválido"
    });
  }
}

async function logout(req, res) {
  try {
    res.clearCookie('auth_token', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/'
    });
    
    res.clearCookie('refresh_token', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/'
    });
    
    res.json({ 
      success: true,
      message: "Sesión cerrada correctamente" 
    });
  } catch (error) {
    console.error("Error en logout:", error);
    res.status(500).json({ 
      success: false,
      message: "Error al cerrar sesión" 
    });
  }
}

async function verifySession(req, res) {
  try {
    res.json({
      success: true,
      user: {
        id: req.user.id_usuario,
        nombre: req.user.nombre,
        rol: req.user.rol,
        id_rol: req.user.id_rol,
        correo: req.user.correo,
        id_empresa: req.user.id_empresa,
        empresa_nombre: req.user.empresa_nombre,
        id_sucursal: req.user.id_sucursal,
        sucursal_nombre: req.user.sucursal_nombre
      }
    });
  } catch (error) {
    console.error("Error en verifySession:", error);
    res.status(500).json({
      success: false,
      message: "Error al verificar sesión"
    });
  }
}

module.exports = { login, logout, verifySession, refreshToken, generarTokens };