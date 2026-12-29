import { Activity, ArrowUpRight, Radar as RadarIcon } from 'lucide-react'

export default function Radar({ live }) {
  return <div className="radar-art" aria-hidden="true">
    <div className="radar-grid" />
    <div className="radar-instrument">
      <div className="radar-ring radar-ring-outer" />
      <div className="radar-ring radar-ring-mid" />
      <div className="radar-ring radar-ring-inner" />
      <div className="radar-ring radar-ring-core" />
      <div className="radar-axis" />
      <div className="radar-rotation" />
      <i className="radar-node node-one" />
      <i className="radar-node node-two" />
      <i className="radar-node node-three" />
      <i className="radar-node node-four" />
      <span className="radar-origin"><RadarIcon size={20}/></span>
    </div>
    <div className="radar-caption"><Activity size={15}/><span>AI BID RADAR</span><i className={live ? 'online' : ''}/></div>
    <div className="radar-label tor-label"><i/>TOR</div>
    <div className="radar-label egp-label"><ArrowUpRight size={13}/> e-BIDDING</div>
  </div>
}
