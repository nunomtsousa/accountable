import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import { Sidebar } from "@/app/Sidebar";

describe("Sidebar", () => {
  it("G-1: lists the five sections, with the current one marked", () => {
    render(
      <MemoryRouter initialEntries={["/deals"]}>
        <Sidebar />
      </MemoryRouter>,
    );
    const links = screen.getAllByRole("link").map((link) => link.textContent);
    expect(links).toEqual(["Dashboard", "Organizations", "Contacts", "Deals", "Pipeline"]);
    expect(screen.getByRole("link", { name: "Deals" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Dashboard" })).not.toHaveAttribute("aria-current");
  });
});
