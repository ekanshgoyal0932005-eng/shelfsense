import { expect, test } from '@playwright/test'

test.describe('ShelfSense End-to-End Verification', () => {
  test.beforeEach(async ({ request }) => {
    await request.post('http://127.0.0.1:8000/api/settings/reset-demo')
  })

  test('full desktop user flows without console errors', async ({ page }) => {
    const consoleErrors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })
    page.on('pageerror', (err) => consoleErrors.push(err.message))

    // 1. Dashboard Overview
    await page.goto('/')
    await expect(page.getByText('Good morning! 👋')).toBeVisible()
    await expect(page.getByText("Let's keep your pantry fresh and your savings growing.")).toBeVisible()
    await expect(page.getByText('Total Items')).toBeVisible()
    await expect(page.getByText('Expiry Overview')).toBeVisible()
    await expect(page.getByText(/₹/).first()).toBeVisible()

    // 2. My Pantry CRUD + Filters
    await page.getByRole('link', { name: 'My Pantry' }).click()
    await expect(page.getByRole('heading', { name: 'My Pantry' })).toBeVisible()
    await page.getByRole('button', { name: 'Add Pantry Item' }).click()
    await page.getByPlaceholder('e.g., Organic Baby Spinach').fill('Playwright Honeycrisp Apples')
    await page.getByPlaceholder('0.00').fill('5.50')
    await page.getByRole('button', { name: 'Add Item' }).click()
    await expect(page.getByRole('heading', { name: 'Playwright Honeycrisp Apples' })).toBeVisible()

    // Verify all pantry card images load cleanly (no broken images)
    const pantryImgsOk = await page.evaluate(() => {
      const imgs = Array.from(document.querySelectorAll('img'))
      return imgs.length > 0 && imgs.every((img) => img.complete && img.naturalWidth > 0)
    })
    expect(pantryImgsOk).toBe(true)

    // Test interactive quantity stepper & slide-over drawer
    await page.getByRole('button', { name: 'Increase quantity for Playwright Honeycrisp Apples' }).click()
    await page.getByRole('heading', { name: 'Playwright Honeycrisp Apples' }).click()
    await expect(page.getByText('Freshness Meter')).toBeVisible()
    await page.getByRole('button', { name: 'Close drawer' }).click()

    // 3. Medicine Cabinet safety checks
    await page.getByRole('link', { name: 'Medicines' }).click()
    await expect(page.getByRole('heading', { name: 'Medicine Cabinet' })).toBeVisible()
    await expect(page.getByText(/ShelfSense never estimates or invents medicine expiry dates/i)).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Vitamin D3 Softgels' })).toBeVisible()

    // 4. Receipt Scanner sample workflow & commit
    await page.getByRole('link', { name: 'Receipt Scanner' }).click()
    await expect(page.getByRole('heading', { name: 'Receipt Scanner' })).toBeVisible()
    await page.getByRole('button', { name: 'Try Sample Grocery Receipt' }).click()
    await expect(page.getByText('Review Extracted Items')).toBeVisible()
    await page.getByRole('button', { name: /Confirm & Add/i }).click()
    await expect(page.getByText(/Receipt Saved!/i)).toBeVisible()

    // 5. Expiry Calendar
    await page.getByRole('link', { name: 'Expiry Calendar' }).click()
    await expect(page.getByRole('heading', { name: 'Expiry Calendar' })).toBeVisible()
    await page.getByRole('button', { name: 'Groceries' }).click()
    await page.getByRole('button', { name: 'Next month' }).click()

    // 6. Smart Recipes
    await page.getByRole('link', { name: 'Smart Recipes' }).click()
    await expect(page.getByRole('heading', { name: 'Smart Recipes' })).toBeVisible()
    await page.getByRole('button', { name: '15-minute recipes' }).click()
    await page.getByRole('button', { name: 'Cook Recipe' }).first().click()
    await expect(page.getByText('Step-by-Step Instructions')).toBeVisible()
    await page.getByRole('button', { name: 'Close', exact: true }).click()

    // 7. Smart Shopping List
    await page.getByRole('link', { name: 'Shopping List' }).click()
    await expect(page.getByRole('heading', { name: 'Smart Shopping List' })).toBeVisible()
    await page.getByPlaceholder('e.g., Fresh Paneer or Oat Milk').fill('Organic Paneer Block')
    await page.getByRole('button', { name: 'Add', exact: true }).click()
    await expect(page.getByText('Organic Paneer Block')).toBeVisible()

    // 8. Savings & Waste Analytics
    await page.getByRole('link', { name: 'Savings & Waste' }).click()
    await expect(page.getByRole('heading', { name: 'Savings & Waste Analytics' })).toBeVisible()
    await page.getByRole('button', { name: 'weekly' }).click()
    await expect(page.getByText('Consumption & Waste History')).toBeVisible()

    // 8. Notifications Popover & Settings
    await page.getByRole('button', { name: 'Open notifications' }).click()
    await expect(page.getByText('Notifications & Reminders')).toBeVisible()
    await page.getByRole('link', { name: 'Settings' }).click()
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible()
    await expect(page.getByText('Household Sharing & Members')).toBeVisible()
    await page.getByRole('button', { name: 'Notifications', exact: true }).click()
    await expect(page.getByText('Reminder & Alert Rules')).toBeVisible()

    // 9. Auth Flow (Sign out -> Login page -> Demo Household)
    await page.getByRole('button', { name: 'Account menu' }).click()
    await page.getByRole('button', { name: /Sign Out/i }).click()
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
    await page.getByRole('button', { name: 'Continue with Demo Household' }).click()
    await expect(page.getByText('Good morning! 👋')).toBeVisible()

    expect(consoleErrors).toEqual([])
  })

  test('mobile responsiveness has no horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    for (const path of ['/', '/pantry', '/medicines', '/scanner', '/calendar', '/recipes', '/analytics', '/settings']) {
      await page.goto(path)
      await page.waitForTimeout(250)
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2,
      )
      expect(overflow, `Horizontal overflow detected on ${path}`).toBe(false)
    }
    await expect(page.getByRole('navigation', { name: 'Mobile Navigation' })).toBeVisible()
  })
})
