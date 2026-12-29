import { isProjectId } from './search.js'

export const officialEgp = 'https://process5.gprocurement.go.th/egp-agpc01-web/announcement'
export const egpArchiveId = 'egp-govspending'
export const egpReferenceId = 'egp-official-reference'

export function officialEgpSearchUrl(query) {
  const keyword = isProjectId(query) || query?.trim()
  return keyword ? officialEgp + '?' + new URLSearchParams({ keywordSearch: keyword, advancedSearch: 'true' }) : officialEgp
}

export function isEgpRecord(item) {
  return item.sourceId === egpArchiveId || item.sourceId === egpReferenceId
}
