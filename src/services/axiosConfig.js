import axios from "axios";
import { msRestantesToken, notificarSesionExpirada } from "./sesion";

// URL del backend configurable por entorno (.env -> VITE_API_URL)
export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8081";

// Instancia centralizada de Axios apuntando al backend Spring Boot
const clienteAxios = axios.create({
  baseURL: API_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 10000,
});

// Si al token le quedan menos de 30 minutos, se renueva antes de enviar la petición
export const UMBRAL_RENOVACION_MS = 30 * 60 * 1000;

// Evita pedir varias renovaciones a la vez si salen muchas peticiones juntas
let renovacionEnCurso = null;

// Pide al backend un token nuevo (POST /api/auth/refresh) usando el token actual, que aún debe estar vigente.
// Se usa axios directo (no clienteAxios) para que esta petición no vuelva a pasar por el interceptor.
export function renovarToken() {
  const tokenActual = localStorage.getItem("token");
  if (!tokenActual) return Promise.resolve(null);

  if (!renovacionEnCurso) {
    renovacionEnCurso = axios
      .post(`${API_URL}/api/auth/refresh`, null, {
        headers: { Authorization: `Bearer ${tokenActual}` },
        timeout: 10000,
      })
      .then(({ data }) => {
        // Si el usuario cerró sesión mientras tanto, no se guarda el token nuevo
        if (!data?.token || localStorage.getItem("token") !== tokenActual) return null;
        localStorage.setItem("token", data.token);
        if (data.rol) localStorage.setItem("rol", data.rol);
        console.log("[INFO][JWT] Token renovado: la sesion se extiende 24 horas mas.");
        return data.token;
      })
      .catch((error) => {
        // Si no se pudo renovar, se sigue usando el token actual mientras esté vigente
        console.warn("[WARN][JWT] No se pudo renovar el token:", error.response?.data || error.message);
        return null;
      })
      .finally(() => {
        renovacionEnCurso = null;
      });
  }

  return renovacionEnCurso;
}

// Interceptor de Solicitud (Request): adjunta el JWT solo si sigue vigente y lo renueva si está por vencer
clienteAxios.interceptors.request.use(
  async (config) => {
    let token = localStorage.getItem("token");

    if (token) {
      let restante = msRestantesToken(token);
      const esPeticionDeAuth = config.url?.includes("/auth/");

      if (restante > 0 && restante < UMBRAL_RENOVACION_MS && !esPeticionDeAuth) {
        const tokenNuevo = await renovarToken();
        if (tokenNuevo) {
          token = tokenNuevo;
          restante = msRestantesToken(tokenNuevo);
        }
      }

      if (restante === 0) {
        // Token vencido: no se envía y se cierra la sesión en toda la app
        console.warn("[WARN][JWT] Token expirado. Se cierra la sesion y la peticion sale sin credenciales.");
        notificarSesionExpirada();
      } else {
        console.log(`[INFO][JWT] Token valido (vigencia restante: ~${Math.round(restante / 60000)} min). Header Bearer inyectado.`);
        config.headers.Authorization = `Bearer ${token}`;
      }
    } else {
      console.log(`[INFO][HTTP] Peticion publica sin credenciales hacia: ${config.method?.toUpperCase()} ${config.url}`);
    }

    return config;
  },
  (error) => {
    console.error("[ERROR][AXIOS] Fallo al preparar la peticion HTTP:", error);
    return Promise.reject(error);
  }
);

// Interceptor de Respuesta (Response): gestiona errores globales
clienteAxios.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {
      const { status, data } = error.response;
      const esLogin = error.config?.url?.includes("/auth/login");

      if (status === 401 && !esLogin) {
        // El servidor rechazó el token: se cierra la sesión también en el estado de React
        console.error("[ERROR][AUTH 401] Acceso no autorizado o token vencido:", data);
        if (localStorage.getItem("token")) {
          notificarSesionExpirada();
        }
      } else if (status === 403) {
        console.error("[ERROR][AUTH 403] Permisos insuficientes para el recurso solicitado.");
      } else if (status >= 500) {
        console.error("[ERROR][SERVER 500] Error interno en el servicio backend.");
      }
    } else {
      console.error(`[ERROR][NETWORK] Error de comunicacion con el servidor en ${API_URL}.`);
    }

    return Promise.reject(error);
  }
);

export default clienteAxios;
