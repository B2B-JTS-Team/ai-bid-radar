const equivalents = [
  ['generative ai', 'genai', 'gen ai', 'เจเนอเรทีฟเอไอ', 'ปัญญาประดิษฐ์เชิงสร้างสรรค์'],
  ['chatbot', 'chat bot', 'แชตบอต', 'แชทบอท', 'แชตบอท', 'ระบบสนทนา', 'voice bot'],
  ['ocr', 'document intelligence', 'อ่านข้อความจากภาพ', 'รู้จำอักขระ', 'สกัดข้อมูลเอกสาร'],
  ['computer vision', 'machine vision', 'วิเคราะห์ภาพ', 'ประมวลผลภาพ', 'จดจำใบหน้า'],
  ['data analytics', 'วิเคราะห์ข้อมูล', 'predictive analytics', 'คาดการณ์'],
  ['ai agent', 'agentic ai', 'เอเจนต์ ai'],
  ['ปัญญาประดิษฐ์', 'artificial intelligence', 'เอไอ', 'ai'],
  ['e-bidding', 'e bidding', 'ebidding', 'ประกวดราคาอิเล็กทรอนิกส์']
]

export function normalizeSearch(input = '') {
  return String(input ?? '').normalize('NFKC').toLowerCase()
    .replace(/[๐-๙]/g, digit => String('๐๑๒๓๔๕๖๗๘๙'.indexOf(digit)))
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[‐‑‒–—−]/g, '-')
    .replace(/\s+/g, ' ').trim()
}

function compactCode(input) {
  return normalizeSearch(input).replace(/[^\p{L}\p{N}\p{M}]/gu, '')
}

export function searchScore(item, query) {
  const raw = normalizeSearch(query)
  if (!raw) return 1
  const title = normalizeSearch(item.title)
  const organization = normalizeSearch(item.organization)
  const fields = normalizeSearch([title, organization, item.category, item.summary, item.method,
    item.province, item.winner, item.sourceId, ...(item.keywords || [])].filter(Boolean).join(' '))
  const documentCodes = [item.projectId, ...(item.documentNumbers || [])].filter(Boolean).map(compactCode)
  const codeQuery = raw.replace(/^(?:(?:เลข(?:ที่)?(?:โครงการ|เอกสาร)?|tor|no\.)\s*)+/i, '')
  const code = compactCode(codeQuery)

  if (/\d/.test(code) && code.length > 2 && documentCodes.includes(code)) return 140
  if (/^\d{11}$/.test(codeQuery) || /^(?:[a-z]+[\s/-]*)?\d+[\s/.-]+[\s/.-\d]+$/i.test(codeQuery)) return 0
  if (title.includes(raw)) return 100
  if (organization.includes(raw)) return 75
  if (fields.includes(raw)) return 65

  const groups = equivalents.filter(options => options.includes(raw))
  if (groups.some(options => options.some(option => option !== 'ai' && fields.includes(option)))) return 55

  const tokens = raw.split(/\s+/).filter(Boolean)
  return tokens.every(token => fields.includes(token) || equivalents.some(options =>
    options.includes(token) && options.some(option => option !== 'ai' && fields.includes(option))
  )) ? 40 : 0
}

export function isProjectId(query) {
  const value = normalizeSearch(query).replace(/^(?:เลข(?:ที่)?(?:โครงการ)?\s*)/, '')
  const id = value.replace(/[\s-]/g, '')
  return /^\d{11}$/.test(id) ? id : null
}
