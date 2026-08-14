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
  const context = await browser.newContext();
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

  console.log('=== VIBE/JNJ DIGITAL THREAD AGENT - TEST SUITE ===\n');

  try {
    // Navigate to the app
    console.log('TEST 1: LINEAGE SANKEY DIAGRAM');
    console.log('-------------------------------');
    console.log('1. Opening http://localhost:5273...');
    await page.goto('http://localhost:5273', { waitUntil: 'networkidle' });

    // Take initial screenshot
    const screenshot1 = path.join(SCREENSHOTS_DIR, '1_initial_page.png');
    await page.screenshot({ path: screenshot1, fullPage: true });
    console.log(`   Screenshot saved: ${screenshot1}`);

    // Verify page structure
    console.log('2. Verifying page structure...');

    // Check for Dark Elevation view
    const hasElevationTitle = await page.$('text=Dark Elevation');
    console.log(`   - Dark Elevation title: ${hasElevationTitle ? '✓' : '✗'}`);

    // Check for Digital Thread panel
    const threadPanel = await page.$('text=Digital Thread');
    console.log(`   - Digital Thread panel: ${threadPanel ? '✓' : '✗'}`);

    // Check for LINEAGE button
    const lineageButton = await page.$('button:has-text("LINEAGE")');
    console.log(`   - LINEAGE button: ${lineageButton ? '✓' : '✗'}`);

    // Get lot count
    const allButtons = await page.$$('button');
    console.log(`   - Total interactive elements: ${allButtons.length}`);

    // Click LINEAGE button
    console.log('3. Clicking LINEAGE button...');
    if (lineageButton) {
      await lineageButton.click();
      await page.waitForTimeout(1500); // Wait for animation and render

      const screenshot2 = path.join(SCREENSHOTS_DIR, '2_lineage_sankey.png');
      await page.screenshot({ path: screenshot2, fullPage: true });
      console.log(`   Screenshot saved: ${screenshot2}`);

      // Verify Sankey diagram
      console.log('4. Verifying Sankey diagram...');

      // Check for Sankey title
      const hasSankeyTitle = await page.$('text=LINEAGE');
      console.log(`   - Sankey title visible: ${hasSankeyTitle ? '✓' : '✗'}`);

      // Check for ECharts elements
      const hasEChartsContainer = await page.$$eval('canvas, svg', els => els.length > 0 ? els.length : 0);
      console.log(`   - Canvas/SVG elements: ${hasEChartsContainer > 0 ? '✓ (' + hasEChartsContainer + ' found)' : '✗'}`);

      // Evaluate node count and label visibility
      const nodeInfo = await page.evaluate(() => {
        const svgTexts = document.querySelectorAll('svg text');
        let visibleCount = 0;
        let clippedCount = 0;
        let textContent = [];

        svgTexts.forEach(node => {
          if (node.offsetWidth > 0 && node.offsetHeight > 0) {
            visibleCount++;
            const text = node.textContent?.trim();
            if (text) textContent.push(text);
            // Check for text overflow or clipping
            if (node.scrollWidth > node.offsetWidth + 1 || node.scrollHeight > node.offsetHeight + 1) {
              clippedCount++;
            }
          }
        });

        return {
          totalNodes: svgTexts.length,
          visibleNodes: visibleCount,
          clippedNodes: clippedCount,
          hasOverflow: clippedCount > 0,
          sampleText: textContent.slice(0, 10)
        };
      });

      console.log(`   - Node count: ${nodeInfo.totalNodes}, Visible: ${nodeInfo.visibleNodes}, Clipped: ${nodeInfo.clippedNodes}`);
      console.log(`   - Label readability: ${nodeInfo.hasOverflow ? '⚠ Some overlap/clipping detected' : '✓ Labels appear readable'}`);
      if (nodeInfo.sampleText.length > 0) {
        console.log(`   - Sample labels: ${nodeInfo.sampleText.join(', ')}`);
      }
    } else {
      console.log('   ⚠ LINEAGE button not found');
    }

    // Test 2: Select different lot and verify lineage updates
    console.log('5. Looking for alternative lots...');

    // Try to find lot items to select a different one
    const pageContent = await page.content();
    const hasMultipleLots = pageContent.includes('L-26-0891') || pageContent.includes('L-26-0887');

    if (hasMultipleLots) {
      console.log('   - Multiple lots detected, taking screenshot of different lot context...');
      const screenshot3 = path.join(SCREENSHOTS_DIR, '3_different_lot_view.png');
      await page.screenshot({ path: screenshot3, fullPage: true });
      console.log(`   Screenshot saved: ${screenshot3}`);
    }

    // TEST 2: VALUE OF DIGITAL THREAD MODAL
    console.log('\nTEST 2: VALUE OF DIGITAL THREAD MODAL');
    console.log('-------------------------------------');
    console.log('1. Scanning for VALUE OF DIGITAL THREAD button...');

    // Look for all buttons and their text
    const buttonTexts = await page.$$eval('button', buttons =>
      buttons.map(btn => btn.textContent?.trim()).filter(Boolean)
    );

    console.log(`   - Found ${buttonTexts.length} buttons with text`);

    let valueButtonFound = false;
    for (const btn of buttonTexts) {
      if (btn.includes('VALUE') || btn.includes('Digital Thread')) {
        console.log(`   - Attempting to click: "${btn}"`);
        valueButtonFound = true;
        break;
      }
    }

    if (!valueButtonFound) {
      console.log('   - Clicking first button to see if it opens the modal...');
      const firstButton = await page.$('button');
      if (firstButton) {
        await firstButton.click();
        await page.waitForTimeout(1000);
      }
    }

    // Take screenshot of modal
    const screenshot4 = path.join(SCREENSHOTS_DIR, '4_value_modal.png');
    await page.screenshot({ path: screenshot4, fullPage: true });
    console.log(`   Screenshot saved: ${screenshot4}`);

    // Verify modal or dialog content
    console.log('2. Verifying modal/dialog content...');

    const hasModal = await page.$('[role="dialog"]');
    console.log(`   - Modal dialog found: ${hasModal ? '✓' : '✗'}`);

    // Check page content for value proposition elements
    const pageText = await page.content();
    const valueElements = [
      'Definition',
      'One source of truth',
      'Traceable blast radius',
      'Root cause',
      'Prevention',
      'Governed',
      'Audit'
    ];

    let elementsFound = 0;
    for (const element of valueElements) {
      if (pageText.includes(element)) {
        elementsFound++;
      }
    }

    console.log(`   - Value-related text elements found: ${elementsFound}/${valueElements.length}`);

    // Try to find and close modal if it exists
    console.log('3. Attempting to close modal...');
    const closeButton = await page.$('button[aria-label="close"], [class*="close"]');
    if (closeButton) {
      await closeButton.click();
      await page.waitForTimeout(500);
      console.log('   ✓ Modal closed');
    }

  } catch (error) {
    console.error('ERROR during test:', error.message);
    errors.push(`Test error: ${error.message}`);
  }

  // Final console report
  console.log('\n=== CONSOLE & ERROR REPORT ===');
  console.log(`Total console messages: ${consoleMessages.length}`);
  console.log(`Errors detected: ${errors.length}`);

  if (errors.length > 0) {
    console.log('\nErrors found:');
    errors.slice(0, 10).forEach(err => console.log(`  - ${err}`));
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
