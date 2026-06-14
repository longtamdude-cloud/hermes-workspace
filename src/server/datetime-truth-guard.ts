const BANGKOK_TIMEZONE = 'Asia/Bangkok'

const THAI_WEEKDAYS = [
  'วันอาทิตย์',
  'วันจันทร์',
  'วันอังคาร',
  'วันพุธ',
  'วันพฤหัสบดี',
  'วันศุกร์',
  'วันเสาร์',
]

const THAI_MONTHS = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
]

const ENGLISH_WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
]

const ENGLISH_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

const THAI_TRIGGERS = [
  'วันนี้',
  'วันนี้วันอะไร',
  'วันที่เท่าไหร่',
  'ตอนนี้',
  'กี่โมง',
  'พรุ่งนี้',
  'เมื่อวาน',
  'วันจันทร์หน้า',
]

const ENGLISH_TRIGGERS = [
  'today',
  'current date',
  'current time',
  'what day is it',
  'tomorrow',
  'yesterday',
]

export type DateTimeTruthResult = {
  answer: string
  timezone: typeof BANGKOK_TIMEZONE
  source: 'deterministic_clock'
  generatedAt: string
  modelBypassed: true
}

type BangkokParts = {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  weekdayIndex: number
}

function getBangkokParts(now: Date): BangkokParts | null {
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) return null

  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: BANGKOK_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
  const parts = formatter.formatToParts(now)
  const get = (type: string) => parts.find((part) => part.type === type)?.value
  const year = Number(get('year'))
  const month = Number(get('month'))
  const day = Number(get('day'))
  const hour = Number(get('hour'))
  const minute = Number(get('minute'))
  if (![year, month, day, hour, minute].every(Number.isFinite)) return null

  const utcNoon = new Date(Date.UTC(year, month - 1, day, 12, 0, 0))
  return {
    year,
    month,
    day,
    hour,
    minute,
    weekdayIndex: utcNoon.getUTCDay(),
  }
}

function addDays(parts: BangkokParts, days: number): BangkokParts {
  const utcNoon = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days, 12, 0, 0))
  return {
    year: utcNoon.getUTCFullYear(),
    month: utcNoon.getUTCMonth() + 1,
    day: utcNoon.getUTCDate(),
    hour: parts.hour,
    minute: parts.minute,
    weekdayIndex: utcNoon.getUTCDay(),
  }
}

function thaiDate(parts: BangkokParts): string {
  return `${THAI_WEEKDAYS[parts.weekdayIndex]}ที่ ${parts.day} ${THAI_MONTHS[parts.month - 1]} พ.ศ. ${parts.year + 543}`
}

function englishDate(parts: BangkokParts): string {
  return `${ENGLISH_WEEKDAYS[parts.weekdayIndex]}, ${ENGLISH_MONTHS[parts.month - 1]} ${parts.day}, ${parts.year}`
}

function timeText(parts: BangkokParts): string {
  return `${String(parts.hour).padStart(2, '0')}:${String(parts.minute).padStart(2, '0')}`
}

export function isDateTimeTruthRequest(input: string): boolean {
  const text = input.trim().toLowerCase()
  if (!text) return false
  return (
    THAI_TRIGGERS.some((trigger) => text.includes(trigger.toLowerCase())) ||
    ENGLISH_TRIGGERS.some((trigger) => text.includes(trigger))
  )
}

export function resolveDateTimeTruth(
  input: string,
  now = new Date(),
): DateTimeTruthResult | null {
  if (!isDateTimeTruthRequest(input)) return null
  const baseParts = getBangkokParts(now)
  if (!baseParts) {
    return {
      answer: 'BLOCKED_NO_CLOCK_SOURCE',
      timezone: BANGKOK_TIMEZONE,
      source: 'deterministic_clock',
      generatedAt: now.toISOString(),
      modelBypassed: true,
    }
  }

  const lower = input.toLowerCase()
  const isEnglish = /[a-z]/i.test(input) && !/[ก-๙]/.test(input)
  const wantsTomorrow = lower.includes('tomorrow') || input.includes('พรุ่งนี้')
  const wantsYesterday = lower.includes('yesterday') || input.includes('เมื่อวาน')
  const wantsTime = lower.includes('time') || input.includes('กี่โมง') || input.includes('ตอนนี้')
  const targetParts = wantsTomorrow
    ? addDays(baseParts, 1)
    : wantsYesterday
      ? addDays(baseParts, -1)
      : baseParts

  let answer: string
  if (isEnglish) {
    if (wantsTime) {
      answer = `The current time in Bangkok is ${timeText(baseParts)} on ${englishDate(baseParts)}.`
    } else if (wantsTomorrow) {
      answer = `Tomorrow in Bangkok is ${englishDate(targetParts)}.`
    } else if (wantsYesterday) {
      answer = `Yesterday in Bangkok was ${englishDate(targetParts)}.`
    } else {
      answer = `Today in Bangkok is ${englishDate(targetParts)}.`
    }
  } else if (wantsTime) {
    answer = `ตอนนี้เวลา ${timeText(baseParts)} น. ${thaiDate(baseParts)} ค่ะ`
  } else if (wantsTomorrow) {
    answer = `พรุ่งนี้คือ${thaiDate(targetParts)}ค่ะ`
  } else if (wantsYesterday) {
    answer = `เมื่อวานคือ${thaiDate(targetParts)}ค่ะ`
  } else {
    answer = `วันนี้คือ${thaiDate(targetParts)}ค่ะ`
  }

  answer += `\ntimezone=${BANGKOK_TIMEZONE}\nsource=deterministic_clock\ngenerated_at=${now.toISOString()}`

  return {
    answer,
    timezone: BANGKOK_TIMEZONE,
    source: 'deterministic_clock',
    generatedAt: now.toISOString(),
    modelBypassed: true,
  }
}
