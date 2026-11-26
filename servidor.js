// servidor.js
require("dotenv").config({ path: "./config.env" });

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

const productoRutas = require("./rutas/productoRutas");
const categoriaRutas = require("./rutas/categoriaRutas");
const authRutas = require("./rutas/authRutas");
const usuarioRutas = require("./rutas/usuarioRutas");
const favoritosRutas = require("./rutas/favoritosRutas");
const contenidoRutas = require("./rutas/contenidoRutas");
const { crearAdminSiNoExiste } = require("./controladores/adminControlador");

const app = express();
const PORT = Number(process.env.PORT || 5000);

app.disable("x-powered-by");

// Cabeceras de seguridad HTTP
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader(
    "Permissions-Policy",
    "geolocation=(), microphone=(), camera=()"
  );
  next();
});

// Lista blanca de orígenes permitidos para CORS
const origenesPermitidos = new Set([
  "http://localhost",
  "http://localhost:80",
  "http://localhost:8080",
  "http://localhost:5173",
  "http://127.0.0.1",
  "http://127.0.0.1:80",
  "http://127.0.0.1:8080",
  "http://127.0.0.1:5173",
  ...(process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(",").map((o) => o.trim()) : []),
]);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || origenesPermitidos.has(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Origen no permitido por CORS"));
    },
    credentials: true,
  })
);

// Rate limiter en memoria (sin dependencias externas)
const crearRateLimiter = ({ ventanaMs, maxIntentos, mensaje }) => {
  const registros = new Map();
  setInterval(() => {
    const ahora = Date.now();
    for (const [ip, dato] of registros.entries()) {
      if (ahora > dato.expira) registros.delete(ip);
    }
  }, ventanaMs).unref();

  return (req, res, next) => {
    const ip = req.headers["x-real-ip"] || req.ip || "desconocida";
    const ahora = Date.now();
    const actual = registros.get(ip);

    if (!actual || ahora > actual.expira) {
      registros.set(ip, { conteo: 1, expira: ahora + ventanaMs });
      return next();
    }

    actual.conteo += 1;
    if (actual.conteo > maxIntentos) {
      return res.status(429).json({ mensaje });
    }
    return next();
  };
};

const limitarAuth = crearRateLimiter({
  ventanaMs: 60 * 1000,
  maxIntentos: 10,
  mensaje: "Demasiados intentos de autenticación. Intenta de nuevo en un minuto.",
});

const limitarApiGeneral = crearRateLimiter({
  ventanaMs: 60 * 1000,
  maxIntentos: 150,
  mensaje: "Demasiadas peticiones. Intenta de nuevo en breve.",
});

app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));

app.use("/api", limitarApiGeneral);
app.use("/api/auth/login", limitarAuth);
app.use("/api/auth/registro", limitarAuth);

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    message: "API funcionando correctamente",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api", productoRutas);
app.use("/api", categoriaRutas);
app.use("/api/auth", authRutas);
app.use("/api/usuarios", usuarioRutas);
app.use("/api/favoritos", favoritosRutas);
app.use("/api", contenidoRutas);

app.use((err, _req, res, _next) => {
  console.error("Error no controlado:", err);
  res.status(500).json({
    mensaje: "Error interno del servidor",
    error: process.env.NODE_ENV === "production" ? undefined : err.message,
  });
});

const iniciarServidor = async () => {
  const mongoUri = process.env.MONGO_URI;

  if (!mongoUri) {
    console.error("Falta MONGO_URI en config.env");
    process.exit(1);
  }

  try {
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 15000,
      maxPoolSize: 10,
      autoIndex: true,
    });

    console.log("Conectado a MongoDB Atlas correctamente");
    await crearAdminSiNoExiste();

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Servidor corriendo en http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("No se pudo conectar a MongoDB Atlas:", error.message);
    process.exit(1);
  }
};

iniciarServidor();
