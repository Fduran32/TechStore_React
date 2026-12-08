import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { authService } from "../services/authService";
import { mensajeDeError, nombreConocido } from "../services/sesion";

function Login({ onLogin }) {
  const fuenteOrbitron = { fontFamily: "'Orbitron', sans-serif" };

  const [usuario, setUsuario] = useState("");
  const [password, setPassword] = useState("");
  const [cargando, setCargando] = useState(false);
  const [alerta, setAlerta] = useState(null);
  // Errores de validación que se muestran bajo cada campo
  const [errores, setErrores] = useState({});

  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();

    // Validación por campo antes de llamar al backend
    const nuevosErrores = {};
    if (!usuario.trim()) {
      nuevosErrores.usuario = "Ingresa tu usuario o tu RUT.";
    }
    if (!password) {
      nuevosErrores.password = "Ingresa tu contraseña.";
    } else if (password.length < 4) {
      nuevosErrores.password = "La contraseña debe tener al menos 4 caracteres.";
    }
    setErrores(nuevosErrores);
    if (Object.keys(nuevosErrores).length > 0) {
      return;
    }

    // Mapeo inteligente: permite escribir "admin", "vendedor", "cliente" o el RUT directo
    const mapaAlias = {
      admin: "11111111-1",
      administrador: "11111111-1",
      felipe: "11111111-1",
      vendedor: "12345678-5",
      claudio: "12345678-5",
      cliente: "20456789-1",
    };

    const usuarioNormalizado = usuario.trim().toLowerCase();
    const rutFinal = mapaAlias[usuarioNormalizado] || usuario.trim();

    try {
      setCargando(true);
      setAlerta(null);

      // Enviamos la petición al backend con el RUT mapeado, la contraseña y el nombre ingresado
      const data = await authService.login(rutFinal, password, usuario.trim());

      const usuarioMostrar = nombreConocido(usuario.trim()) || nombreConocido(rutFinal) || usuario.trim();

      setAlerta({
        tipo: "exito",
        titulo: "Autenticación Exitosa",
        mensaje: `Bienvenido/a ${usuarioMostrar}. Rol asignado: [${data.rol}]. Redirigiendo...`,
      });

      // Notificamos a App.jsx para actualizar la sesión
      if (onLogin) {
        onLogin(usuarioMostrar, data.rol);
      }

      setTimeout(() => {
        navigate("/");
      }, 1200);

    } catch (error) {
      console.error("[ERROR][LOGIN] Fallo de inicio de sesión:", error);
      const mensajeServidor = error.response
        ? mensajeDeError(error, "Usuario o contraseña incorrectos. Intenta nuevamente.")
        : "No se pudo conectar con el servidor. Verifica que el backend esté activo.";
      setAlerta({
        tipo: "error",
        titulo: "Acceso Denegado",
        mensaje: mensajeServidor,
      });
    } finally {
      setCargando(false);
    }
  }

  return (
    <div className="py-5 d-flex justify-content-center position-relative">
      {/* Alerta flotante modal */}
      {alerta && (
        <div
          className="position-fixed top-0 start-0 w-100 h-100 d-flex justify-content-center align-items-center"
          style={{ backgroundColor: "rgba(0, 0, 0, 0.8)", zIndex: 9999 }}
        >
          <div
            className={`card bg-dark text-white p-4 text-center shadow-lg border-${
              alerta.tipo === "exito" ? "success" : "danger"
            }`}
            style={{
              maxWidth: "420px",
              width: "90%",
              borderRadius: "16px",
              borderWidth: "2px",
            }}
          >
            <h3
              className={`fw-bold mb-2 ${
                alerta.tipo === "exito" ? "text-success" : "text-danger"
              }`}
              style={fuenteOrbitron}
            >
              {alerta.titulo}
            </h3>

            <p className="text-secondary mb-4">{alerta.mensaje}</p>

            {alerta.tipo === "error" && (
              <button
                type="button"
                className="btn btn-outline-danger px-4 py-2 fw-bold"
                onClick={() => setAlerta(null)}
              >
                Intentar de nuevo
              </button>
            )}

            {alerta.tipo === "exito" && (
              <div
                className="spinner-border text-success spinner-border-sm mx-auto"
                role="status"
              >
                <span className="visually-hidden">Cargando...</span>
              </div>
            )}
          </div>
        </div>
      )}

      <div
        className="card bg-dark text-white border-secondary p-4 shadow-lg"
        style={{ maxWidth: "420px", width: "100%" }}
      >
        <h2
          className="text-center text-neon-blue mb-4 fw-bold"
          style={fuenteOrbitron}
        >
          Iniciar Sesión
        </h2>

        <form noValidate onSubmit={handleSubmit}>
          {/* Campo Usuario */}
          <div className="mb-3">
            <label htmlFor="usuario" className="form-label text-secondary">
              Usuario
            </label>
            <input
              type="text"
              id="usuario"
              name="usuario"
              className={`form-control bg-dark text-white border-secondary ${
                errores.usuario ? "is-invalid" : ""
              }`}
              placeholder="Ingresa tu usuario (ej: admin, vendedor, cliente)"
              autoComplete="username"
              list="usuarios-sugeridos"
              value={usuario}
              onChange={(e) => {
                setUsuario(e.target.value);
                setErrores({ ...errores, usuario: undefined });
              }}
              aria-invalid={!!errores.usuario}
              aria-describedby={errores.usuario ? "usuario-error" : undefined}
              required
            />
            {/* Sugerencias con las cuentas de prueba */}
            <datalist id="usuarios-sugeridos">
              <option value="admin" />
              <option value="vendedor" />
              <option value="cliente" />
            </datalist>
            {errores.usuario && (
              <div id="usuario-error" className="invalid-feedback">
                {errores.usuario}
              </div>
            )}
          </div>

          {/* Campo Contraseña con Ñ */}
          <div className="mb-4">
            <label htmlFor="password" className="form-label text-secondary">
              Contraseña
            </label>
            <input
              type="password"
              id="password"
              name="password"
              className={`form-control bg-dark text-white border-secondary ${
                errores.password ? "is-invalid" : ""
              }`}
              placeholder="Ingresa tu clave"
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setErrores({ ...errores, password: undefined });
              }}
              aria-invalid={!!errores.password}
              aria-describedby={errores.password ? "password-error" : undefined}
              required
            />
            {errores.password && (
              <div id="password-error" className="invalid-feedback">
                {errores.password}
              </div>
            )}
          </div>

          {/* Botón Ingresar */}
          <button
            type="submit"
            className="btn btn-neon w-100 fw-bold py-2"
            style={fuenteOrbitron}
            disabled={cargando}
          >
            {cargando ? "Verificando..." : "Ingresar"}
          </button>
        </form>

        {/* Guía visual para el evaluador */}
        <div className="mt-4 pt-3 border-top border-secondary text-secondary small">
          <div className="fw-bold mb-1">Cuentas de acceso:</div>
          <div>Admin: <code>admin</code> / <code>Admin123</code></div>
          <div>Vendedor: <code>vendedor</code> / <code>Vendedor123</code></div>
          <div>Cliente: <code>cliente</code> / <code>Cliente123</code></div>
          <div className="text-muted mt-2" style={{ fontSize: "0.75rem" }}>
            * También puedes ingresar directamente con el RUT si lo prefieres.
          </div>
        </div>
      </div>
    </div>
  );
}

export default Login;
