# Backend 4.1 — API REST Segura con Node.js, Express 5 y MongoDB Atlas

Servidor backend para el sistema de inventario **UVM Shop**, construido con **Node.js**, **Express 5**, **Mongoose 9**, **JSON Web Tokens (`jsonwebtoken`)**, **`bcryptjs`** y **`express-validator`**.

---

## 1. Informe Técnico de Seguridad y Protección de Rutas (Versión 4.1)

### 1.1. Middlewares de Autenticación y Autorización (`middlewares/authMiddleware.js`)

1. **`proteger`**:
   - Valida la presencia y firma del JWT enviado en `Authorization: Bearer <token>`.
   - Recupera el usuario desde MongoDB excluyendo el campo `contraseña`.
   - Si el token es inválido, expiró o **el usuario ya fue eliminado de la base de datos**, corta la petición devolviendo `401 Unauthorized`.
   - No registra tokens ni credenciales en la salida estándar.

2. **`soloAdmin`**:
   - Restringe el acceso exclusivamente a cuentas con `req.usuario.rol === "admin"`, respondiendo `403 Forbidden` en caso contrario.

3. **`propietarioOAdmin`**:
   - Previene ataques **IDOR (*Insecure Direct Object Reference*)** verificando que el usuario autenticado coincida con `req.params.id` o posea el rol `admin`.

### 1.2. Matriz de Protección de Endpoints

| Ruta | Método | Protección | Descripción |
|---|---|---|---|
| `/api/health` | `GET` | Pública | Estado del servidor API. |
| `/api/auth/registro` | `POST` | Pública + Rate Limit | Registro con validación de email y contraseña de mínimo **6 caracteres**; rol fijo por defecto (`usuario`). |
| `/api/auth/login` | `POST` | Pública + Rate Limit | Autenticación con validación de esquema y verificación estricta de tipos `string` contra inyección NoSQL. |
| `/api/auth/me` | `GET` | `proteger` | Devuelve el perfil autenticado sin contraseña. |
| `/api/productos` | `GET` | Pública | Consulta paginada con `limit` acotado y búsqueda con Regex escapada. |
| `/api/productos` | `POST` | `proteger` | Creación con *whitelist* de atributos y `vendedor` asignado desde `req.usuario._id`. |
| `/api/productos/:id` | `PUT` | `proteger` + Autoría/Admin | Edición restringida al vendedor dueño o `admin`, usando *whitelist* para impedir alterar `vendedor`. |
| `/api/productos/:id` | `DELETE` | `proteger` + Autoría/Admin | Eliminación permitida solo al propietario del producto o a un `admin`. |
| `/api/categorias` | `GET` | Pública | Listado de categorías ordenadas por fecha. |
| `/api/categorias` | `POST` | `proteger` + `soloAdmin` | Creación de categorías con validación de duplicados mediante Regex escapada. |
| `/api/categorias/:id` | `PUT / DELETE` | `proteger` + `soloAdmin` | Modificación y eliminación exclusiva para administradores. |
| `/api/favoritos` | `GET` | `proteger` | Lista de favoritos aislada por `req.usuario._id`. |
| `/api/favoritos/:productoId` | `POST / DELETE` | `proteger` | Alta y baja validando formato `ObjectId` (`400` si es inválido) y sin exponer errores crudos de Mongoose. |
| `/api/usuarios` | `GET` | `proteger` + `soloAdmin` | Listado administrativo de usuarios sin hashes de contraseña. |
| `/api/usuarios/:id` | `GET / PUT` | `proteger` + `propietarioOAdmin` | Consulta y edición del propio perfil o por un `admin`, eliminando `contraseña` de la respuesta JSON. |
| `/api/usuarios/:id` | `DELETE` | `proteger` + `soloAdmin` | Eliminación administrativa con protección contra el borrado de la propia cuenta activa. |
| `/api/contenidos` y `/api/contenidos/:slug` | `GET` | Pública | Lectura de bloques editoriales dinámicos (con inicialización automática por defecto). |
| `/api/contenidos` y `/api/contenidos/:slug` | `POST / PUT / DELETE` | `proteger` + `soloAdmin` | Backend del módulo **Admin Manager (Tiny Editor)** con sanitización HTML anti-XSS (`sanitizarHtml`). |

### 1.3. Protecciones Adicionales de Aplicación (`servidor.js` y Controladores)
- **Prevención de XSS almacenado en Tiny Editor**: `sanitizarHtml()` en `contenidoControlador.js` depura etiquetas peligrosas (`<script>`, `<iframe>`, `<object>`, `<embed>`), manejadores inline (`onerror`, `onclick`) y esquemas `javascript:` antes de guardar en MongoDB.
- **Prevención de ReDoS / Inyección Regex**: sanitización con `escaparRegex()` sobre parámetros de búsqueda en `productoControlador.js` y nombres en `categoriaControlador.js`.
- **Rate Limiting en memoria**: máximo `10 intentos/min` por IP en `/api/auth/login` y `/api/auth/registro` (`429 Too Many Requests`), y `150 peticiones/min` para `/api` general.
- **CORS con lista blanca**: solo acepta orígenes locales autorizados (`localhost` / `127.0.0.1` en puertos `80`, `8080`, `5173` o los definidos en `CORS_ORIGIN`).
- **Cabeceras HTTP seguras**: desactivación de `X-Powered-By` y envío de `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy` y `Permissions-Policy`.
- **Protección de credenciales en consola**: `adminControlador.js` verifica/crea el usuario administrador inicial sin imprimir su contraseña en los logs.

---

## 2. Configuración y Ejecución

1. Crear el archivo `config.env` en la raíz de `backend-4.1` a partir de `.env.example`:
   ```env
   PORT=5000
   MONGO_URI=mongodb+srv://<usuario>:<password>@cluster.mongodb.net/BD?retryWrites=true&w=majority

   ADMIN_USERNAME=admin
   ADMIN_NOMBRE=Admin
   ADMIN_EMAIL=admin@invsis.com
   ADMIN_PASSWORD=admin
   ADMIN_ROL=admin

   JWT_SECRET=cambia_este_valor_por_un_secreto_seguro
   JWT_EXPIRE=30d
   ```
2. Instalar dependencias e iniciar:
   ```bash
   npm install
   npm start
   ```
   *(Para recarga automática en desarrollo: `npm run dev`)*.

---

## 3. Pruebas Automatizadas

Ejecutar la suite de pruebas unitarias y de seguridad (`test/categoriaControlador.test.js` y `test/seguridadRutas.test.js`):
```bash
npm test
```
Verifica **8 pruebas clave**: CRUD de categorías, rechazo de peticiones sin token (`401`), tokens malformados (`401`), usuarios inexistentes (`401`), bloqueo de rol en `soloAdmin` (`403`), bloqueo de IDOR en `propietarioOAdmin` (`403`), escape seguro de expresiones regulares (`200`) y sanitización HTML anti-XSS para Tiny Editor.
