import * as assert from 'remix/assert'
import type { Database } from 'remix/data-table'
import { after, before, beforeEach, describe, it } from 'remix/test'

import { signInWithBrowser, startBrowserApp } from '../../../test/browser.ts'
import { openTestDatabase, resetDatabase } from '../../../test/database.ts'
import { createTestItem } from '../../../test/items.ts'
import { createTestLocation } from '../../../test/locations.ts'
import { phonePhoto } from '../../../test/photos.ts'
import { createActiveUser } from '../../../test/users.ts'
import { routes } from '../../routes.ts'

describe('the chosen photo shows before the sheet is saved (US-1.6.10, ADR 0049)', () => {
  let db: Database
  let itemId: string

  before(async () => {
    db = await openTestDatabase()
  })
  beforeEach(async () => {
    await resetDatabase(db)
    const lou = await createActiveUser(db, 'Lou', 'lou@example.org')
    const cave = await createTestLocation(db, { userId: lou.id }, 'Cave')
    const item = await createTestItem(db, {
      locationId: cave.id,
      owner: { userId: lou.id },
      createdBy: lou.id,
    })
    itemId = item.id
  })
  after(async () => {
    await db.close()
  })

  it('previews it, saves it, and lets the bin forget it', async (t) => {
    const { app, server } = await startBrowserApp(db)
    const page = await t.serve(server)
    const refused: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error') refused.push(message.text())
    })
    await signInWithBrowser(page, app, 'lou@example.org')
    const photo = await phonePhoto({ width: 40, height: 30 })
    const file = {
      name: 'lyre.jpg',
      mimeType: 'image/jpeg',
      buffer: Buffer.from(await photo.arrayBuffer()),
    }
    const shown = page.locator('.photo-frame img')
    const isPreview = () =>
      shown.evaluate(async (img: HTMLImageElement) => {
        await img.decode()
        return img.src.startsWith('blob:') && img.naturalWidth === 40
      })

    await page.goto(routes.items.create.index.href())
    assert.equal(await shown.count(), 0)
    await page.locator('#field-photo').setInputFiles(file)
    assert.equal(await isPreview(), true)
    await page.locator('#field-photo').setInputFiles([])
    assert.equal(await shown.count(), 0)

    const sheet = `${routes.items.show.href({ itemId })}?modifier=fiche`
    await page.goto(sheet)
    await page.locator('#field-photo').setInputFiles(file)
    assert.equal(await isPreview(), true)
    await page.getByRole('button', { name: 'Enregistrer' }).click()
    await page.waitForURL((url) => url.search === '')
    const saved = await shown.getAttribute('src')
    assert.match(saved ?? '', /\/large\?/)

    // The bin drops a photo just chosen, then asks to remove the saved one.
    await page.goto(sheet)
    await page.locator('#field-photo').setInputFiles(file)
    assert.equal(await isPreview(), true)
    await page.locator('label[for="field-photoRemove"]').click()
    assert.match((await shown.getAttribute('src')) ?? '', /\/large\?/)
    assert.equal(await page.locator('#field-photo').inputValue(), '')
    assert.equal(await page.locator('#field-photoRemove').isChecked(), true)
    // Choosing again keeps a photo.
    await page.locator('#field-photo').setInputFiles(file)
    assert.equal(await page.locator('#field-photoRemove').isChecked(), false)
    assert.deepEqual(refused, [])
  })
})
