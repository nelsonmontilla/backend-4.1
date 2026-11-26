// middlewares/authMiddleware.js
const jwt = require("jsonwebtoken");
const Usuario = require("../modelos/usuarioModelo");

exports.proteger = async (req, res, next) => {
  let token;
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer")
  ) {
    try {
      token = req.headers.authorization.split(" ")[1];

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.usuario = await Usuario.findById(decoded.id).select("-contraseña");

      if (!req.usuario) {
        return res
          .status(401)
          .json({ mensaje: "No autorizado, usuario no encontrado" });
      }

      return next();
    } catch (error) {
      console.error("Error con el token:", error.message);
      return res.status(401).json({ mensaje: "No autorizado, token fallido" });
    }
  } else {
    return res
      .status(401)
      .json({ mensaje: "No autorizado, no se encontró token" });
  }
};

exports.soloAdmin = (req, res, next) => {
  if (req.usuario && req.usuario.rol === "admin") {
    return next();
  }
  return res.status(403).json({ mensaje: "Acceso denegado: solo admins" });
};

exports.propietarioOAdmin = (req, res, next) => {
  if (
    req.usuario &&
    (req.usuario.rol === "admin" ||
      String(req.usuario._id) === String(req.params.id))
  ) {
    return next();
  }
  return res.status(403).json({
    mensaje: "Acceso denegado: solo el propietario o un administrador",
  });
};
