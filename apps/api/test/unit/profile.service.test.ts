import { beforeEach, describe, expect, it } from "vitest";
import { createProfileService } from "../../src/modules/profile/profile.service.js";
import { createClock, createFakeProfile } from "../helpers/fakes.js";

let repo: ReturnType<typeof createFakeProfile>;
let service: ReturnType<typeof createProfileService>;
const name = { first: "Aanya", last: "Kapoor" };

beforeEach(() => {
  repo = createFakeProfile();
  service = createProfileService({ profile: repo, now: createClock().now });
});

describe("profile service", () => {
  it("taken username returns suggestions aanya.kapoor, aanya_k, itsaanya for Aanya Kapoor", async () => {
    repo.usernames.set("aanya", "other-user");
    const result = await service.checkUsername("me", "aanya", name);
    expect(result).toEqual({
      username: "aanya",
      available: false,
      suggestions: ["aanya.kapoor", "aanya_k", "itsaanya"],
    });
  });

  it("suggestions that are also taken are removed", async () => {
    repo.usernames.set("aanya", "other-user");
    repo.usernames.set("aanya_k", "another-user");
    const result = await service.checkUsername("me", "aanya", name);
    expect(result.available).toBe(false);
    expect(result.suggestions).toEqual(["aanya.kapoor", "itsaanya"]);
  });

  it("own username counts as available", async () => {
    repo.usernames.set("aanya", "me");
    const result = await service.checkUsername("me", "aanya", name);
    expect(result).toEqual({ username: "aanya", available: true, suggestions: [] });
  });

  it("saveProfile without avatar throws AVATAR_REQUIRED", async () => {
    await expect(
      service.saveProfile("me", { firstName: "Aanya", lastName: "Kapoor", username: "aanya" }),
    ).rejects.toMatchObject({ status: 400, code: "AVATAR_REQUIRED" });
  });
});
