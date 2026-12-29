import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity, ArrowDownUp, ArrowLeft, ArrowRight, ArrowUpRight, Bell, Bookmark,
  Building2, CalendarDays, Check, ChevronDown, CircleHelp, Clock3, ExternalLink,
  Copy, FileText, Gavel, Globe2, LayoutDashboard, ListFilter, MapPin, Menu, Radar, Search,
  SlidersHorizontal, Sparkles, Target, X
} from 'lucide-react'
import initialFeed from '../public/data/feed.json'
import { ActivityPanel, EgpSearchNote, FreshnessPanel, SearchBox, SearchHero, WatchPanel } from './Discovery'
import { normalizeSearch, searchScore } from './search'
import { egpArchiveId, egpReferenceId, isEgpRecord, officialEgp, officialEgpSearchUrl } from './egp-links'

const types = {
  open: { text: 'เปิดรับข้อเสนอ', icon: Gavel, color: 'green' },
  bid: { text: 'ประกาศประมูล', icon: Gavel, color: 'green' },
  tor: { text: 'ร่าง TOR', icon: FileText, color: 'blue' },
  plan: { text: 'แผนจัดซื้อ', icon: Target, color: 'violet' },
  news: { text: 'ข่าวแผนใช้ AI', icon: Sparkles, color: 'violet' },
  closed: { text: 'สิ้นสุดแล้ว', icon: Clock3, color: 'gray' }
}

const navigation = [
  ['overview', 'ภาพรวม', LayoutDashboard],
  ['opportunities', 'ค้นหาโอกาส', Search],
  ['news', 'ข่าวและแผนลงทุน', Activity],
  ['saved', 'รายการติดตาม', Bookmark],
  ['deadlines', 'กำหนดการยื่น', CalendarDays],
  ['sources', 'แหล่งข้อมูล', Globe2]
]

const dateFormatter = new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeZone: 'Asia/Bangkok' })
const fullDateFormatter = new Intl.DateTimeFormat('th-TH', { dateStyle: 'long', timeZone: 'Asia/Bangkok' })
const dateKeyFormatter = new Intl.DateTimeFormat('en-CA', { dateStyle: 'short', timeZone: 'Asia/Bangkok' })
const timeFormatter = new Intl.DateTimeFormat('th-TH', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' })
const moneyFormatter = new Intl.NumberFormat('th-TH', { maximumFractionDigits: 2 })
const labels = { government: 'ภาครัฐ', enterprise: 'ภาคเอกชน', state: 'รัฐวิสาหกิจ' }
const stages = { review: 'กำลังพิจารณา', preparing: 'เตรียมยื่น', submitted: 'ยื่นแล้ว', paused: 'พักไว้' }
const emptyEgp = { query: '', status: 'idle', items: [], archiveCount: 0, referenceCount: 0, dataUpdatedAt: null }
const calendarDay = new Intl.DateTimeFormat('th-TH', { day: 'numeric', timeZone: 'Asia/Bangkok' })
const dateOf = item => item.publishedAt || item.recordedAt || ''
const checklistItems = ['ขอบเขตงานตรงกับโซลูชัน', 'ตรวจคุณสมบัติและผลงานอ้างอิง', 'ยืนยันเอกสารและเวลายื่น']

function formatDate(value) {
  return value ? dateFormatter.format(new Date(value)) : '—'
}

function daysUntil(value) {
  const today = dateKeyFormatter.format(new Date())
  const date = dateKeyFormatter.format(new Date(value))
  return Math.round((Date.parse(date) - Date.parse(today)) / 86400000)
}

function stateOf(item) {
  if (item.kind !== 'bid') return item.kind
  if (item.ended) return 'closed'
  if (!item.deadline) return 'bid'
  if (item.deadline.length === 10 ? daysUntil(item.deadline) < 0 : Date.parse(item.deadline) < Date.now()) return 'closed'
  return 'open'
}

function budgetLabel(value) {
  if (value == null) return 'ไม่ระบุวงเงิน'
  if (value >= 1000000) return '฿' + moneyFormatter.format(value / 1000000) + ' ล้าน'
  return '฿' + moneyFormatter.format(value)
}

function route() {
  const [page, params = ''] = window.location.hash.slice(1).split('?')
  return {
    page: navigation.some(([key]) => key === page) ? page : 'overview',
    filters: new URLSearchParams(params)
  }
}

function goto(page, params = {}) {
  const query = new URLSearchParams(Object.entries(params).filter(([, value]) => value))
  const next = '#' + page + (query.size ? '?' + query : '')
  if (window.location.hash === next) window.scrollTo({ top: 0, behavior: 'smooth' })
  else window.location.hash = next
}

function localState(key, fallback) {
  try {
    return JSON.parse(window.localStorage.getItem(key) || 'null') ?? fallback
  } catch {
    return fallback
  }
}

function Tag({ type }) {
  const { text, color } = types[type]
  return <span className={'tag ' + color}><i />{text}</span>
}

function SectionTitle({ icon: Icon, title, children }) {
  return <div className="section-title">
    {Icon && <span className="section-icon"><Icon size={18} /></span>}
    <h2>{title}</h2>
    {children}
  </div>
}

function Opportunity({ item, saved, onSave, onOpen, stage }) {
  const status = stateOf(item)
  const { icon: Icon, color } = types[status]
  return <article className="opportunity">
    <div className="op-row-top">
      <span className={'op-icon ' + color}><Icon size={19} /></span>
      <div className="op-kicker"><Tag type={status} />{item.method && <span className="method">{item.method}</span>}{isEgpRecord(item) && <span className="method egp-chip">{item.sourceId === egpReferenceId ? 'อ้างอิงจาก e-GP' : 'e-GP'}</span>}{stage && <span className="method sales-chip">{stages[stage]}</span>}</div>
      <button className={'icon-btn save-btn ' + (saved ? 'is-saved' : '')} title={saved ? 'เลิกติดตาม' : 'บันทึกเพื่อติดตาม'} aria-label={saved ? 'เลิกติดตาม' : 'บันทึกเพื่อติดตาม'} aria-pressed={saved} onClick={() => onSave(item)}><Bookmark size={18} /></button>
    </div>
    <button className="op-title" onClick={() => onOpen(item)}>{item.title}</button>
    <div className="op-org"><Building2 size={15} />{item.organization}{item.province && <span className="op-location"><MapPin size={14} />{item.province}</span>}</div>
    {(item.projectId || item.documentNumbers?.length > 0) && <div className="op-code">{item.projectId ? 'เลขโครงการ ' + item.projectId : 'เอกสาร ' + item.documentNumbers.join(' · ')}</div>}
    <div className="op-footer">
      <div className="op-facts">
        <span>{item.category}</span>
        {item.budget != null && <span>{item.budgetType === 'reference' ? 'ราคากลาง ' : ''}{budgetLabel(item.budget)}</span>}
        <span><CalendarDays size={14} />{item.deadline ? 'ปิด ' + formatDate(item.deadline) : item.publishedAt ? formatDate(item.publishedAt) : item.recordedAt ? 'บันทึก ' + formatDate(item.recordedAt) : '—'}</span>
      </div>
      <button className="details-link" onClick={() => onOpen(item)} aria-label={'ดูรายละเอียด ' + item.title}>รายละเอียด <ArrowUpRight size={15} /></button>
    </div>
  </article>
}

function EmptyState({ title, text, action }) {
  return <div className="empty-state">
    <Search size={23} />
    <h3>{title}</h3>
    <p>{text}</p>
    {action}
  </div>
}

function DeadlinePanel({ upcoming, onOpen }) {
  return <section className="panel deadline-panel">
    <SectionTitle icon={Clock3} title="ใกล้ปิดรับ">
      <button className="plain-link" onClick={() => goto('deadlines')}>ดูปฏิทิน <ArrowUpRight size={14} /></button>
    </SectionTitle>
    {upcoming.length ? upcoming.slice(0, 3).map(item => {
      const days = daysUntil(item.deadline)
      return <button className="deadline-row" key={item.id} onClick={() => onOpen(item)}>
        <span className="countdown"><strong>{days}</strong><small>วัน</small></span>
        <span><strong>{item.title}</strong><small>{item.organization}</small></span>
        <ChevronDown className="point-right" size={16} />
      </button>
    }) : <div className="compact-empty"><CalendarDays size={17} />ยังไม่พบงานที่ยืนยันวันปิดรับใน 14 วันข้างหน้า</div>}
  </section>
}

function saveCalendar(item) {
  const date = item.deadline.slice(0, 10).replace(/-/g, '')
  const escape = value => value.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[;,]/g, '\\$&')
  const stamp = value => new Date(value).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
  const start = item.deadline.length === 10 ? 'DTSTART;VALUE=DATE:' + date : 'DTSTART:' + stamp(item.deadline)
  const contents = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AI Bid Radar//TH', 'BEGIN:VEVENT',
    'UID:' + item.id + '@ai-bid-radar', 'DTSTAMP:' + stamp(Date.now()), start,
    'SUMMARY:' + escape('ครบกำหนดยื่น ' + item.title), 'URL:' + item.url, 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n')
  const url = URL.createObjectURL(new Blob([contents], { type: 'text/calendar;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'ai-bid-deadline.ics'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function Detail({ item, tracking, onClose, onSave, onTracking }) {
  const [egpDetail, setEgpDetail] = useState({ state: 'idle' })
  const [copyFeedback, setCopyFeedback] = useState('')
  const saved = Boolean(tracking)
  const isArchive = item.sourceId === egpArchiveId
  const isEgp = isEgpRecord(item)
  const documents = [item.projectId, ...(item.documentNumbers || [])].filter(Boolean)
  const evidence = egpDetail.data
  const estimated = item.referencePrice ?? (item.budgetType === 'reference' ? item.budget : null)
  const timeline = [
    ['เผยแพร่แผนจัดซื้อ', item.planDate],
    [item.kind === 'tor' ? 'เผยแพร่ร่าง TOR' : item.kind === 'plan' ? 'เผยแพร่แผนจัดซื้อ' : 'เผยแพร่ประกาศ', item.publishedAt],
    ['กำหนดยื่นข้อเสนอ', item.deadline],
    ['บันทึกผลในระบบ', evidence?.recordedAt || item.recordedAt],
    ...[...new Set((evidence?.winners || []).map(winner => winner.signedAt).filter(Boolean))].map(date => ['ลงนามสัญญา', date])
  ].filter(([, date]) => date).sort((a, b) => a[1].localeCompare(b[1]))
  const ref = useRef(null)
  useEffect(() => {
    ref.current.showModal()
  }, [])
  useEffect(() => {
    if (!isArchive || !item.projectId || !item.budgetYear) return
    const abort = new AbortController()
    setEgpDetail({ state: 'loading' })
    const query = new URLSearchParams({ projectId: item.projectId, year: item.budgetYear })
    fetch('/api/egp?' + query, { signal: abort.signal })
      .then(response => {
        if (!response.ok) throw new Error('Unavailable')
        return response.json()
      })
      .then(data => setEgpDetail({ state: 'ok', data }))
      .catch(() => { if (!abort.signal.aborted) setEgpDetail({ state: 'unavailable' }) })
    return () => abort.abort()
  }, [isArchive, item.projectId, item.budgetYear])
  return <dialog ref={ref} className="detail-dialog" onCancel={onClose} onClick={event => {
    if (event.target === event.currentTarget) onClose()
  }}>
    <div className="detail-body">
      <div className="detail-top"><Tag type={stateOf(item)} /><button className="icon-btn" aria-label="ปิดรายละเอียด" onClick={onClose}><X size={22} /></button></div>
      <h2>{item.title}</h2>
      <p className="op-org"><Building2 size={18} />{item.organization}</p>
      {documents.length > 0 && <div className="document-ids"><FileText size={16} /><span>{item.projectId ? 'เลขโครงการ ' : 'เลขที่เอกสาร '}{documents.join(' · ')}</span>{copyFeedback && <small role="status" className="copy-feedback">{copyFeedback}</small>}<button className="icon-btn" aria-label="คัดลอกเลขอ้างอิง" title="คัดลอกเลขอ้างอิง" onClick={async () => {
        try {
          await navigator.clipboard.writeText(documents[0])
          setCopyFeedback('คัดลอกแล้ว')
        } catch {
          setCopyFeedback('คัดลอกไม่สำเร็จ')
        }
      }}><Copy size={15}/></button></div>}
      <div className="detail-facts">
        <div><span>หมวดโซลูชัน</span><strong>{item.category}</strong></div>
        <div><span>{item.budgetType === 'reference' ? 'ราคากลาง' : 'วงเงิน'}</span><strong>{budgetLabel(item.budget)}</strong></div>
        <div><span>{item.publishedAt ? 'วันที่ประกาศ' : item.verifiedAt ? 'วันที่ข้อมูลอ้างอิง' : 'วันที่บันทึกข้อมูล'}</span><strong>{formatDate(item.publishedAt || item.recordedAt || item.verifiedAt)}</strong></div>
        <div><span>กำหนดปิดรับ</span><strong>{item.deadline ? formatDate(item.deadline) + (item.deadline.length > 10 ? ' ' + timeFormatter.format(new Date(item.deadline)) + ' น.' : '') : 'ตรวจสอบจากต้นทาง'}</strong></div>
      </div>
      {item.summary && <p className="detail-summary">{item.summary}</p>}
      {isArchive && <section className="award-info">
        <h3>ราคากลางและผลจัดซื้อ</h3>
        <div className="award-prices">
          <div><span>ราคากลาง</span><strong>{budgetLabel(estimated)}</strong></div>
          <div><span>ราคาที่ตกลง</span><strong>{budgetLabel(evidence?.awardPrice ?? item.awardPrice)}</strong></div>
        </div>
        {egpDetail.state === 'loading' && <p role="status">กำลังอ่านรายละเอียดจาก Government Spending</p>}
        {egpDetail.state === 'unavailable' && <p>โหลดรายละเอียดไม่ได้ในรอบนี้ เปิดรายการต้นทางเพื่อตรวจสอบได้</p>}
        {evidence?.winners?.length > 0 && <div className="bid-list"><strong>ผู้ได้รับสัญญา</strong>{evidence.winners.map((winner, index) => <div key={winner.name + index}><span>{winner.name}</span><b>{budgetLabel(winner.price)}</b></div>)}</div>}
        {evidence?.bids?.length > 0 && <details className="bid-list"><summary>ผู้เสนอราคา ({evidence.bids.length})</summary>{evidence.bids.map(({ name, price }) => <div key={name + price}><span>{name}</span><b>{budgetLabel(price)}</b></div>)}</details>}
      </section>}
      {(timeline.length > 1 || item.planDate) && <>
        <h3>ลำดับเหตุการณ์ที่พบ</h3>
        <ol className="project-timeline">{timeline.map(([label, date]) => <li key={label + date}><time dateTime={date}>{formatDate(date)}</time>{label}</li>)}</ol>
      </>}
      <h3>ขั้นตอนถัดไป</h3>
      <p>{stateOf(item) === 'closed' ? 'ตรวจประกาศเดิมเพื่อดูขอบเขตงานและติดตามโครงการที่เกี่ยวข้อง' : item.kind === 'bid' ? 'เปิดประกาศฉบับจริงเพื่อตรวจคุณสมบัติ เงื่อนไข และกำหนดยื่นข้อเสนอ' : item.kind === 'tor' ? 'อ่านร่าง TOR และตรวจช่วงรับฟังความคิดเห็นจากหน่วยงาน' : 'ติดตามประกาศฉบับถัดไปและตรวจขอบเขตโครงการจากหน่วยงาน'}</p>
      {saved && <div className="tracking-detail">
        <label className="note-label">สถานะการขาย<select value={tracking.stage || 'review'} onChange={event => onTracking({ stage: event.target.value })}>{Object.entries(stages).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        {['bid', 'tor'].includes(item.kind) && <fieldset className="tor-checklist"><legend>เช็กลิสต์ก่อนยื่น</legend>{checklistItems.map((label, index) => <label key={label}>
          <input type="checkbox" checked={Boolean(tracking.checklist?.[index])} onChange={event => onTracking({ checklist: { ...tracking.checklist, [index]: event.target.checked } })} />{label}
        </label>)}</fieldset>}
        <label className="note-label">บันทึกสำหรับติดตาม<textarea rows={3} value={tracking.notes || ''} onChange={event => onTracking({ notes: event.target.value })} placeholder="เช่น เตรียมทีมเทคนิคและตรวจคุณสมบัติผู้ยื่น" /></label>
      </div>}
      <div className="detail-actions">
        <a className="button dark" href={isEgp ? officialEgpSearchUrl(item.projectId) : item.url} target="_blank" rel="noopener noreferrer">{isEgp ? 'เปิดใน e-GP ทางการ' : 'เปิดประกาศต้นทาง'} <ExternalLink size={16} /></a>
        {isArchive && <a className="button secondary" href={item.url} target="_blank" rel="noopener noreferrer">ข้อมูล Government Spending <ExternalLink size={15} /></a>}
        <button className="button secondary" onClick={() => onSave(item)}>{saved ? <Check size={16} /> : <Bookmark size={16} />}{saved ? 'ติดตามแล้ว' : 'บันทึก'}</button>
        {item.deadline && stateOf(item) === 'open' && <button className="button secondary" onClick={() => saveCalendar(item)}><CalendarDays size={16} />เพิ่มลงปฏิทิน</button>}
      </div>
    </div>
  </dialog>
}

export default function App() {
  const [current, setCurrent] = useState(route)
  const [feed, setFeed] = useState(initialFeed)
  const [saved, setSaved] = useState(() => localState('ai-bid-radar:saved', {}))
  const [query, setQuery] = useState(() => current.filters.get('q') || '')
  const [active, setActive] = useState(null)
  const [menu, setMenu] = useState(false)
  const [bell, setBell] = useState(false)
  const [toast, setToast] = useState('')
  const [limit, setLimit] = useState(9)
  const [extraFilters, setExtraFilters] = useState(false)
  const [watchQueries, setWatchQueries] = useState(() => localState('ai-bid-radar:watches', []))
  const [stageFilter, setStageFilter] = useState('')
  const [egp, setEgp] = useState(emptyEgp)
  const [syncing, setSyncing] = useState(false)
  const [syncFailed, setSyncFailed] = useState(false)
  const syncNow = useRef(null)
  const { page, filters } = current
  const filterRecord = Object.fromEntries(filters)
  const items = feed.items
  const submittedQuery = filters.get('q') || ''
  const remoteQuery = page === 'opportunities' && filters.get('source') !== 'radar' && submittedQuery.trim().length >= 2 ? submittedQuery.trim() : ''
  const activeEgp = remoteQuery && egp.query === remoteQuery ? egp : {
    ...emptyEgp, status: remoteQuery ? 'loading' : 'idle'
  }
  const byId = useMemo(() => new Map(items.map(item => [item.id, item])), [items])

  useEffect(() => {
    const receiveRoute = () => {
      const next = route()
      setCurrent(next)
      setQuery(next.filters.get('q') || '')
      setMenu(false)
      setBell(false)
      setLimit(9)
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
    window.addEventListener('hashchange', receiveRoute)
    return () => window.removeEventListener('hashchange', receiveRoute)
  }, [])

  useEffect(() => {
    let pending
    let lastAttempt = 0
    const sync = ({ force = false } = {}) => {
      if (pending || (!force && (document.hidden || Date.now() - lastAttempt < 10000))) return
      lastAttempt = Date.now()
      const controller = new AbortController()
      pending = controller
      setSyncing(true)
      fetch('/api/feed' + (force ? '?manual=1' : ''), { signal: controller.signal })
        .then(response => {
          if (!response.ok) throw new Error('Feed unavailable')
          return response.json()
        })
        .then(data => {
          if (!Array.isArray(data?.items) || !Array.isArray(data?.sources)) throw new Error('Invalid feed')
          setFeed(previous => previous.checkedAt > data.checkedAt ? previous : data)
          setSyncFailed(false)
        })
        .catch(() => { if (!controller.signal.aborted) setSyncFailed(true) })
        .finally(() => {
          pending = undefined
          if (!controller.signal.aborted) setSyncing(false)
        })
    }
    syncNow.current = () => sync({ force: true })
    const onReturn = () => { if (!document.hidden) sync() }
    sync()
    const timer = setInterval(onReturn, 180000)
    document.addEventListener('visibilitychange', onReturn)
    return () => {
      pending?.abort()
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onReturn)
      syncNow.current = null
    }
  }, [])

  useEffect(() => {
    if (!remoteQuery) return
    const controller = new AbortController()
    setEgp({ ...emptyEgp, query: remoteQuery, status: 'loading' })
    fetch('/api/egp?' + new URLSearchParams({ q: remoteQuery }), { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error('Unavailable')
        return response.json()
      })
      .then(data => {
        if (!Array.isArray(data?.items)) throw new Error('Invalid results')
        setEgp({ ...data, query: remoteQuery, status: data.partial ? 'partial' : 'ok' })
      })
      .catch(() => {
        if (!controller.signal.aborted) setEgp({ ...emptyEgp, query: remoteQuery, status: 'failed' })
      })
    return () => controller.abort()
  }, [remoteQuery])

  useEffect(() => {
    try { window.localStorage.setItem('ai-bid-radar:watches', JSON.stringify(watchQueries)) } catch {}
  }, [watchQueries])

  useEffect(() => {
    try { window.localStorage.setItem('ai-bid-radar:saved', JSON.stringify(saved)) } catch {}
  }, [saved])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(''), 2400)
    return () => clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    if (!bell && !menu) return
    const dismiss = event => {
      if (event.key === 'Escape') {
        setBell(false)
        setMenu(false)
      }
    }
    document.addEventListener('keydown', dismiss)
    return () => document.removeEventListener('keydown', dismiss)
  }, [bell, menu])

  function toggleSave(item) {
    if (saved[item.id]) {
      setSaved(previous => {
        const next = { ...previous }
        delete next[item.id]
        return next
      })
      setToast('นำออกจากรายการติดตามแล้ว')
    } else {
      setSaved(previous => ({ ...previous, [item.id]: { item, notes: '', stage: 'review' } }))
      setToast('บันทึกในรายการติดตามแล้ว')
    }
  }

  function updateFilters(next) {
    goto(page === 'overview' ? 'opportunities' : page, { ...filterRecord, ...next })
  }

  const upcoming = items.filter(item => stateOf(item) === 'open').sort((a, b) => a.deadline.localeCompare(b.deadline))
  const soon = upcoming.filter(item => daysUntil(item.deadline) <= 14)
  const newItems = items.filter(item => item.publishedAt && daysUntil(item.publishedAt) >= -7)
  const leadItems = items.filter(item => ['news', 'plan'].includes(item.kind))
  const stats = [
    { icon: Gavel, color: 'green', label: 'เปิดรับข้อเสนอ', num: upcoming.length, sub: 'ยืนยันกำหนดยื่นแล้ว', action: () => goto('opportunities', { type: 'open' }) },
    { icon: FileText, color: 'blue', label: 'ร่าง TOR', num: items.filter(item => item.kind === 'tor').length, sub: 'ติดตามขอบเขตงาน', action: () => goto('opportunities', { type: 'tor' }) },
    { icon: Target, color: 'violet', label: 'ข่าวและแผนลงทุน', num: leadItems.length, sub: 'โอกาสเข้าหาลูกค้าล่วงหน้า', action: () => goto('news') },
    { icon: Bookmark, color: 'gold', label: 'รายการติดตาม', num: Object.keys(saved).length, sub: 'โครงการที่คุณบันทึก', action: () => goto('saved') }
  ]

  const card = item => <Opportunity key={item.id} item={item} saved={Boolean(saved[item.id])} onSave={toggleSave} onOpen={setActive} stage={page === 'saved' ? saved[item.id]?.stage || 'review' : undefined} />
  const egpItems = activeEgp.items
  const egpIds = new Set(egpItems.map(item => item.id))
  const pool = page === 'news' ? leadItems : [...new Map([...items, ...egpItems].map(item => [item.id, item])).values()]
  const matchingItems = pool.map(item => ({
    item,
    score: searchScore(item, submittedQuery) || (egpIds.has(item.id) ? 20 : 0)
  })).filter(({ item, score }) => {
    const type = filters.get('type')
    const scope = filters.get('source')
    const age = filters.get('age')
    const itemDay = item.publishedAt ? dateKeyFormatter.format(new Date(item.publishedAt)) : null
    return score > 0 &&
      (!type || (type === 'bid' ? item.kind === 'bid' : stateOf(item) === type)) &&
      (!filters.get('sector') || item.sector === filters.get('sector')) &&
      (!filters.get('category') || item.category === filters.get('category')) &&
      (!filters.get('method') || item.method === filters.get('method')) &&
      (!filters.get('province') || item.province === filters.get('province')) &&
      (!filters.get('day') || itemDay === filters.get('day')) &&
      (!age || (item.publishedAt && daysUntil(item.publishedAt) >= 1 - Number(age))) &&
      (!filters.get('min') || item.budget >= Number(filters.get('min'))) &&
      (scope !== 'egp' || isEgpRecord(item)) &&
      (scope !== 'radar' || !isEgpRecord(item))
  }).sort((a, b) => {
    if (filters.get('sort') === 'deadline') {
      const first = stateOf(a.item) === 'open' ? a.item.deadline : '9999'
      const second = stateOf(b.item) === 'open' ? b.item.deadline : '9999'
      const difference = first.localeCompare(second)
      if (difference) return difference
    }
    if (filters.get('sort') === 'budget') {
      const difference = (b.item.budget ?? -1) - (a.item.budget ?? -1)
      if (difference) return difference
    }
    if (submittedQuery && !filters.get('sort') && a.score !== b.score) return b.score - a.score
    return dateOf(b.item).localeCompare(dateOf(a.item))
  }).map(({ item }) => item)
  const categories = [...new Set(pool.map(item => item.category))].sort()
  const provinces = [...new Set(pool.map(item => item.province).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'th'))
  const checkedSources = feed.sources.filter(source => source.state !== 'failed')
  const currentTitle = navigation.find(([key]) => key === page)[1]
  const working = Boolean(feed.checkedAt && daysUntil(feed.checkedAt) >= -1 && checkedSources.length > 0 && !syncFailed)
  const sourceEgpDate = feed.sources.find(source => source.id === egpArchiveId)?.dataUpdatedAt
  const updatedText = feed.checkedAt ? formatDate(feed.checkedAt) + ' · ' + timeFormatter.format(new Date(feed.checkedAt)) + ' น.' : ''
  const activityDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(Date.now() - (6 - index) * 86400000)
    const key = dateKeyFormatter.format(date)
    return {
      date: key,
      label: calendarDay.format(date),
      full: fullDateFormatter.format(date),
      count: items.filter(item => item.publishedAt && dateKeyFormatter.format(new Date(item.publishedAt)) === key).length
    }
  })
  const watches = watchQueries.map(query => ({ query, count: newItems.filter(item => searchScore(item, query) > 0).length }))
  const matchNotice = newItems.filter(item => watchQueries.some(query => searchScore(item, query) > 0))
  const savedItems = Object.values(saved).filter(entry => !stageFilter || (entry.stage || 'review') === stageFilter)
  const officialSearchHref = officialEgpSearchUrl(submittedQuery)
  const preferredScope = filters.get('source') || ''
  const watched = watchQueries.some(value => normalizeSearch(value) === normalizeSearch(submittedQuery))
  const searchFromHero = value => {
    const text = value.trim()
    if (page === 'overview') goto('opportunities', { q: text })
    else updateFilters({ q: text, day: '' })
  }

  function toggleWatch() {
    if (!submittedQuery.trim()) return
    if (watched) {
      setWatchQueries(previous => previous.filter(value => normalizeSearch(value) !== normalizeSearch(submittedQuery)))
      setToast('นำคำค้นออกจากรายการติดตามแล้ว')
    } else if (watchQueries.length < 12) {
      setWatchQueries(previous => [...previous, submittedQuery])
      setToast('ติดตามคำค้นนี้แล้ว')
    } else {
      setToast('ติดตามได้สูงสุด 12 คำค้น')
    }
  }

  const insightPanels = <>
    <FreshnessPanel date={updatedText} egpDate={sourceEgpDate && formatDate(sourceEgpDate)} known={checkedSources.length} total={feed.sources.length} loading={syncing} failed={syncFailed} onRefresh={() => syncNow.current?.()} onSources={() => goto('sources')} />
    <DeadlinePanel upcoming={soon} onOpen={setActive} />
    <ActivityPanel days={activityDays} onDay={day => goto('opportunities', { day })} />
    <WatchPanel watches={watches} onOpen={value => goto('opportunities', { q: value })} onRemove={value => setWatchQueries(previous => previous.filter(query => query !== value))} />
  </>

  return <div className="shell">
    {menu && <button className="scrim" onClick={() => setMenu(false)} aria-label="ปิดเมนู" />}
    <aside className={'sidebar ' + (menu ? 'mobile-open' : '')}>
      <a className="brand" href="#overview">
        <span className="brand-mark"><Radar size={24} /></span>
        <span><strong>AI Bid Radar</strong><small>AI OPPORTUNITIES · THAILAND</small></span>
      </a>
      <nav aria-label="เมนูหลัก">
        <div className="nav-label">โอกาสทางธุรกิจ</div>
        {navigation.slice(0, 3).map(([key, label, Icon]) => <a key={key} className={page === key ? 'selected' : ''} aria-current={page === key ? 'page' : undefined} href={'#' + key}><Icon size={19} />{label}{page === key && <i />}</a>)}
        <div className="nav-label second-label">งานของฉัน</div>
        {navigation.slice(3, 5).map(([key, label, Icon]) => <a key={key} className={page === key ? 'selected' : ''} aria-current={page === key ? 'page' : undefined} href={'#' + key}><Icon size={19} />{label}{key === 'saved' && Object.keys(saved).length > 0 && <span className="nav-count">{Object.keys(saved).length}</span>}</a>)}
      </nav>
      <div className="sidebar-bottom">
        <a className={'nav-source ' + (page === 'sources' ? 'selected' : '')} href="#sources" aria-current={page === 'sources' ? 'page' : undefined}><Globe2 size={19} />แหล่งข้อมูล <ArrowUpRight size={14} /></a>
        <button className="sync-card" onClick={() => goto('sources')}>
          <span className={'status-pulse ' + (!working ? 'muted' : '')} />
          <span><strong>อัปเดตข้อมูลรายวัน</strong><small>{feed.checkedAt ? 'ตรวจล่าสุด ' + formatDate(feed.checkedAt) : 'รอตรวจแหล่งข้อมูล'}</small></span>
          <ChevronDown className="point-right" size={14} />
        </button>
      </div>
    </aside>
    <div className="workspace-main">
      <header className="topbar">
        <div className="breadcrumb">
          <button className="icon-btn mobile-menu" onClick={() => setMenu(!menu)} aria-label="เปิดเมนู" aria-expanded={menu}><Menu size={22} /></button>
          <LayoutDashboard className="desktop-crumb" size={16} /><span className="slash">/</span><strong>{currentTitle}</strong>
        </div>
        <div className="top-actions">
          <span className="top-live"><i className={working ? 'live' : ''} />{syncing ? 'กำลังตรวจข้อมูล' : 'อัปเดตต่อเนื่อง'}</span>
          <span className="today"><CalendarDays size={16} />{fullDateFormatter.format(new Date())}</span>
          <div className="bell-wrap">
            <button className="icon-btn bell" aria-label="กำหนดการและคำค้นที่ติดตาม" aria-expanded={bell} onClick={() => setBell(!bell)}><Bell size={19} />{(soon.length > 0 || matchNotice.length > 0) && <i />}</button>
            {bell && <div className="bell-popover">
              <DeadlinePanel upcoming={soon} onOpen={item => { setBell(false); setActive(item) }} />
              {matchNotice.length > 0 && <section className="panel bell-watches"><h2>ใหม่ตามคำค้นที่ติดตาม</h2>{matchNotice.slice(0, 4).map(item => <button key={item.id} onClick={() => { setBell(false); setActive(item) }}>{item.title}<ArrowUpRight size={15}/></button>)}</section>}
            </div>}
          </div>
          <span className="jts-mark" aria-label="JTS">JTS</span>
        </div>
      </header>

      <main className="content">
        {page === 'overview' && <>
          <SearchHero home query={query} onChange={setQuery} onSearch={searchFromHero} live={working} />
          <section className="stats-grid" aria-label="สรุปจำนวนโครงการ">
            {stats.map(({ icon: Icon, color, label, num, sub, action }) => <button className="stat-card" key={label} onClick={action}>
              <span className={'stat-icon ' + color}><Icon size={19} /></span>
              <ArrowUpRight className="stat-arrow" size={17} />
              <strong className="stat-num">{num}</strong>
              <span className="stat-label">{label}</span>
              <span className="stat-sub">{sub}</span>
            </button>)}
          </section>
          <div className="dashboard">
            <section className="latest">
              <SectionTitle icon={Sparkles} title="โอกาสล่าสุด"><button className="plain-link" onClick={() => goto('opportunities')}>ดูทั้งหมด <ArrowRight size={16} /></button></SectionTitle>
              <p className="section-sub">{newItems.length ? newItems.length + ' รายการประกาศในช่วง 7 วันที่ผ่านมา' : 'ประกาศและสัญญาณโครงการจากแหล่งต้นทาง'}</p>
              <div className="cards">{items.length ? items.slice(0, 5).map(card) : <EmptyState title="ยังไม่พบโอกาสที่ตรงเงื่อนไข" text="เปิดแหล่งข้อมูลเพื่อดูสถานะการตรวจประกาศ" action={<button className="plain-link" onClick={() => goto('sources')}>ดูแหล่งข้อมูล <ArrowRight size={16} /></button>} />}</div>
            </section>
            <aside className="dashboard-aside">{insightPanels}</aside>
          </div>
        </>}

        {(page === 'opportunities' || page === 'news') && <>
          {page === 'opportunities' ? <SearchHero query={query} onChange={setQuery} onSearch={searchFromHero} live={working} /> : <>
            <div className="page-heading"><div><h1>ข่าวและแผนลงทุน</h1><p>ติดตามองค์กรที่ประกาศแผนจัดซื้อหรือนำ AI มาใช้งาน</p></div></div>
            <SearchBox value={query} onChange={setQuery} onSubmit={() => updateFilters({ q: query.trim() })} />
          </>}
          {page === 'opportunities' && <section className="stats-grid discovery-stats" aria-label="สรุปจำนวนโครงการ">
            {stats.map(({ icon: Icon, color, label, num, sub, action }) => <button className="stat-card" key={label} onClick={action}>
              <span className={'stat-icon ' + color}><Icon size={19} /></span>
              <span className="stat-label">{label}</span>
              <strong className="stat-num">{num}</strong>
              <span className="stat-sub">{sub}</span>
              <ArrowUpRight className="stat-arrow" size={17} />
            </button>)}
          </section>}
          <div className={'results-layout ' + (page === 'news' ? 'wide-results' : '')}>
            <section className="results-main">
              <div className="section-title results-header">
                <span className="section-icon"><ListFilter size={19} /></span>
                <h2>{page === 'news' ? 'ข่าวและแผนที่พบ' : 'ผลการค้นหาโครงการ'}</h2>
                {page === 'opportunities' && <a className="plain-link official-link" href={officialSearchHref} target="_blank" rel="noopener noreferrer">ไปยัง e-GP <ExternalLink size={14}/></a>}
              </div>
              {page === 'opportunities' && <div className="scope-picker" aria-label="แหล่งที่ต้องการค้นหา">
                {[['', 'ทุกแหล่ง'], ['egp', 'ข้อมูล e-GP'], ['radar', 'แหล่งอื่น']].map(([value, label]) => <button key={label} type="button"
                  className={preferredScope === value ? 'chosen' : ''} aria-pressed={preferredScope === value} onClick={() => updateFilters({ source: value })}>{label}</button>)}
              </div>}
              <div className="filter-box">
                <div className="filter-row">
                  <div className="tabs" aria-label="ประเภทโครงการ">
                    {(page === 'news' ? [['', 'ทั้งหมด'], ['plan', 'แผนจัดซื้อ'], ['news', 'ข่าวแผนใช้ AI']] : [['', 'ทั้งหมด'], ['open', 'เปิดรับข้อเสนอ'], ['bid', 'ประกาศประมูล'], ['tor', 'ร่าง TOR'], ['plan', 'แผนจัดซื้อ'], ['news', 'ข่าวแผนใช้ AI']]).map(([type, label]) => (
                      <button key={label} className={(filters.get('type') || '') === type ? 'chosen' : ''} aria-pressed={(filters.get('type') || '') === type} onClick={() => updateFilters({ type })}>{label}</button>
                    ))}
                  </div>
                  <div className="filter-buttons">
                    <button className="button secondary" onClick={() => setExtraFilters(!extraFilters)} aria-expanded={extraFilters}><SlidersHorizontal size={16} /> ตัวกรอง</button>
                    <label className="sort"><ArrowDownUp size={15} /><select aria-label="เรียงผลการค้นหา" value={filters.get('sort') || ''} onChange={event => updateFilters({ sort: event.target.value })}><option value="">{submittedQuery ? 'เกี่ยวข้อง' : 'ล่าสุด'}</option>{submittedQuery && <option value="new">ล่าสุด</option>}<option value="deadline">ใกล้ปิดรับ</option><option value="budget">วงเงินสูงสุด</option></select></label>
                  </div>
                </div>
                {extraFilters && <div className="extra-filters">
                  <label>ภาคส่วน<select aria-label="ภาคส่วน" value={filters.get('sector') || ''} onChange={event => updateFilters({ sector: event.target.value })}><option value="">ทุกภาคส่วน</option>{Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
                  <label>โซลูชัน<select aria-label="โซลูชัน" value={filters.get('category') || ''} onChange={event => updateFilters({ category: event.target.value })}><option value="">ทุกโซลูชัน</option>{categories.map(category => <option key={category}>{category}</option>)}</select></label>
                  <label>วิธีจัดซื้อ<select aria-label="วิธีจัดซื้อ" value={filters.get('method') || ''} onChange={event => updateFilters({ method: event.target.value })}><option value="">ทุกวิธี</option>{['e-Bidding', 'Bidding', 'วิธีคัดเลือก', 'เฉพาะเจาะจง'].map(method => <option key={method}>{method}</option>)}</select></label>
                  <label>จังหวัด<select aria-label="จังหวัด" value={filters.get('province') || ''} onChange={event => updateFilters({ province: event.target.value })}><option value="">ทุกพื้นที่</option>{provinces.map(province => <option key={province}>{province}</option>)}</select></label>
                  <label>วงเงินขั้นต่ำ<select aria-label="วงเงินขั้นต่ำ" value={filters.get('min') || ''} onChange={event => updateFilters({ min: event.target.value })}><option value="">ทุกวงเงิน</option><option value="1000000">1 ล้านบาท</option><option value="5000000">5 ล้านบาท</option><option value="10000000">10 ล้านบาท</option><option value="50000000">50 ล้านบาท</option></select></label>
                  <label>วันที่ประกาศ<select aria-label="วันที่ประกาศ" value={filters.get('age') || ''} onChange={event => updateFilters({ age: event.target.value, day: '' })}><option value="">ทุกช่วง</option><option value="1">วันนี้</option><option value="7">7 วันล่าสุด</option><option value="30">30 วันล่าสุด</option></select></label>
                </div>}
              </div>
              {page === 'opportunities' && <EgpSearchNote query={remoteQuery} count={activeEgp.archiveCount} referenceCount={activeEgp.referenceCount} status={activeEgp.status} date={(activeEgp.dataUpdatedAt || sourceEgpDate) && formatDate(activeEgp.dataUpdatedAt || sourceEgpDate)} href={officialSearchHref} />}
              <div className="results-label">
                <strong>พบ {matchingItems.length} รายการ{submittedQuery && ' สำหรับ “' + submittedQuery + '”'}{filters.get('day') && ' · ' + formatDate(filters.get('day'))}</strong>
                <div className="results-actions">
                  {submittedQuery && <button className="plain-link" aria-pressed={watched} onClick={toggleWatch}><Bookmark size={15} fill={watched ? 'currentColor' : 'none'} />{watched ? 'ติดตามแล้ว' : 'ติดตามคำค้น'}</button>}
                  {filters.size > 0 && <button className="plain-link" onClick={() => goto(page)}>ล้างตัวกรอง <X size={15} /></button>}
                </div>
              </div>
              {matchingItems.length ? <div className={page === 'opportunities' ? 'cards opportunity-results' : 'result-grid'}>{matchingItems.slice(0, limit).map(card)}</div> : activeEgp.status === 'loading' ? <div className="empty-state"><p>กำลังค้นข้อมูลจาก Government Spending</p></div> : <EmptyState title={remoteQuery ? 'ยังไม่พบในผลค้นหาของเรดาร์' : 'ไม่พบรายการที่ตรงคำค้น'} text={remoteQuery ? 'ค้นคำเดิมใน e-GP ทางการเพื่อตรวจประกาศและสถานะล่าสุด' : 'ลองใช้คำสั้นลง ค้นด้วยเลขโครงการ หรือลดตัวกรองบางรายการ'} action={remoteQuery ? <a className="button dark" href={officialSearchHref} target="_blank" rel="noopener noreferrer">ค้นคำเดิมใน e-GP <ExternalLink size={16} /></a> : <button className="button secondary" onClick={() => goto(page)}>ดูรายการทั้งหมด</button>} />}
              {matchingItems.length > limit && <button className="button secondary load-more" onClick={() => setLimit(limit + 9)}>แสดงเพิ่มเติม <ChevronDown size={16} /></button>}
            </section>
            {page === 'opportunities' && <aside className="dashboard-aside">{insightPanels}</aside>}
          </div>
        </>}

        {page === 'saved' && <>
          <div className="page-heading"><div><h1>รายการติดตาม</h1><p>โครงการและโน้ตที่คุณบันทึกในเบราว์เซอร์นี้</p></div></div>
          {Object.keys(saved).length > 0 && <div className="tabs saved-tabs" aria-label="สถานะการขาย">{[['', 'ทั้งหมด'], ...Object.entries(stages)].map(([key, label]) => <button key={label} className={stageFilter === key ? 'chosen' : ''} aria-pressed={stageFilter === key} onClick={() => setStageFilter(key)}>{label}</button>)}</div>}
          {savedItems.length ? <div className="result-grid">{savedItems.map(({ item }) => card(byId.get(item.id) || item))}</div> : <EmptyState title={stageFilter ? 'ยังไม่มีโครงการในสถานะนี้' : 'ยังไม่มีรายการติดตาม'} text="กดไอคอนบุ๊กมาร์กบนโครงการเพื่อรวมงานที่ต้องติดตามไว้ที่นี่" action={<button className="button dark" onClick={() => goto('opportunities')}>ค้นหาโครงการ <ArrowRight size={16} /></button>} />}
        </>}

        {page === 'deadlines' && <>
          <div className="page-heading"><div><h1>กำหนดการยื่น</h1><p>งานเปิดรับข้อเสนอที่พบวันปิดรับจากประกาศต้นทาง เรียงตามวันปิดรับ</p></div></div>
          {upcoming.length ? <div className="result-grid">{upcoming.map(card)}</div> : <EmptyState title="ยังไม่พบกำหนดการยื่นที่ยืนยันได้" text="บางประกาศระบุวันปิดรับในเอกสารแนบ เปิดต้นทางเพื่อตรวจสอบก่อนวางแผนยื่น" action={<button className="button secondary" onClick={() => goto('opportunities', { type: 'bid' })}>ดูประกาศประมูล <ArrowRight size={16} /></button>} />}
        </>}

        {page === 'sources' && <>
          <div className="page-heading"><div><h1>แหล่งข้อมูล</h1><p>{feed.checkedAt ? 'ตรวจรอบล่าสุด ' + formatDate(feed.checkedAt) + ' เวลา ' + timeFormatter.format(new Date(feed.checkedAt)) + ' น.' : 'ยังไม่มีผลการตรวจแหล่งข้อมูล'}</p></div></div>
          <div className="source-grid">{feed.sources.map(source => <article className="panel" key={source.id}>
            <div className="source-top"><span className="stat-icon green"><Globe2 size={19} /></span><span className={'tag ' + (source.state === 'ok' ? 'green' : 'gold')}><i />{source.state === 'ok' ? 'ตรวจสำเร็จ' : source.state === 'partial' ? 'ตรวจได้บางส่วน' : 'ตรวจไม่สำเร็จในรอบล่าสุด'}</span></div>
            <h2>{source.name}</h2><p>{source.description}</p>{source.dataUpdatedAt && <p>ข้อมูลต้นทาง ณ {formatDate(source.dataUpdatedAt)}</p>}{source.state === 'failed' && source.lastSuccessfulAt && <p>อ่านสำเร็จครั้งล่าสุด {formatDate(source.lastSuccessfulAt)}</p>}
            <a className="plain-link" href={source.url} target="_blank" rel="noopener noreferrer">เปิดแหล่งข้อมูล <ExternalLink size={15} /></a>
          </article>)}</div>
          <div className="source-note"><CircleHelp size={20} /><span>เรดาร์ครอบคลุมเฉพาะแหล่งข้อมูลที่เชื่อมไว้ โครงการอาจมีการแก้ไขหรือยกเลิกได้ ให้ยึดประกาศและเอกสารของหน่วยงานเป็นหลักเมื่อเตรียมยื่นข้อเสนอ <a className="plain-link" href={officialEgp} target="_blank" rel="noopener noreferrer">เปิดระบบ e-GP <ExternalLink size={13} /></a></span></div>
        </>}

        {page !== 'overview' && <button className="back-home plain-link" onClick={() => goto('overview')}><ArrowLeft size={16} /> กลับหน้าภาพรวม</button>}
      </main>
      <footer className="footer"><span>AI Bid Radar</span><button className="plain-link" onClick={() => goto('sources')}>แหล่งข้อมูลและการอัปเดต</button></footer>
    </div>
    {active && <Detail key={active.id} item={active} tracking={saved[active.id]} onTracking={fields => setSaved(previous => ({ ...previous, [active.id]: { ...previous[active.id], ...fields } }))} onSave={toggleSave} onClose={() => setActive(null)} />}
    <div className={'toast ' + (toast ? 'visible' : '')} role="status"><Check size={18} />{toast}</div>
  </div>
}
