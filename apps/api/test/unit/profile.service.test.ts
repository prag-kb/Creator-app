import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { checkUsername, updateProfile } from "../../src/modules/profile/profile.service.js";
import { closeDb, createUser, resetDb } from "../helpers/db.js";

let me: string;

beforeEach(async () => {
  await resetDb();
  me = await createUser("me@example.com");
});
afterAll(closeDb);

describe("profile service", () => {
  it("taken username returns suggestions aanya.kapoor, aanya_k, itsaanya for Aanya Kapoor", async () => {
    await createUser("other@example.com", "aanya");
    const result = await checkUsername(me, "aanya", "Aanya", "Kapoor");
    expect(result).toEqual({
      username: "aanya",
      available: false,
      suggestions: ["aanya.kapoor", "aanya_k", "itsaanya"],
    });
  });

  it("suggestions that are also taken are removed", async () => {
    await createUser("other@example.com", "aanya");
    await createUser("another@example.com", "aanya_k");
    const result = await checkUsername(me, "aanya", "Aanya", "Kapoor");
    expect(result.available).toBe(false);
    expect(result.suggestions).toEqual(["aanya.kapoor", "itsaanya"]);
  });

  it("own username counts as available", async () => {
    me = await createUser("aanya@example.com", "aanya");
    const result = await checkUsername(me, "aanya", "Aanya", "Kapoor");
    expect(result).toEqual({ username: "aanya", available: true, suggestions: [] });
  });

  it("saveProfile without avatar throws AVATAR_REQUIRED", async () => {
    await expect(
      updateProfile(me, { firstName: "Aanya", lastName: "Kapoor", username: "aanya" }),
    ).rejects.toMatchObject({ status: 400, code: "AVATAR_REQUIRED" });
  });
});
