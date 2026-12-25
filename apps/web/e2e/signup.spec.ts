import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const AVATAR = path.join(__dirname, "fixtures", "avatar.png");

const digits = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join("");
const suffix = () => `${Date.now().toString(36)}${digits(3)}`;

async function openSignIn(page: Page) {
  await page.goto("/");
}

async function continueWithEmail(page: Page, email: string) {
  await openSignIn(page);
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Continue with email" }).click();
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
  await expect(page.getByText(`creatorapp.link/${username}`).first()).toBeVisible();
  await page.getByRole("button", { name: "Complete Building the Website" }).click();
  await expect(page).toHaveURL(/\/bookings$/);
});

test("landing page has one way in", async ({ page }) => {
  await openSignIn(page);
  await expect(page.getByRole("button")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Continue with email" })).toBeVisible();
});

test("demo login", async ({ page }) => {
  await continueWithEmail(page, "ananya@example.com");
  await page.getByPlaceholder("Enter your password").fill("Creator@123");
  await page.getByRole("button", { name: "Log In" }).click();
  await expect(page).toHaveURL(/\/bookings$/);

  // Sign out, then check that /bookings is closed.
  page.on("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/bookings");
  await expect(page).toHaveURL(/\/$/);
});

test("wrong password shows an error", async ({ page }) => {
  await continueWithEmail(page, "ananya@example.com");
  await page.getByPlaceholder("Enter your password").fill("Wrong@1234");
  await page.getByRole("button", { name: "Log In" }).click();
  await expect(page.getByText("Incorrect password. Please try again.")).toBeVisible();
});

// Phone sign-in is not on the new landing page for now.
// test("phone sign-in with the demo code", async ({ page }) => {
//   await openSignIn(page);
//   await page.getByRole("button", { name: "Use Mobile Number" }).click();
//   await page.getByLabel("Mobile number").fill("9876543210");
//   await page.getByRole("button", { name: "Send Code" }).click();
//   await page.getByRole("textbox", { name: "Verification code" }).pressSequentially("123123");
//   await page.getByRole("button", { name: "Verify" }).click();
//   await expect(page).toHaveURL(/\/bookings$/);
// });

test("guard redirects without a session", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL });
  const page = await context.newPage();
  await page.goto("/onboarding/website");
  await expect(page).toHaveURL(/\/$/);
  await context.close();
});

test("an expired session goes back to sign-in", async ({ context, page }) => {
  await context.addCookies([{ name: "creatorapp_session", value: "bogus", url: "http://localhost:3000" }]);
  await page.goto("/bookings");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("button", { name: "Continue with email" })).toBeVisible();
  expect(await context.cookies()).toEqual([]);
});

test("a stale cookie on the profile page goes back to sign-in without a crash", async ({ context, page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await context.addCookies([{ name: "creatorapp_session", value: "bogus", url: "http://localhost:3000" }]);
  await page.goto("/onboarding/profile");
  await expect(page.getByRole("heading", { name: "Complete your profile" })).toBeVisible();
  const checked = page.waitForResponse((r) => r.url().includes("/api/username/check"));
  await page.getByLabel("Username").fill(`stale${digits(5)}`);
  await checked;
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("nextjs-portal [data-nextjs-dialog]")).toHaveCount(0);
  expect(errors).toEqual([]);
});
