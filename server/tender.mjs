export const ai = /ปัญญาประดิษฐ์|\b(?:AI|GenAI|OCR|LLM|RAG|chatbot|speech.to.text|computer vision|machine learning|data analytics|copilot)\b|แชตบอต|เเชตบอต|จดจำใบหน้า|วิเคราะห์ข้อมูลอัจฉริยะ/i
export const unrelatedContract = /ซื้อยา|ทักษะอาชีพ|สื่อการสอน|ชุดหุ่นยนต์เพื่อการเรียนรู้|พื้นฐานสู่นักพัฒนา|รถตู้|จัดนิทรรศการ|จัดกิจกรรม|จัดการศึกษาดูงาน|จัด(?:การ)?อบรม|ฝึกอบรม|จัดประชุม|จัดการประชุม|บริหารจัดการประชุม|ปรับปรุงสำนักงาน|พัฒนาทักษะ|ซ่อม|เช่า(?:สถานที่|รถ)/i
const months = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']
const longMonths = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม']

export function westernNumbers(value) {
  return value.replace(/[๐-๙]/g, digit => String('๐๑๒๓๔๕๖๗๘๙'.indexOf(digit)))
}

export function validDate(value) {
  return value && Number.isFinite(Date.parse(value)) ? value : null
}

export function thaiDate(value) {
  const normalized = westernNumbers(value)
  const match = normalized.match(/(\d{1,2})\s+([ก-๙.]+)\s+(\d{4}|\d{2})(?!\d)/)
  if (!match) return null
  const [, day, month, year] = match
  const monthIndex = Math.max(months.indexOf(month), longMonths.indexOf(month))
  if (monthIndex < 0) return null
  const yearNumber = year.length === 2 ? 2500 + Number(year) : Number(year)
  return validDate([yearNumber > 2400 ? yearNumber - 543 : yearNumber, String(monthIndex + 1).padStart(2, '0'), day.padStart(2, '0')].join('-'))
}

export function classify(title) {
  if (/chatbot|แชตบอต|สนทนา|voice bot/i.test(title)) return 'Chatbot'
  if (/ocr|document intelligence|เอกสารอัจฉริยะ/i.test(title)) return 'OCR'
  if (/face|จดจำใบหน้า|computer vision|ตรวจจับภาพ/i.test(title)) return 'Computer Vision'
  if (/data analytics|วิเคราะห์ข้อมูล|คาดการณ์|predictive|data verification/i.test(title)) return 'Data Analytics'
  if (/genai|generative|llm|copilot|ai agent|agentic|ซอฟต์แวร์ปัญญาประดิษฐ์เพื่อเพิ่มประสิทธิภาพ/i.test(title)) return 'Generative AI'
  if (/cloud|คลาวด์/i.test(title)) return 'AI Infrastructure'
  return 'AI Solution'
}

export function methodOf(label) {
  if (/e[\s-]?bidding|ประกวดราคาอิเล็กทรอนิกส์/i.test(label)) return 'e-Bidding'
  if (/เฉพาะเจาะจง/.test(label)) return 'เฉพาะเจาะจง'
  if (/คัดเลือก/.test(label)) return 'วิธีคัดเลือก'
  if (/เชิญชวน|ประกวดราคา|เสนอราคา/.test(label)) return 'Bidding'
  return null
}
