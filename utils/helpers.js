// utils/helpers.js

function formatearFechaMySQL(fecha) {
  if (!fecha) return null;
  
  try {
    // Si es string, crear objeto Date
    const date = new Date(fecha);
    
    // Verificar si la fecha es válida
    if (isNaN(date.getTime())) return null;
    
    // Obtener componentes de fecha en UTC para evitar problemas de zona horaria
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    const day = String(date.getUTCDate()).padStart(2, '0');
    
    // Para DATE de MySQL, solo necesitamos YYYY-MM-DD
    return `${year}-${month}-${day}`;
  } catch (error) {
    console.error("Error formateando fecha:", error);
    return null;
  }
}

function formatearFechaParaMostrar(fechaMySQL) {
  if (!fechaMySQL) return '';
  
  try {
    const [year, month, day] = fechaMySQL.split('-');
    return `${day}/${month}/${year}`;
  } catch (error) {
    return fechaMySQL;
  }
}

module.exports = {
  formatearFechaMySQL,
  formatearFechaParaMostrar
};