import { expect, test, type Page } from "@playwright/test";

type NewEvent = { title: string; start: Date; hours: number; priority?: string };

async function addEvent(page: Page, { title, start, hours, priority = "Normal" }: NewEvent) {
  const twoDigits = (value: number) => String(value).padStart(2, "0");
  const time = (date: Date) => `${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`;
  await page.getByRole("button", { name: "Add event" }).click();
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Priority").selectOption(priority);
  await page
    .getByLabel("Date")
    .fill(`${start.getFullYear()}-${twoDigits(start.getMonth() + 1)}-${twoDigits(start.getDate())}`);
  await page.getByLabel("Start").fill(time(start));
  await page.getByLabel("End", { exact: true }).fill(time(new Date(start.getTime() + hours * 3_600_000)));
  await page.getByRole("button", { name: "Save event" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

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

  // The AI answer is a fixed one here, because a real model is slow and words it differently each time.
  let isModelOn = false;
  await page.route("**/api/documents/ask", (route) =>
    isModelOn
      ? route.fulfill({
          json: {
            answer: "You charge ₹1,500.",
            sources: [{ document: "2-pricing.pdf", page: 1, text: "She charges ₹1,500 for a 30-minute video call." }],
          },
        })
      : route.fulfill({ status: 503, json: { error: { code: "AI_UNAVAILABLE", message: "" } } }),
  );
  await assistant.getByRole("tab", { name: "Documents" }).click();
  await assistant.getByLabel("Message to your AI assistant").fill("What does a call cost?");
  await assistant.getByRole("button", { name: "Send" }).click();
  const chat = page.getByRole("dialog", { name: "AI assistant" });
  await expect(chat.getByText("The assistant can't answer right now.")).toBeVisible();
  isModelOn = true;
  await chat.getByRole("button", { name: "Try again" }).click();
  await expect(chat.getByText("You charge ₹1,500.")).toBeVisible();
  await chat.getByText("2-pricing.pdf, page 1").click();
  await expect(chat.getByText("She charges ₹1,500 for a 30-minute video call.")).toBeVisible();
  await chat.getByRole("button", { name: "Close" }).click();
  await expect(chat).toHaveCount(0);

  const menu = page.getByRole("navigation", { name: "Dashboard" });
  await menu.getByRole("link", { name: "Bookings" }).click();
  await expect(page.getByRole("heading", { name: "Calls" })).toBeVisible();

  // The chat is still there on another page.
  await page.getByRole("button", { name: "Ask AI" }).click();
  await expect(chat.getByText("You charge ₹1,500.")).toBeVisible();
  await chat.getByRole("button", { name: "Close" }).click();

  page.on("dialog", (dialog) => dialog.accept());
  const requests = page.getByRole("region", { name: "Needs your response" });
  await requests.getByRole("button", { name: "Accept" }).first().click();
  await expect(requests.getByText("Priya Sharma")).toHaveCount(0);
  await page.getByRole("button", { name: "Reset demo" }).click();
  await expect(requests.getByText("Priya Sharma")).toBeVisible();

  // Two events at the same time: the second one shows a clash, and can move to the free time.
  const events = page.getByRole("region", { name: "Your events" });
  const in20Days = new Date(Date.now() + 20 * 86_400_000);
  in20Days.setHours(10, 0, 0, 0);
  await addEvent(page, { title: "Studio shoot", start: in20Days, hours: 1 });
  await addEvent(page, { title: "Dentist", start: in20Days, hours: 1 });
  const dentist = events.getByRole("listitem", { name: "Dentist" });
  await expect(dentist.getByText("Clashes with Studio shoot.")).toBeVisible();
  await dentist.getByRole("button", { name: "Move now" }).click();
  await expect(dentist.getByText("11:30 AM – 12:30 PM")).toBeVisible();
  await expect(events.getByText("Clashes with")).toHaveCount(0);

  // The agent's reply is a fixed one too. "Yes" deletes the real event, and the page behind the chat shows it.
  const { events: saved } = await (await page.request.get("/api/events")).json();
  const { id, title, startsAt, endsAt } = saved.find((event: { title: string }) => event.title === "Dentist");
  await page.route("**/api/agent/requests", (route) =>
    route.fulfill({
      json: {
        requestId: "request-1",
        reply: "I added a reel. Press Yes to delete the dentist.",
        changes: [{ kind: "event", title: "Reel", before: null, after: { startsAt, endsAt } }],
        clashes: [],
        confirmations: [{ action: "delete_event", id, title, startsAt, endsAt }],
      },
    }),
  );
  await page.route("**/api/agent/requests/request-1/undo", (route) => route.fulfill({ json: { leftAlone: [] } }));
  await page.getByRole("button", { name: "Ask AI" }).click();
  await chat.getByRole("tab", { name: "Calendar" }).click();
  await expect(chat.getByText("You charge ₹1,500.")).toHaveCount(0);
  await chat.getByLabel("Message to your AI assistant").fill("Add a reel and delete my dentist");
  await chat.getByRole("button", { name: "Send" }).click();
  await expect(chat.getByText("Added: Reel")).toBeVisible();
  await chat.getByRole("button", { name: "Undo" }).click();
  await expect(chat.getByText("Undone")).toBeVisible();
  await chat.getByRole("button", { name: "Yes, delete" }).click();
  await expect(chat.getByText("Deleted", { exact: true })).toBeVisible();
  await chat.getByRole("button", { name: "Close" }).click();
  await expect(chat).toHaveCount(0);
  await expect(dentist).toHaveCount(0);

  // The chat remembers what was pressed.
  await page.getByRole("button", { name: "Ask AI" }).click();
  await expect(chat.getByText("Undone")).toBeVisible();
  await expect(chat.getByRole("button", { name: "Undo" })).toHaveCount(0);
  await chat.getByRole("button", { name: "Close" }).click();

  // A high priority event moves a call, and the creator confirms the new time.
  const { upcoming } = await (await page.request.get("/api/bookings")).json();
  const meera = upcoming.find((call: { person: { name: string } }) => call.person.name === "Meera Iyer");
  await addEvent(page, { title: "Brand shoot", start: new Date(meera.startsAt), hours: 1, priority: "High" });
  await expect(page.getByText("Check that Meera agrees.")).toBeVisible();
  await page.getByRole("button", { name: "Mark as confirmed" }).click();
  await expect(page.getByText("Check that Meera agrees.")).toHaveCount(0);

  // Events are still there after a reload, and can be deleted.
  await page.reload();
  await events.getByRole("listitem", { name: "Studio shoot" }).getByRole("button", { name: "Delete" }).click();
  await expect(events.getByText("Studio shoot")).toHaveCount(0);
  await expect(events.getByText("Brand shoot")).toBeVisible();

  await menu.getByRole("link", { name: "Availability & pricing" }).click();
  await expect(page).toHaveURL(/\/bookings\/availability$/);
  await menu.getByRole("link", { name: "Home" }).click();
  await expect(page).toHaveURL(/\/home$/);

  // Leave the demo account as it was.
  await page.request.post("/api/bookings/reset-demo");

  // Sign out, then check that /bookings is closed.
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/bookings");
  await expect(page).toHaveURL(/\/$/);
});
