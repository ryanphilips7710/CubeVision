import { useEffect, useRef, useState } from "react";
import ScanGrid from "../components/ScanGrid";
import { uploadFace } from "../services/api";

const faces = ["Up", "Right", "Front", "Down", "Left", "Back"];
const palette = ["white", "yellow", "red", "orange", "green", "blue"];
const swatches = { white: "#ffffff", yellow: "#ffeb00", red: "#f5222d", orange: "#ff7900", green: "#00c853", blue: "#1677ff" };
const paletteRgb = { white: [255, 255, 255], yellow: [255, 235, 0], red: [245, 34, 45], orange: [255, 121, 0], green: [0, 200, 83], blue: [22, 119, 255] };

function Scanner({ onBack, onSolve, scanData, setScanData }) {
  const videoRef = useRef(null), streamRef = useRef(null), busyRef = useRef(false);
  const [isCameraOn, setCameraOn] = useState(false), [selectedFace, setSelectedFace] = useState("Up");
  const [error, setError] = useState(""), [status, setStatus] = useState(""), [busy, setBusy] = useState(false);
  const scannedCount = Object.keys(scanData).length;

  async function startCamera() {
    try {
      setError("");
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("Camera access needs HTTPS or localhost.");
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play(); }
      setCameraOn(true);
    } catch (e) { setError(e.name === "NotAllowedError" ? "Camera permission was denied. Allow camera access or use manual entry." : e.message || "Unable to start camera."); }
  }
  function stopCamera() { streamRef.current?.getTracks().forEach(t => t.stop()); streamRef.current = null; if (videoRef.current) videoRef.current.srcObject = null; setCameraOn(false); }

  async function captureFace() {
    const video = videoRef.current;
    if (busyRef.current || !video?.videoWidth) { setError("Camera is not ready yet."); return; }
    busyRef.current = true; setBusy(true); setError(""); setStatus("Sampling sticker colours…");
    try {
      // The grid is a square overlay. Map its displayed bounds through object-fit:cover
      // back to the unmirrored intrinsic video pixels, then upload only that crop.
      const guide = video.parentElement.querySelector("[data-scan-guide]");
      const vr = video.getBoundingClientRect(), gr = guide.getBoundingClientRect();
      const scale = Math.max(vr.width / video.videoWidth, vr.height / video.videoHeight);
      const shownW = video.videoWidth * scale, shownH = video.videoHeight * scale;
      const offsetX = (vr.width - shownW) / 2, offsetY = (vr.height - shownH) / 2;
      const sx = Math.max(0, (gr.left - vr.left - offsetX) / scale), sy = Math.max(0, (gr.top - vr.top - offsetY) / scale);
      const side = Math.min(gr.width / scale, gr.height / scale, video.videoWidth - sx, video.videoHeight - sy);
      const canvas = document.createElement("canvas"); canvas.width = 720; canvas.height = 720;
      canvas.getContext("2d").drawImage(video, sx, sy, side, side, 0, 0, 720, 720);
      const image = canvas.toDataURL("image/jpeg", .92);
      const result = await uploadFace(selectedFace, image);
      setScanData(previous => ({ ...previous, [selectedFace]: { image, samples: result.samples } }));
      setSelectedFace(faces.find(f => f !== selectedFace && !scanData[f]) || selectedFace);
      setStatus(`${selectedFace} face captured. Review the colour grid below.`);
    } catch (e) { setStatus(""); setError(e.message || "Capture failed. Check backend connectivity."); }
    finally { busyRef.current = false; setBusy(false); }
  }
  function setSticker(face, index, color) { setScanData(prev => ({ ...prev, [face]: { ...prev[face], samples: prev[face].samples.map(s => s.index === index ? { ...s, color, rgb: paletteRgb[color], lab: null, confidence: 1, corrected: true } : s) } })); }
  function rotateFace(face, clockwise) { setScanData(prev => { const samples = Array(9); prev[face].samples.forEach((s, i) => { const r = Math.floor(i / 3), c = i % 3, nr = clockwise ? c : 2 - c, nc = clockwise ? 2 - r : r, index = nr * 3 + nc; samples[index] = { ...s, index, row: nr, col: nc, corrected: true }; }); return { ...prev, [face]: { ...prev[face], samples } }; }); }
  function manualFace(face) {
    setScanData(prev => ({ ...prev, [face]: { image: null, samples: Array.from({ length: 9 }, (_, index) => { const color = prev[face]?.samples?.[index]?.color || "white"; return { index, color, rgb: paletteRgb[color], lab: null, confidence: 0, corrected: true }; }) } }));
  }
  function reset() { setScanData({}); setSelectedFace("Up"); setError(""); setStatus(""); }
  useEffect(() => () => streamRef.current?.getTracks().forEach(t => t.stop()), []);

  return <main className="flex-1 min-w-0 p-5 md:p-10 text-white">
    <button onClick={onBack} className="text-slate-400 mb-7 hover:text-white">← Dashboard</button>
    <div className="flex flex-wrap justify-between gap-4 items-end"><div><p className="text-blue-400 text-sm font-semibold tracking-widest">SCAN</p><h1 className="text-3xl font-bold mt-2">Capture your cube</h1><p className="text-slate-400 mt-2">Use the same front reference for every face. Keep the cube level and the target face square to the camera.</p></div><div className="text-sm text-slate-400">{scannedCount} / 6 faces</div></div>
    <div className="grid xl:grid-cols-[1.1fr_.9fr] gap-6 mt-8">
      <section className="panel p-5 md:p-6"><h2 className="font-semibold text-lg">Camera</h2>
        <div className="relative mt-4 aspect-video rounded-xl overflow-hidden bg-black flex items-center justify-center">
          <video ref={videoRef} autoPlay playsInline muted className={`w-full h-full object-cover ${isCameraOn ? "" : "hidden"}`} />
          {!isCameraOn && <p className="text-slate-500">Camera is off</p>}{isCameraOn && <ScanGrid />}
        </div>
        <div className="mt-4"><label className="text-sm text-slate-400" htmlFor="face-select">Face to capture</label><select id="face-select" value={selectedFace} onChange={e => setSelectedFace(e.target.value)} className="field mt-2">{faces.map(f => <option key={f}>{f}{scanData[f] ? " · captured" : ""}</option>)}</select></div>
        <div className="flex gap-3 mt-4">{!isCameraOn ? <button className="button-primary flex-1" onClick={startCamera}>Start camera</button> : <><button className="button-primary flex-1" disabled={busy} onClick={captureFace}>{busy ? "Capturing…" : `Capture ${selectedFace}`}</button><button className="button-secondary" onClick={stopCamera}>Stop</button></>}</div>
        <p className="text-xs text-slate-500 mt-3"><b className="text-slate-300">{selectedFace} orientation:</b> {selectedFace === "Up" ? "Hold U facing the camera; B is the top row and F the bottom row." : selectedFace === "Down" ? "Hold D facing the camera; F is the top row and B the bottom row." : selectedFace === "Front" ? "Hold F facing the camera, U on top; R is on the right." : selectedFace === "Back" ? "Hold B facing the camera, U on top; R appears on the left." : selectedFace === "Right" ? "Hold R facing the camera, U on top; F appears on the left." : "Hold L facing the camera, U on top; F appears on the right."} Face order is U, R, F, D, L, B. Use grid rotation controls if the captured row orientation differs.</p>
        {status && <p role="status" className="text-emerald-400 text-sm mt-3">{status}</p>}{error && <p role="alert" className="text-red-400 text-sm mt-3">{error}</p>}
      </section>
      <section className="panel p-5 md:p-6"><div className="flex items-center justify-between"><h2 className="font-semibold text-lg">Registered faces</h2><button className="text-sm text-slate-400 hover:text-white" onClick={reset}>Reset</button></div>
        <div className="grid grid-cols-3 gap-2 mt-4">{faces.map(face => <button key={face} onClick={() => setSelectedFace(face)} className={`rounded-lg border p-3 text-left ${scanData[face] ? "border-emerald-500/40 bg-emerald-500/5" : selectedFace === face ? "border-blue-400 bg-blue-500/10" : "border-white/10 bg-white/[.02]"}`}><span className="font-medium">{face}</span><span className="block text-xs text-slate-500 mt-1">{scanData[face] ? "Captured · tap to rescan" : "Not captured"}</span></button>)}</div>
        <div className="h-1.5 bg-white/10 rounded-full mt-5"><div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${scannedCount / 6 * 100}%` }} /></div>
        <h3 className="text-sm font-semibold mt-6">Colour review</h3><p className="text-xs text-slate-500 mt-1">Select any sticker, then choose a colour. Centres define logical face colours.</p>
        <div className="grid sm:grid-cols-2 gap-3 mt-3 max-h-[46vh] overflow-y-auto pr-1">{faces.filter(f => scanData[f]).map(face => <div key={face} className="rounded-lg border border-white/10 p-3"><div className="flex gap-3 items-center"><span className="text-sm font-medium flex-1">{face}</span>{scanData[face].image && <img src={scanData[face].image} alt={`${face} captured crop`} className="w-10 h-10 rounded object-cover" />}<button aria-label={`Rotate ${face} grid counter-clockwise`} className="text-xs text-slate-300" onClick={() => rotateFace(face, false)}>↶</button><button aria-label={`Rotate ${face} grid clockwise`} className="text-xs text-slate-300" onClick={() => rotateFace(face, true)}>↷</button><button className="text-xs text-blue-300" onClick={() => setSelectedFace(face)}>Rescan</button></div><div className="grid grid-cols-3 gap-1 mt-2">{scanData[face].samples.map(s => <select aria-label={`${face} sticker ${s.index + 1} colour`} key={s.index} value={s.color} onChange={e => setSticker(face, s.index, e.target.value)} className="h-8 rounded border border-black/30 text-[10px] text-slate-900" style={{ backgroundColor: swatches[s.color] }} title={`${s.color}, confidence ${s.confidence ?? 0}`}><option value={s.color}>{s.color}</option>{palette.filter(c => c !== s.color).map(c => <option key={c} value={c}>{c}</option>)}</select>)}</div></div>)}</div>
        {faces.map(face => !scanData[face] && <button key={face} onClick={() => manualFace(face)} className="text-xs text-slate-500 hover:text-slate-300 mt-2 mr-3">Enter {face} manually</button>)}
        {scannedCount === 6 && <button onClick={onSolve} className="button-primary w-full mt-5">Review and solve →</button>}
      </section>
    </div>
  </main>;
}
export default Scanner;
