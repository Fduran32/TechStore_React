import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import BarraNavegacion from "./BarraNavegacion";

function renderBarra(props) {
  render(
    <MemoryRouter initialEntries={["/"]}>
      <BarraNavegacion totalCarrito={0} usuario={null} rol={null} onLogout={vi.fn()} {...props} />
      <Routes>
        <Route path="/" element={<p>Página de inicio</p>} />
        <Route path="/login" element={<p>Pantalla de login</p>} />
      </Routes>
    </MemoryRouter>
  );
}

describe("BarraNavegacion (menú según el rol)", () => {
  it("un visitante ve Iniciar Sesión y no ve Inventario", () => {
    renderBarra();

    expect(screen.getByRole("link", { name: /Iniciar Sesión/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Inventario/ })).not.toBeInTheDocument();
  });

  it("un CLIENTE ve su nombre, su rol y el contador del carrito, pero no Inventario", () => {
    renderBarra({ usuario: "cliente", rol: "CLIENTE", totalCarrito: 3 });

    expect(screen.getByRole("link", { name: /cliente/ })).toHaveTextContent("CLIENTE");
    expect(screen.getByRole("link", { name: /Carrito/ })).toHaveTextContent("3");
    expect(screen.queryByRole("link", { name: /Inventario/ })).not.toBeInTheDocument();
  });

  it.each(["ADMINISTRADOR", "VENDEDOR"])("un %s ve el enlace a Inventario", (rol) => {
    renderBarra({ usuario: "x", rol });

    expect(screen.getByRole("link", { name: /Inventario/ })).toHaveAttribute("href", "/inventario");
  });

  it("al confirmar Salir cierra la sesión y lleva al login", async () => {
    const user = userEvent.setup();
    const onLogout = vi.fn();
    renderBarra({ usuario: "cliente", rol: "CLIENTE", onLogout });

    await user.click(screen.getByRole("button", { name: /Salir/ }));
    await user.click(await screen.findByRole("button", { name: /Cerrar sesión/ }));

    // La despedida dura 1,5 s antes de cerrar la sesión
    expect(await screen.findByText("Pantalla de login", {}, { timeout: 3000 })).toBeInTheDocument();
    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it("si cancela, la sesión sigue abierta", async () => {
    const user = userEvent.setup();
    const onLogout = vi.fn();
    renderBarra({ usuario: "cliente", rol: "CLIENTE", onLogout });

    await user.click(screen.getByRole("button", { name: /Salir/ }));
    await user.click(await screen.findByRole("button", { name: /Cancelar/ }));

    expect(onLogout).not.toHaveBeenCalled();
    expect(screen.getByText("Página de inicio")).toBeInTheDocument();
  });

  it("el menú va dentro del <header> de la página", () => {
    renderBarra();

    expect(screen.getByRole("banner")).toContainElement(screen.getByRole("navigation"));
  });
});
