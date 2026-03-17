// middlewares/tenant.middlewares.js

async function filtrarPorEmpresa(req, res, next) {
  // Si es Superadmin, puede ver todas las empresas
  if (req.user.rol === 'SuperAdmin') {
    req.filtroEmpresa = {};
    return next();
  }
  
  // Para los demás roles, filtrar por su empresa
  req.filtroEmpresa = { id_empresa: req.user.id_empresa };
  next();
}

async function filtrarPorSucursal(req, res, next) {
  // Si es Superadmin o Admin, puede ver todas las sucursales de su empresa
  if (req.user.rol === 'SuperAdmin' || req.user.rol === 'Administrador') {
    req.filtroSucursal = {};
    return next();
  }
  
  // Gerentes y Vendedores solo ven su sucursal
  req.filtroSucursal = { id_sucursal: req.user.id_sucursal };
  next();
}

// Helper para construir WHERE clauses
function construirWhereClause(req, tabla = '') {
  const condiciones = [];
  const params = [];
  
  // Filtrar por empresa
  if (req.filtroEmpresa?.id_empresa) {
    condiciones.push(`${tabla ? tabla + '.' : ''}id_empresa = ?`);
    params.push(req.filtroEmpresa.id_empresa);
  }
  
  // Filtrar por sucursal
  if (req.filtroSucursal?.id_sucursal) {
    condiciones.push(`${tabla ? tabla + '.' : ''}id_sucursal = ?`);
    params.push(req.filtroSucursal.id_sucursal);
  }
  
  return {
    where: condiciones.length ? 'WHERE ' + condiciones.join(' AND ') : '',
    params
  };
}

module.exports = {
  filtrarPorEmpresa,
  filtrarPorSucursal,
  construirWhereClause
};