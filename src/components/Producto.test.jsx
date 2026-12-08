import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Producto from "./Producto";

describe("Componente Producto", () => {
  const productoEjemplo = {
    id: 1,
    nombre: "Teclado Mecánico RGB",
    precio: 45000,
    descripcion: "Switches mecánicos táctiles",
    imagen: "/img/teclado.jpg",
    stock: 5,
  };

  it("muestra el producto y su precio", () => {
    render(
      <Producto
        producto={productoEjemplo}
        mostrarDetalle={true}
        agregarAlCarrito={vi.fn()}
      />
    );

    expect(screen.getByText(/Teclado Mecánico RGB/)).toBeInTheDocument();
    expect(screen.getByText(/45\.000/)).toBeInTheDocument();
  });

  it("llama a agregarAlCarrito al hacer clic en Añadir al Carrito", async () => {
    const usuario = userEvent.setup();
    const agregarAlCarrito = vi.fn();

    render(
      <Producto
        producto={productoEjemplo}
        mostrarDetalle={true}
        agregarAlCarrito={agregarAlCarrito}
      />
    );

    await usuario.click(
      screen.getByRole("button", {
        name: /Añadir al Carrito/i,
      })
    );

    expect(agregarAlCarrito).toHaveBeenCalledWith(productoEjemplo);
  });

  it("muestra Agotado y deshabilita el botón cuando no hay stock", () => {
    render(
      <Producto
        producto={{ ...productoEjemplo, stock: 0 }}
        mostrarDetalle={true}
        agregarAlCarrito={vi.fn()}
      />
    );

    expect(screen.getByRole("button", { name: /Agotado/i })).toBeDisabled();
  });

  it("se marca como <article> con el nombre como título", () => {
    render(<Producto producto={productoEjemplo} agregarAlCarrito={vi.fn()} />);

    const tarjeta = screen.getByRole("article");
    expect(tarjeta).toContainElement(screen.getByRole("heading", { name: "Teclado Mecánico RGB" }));
  });
});
