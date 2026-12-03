import { describe, it, expect } from "vitest";
import { parsePublicEnv, parseServerEnv } from "./env";

describe("env validation", () => {
  const good = {
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "a".repeat(30),
    NEXT_PUBLIC_APP_URL: "http://localhost:3000",
  };
  it("accepts a valid public config (Razorpay optional)", () => {
    expect(parsePublicEnv(good).NEXT_PUBLIC_APP_URL).toBe("http://localhost:3000");
  });
  it("rejects a bad URL and names the variable", () => {
    expect(() => parsePublicEnv({ ...good, NEXT_PUBLIC_SUPABASE_URL: "nope" })).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);
  });
  it("requires the service role key on the server", () => {
    expect(() => parseServerEnv({})).toThrow(/SUPABASE_SERVICE_ROLE_KEY/);
    expect(parseServerEnv({ SUPABASE_SERVICE_ROLE_KEY: "k".repeat(30) }).SUPABASE_SERVICE_ROLE_KEY).toHaveLength(30);
  });
});
