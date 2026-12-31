import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { jobs, nav, person, projects, skills, stops, type Stop } from "../src/content";

// The CI machine has no graphics card, so there the scene has to be asked for.
const withScene = process.env.CI ? "/?light" : "/";
const scene = (page: Page) => page.locator(".page[data-scene]");

/** Collects the errors the page reports about itself. */
function listen(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().includes("status of 404")) errors.push(m.text());
  });
  return errors;
}

async function goTo(page: Page, stop: Stop) {
  await page.evaluate((id) => {
    document.documentElement.style.scrollBehavior = "auto";
    const box = document.querySelector(`[data-stop="${id}"]`)!.getBoundingClientRect();
    scrollTo(0, box.top + scrollY);
  }, stop);
}

type Area = { x: [number, number]; y: [number, number] };

/** Finds an object of the scene by the cursor it gives the mouse. Shares of the window. */
async function findByCursor(page: Page, cursor: string, area: Area) {
  const { width, height } = page.viewportSize()!;
  const spots: [x: number, y: number][] = [];
  for (let y = area.y[0] * height; y < area.y[1] * height; y += 28)
    for (let x = area.x[0] * width; x < area.x[1] * width; x += 28) spots.push([x, y]);
  // From the middle outwards: the object is most likely there.
  const middle = [((area.x[0] + area.x[1]) / 2) * width, ((area.y[0] + area.y[1]) / 2) * height];
  const away = ([x, y]: [number, number]) => Math.hypot(x - middle[0], y - middle[1]);
  spots.sort((a, b) => away(a) - away(b));
  await expect(async () => {
    for (const [x, y] of spots) {
      await page.mouse.move(x, y);
      const shown = await page.evaluate(
        () =>
          new Promise<string>((done) =>
            requestAnimationFrame(() => done(document.documentElement.style.cursor)),
          ),
      );
      if (shown === cursor) return;
    }
    throw new Error(`nothing here shows the cursor ${cursor}`);
  }).toPass();
}

test.describe("the words", () => {
  test("say who this is and how to reach them", async ({ page }) => {
    const errors = listen(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(person.name);
    await expect(page.getByText("Full stack developer, now AI-native")).toBeInViewport();
    const link = (name: string) => page.getByRole("link", { name, exact: true });
    await expect(link(person.email)).toHaveAttribute("href", `mailto:${person.email}`);
    await expect(link("LinkedIn")).toHaveAttribute("href", person.linkedin);
    await expect(link("GitHub")).toHaveAttribute("href", person.github);
    await link("Get in touch").click();
    await expect(link(person.email)).toBeInViewport();
    expect(errors).toEqual([]);
  });

  test("are all there without JavaScript", async ({ browser, baseURL }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
    const page = await context.newPage();
    await page.goto("/");
    for (const job of jobs) await expect(page.getByText(job.when)).toBeVisible();
    for (const project of projects) {
      const item = page.locator("details", { hasText: project.name }).first();
      if ((await item.getAttribute("open")) === null) await item.locator("summary").click();
      await expect(item.getByText(project.what)).toBeVisible();
    }
    for (const { items } of skills)
      for (const name of items)
        await expect(page.locator(".skills").getByText(name, { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: person.email })).toBeVisible();
    await context.close();
  });

  for (const [name, card] of [
    ["the browser cannot draw 3D", null],
    ["the computer has no graphics card", "ANGLE (Google, Vulkan (SwiftShader Device))"],
  ] as const) {
    test(`stay when ${name}`, async ({ page }) => {
      const errors = listen(page);
      await page.addInitScript((card) => {
        if (card) WebGL2RenderingContext.prototype.getParameter = () => card;
        else HTMLCanvasElement.prototype.getContext = () => null;
      }, card);
      await page.goto("/");
      await page.waitForTimeout(1500);
      await expect(page.locator("canvas")).toHaveCount(0);
      await expect(page.getByText("turn the table")).toBeHidden();
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await page.getByRole("button", { name: "Approve" }).click();
      await expect(page.getByRole("status")).toHaveText("Approved: Validate the sign-in form.");
      expect(errors).toEqual([]);
    });
  }

  test("hold no phone number", () => {
    const text = readFileSync("dist/client/index.html", "utf8");
    expect(text).not.toMatch(/tel:|(\+66|\b0)[\s-]?[689]\d([\s-]?\d){7}\b/);
  });
});

test("the approval desk never approves a sheet with failing tests", async ({ page }) => {
  await page.goto("/#desk");
  const approve = page.getByRole("button", { name: "Approve" });
  const said = page.getByRole("status");
  const sheet = (name: string) => page.getByRole("heading", { name });
  await approve.click();
  await expect(said).toHaveText("Approved: Validate the sign-in form.");
  await expect(page.getByText("2 of 18 tests fail", { exact: true })).toBeVisible();
  await approve.click();
  await expect(said).toContainText("Not approved. 2 of 18 tests fail");
  await expect(sheet("Speed up the search query")).toBeVisible();
  await page.getByRole("button", { name: "Send back" }).click();
  await approve.click();
  await expect(page.getByText("Revision 2")).toBeVisible();
  await approve.click();
  await expect(sheet("The desk is clear")).toBeVisible();
  await page.getByRole("button", { name: "Bring new sheets" }).click();
  await expect(sheet("Validate the sign-in form")).toBeVisible();
});

test.describe("the scene", () => {
  test("follows the scroll down and back up", async ({ page, isMobile }) => {
    const errors = listen(page);
    await page.goto(withScene);
    await expect(scene(page)).toBeVisible();
    const current = page.locator('.rail a[aria-current="location"]');
    for (const { stop, label } of nav) {
      await goTo(page, stop);
      await expect(current).toHaveText(label);
    }
    await goTo(page, "desk");
    await expect(page.locator("html")).toHaveAttribute("data-room", "dark");
    await goTo(page, "intake");
    await expect(page.locator("html")).toHaveAttribute("data-room", "light");
    await expect(current).toHaveCount(0);
    expect(errors, isMobile ? "phone" : "laptop").toEqual([]);
  });

  test("has its own picture at every stop and stands still with reduced motion", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(withScene);
    await expect(scene(page)).toBeVisible();
    const seen = new Set<string>();
    for (const stop of stops) {
      await goTo(page, stop);
      // It comes to rest, and never does while something still sways or floats.
      await expect(async () => {
        const one = await page.locator("canvas").screenshot();
        await page.waitForTimeout(250);
        const two = await page.locator("canvas").screenshot();
        expect(one.equals(two), `${stop} moves by itself`).toBe(true);
        seen.add(two.toString("base64"));
      }).toPass({ timeout: process.env.CI ? 40_000 : 10_000 });
    }
    expect(seen.size).toBe(stops.length);
  });
});

test.describe("by hand", () => {
  test.skip(({ isMobile }) => isMobile, "needs a mouse");
  test.beforeEach(async ({ page }) => {
    await page.goto(withScene);
    await expect(scene(page)).toBeVisible();
  });

  test("holding the stamp approves the sheet", async ({ page }) => {
    await goTo(page, "desk");
    await page.waitForTimeout(3000);
    await findByCursor(page, "pointer", { x: [0.6, 0.95], y: [0.4, 0.8] });
    const said = page.getByRole("status");
    await page.mouse.down();
    await page.mouse.up();
    await expect(said).toHaveText("Hold the stamp down until it marks the paper.");
    await page.mouse.down();
    await expect(said).toHaveText("Approved: Validate the sign-in form.");
    await page.mouse.up();
  });

  test("turning the table picks another project", async ({ page }) => {
    await goTo(page, "projects");
    await page.waitForTimeout(2000);
    const open = page.locator("details[open] summary");
    await expect(open).toHaveText(projects[0].name);
    await findByCursor(page, "grab", { x: [0.68, 0.8], y: [0.5, 0.9] });
    await page.mouse.down();
    await page.mouse.move(820, 600, { steps: 8 });
    await page.mouse.up();
    await expect(open).not.toHaveText(projects[0].name);
  });

  test("dragging the drawer flicks through the cards", async ({ page }) => {
    await goTo(page, "skills");
    await page.waitForTimeout(2000);
    await findByCursor(page, "ew-resize", { x: [0.2, 0.45], y: [0.5, 0.9] });
    await page.mouse.down();
    await page.mouse.move(100, 600, { steps: 8 });
    await page.mouse.up();
    await expect(page.locator(".picked")).not.toHaveText("TypeScript");
  });

  test("pulling the capsule along the tube moves the page", async ({ page }) => {
    await findByCursor(page, "grab", { x: [0.6, 0.85], y: [0.2, 0.5] });
    await page.mouse.down();
    await page.mouse.move(1000, 800, { steps: 10 });
    await page.mouse.up();
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(200);
  });

  test("the lever sends the capsule home", async ({ page }) => {
    await goTo(page, "contact");
    await page.waitForTimeout(3000);
    await findByCursor(page, "grab", { x: [0.93, 0.99], y: [0.55, 0.9] });
    const height = page.viewportSize()!.height;
    await page.mouse.down();
    await page.mouse.move(1300, height - 2, { steps: 8 });
    await page.mouse.up();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  });
});

test.describe("the page", () => {
  test("fits the screen and works by keyboard", async ({ page }) => {
    await page.goto("/");
    const tooWide = () =>
      page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
    expect(await tooWide()).toBe(0);
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to experience" })).toBeFocused();
    await page.getByRole("slider").focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.locator(".picked")).toHaveText("C#");
    await page.locator("summary", { hasText: "KhaiKhong" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("details[open] summary")).toHaveText("KhaiKhong");
    expect(await tooWide()).toBe(0);
  });

  test("has a menu on a phone", async ({ page, isMobile }) => {
    test.skip(!isMobile, "the laptop shows the links");
    await page.goto("/");
    const menu = page.locator(".bar-menu");
    await menu.click();
    await page.keyboard.press("Escape");
    await expect(menu).toBeFocused();
    await expect(menu).toHaveText("Menu");
    await menu.click();
    await page.getByRole("link", { name: "Projects" }).click();
    await expect(page.getByRole("heading", { name: "Six things I made" })).toBeInViewport();
  });

  test("answers an unknown address with a way back", async ({ page }) => {
    const errors = listen(page);
    const answer = await page.goto("/no/such/page");
    expect(answer!.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("This tube ends here");
    await page.getByRole("link", { name: "Go to the portfolio" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(person.name);
    expect(errors).toEqual([]);
  });

  test("has a picture and an icon to share", async ({ page, request }) => {
    await page.goto("/");
    const image = await page.locator('meta[property="og:image"]').getAttribute("content");
    const picture = await request.get(new URL(image!).pathname);
    expect(picture.headers()["content-type"]).toBe("image/png");
    expect((await request.get("/icon.svg")).ok()).toBe(true);
  });
});
