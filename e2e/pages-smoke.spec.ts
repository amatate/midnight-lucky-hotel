import { expect, test } from "@playwright/test";

test("Pages assets, PWA scope and offline startup work under the repository path", async ({ page, context, request, baseURL }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "午夜好运酒店", exact: true })).toBeVisible();
  const base = new URL(baseURL!);
  const manifestHref = await page.locator('link[rel="manifest"]').getAttribute("href");
  expect(manifestHref).toBe(`${base.pathname}manifest.webmanifest`);
  const manifestResponse = await request.get(new URL(manifestHref!, base).href);
  expect(manifestResponse.ok()).toBe(true);
  const manifest = await manifestResponse.json();
  expect(manifest.start_url).toBe(base.pathname);
  expect(manifest.scope).toBe(base.pathname);
  for (const icon of manifest.icons) expect(icon.src).toMatch(new RegExp(`^${base.pathname}icons/`));
  for (const name of ["cabinet-frame", "hotel-lobby", "installed-parts", "room-crowns", "hotel-rooms"]) {
    const response = await request.get(new URL(`art/${name}-v1.png`, base).href);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("image/png");
  }
  expect(await page.evaluate(async () => (await navigator.serviceWorker.ready).scope)).toBe(base.href);
  // Prompt-mode updates deliberately do not force-claim an in-progress game.
  // Reopening an installed app is the first controlled navigation.
  await page.reload();
  expect(await page.evaluate(() => navigator.serviceWorker.controller?.scriptURL)).toBe(new URL("sw.js", base).href);
  // This context is created by Playwright and never reads the player's browser profile.
  await context.setOffline(true);
  await page.reload();
  await page.locator("summary.lobby-original-toggle").click();
  await page.locator(".lobby-seed-options summary").click();
  await page.getByRole("textbox", { name: "游戏种子" }).fill("8");
  await page.getByRole("button", { name: "新开原版", exact: true }).click();
  await page.getByRole("button", { name: /深夜厨房/ }).click();
  await expect(page.getByTestId("cell")).toHaveCount(9);
  await expect(page.locator('[data-part-art="room-service"]')).toHaveAttribute("data-art-ready", "true");
  expect(await page.locator('image').evaluateAll((images) => images.every((img) => img.getAttribute("href")?.startsWith(location.pathname)))).toBe(true);
  await page.getByRole("button", { name: "拉动老虎机" }).click();
  await page.getByRole("button", { name: "收下这把", exact: true }).click();
  await page.getByRole("button", { name: "直接结算", exact: true }).click();
  await expect(page.getByRole("button", { name: "拉动老虎机" })).toBeEnabled();
  expect(errors).toEqual([]);
});

test("first offline visit from reception loads the story, partner and parts before a spin", async ({page,context})=>{
  await page.goto("./?lang=zh");
  await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
  await page.reload();
  await page.evaluate(async()=>{
    if(!navigator.serviceWorker.controller) throw Error("Reception not controlled");
  });
  await context.setOffline(true);
  await page.reload();
  await page.getByRole("button",{name:/第十三声.*入住标准房/}).click();
  await page.getByRole("button",{name:/邀请莉卡/}).click();
  const scene=page.locator(".cd-balcony");
  const portrait=await scene.evaluate(async node=>{
    const url=getComputedStyle(node,"::before").backgroundImage.match(/url\(["']?([^"')]+)/)?.[1];
    if(!url)return false;
    const img=new Image();
    img.src=url;
    await img.decode();
    return img.naturalWidth>0;
  });
  expect(portrait).toBe(true);
  await page.getByRole("button",{name:/空槽 1/}).click();
  await expect(page.locator(".ci-grid [data-chime-device]")).toHaveCount(12);
  await page.getByRole("button",{name:"关闭",exact:true}).click();
  await page.getByRole("button",{name:"拉动一转",exact:true}).click();
  const bank=page.getByRole("button",{name:"收下 · 再拉",exact:true});
  await expect(bank).toBeEnabled();
  const reels=page.getByRole("button",{name:/第[123]轮:/});
  const labels=()=>reels.evaluateAll(nodes=>nodes.map(n=>n.getAttribute("aria-label")));
  await expect(reels).toHaveCount(3);
  const before=await labels();
  await page.reload();
  await expect(bank).toBeEnabled();
  await expect(reels).toHaveCount(3);
  expect(await labels()).toEqual(before);
  await expect(page.getByRole("button",{name:/标准房.*5 张券/})).toBeEnabled();
});
