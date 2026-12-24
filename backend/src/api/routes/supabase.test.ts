import { afterAll, describe, expect, it } from "vitest";
import { buildServer } from "../../server.js";

const app = buildServer();

describe("Supabase integration endpoints", () => {
  afterAll(async () => app.close());

  it("only exposes public Supabase configuration", async () => {
    const response = await app.inject({ method: "GET", url: "/api/public-config" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      supabase: {
        configured: false,
        url: null,
        anonKey: null
      }
    });
  });

  it("rejects protected Supabase-backed requests without a user token", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/library/upload-url",
      payload: { fileName: "file.txt" }
    });
    expect(response.statusCode).toBe(401);
    expect(response.json().error.code).toBe("UNAUTHORIZED");
  });
});
