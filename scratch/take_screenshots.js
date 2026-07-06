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
  await page.click('button[type="submit"]');

  console.log('Waiting for navigation...');
  // Wait for the app page to load (e.g. looking for something like the sidebar)
  await page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 15000 }).catch(e => console.log('Navigation timeout, continuing...'));
  
  // Extra wait to let animations settle
  await new Promise(r => setTimeout(r, 3000));

  console.log('Taking Dashboard screenshot...');
  const dashPath = path.join(process.env.APPDATA || process.env.LOCALAPPDATA || __dirname, '..', '..', '..', '.gemini', 'antigravity-ide', 'brain', 'c31842e4-a4cf-49ed-826c-6b22d5899276', 'dashboard.png');
  // Just putting it directly in the artifacts dir if possible, else current dir and we'll copy it.
  const out1 = path.join(__dirname, 'dashboard.png');
  await page.screenshot({ path: out1, fullPage: false });

  console.log('Navigating to Batches...');
  await page.goto('https://lms.digitalbusinesssolutionsforyou.com/app/batches', { waitUntil: 'networkidle2' });
  await new Promise(r => setTimeout(r, 2000));
  const out2 = path.join(__dirname, 'batches.png');
  await page.screenshot({ path: out2, fullPage: false });

  console.log('Navigating to Chat...');
  await page.goto('https://lms.digitalbusinesssolutionsforyou.com/app/chat', { waitUntil: 'networkidle2' });
  await new Promise(r => setTimeout(r, 2000));
  const out3 = path.join(__dirname, 'chat.png');
  await page.screenshot({ path: out3, fullPage: false });

  await browser.close();
  console.log('Done!');
})();
