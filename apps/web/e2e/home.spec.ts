import { expect, test } from "@playwright/test";

test("demo login: home, both bookings pages, reset demo and sign out", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Email").fill("ananya@example.com");
  await page.getByRole("button", { name: "Continue with email" }).click();
  await page.getByPlaceholder("Enter your password").fill("Creator@123");
  await page.getByRole("button", { name: "Log In" }).click();
  await expect(page).toHaveURL(/\/home$/);

  // Start from fresh demo requests, because old ones expire.
  await page.request.post("/api/bookings/reset-demo");
  // Save the default hours, so the account counts as set up.
  const hours = await (await page.request.get("/api/availability")).json();
  await page.request.put("/api/availability", { data: hours });
  await page.reload();

  const assistant = page.getByRole("region", { name: "AI assistant" });
  await expect(assistant.getByText("Priya Sharma")).toBeVisible();
  await expect(assistant.getByLabel("Message to your AI assistant")).toBeDisabled();

  const menu = page.getByRole("navigation", { name: "Dashboard" });
  await menu.getByRole("link", { name: "Bookings" }).click();
  await expect(page.getByRole("heading", { name: "Calls" })).toBeVisible();

  page.on("dialog", (dialog) => dialog.accept());
  const requests = page.getByRole("region", { name: "Needs your response" });
  await requests.getByRole("button", { name: "Accept" }).first().click();
  await expect(requests.getByText("Priya Sharma")).toHaveCount(0);
  await page.getByRole("button", { name: "Reset demo" }).click();
  await expect(requests.getByText("Priya Sharma")).toBeVisible();

  await menu.getByRole("link", { name: "Availability & pricing" }).click();
  await expect(page).toHaveURL(/\/bookings\/availability$/);
  await menu.getByRole("link", { name: "Home" }).click();
  await expect(page).toHaveURL(/\/home$/);

  // Sign out, then check that /bookings is closed.
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/bookings");
  await expect(page).toHaveURL(/\/$/);
});
