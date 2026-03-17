// models/usuario.models.js
const db = require("../config/db.config");

async function findByCorreo(correo) {
  const [rows] = await db.query(`
    SELECT u.*, 
           e.nombre as empresa_nombre, 
           e.subdominio,
           e.plan,
           s.nombre as sucursal_nombre,
           s.id_sucursal
    FROM usuarios u
    INNER JOIN empresas e ON u.id_empresa = e.id_empresa
    LEFT JOIN sucursales s ON u.id_sucursal = s.id_sucursal
    WHERE u.correo = ? AND u.activo = 1 AND e.estado = 1
  `, [correo]);
  return rows[0] || null;
}

async function getRolById(id_rol) {
  const [rows] = await db.query("SELECT rol FROM roles WHERE id_rol = ?", [id_rol]);
  return rows[0]?.rol || null;
}

async function obtenerDatosUsuario(id_usuario) {
  const [rows] = await db.query(`
    SELECT u.id_usuario, u.nombre, u.telefono, u.correo, 
           u.id_rol, r.rol as nombre_rol,
           u.id_empresa, e.nombre as empresa_nombre,
           u.id_sucursal, s.nombre as sucursal_nombre
    FROM usuarios u
    LEFT JOIN roles r ON u.id_rol = r.id_rol
    LEFT JOIN empresas e ON u.id_empresa = e.id_empresa
    LEFT JOIN sucursales s ON u.id_sucursal = s.id_sucursal
    WHERE u.id_usuario = ?
  `, [id_usuario]);
  
  return rows[0] || null;
}

async function getEmpresaByUsuario(id_usuario) {
  const [rows] = await db.query(`
    SELECT e.* 
    FROM empresas e
    INNER JOIN usuarios u ON u.id_empresa = e.id_empresa
    WHERE u.id_usuario = ?
  `, [id_usuario]);
  return rows[0] || null;
}

async function getSucursalByUsuario(id_usuario) {
  const [rows] = await db.query(`
    SELECT s.* 
    FROM sucursales s
    INNER JOIN usuarios u ON u.id_sucursal = s.id_sucursal
    WHERE u.id_usuario = ?
  `, [id_usuario]);
  return rows[0] || null;
}

async function getUsuariosByEmpresa(id_empresa) {
  const [rows] = await db.query(`
    SELECT u.id_usuario, u.nombre, u.telefono, u.correo, 
           u.id_rol, r.rol as nombre_rol,
           u.activo, s.nombre as sucursal_nombre
    FROM usuarios u
    LEFT JOIN roles r ON u.id_rol = r.id_rol
    LEFT JOIN sucursales s ON u.id_sucursal = s.id_sucursal
    WHERE u.id_empresa = ?
  `, [id_empresa]);
  return rows;
}

module.exports = {
  findByCorreo,
  getRolById,
  obtenerDatosUsuario,
  getEmpresaByUsuario,
  getSucursalByUsuario,
  getUsuariosByEmpresa
};