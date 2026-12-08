import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Productos from "./Productos";
import Inicio from "./Inicio";
import CompraExitosa from "./CompraExitosa";
import clienteAxios from "../services/axiosConfig";

// El backend se simula: se prueba cómo las páginas consumen GET /api/productos
vi.mock("../services/axiosConfig", () => ({ default: { get: vi.fn() } }));

const PRODUCTOS = [
  { id: 1, nombre: "Logitech G502 HERO", descripcion: "Mouse gamer", categoria: "Mouse", precio: 44990, stock: 25 },
  { id: 2, nombre: "HyperX Alloy Origins", descripcion: "Teclado mecánico", categoria: "Teclado", precio: 69990, stock: 18 },
  { id: 3, nombre: "Logitech C920 HD Pro", descripcion: "Cámara web", categoria: "Cámara web", precio: 59990, stock: 14 },
  { id: 4, nombre: "Razer Kiyo", descripcion: "Cámara con luz", categoria: "Cámara web", precio: 79990, stock: 0 },
];

describe("Página Productos (catálogo)", () => {
  beforeEach(() => {
    clienteAxios.get.mockResolvedValue({ data: PRODUCTOS });
  });

  it("carga el catálogo desde la API y muestra una tarjeta por producto", async () => {
    render(<Productos agregarAlCarrito={vi.fn()} />);

    expect(await screen.findByText("Logitech G502 HERO")).toBeInTheDocument();
    expect(clienteAxios.get).toHaveBeenCalledWith("/api/productos");
    expect(screen.getByText("Razer Kiyo")).toBeInTheDocument();
  });

  it("un producto sin stock aparece agotado y no se puede añadir", async () => {
    render(<Productos agregarAlCarrito={vi.fn()} />);
    await screen.findByText("Razer Kiyo");

    expect(screen.getAllByRole("button", { name: /Añadir al Carrito/ })).toHaveLength(3);
    expect(screen.getByRole("button", { name: /Agotado/ })).toBeDisabled();
  });

  it("al añadir un producto entrega sus datos al carrito", async () => {
    const user = userEvent.setup();
    const agregarAlCarrito = vi.fn();
    render(<Productos agregarAlCarrito={agregarAlCarrito} />);
    await screen.findByText("Logitech G502 HERO");

    await user.click(screen.getAllByRole("button", { name: /Añadir al Carrito/ })[0]);

    expect(agregarAlCarrito).toHaveBeenCalledWith(expect.objectContaining({ id: 1, nombre: "Logitech G502 HERO" }));
  });

  it("muestra un mensaje claro si el backend no está disponible", async () => {
    clienteAxios.get.mockRejectedValueOnce(new Error("Network Error"));
    render(<Productos agregarAlCarrito={vi.fn()} />);

    expect(await screen.findByText(/No se pudo conectar con el servicio de productos/)).toBeInTheDocument();
  });

  it("incluye el video embebido del producto destacado", async () => {
    const { container } = render(<Productos agregarAlCarrito={vi.fn()} />);
    await screen.findByText("Logitech G502 HERO");

    expect(container.querySelector("video")).toBeInTheDocument();
  });
});

describe("Página Inicio", () => {
  it("muestra solo los tres primeros productos como destacados", async () => {
    clienteAxios.get.mockResolvedValue({ data: PRODUCTOS });
    render(<Inicio agregarAlCarrito={vi.fn()} />);

    expect(await screen.findByText("Logitech G502 HERO")).toBeInTheDocument();
    expect(screen.getByText("Logitech C920 HD Pro")).toBeInTheDocument();
    expect(screen.queryByText("Razer Kiyo")).not.toBeInTheDocument();
  });
});

describe("Página Compra Exitosa", () => {
  it("confirma la compra y ofrece ir a Mis Compras", () => {
    render(
      <MemoryRouter initialEntries={[{ pathname: "/compra-exitosa", state: { orden: { id: "TK-123456" } } }]}>
        <CompraExitosa />
      </MemoryRouter>
    );

    expect(screen.getByRole("heading", { name: /Compra Exitosa/ })).toBeInTheDocument();
    expect(screen.getByText("#TK-123456")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Ver Mis Compras/ })).toHaveAttribute("href", "/mis-compras");
  });
});
