import { useEffect, useState } from "react";
import clienteAxios from "../services/axiosConfig";
import Modal from "react-bootstrap/Modal";
import Button from "react-bootstrap/Button";
import Form from "react-bootstrap/Form";
import Alert from "react-bootstrap/Alert";
import { obtenerImagenProducto } from "../utils/imagenesProductos";
import { mensajeDeError } from "../services/sesion";

function InventarioPage({ rol }) {
  const fuenteOrbitron = { fontFamily: "'Orbitron', sans-serif" };

  // Solo el ADMINISTRADOR puede crear y eliminar productos, y modificar precios y stock
  const esAdmin = rol === "ADMINISTRADOR";

  // Estados de productos y carga
  const [productos, setProductos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const [filtroCategoria, setFiltroCategoria] = useState("TODAS");

  // Alerta de feedback (éxito / error)
  const [alerta, setAlerta] = useState(null); // { tipo: 'success' | 'danger', mensaje: '' }

  // Estados para modales
  const [modalCrear, setModalCrear] = useState(false);
  const [modalEditar, setModalEditar] = useState(false);
  const [modalStock, setModalStock] = useState(false);
  const [modalEliminar, setModalEliminar] = useState(false);

  // Estados de datos de formularios
  const [productoSeleccionado, setProductoSeleccionado] = useState(null);
  const [formCrear, setFormCrear] = useState({
    nombre: "",
    descripcion: "",
    categoria: "Mouse",
    precio: "",
    stock: "",
  });
  const [formEditar, setFormEditar] = useState({
    nombre: "",
    descripcion: "",
    categoria: "",
    precio: "",
    stock: "",
  });
  const [nuevoStock, setNuevoStock] = useState("");
  const [guardando, setGuardando] = useState(false);

  // Errores de validación por campo (se muestran bajo cada input)
  const [errores, setErrores] = useState({});

  const categoriasDisponibles = [
    "Mouse",
    "Teclado",
    "Audífonos",
    "Monitor",
    "Mousepad",
    "Cámara Web",
    "Micrófono",
    "Accesorios",
  ];

  // Cargar productos al montar
  useEffect(() => {
    cargarProductos();
  }, []);

  async function cargarProductos() {
    try {
      setCargando(true);
      console.log("[INFO][INVENTARIO] Obteniendo lista de productos (GET /api/productos)...");
      const res = await clienteAxios.get("/api/productos");

      const lista = res.data.map((p) => {
        return { ...p, imagen: obtenerImagenProducto(p) };
      });

      setProductos(lista);
    } catch (err) {
      console.error("[ERROR][INVENTARIO] Error al cargar productos:", err);
      mostrarAlerta("danger", "No se pudo cargar el inventario desde el servidor.");
    } finally {
      setCargando(false);
    }
  }

  // Actualiza la tabla con el producto que devolvió el servidor (sin volver a descargar todo el catálogo)
  function reemplazarProducto(actualizado) {
    const conImagen = { ...actualizado, imagen: obtenerImagenProducto(actualizado) };
    setProductos((lista) => lista.map((p) => (p.id === conImagen.id ? conImagen : p)));
  }

  // Revisa cada campo del formulario y devuelve un mensaje por cada campo con error
  function validarProducto(form, validarPrecioYStock = true) {
    const e = {};
    const nombre = String(form.nombre).trim();
    if (!nombre) e.nombre = "El nombre es obligatorio.";
    else if (nombre.length < 3) e.nombre = "El nombre debe tener al menos 3 caracteres.";

    if (validarPrecioYStock) {
      const precio = Number(form.precio);
      if (form.precio === "" || !Number.isInteger(precio) || precio <= 0) {
        e.precio = "Ingresa un precio entero mayor a 0.";
      }
      const stock = Number(form.stock);
      if (form.stock === "" || !Number.isInteger(stock) || stock < 0) {
        e.stock = "El stock debe ser un número entero igual o mayor a 0.";
      }
    }
    return e;
  }

  function mostrarAlerta(tipo, mensaje) {
    setAlerta({ tipo, mensaje });
    setTimeout(() => {
      setAlerta(null);
    }, 4000);
  }

  // --- CREAR PRODUCTO (POST) ---
  function abrirModalCrear() {
    if (!esAdmin) return;
    setFormCrear({
      nombre: "",
      descripcion: "",
      categoria: "Mouse",
      precio: "",
      stock: "",
    });
    setErrores({});
    setModalCrear(true);
  }

  async function handleCrearProducto(e) {
    e.preventDefault();
    if (!esAdmin) return;
    const erroresCrear = validarProducto(formCrear);
    setErrores(erroresCrear);
    if (Object.keys(erroresCrear).length > 0) return;

    try {
      setGuardando(true);
      const payload = {
        nombre: formCrear.nombre.trim(),
        descripcion: formCrear.descripcion.trim(),
        categoria: formCrear.categoria.trim(),
        precio: parseInt(formCrear.precio, 10),
        stock: parseInt(formCrear.stock, 10),
      };

      console.log("[INFO][INVENTARIO] Creando nuevo producto (POST /api/productos):", payload);
      const { data: creado } = await clienteAxios.post("/api/productos", payload);

      setModalCrear(false);
      mostrarAlerta("success", `¡Producto "${creado.nombre}" creado exitosamente!`);
      setProductos((lista) => [...lista, { ...creado, imagen: obtenerImagenProducto(creado) }]);
    } catch (err) {
      console.error("[ERROR][INVENTARIO] Error al crear producto:", err);
      const msg =
        err.response?.status === 403
          ? "Solo un Administrador puede crear productos."
          : mensajeDeError(err, "Error al crear el producto en el servidor.");
      mostrarAlerta("danger", msg);
    } finally {
      setGuardando(false);
    }
  }

  // --- EDITAR PRODUCTO (PUT) ---
  function abrirModalEditar(prod) {
    setProductoSeleccionado(prod);
    setFormEditar({
      nombre: prod.nombre || "",
      descripcion: prod.descripcion || "",
      categoria: prod.categoria || "Mouse",
      precio: prod.precio || "",
      stock: prod.stock !== undefined ? prod.stock : "",
    });
    setErrores({});
    setModalEditar(true);
  }

  async function handleEditarProducto(e) {
    e.preventDefault();
    if (!productoSeleccionado) return;

    const erroresEditar = validarProducto(formEditar, esAdmin);
    setErrores(erroresEditar);
    if (Object.keys(erroresEditar).length > 0) return;

    try {
      setGuardando(true);
      const payload = {
        nombre: formEditar.nombre.trim(),
        descripcion: formEditar.descripcion.trim(),
        categoria: formEditar.categoria.trim(),
        // Sin permiso de administrador se conservan el precio y stock actuales
        precio: esAdmin ? parseInt(formEditar.precio, 10) : productoSeleccionado.precio,
        stock: esAdmin ? parseInt(formEditar.stock, 10) : productoSeleccionado.stock,
      };

      console.log(`[INFO][INVENTARIO] Actualizando producto ID ${productoSeleccionado.id} (PUT /api/productos/${productoSeleccionado.id}):`, payload);
      const { data: actualizado } = await clienteAxios.put(`/api/productos/${productoSeleccionado.id}`, payload);

      setModalEditar(false);
      mostrarAlerta("success", `Producto "${actualizado.nombre}" actualizado correctamente.`);
      reemplazarProducto(actualizado);
    } catch (err) {
      console.error("[ERROR][INVENTARIO] Error al editar producto:", err);
      const msg =
        err.response?.status === 403
          ? "No tienes permiso para modificar precio o stock, o los datos cambiaron. Recarga el inventario e intenta de nuevo."
          : mensajeDeError(err, "Error al actualizar el producto.");
      mostrarAlerta("danger", msg);
    } finally {
      setGuardando(false);
    }
  }

  // --- AJUSTAR STOCK (PATCH) ---
  function abrirModalStock(prod) {
    if (!esAdmin) return;
    setProductoSeleccionado(prod);
    setNuevoStock(prod.stock !== undefined ? prod.stock : 0);
    setErrores({});
    setModalStock(true);
  }

  async function handleAjustarStock(e) {
    e.preventDefault();
    if (!productoSeleccionado || !esAdmin) return;

    try {
      setGuardando(true);
      const stockNum = parseInt(nuevoStock, 10);
      if (isNaN(stockNum) || stockNum < 0) {
        setErrores({ nuevoStock: "El stock debe ser un número igual o mayor a 0." });
        return;
      }
      setErrores({});

      console.log(`[INFO][INVENTARIO] Ajustando stock de ID ${productoSeleccionado.id} a ${stockNum} (PATCH /api/productos/${productoSeleccionado.id}/stock)`);
      const { data: actualizado } = await clienteAxios.patch(`/api/productos/${productoSeleccionado.id}/stock`, {
        stock: stockNum,
      });

      setModalStock(false);
      mostrarAlerta("success", `Stock de "${actualizado.nombre}" actualizado a ${actualizado.stock} unidades.`);
      reemplazarProducto(actualizado);
    } catch (err) {
      console.error("[ERROR][INVENTARIO] Error al ajustar stock:", err);
      const msg = mensajeDeError(err, "Error al actualizar el stock.");
      mostrarAlerta("danger", msg);
    } finally {
      setGuardando(false);
    }
  }

  // --- ELIMINAR PRODUCTO (DELETE - Solo ADMIN) ---
  function abrirModalEliminar(prod) {
    setProductoSeleccionado(prod);
    setModalEliminar(true);
  }

  async function handleEliminarProducto() {
    if (!productoSeleccionado) return;

    try {
      setGuardando(true);
      console.log(`[INFO][INVENTARIO] Eliminando producto ID ${productoSeleccionado.id} (DELETE /api/productos/${productoSeleccionado.id})`);
      await clienteAxios.delete(`/api/productos/${productoSeleccionado.id}`);

      const idEliminado = productoSeleccionado.id;
      setModalEliminar(false);
      mostrarAlerta("success", `Producto "${productoSeleccionado.nombre}" eliminado correctamente.`);
      setProductos((lista) => lista.filter((p) => p.id !== idEliminado));
    } catch (err) {
      console.error("[ERROR][INVENTARIO] Error al eliminar producto:", err);
      const msg = mensajeDeError(err, "No se pudo eliminar el producto.");
      mostrarAlerta("danger", msg);
    } finally {
      setGuardando(false);
    }
  }

  // Filtros de búsqueda en memoria
  const productosFiltrados = productos.filter((p) => {
    const coincideNombre = p.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
      (p.descripcion && p.descripcion.toLowerCase().includes(busqueda.toLowerCase()));
    const coincideCategoria = filtroCategoria === "TODAS" || p.categoria?.toLowerCase() === filtroCategoria.toLowerCase();
    return coincideNombre && coincideCategoria;
  });

  return (
    <div className="container py-3">
      {/* Cabecera de la Página */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-3 border-bottom border-secondary pb-3">
        <div>
          <h1 className="text-neon-blue mb-1" style={fuenteOrbitron}>
            📦 Gestión de Inventario
          </h1>
          <p className="text-secondary mb-0 small">
            Administración centralizada de catálogo, precios y existencias en MySQL
          </p>
        </div>

        <div className="d-flex align-items-center gap-2">
          <span className={`badge px-3 py-2 ${esAdmin ? "bg-danger" : "bg-warning text-dark"}`}>
            Rol: {rol || "VENDEDOR"}
          </span>
          {esAdmin && (
            <button
              className="btn btn-outline-info fw-bold d-flex align-items-center gap-1 shadow-sm"
              onClick={abrirModalCrear}
            >
              ➕ Nuevo Producto
            </button>
          )}
        </div>
      </div>

      {/* Alerta flotante o fija */}
      {alerta && (
        <Alert variant={alerta.tipo} dismissible onClose={() => setAlerta(null)} className="shadow">
          {alerta.mensaje}
        </Alert>
      )}

      {/* Barra de Filtros y Búsqueda */}
      <div className="row g-2 mb-4 bg-dark p-3 rounded border border-secondary align-items-center">
        <div className="col-12 col-md-6">
          <label htmlFor="buscar-producto" className="visually-hidden">
            Buscar producto
          </label>
          <input
            type="search"
            id="buscar-producto"
            list="sugerencias-productos"
            autoComplete="off"
            className="form-control bg-dark text-white border-secondary"
            placeholder="🔍 Buscar por nombre o descripción..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
          {/* Sugerencias del buscador con los nombres de los productos cargados */}
          <datalist id="sugerencias-productos">
            {productos.map((p) => (
              <option key={p.id} value={p.nombre} />
            ))}
          </datalist>
        </div>
        <div className="col-12 col-md-4">
          <label htmlFor="filtro-categoria" className="visually-hidden">
            Filtrar por categoría
          </label>
          <select
            id="filtro-categoria"
            className="form-select bg-dark text-white border-secondary"
            value={filtroCategoria}
            onChange={(e) => setFiltroCategoria(e.target.value)}
          >
            <option value="TODAS">Todas las categorías</option>
            {categoriasDisponibles.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
        <div className="col-12 col-md-2 text-md-end text-secondary small">
          Total: <strong className="text-neon-blue">{productosFiltrados.length}</strong> items
        </div>
      </div>

      {/* Indicador de carga */}
      {cargando ? (
        <div className="text-center py-5">
          <div className="spinner-border text-info" role="status">
            <span className="visually-hidden">Cargando...</span>
          </div>
          <p className="text-secondary mt-2" style={fuenteOrbitron}>
            Sincronizando inventario con la base de datos...
          </p>
        </div>
      ) : productosFiltrados.length === 0 ? (
        <div className="alert alert-secondary text-center py-5">
          <h4 style={fuenteOrbitron}>No se encontraron productos</h4>
          <p className="mb-0 text-muted">Intenta con otro término de búsqueda o categoría.</p>
        </div>
      ) : (
        /* Tabla de Productos */
        <div className="table-responsive rounded border border-secondary shadow">
          <table className="table table-dark table-hover align-middle mb-0">
            <thead className="table-secondary text-dark small text-uppercase">
              <tr>
                <th style={{ width: "60px" }}>ID</th>
                <th style={{ width: "70px" }}>Foto</th>
                <th>Producto</th>
                <th>Categoría</th>
                <th>Precio Unitario</th>
                <th className="text-center">Stock</th>
                <th className="text-center" style={{ width: "230px" }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {productosFiltrados.map((prod) => {
                const stockColor =
                  prod.stock <= 0 ? "bg-danger" : prod.stock < 5 ? "bg-warning text-dark" : "bg-success";
                const stockTexto =
                  prod.stock <= 0 ? "Agotado (0)" : `${prod.stock} unids.`;

                return (
                  <tr key={prod.id}>
                    <td className="text-secondary fw-semibold">#{prod.id}</td>
                    <td>
                      <img
                        src={prod.imagen}
                        alt={prod.nombre}
                        style={{
                          width: "48px",
                          height: "48px",
                          objectFit: "contain",
                          backgroundColor: "#fff",
                          borderRadius: "8px",
                          border: "1px solid rgba(0, 243, 255, 0.3)",
                        }}
                      />
                    </td>
                    <td>
                      <div className="fw-bold text-white">{prod.nombre}</div>
                      {prod.descripcion && (
                        <div className="text-secondary small text-truncate" style={{ maxWidth: "280px" }}>
                          {prod.descripcion}
                        </div>
                      )}
                    </td>
                    <td>
                      <span className="badge bg-secondary">{prod.categoria}</span>
                    </td>
                    <td className="fw-bold text-neon-blue">
                      ${prod.precio.toLocaleString("es-CL")}
                    </td>
                    <td className="text-center">
                      <span className={`badge ${stockColor} px-2 py-1`}>
                        {stockTexto}
                      </span>
                    </td>
                    <td className="text-center">
                      <div className="btn-group btn-group-sm" role="group">
                        <button
                          type="button"
                          className="btn btn-outline-info"
                          title={esAdmin ? "Editar producto completo" : "Editar nombre, categoría y descripción"}
                          onClick={() => abrirModalEditar(prod)}
                        >
                          ✏️ Editar
                        </button>
                        <button
                          type="button"
                          className={`btn ${esAdmin ? "btn-outline-warning" : "btn-outline-secondary disabled"}`}
                          title={esAdmin ? "Ajuste rápido de stock" : "Solo Administradores pueden modificar el stock"}
                          onClick={() => abrirModalStock(prod)}
                          disabled={!esAdmin}
                        >
                          🔢 Stock
                        </button>
                        <button
                          type="button"
                          className={`btn ${esAdmin ? "btn-outline-danger" : "btn-outline-secondary disabled"}`}
                          title={esAdmin ? "Eliminar producto de MySQL" : "Solo Administradores pueden eliminar"}
                          onClick={() => esAdmin && abrirModalEliminar(prod)}
                          disabled={!esAdmin}
                        >
                          🗑️
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* ======================================================== */}
      {/* 1. MODAL: CREAR PRODUCTO                                */}
      {/* ======================================================== */}
      <Modal show={modalCrear} onHide={() => setModalCrear(false)} centered data-bs-theme="dark">
        <Modal.Header closeButton className="border-secondary bg-dark">
          <Modal.Title style={fuenteOrbitron} className="text-neon-blue fs-5">
            ➕ Crear Nuevo Producto
          </Modal.Title>
        </Modal.Header>
        <Form noValidate onSubmit={handleCrearProducto}>
          <Modal.Body className="bg-dark text-white">
            <Form.Group className="mb-3" controlId="crear-nombre">
              <Form.Label className="small text-secondary">Nombre del Producto *</Form.Label>
              <Form.Control
                type="text"
                required
                autoComplete="off"
                placeholder="Ej: Teclado Mecánico RGB"
                value={formCrear.nombre}
                onChange={(e) => setFormCrear({ ...formCrear, nombre: e.target.value })}
                isInvalid={!!errores.nombre}
                className="bg-dark text-white border-secondary"
              />
              <Form.Control.Feedback type="invalid">{errores.nombre}</Form.Control.Feedback>
            </Form.Group>

            <div className="row g-2 mb-3">
              <Form.Group className="col-6" controlId="crear-categoria">
                <Form.Label className="small text-secondary">Categoría *</Form.Label>
                <Form.Select
                  value={formCrear.categoria}
                  onChange={(e) => setFormCrear({ ...formCrear, categoria: e.target.value })}
                  className="bg-dark text-white border-secondary"
                >
                  {categoriasDisponibles.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
              <Form.Group className="col-6" controlId="crear-precio">
                <Form.Label className="small text-secondary">Precio ($CLP) *</Form.Label>
                <Form.Control
                  type="number"
                  min="1"
                  step="1"
                  required
                  inputMode="numeric"
                  placeholder="39990"
                  value={formCrear.precio}
                  onChange={(e) => setFormCrear({ ...formCrear, precio: e.target.value })}
                  isInvalid={!!errores.precio}
                  className="bg-dark text-white border-secondary"
                />
                <Form.Control.Feedback type="invalid">{errores.precio}</Form.Control.Feedback>
              </Form.Group>
            </div>

            <Form.Group className="mb-3" controlId="crear-stock">
              <Form.Label className="small text-secondary">Stock Inicial *</Form.Label>
              <Form.Control
                type="number"
                min="0"
                step="1"
                required
                inputMode="numeric"
                placeholder="10"
                value={formCrear.stock}
                onChange={(e) => setFormCrear({ ...formCrear, stock: e.target.value })}
                isInvalid={!!errores.stock}
                className="bg-dark text-white border-secondary"
              />
              <Form.Control.Feedback type="invalid">{errores.stock}</Form.Control.Feedback>
            </Form.Group>

            <Form.Group className="mb-2" controlId="crear-descripcion">
              <Form.Label className="small text-secondary">Descripción</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                placeholder="Detalles técnicos, switches, conectividad..."
                value={formCrear.descripcion}
                onChange={(e) => setFormCrear({ ...formCrear, descripcion: e.target.value })}
                className="bg-dark text-white border-secondary"
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer className="border-secondary bg-dark">
            <Button variant="outline-secondary" onClick={() => setModalCrear(false)}>
              Cancelar
            </Button>
            <Button variant="info" type="submit" disabled={guardando} className="fw-bold">
              {guardando ? "Guardando..." : "Guardar Producto"}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* ======================================================== */}
      {/* 2. MODAL: EDITAR PRODUCTO                                */}
      {/* ======================================================== */}
      <Modal show={modalEditar} onHide={() => setModalEditar(false)} centered data-bs-theme="dark">
        <Modal.Header closeButton className="border-secondary bg-dark">
          <Modal.Title style={fuenteOrbitron} className="text-neon-blue fs-5">
            ✏️ Editar Producto #{productoSeleccionado?.id}
          </Modal.Title>
        </Modal.Header>
        <Form noValidate onSubmit={handleEditarProducto}>
          <Modal.Body className="bg-dark text-white">
            <Form.Group className="mb-3" controlId="editar-nombre">
              <Form.Label className="small text-secondary">Nombre del Producto *</Form.Label>
              <Form.Control
                type="text"
                required
                autoComplete="off"
                value={formEditar.nombre}
                onChange={(e) => setFormEditar({ ...formEditar, nombre: e.target.value })}
                isInvalid={!!errores.nombre}
                className="bg-dark text-white border-secondary"
              />
              <Form.Control.Feedback type="invalid">{errores.nombre}</Form.Control.Feedback>
            </Form.Group>

            <div className="row g-2 mb-3">
              <Form.Group className="col-6" controlId="editar-categoria">
                <Form.Label className="small text-secondary">Categoría *</Form.Label>
                <Form.Select
                  value={formEditar.categoria}
                  onChange={(e) => setFormEditar({ ...formEditar, categoria: e.target.value })}
                  className="bg-dark text-white border-secondary"
                >
                  {categoriasDisponibles.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
              <Form.Group className="col-6" controlId="editar-precio">
                <Form.Label className="small text-secondary">Precio ($CLP) *</Form.Label>
                <Form.Control
                  type="number"
                  min="1"
                  step="1"
                  required
                  inputMode="numeric"
                  disabled={!esAdmin}
                  value={formEditar.precio}
                  onChange={(e) => setFormEditar({ ...formEditar, precio: e.target.value })}
                  isInvalid={!!errores.precio}
                  className="bg-dark text-white border-secondary"
                />
                <Form.Control.Feedback type="invalid">{errores.precio}</Form.Control.Feedback>
              </Form.Group>
            </div>

            <Form.Group className="mb-3" controlId="editar-stock">
              <Form.Label className="small text-secondary">Stock Actual *</Form.Label>
              <Form.Control
                type="number"
                min="0"
                step="1"
                required
                inputMode="numeric"
                disabled={!esAdmin}
                value={formEditar.stock}
                onChange={(e) => setFormEditar({ ...formEditar, stock: e.target.value })}
                isInvalid={!!errores.stock}
                className="bg-dark text-white border-secondary"
              />
              <Form.Control.Feedback type="invalid">{errores.stock}</Form.Control.Feedback>
            </Form.Group>

            {!esAdmin && (
              <p className="small text-warning">
                🔒 Solo un Administrador puede modificar el precio y el stock.
              </p>
            )}

            <Form.Group className="mb-2" controlId="editar-descripcion">
              <Form.Label className="small text-secondary">Descripción</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                value={formEditar.descripcion}
                onChange={(e) => setFormEditar({ ...formEditar, descripcion: e.target.value })}
                className="bg-dark text-white border-secondary"
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer className="border-secondary bg-dark">
            <Button variant="outline-secondary" onClick={() => setModalEditar(false)}>
              Cancelar
            </Button>
            <Button variant="primary" type="submit" disabled={guardando} className="fw-bold">
              {guardando ? "Actualizando..." : "Actualizar Cambios"}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* ======================================================== */}
      {/* 3. MODAL: AJUSTAR STOCK RÁPIDO                            */}
      {/* ======================================================== */}
      <Modal show={modalStock} onHide={() => setModalStock(false)} centered size="sm" data-bs-theme="dark">
        <Modal.Header closeButton className="border-secondary bg-dark">
          <Modal.Title style={fuenteOrbitron} className="text-warning fs-6">
            🔢 Ajustar Stock
          </Modal.Title>
        </Modal.Header>
        <Form noValidate onSubmit={handleAjustarStock}>
          <Modal.Body className="bg-dark text-white">
            <p className="small text-secondary mb-2">
              Producto: <strong className="text-white">{productoSeleccionado?.nombre}</strong>
            </p>
            <Form.Group className="mb-2" controlId="stock-nuevo">
              <Form.Label className="small text-secondary">Nuevo Stock en Inventario:</Form.Label>
              <Form.Control
                type="number"
                min="0"
                step="1"
                required
                inputMode="numeric"
                value={nuevoStock}
                onChange={(e) => setNuevoStock(e.target.value)}
                isInvalid={!!errores.nuevoStock}
                className="bg-dark text-white border-secondary fs-5 text-center fw-bold text-warning"
                autoFocus
              />
              <Form.Control.Feedback type="invalid">{errores.nuevoStock}</Form.Control.Feedback>
            </Form.Group>
          </Modal.Body>
          <Modal.Footer className="border-secondary bg-dark">
            <Button variant="outline-secondary" size="sm" onClick={() => setModalStock(false)}>
              Cancelar
            </Button>
            <Button variant="warning" size="sm" type="submit" disabled={guardando} className="fw-bold">
              {guardando ? "Guardando..." : "Guardar Stock"}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* ======================================================== */}
      {/* 4. MODAL: CONFIRMAR ELIMINACIÓN (ADMIN)                  */}
      {/* ======================================================== */}
      <Modal show={modalEliminar} onHide={() => setModalEliminar(false)} centered data-bs-theme="dark">
        <Modal.Header closeButton className="border-secondary bg-dark">
          <Modal.Title style={fuenteOrbitron} className="text-danger fs-5">
            ⚠️ Confirmar Eliminación
          </Modal.Title>
        </Modal.Header>
        <Modal.Body className="bg-dark text-white">
          <p className="mb-2">
            ¿Estás seguro de que deseas eliminar permanentemente este producto del catálogo?
          </p>
          <div className="alert alert-dark border-danger text-center">
            <strong className="text-danger">{productoSeleccionado?.nombre}</strong> (ID: #{productoSeleccionado?.id})
          </div>
          <p className="small text-secondary mb-0">
            Esta acción eliminará el registro directamente de la base de datos MySQL y no se puede deshacer.
          </p>
        </Modal.Body>
        <Modal.Footer className="border-secondary bg-dark">
          <Button variant="outline-secondary" onClick={() => setModalEliminar(false)}>
            Cancelar
          </Button>
          <Button variant="danger" onClick={handleEliminarProducto} disabled={guardando} className="fw-bold">
            {guardando ? "Eliminando..." : "Sí, Eliminar de MySQL"}
          </Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
}

export default InventarioPage;
