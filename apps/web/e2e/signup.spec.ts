import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const AVATAR = path.join(__dirname, "fixtures", "avatar.png");

const digits = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join("");
const suffix = () => `${Date.now().toString(36)}${digits(3)}`;

async function openSignIn(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Sign In" }).click();
}

async function continueWithEmail(page: Page, email: string) {
  await openSignIn(page);
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Continue with Email" }).click();
}

test("email sign-up reaches the dashboard", async ({ page }) => {
  const id = suffix();
  const username = `e2e${id}`;
  await continueWithEmail(page, `e2e.${id}@example.com`);

  await page.getByPlaceholder("Create a password").fill("Test@1234");
  await page.getByRole("button", { name: "Create Account" }).click();

  await expect(page.getByRole("heading", { name: "Complete your profile" })).toBeVisible();
  await page.locator('input[type="file"]').first().setInputFiles(AVATAR);
  await expect(page.getByRole("heading", { name: "Crop your photo" })).toBeVisible();
  const save = page.getByRole("button", { name: "Save Photo" });
  await expect(save).toBeEnabled();
  await save.click();
  await expect(page.getByRole("heading", { name: "Crop your photo" })).toBeHidden();

  await page.getByLabel("First Name").fill("E2E");
  await page.getByLabel("Last Name").fill("Tester");
  await page.getByLabel("Username").fill(username);
  const next = page.getByRole("button", { name: "Continue" });
  await expect(next).toBeEnabled();
  await next.click();

  await expect(page).toHaveURL(/\/onboarding\/website/);
  await expect(page.getByText(`creators.app/${username}`).first()).toBeVisible();
  await page.getByRole("button", { name: "Complete Building the Website" }).click();
  await expect(page).toHaveURL(/\/bookings$/);
});

test("demo login", async ({ page }) => {
  await continueWithEmail(page, "aanya@example.com");
  await page.getByPlaceholder("Enter your password").fill("Creator@123");
  await page.getByRole("button", { name: "Log In" }).click();
  // The demo account has finished its profile, so sign-in skips onboarding (decided 2026-12-18).
  await expect(page).toHaveURL(/\/bookings$/);
});

test("wrong password shows Figma's error", async ({ page }) => {
  await continueWithEmail(page, "aanya@example.com");
  await page.getByPlaceholder("Enter your password").fill("Wrong@1234");
  await page.getByRole("button", { name: "Log In" }).click();
  await expect(page.getByText("Incorrect password. Try again or reset it.")).toBeVisible();
});

test("phone sign-in with the demo code", async ({ page }) => {
  await openSignIn(page);
  await page.getByRole("button", { name: "Use Mobile Number" }).click();
  // OTP_DEMO_CODE works only for OTP_DEMO_PHONE (decided 2026-12-18).
  await page.getByLabel("Mobile number").fill("9876543210");
  await page.getByRole("button", { name: "Send Code" }).click();
  await page.getByRole("textbox", { name: "Verification code" }).pressSequentially("100100");
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page).toHaveURL(/\/onboarding\/profile/);
});

test("guard redirects without a session", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL });
  const page = await context.newPage();
  await page.goto("/onboarding/website");
  await expect(page).toHaveURL(/\/$/);
  await context.close();
});

test("stale cookie on 3f doesn't crash the page", async ({ context, page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await context.addCookies([{ name: "pm_session", value: "bogus", url: "http://localhost:3000" }]);
  await page.goto("/onboarding/profile");
  await expect(page.getByRole("heading", { name: "Complete your profile" })).toBeVisible();
  const checked = page.waitForResponse((r) => r.url().includes("/api/username/check"));
  await page.getByLabel("Username").fill(`stale${digits(5)}`);
  await checked; // the debounced username check fails with a stale cookie
  await expect(page.getByRole("heading", { name: "Complete your profile" })).toBeVisible();
  await expect(page.locator("nextjs-portal [data-nextjs-dialog]")).toHaveCount(0);
  expect(errors).toEqual([]);
});
