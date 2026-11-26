const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const Usuario = require("../modelos/usuarioModelo");
const {
  proteger,
  soloAdmin,
  propietarioOAdmin,
} = require("../middlewares/authMiddleware");

process.env.JWT_SECRET = "test_secret_seguro";

const crearResMock = () => {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
};

test("proteger rechaza peticiones sin token con 401", async () => {
  const req = { headers: {} };
  const res = crearResMock();
  let llamoNext = false;

  await proteger(req, res, () => {
    llamoNext = true;
  });

  assert.equal(llamoNext, false);
  assert.equal(res.statusCode, 401);
});

test("proteger rechaza tokens inválidos con 401", async () => {
  const req = { headers: { authorization: "Bearer token_invalido" } };
  const res = crearResMock();
  let llamoNext = false;

  await proteger(req, res, () => {
    llamoNext = true;
  });

  assert.equal(llamoNext, false);
  assert.equal(res.statusCode, 401);
});

test("proteger rechaza con 401 si el usuario del token ya no existe en BD", async () => {
  const originalFindById = Usuario.findById;
  Usuario.findById = () => ({ select: async () => null });

  try {
    const token = jwt.sign({ id: "507f1f77bcf86cd799439011" }, process.env.JWT_SECRET);
    const req = { headers: { authorization: `Bearer ${token}` } };
    const res = crearResMock();
    let llamoNext = false;

    await proteger(req, res, () => {
      llamoNext = true;
    });

    assert.equal(llamoNext, false);
    assert.equal(res.statusCode, 401);
  } finally {
    Usuario.findById = originalFindById;
  }
});

test("soloAdmin bloquea con 403 a usuarios sin rol admin y permite admin", () => {
  const resUsuario = crearResMock();
  let nextUsuario = false;
  soloAdmin({ usuario: { _id: "1", rol: "usuario" } }, resUsuario, () => {
    nextUsuario = true;
  });
  assert.equal(nextUsuario, false);
  assert.equal(resUsuario.statusCode, 403);

  const resAdmin = crearResMock();
  let nextAdmin = false;
  soloAdmin({ usuario: { _id: "2", rol: "admin" } }, resAdmin, () => {
    nextAdmin = true;
  });
  assert.equal(nextAdmin, true);
});

test("propietarioOAdmin impide IDOR entre usuarios distintos y permite dueño o admin", () => {
  const resOtro = crearResMock();
  let nextOtro = false;
  propietarioOAdmin(
    { usuario: { _id: "userA", rol: "usuario" }, params: { id: "userB" } },
    resOtro,
    () => {
      nextOtro = true;
    }
  );
  assert.equal(nextOtro, false);
  assert.equal(resOtro.statusCode, 403);

  const resPropio = crearResMock();
  let nextPropio = false;
  propietarioOAdmin(
    { usuario: { _id: "userA", rol: "usuario" }, params: { id: "userA" } },
    resPropio,
    () => {
      nextPropio = true;
    }
  );
  assert.equal(nextPropio, true);

  const resAdmin = crearResMock();
  let nextAdmin = false;
  propietarioOAdmin(
    { usuario: { _id: "admin1", rol: "admin" }, params: { id: "userB" } },
    resAdmin,
    () => {
      nextAdmin = true;
    }
  );
  assert.equal(nextAdmin, true);
});

test("búsqueda de productos escapa caracteres especiales de Regex sin lanzar error", async () => {
  const Producto = require("../modelos/productoModelo");
  const { obtenerProductos } = require("../controladores/productoControlador");

  const originalFind = Producto.find;
  const originalCount = Producto.countDocuments;
  Producto.find = () => ({
    skip: () => ({
      limit: async () => [],
    }),
  });
  Producto.countDocuments = async () => 0;

  try {
    const req = { query: { query: "laptop [(*+", page: "1", limit: "6" } };
    const res = crearResMock();
    await obtenerProductos(req, res);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body.productos, []);
  } finally {
    Producto.find = originalFind;
    Producto.countDocuments = originalCount;
  }
});

test("sanitizarHtml de Tiny Editor elimina scripts, eventos inline y javascript: URIs", () => {
  const { sanitizarHtml } = require("../controladores/contenidoControlador");
  const entrada =
    '<h2>Hola</h2><script>alert(1)</script><img src="x" onerror="alert(2)"><a href="javascript:alert(3)">Link</a>';
  const limpio = sanitizarHtml(entrada);

  assert.equal(limpio.includes("<script"), false);
  assert.equal(limpio.includes("onerror"), false);
  assert.equal(limpio.includes("javascript:"), false);
  assert.equal(limpio.includes("<h2>Hola</h2>"), true);
});
