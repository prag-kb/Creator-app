import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const AVATAR = path.join(__dirname, "fixtures", "avatar.png");
const suffix = () => `${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;

/** New email account through 3c → 3f → 3g, ending on /bookings. */
async function signUpToBookings(page: Page) {
  const id = suffix();
  await page.goto("/");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.getByLabel("Email").fill(`e2e.bk.${id}@example.com`);
  await page.getByRole("button", { name: "Continue with Email" }).click();
  await page.getByPlaceholder("Create a password").fill("Test@1234");
  await page.getByRole("button", { name: "Create Account" }).click();

  await expect(page.getByRole("heading", { name: "Complete your profile" })).toBeVisible();
  await page.locator('input[type="file"]').first().setInputFiles(AVATAR);
  const save = page.getByRole("button", { name: "Save Photo" });
  await expect(save).toBeEnabled();
  await save.click();
  await expect(page.getByRole("heading", { name: "Crop your photo" })).toBeHidden();
  await page.getByLabel("First Name").fill("Book");
  await page.getByLabel("Last Name").fill("Tester");
  await page.getByLabel("Username").fill(`bk${id}`);
  const next = page.getByRole("button", { name: "Continue" });
  await expect(next).toBeEnabled();
  await next.click();

  await expect(page).toHaveURL(/\/onboarding\/website/);
  await page.getByRole("button", { name: "Complete Building the Website" }).click();
  await expect(page).toHaveURL(/\/bookings$/);
}

test("bookings: setup, accept, decline, undo, cancel all", async ({ page }) => {
  await signUpToBookings(page);

  // C0 → Availability: Figma's rule values, the dropdowns still offer the other choices.
  await page.getByRole("link", { name: "Set hours & prices" }).first().click();
  await expect(page).toHaveURL(/\/bookings\/availability/);
  const breakRule = page.getByRole("button", { name: /Break between calls/ });
  await expect(breakRule).toContainText("15 min");
  await expect(page.getByRole("button", { name: /Notice before a booking/ })).toContainText("24 hours");
  await expect(page.getByRole("button", { name: /Book up to/ })).toContainText("30 days ahead");
  await breakRule.click();
  await expect(page.getByRole("option", { name: "30 min" })).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Save availability" }).click();
  await expect(page.getByRole("button", { name: "Save availability" })).toBeVisible();
  await page.goto("/bookings");

  // C1 with Figma's demo people.
  const requests = page.getByRole("region", { name: "Needs your response" });
  const upcoming = page.getByRole("region", { name: "Upcoming" });
  await expect(requests.getByText("Priya Sharma")).toBeVisible();
  await expect(requests.getByText("Rohan Mehta")).toBeVisible();
  await expect(upcoming.getByText("Kabir Singh")).toBeVisible();

  // Accept Priya → Upcoming.
  await requests.locator("article, li, div").filter({ hasText: "Priya Sharma" }).getByRole("button", { name: "Accept" }).first().click();
  await expect(upcoming.getByText("Priya Sharma")).toBeVisible();
  await expect(requests.getByText("Priya Sharma")).toHaveCount(0);

  // Decline Rohan (C36) → toast (C32) → Undo brings him back.
  await requests.getByRole("button", { name: "Decline" }).first().click();
  await page.getByRole("button", { name: "Decline request" }).click();
  await expect(page.getByText(/Request declined/)).toBeVisible();
  await expect(requests.getByText("Rohan Mehta")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(requests.getByText("Rohan Mehta")).toBeVisible();

  // C49: cancel all upcoming calls.
  await upcoming.getByRole("button", { name: "More" }).first().click();
  await page.getByRole("button", { name: "Cancel all upcoming calls" }).click();
  await expect(upcoming.getByText("Kabir Singh")).toHaveCount(0);
});

test("a refused accept reloads the list instead of leaving a stale card", async ({ page }) => {
  await signUpToBookings(page);
  // Finish setup through the API (same session cookie), so /bookings shows C1.
  const defaults = await (await page.request.get("/api/availability")).json();
  expect((await page.request.put("/api/availability", { data: defaults })).ok()).toBe(true);
  await page.goto("/bookings");

  const requests = page.getByRole("region", { name: "Needs your response" });
  await expect(requests.getByText("Rohan Mehta")).toBeVisible();

  // Meanwhile Rohan's request stops being pending (e.g. it expired, or another tab declined it).
  const overview = await (await page.request.get("/api/bookings")).json();
  const rohan = overview.requests.find((r: { person: { name: string } }) => r.person.name === "Rohan Mehta");
  const declined = await page.request.post(`/api/bookings/${rohan.id}/decline`, {
    data: { reason: "other", message: "", sendBookingLink: false },
  });
  expect(declined.ok()).toBe(true);

  // Accept on the stale card is refused (409); the page reloads the list and the card goes away.
  await requests.getByRole("button", { name: "Accept" }).nth(1).click();
  await expect(requests.getByText("Rohan Mehta")).toHaveCount(0);
});
