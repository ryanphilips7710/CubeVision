const API_URL = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

async function request(path, options) {
  const response = await fetch(`${API_URL}${path}`, options);
  let body;
  try { body = await response.json(); } catch { body = {}; }
  if (!response.ok) {
    const detail = typeof body.detail === "string" ? body.detail : [body.detail?.message, ...(body.detail?.errors || [])].filter(Boolean).join(": ");
    throw new Error(detail || `Request failed (${response.status})`);
  }
  return body;
}
export async function checkBackend() { try { return await request("/health"); } catch { return null; } }
export async function uploadFace(face, imageData) {
  const blob = await (await fetch(imageData)).blob();
  const form = new FormData(); form.append("face", face); form.append("image", blob, `${face}.jpg`);
  return request("/upload-face", { method: "POST", body: form });
}
export function classifyCube(faces) { return request("/classify-cube", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ faces }) }); }
export function validateCube(facelets) { return request("/validate-cube", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ facelets }) }); }
export function solveCube(facelets) { return request("/solve", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ facelets }) }); }
