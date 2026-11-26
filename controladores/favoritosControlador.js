// controladores/favoritosControlador.js
const mongoose = require("mongoose");
const Favoritos = require("../modelos/favoritosModelo");

exports.obtenerFavoritos = async (req, res) => {
  try {
    const favoritos = await Favoritos.findOne({ usuario: req.usuario._id }).populate("productos");
    if (!favoritos) {
      return res.status(404).json({ mensaje: "No hay productos en favoritos" });
    }
    res.json(favoritos.productos);
  } catch (error) {
    console.error("Error al obtener los favoritos:", error.message);
    res.status(500).json({ mensaje: "Error al obtener los favoritos" });
  }
};

exports.agregarFavorito = async (req, res) => {
  try {
    const productoId = req.params.productoId;
    if (!mongoose.Types.ObjectId.isValid(productoId)) {
      return res.status(400).json({ mensaje: "ID de producto inválido" });
    }

    let favoritos = await Favoritos.findOne({ usuario: req.usuario._id });

    if (!favoritos) {
      favoritos = new Favoritos({ usuario: req.usuario._id, productos: [productoId] });
    } else {
      if (favoritos.productos.some((id) => id.toString() === productoId)) {
        return res.status(400).json({ mensaje: "El producto ya está en favoritos" });
      }
      favoritos.productos.push(productoId);
    }

    await favoritos.save();
    res.status(201).json({ mensaje: "Producto agregado a favoritos" });
  } catch (error) {
    console.error("Error al agregar a favoritos:", error.message);
    res.status(500).json({ mensaje: "Error al agregar a favoritos" });
  }
};

exports.eliminarFavorito = async (req, res) => {
  try {
    const productoId = req.params.productoId;
    if (!mongoose.Types.ObjectId.isValid(productoId)) {
      return res.status(400).json({ mensaje: "ID de producto inválido" });
    }

    const favoritos = await Favoritos.findOne({ usuario: req.usuario._id });

    if (!favoritos) {
      return res.status(404).json({ mensaje: "No se encontró la lista de favoritos" });
    }

    favoritos.productos = favoritos.productos.filter((id) => id.toString() !== productoId);
    await favoritos.save();

    res.status(200).json({ mensaje: "Producto eliminado de favoritos" });
  } catch (error) {
    console.error("Error al eliminar de favoritos:", error.message);
    res.status(500).json({ mensaje: "Error al eliminar de favoritos" });
  }
};
