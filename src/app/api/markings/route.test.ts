import { describe, expect, it, vi } from "vitest";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const cookieStore = new Map<string, string>();

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = cookieStore.get(name);
      return value ? { name, value } : undefined;
    },
  }),
}));

describe("/api/markings route handler", () => {
  it("returns 400 on invalid payload and persists markings with anonymous cookie", async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "rnt-api-"));
    const prevCwd = process.cwd();
    process.chdir(tmpDir);
    cookieStore.clear();

    try {
      const { GET, POST } = await import("./route");

      const badReq = new Request("http://localhost/api/markings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fixtureId: "" }),
      });
      const badRes = await POST(badReq);
      expect(badRes.status).toBe(400);

      const postReq = new Request("http://localhost/api/markings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fixtureId: "match-1", marked: true }),
      });
      const postRes = await POST(postReq);
      expect(postRes.status).toBe(200);
      const postJson = (await postRes.json()) as { markedFixtureIds: string[] };
      expect(postJson.markedFixtureIds).toEqual(["match-1"]);

      const setCookie = postRes.cookies.get("rnt_device_token");
      expect(setCookie?.value).toBeTruthy();

      cookieStore.set("rnt_device_token", setCookie!.value);
      const getRes = await GET();
      const getJson = (await getRes.json()) as { markedFixtureIds: string[] };
      expect(getJson.markedFixtureIds).toEqual(["match-1"]);
    } finally {
      process.chdir(prevCwd);
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });
});
