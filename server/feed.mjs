import { load } from 'cheerio'
import { verified } from './verified.mjs'

const dga = 'https://www.dga.or.th'
const etda = 'https://www.etda.or.th'
const scbx = 'https://www.scbx.com'
const ptt = 'https://procurement.pttplc.com'
const trueBlog = 'https://www.true.th/blog/'
const etdaTender = etda + '/th/newsevents/announce/etda-procurement.aspx'
const scbxNews = scbx + '/th/news/'
const pttPlan = ptt + '/th/plan/index'
const timeout = 12500
const retentionDays = 365

const ai = /ปัญญาประดิษฐ์|\b(?:AI|GenAI|OCR|LLM|RAG|chatbot|speech.to.text|computer vision|machine learning|data analytics|copilot)\b|แชตบอต|เเชตบอต|จดจำใบหน้า|วิเคราะห์ข้อมูลอัจฉริยะ/i
const unrelatedContract = /รถตู้|จัดนิทรรศการ|จัดกิจกรรม|จัดการศึกษาดูงาน|จัด(?:การ)?อบรม|ฝึกอบรม|จัดประชุม|จัดการประชุม|บริหารจัดการประชุม|ปรับปรุงสำนักงาน|พัฒนาทักษะ|ซ่อม|เช่า(?:สถานที่|รถ)/i
const adoption = /ใช้\s*(?:AI|ปัญญาประดิษฐ์)|นำ\s*(?:AI|ปัญญาประดิษฐ์)|(?:ลงทุน|พัฒนา|ผนึก|ร่วมมือ|เดินหน้า|ขับเคลื่อน|ยกระดับ|พลิกโฉม|จับมือ|เซ็น|ลงนาม).{0,80}(?:AI|ปัญญาประดิษฐ์|แชตบอต)|\b(?:deploy|implement|adopt|pilot|strategic MOU)\b/i
const unrelatedNews = /ได้รับรางวัล|คว้า.{0,15}รางวัล|คว้าชัย|awards?|consumer ai adoption|เปิดตัวรายงาน|วัฒนธรรมที่ขับเคลื่อน|แฮกกาธอน|hackathon|เปิดหลักสูตร|รายงาน(?:วิจัย|ผลสำรวจ)|outlook|ทักษะ|ชวนสมัคร/i
const months = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']
const longMonths = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม']

function clean(value = '') {
  return value.replace(/\s+/g, ' ').trim()
}

function plain(value = '') {
  return clean(load(value, null, false).text())
}

function westernNumbers(value) {
  return value.replace(/[๐-๙]/g, digit => String('๐๑๒๓๔๕๖๗๘๙'.indexOf(digit)))
}

function validDate(value) {
  return value && Number.isFinite(Date.parse(value)) ? value : null
}

function thaiDate(value) {
  const normalized = westernNumbers(value)
  const match = normalized.match(/(\d{1,2})\s+([ก-๙.]+)\s+(\d{4})/)
  if (!match) return null
  const [, day, month, year] = match
  const monthIndex = Math.max(months.indexOf(month), longMonths.indexOf(month))
  if (monthIndex < 0) return null
  const yearNumber = Number(year)
  return validDate([yearNumber > 2400 ? yearNumber - 543 : yearNumber, String(monthIndex + 1).padStart(2, '0'), day.padStart(2, '0')].join('-'))
}

function classify(title) {
  if (/chatbot|แชตบอต|สนทนา|voice bot/i.test(title)) return 'Chatbot'
  if (/ocr|document intelligence|เอกสารอัจฉริยะ/i.test(title)) return 'OCR'
  if (/face|จดจำใบหน้า|computer vision|ตรวจจับภาพ/i.test(title)) return 'Computer Vision'
  if (/data analytics|วิเคราะห์ข้อมูล|คาดการณ์|predictive|data verification/i.test(title)) return 'Data Analytics'
  if (/genai|generative|llm|copilot|ai agent|agentic|ซอฟต์แวร์ปัญญาประดิษฐ์เพื่อเพิ่มประสิทธิภาพ/i.test(title)) return 'Generative AI'
  if (/cloud|คลาวด์/i.test(title)) return 'AI Infrastructure'
  return 'AI Solution'
}

function methodOf(label) {
  if (/e[\s-]?bidding|ประกวดราคาอิเล็กทรอนิกส์/i.test(label)) return 'e-Bidding'
  if (/เฉพาะเจาะจง/.test(label)) return 'เฉพาะเจาะจง'
  if (/วิธีคัดเลือก/.test(label)) return 'วิธีคัดเลือก'
  if (/เชิญชวน|ประกวดราคา|เสนอราคา/.test(label)) return 'Bidding'
  return null
}

async function request(url, init) {
  const response = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(timeout),
    headers: {
      'user-agent': 'AI Bid Radar/1.0 (public procurement and news index)',
      ...init?.headers
    }
  })
  if (!response.ok) throw new Error('HTTP ' + response.status)
  return response
}

function safeUrl(value, origin) {
  if (!value) return null
  try {
    const url = new URL(value, origin)
    return url.protocol === 'https:' && url.origin === new URL(origin).origin ? url.href : null
  } catch {
    return null
  }
}

function contractPrefix(value) {
  return value.replace(/^ประกาศสำนักงานพัฒนารัฐบาลดิจิทัล\s*\(องค์การมหาชน\)\s*(?:เรื่อง\s*)?/, '')
    .replace(/^(?:ประกาศ)?ประชาวิจารณ์\s*/, '')
    .replace(/^(?:ประกาศ)?เผยแพร่แผนการจัดซื้อจัดจ้าง\s*(?:ประจำปีงบประมาณ\s*พ\.?ศ\.?\s*[๐-๙\d]{4}\s*)?/, '')
    .replace(/^(?:ประกาศ)?ประกวดราคาจ้าง\s*/, '')
    .replace(/(?:ด้วย|โดย)วิธี(?:ประกวดราคาอิเล็กทรอนิกส์|เฉพาะเจาะจง).*$/, '')
    .replace(/\s*\(DGA\/[^)]*\).*$/, '').trim()
}

async function dgaContracts() {
  const base = dga + '/wp-json/wp/v2/purchase_document'
  const queries = ['AI', 'ปัญญาประดิษฐ์', 'chatbot', 'OCR', 'computer vision', 'data analytics']
  const settled = await Promise.allSettled(queries.map(search => {
    const params = new URLSearchParams({ search, per_page: '50', _fields: 'id,date,link,title,content' })
    return request(base + '?' + params).then(response => response.json()).then(results => {
      if (!Array.isArray(results)) throw new Error('Invalid procurement response')
      return results
    })
  }))
  const completed = settled.filter(result => result.status === 'fulfilled')
  if (!completed.length) {
    const reasons = [...new Set(settled.map(result => result.reason?.message).filter(Boolean))]
    throw new Error('DGA search unavailable (' + reasons.join(', ') + ')')
  }

  const events = new Map()
  const records = new Map(completed.flatMap(result => result.value).map(entry => [entry.id, entry]))
  const terminal = new Set()
  for (const entry of records.values()) {
    const title = plain(entry.title?.rendered)
    const projectCode = title.match(/DGA\/\d{2}\/\d{3,}/i)?.[0]
    const suppliedUrl = safeUrl(entry.link, dga)
    if (!suppliedUrl || !ai.test(title) || unrelatedContract.test(title)) continue
    if (/\/winner\/|\/cancellation\/|ประกาศผู้ชนะ|ยกเลิก/.test(suppliedUrl + ' ' + title)) {
      if (projectCode) terminal.add(projectCode)
      continue
    }
    const kind = /\/tender\//.test(suppliedUrl)
      ? (/ประชาวิจารณ์|ร่าง\s*(?:TOR|ขอบเขต|ประกาศ)/i.test(title) ? 'tor' : 'bid')
      : /\/plan\//.test(suppliedUrl) ? 'plan' : null
    const publishedAt = validDate(entry.date?.slice(0, 10))
    if (!kind || !publishedAt) continue
    const item = {
      id: 'dga-' + (projectCode ? projectCode.toLowerCase().replaceAll('/', '-') : entry.id),
      sourceId: 'dga-procurement',
      url: suppliedUrl,
      kind,
      title: contractPrefix(title),
      organization: 'สำนักงานพัฒนารัฐบาลดิจิทัล (DGA)',
      sector: 'government',
      category: classify(title),
      method: methodOf(title),
      publishedAt
    }
    if (!item.title) continue
    const key = projectCode || entry.id
    const prior = events.get(key)
    if (!prior || item.publishedAt > prior.publishedAt) events.set(key, item)
  }

  const newestByTitle = new Map()
  for (const [key, item] of events) {
    const titleKey = clean(westernNumbers(item.title)).toLowerCase()
    const previous = newestByTitle.get(titleKey)
    if (!previous || item.publishedAt > previous[1].publishedAt) newestByTitle.set(titleKey, [key, item])
  }
  return [...newestByTitle.values()].flatMap(([key, item]) => {
    if (!terminal.has(key)) return [item]
    if (item.kind !== 'bid') return []
    return [{ ...item, ended: true }]
  })
}

async function etdaContracts() {
  const $ = load(await (await request(etdaTender)).text())
  const table = $('table').filter((_, element) => /ประกาศผู้ชนะ/.test($(element).find('tr').first().text()))
  if (!table.length) throw new Error('ETDA procurement table missing')
  return table.find('tr').toArray().flatMap(row => {
    const fields = $(row).children('td')
    const title = clean(fields.eq(1).text())
    if (!ai.test(title) || unrelatedContract.test(title)) return []
    const finalNotice = fields.eq(5)
    const draft = fields.eq(4)
    const kind = finalNotice.find('a').length ? 'bid' : 'tor'
    const current = kind === 'bid' ? finalNotice : draft
    const link = safeUrl(current.find('a').attr('href'), etda)
    const publishedAt = thaiDate(current.text())
    if (!link || !link.includes('/getattachment/') || !publishedAt) return []
    const ended = Boolean(fields.eq(7).find('a').length || fields.eq(8).find('a').length)
    if (ended && kind === 'tor') return []
    return [{
      id: 'etda-' + link.split('/getattachment/')[1]?.split('/')[0],
      sourceId: 'etda-procurement',
      title,
      organization: 'สำนักงานพัฒนาธุรกรรมทางอิเล็กทรอนิกส์ (ETDA)',
      sector: 'government',
      kind,
      category: classify(title),
      method: methodOf(fields.eq(2).text()),
      publishedAt,
      url: link,
      ...verified[link],
      ended
    }]
  })
}

async function pttPlans() {
  const searches = ['AI', 'ปัญญาประดิษฐ์', 'Chatbot', 'OCR']
  const results = await Promise.allSettled(searches.map(async keyword => {
    const body = new URLSearchParams({
      Keyword: keyword,
      'gridCriteria[pageSize]': '30',
      'gridCriteria[page]': '1',
      'gridCriteria[sortby]': 'PublishDateTime',
      'gridCriteria[sortdir]': 'desc'
    })
    const $ = load(await (await request(ptt + '/th/Plan/Table', { method: 'POST', body: body.toString(), headers: { 'content-type': 'application/x-www-form-urlencoded' } })).text())
    return $('tr').toArray().flatMap(row => {
      const fields = $(row).children('td')
      const title = clean(fields.eq(1).text())
      const status = clean(fields.eq(6).text())
      if (fields.length !== 9 || !ai.test(title) || unrelatedContract.test(title) || /Training|Curriculum|หลักสูตร|ยกเลิก/i.test(title + ' ' + status)) return []
      const publishedAt = thaiDate(fields.eq(7).text())
      if (!publishedAt) return []
      const expected = clean(fields.eq(2).text())
      const value = clean(fields.eq(5).text()).replaceAll(',', '')
      return [{
        id: 'ptt-plan:' + title.toLowerCase(),
        sourceId: 'ptt-plans',
        title,
        organization: 'บริษัท ปตท. จำกัด (มหาชน)',
        sector: 'state',
        kind: 'plan',
        category: /AI Space/i.test(title) ? 'AI Infrastructure' : classify(title),
        publishedAt,
        budget: /^\d+(?:\.\d+)?$/.test(value) ? Number(value) : null,
        summary: 'ประกาศแผนของ ปตท.' + (expected ? ' คาดประกาศจัดซื้อจัดจ้าง ' + expected : '') + ' ค้นด้วยชื่อโครงการในหน้าแผนจัดซื้อของ ปตท.',
        url: pttPlan
      }]
    })
  }))
  const completed = results.filter(result => result.status === 'fulfilled')
  if (!completed.length) throw new Error('PTT procurement searches unavailable')
  return [...new Map(completed.flatMap(result => result.value).map(item => [item.id, item])).values()]
}

async function newsroom({ url, sourceId, organization, sector, pagePattern }) {
  const html = await (await request(url)).text()
  const $ = load(html)
  const candidates = new Map()
  $('a[href]').each((_, element) => {
    const href = safeUrl($(element).attr('href'), url)
    const title = clean($(element).text())
    if (!href || !pagePattern.test(new URL(href).pathname) || title.length < 28 || title.length > 330) return
    if (!ai.test(title) || !adoption.test(title) || unrelatedNews.test(title)) return
    if (!candidates.has(href)) candidates.set(href, title)
  })
  const detailed = await Promise.allSettled([...candidates].slice(0, 10).map(async ([link, fallbackTitle]) => {
    const article = load(await (await request(link)).text())
    const mainTitle = clean(article('meta[property="og:title"]').attr('content') || '')
      .replace(/\s*[-|–]\s*(?:True Blog|SCBX)\s*$/, '')
    const title = mainTitle && ai.test(mainTitle) ? mainTitle : fallbackTitle
    if (unrelatedNews.test(title)) return null
    const date = article('meta[property="article:published_time"]').attr('content') || article('time[datetime]').first().attr('datetime')
    const publishedAt = validDate(date?.slice(0, 10))
    if (!publishedAt) return null
    return {
      id: sourceId + ':' + new URL(link).pathname,
      sourceId, title, organization, sector,
      kind: 'news',
      category: classify(title),
      publishedAt,
      url: link
    }
  }))
  if (detailed.length && detailed.every(result => result.status === 'rejected')) throw new Error('News article requests failed')
  return detailed.flatMap(result => result.status === 'fulfilled' && result.value ? [result.value] : [])
}

const adapters = [
  {
    id: 'dga-procurement', name: 'DGA · จัดซื้อจัดจ้าง', url: dga + '/procurement/tender/',
    description: 'ประกาศประมูล ร่าง TOR และแผนจัดซื้อของสำนักงานพัฒนารัฐบาลดิจิทัล',
    collect: dgaContracts
  },
  {
    id: 'etda-procurement', name: 'ETDA · จัดซื้อจัดจ้าง', url: etdaTender,
    description: 'ประกาศจัดซื้อและจ้างงานเทคโนโลยีจาก สพธอ.',
    collect: etdaContracts
  },
  {
    id: 'ptt-plans', name: 'ปตท. · แผนจัดซื้อจัดจ้าง', url: pttPlan,
    description: 'แผนจัดซื้อจัดจ้างที่ลงประกาศบนระบบจัดหาของ ปตท.',
    collect: pttPlans
  },
  {
    id: 'scbx-news', name: 'SCBX · ข่าวองค์กร', url: scbxNews,
    description: 'ข่าวการลงทุนและการนำ AI ไปใช้ที่ SCBX เผยแพร่โดยตรง',
    collect: () => newsroom({ url: scbxNews, sourceId: 'scbx-news', organization: 'กลุ่มเอสซีบี เอกซ์ (SCBX)', sector: 'enterprise', pagePattern: /^\/th\/news\/[^/]+\/?$/ })
  },
  {
    id: 'true-news', name: 'True Corporation · ข่าวองค์กร', url: trueBlog,
    description: 'ข่าวการพัฒนาและใช้งาน AI จากทรู คอร์ปอเรชั่น',
    collect: () => newsroom({ url: trueBlog, sourceId: 'true-news', organization: 'ทรู คอร์ปอเรชั่น', sector: 'enterprise', pagePattern: /^\/blog\/[^/]+\/?$/ })
  }
]

export async function refreshFeed(previous) {
  const checkedAt = new Date().toISOString()
  const results = await Promise.allSettled(adapters.map(adapter => adapter.collect()))
  const items = new Map()
  const secondsAgo = Date.now() - retentionDays * 86400000
  const sources = adapters.map(({ collect: _collect, ...source }, index) => {
    const entry = results[index]
    const succeeded = entry.status === 'fulfilled'
    const old = previous.items.filter(item => item.sourceId === source.id && (item.kind !== 'news' || !unrelatedNews.test(item.title)))
    // On procurement success the current official list is authoritative, including removals.
    // Retain recent newsroom results that rotate out of the front page.
    const records = succeeded
      ? (source.id.endsWith('-news') ? [...old, ...entry.value] : entry.value)
      : old
    for (const item of records) {
      const published = Date.parse(item.publishedAt)
      if (published >= secondsAgo && published <= Date.now() + 86400000) items.set(item.id, item)
    }
    if (!succeeded) console.warn(source.id + ': ' + entry.reason?.message)
    return { ...source, state: succeeded ? 'ok' : 'failed' }
  })
  return {
    checkedAt,
    sources,
    items: [...items.values()].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
  }
}
