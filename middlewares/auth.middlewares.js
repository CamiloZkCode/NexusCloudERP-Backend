// middlewares/auth.middlewares.js
const jwt = require('jsonwebtoken');
require('dotenv').config();
const { getRolById } = require("../models/usuario.models");
const db = require("../config/db.config");

// Middleware principal con manejo de refresh token
async function verificarToken(req, res, next) {
  try {
    const accessToken = req.cookies.auth_token;
    
    if (!accessToken) {
      return await intentarRefrescarToken(req, res, next);
    }

    try {
      const decoded = jwt.verify(accessToken, process.env.JWT_SECRET);
      
      if (decoded.tipo !== 'access') {
        throw new Error('Token inválido');
      }
      
      req.user = {
        id_usuario: decoded.id_usuario,
        id_empresa: decoded.id_empresa,
        id_sucursal: decoded.id_sucursal,
        id_rol: decoded.id_rol,
        nombre: decoded.nombre,
        rol: decoded.rol,
        correo: decoded.correo,
        empresa_nombre: decoded.empresa_nombre,
        sucursal_nombre: decoded.sucursal_nombre
      };
      
      return next();
    } catch (accessError) {
      if (accessError.name === 'TokenExpiredError') {
        return await intentarRefrescarToken(req, res, next);
      }
      throw accessError;
    }
    
  } catch (error) {
    console.error('Error en verificación de token:', error.message);
    
    limpiarCookiesAuth(res);
    
    const message = error.name === 'TokenExpiredError' 
      ? 'Sesión expirada' 
      : 'Sesión inválida';
    
    return res.status(401).json({ 
      success: false,
      message,
      redirect: '/login'
    });
  }
}

async function intentarRefrescarToken(req, res, next) {
  const refreshToken = req.cookies.refresh_token;
  
  if (!refreshToken) {
    limpiarCookiesAuth(res);
    return res.status(401).json({
      success: false,
      message: 'Sesión expirada. Por favor, inicie sesión nuevamente.',
      redirect: '/login'
    });
  }
  
  try {
    const decoded = jwt.verify(
      refreshToken,
      process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET + '_refresh'
    );
    
    if (decoded.tipo !== 'refresh') {
      throw new Error('Token inválido');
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
      throw new Error('Usuario no encontrado');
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
    
    req.user = {
      id_usuario: user.id_usuario,
      id_empresa: user.id_empresa,
      id_sucursal: user.id_sucursal,
      id_rol: user.id_rol,
      nombre: user.nombre,
      rol,
      correo: user.correo,
      empresa_nombre: user.empresa_nombre,
      sucursal_nombre: user.sucursal_nombre
    };
    
    return next();
    
  } catch (refreshError) {
    console.error('Error al refrescar token:', refreshError.message);
    limpiarCookiesAuth(res);
    return res.status(401).json({
      success: false,
      message: 'Sesión expirada. Por favor, inicie sesión nuevamente.',
      redirect: '/login'
    });
  }
}

// Función para establecer cookies seguras
function establecerCookieSegura(res, nombre, token, options = {}) {
  const isProduction = process.env.NODE_ENV === 'production';
  
  const cookieOptions = {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'strict' : 'lax',
    maxAge: options.maxAge || 15 * 60 * 1000,
    path: '/',
  };
  
  res.cookie(nombre, token, cookieOptions);
}

function establecerCookieRefresh(res, nombre, token, options = {}) {
  const isProduction = process.env.NODE_ENV === 'production';
  
  const cookieOptions = {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'strict' : 'lax',
    maxAge: options.maxAge || 24 * 60 * 60 * 1000,
    path: '/',
  };
  
  res.cookie(nombre, token, cookieOptions);
}

// Función para limpiar cookies
function limpiarCookiesAuth(res) {
  const options = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/'
  };
  
  res.clearCookie('auth_token', options);
  res.clearCookie('refresh_token', options);
}

function limpiarCookieAuth(res) {
  limpiarCookiesAuth(res);
}

// Middleware para verificar roles
function verificarRoles(...rolesPermitidos) {
  return (req, res, next) => {
    if (!req.user?.rol) {
      return res.status(403).json({ 
        success: false,
        message: 'Información de rol no disponible' 
      });
    }
    
    if (!rolesPermitidos.includes(req.user.rol)) {
      return res.status(403).json({ 
        success: false,
        message: 'No tienes permisos para esta acción' 
      });
    }
    next();
  };
}

// Middleware para verificar que el usuario pertenece a la empresa
function verificarEmpresa(req, res, next) {
  const empresaId = req.params.id_empresa || req.body.id_empresa;
  
  if (!empresaId) {
    return next(); // Si no se especifica empresa, continuar
  }
  
  if (req.user.rol === 'Superadmin') {
    return next(); // Superadmin puede acceder a todas las empresas
  }
  
  if (req.user.id_empresa !== parseInt(empresaId)) {
    return res.status(403).json({
      success: false,
      message: 'No tienes acceso a esta empresa'
    });
  }
  
  next();
}

// Middleware para filtrar por sucursal automáticamente
function filtrarPorSucursal(req, res, next) {
  // Si es Superadmin o Admin, puede ver todas las sucursales
  if (req.user.rol === 'Superadmin' || req.user.rol === 'Administrador') {
    req.filtroSucursal = {};
  } else {
    // Gerentes y Vendedores solo ven su sucursal
    req.filtroSucursal = { id_sucursal: req.user.id_sucursal };
  }
  next();
}

module.exports = { 
  verificarToken, 
  verificarRoles,
  verificarEmpresa,
  filtrarPorSucursal,
  establecerCookieSegura,
  establecerCookieRefresh,
  limpiarCookieAuth,
  limpiarCookiesAuth
};