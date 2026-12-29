import {
  Activity, ArrowRight, ArrowUpRight, Bookmark, Building2, CircleDot, Database,
  Radar as RadarIcon, RotateCw, Search, X
} from 'lucide-react'
import Radar from './Radar'

export const topics = ['Generative AI', 'Chatbot', 'OCR', 'Computer Vision', 'Data Analytics']

export function SearchBox({ value, onChange, onSubmit, hero = false }) {
  return <form className={'search-box ' + (hero ? 'hero-search' : '')} onSubmit={event => { event.preventDefault(); onSubmit() }}>
    <Search size={20} aria-hidden="true" />
    <input aria-label="ค้นหาโครงการหรือหน่วยงาน" placeholder="ชื่อโครงการ, คีย์เวิร์ด, เลขโครงการ หรือเลข TOR" value={value} maxLength={180} onChange={event => onChange(event.target.value)} />
    {value && <button type="button" className="icon-btn clear-search" aria-label="ล้างคำค้น" onClick={() => onChange('')}><X size={16} /></button>}
    <button className="button primary" type="submit">ค้นหา <ArrowRight size={17} /></button>
  </form>
}

export function SearchHero({ home, query, onChange, onSearch, live }) {
  return <section className="hero">
    <Radar live={live}/>
    <div className="hero-content">
      <div className="hero-label"><RadarIcon size={15} /> เรดาร์งานประมูล AI</div>
      <h1>{home ? <>จับสัญญาณงาน AI <em>ก่อนใคร</em></> : <>ค้นหาโอกาสงาน <em>AI Solution</em></>}</h1>
      <p>ค้นจากชื่อโครงการ คีย์เวิร์ด เลขโครงการ หรือเลขที่เอกสาร TOR</p>
      <SearchBox hero value={query} onChange={onChange} onSubmit={() => onSearch(query)} />
      <div className="quick-find"><span>คำค้นยอดนิยม</span>{topics.slice(0, 4).map(topic => <button key={topic} onClick={() => onSearch(topic)}>{topic}</button>)}</div>
    </div>
  </section>
}

export function FreshnessPanel({ date, egpDate, known, total, loading, failed, onRefresh, onSources }) {
  return <section className="panel freshness-panel">
    <div className="panel-heading"><span className="section-icon"><Database size={18}/></span><h2>สถานะข้อมูล</h2><button type="button" className="icon-btn" title="ตรวจฟีดล่าสุด" aria-label="ตรวจฟีดล่าสุด" disabled={loading} onClick={onRefresh}><RotateCw size={16} className={loading ? 'spinning' : undefined}/></button></div>
    <div className="freshness-row"><span><i className={failed ? 'dim' : ''}/>{failed ? 'การตรวจล่าสุดขัดข้อง' : 'ตรวจฟีดล่าสุด'}</span><strong>{date || 'กำลังตรวจ'}</strong></div>
    <div className="freshness-row"><span>ชุดข้อมูล Government Spending</span><strong>{egpDate || 'ยังไม่ทราบ'}</strong></div>
    <button className="plain-link" onClick={onSources}>ดูแหล่งข้อมูล ({known}/{total}) <ArrowUpRight size={14}/></button>
  </section>
}

export function ActivityPanel({ days, onDay }) {
  const total = days.reduce((sum, day) => sum + day.count, 0)
  const tallest = Math.max(1, ...days.map(day => day.count))
  return <section className="panel activity-panel">
    <div className="panel-heading"><span className="section-icon"><Activity size={18}/></span><h2>ความเคลื่อนไหว 7 วัน</h2></div>
    <div className="activity-total"><strong>{total}</strong><span>ประกาศและข่าวจากฟีด AI</span></div>
    <div className="mini-chart">
      {days.map(day => <button key={day.date} type="button" onClick={() => onDay(day.date)} title={day.full + ': ' + day.count + ' รายการ'} aria-label={day.full + ' ' + day.count + ' รายการ'}>
        <span className="bar-frame"><span style={{ height: `${Math.max(6, day.count / tallest * 100)}%` }} className={day.count ? 'with-data' : ''} /></span>
        <small>{day.label}</small>
      </button>)}
    </div>
  </section>
}

export function WatchPanel({ watches, onOpen, onRemove }) {
  return <section className="panel watch-panel">
    <div className="panel-heading"><span className="section-icon"><Bookmark size={17}/></span><h2>คำค้นที่ติดตาม</h2></div>
    {watches.length ? <div className="watch-list">{watches.map(watch => <div key={watch.query}>
      <button type="button" className="watch-open" onClick={() => onOpen(watch.query)}>
        <CircleDot size={14}/><span>{watch.query}</span>{watch.count > 0 && <b>{watch.count}</b>}
      </button>
      <button type="button" className="icon-btn" aria-label={'ลบคำค้น ' + watch.query} onClick={() => onRemove(watch.query)}><X size={13}/></button>
    </div>)}</div> : <p className="panel-muted">กดติดตามคำค้นในหน้าผลลัพธ์ เพื่อกลับมาดูงานที่เกี่ยวข้องได้เร็วขึ้น</p>}
  </section>
}

export function EgpSearchNote({ query, count, referenceCount, status, date, href }) {
  if (!query || query.length < 2) return null
  const archiveMessage = count === 0 ? 'ยังไม่พบในชุดข้อมูล Government Spending' : 'พบ ' + count + ' ผลจาก Government Spending'
  const message = {
    loading: 'กำลังค้นชุดข้อมูล Government Spending',
    failed: 'ค้น Government Spending ไม่สำเร็จในรอบนี้',
    partial: archiveMessage + ' (ตรวจข้อมูลได้ไม่ครบ)',
    ok: archiveMessage
  }[status]
  if (!message) return null
  return <div className="egp-search-note" role="status">
    <Building2 size={17} />
    <span>{message}{date && ' · ชุดข้อมูล ณ ' + date}{referenceCount > 0 && <><br />พบข้อมูลอ้างอิงจาก e-GP {referenceCount} รายการ</>}</span>
    <a className="plain-link" href={href} target="_blank" rel="noopener noreferrer">ค้นใน e-GP ทางการ <ArrowUpRight size={14}/></a>
  </div>
}
