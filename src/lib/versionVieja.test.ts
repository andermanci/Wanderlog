import { beforeEach, describe, expect, it, vi } from 'vitest'
import { esArchivoQueFalta, puedePonerseAlDia } from './versionVieja'

describe('versionVieja', () => {
  beforeEach(() => {
    const m = new Map<string, string>()
    vi.stubGlobal('sessionStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v) })
    vi.stubGlobal('navigator', { onLine: true })
  })

  it('reconoce el fallo en Chrome, Safari y Firefox, y no otros errores', () => {
    expect(esArchivoQueFalta(new TypeError('Failed to fetch dynamically imported module: https://x/a.js'))).toBe(true)
    expect(esArchivoQueFalta(new TypeError('Importing a module script failed.'))).toBe(true)
    expect(esArchivoQueFalta(new TypeError("'text/html' is not a valid JavaScript MIME type."))).toBe(true)
    expect(esArchivoQueFalta(new TypeError('error loading dynamically imported module: https://x/a.js'))).toBe(true)
    expect(esArchivoQueFalta(new TypeError("Cannot read properties of undefined (reading 'id')"))).toBe(false)
  })

  it('no entra en bucle ni lo intenta sin conexión', () => {
    expect(puedePonerseAlDia(1_000_000)).toBe(true)
    expect(puedePonerseAlDia(1_010_000)).toBe(false)
    expect(puedePonerseAlDia(1_070_000)).toBe(true)
    vi.stubGlobal('navigator', { onLine: false })
    expect(puedePonerseAlDia(9_000_000)).toBe(false)
  })
})
