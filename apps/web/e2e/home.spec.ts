import { expect, test } from "@playwright/test";

test("home shows requests and links to both bookings pages", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Email").fill("ananya@example.com");
  await page.getByRole("button", { name: "Continue with email" }).click();
  await page.getByPlaceholder("Enter your password").fill("Creator@123");
  await page.getByRole("button", { name: "Log In" }).click();
  await expect(page).toHaveURL(/\/home$/);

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
  await menu.getByRole("link", { name: "Availability & pricing" }).click();
  await expect(page).toHaveURL(/\/bookings\/availability$/);
  await menu.getByRole("link", { name: "Home" }).click();
  await expect(page).toHaveURL(/\/home$/);
});
