// controladores/productoControlador.js
const Producto = require("../modelos/productoModelo");

const escaparRegex = (texto = "") =>
  String(texto).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Crear un producto
exports.crearProducto = async (req, res) => {
  try {
    const { nombre, categoria, descripcion, precio, cantidad, imagen } =
      req.body;
    const datosProducto = {
      nombre,
      categoria,
      descripcion,
      precio,
      cantidad,
      imagen,
      vendedor: req.usuario._id,
    };

    const nuevoProducto = new Producto(datosProducto);
    const productoGuardado = await nuevoProducto.save();
    res.status(201).json(productoGuardado);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// Leer todos los productos
exports.obtenerProductos = async (req, res) => {
  try {
    const productos = await Producto.find();
    res.status(200).json(productos);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Actualizar un producto
exports.actualizarProducto = async (req, res) => {
  try {
    const producto = await Producto.findById(req.params.id);

    if (!producto) {
      return res.status(404).json({ message: "Producto no encontrado" });
    }

    const esAdmin = req.usuario && req.usuario.rol === "admin";
    const esPropietario =
      req.usuario && String(producto.vendedor) === String(req.usuario._id);

    if (!esAdmin && !esPropietario) {
      return res
        .status(403)
        .json({ message: "No tienes permiso para editar este producto" });
    }

    const { nombre, categoria, descripcion, precio, cantidad, imagen } =
      req.body;
    const camposPermitidos = {};
    if (nombre !== undefined) camposPermitidos.nombre = nombre;
    if (categoria !== undefined) camposPermitidos.categoria = categoria;
    if (descripcion !== undefined) camposPermitidos.descripcion = descripcion;
    if (precio !== undefined) camposPermitidos.precio = precio;
    if (cantidad !== undefined) camposPermitidos.cantidad = cantidad;
    if (imagen !== undefined) camposPermitidos.imagen = imagen;

    const productoActualizado = await Producto.findByIdAndUpdate(
      req.params.id,
      camposPermitidos,
      { new: true, runValidators: true }
    );

    res.status(200).json(productoActualizado);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// Eliminar un producto
exports.eliminarProducto = async (req, res) => {
  try {
    const producto = await Producto.findById(req.params.id);

    if (!producto) {
      return res.status(404).json({ message: "Producto no encontrado" });
    }

    const esAdmin = req.usuario && req.usuario.rol === "admin";
    const esPropietario =
      req.usuario && String(producto.vendedor) === String(req.usuario._id);

    if (!esAdmin && !esPropietario) {
      return res
        .status(403)
        .json({ message: "No tienes permiso para eliminar este producto" });
    }

    await Producto.findByIdAndDelete(req.params.id);
    res.status(204).json({ message: "Producto eliminado" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Obtener productos con paginación, búsqueda y filtro por categoría
exports.obtenerProductos = async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 6, 1), 100);
  const queryRaw = String(req.query.query || "").slice(0, 100);
  const categoria = String(req.query.categoria || "").trim();

  try {
    const regex = new RegExp(escaparRegex(queryRaw), "i");

    // Filtro por categoría si se especifica
    const filtro = categoria
      ? {
          $and: [
            { categoria },
            {
              $or: [
                { nombre: { $regex: regex } },
                { descripcion: { $regex: regex } },
              ],
            },
          ],
        }
      : {
          $or: [
            { nombre: { $regex: regex } },
            { descripcion: { $regex: regex } },
            { categoria: { $regex: regex } },
          ],
        };

    const productos = await Producto.find(filtro)
      .skip((page - 1) * limit)
      .limit(limit);

    const totalProductos = await Producto.countDocuments(filtro);

    res.status(200).json({
      productos,
      totalPages: Math.ceil(totalProductos / limit),
      currentPage: page,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
