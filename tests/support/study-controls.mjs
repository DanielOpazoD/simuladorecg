/** Follow the same disclosures as the reader. Use native clicks to exercise
 * focus return, menu dismissal and the layout at each breakpoint. */
export async function reveal(page, selector) {
  const toggle=page.locator(selector + " > summary");
  if (!(await page.locator(selector).evaluate(el=>el.open))) await toggle.click();
}

export async function chooseTool(page, action) {
  const menu = ["about","theme","export"].includes(action) ? ".utilities" : ".measurements";
  await reveal(page,menu);
  await page.locator(menu + " [data-action=" + action + "]").click();
}

export async function showAdjust(page) {
  const toggle=page.locator('.trace-tools [data-action=adjust]');
  if (await toggle.isVisible() && await toggle.getAttribute("aria-expanded") !== "true") await toggle.click();
}

export async function zoomAction(page, action) {
  const btn=page.locator('[data-action=zoom-'+action+']');
  if (!await btn.isVisible()) await reveal(page,".paper-menu");
  await btn.click();
  if (await page.locator(".paper-menu").evaluate(el=>el.open)) await page.keyboard.press("Escape");
}
