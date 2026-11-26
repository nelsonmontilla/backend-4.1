const Contenido = require("../modelos/contenidoModelo");

/**
 * Sanitiza HTML enriquecido proveniente de Tiny Editor para prevenir XSS almacenado.
 */
const sanitizarHtml = (html = "") => {
  return String(html)
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, "")
    .replace(/<(object|embed|form|meta|link|style|base)\b[^>]*>/gi, "")
    .replace(/<\/(object|embed|form|style)>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*(['"]?)\s*(javascript:|vbscript:|data:text\/html)[^'">\s]*/gi, '$1=$2#');
};

const normalizarSlug = (texto = "") =>
  String(texto)
    .toLowerCase()
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

const CONTENIDOS_INICIALES = [
  {
    slug: "inicio-destacado",
    titulo: " Comunicado Principal de Inicio",
    seccion: "inicio",
    contenido:
      "<h3>Bienvenido a la Plataforma UVM Shop 4.1</h3><p>Explora nuestro catálogo actualizado con <strong>rutas protegidas</strong>, control de inventario en tiempo real y gestión editorial desde <em>Admin Manager (Tiny Editor)</em>.</p>",
    activo: true,
    actualizadoPor: "admin",
  },
  {
    slug: "sobre-nosotros-editorial",
    titulo: "Bloque Institucional — Sobre Nosotros",
    seccion: "nosotros",
    contenido:
      "<h3>Compromiso con la Calidad y Seguridad</h3><p>En <strong>UVM Shop</strong> integramos buenas prácticas de desarrollo web fullstack: autenticación JWT, protección de vistas con React Router y administración dinámica de contenidos para mantener informada a nuestra comunidad.</p><ul><li>Catálogo verificado por vendedores y administradores.</li><li>Arquitectura protegida detrás de Reverse Proxy Nginx.</li><li>Edición en vivo mediante Tiny Editor.</li></ul>",
    activo: true,
    actualizadoPor: "admin",
  },
  {
    slug: "avisos-tienda",
    titulo: "Aviso de Novedades en Tienda",
    seccion: "avisos",
    contenido:
      "<p><strong>Aviso oficial:</strong> Nuevas categorías habilitadas en el inventario. Si eres vendedor registrado, recuerda mantener actualizado el stock de tus publicaciones.</p>",
    activo: true,
    actualizadoPor: "admin",
  },
];

const asegurarSemilla = async () => {
  const total = await Contenido.countDocuments();
  if (total === 0) {
    await Contenido.insertMany(CONTENIDOS_INICIALES);
  }
};

exports.sanitizarHtml = sanitizarHtml;

exports.obtenerContenidos = async (req, res) => {
  try {
    await asegurarSemilla();
    const soloActivos = req.query.activos === "true";
    const filtro = soloActivos ? { activo: true } : {};
    const contenidos = await Contenido.find(filtro).sort({ fechaActualizacion: -1 });
    return res.status(200).json(contenidos);
  } catch (error) {
    console.error("Error al obtener contenidos:", error.message);
    return res.status(500).json({ mensaje: "Error al obtener los contenidos" });
  }
};

exports.obtenerContenidoPorSlug = async (req, res) => {
  try {
    await asegurarSemilla();
    const slug = normalizarSlug(req.params.slug);
    const contenido = await Contenido.findOne({ slug });
    if (!contenido) {
      return res.status(404).json({ mensaje: "Contenido no encontrado" });
    }
    return res.status(200).json(contenido);
  } catch (error) {
    console.error("Error al obtener contenido por slug:", error.message);
    return res.status(500).json({ mensaje: "Error al obtener el contenido" });
  }
};

exports.crearContenido = async (req, res) => {
  try {
    const { slug, titulo, seccion = "general", contenido = "", activo = true } = req.body || {};

    if (!titulo || !String(titulo).trim()) {
      return res.status(400).json({ mensaje: "El título es obligatorio" });
    }

    const slugLimpio = normalizarSlug(slug || titulo);
    if (!slugLimpio) {
      return res.status(400).json({ mensaje: "El identificador (slug) no es válido" });
    }

    const existente = await Contenido.findOne({ slug: slugLimpio });
    if (existente) {
      return res.status(409).json({ mensaje: "Ya existe un bloque con ese identificador (slug)" });
    }

    const seccionesValidas = ["inicio", "nosotros", "avisos", "general"];
    const seccionFinal = seccionesValidas.includes(seccion) ? seccion : "general";

    const nuevo = await Contenido.create({
      slug: slugLimpio,
      titulo: String(titulo).trim(),
      seccion: seccionFinal,
      contenido: sanitizarHtml(contenido),
      activo: Boolean(activo),
      actualizadoPor: req.usuario?.nombreUsuario || "admin",
      fechaActualizacion: new Date(),
    });

    return res.status(201).json(nuevo);
  } catch (error) {
    console.error("Error al crear contenido:", error.message);
    return res.status(400).json({ mensaje: "Error al crear el contenido" });
  }
};

exports.actualizarContenido = async (req, res) => {
  try {
    const slugParam = normalizarSlug(req.params.slug);
    const { titulo, seccion, contenido, activo } = req.body || {};

    const doc = await Contenido.findOne({ slug: slugParam });
    if (!doc) {
      return res.status(404).json({ mensaje: "Contenido no encontrado" });
    }

    if (titulo !== undefined) {
      if (!String(titulo).trim()) {
        return res.status(400).json({ mensaje: "El título no puede estar vacío" });
      }
      doc.titulo = String(titulo).trim();
    }

    if (seccion !== undefined) {
      const seccionesValidas = ["inicio", "nosotros", "avisos", "general"];
      if (seccionesValidas.includes(seccion)) {
        doc.seccion = seccion;
      }
    }

    if (contenido !== undefined) {
      doc.contenido = sanitizarHtml(contenido);
    }

    if (activo !== undefined) {
      doc.activo = Boolean(activo);
    }

    doc.actualizadoPor = req.usuario?.nombreUsuario || "admin";
    doc.fechaActualizacion = new Date();

    await doc.save();
    return res.status(200).json(doc);
  } catch (error) {
    console.error("Error al actualizar contenido:", error.message);
    return res.status(400).json({ mensaje: "Error al actualizar el contenido" });
  }
};

exports.eliminarContenido = async (req, res) => {
  try {
    const slugParam = normalizarSlug(req.params.slug);
    const eliminado = await Contenido.findOneAndDelete({ slug: slugParam });
    if (!eliminado) {
      return res.status(404).json({ mensaje: "Contenido no encontrado" });
    }
    return res.status(200).json({ mensaje: "Contenido eliminado correctamente" });
  } catch (error) {
    console.error("Error al eliminar contenido:", error.message);
    return res.status(500).json({ mensaje: "Error al eliminar el contenido" });
  }
};
