import { egpReferenceId, officialEgpSearchUrl } from '../src/egp-links.js'
import { searchScore } from '../src/search.js'

// Fields transcribed from the e-GP project screen dated 29 December 2569.
// The date belongs to the reference screen, not the bidding announcement.
const records = [
  {
    id: 'egp-69099554237',
    sourceId: egpReferenceId,
    projectId: '69099554237',
    title: 'ประกวดราคาจ้างพัฒนายกระดับพัฒนาศูนย์บริการประชาชน กระทรวงพาณิชย์ (MOC Service Center) ด้วยปัญญาประดิษฐ์ (Artificial Intelligence AI) ด้วยวิธีประกวดราคาอิเล็กทรอนิกส์ (e-bidding)',
    organization: 'สำนักงานปลัดกระทรวงพาณิชย์',
    sector: 'government',
    kind: 'bid',
    category: 'AI Solution',
    method: 'e-Bidding',
    documentNumbers: ['P69080018005'],
    planDate: '2026-08-17',
    verifiedAt: '2026-12-29',
    summary: 'ข้อมูลอ้างอิงจากหน้าข้อมูลโครงการของกรมบัญชีกลาง ณ 29 ธ.ค. 2569 แผนจัดซื้อเลข P69080018005 เผยแพร่ 17 ส.ค. 2569',
    url: officialEgpSearchUrl('69099554237')
  }
]

export function searchVerifiedEgp(query) {
  return records.filter(item => searchScore(item, query) > 0)
}
