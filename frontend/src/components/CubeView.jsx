import { useEffect, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";

const defaults = { U: "#ffffff", R: "#f5222d", F: "#00c853", D: "#ffeb00", L: "#ff7900", B: "#1677ff", "?": "#555" };
const observed = { white: "#ffffff", red: "#f5222d", green: "#00c853", yellow: "#ffeb00", orange: "#ff7900", blue: "#1677ff" };
const rgbHex = rgb => `#${rgb.map(v => Math.max(0, Math.min(255, Number(v))).toString(16).padStart(2, "0")).join("")}`;
function Sticker({ n, color, colors }) {
  const pos = n.map(v => v * .515);
  // PlaneGeometry faces +Z by default: rotate its normal toward all six outer faces.
  const rotation = n[0] ? [0, n[0] > 0 ? Math.PI / 2 : -Math.PI / 2, 0]
    : n[1] ? [n[1] > 0 ? -Math.PI / 2 : Math.PI / 2, 0, 0]
    : [0, n[2] < 0 ? Math.PI : 0, 0];
  return <mesh position={pos} rotation={rotation}><planeGeometry args={[.78, .78]} /><meshStandardMaterial color={colors[color] || defaults[color] || defaults["?"]} roughness={.72} /></mesh>;
}
function Cubie({ cubie, index, colors }) { return <group key={index} position={cubie.p.map(v => v * .98)}><mesh><boxGeometry args={[.94, .94, .94]} /><meshStandardMaterial color="#15181e" roughness={.8} /></mesh>{cubie.stickers.map((s, i) => <Sticker key={i} n={s.n} color={s.color} colors={colors} />)}</group>; }
function AnimatedLayer({ state, move, duration, active, colors, onComplete }) {
  const ref = useRef(null), elapsed = useRef(0), completed = useRef(false);
  const vectors = { U: [0, 1, 0], D: [0, -1, 0], R: [1, 0, 0], L: [-1, 0, 0], F: [0, 0, 1], B: [0, 0, -1] };
  useEffect(() => { elapsed.current = 0; completed.current = false; if (ref.current) ref.current.rotation.set(0, 0, 0); }, [move]);
  useFrame((_, delta) => { if (!ref.current || !active || !move || completed.current) return; elapsed.current = Math.min(duration, elapsed.current + delta * 1000); const amount = elapsed.current / duration * (move.endsWith("2") ? Math.PI : Math.PI / 2) * (move.endsWith("'") ? 1 : -1); const axis = vectors[move[0]]; ref.current.rotation.set(axis[0] * amount, axis[1] * amount, axis[2] * amount); if (elapsed.current >= duration) { completed.current = true; onComplete(); } });
  if (!move) return null;
  const axis = vectors[move[0]];
  const rotating = state.filter(c => c.p.reduce((sum, v, i) => sum + v * axis[i], 0) === 1);
  return <group ref={ref}>{rotating.map((c, i) => <Cubie key={i} cubie={c} index={i} colors={colors} />)}</group>;
}
export default function CubeView({ state, move, moveIndex, duration, playing, logicalColors, onMoveComplete }) {
  const colors = logicalColors ? Object.fromEntries(Object.entries(logicalColors).map(([face, color]) => [face, Array.isArray(color) ? rgbHex(color) : observed[color]])) : defaults;
  const normal = move ? { U:[0,1,0], D:[0,-1,0], R:[1,0,0], L:[-1,0,0], F:[0,0,1], B:[0,0,-1] }[move[0]] : [];
  const rotating = move ? state.filter(c => c.p.reduce((sum, v, i) => sum + v * normal[i], 0) === 1) : [];
  return <div className="h-[330px] md:h-[430px] rounded-xl bg-[#0c0e12] overflow-hidden" aria-label="Interactive 3D cube. Drag to orbit and scroll to zoom."><Canvas camera={{ position: [5.2, 4.2, 5.5], fov: 42 }} dpr={[1, 1.5]}><color attach="background" args={["#0c0e12"]} /><ambientLight intensity={1.2} /><directionalLight position={[5, 7, 4]} intensity={2} />{state.filter(c => !rotating.includes(c)).map((c, i) => <Cubie key={i} cubie={c} index={i} colors={colors} />)}<AnimatedLayer key={move ? `${move}-${moveIndex}` : "idle"} state={state} move={move} duration={duration} active={playing} colors={colors} onComplete={onMoveComplete} /><OrbitControls makeDefault enableDamping minDistance={4} maxDistance={11} /></Canvas></div>;
}
