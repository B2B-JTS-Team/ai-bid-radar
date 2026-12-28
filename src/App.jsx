import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity, ArrowDownUp, ArrowLeft, ArrowRight, ArrowUpRight, Bell, Bookmark,
  Building2, CalendarDays, Check, ChevronDown, CircleHelp, Clock3, ExternalLink,
  FileText, Gavel, Globe2, LayoutDashboard, ListFilter, Menu, Radar, Search,
  SlidersHorizontal, Sparkles, Target, X
} from 'lucide-react'
import initialFeed from '../public/data/feed.json'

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

function Opportunity({ item, saved, onSave, onOpen }) {
  const status = stateOf(item)
  const { icon: Icon, color } = types[status]
  return <article className="opportunity">
    <div className="op-row-top">
      <span className={'op-icon ' + color}><Icon size={19} /></span>
      <div className="op-kicker"><Tag type={status} />{item.method && <span className="method">{item.method}</span>}</div>
      <button className={'icon-btn save-btn ' + (saved ? 'is-saved' : '')} title={saved ? 'เลิกติดตาม' : 'บันทึกเพื่อติดตาม'} aria-label={saved ? 'เลิกติดตาม' : 'บันทึกเพื่อติดตาม'} aria-pressed={saved} onClick={() => onSave(item)}><Bookmark size={18} /></button>
    </div>
    <button className="op-title" onClick={() => onOpen(item)}>{item.title}</button>
    <div className="op-org"><Building2 size={15} />{item.organization}</div>
    <div className="op-footer">
      <div className="op-facts">
        <span>{item.category}</span>
        {item.budget != null && <span>{budgetLabel(item.budget)}</span>}
        <span><CalendarDays size={14} />{item.deadline ? 'ปิด ' + formatDate(item.deadline) : formatDate(item.publishedAt)}</span>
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

function SearchBox({ value, onChange, onSubmit, hero = false }) {
  return <form className={'search-box ' + (hero ? 'hero-search' : '')} onSubmit={event => { event.preventDefault(); onSubmit() }}>
    <Search size={20} aria-hidden="true" />
    <input aria-label="ค้นหาโครงการหรือหน่วยงาน" placeholder="ค้นหาโครงการ, หน่วยงาน หรือประเภท AI…" value={value} onChange={event => onChange(event.target.value)} />
    {value && <button type="button" className="icon-btn clear-search" aria-label="ล้างคำค้น" onClick={() => onChange('')}><X size={16} /></button>}
    <button className="button primary" type="submit">ค้นหา <ArrowRight size={17} /></button>
  </form>
}

const topics = ['Generative AI', 'Chatbot', 'OCR', 'Computer Vision', 'Data Analytics']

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

function Detail({ item, saved, onClose, onSave, notes, onNote }) {
  const ref = useRef(null)
  useEffect(() => {
    ref.current.showModal()
  }, [])
  return <dialog ref={ref} className="detail-dialog" onCancel={onClose} onClick={event => {
    if (event.target === event.currentTarget) onClose()
  }}>
    <div className="detail-body">
      <div className="detail-top"><Tag type={stateOf(item)} /><button className="icon-btn" aria-label="ปิดรายละเอียด" onClick={onClose}><X size={22} /></button></div>
      <h2>{item.title}</h2>
      <p className="op-org"><Building2 size={18} />{item.organization}</p>
      <div className="detail-facts">
        <div><span>หมวดโซลูชัน</span><strong>{item.category}</strong></div>
        <div><span>{item.budgetType === 'reference' ? 'ราคากลาง' : 'วงเงิน'}</span><strong>{budgetLabel(item.budget)}</strong></div>
        <div><span>วันที่ประกาศ</span><strong>{formatDate(item.publishedAt)}</strong></div>
        <div><span>กำหนดปิดรับ</span><strong>{item.deadline ? formatDate(item.deadline) + (item.deadline.length > 10 ? ' ' + timeFormatter.format(new Date(item.deadline)) + ' น.' : '') : 'ตรวจสอบจากต้นทาง'}</strong></div>
      </div>
      {item.summary && <p className="detail-summary">{item.summary}</p>}
      <h3>ขั้นตอนถัดไป</h3>
      <p>{stateOf(item) === 'closed' ? 'ตรวจประกาศเดิมเพื่อดูขอบเขตงานและติดตามโครงการที่เกี่ยวข้อง' : item.kind === 'bid' ? 'เปิดประกาศฉบับจริงเพื่อตรวจคุณสมบัติ เงื่อนไข และกำหนดยื่นข้อเสนอ' : item.kind === 'tor' ? 'อ่านร่าง TOR และตรวจช่วงรับฟังความคิดเห็นจากหน่วยงาน' : 'ติดตามประกาศฉบับถัดไปและตรวจขอบเขตโครงการจากหน่วยงาน'}</p>
      {saved && <label className="note-label">บันทึกสำหรับติดตาม<textarea rows={3} value={notes} onChange={event => onNote(event.target.value)} placeholder="เช่น เตรียมทีมเทคนิคและตรวจคุณสมบัติผู้ยื่น" /></label>}
      <div className="detail-actions">
        <a className="button dark" href={item.url} target="_blank" rel="noopener noreferrer">เปิดประกาศต้นทาง <ExternalLink size={16} /></a>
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
  const { page, filters } = current
  const filterRecord = Object.fromEntries(filters)
  const items = feed.items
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
    const abort = new AbortController()
    fetch('/api/feed', { signal: abort.signal }).then(response => response.ok ? response.json() : null)
      .then(data => {
        if (Array.isArray(data?.items) && Array.isArray(data?.sources)) setFeed(data)
      }).catch(() => {})
    return () => abort.abort()
  }, [])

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
      setSaved(previous => ({ ...previous, [item.id]: { item, notes: '' } }))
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

  const card = item => <Opportunity key={item.id} item={item} saved={Boolean(saved[item.id])} onSave={toggleSave} onOpen={setActive} />
  const matchingItems = (page === 'news' ? leadItems : items).filter(item => {
    const tokens = (filters.get('q') || '').trim().toLowerCase().split(/\s+/).filter(Boolean)
    const target = [item.title, item.organization, item.category, item.summary, item.method, ...(item.keywords || [])].join(' ').toLowerCase()
    const type = filters.get('type')
    return tokens.every(token => target.includes(token)) &&
      (!type || (type === 'bid' ? item.kind === 'bid' : stateOf(item) === type)) &&
      (!filters.get('sector') || item.sector === filters.get('sector')) &&
      (!filters.get('category') || item.category === filters.get('category'))
  }).sort((a, b) => {
    if (filters.get('sort') === 'deadline') {
      const first = stateOf(a) === 'open' ? a.deadline : '9999'
      const second = stateOf(b) === 'open' ? b.deadline : '9999'
      const difference = first.localeCompare(second)
      if (difference) return difference
    }
    if (filters.get('sort') === 'budget') {
      const difference = (b.budget ?? -1) - (a.budget ?? -1)
      if (difference) return difference
    }
    return (b.publishedAt || '').localeCompare(a.publishedAt || '')
  })
  const categories = [...new Set(items.map(item => item.category))].sort()
  const checkedSources = feed.sources.filter(source => source.state === 'ok')
  const currentTitle = navigation.find(([key]) => key === page)[1]
  const working = Boolean(feed.checkedAt && daysUntil(feed.checkedAt) >= -1 && checkedSources.length > 0)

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
          <span className="today"><CalendarDays size={16} />{fullDateFormatter.format(new Date())}</span>
          <div className="bell-wrap">
            <button className="icon-btn bell" aria-label="กำหนดยื่นใกล้ถึง" aria-expanded={bell} onClick={() => setBell(!bell)}><Bell size={19} />{soon.length > 0 && <i />}</button>
            {bell && <div className="bell-popover"><DeadlinePanel upcoming={soon} onOpen={item => { setBell(false); setActive(item) }} /></div>}
          </div>
        </div>
      </header>

      <main className="content">
        {page === 'overview' && <>
          <section className="hero">
            <div className="hero-art" aria-hidden="true" />
            <div className="hero-content">
              <div className="hero-label"><Radar size={15} /> เรดาร์โอกาสสำหรับทีมขาย</div>
              <h1>จับสัญญาณงาน AI<br/><em>ก่อนใคร</em></h1>
              <p>ค้นหางานประมูล ร่าง TOR และแผนลงทุนด้าน AI Solution ทั่วไทย</p>
              <SearchBox hero value={query} onChange={setQuery} onSubmit={() => goto('opportunities', { q: query.trim() })} />
              <div className="quick-find"><span>ค้นหาด้วย</span>{topics.slice(0, 4).map(topic => <button key={topic} onClick={() => goto('opportunities', { q: topic })}>{topic}</button>)}</div>
            </div>
          </section>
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
            <aside className="dashboard-aside">
              <DeadlinePanel upcoming={soon} onOpen={setActive} />
              <section className="panel topics-panel">
                <SectionTitle icon={ListFilter} title="หมวดที่น่าติดตาม" />
                <div className="topic-list">{topics.map(topic => <button key={topic} onClick={() => goto('opportunities', { q: topic })}>{topic}<ArrowUpRight size={15} /></button>)}</div>
              </section>
              <section className="panel sources-panel">
                <SectionTitle icon={Globe2} title="แหล่งข้อมูล" />
                <p>ตรวจสำเร็จ {checkedSources.length} จาก {feed.sources.length} แหล่ง</p>
                <button className="plain-link" onClick={() => goto('sources')}>ตรวจสถานะแหล่งข้อมูล <ArrowUpRight size={15} /></button>
              </section>
            </aside>
          </div>
        </>}

        {(page === 'opportunities' || page === 'news') && <>
          <div className="page-heading"><div><h1>{currentTitle}</h1><p>{page === 'news' ? 'ติดตามองค์กรที่ประกาศแผนจัดซื้อหรือนำ AI มาใช้งาน' : 'ค้นหาและกรองงาน AI Solution จากประกาศของหน่วยงาน'}</p></div></div>
          <div className="search-controls">
            <SearchBox value={query} onChange={setQuery} onSubmit={() => updateFilters({ q: query.trim() })} />
            <button className="button secondary" onClick={() => setExtraFilters(!extraFilters)} aria-expanded={extraFilters}><SlidersHorizontal size={17} /> ตัวกรอง{(filters.get('sector') || filters.get('category')) && ' •'}</button>
          </div>
          <div className="filter-row">
            <div className="tabs" aria-label="ประเภทโครงการ">
              {(page === 'news' ? [['', 'ทั้งหมด'], ['plan', 'แผนจัดซื้อ'], ['news', 'ข่าวแผนใช้ AI']] : [['', 'ทั้งหมด'], ['open', 'เปิดรับข้อเสนอ'], ['bid', 'ประกาศประมูล'], ['tor', 'ร่าง TOR'], ['plan', 'แผนจัดซื้อ'], ['news', 'ข่าวแผนใช้ AI']]).map(([type, label]) => (
                <button key={label} className={(filters.get('type') || '') === type ? 'chosen' : ''} aria-pressed={(filters.get('type') || '') === type} onClick={() => updateFilters({ type, q: query.trim() })}>{label}</button>
              ))}
            </div>
            <label className="sort"><ArrowDownUp size={16} /><select aria-label="เรียงผลการค้นหา" value={filters.get('sort') || ''} onChange={event => updateFilters({ sort: event.target.value, q: query.trim() })}><option value="">ล่าสุด</option><option value="deadline">ใกล้ปิดรับ</option><option value="budget">วงเงินสูงสุด</option></select></label>
          </div>
          {extraFilters && <div className="extra-filters">
            <label>ภาคส่วน<select aria-label="ภาคส่วน" value={filters.get('sector') || ''} onChange={event => updateFilters({ sector: event.target.value, q: query.trim() })}><option value="">ทุกภาคส่วน</option>{Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
            <label>โซลูชัน<select aria-label="โซลูชัน" value={filters.get('category') || ''} onChange={event => updateFilters({ category: event.target.value, q: query.trim() })}><option value="">ทุกโซลูชัน</option>{categories.map(category => <option key={category}>{category}</option>)}</select></label>
          </div>}
          <div className="results-label"><strong>พบ {matchingItems.length} รายการ{filters.get('q') && ' สำหรับ “' + filters.get('q') + '”'}</strong>{filters.size > 0 && <button className="plain-link" onClick={() => goto(page)}>ล้างตัวกรอง <X size={15} /></button>}</div>
          {matchingItems.length ? <div className="result-grid">{matchingItems.slice(0, limit).map(card)}</div> : <EmptyState title="ไม่พบรายการที่ตรงคำค้น" text="ลองเปลี่ยนคำค้น เลือกหมวดอื่น หรือดูประกาศทั้งหมด" action={<button className="button secondary" onClick={() => goto(page)}>ดูรายการทั้งหมด</button>} />}
          {matchingItems.length > limit && <button className="button secondary load-more" onClick={() => setLimit(limit + 9)}>แสดงเพิ่มเติม <ChevronDown size={16} /></button>}
        </>}

        {page === 'saved' && <>
          <div className="page-heading"><div><h1>รายการติดตาม</h1><p>โครงการและโน้ตที่คุณบันทึกในเบราว์เซอร์นี้</p></div></div>
          {Object.keys(saved).length ? <div className="result-grid">{Object.values(saved).map(({ item }) => card(byId.get(item.id) || item))}</div> : <EmptyState title="ยังไม่มีรายการติดตาม" text="กดไอคอนบุ๊กมาร์กบนโครงการเพื่อรวมงานที่ต้องติดตามไว้ที่นี่" action={<button className="button dark" onClick={() => goto('opportunities')}>ค้นหาโครงการ <ArrowRight size={16} /></button>} />}
        </>}

        {page === 'deadlines' && <>
          <div className="page-heading"><div><h1>กำหนดการยื่น</h1><p>งานเปิดรับข้อเสนอที่พบวันปิดรับจากประกาศต้นทาง เรียงตามวันปิดรับ</p></div></div>
          {upcoming.length ? <div className="result-grid">{upcoming.map(card)}</div> : <EmptyState title="ยังไม่พบกำหนดการยื่นที่ยืนยันได้" text="บางประกาศระบุวันปิดรับในเอกสารแนบ เปิดต้นทางเพื่อตรวจสอบก่อนวางแผนยื่น" action={<button className="button secondary" onClick={() => goto('opportunities', { type: 'bid' })}>ดูประกาศประมูล <ArrowRight size={16} /></button>} />}
        </>}

        {page === 'sources' && <>
          <div className="page-heading"><div><h1>แหล่งข้อมูล</h1><p>{feed.checkedAt ? 'ตรวจรอบล่าสุด ' + formatDate(feed.checkedAt) + ' เวลา ' + timeFormatter.format(new Date(feed.checkedAt)) + ' น.' : 'ยังไม่มีผลการตรวจแหล่งข้อมูล'}</p></div></div>
          <div className="source-grid">{feed.sources.map(source => <article className="panel" key={source.id}>
            <div className="source-top"><span className="stat-icon green"><Globe2 size={19} /></span><span className={'tag ' + (source.state === 'ok' ? 'green' : 'gold')}><i />{source.state === 'ok' ? 'ตรวจสำเร็จ' : 'ตรวจไม่สำเร็จในรอบล่าสุด'}</span></div>
            <h2>{source.name}</h2><p>{source.description}</p>
            <a className="plain-link" href={source.url} target="_blank" rel="noopener noreferrer">เปิดแหล่งข้อมูล <ExternalLink size={15} /></a>
          </article>)}</div>
          <div className="source-note"><CircleHelp size={20} /><span>เรดาร์ครอบคลุมเฉพาะแหล่งข้อมูลที่เชื่อมไว้ โครงการอาจมีการแก้ไขหรือยกเลิกได้ ให้ยึดประกาศและเอกสารของหน่วยงานเป็นหลักเมื่อเตรียมยื่นข้อเสนอ <a className="plain-link" href="https://www.gprocurement.go.th/" target="_blank" rel="noopener noreferrer">เปิดระบบ e-GP <ExternalLink size={13} /></a></span></div>
        </>}

        {page !== 'overview' && <button className="back-home plain-link" onClick={() => goto('overview')}><ArrowLeft size={16} /> กลับหน้าภาพรวม</button>}
      </main>
      <footer className="footer"><span>AI Bid Radar</span><button className="plain-link" onClick={() => goto('sources')}>แหล่งข้อมูลและการอัปเดต</button></footer>
    </div>
    {active && <Detail key={active.id} item={active} saved={Boolean(saved[active.id])} notes={saved[active.id]?.notes || ''} onNote={notes => setSaved(previous => ({ ...previous, [active.id]: { ...previous[active.id], notes } }))} onSave={toggleSave} onClose={() => setActive(null)} />}
    <div className={'toast ' + (toast ? 'visible' : '')} role="status"><Check size={18} />{toast}</div>
  </div>
}
