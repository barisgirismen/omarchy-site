import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pluginCommunity } from './plugin-community.ts'

const listed = (addedAt: string | null, author = 'ann') => ({ addedAt, author })

test('the community is counted by week, from a Monday', () => {
  const community = pluginCommunity(
    [
      listed(null, 'Omarchy'),
      listed('2026-12-06'),
      listed('2026-12-07'),
      listed('2026-12-13', 'bo'),
      listed('2026-12-22'),
    ],
    '2026-12-23T06:00:00Z',
  )
  assert.equal(community.total, 5)
  assert.equal(community.makers, 3)
  assert.deepEqual(community.growth, [
    { start: '2026-11-30', added: 1, total: 2, partial: false },
    { start: '2026-12-07', added: 2, total: 4, partial: false },
    { start: '2026-12-14', added: 0, total: 4, partial: false },
    { start: '2026-12-21', added: 1, total: 5, partial: true },
  ])
})

test('the chart shows half a year at most', () => {
  const { growth } = pluginCommunity(
    [listed('2025-01-01')],
    '2026-12-23T06:00:00Z',
  )
  assert.equal(growth[0].total, 1)
  assert.equal(growth.length, 26)
  assert.equal(growth.at(-1)?.start, '2026-12-21')
})

test('bad listing dates do not erase the chart or inflate recent growth', () => {
  const { growth, perDay } = pluginCommunity(
    [
      listed('invalid'),
      listed('2026-12-22'),
      ...Array(30).fill(listed('2027-01-01')),
    ],
    '2026-12-23',
  )
  assert.equal(growth.at(-1)?.total, 32)
  assert.equal(growth.at(-1)?.added, 1)
  assert.equal(perDay, 0)
})
