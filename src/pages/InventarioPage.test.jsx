import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import InventarioPage from "./InventarioPage";
import clienteAxios from "../services/axiosConfig";

// El backend se simula: se prueba cómo el inventario usa la API y cómo responde la interfaz
vi.mock("../services/axiosConfig", () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

const PRODUCTOS = [
  { id: 1, nombre: "Logitech G502 HERO", descripcion: "Mouse gamer", categoria: "Mouse", precio: 44990, stock: 25 },
  { id: 2, nombre: "HyperX Alloy Origins", descripcion: "Teclado mecánico", categoria: "Teclado", precio: 69990, stock: 18 },
];

async function renderInventario(rol) {
  render(<InventarioPage rol={rol} />);
  await screen.findByText("Logitech G502 HERO");
}

function filaDe(nombre) {
  return screen.getByText(nombre).closest("tr");
}

describe("InventarioPage (CRUD de productos por rol)", () => {
  beforeEach(() => {
    clienteAxios.get.mockResolvedValue({ data: PRODUCTOS });
  });

  it("carga los productos desde GET /api/productos y los muestra en la tabla", async () => {
    await renderInventario("ADMINISTRADOR");

    expect(clienteAxios.get).toHaveBeenCalledWith("/api/productos");
    expect(screen.getByText("HyperX Alloy Origins")).toBeInTheDocument();
    expect(screen.getByText("$44.990")).toBeInTheDocument();
  });

  it("muestra un error si el backend no responde", async () => {
    clienteAxios.get.mockRejectedValueOnce(new Error("Network Error"));
    render(<InventarioPage rol="ADMINISTRADOR" />);

    expect(await screen.findByText("No se pudo cargar el inventario desde el servidor.")).toBeInTheDocument();
  });

  it("el ADMINISTRADOR ve el botón Nuevo Producto y las acciones habilitadas", async () => {
    await renderInventario("ADMINISTRADOR");

    expect(screen.getByRole("button", { name: /Nuevo Producto/ })).toBeInTheDocument();
    const fila = within(filaDe("Logitech G502 HERO"));
    expect(fila.getByRole("button", { name: /Stock/ })).toBeEnabled();
    expect(fila.getByTitle("Eliminar producto de MySQL")).toBeEnabled();
  });

  it("el VENDEDOR no puede crear, ajustar stock ni eliminar", async () => {
    await renderInventario("VENDEDOR");

    expect(screen.queryByRole("button", { name: /Nuevo Producto/ })).not.toBeInTheDocument();
    const fila = within(filaDe("Logitech G502 HERO"));
    expect(fila.getByRole("button", { name: /Stock/ })).toBeDisabled();
    expect(fila.getByTitle("Solo Administradores pueden eliminar")).toBeDisabled();
  });

  it("crea un producto con POST y lo agrega a la tabla sin recargar el catálogo", async () => {
    const user = userEvent.setup();
    clienteAxios.post.mockResolvedValueOnce({
      data: { id: 16, nombre: "Logitech G915 TKL", descripcion: "Teclado inalámbrico", categoria: "Teclado", precio: 169990, stock: 8 },
    });
    await renderInventario("ADMINISTRADOR");

    await user.click(screen.getByRole("button", { name: /Nuevo Producto/ }));
    const modal = within(await screen.findByRole("dialog"));
    await user.type(modal.getByPlaceholderText("Ej: Teclado Mecánico RGB"), "Logitech G915 TKL");
    await user.selectOptions(modal.getByRole("combobox"), "Teclado");
    await user.type(modal.getByPlaceholderText("39990"), "169990");
    await user.type(modal.getByPlaceholderText("10"), "8");
    await user.type(modal.getByPlaceholderText(/Detalles técnicos/), "Teclado inalámbrico");
    await user.click(modal.getByRole("button", { name: "Guardar Producto" }));

    expect(clienteAxios.post).toHaveBeenCalledWith("/api/productos", {
      nombre: "Logitech G915 TKL",
      descripcion: "Teclado inalámbrico",
      categoria: "Teclado",
      precio: 169990,
      stock: 8,
    });
    expect(await screen.findByText(/creado exitosamente/)).toBeInTheDocument();
    expect(screen.getByText("Logitech G915 TKL")).toBeInTheDocument();
    // La tabla se actualiza con la respuesta del servidor: no se vuelve a pedir la lista
    expect(clienteAxios.get).toHaveBeenCalledTimes(1);
  });

  it("muestra el mensaje de validación que devuelve el backend (400)", async () => {
    const user = userEvent.setup();
    clienteAxios.post.mockRejectedValueOnce({
      response: { status: 400, data: { mensaje: "Datos inválidos", errores: { nombre: "Ya existe un producto con ese nombre" } } },
    });
    await renderInventario("ADMINISTRADOR");

    await user.click(screen.getByRole("button", { name: /Nuevo Producto/ }));
    const modal = within(await screen.findByRole("dialog"));
    await user.type(modal.getByPlaceholderText("Ej: Teclado Mecánico RGB"), "Logitech G502 HERO");
    await user.type(modal.getByPlaceholderText("39990"), "44990");
    await user.type(modal.getByPlaceholderText("10"), "5");
    await user.click(modal.getByRole("button", { name: "Guardar Producto" }));

    expect(await screen.findByText("Datos inválidos: Ya existe un producto con ese nombre")).toBeInTheDocument();
  });

  it("el VENDEDOR edita la descripción con PUT, con precio y stock bloqueados", async () => {
    const user = userEvent.setup();
    clienteAxios.put.mockResolvedValueOnce({ data: { ...PRODUCTOS[0], descripcion: "Mouse gamer RGB" } });
    await renderInventario("VENDEDOR");

    await user.click(within(filaDe("Logitech G502 HERO")).getByRole("button", { name: /Editar/ }));
    const modal = within(await screen.findByRole("dialog"));
    const [precio, stock] = modal.getAllByRole("spinbutton");
    expect(precio).toBeDisabled();
    expect(stock).toBeDisabled();
    expect(modal.getByText(/Solo un Administrador puede modificar el precio y el stock/)).toBeInTheDocument();

    const descripcion = modal.getByDisplayValue("Mouse gamer");
    await user.clear(descripcion);
    await user.type(descripcion, "Mouse gamer RGB");
    await user.click(modal.getByRole("button", { name: "Actualizar Cambios" }));

    // Se envían el precio y el stock originales, aunque alguien manipule el formulario
    expect(clienteAxios.put).toHaveBeenCalledWith("/api/productos/1", {
      nombre: "Logitech G502 HERO",
      descripcion: "Mouse gamer RGB",
      categoria: "Mouse",
      precio: 44990,
      stock: 25,
    });
    expect(await screen.findByText(/actualizado correctamente/)).toBeInTheDocument();
  });

  it("el ADMINISTRADOR ajusta el stock con PATCH y la fila se actualiza", async () => {
    const user = userEvent.setup();
    clienteAxios.patch.mockResolvedValueOnce({ data: { ...PRODUCTOS[1], stock: 40 } });
    await renderInventario("ADMINISTRADOR");

    await user.click(within(filaDe("HyperX Alloy Origins")).getByRole("button", { name: /Stock/ }));
    const modal = within(await screen.findByRole("dialog"));
    const campo = modal.getByRole("spinbutton");
    await user.clear(campo);
    await user.type(campo, "40");
    await user.click(modal.getByRole("button", { name: "Guardar Stock" }));

    expect(clienteAxios.patch).toHaveBeenCalledWith("/api/productos/2/stock", { stock: 40 });
    expect(await screen.findByText(/actualizado a 40 unidades/)).toBeInTheDocument();
  });

  it("el ADMINISTRADOR elimina un producto con DELETE tras confirmar", async () => {
    const user = userEvent.setup();
    clienteAxios.delete.mockResolvedValueOnce({ status: 204 });
    await renderInventario("ADMINISTRADOR");

    await user.click(within(filaDe("HyperX Alloy Origins")).getByTitle("Eliminar producto de MySQL"));
    const modal = within(await screen.findByRole("dialog"));
    await user.click(modal.getByRole("button", { name: "Sí, Eliminar de MySQL" }));

    expect(clienteAxios.delete).toHaveBeenCalledWith("/api/productos/2");
    await waitFor(() => expect(screen.queryByText("HyperX Alloy Origins")).not.toBeInTheDocument());
    expect(screen.getByText(/eliminado correctamente/)).toBeInTheDocument();
  });

  it("filtra la tabla con el buscador", async () => {
    const user = userEvent.setup();
    await renderInventario("ADMINISTRADOR");

    await user.type(screen.getByPlaceholderText(/Buscar por nombre o descripción/), "hyperx");

    expect(screen.getByText("HyperX Alloy Origins")).toBeInTheDocument();
    expect(screen.queryByText("Logitech G502 HERO")).not.toBeInTheDocument();
  });

  it("valida el formulario de creación y muestra el error bajo cada campo", async () => {
    const user = userEvent.setup();
    await renderInventario("ADMINISTRADOR");

    await user.click(screen.getByRole("button", { name: /Nuevo Producto/ }));
    const modal = within(await screen.findByRole("dialog"));
    await user.type(modal.getByLabelText(/Nombre del Producto/), "AB");
    await user.type(modal.getByLabelText(/Precio/), "0");
    await user.click(modal.getByRole("button", { name: "Guardar Producto" }));

    expect(modal.getByText("El nombre debe tener al menos 3 caracteres.")).toBeInTheDocument();
    expect(modal.getByText("Ingresa un precio entero mayor a 0.")).toBeInTheDocument();
    expect(modal.getByText("El stock debe ser un número entero igual o mayor a 0.")).toBeInTheDocument();
    expect(modal.getByLabelText(/Stock Inicial/)).toHaveClass("is-invalid");
    expect(clienteAxios.post).not.toHaveBeenCalled();
  });

  it("el buscador sugiere los nombres de los productos cargados", async () => {
    await renderInventario("ADMINISTRADOR");

    const buscador = screen.getByLabelText("Buscar producto");
    expect(buscador).toHaveAttribute("list", "sugerencias-productos");
    const sugerencias = document.querySelectorAll("#sugerencias-productos option");
    expect([...sugerencias].map((o) => o.value)).toContain("HyperX Alloy Origins");
  });
});
