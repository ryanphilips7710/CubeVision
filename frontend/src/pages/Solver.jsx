import { Component, lazy, Suspense, useMemo, useState } from "react";
import { classifyCube, solveCube } from "../services/api";
import { applyMoves, isSolved, parseMoves, stateFromFacelets } from "../utils/cube";

const CubeView = lazy(() => import("../components/CubeView"));
class WebGLFallback extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <div className="h-[330px] md:h-[430px] grid place-items-center p-8 text-center text-slate-400">3D rendering is unavailable in this browser. You can still follow the validated move sequence.</div> : this.props.children; }
}
export default function Solver({ onBack, scanData, setScanData, facelets, setFacelets, logicalColors, setLogicalColors }) {
  const [moves, setMoves] = useState([]), [index, setIndex] = useState(0), [error, setError] = useState(""), [busy, setBusy] = useState(false), [speed, setSpeed] = useState(650), [playing, setPlaying] = useState(false), [source, setSource] = useState("");
  const initial = useMemo(() => { try { return facelets ? stateFromFacelets(facelets) : stateFromFacelets("U".repeat(9)+"R".repeat(9)+"F".repeat(9)+"D".repeat(9)+"L".repeat(9)+"B".repeat(9)); } catch { return stateFromFacelets("U".repeat(9)+"R".repeat(9)+"F".repeat(9)+"D".repeat(9)+"L".repeat(9)+"B".repeat(9)); } }, [facelets]);
  const current = useMemo(() => applyMoves(initial, moves.slice(0, index)), [initial, moves, index]);
  const solved = isSolved(current);
  function completeAnimation() { const nextIndex = Math.min(index + 1, moves.length); setIndex(nextIndex); if (nextIndex >= moves.length) setPlaying(false); }

  async function generate() {
    setError(""); setBusy(true); setPlaying(false);
    try {
      let state = facelets;
      if (Object.keys(scanData).length === 6) {
        const data = await classifyCube(Object.entries(scanData).map(([face, value]) => ({ face, samples: value.samples })));
        state = data.facelets; setFacelets(state); setLogicalColors(data.logical_to_color);
        if (data.classified) setScanData(previous => Object.fromEntries(Object.entries(previous).map(([face, value]) => [face, {
          ...value,
          samples: value.samples.map(sample => ({ ...sample, ...(data.classified[face]?.[sample.index] || {}), calibrated: true })),
        }])));
      }
      if (!state) throw new Error("Capture all six faces or enter a 54-character URFDLB state below.");
      const result = await solveCube(state);
      setMoves(parseMoves(result.moves)); setIndex(0); setSource(result.solved ? "Cube is already solved." : `${result.move_count} moves generated.`);
    } catch (e) { setError(e.message || "Could not validate or solve this cube."); } finally { setBusy(false); }
  }
  function reset() { setPlaying(false); setIndex(0); }
  function previous() { setPlaying(false); setIndex(i => Math.max(0, i - 1)); }
  function next() { setPlaying(false); setIndex(i => Math.min(moves.length, i + 1)); }
  function instruction(move) { const labels = { U: "top", D: "bottom", R: "right", L: "left", F: "front", B: "back" }; return move ? `Turn the ${labels[move[0]]} face ${move.endsWith("'") ? "counter-clockwise" : "clockwise"}${move.endsWith("2") ? " by 180°" : " by 90°"}.` : "Ready to solve."; }
  const centerText = facelets ? `Facelets: ${facelets}` : "No reviewed scan loaded yet.";
  return <main className="flex-1 min-w-0 p-5 md:p-10 text-white"><button onClick={onBack} className="text-slate-400 mb-6 hover:text-white">← Scanner</button><div className="flex flex-wrap gap-4 items-end justify-between"><div><p className="text-blue-400 text-xs font-semibold tracking-[.2em]">SOLVER</p><h1 className="text-3xl font-bold mt-2">Cube state & solution</h1><p className="text-slate-400 mt-2">Drag the cube to inspect it. Use Next or Play to follow the solution.</p></div><button onClick={generate} disabled={busy} className="button-primary">{busy ? "Checking cube…" : "Validate & solve"}</button></div>
    <div className="grid xl:grid-cols-[1.15fr_.85fr] gap-5 mt-7"><section className="panel p-3"><WebGLFallback><Suspense fallback={<div className="h-[330px] md:h-[430px] grid place-items-center text-slate-500">Loading 3D view…</div>}><CubeView state={current} move={index < moves.length ? moves[index] : null} moveIndex={index} duration={speed} playing={playing} logicalColors={logicalColors} onMoveComplete={completeAnimation} /></Suspense></WebGLFallback><div className="flex justify-between text-xs text-slate-500 px-3 py-2"><span>{solved ? "Solved state" : "Interactive 3D cube"}</span><span>Drag · zoom · orbit</span></div></section>
      <section className="panel p-5 md:p-6"><div className="flex items-center justify-between"><h2 className="font-semibold">Solution controls</h2><span className="text-xs text-slate-500">{index} / {moves.length}</span></div><p className="text-blue-200 mt-5 min-h-6">{moves.length ? instruction(moves[Math.min(index, moves.length - 1)]) : "Validate a scanned cube to generate moves."}</p>
        <div className="flex gap-2 mt-5"><button className="button-secondary" onClick={previous} disabled={!index}>Previous</button><button className="button-primary flex-1" disabled={!moves.length || index >= moves.length} onClick={() => setPlaying(v => !v)}>{playing ? "Pause" : "Play"}</button><button className="button-secondary" onClick={next} disabled={index >= moves.length}>Next</button><button className="button-secondary" onClick={reset}>Restart</button></div>
        <label className="text-xs text-slate-400 block mt-5">Animation speed: {speed} ms per move<input className="w-full mt-2 accent-blue-500" type="range" min="250" max="1400" step="50" value={speed} onChange={e => setSpeed(Number(e.target.value))} /></label>
        <div className="h-1 bg-white/10 rounded mt-4"><div className="h-full bg-blue-500 rounded transition-all" style={{ width: `${moves.length ? index / moves.length * 100 : 0}%` }} /></div>
        <p className="text-xs text-slate-500 mt-4 break-all">{centerText}</p>{source && <p role="status" className="text-emerald-400 text-sm mt-3">{source}{solved && moves.length > 0 ? " Digital cube verified solved." : ""}</p>}{error && <p role="alert" className="text-red-400 text-sm mt-3">{error}</p>}
        <details className="mt-5"><summary className="text-sm text-slate-400 cursor-pointer">Paste facelet state manually</summary><textarea className="field mt-3 min-h-20 font-mono text-xs" maxLength={54} placeholder="54 letters in URFDLB face order" value={facelets} onChange={e => setFacelets(e.target.value.toUpperCase().replace(/[^URFDLB]/g, ""))} /><p className="text-xs text-slate-500 mt-1">Order: U then R then F then D then L then B, nine stickers each.</p></details>
        {moves.length > 0 && <div className="mt-5"><h3 className="text-xs uppercase tracking-wider text-slate-500">Move sequence</h3><div className="flex flex-wrap gap-2 mt-2">{moves.map((m, i) => <button key={`${i}-${m}`} onClick={() => { setPlaying(false); setIndex(i); }} className={`px-2 py-1 rounded text-sm font-mono ${i === index && index < moves.length ? "bg-blue-500 text-white" : i < index ? "bg-emerald-500/15 text-emerald-300" : "bg-white/5 text-slate-300"}`}>{m}</button>)}</div></div>}
      </section></div>
  </main>;
}
