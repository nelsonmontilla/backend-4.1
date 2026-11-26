// rutas/usuarioRutas.js

const express = require("express");
const {
  obtenerUsuario,
  obtenerUsuarios,
  actualizarPerfilUsuario,
  eliminarUsuario,
} = require("../controladores/usuarioControlador");
const {
  proteger,
  soloAdmin,
  propietarioOAdmin,
} = require("../middlewares/authMiddleware");

const router = express.Router();

// Ruta para obtener un usuario por ID (solo perfil propio o admin)
router.get("/:id", proteger, propietarioOAdmin, obtenerUsuario);

// Ruta para obtener todos los usuarios (solo para admins)
router.get("/", proteger, soloAdmin, obtenerUsuarios);

// Ruta para actualizar un usuario (solo perfil propio o admin)
router.put("/:id", proteger, propietarioOAdmin, actualizarPerfilUsuario);

// Ruta para eliminar un usuario (solo para admins)
router.delete("/:id", proteger, soloAdmin, eliminarUsuario);

module.exports = router;
