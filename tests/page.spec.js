import { test as base, expect } from '@playwright/test';

const V4 = '203.0.113.42';
const WIDEST_V4 = '208.206.209.208';
const V6 = '2001:db8:5a3c:8e00:1c4f:9b2e:77d1:a03f';

// Every test also fails on script errors and on missing local files.
const test = base.extend({
    page: async ({ page, baseURL }, use) => {
        const problems = [];
        page.on('pageerror', (error) => problems.push(`script error: ${error.message}`));
        page.on('response', (response) => {
            if (response.url().startsWith(baseURL) && response.status() >= 400) problems.push(`${response.status()} ${response.url()}`);
        });
        await use(page);
        expect(problems).toEqual([]);
    },
});

// Answers the IP lookup locally, so the tests never depend on ipify.org. Without an address the lookup fails.
async function mockLookup(page, { v4, v6 } = {}) {
    await page.unrouteAll();
    for (const [host, ip] of [['api.ipify.org', v4], ['api6.ipify.org', v6]]) {
        await page.route(`https://${host}/**`, (route) => (ip
            ? route.fulfill({ json: { ip }, headers: { 'access-control-allow-origin': '*' } })
            : route.abort()));
    }
}

const address = (page) => page.locator('[x-ref=address]');
const digits = async (page) => (await address(page).textContent()).replace(/\s/g, '');

test('shows the IPv4 address', async ({ page }) => {
    await mockLookup(page, { v4: V4 });
    await page.goto('/');

    await expect(page.getByRole('status')).toHaveText(`Your IP address is ${V4}`);
    await expect(page).toHaveTitle(`${V4} | codebar`);
    await expect(address(page)).toBeVisible();
    expect(await digits(page)).toBe(V4);
    await expect(page.getByRole('button', { name: 'IPv6' })).toBeHidden();
});

test('shows a shortened IPv6 address in full when there is no IPv4', async ({ page }) => {
    await mockLookup(page, { v6: '2001:db8::1' });
    await page.goto('/');

    await expect(address(page)).toBeVisible();
    expect(await digits(page)).toBe('2001:db8:0:0:0:0:0:1');
});

test('switches between IPv4 and IPv6', async ({ page }) => {
    await mockLookup(page, { v4: V4, v6: V6 });
    await page.goto('/');

    await page.getByRole('button', { name: 'IPv6' }).click();
    await expect(page.getByRole('button', { name: 'IPv6' })).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => digits(page)).toBe(V6);

    await page.getByRole('button', { name: 'IPv4' }).click();
    await expect.poll(() => digits(page)).toBe(V4);
});

test('explains a failed lookup and recovers on retry', async ({ page }) => {
    await mockLookup(page);
    await page.goto('/');
    await expect(page.getByText('Not found')).toBeVisible();

    await mockLookup(page, { v4: V4 });
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(address(page)).toBeVisible();
    await expect(page.getByText('Not found')).toBeHidden();
    expect(await digits(page)).toBe(V4);
});

test('copies the address as one line', async ({ page }) => {
    await mockLookup(page, { v4: V4 });
    await page.goto('/');
    await expect(address(page)).toBeVisible();

    const copied = await address(page).evaluate((element) => {
        getSelection().selectAllChildren(element);
        const event = new ClipboardEvent('copy', { clipboardData: new DataTransfer(), bubbles: true, cancelable: true });
        element.dispatchEvent(event);
        return event.clipboardData.getData('text/plain');
    });
    expect(copied).toBe(V4);
});

test('draws the ribbons', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' }); // a still picture, so screenshots can be compared
    await mockLookup(page, { v4: V4 });
    await page.goto('/');
    test.skip(!(await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'))), 'This browser has no WebGL 2');
    await expect(address(page)).toBeVisible();
    await page.waitForTimeout(500);

    const drawn = await page.screenshot();
    await page.addStyleTag({ content: 'canvas { visibility: hidden }' });
    const empty = await page.screenshot();
    expect(drawn.equals(empty)).toBe(false);
});

test('stays responsive without a graphics chip', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Only headless Chromium draws WebGL in software');
    await mockLookup(page, { v4: V4 });
    await page.goto('/');
    await expect(address(page)).toBeVisible();

    // The ribbons get simpler and finally stop, so the frame rate has to recover.
    await expect.poll(() => page.evaluate(() => new Promise((resolve) => {
        const start = performance.now();
        let frames = 0;
        requestAnimationFrame(function count() {
            const elapsed = performance.now() - start;
            frames++;
            if (elapsed < 1000) requestAnimationFrame(count); else resolve(frames / elapsed * 1000);
        });
    })), { timeout: 20000 }).toBeGreaterThan(20);
});

for (const [name, width, height] of [
    ['small phone', 320, 568], ['phone', 390, 844], ['phone on its side', 844, 390], ['tablet', 820, 1180], ['desktop', 1440, 900],
]) {
    for (const [kind, lookup] of [['IPv4', { v4: WIDEST_V4 }], ['IPv6', { v6: V6 }]]) {
        test(`fits ${kind} on a ${name}`, async ({ page }) => {
            await page.emulateMedia({ reducedMotion: 'reduce' }); // same layout, without drawing ribbons all the time
            await page.setViewportSize({ width, height });
            await mockLookup(page, lookup);
            await page.goto('/');
            await expect(address(page)).toBeVisible();

            await expect(async () => {
                const [box, label, logo] = await page.evaluate(() => ['[x-ref=address]', 'h1', 'header img']
                    .map((selector) => document.querySelector(selector).getBoundingClientRect().toJSON()));
                expect(box.x).toBeGreaterThanOrEqual(0);
                expect(box.x + box.width).toBeLessThanOrEqual(width);
                expect(box.y + box.height).toBeLessThanOrEqual(height);
                expect(box.width).toBeGreaterThan(width * .5);
                expect(label.y).toBeGreaterThanOrEqual(logo.y + logo.height);
            }).toPass({ timeout: 5000 });
            expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        });
    }
}
