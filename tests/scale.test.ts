import { describe, expect, it } from 'vitest'
import { enlargement, enlargementWords, profitScale } from '../src/ui/chart/scale'

describe('the profit and loss scale', () => {
  it('puts round rupee marks on both sides of zero for the supplied company', () => {
    const s = profitScale(10_230_000, 2_260_000, 92)
    expect(s.ticks).toEqual([-2_500_000, 0, 5_000_000, 10_000_000])
    expect(s.down).toBeGreaterThanOrEqual(2_260_000)
  })
  it('works with only profits, only losses, or neither', () => {
    expect(profitScale(800, 0, 92).ticks).toEqual([0, 250, 500])
    expect(profitScale(0, 800, 92).ticks).toEqual([-1000, -500, 0])
    expect(profitScale(0, 0, 92)).toMatchObject({ range: 1, ticks: [0] })
  })
  it('leaves out marks too close to zero to read', () => {
    expect(profitScale(10, 1000, 92).ticks).toEqual([-1000, -500, 0])
  })
  it('says truthfully how much larger profit is drawn', () => {
    // 100 px for 1,000 of sales against 50 px for 100 of profit: five times taller per rupee.
    expect(enlargement(1000, 100, 100, 50)).toBe(5)
    expect(enlargementWords(5)).toBe('zoomed in about 5×')
    expect(enlargementWords(1.1)).toBe('on its own scale')
  })
})
