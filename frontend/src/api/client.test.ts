import { afterEach, describe, expect, it, vi } from "vitest";

import { api, ApiError, UNREACHABLE_MESSAGE } from "@/api/client";

function respond(status: number, body?: unknown) {
  return vi.fn().mockResolvedValue(
    new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  );
}

afterEach(() => vi.unstubAllGlobals());

describe("api client", () => {
  it("G-7: a network failure becomes a message about the server", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const error = await api.get("/deals").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).toBe(UNREACHABLE_MESSAGE);
    expect((error as ApiError).isUnreachable).toBe(true);
  });

  it("G-7: an empty gateway error from the dev proxy also means the server is down", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 502 })));
    await expect(api.get("/deals")).rejects.toMatchObject({ message: UNREACHABLE_MESSAGE });
  });

  it("G-7: an HTTP error keeps the server's reason", async () => {
    vi.stubGlobal("fetch", respond(404, { detail: "Deal 9 not found" }));
    await expect(api.get("/deals/9")).rejects.toMatchObject({ status: 404, message: "Deal 9 not found" });
  });

  it("G-7: a 422 maps its errors to field names", async () => {
    vi.stubGlobal(
      "fetch",
      respond(422, {
        detail: [
          { loc: ["body", "value"], msg: "Input should be greater than or equal to 0", type: "greater_than_equal" },
          { loc: ["body", "name"], msg: "String should have at least 1 character", type: "string_too_short" },
        ],
      }),
    );
    const error = (await api.post("/deals", {}).catch((e: unknown) => e)) as ApiError;
    expect(error.status).toBe(422);
    expect(error.fieldErrors).toEqual({
      value: "Input should be greater than or equal to 0",
      name: "String should have at least 1 character",
    });
  });

  it("sends JSON and a query string, and returns nothing for 204", async () => {
    const fetchMock = respond(200, { ok: true });
    vi.stubGlobal("fetch", fetchMock);
    await api.get("/dashboard", { months: 6, skip: undefined });
    expect(fetchMock).toHaveBeenCalledWith("/api/dashboard?months=6", expect.objectContaining({ method: "GET" }));

    const noContent = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", noContent);
    await expect(api.delete("/deals/1")).resolves.toBeUndefined();
  });
});
