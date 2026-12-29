/** Use the same measurement menu in reading and practice. */
export async function startManualMeasurement(page) {
  const direct = page.locator('.trace-tools [data-action=caliper]');
  if (!await direct.isVisible()) await page.locator('.measurements summary').click();
  await direct.click();
  await page.locator('#caliper-editor').waitFor();
}
