import axios from "axios";
const BASE = "http://localhost:4000";
export async function fetchSummary() {
  const r = await axios.get(`${BASE}/api/summary`);
  return r.data;
}
export async function fetchSessions() {
  const r = await axios.get(`${BASE}/api/sessions`);
  return r.data;
}

