const puppeteer = require('puppeteer');
const path = require('path');

(async () => {
  console.log('Launching browser...');
  const browser = await puppeteer.launch({
    headless: "new",
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });

  console.log('Navigating to auth page...');
  await page.goto('https://lms.digitalbusinesssolutionsforyou.com/auth', { waitUntil: 'networkidle2' });

  console.log('Logging in...');
  await page.type('#si-email', 'shivamshinde786@gmail.com');
  await page.type('#si-password', 'Canva@2512');
  
  // Click login and wait for the sidebar link to batches to appear (means login successful)
  await Promise.all([
    page.click('button[type="submit"]'),
    page.waitForSelector('a[href="/app/batches"]', { timeout: 15000 })
  ]).catch(e => console.log('Wait error:', e));

  // Let animations settle and data load
  await new Promise(r => setTimeout(r, 4000));

  console.log('Taking Dashboard screenshot...');
  const out1 = path.join(__dirname, 'dashboard.png');
  await page.screenshot({ path: out1, fullPage: false });

  console.log('Navigating to Batches...');
  await page.click('a[href="/app/batches"]');
  await new Promise(r => setTimeout(r, 4000));
  const out2 = path.join(__dirname, 'batches.png');
  await page.screenshot({ path: out2, fullPage: false });

  console.log('Navigating to Chat...');
  await page.click('a[href="/app/chat"]');
  await new Promise(r => setTimeout(r, 4000));
  const out3 = path.join(__dirname, 'chat.png');
  await page.screenshot({ path: out3, fullPage: false });

  await browser.close();
  console.log('Done capturing new screenshots!');
})();
