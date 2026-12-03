import { describe, it, expect } from "vitest";
import { mapDbError, NO_PERMISSION } from "./errors";

describe("mapDbError", () => {
  it("maps known codes to friendly text", () => {
    expect(mapDbError({ code: "23505" }, "slug")).toMatch(/already taken/);
    expect(mapDbError({ code: "23503" }, "tax_rate_delete")).toMatch(/Deactivate/);
    expect(mapDbError({ code: "42501" })).toBe(NO_PERMISSION);
    expect(mapDbError({ code: "54000" })).toMatch(/limit/);
  });
  it("never leaks raw database text", () => {
    const msg = mapDbError({ code: "XX000", message: 'relation "restaurant_tax_settings" secret detail' });
    expect(msg).toBe("Something went wrong. Please try again.");
    expect(mapDbError(null)).toBe("Something went wrong. Please try again.");
  });
});
