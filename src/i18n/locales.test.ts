import { describe, expect, it } from 'vitest'
import { en } from './locales/en'
import { ja } from './locales/ja'
import { zh } from './locales/zh'

type Catalog = { [key: string]: string | Catalog }

function flattenEntries(catalog: Catalog, prefix = ''): [string, string][] {
  return Object.entries(catalog).flatMap(([key, value]) => {
    const path = prefix + key
    return typeof value === 'string' ? [[path, value]] : flattenEntries(value, path + '.')
  })
}

const englishKeys = flattenEntries(en).map(([key]) => key).sort()

describe('locale catalogs', () => {
  for (const [locale, catalog] of Object.entries({ en, ja, zh })) {
    const entries = flattenEntries(catalog)

    if (locale !== 'en') {
      it(`${locale} matches the English keys`, () => {
        expect(entries.map(([key]) => key).sort()).toEqual(englishKeys)
      })
    }

    it(`${locale} has no blank translations`, () => {
      for (const [key, value] of entries) {
        expect(value.trim(), key).not.toBe('')
      }
    })
  }
})
