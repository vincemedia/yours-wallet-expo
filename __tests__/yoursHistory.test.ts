import { dayAt, historyPoints } from '@/components/yours/history'
it('maps finger positions onto the nearest day and clamps drags outside the plot', () => {
  expect([-12, 0, 49, 51, 100, 210].map(x => dayAt(x, 100, 7))).toEqual([0, 0, 3, 3, 6, 6])
  expect(dayAt(20, 0, 30)).toBe(0)
  expect(dayAt(100, 300, 1)).toBe(0)
})
it('centres flat histories and keeps range and day positions aligned after layout changes', () => {
  expect(historyPoints([42], 312)).toEqual([{ x: 156, y: 49 }])
  expect(historyPoints([1, 1, 1], 212).map(p => p.y)).toEqual([49, 49, 49])
  for (const width of [208, 412]) {
    const points = historyPoints([4, 3, 12, 8], width)
    expect(points.map(p => dayAt(p.x - 6, width - 12, 4))).toEqual([0, 1, 2, 3])
    expect(points[1].y).toBe(90)
    expect(points[2].y).toBe(8)
  }
})
