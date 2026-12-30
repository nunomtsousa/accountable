import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ConfirmDelete } from "@/components/ConfirmDelete";

function setup(extra: Partial<React.ComponentProps<typeof ConfirmDelete>> = {}) {
  const onConfirm = vi.fn();
  const onOpenChange = vi.fn();
  render(
    <ConfirmDelete open onOpenChange={onOpenChange} title="Delete Fleet refit?" confirmLabel="Delete deal" onConfirm={onConfirm} {...extra}>
      Its 5 activities, including stage changes, will be deleted.
    </ConfirmDelete>,
  );
  return { onConfirm, onOpenChange };
}

describe("ConfirmDelete", () => {
  it("G-4: asks first, says what will happen, and starts with focus on Cancel", async () => {
    setup();
    expect(screen.getByRole("dialog", { name: "Delete Fleet refit?" })).toBeInTheDocument();
    expect(screen.getByText("Its 5 activities, including stage changes, will be deleted.")).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Cancel" })).toHaveFocus();
  });

  it("G-4: only the named button deletes, and Cancel closes without deleting", async () => {
    const { onConfirm, onOpenChange } = setup();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onConfirm).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Delete deal" }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it("G-7: a failed delete shows the reason and stays open", () => {
    setup({ error: "Can't reach the Accountable server." });
    expect(screen.getByRole("alert")).toHaveTextContent("Can't reach the Accountable server.");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});
