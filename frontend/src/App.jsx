import { useState } from "react";
import Sidebar from "./components/Sidebar";
import Dashboard from "./pages/Dashboard";
import Scanner from "./pages/Scanner";
import Solver from "./pages/Solver";

export default function App() {
  const [page, setPage] = useState("dashboard");
  const [scanData, setScanData] = useState({});
  const [facelets, setFacelets] = useState("");
  const [logicalColors, setLogicalColors] = useState(null);
  return <div className="flex min-h-screen bg-[#0b0d12] text-white"><Sidebar currentPage={page} onNavigate={setPage} />
    {page === "dashboard" && <Dashboard onStartScanning={() => setPage("scanner")} onOpenSolver={() => setPage("solver")} />}
    {page === "scanner" && <Scanner onBack={() => setPage("dashboard")} onSolve={() => setPage("solver")} scanData={scanData} setScanData={setScanData} />}
    {page === "solver" && <Solver onBack={() => setPage("scanner")} scanData={scanData} setScanData={setScanData} facelets={facelets} setFacelets={setFacelets} logicalColors={logicalColors} setLogicalColors={setLogicalColors} />}
  </div>;
}
