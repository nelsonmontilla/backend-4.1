const mongoose = require("mongoose");

const contenidoEsquema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    titulo: {
      type: String,
      required: true,
      trim: true,
    },
    seccion: {
      type: String,
      enum: ["inicio", "nosotros", "avisos", "general"],
      default: "general",
    },
    contenido: {
      type: String,
      default: "",
    },
    activo: {
      type: Boolean,
      default: true,
    },
    actualizadoPor: {
      type: String,
      default: "admin",
    },
    fechaActualizacion: {
      type: Date,
      default: Date.now,
    },
  },
  { collection: "contenidos" }
);

module.exports = mongoose.model("Contenido", contenidoEsquema);
