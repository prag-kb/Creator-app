import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb, resetDb } from "../helpers/db.js";
import { newAgent, pngBytes, register, resetLimiters } from "../helpers/app.js";

beforeEach(async () => {
  await resetDb();
  resetLimiters();
});
afterAll(closeDb);

async function signedIn(email = "aanya@example.com") {
  const agent = newAgent();
  await register(agent, email);
  return agent;
}

const profile = { firstName: "Aanya", lastName: "Kapoor", username: "aanya" };

describe("profile routes", () => {
  it("username check needs auth", async () => {
    const res = await newAgent().get("/api/username/check").query({ u: "aanya" });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("username check reports availability for a signed-in user", async () => {
    const agent = await signedIn();
    const res = await agent.get("/api/username/check").query({ u: "aanya", first: "Aanya", last: "Kapoor" });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ username: "aanya", available: true, suggestions: [] });
  });

  it("avatar PNG upload returns an avatarUrl and the image is served", async () => {
    const agent = await signedIn();
    const res = await agent.post("/api/profile/avatar").attach("avatar", pngBytes(), "photo.png");
    expect(res.status).toBe(200);
    expect(res.body.avatarUrl).toMatch(/^\/api\/avatars\/[0-9a-f-]+\?v=\d+$/);
    const img = await agent.get(res.body.avatarUrl);
    expect(img.status).toBe(200);
    expect(img.headers["content-type"]).toMatch(/image\/png/);
  });

  it("an upload under the wrong field name returns 400 VALIDATION_FAILED", async () => {
    const agent = await signedIn();
    const res = await agent.post("/api/profile/avatar").attach("wrong", pngBytes(), "photo.png");
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_FAILED");
  });

  it("rejects a text file named photo.png", async () => {
    const agent = await signedIn();
    const res = await agent
      .post("/api/profile/avatar")
      .attach("avatar", Buffer.from("just some text, not an image"), { filename: "photo.png", contentType: "image/png" });
    expect(res.status).toBe(415);
    expect(res.body.error.code).toBe("AVATAR_WRONG_TYPE");
  });

  it("rejects a 6MB file with 413 AVATAR_TOO_LARGE", async () => {
    const agent = await signedIn();
    const res = await agent
      .post("/api/profile/avatar")
      .attach("avatar", pngBytes(6 * 1024 * 1024), { filename: "big.png", contentType: "image/png" });
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe("AVATAR_TOO_LARGE");
  });

  it("PATCH without an avatar returns 400 AVATAR_REQUIRED", async () => {
    const agent = await signedIn();
    const res = await agent.patch("/api/profile").send(profile);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("AVATAR_REQUIRED");
  });

  it("PATCH with a taken username returns 409 USERNAME_TAKEN", async () => {
    const first = await signedIn("first@example.com");
    await first.post("/api/profile/avatar").attach("avatar", pngBytes(), "p.png");
    expect((await first.patch("/api/profile").send(profile)).status).toBe(200);

    const second = await signedIn("second@example.com");
    await second.post("/api/profile/avatar").attach("avatar", pngBytes(), "p.png");
    const res = await second.patch("/api/profile").send(profile);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("USERNAME_TAKEN");
  });

  it("PATCH ok shows the profile on /api/me, and re-saving your own username works", async () => {
    const agent = await signedIn();
    const upload = await agent.post("/api/profile/avatar").attach("avatar", pngBytes(), "p.png");
    const res = await agent.patch("/api/profile").send(profile);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ username: "aanya" });

    const me = await agent.get("/api/me");
    expect(me.body.profile).toEqual({
      firstName: "Aanya",
      lastName: "Kapoor",
      username: "aanya",
      avatarUrl: upload.body.avatarUrl,
    });

    const check = await agent.get("/api/username/check").query({ u: "aanya", first: "Aanya", last: "Kapoor" });
    expect(check.body.available).toBe(true);
    expect((await agent.patch("/api/profile").send(profile)).status).toBe(200);
  });

  it("a malformed avatar id is 400, an unknown one 404", async () => {
    expect((await newAgent().get("/api/avatars/not-a-uuid")).status).toBe(400);
    expect((await newAgent().get("/api/avatars/0193d1a2-0000-7000-8000-000000000000")).status).toBe(404);
  });
});
