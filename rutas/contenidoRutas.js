const express = require("express");
const {
  obtenerContenidos,
  obtenerContenidoPorSlug,
  crearContenido,
  actualizarContenido,
  eliminarContenido,
} = require("../controladores/contenidoControlador");
const { proteger, soloAdmin } = require("../middlewares/authMiddleware");

const router = express.Router();

// Lectura pública de bloques dinámicos editados en Tiny Editor
router.get("/contenidos", obtenerContenidos);
router.get("/contenidos/:slug", obtenerContenidoPorSlug);

// Gestión exclusiva para Administradores (Admin Manager - Tiny Editor)
router.post("/contenidos", proteger, soloAdmin, crearContenido);
router.put("/contenidos/:slug", proteger, soloAdmin, actualizarContenido);
router.delete("/contenidos/:slug", proteger, soloAdmin, eliminarContenido);

module.exports = router;
