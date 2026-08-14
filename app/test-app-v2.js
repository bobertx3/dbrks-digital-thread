import { chromium } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCREENSHOTS_DIR = '/tmp/vibe-test-screenshots';

if (!fs.existsSync(SCREENSHOTS_DIR)) {
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
}

async function test() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();

  const consoleMessages = [];
  const errors = [];

  page.on('console', msg => {
    const entry = `[${msg.type()}] ${msg.text()}`;
    consoleMessages.push(entry);
    if (msg.type() === 'error') {
      errors.push(entry);
    }
  });

  page.on('pageerror', err => {
    errors.push(`[pageerror] ${err.message}`);
  });

  console.log('=== VIBE/JNJ DIGITAL THREAD AGENT - VISUAL TEST ===\n');

  try {
    // Navigate to the app
    console.log('TEST 1: LINEAGE SANKEY DIAGRAM');
    console.log('-------------------------------');
    console.log('1. Opening http://localhost:5273...');
    await page.goto('http://localhost:5273', { waitUntil: 'networkidle' });

    // Take initial screenshot
    const screenshot1 = path.join(SCREENSHOTS_DIR, '1_initial_page_v2.png');
    await page.screenshot({ path: screenshot1, fullPage: false });
    console.log(`   Screenshot saved: ${screenshot1}`);

    // Verify page structure
    console.log('2. Verifying page structure...');
    const threadPanel = await page.$('text=Digital Thread');
    console.log(`   - Digital Thread panel found: ${threadPanel ? '✓' : '✗'}`);

    const lineageButton = await page.$('button:has-text("LINEAGE")');
    console.log(`   - LINEAGE button found: ${lineageButton ? '✓' : '✗'}`);

    // Click LINEAGE button
    if (lineageButton) {
      console.log('3. Clicking LINEAGE button...');
      await lineageButton.click();

      // Wait for the Sankey to load
      console.log('   Waiting for Sankey to render...');
      await page.waitForTimeout(2000);

      // Check if Sankey loading message disappears
      await page.waitForFunction(
        () => !document.body.innerText.includes('LOADING LINEAGE'),
        { timeout: 5000 }
      ).catch(() => console.log('   (Sankey loading timeout - proceeding anyway)'));

      // Scroll down to see the lower panel
      console.log('4. Scrolling to view Sankey panel...');
      await page.evaluate(() => window.scrollBy(0, 500));
      await page.waitForTimeout(500);

      const screenshot2 = path.join(SCREENSHOTS_DIR, '2_lineage_sankey_v2.png');
      await page.screenshot({ path: screenshot2, fullPage: true });
      console.log(`   Screenshot saved: ${screenshot2}`);

      // Verify Sankey elements
      console.log('5. Verifying Sankey diagram...');

      const sanKeyInfo = await page.evaluate(() => {
        const svgElements = document.querySelectorAll('svg');
        const hasCanvases = document.querySelectorAll('canvas').length > 0;
        const text = document.body.innerText;

        // Check for Sankey-related text
        const hasLineageTitle = text.includes('LINEAGE');
        const hasFeeds = text.includes('feeds');

        return {
          svgCount: svgElements.length,
          hasCanvas: hasCanvases,
          hasLineageTitle,
          hasFeeds,
          textSnippet: text.substring(0, 500)
        };
      });

      console.log(`   - SVG elements: ${sanKeyInfo.svgCount}`);
      console.log(`   - Canvas elements: ${sanKeyInfo.hasCanvas ? 'yes' : 'no'}`);
      console.log(`   - LINEAGE text found: ${sanKeyInfo.hasLineageTitle ? '✓' : '✗'}`);
      console.log(`   - Sankey rendering: ${sanKeyInfo.hasCanvas || sanKeyInfo.svgCount > 5 ? '✓ Detected' : '✗ Not visible'}`);
    }

    // TEST 2: VALUE OF DIGITAL THREAD MODAL
    console.log('\nTEST 2: VALUE OF DIGITAL THREAD MODAL');
    console.log('-------------------------------------');
    console.log('1. Scrolling back to top...');
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(500);

    console.log('2. Looking for VALUE button...');
    const valueButton = await page.$('text=Learn more about Digital Thread');

    if (valueButton) {
      console.log('   - Found "Learn more about Digital Thread" button');
      console.log('3. Clicking VALUE button...');
      await valueButton.click();

      console.log('   Waiting for modal to appear...');
      await page.waitForTimeout(2000);

      const screenshot3 = path.join(SCREENSHOTS_DIR, '3_value_modal_v2.png');
      await page.screenshot({ path: screenshot3, fullPage: false });
      console.log(`   Screenshot saved: ${screenshot3}`);

      // Verify modal content
      console.log('4. Verifying modal content...');

      const modalInfo = await page.evaluate(() => {
        const modal = document.querySelector('[role="dialog"]');
        if (!modal) {
          // Check if modal might be rendered differently
          const overlay = document.querySelector('[class*="modal"], [class*="overlay"], [class*="backdrop"]');
          return {
            hasModal: false,
            hasOverlay: !!overlay,
            modalText: document.body.innerText.substring(0, 1000)
          };
        }

        const modalText = modal.innerText || modal.textContent || '';
        const hasTitle = modalText.includes('Value') || modalText.includes('Digital Thread');
        const hasDefinition = modalText.includes('Definition');
        const hasBusinessUse = modalText.includes('Improve') || modalText.includes('traceability');

        return {
          hasModal: true,
          hasTitle,
          hasDefinition,
          hasBusinessUse,
          textLength: modalText.length,
          textPreview: modalText.substring(0, 200)
        };
      });

      console.log(`   - Modal dialog: ${modalInfo.hasModal ? '✓' : '⚠ Not found'}`);
      console.log(`   - Has overlay: ${modalInfo.hasOverlay ? '✓' : 'no'}`);
      console.log(`   - Title/content: ${modalInfo.hasTitle ? '✓' : '✗'}`);
      console.log(`   - Definition section: ${modalInfo.hasDefinition ? '✓' : '✗'}`);
      console.log(`   - Business use cards: ${modalInfo.hasBusinessUse ? '✓' : '✗'}`);

      if (modalInfo.textPreview) {
        console.log(`   - Content preview: "${modalInfo.textPreview.substring(0, 80)}..."`);
      }

      // Try to close modal
      console.log('5. Closing modal...');
      const closeButton = await page.$('[role="dialog"] button, [class*="modal"] button');
      if (closeButton) {
        await closeButton.click();
        await page.waitForTimeout(500);
        console.log('   ✓ Close button clicked');
      } else {
        // Try pressing Escape
        await page.press('Escape');
        console.log('   ✓ Escape pressed');
      }
    } else {
      console.log('   ✗ VALUE button not found');
    }

  } catch (error) {
    console.error('ERROR during test:', error.message);
    errors.push(`Test error: ${error.message}`);
  }

  // Final report
  console.log('\n=== CONSOLE & ERROR REPORT ===');
  console.log(`Total console messages: ${consoleMessages.length}`);
  console.log(`Errors detected: ${errors.length}`);

  if (errors.length > 0) {
    console.log('\nErrors found:');
    errors.slice(0, 5).forEach(err => console.log(`  - ${err}`));
  } else {
    console.log('✓ No errors in console');
  }

  console.log('\n=== TEST COMPLETE ===');
  console.log(`Screenshots saved to: ${SCREENSHOTS_DIR}`);
  console.log(`\nScreenshots:`);
  try {
    fs.readdirSync(SCREENSHOTS_DIR).forEach(file => {
      const fullPath = path.join(SCREENSHOTS_DIR, file);
      const size = fs.statSync(fullPath).size;
      console.log(`  - ${file} (${(size / 1024).toFixed(1)}KB)`);
    });
  } catch (e) {
    console.log('  (Screenshots directory not accessible)');
  }

  await browser.close();
}

test().catch(console.error);
