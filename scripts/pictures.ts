import { chromium } from '@playwright/test';
import sharp from 'sharp';

/**
 * Draws the card that chats and social networks show for a link, and the icon for phones. The card borrows
 * the app's own font and colours, so give the address of a running app: pnpm pictures http://localhost:7310
 */
const url = process.argv[2];
if (!url) throw new Error('Give the address of a running app');

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, locale: 'en-US' });
await page.goto(url);
await page.locator('.hero .ply').last().waitFor();
await page.addStyleTag({
  content: `
    main { max-inline-size: none; block-size: 630px; padding: 72px 64px; }
    main > :not(header), .languages { display: none !important; }
    .brand { font-size: 36px; }
    .hero { grid-template-columns: 1fr 500px; gap: 40px; padding-block: 40px 0; }
    h1 { font-size: 76px; }
    .hero h1 + p { font-size: 32px; line-height: 1.35; }
    .hero .ply { padding: 16px 24px 24px; }
    .ply dt { font-size: 24px; } .ply dd { font-size: 30px; }`,
});
await page.locator('.hero h1 + p').evaluate((lead) => {
  lead.textContent = 'Merge pen and paper back into live records.';
});
await sharp(await page.screenshot())
  .png({ palette: true })
  .toFile('src/app/opengraph-image.png');
await browser.close();

/** Phones cut the corners and dislike transparency, so the sheets sit on the desk colour. */
await sharp({ create: { width: 180, height: 180, channels: 3, background: '#e6ecf0' } })
  .composite([{ input: await sharp('src/app/icon.svg', { density: 400 }).resize(132).png().toBuffer() }])
  .png({ palette: true })
  .toFile('src/app/apple-icon.png');
