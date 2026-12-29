import { isProjectId, normalizeSearch } from '../src/search.js'
import { egpArchiveId, officialEgpSearchUrl } from '../src/egp-links.js'
import { searchVerifiedEgp } from './egp-verified.mjs'
import { ai, thaiDate, classify, methodOf, unrelatedContract, validDate } from './tender.mjs'

const api = 'https://api-govspending.data.go.th/api/get/egp/'
const portal = 'https://govspending.data.go.th/search'
const resultLimit = 20
export const egpSource = {
  id: egpArchiveId,
  name: 'e-GP · Thailand Government Spending',
  description: 'ข้อมูล e-GP ที่เผยแพร่ผ่านพอร์ทัลข้อมูลการใช้จ่ายภาครัฐของ DGA รวมถึงวงเงิน ราคากลาง และผลการจัดซื้อเมื่อมีข้อมูล',
  url: portal
}

function fiscalYear() {
  const now = new Date(Date.now() + 7 * 3600 * 1000)
  return now.getUTCFullYear() + 543 + (now.getUTCMonth() >= 9 ? 1 : 0)
}

async function govRequest(path, options) {
  const response = await fetch(api + path, { ...options, signal: AbortSignal.timeout(9500) })
  if (!response.ok) throw new Error('HTTP ' + response.status)
  const result = await response.json()
  if (result?.success !== true) throw new Error('Invalid Government Spending response')
  return result.data
}

function positiveMoney(value) {
  const amount = Number(String(value ?? '').replaceAll(',', ''))
  return Number.isFinite(amount) && amount > 0 ? amount : null
}

function searchUrl(projectId, year) {
  return portal + '?' + new URLSearchParams({ project_id: projectId, year })
}

function fromRow(row) {
  const projectId = String(row?.project_id ?? '')
  const year = Number(row?.budget_year)
  const title = String(row?.project_name ?? '').replace(/\s+/g, ' ').trim()
  if (!/^\d{11}$/.test(projectId) || !Number.isInteger(year) || !title) return null
  const publishedAt = thaiDate(row.announce_date ?? '')
  const recordedAt = thaiDate(row.transaction_date ?? '')
  const method = methodOf(row.purchase_method?.name ?? '') || row.purchase_method?.name || null
  const useAi = ai.test(title)
  const status = row.project_status?.name ?? null
  const ended = /ยกเลิก|สิ้นสุด|เสร็จสิ้น|ประกาศผู้ชนะ/.test(status ?? '') || positiveMoney(row.sum_price_agree) != null
  return {
    id: 'egp-' + projectId,
    sourceId: egpSource.id,
    projectId,
    budgetYear: year,
    title,
    organization: row.dept?.name || row.dept_sub?.name || 'หน่วยงานภาครัฐ',
    province: row.province?.name || null,
    sector: /รัฐวิสาหกิจ/.test(row.org_unit?.name ?? '') ? 'state' : 'government',
    kind: 'bid',
    category: useAi ? classify(title) : 'จัดซื้อจัดจ้าง',
    method, publishedAt, recordedAt, ended,
    budget: positiveMoney(row.project_money),
    referencePrice: positiveMoney(row.price_build),
    awardPrice: positiveMoney(row.sum_price_agree),
    sourceStatus: status,
    url: searchUrl(projectId, year)
  }
}

async function queryYear({ name, projectId, year, limit = resultLimit }) {
  const body = new FormData()
  for (const [key, value] of Object.entries({ name, project_id: projectId, year, sort: 'DESC', limit, offset: 0 })) {
    if (value != null && value !== '') body.set(key, String(value))
  }
  const result = await govRequest('search', { method: 'POST', body })
  if (result == null) return []
  if (!Array.isArray(result)) throw new Error('Invalid procurement results')
  return result.map(fromRow).filter(Boolean)
}

async function sourceDate() {
  const date = await govRequest('updated_date')
  return typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? validDate(date) : null
}

function consolidate(results) {
  const completed = results.filter(result => result.status === 'fulfilled')
  if (!completed.length) {
    const reasons = [...new Set(results.map(result => result.reason?.message).filter(Boolean))]
    throw new Error('Government Spending search unavailable (' + reasons.join(', ') + ')')
  }
  const items = new Map()
  for (const item of completed.flatMap(result => result.value)) {
    if (!items.has(item.id)) items.set(item.id, item)
  }
  return { items: [...items.values()], partial: completed.length < results.length }
}

async function lookupProjectDetails(projectId, years) {
  const results = await Promise.allSettled(years.map(async year => {
    const data = await govRequest('project_detail?' + new URLSearchParams({ project_id: projectId, year }))
    const item = data?.project
    if (String(item?.project_id ?? '') !== projectId) return []
    return [fromRow({
      ...item,
      dept: { name: item.dept },
      dept_sub: { name: item.dept_sub },
      province: { name: item.province?.replace(/^จ\./, '') },
      org_unit: { name: item.org_unit },
      project_status: { name: item.status },
      purchase_method: { name: item.purchase_method }
    })].filter(Boolean)
  }))
  return consolidate(results)
}

export async function searchEgp(query) {
  const name = normalizeSearch(query)
  const projectId = isProjectId(name)
  const year = projectId ? 2500 + Number(projectId.slice(0, 2)) : fiscalYear()
  const years = projectId ? [year, year + 1] : [year, year - 1]
  const references = searchVerifiedEgp(query)
  const [results, dataUpdatedAt] = await Promise.all([
    Promise.allSettled(years.map(y => queryYear({ year: y, projectId, name: projectId ? undefined : name }))),
    sourceDate().catch(() => null)
  ])
  const hasArchive = results.some(result => result.status === 'fulfilled')
  let archive = hasArchive ? consolidate(results) : { items: [], partial: true }
  if (projectId) {
    archive.items = archive.items.filter(item => item.projectId === projectId)
    if (!archive.items.length && !references.length) {
      const detail = await lookupProjectDetails(projectId, years).catch(() => ({ items: [], partial: true }))
      archive = { items: detail.items, partial: archive.partial || detail.partial }
    }
  }

  const archiveIds = new Set(archive.items.map(item => item.projectId))
  const extra = references.filter(item => !archiveIds.has(item.projectId))
  return {
    items: [...archive.items, ...extra],
    archiveCount: archive.items.length,
    referenceCount: extra.length,
    partial: archive.partial,
    dataUpdatedAt,
    years,
    officialUrl: officialEgpSearchUrl(query)
  }
}

export async function collectEgp() {
  const year = fiscalYear()
  const jobs = [
    ...['ปัญญาประดิษฐ์', 'Generative AI', 'Chatbot', 'Computer Vision', 'OCR'].map(name => ({ name, year })),
    { name: 'ปัญญาประดิษฐ์', year: year - 1 }
  ]
  const [results, dataUpdatedAt] = await Promise.all([
    Promise.allSettled(jobs.map(job => queryYear(job))),
    sourceDate().catch(() => null)
  ])
  const outcome = consolidate(results)
  return {
    ...outcome,
    items: outcome.items.filter(item => (item.publishedAt || item.recordedAt) && ai.test(item.title) && !unrelatedContract.test(item.title)),
    dataUpdatedAt
  }
}

export async function egpDetails(projectId, year) {
  const params = new URLSearchParams({ project_id: projectId, year })
  const [data, offers] = await Promise.all([
    govRequest('project_detail?' + params),
    govRequest('contract_submit?' + params).catch(() => null)
  ])
  if (String(data?.project?.project_id ?? '') !== projectId) return null
  const contracts = Array.isArray(data.contract) ? data.contract : []
  const winners = contracts.flatMap(row => {
    const name = String(row.winner?.name || '').trim()
    return name ? [{ name, price: positiveMoney(row.price_agree), signedAt: thaiDate(row.contract_date ?? '') }] : []
  }).slice(0, 12)
  const bidRows = Array.isArray(offers) ? offers.flatMap(section => Array.isArray(section.bidders) ? section.bidders : []) : []
  const bids = [...new Map(bidRows.flatMap(row => {
    const name = String(row.bidder_name ?? '').trim()
    const price = positiveMoney(row.submit_price)
    return name && price != null ? [[name + ':' + price, { name, price }]] : []
  })).values()].sort((a, b) => a.price - b.price).slice(0, 12)
  return {
    winners, bids,
    awardPrice: positiveMoney(data.project.sum_price_agree),
    recordedAt: thaiDate(data.project.transaction_date ?? '')
  }
}

export async function handleEgpSearch(params) {
  const id = params.get('projectId')
  if (id != null) {
    const year = Number(params.get('year'))
    if (!/^\d{11}$/.test(id) || !Number.isInteger(year) || year < 2540 || year > fiscalYear() + 1) return { status: 400, data: { error: 'Invalid project identifier' } }
    const detail = await egpDetails(id, year)
    return detail ? { status: 200, data: detail } : { status: 404, data: { error: 'Project not found' } }
  }
  const query = params.get('q')?.trim()
  if (!query || query.length < 2 || query.length > 180) return { status: 400, data: { error: 'Invalid search query' } }
  return { status: 200, data: await searchEgp(query) }
}
