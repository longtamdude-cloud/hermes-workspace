import { describe, expect, it } from 'vitest'
import { isDateTimeTruthRequest, resolveDateTimeTruth } from './datetime-truth-guard'

const fixedBangkokSunday = new Date('2026-06-13T22:30:00.000Z')

describe('datetime truth guard', () => {
  it('detects Thai and English date/time questions', () => {
    expect(isDateTimeTruthRequest('วันนี้วันอะไร')).toBe(true)
    expect(isDateTimeTruthRequest('current time in Bangkok')).toBe(true)
    expect(isDateTimeTruthRequest('ช่วยสรุปรายงานล่าสุด')).toBe(false)
  })

  it('answers today with deterministic Bangkok Buddhist date', () => {
    const result = resolveDateTimeTruth('วันนี้วันอะไร', fixedBangkokSunday)

    expect(result?.answer).toContain('วันอาทิตย์ที่ 14 มิถุนายน พ.ศ. 2569')
    expect(result?.answer).toContain('timezone=Asia/Bangkok')
    expect(result?.answer).toContain('source=deterministic_clock')
    expect(result?.modelBypassed).toBe(true)
  })

  it('answers tomorrow relative to Bangkok', () => {
    const result = resolveDateTimeTruth('พรุ่งนี้คือวันอะไร', fixedBangkokSunday)

    expect(result?.answer).toContain('วันจันทร์ที่ 15 มิถุนายน พ.ศ. 2569')
    expect(result?.answer).toContain('source=deterministic_clock')
  })

  it('answers English current date without model reasoning', () => {
    const result = resolveDateTimeTruth('what day is it today', fixedBangkokSunday)

    expect(result?.answer).toContain('Sunday, June 14, 2026')
    expect(result?.answer).toContain('source=deterministic_clock')
  })
})
