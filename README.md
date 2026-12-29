# static

[![GitHub-Tests](https://github.com/codebar-ag/static/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/codebar-ag/static/actions/workflows/tests.yml)
[![Last Commit](https://img.shields.io/github/last-commit/codebar-ag/static/main?style=flat-square)](https://github.com/codebar-ag/static/commits/main)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Alpine.js v3](https://img.shields.io/badge/Alpine.js-v3-77C1D2?style=flat-square&logo=alpinedotjs&logoColor=white)](https://alpinejs.dev)
[![Tested in Chromium, Firefox and WebKit](https://img.shields.io/badge/tested_in-Chromium_%7C_Firefox_%7C_WebKit-500472?style=flat-square)](https://playwright.dev)

A small static test page that shows your public IP address, woven into flowing ribbons.

- Each number in the address shapes one ribbon, so the pattern depends on your address.
- The ribbons pass in front of and behind the digits, and follow the cursor or your finger.
- Shows IPv4, and IPv6 if you have it.
- Stands still if your system is set to reduce motion.

## How it works

The whole page is [`public/index.html`](public/index.html). There is no build step. It uses [Tailwind CSS v4](https://tailwindcss.com) and [Alpine.js](https://alpinejs.dev) from the jsDelivr CDN, and WebGL 2 for the ribbons.

The address comes from [ipify.org](https://www.ipify.org), so ipify and jsDelivr both see the visitor's IP address. This page doesn't store it.

## Run it locally

You need Python 3 and Node.js 20 or later.

```bash
npm start
```

Then open http://127.0.0.1:8437.

## Test it

```bash
npm install
npx playwright install
npm test
```

The [Playwright](https://playwright.dev) tests run in Chromium, Firefox and WebKit (Safari's engine). They cover IPv4 and IPv6, failed lookups, copying, the ribbons, and the layout from small phones to desktop. The IP lookup is faked, but Tailwind and Alpine.js load from the CDN, so you need to be online.

GitHub Actions runs the same tests on every push to `main` and on every pull request.

## Deploy it

Serve the `public` folder. On Laravel Forge, set the web directory to `/public` and leave the build commands empty.
