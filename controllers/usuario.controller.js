// controllers/usuario.controller.js
const db = require("../config/db.config");
const bcrypt = require("bcrypt");
const usuariosModel = require("../models/usuario.models");

async function registroUsuario(req, res) {
  const { id_usuario, nombre, telefono, correo, contraseña, id_rol, pais, departamento } = req.body;

  try {
    // Validar campos obligatorios
    if (!id_usuario || !nombre || !telefono || !correo || !contraseña) {
      return res.status(400).json({ 
        success: false,
        message: "Faltan campos obligatorios (identificación, nombre, teléfono, correo, contraseña)" 
      });
    }

    // Verificar si el usuario ya existe por ID
    const [existing] = await db.query(
      "SELECT * FROM usuarios WHERE id_usuario = ?",
      [id_usuario]
    );
    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: "El número de identificación ya está registrado"
      });
    }

    // Verificar si el correo ya existe
    const [correoExistente] = await db.query(
      "SELECT correo FROM usuarios WHERE correo = ?",
      [correo]
    );
    if (correoExistente.length > 0) {
      return res.status(400).json({ 
        success: false,
        message: "El correo ya está registrado" 
      });
    }

    // Hash de la contraseña
    const hash = await bcrypt.hash(contraseña, 10);

    // Asignar rol por defecto (2 = Cliente) si no se especifica
    const rolAsignado = id_rol || 2;

    // Insertar el nuevo usuario
    await db.query(
      `INSERT INTO usuarios (id_usuario, nombre, telefono, correo, contraseña_hash, id_rol, pais, departamento)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id_usuario, nombre, telefono, correo, hash, rolAsignado, pais || null, departamento || null]
    );

    res.status(201).json({
      success: true,
      message: "Usuario registrado exitosamente"
    });
    
  } catch (err) {
    console.error("Error en registroUsuario:", err);
    res.status(500).json({ 
      success: false,
      message: "Error del servidor" 
    });
  }
}

async function obtenerPerfilUsuario(req, res) {
  const { id } = req.params;

  try {
    const usuario = await usuariosModel.obtenerDatosUsuario(id);
    
    if (!usuario) {
      return res.status(404).json({ 
        success: false,
        message: "Usuario no encontrado" 
      });
    }

    // No devolver la contraseña
    const { contraseña_hash, ...datosUsuario } = usuario;

    res.status(200).json({
      success: true,
      user: datosUsuario
    });
  } catch (err) {
    console.error("Error en obtenerPerfilUsuario:", err);
    res.status(500).json({ 
      success: false,
      message: "Error del servidor" 
    });
  }
}


async function editarPerfilUsuario(req, res) {
  const { id } = req.params;
  const { nombre, telefono, correo, pais, departamento } = req.body;

  try {
    // Solo validar nombre y teléfono como obligatorios
    if (!nombre || !telefono) {
      return res.status(400).json({ 
        success: false,
        message: "Faltan campos obligatorios (nombre, teléfono)" 
      });
    }

    let query = "UPDATE usuarios SET nombre = ?, telefono = ?";
    let params = [nombre, telefono];

    // Si viene correo y es diferente al actual, verificar que no exista
    if (correo) {
      // Verificar si el correo ya existe para otro usuario
      const [correoExistente] = await db.query(
        "SELECT id_usuario FROM usuarios WHERE correo = ? AND id_usuario != ?",
        [correo, id]
      );
      if (correoExistente.length > 0) {
        return res.status(400).json({ 
          success: false,
          message: "El correo ya está registrado por otro usuario" 
        });
      }
      
      query += ", correo = ?";
      params.push(correo);
    }

    // Agregar campos opcionales si vienen
    if (pais !== undefined) {
      query += ", pais = ?";
      params.push(pais);
    }
    
    if (departamento !== undefined) {
      query += ", departamento = ?";
      params.push(departamento);
    }

    query += " WHERE id_usuario = ?";
    params.push(id);

    await db.query(query, params);

    // Obtener datos actualizados
    const usuarioActualizado = await usuariosModel.obtenerDatosUsuario(id);
    const { contraseña_hash, ...datosUsuario } = usuarioActualizado;

    res.status(200).json({ 
      success: true,
      message: "Perfil actualizado correctamente",
      user: datosUsuario
    });
  } catch (err) {
    console.error("Error en editarPerfilUsuario:", err);
    res.status(500).json({ 
      success: false,
      message: "Error del servidor" 
    });
  }
}

async function cambiarContrasena(req, res) {
  const { id } = req.params;
  const { contrasenaActual, nuevaContrasena } = req.body;

  try {
    if (!contrasenaActual || !nuevaContrasena) {
      return res.status(400).json({ 
        success: false,
        message: "Faltan la contraseña actual o la nueva" 
      });
    }

    // Buscar usuario
    const [rows] = await db.query(
      "SELECT contraseña_hash FROM usuarios WHERE id_usuario = ?",
      [id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ 
        success: false,
        message: "Usuario no encontrado" 
      });
    }

    const usuario = rows[0];

    // Verificar contraseña actual
    const coincide = await bcrypt.compare(contrasenaActual, usuario.contraseña_hash);
    if (!coincide) {
      return res.status(401).json({ 
        success: false,
        message: "La contraseña actual es incorrecta" 
      });
    }

    const hashNueva = await bcrypt.hash(nuevaContrasena, 10);

    await db.query(
      "UPDATE usuarios SET contraseña_hash = ? WHERE id_usuario = ?",
      [hashNueva, id]
    );

    res.json({ 
      success: true,
      message: "Contraseña cambiada exitosamente" 
    });
  } catch (error) {
    console.error("Error en cambiarContrasena:", error);
    res.status(500).json({ 
      success: false,
      message: "Error del servidor" 
    });
  }
}

module.exports = {
  registroUsuario,
  editarPerfilUsuario,
  obtenerPerfilUsuario,
  cambiarContrasena,
  
};