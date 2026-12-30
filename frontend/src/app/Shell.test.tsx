import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { Shell } from "@/app/Shell";

function screenWidth(wide: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: wide,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
}

function renderShell() {
  const router = createMemoryRouter([{ element: <Shell />, children: [{ index: true, element: <h1>Dashboard</h1> }] }]);
  return render(<RouterProvider router={router} />);
}

beforeEach(() => window.localStorage.clear());
afterEach(() => window.localStorage.clear());

describe("Shell", () => {
  it("N-5: shows the full sidebar on a wide screen", () => {
    screenWidth(true);
    renderShell();
    expect(screen.getByText("Customers, deals and follow-ups in one place.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Deals" })).toHaveTextContent("Deals");
  });

  it("N-5: collapses to a rail with named icon links below 1600 px", () => {
    screenWidth(false);
    renderShell();
    expect(screen.queryByText("Customers, deals and follow-ups in one place.")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Deals" })).toHaveTextContent("");
    expect(screen.getByRole("button", { name: "Expand the sidebar" })).toHaveAttribute("aria-expanded", "false");
  });

  it("N-5: the toggle overrides the screen width and is remembered", async () => {
    screenWidth(false);
    const first = renderShell();
    await userEvent.click(screen.getByRole("button", { name: "Expand the sidebar" }));
    expect(screen.getByText("Customers, deals and follow-ups in one place.")).toBeInTheDocument();
    expect(window.localStorage.getItem("accountable.sidebar")).toBe("expanded");
    first.unmount();

    renderShell();
    expect(screen.getByText("Customers, deals and follow-ups in one place.")).toBeInTheDocument();
  });
});
