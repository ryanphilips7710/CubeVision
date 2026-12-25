const items = [["dashboard", "Dashboard"], ["scanner", "Scanner"], ["solver", "Solver"]];
export default function Sidebar({ currentPage, onNavigate }) {
  return <aside className="w-56 shrink-0 min-h-screen bg-[#101217] border-r border-white/[.07] p-5 hidden md:flex md:flex-col">
    <button className="text-left" onClick={() => onNavigate("dashboard")}><span className="text-xl font-bold tracking-wide">CUBE<span className="text-blue-400">VISION</span></span><span className="block text-[10px] text-slate-500 mt-1 tracking-[.2em]">SEE IT. SCAN IT. SOLVE IT.</span></button>
    <nav aria-label="Main navigation" className="mt-10 space-y-1">{items.map(([id, name]) => <button key={id} onClick={() => onNavigate(id)} aria-current={currentPage === id ? "page" : undefined} className={`w-full text-left px-3 py-2.5 rounded-lg text-sm transition ${currentPage === id ? "bg-blue-500/10 text-blue-300" : "text-slate-400 hover:text-white hover:bg-white/5"}`}>{name}</button>)}</nav>
    <div className="mt-auto text-xs text-slate-600">CubeVision · local mode</div>
  </aside>;
}
