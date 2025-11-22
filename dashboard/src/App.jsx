import React, { useEffect, useMemo, useState } from "react";
import { fetchSummary, fetchSessions } from "./api";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";
import { Line, Bar } from "react-chartjs-2";
import "./index.css";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend
);

function msToHours(ms) {
  return Math.round((ms / 3600000) * 100) / 100;
}

function formatTime(ts) {
  if (!ts) return "—";
  return new Date(ts).toLocaleString();
}

export default function App() {
  const [summary, setSummary] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDay, setSelectedDay] = useState(null);

  useEffect(() => {
    let alive = true;
    async function load() {
      setLoading(true);
      try {
        const s = await fetchSummary();
        const ses = await fetchSessions();
        if (!alive) return;
        setSummary(s);
        setSessions(ses || []);
        // default selected day = most recent day in byDay
        const days = s && s.byDay ? Object.keys(s.byDay).sort() : [];
        setSelectedDay(days.length ? days[days.length - 1] : null);
      } catch (e) {
        console.error(e);
      } finally {
        if (alive) setLoading(false);
      }
    }
    load();
    const id = setInterval(load, 5000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  const dayLabels = useMemo(() => {
    if (!summary || !summary.byDay) return [];
    return Object.keys(summary.byDay).sort();
  }, [summary]);

  const lineData = useMemo(() => {
    const labels = dayLabels;
    const data = labels.map((d) => Math.round((summary.byDay[d] || 0) / 60000)); // minutes
    return {
      labels,
      datasets: [
        {
          label: "Focus minutes per day",
          data,
          fill: true,
          tension: 0.3,
          borderWidth: 2,
          pointRadius: 3,
        },
      ],
    };
  }, [dayLabels, summary]);

  const topDomains = useMemo(() => {
    // from sessions: count domain occurrences
    const counter = {};
    for (const s of sessions) {
      for (const d of s.topDomains || []) {
        counter[d] = (counter[d] || 0) + 1;
      }
    }
    const arr = Object.entries(counter).sort((a, b) => b[1] - a[1]).slice(0, 8);
    return {
      labels: arr.map((x) => x[0]),
      values: arr.map((x) => x[1]),
    };
  }, [sessions]);

  const barData = useMemo(() => {
    return {
      labels: topDomains.labels,
      datasets: [
        {
          label: "Appearances in sessions",
          data: topDomains.values,
          borderRadius: 6,
          barThickness: 28,
        },
      ],
    };
  }, [topDomains]);

  // heatmap data: sessions by hour of day across last 7 days
  const heatmap = useMemo(() => {
    // build a map: day -> 24 hours -> minutes focused
    const map = {};
    for (const s of sessions) {
      const start = new Date(s.start || s.createdAt);
      const day = start.toISOString().slice(0, 10);
      const hour = start.getHours();
      map[day] = map[day] || Array(24).fill(0);
      const minutes = Math.round((s.durationMs || 0) / 60000);
      map[day][hour] += minutes;
    }
    const days = Object.keys(map).sort();
    return { map, days };
  }, [sessions]);

  if (loading) {
    return (
      <div className="dm-root">
        <div className="dm-container">
          <h2>FlowMate Dashboard</h2>
          <div className="dm-card">Loading…</div>
        </div>
      </div>
    );
  }

  return (
    <div className="dm-root">
      <div className="dm-container">
        <header className="dm-header">
          <div>
            <h1>FlowMate</h1>
            <p className="muted">Privacy-first focus analytics</p>
          </div>
          <div className="meta">
            <div className="kpi">
              <div className="kpi-number">
                {summary ? summary.totalSessions : 0}
              </div>
              <div className="kpi-label">Sessions</div>
            </div>
            <div className="kpi">
              <div className="kpi-number">
                {summary ? msToHours(summary.totalFocusMs) : 0}
              </div>
              <div className="kpi-label">Focus hours</div>
            </div>
            <div className="kpi">
              <div className="kpi-number">
                {summary && summary.typingBaseline ? summary.typingBaseline : "—"}
              </div>
              <div className="kpi-label">Typing baseline</div>
            </div>
          </div>
        </header>

        <main className="dm-grid">
          <section className="dm-card dm-wide">
            <h3>Focus trend (last days)</h3>
            <Line data={lineData} options={{ responsive: true, plugins: { legend: { display: false } } }} />
          </section>

          <section className="dm-card">
            <h3>Top distracting domains</h3>
            {topDomains.labels.length ? (
              <Bar data={barData} options={{ indexAxis: "y", plugins: { legend: { display: false } } }} />
            ) : (
              <div className="muted small">No domain data yet</div>
            )}
          </section>

          <section className="dm-card dm-heat">
            <h3>Focus heatmap (hours × days)</h3>
            <div className="heatmap">
              <div className="heatrow header">
                <div className="heatcell label">Day \ Hour</div>
                {Array.from({ length: 24 }).map((_, i) => (
                  <div key={i} className="heatcell hour label">
                    {i}
                  </div>
                ))}
              </div>

              {(heatmap.days.length ? heatmap.days : ["No data"]).map((day) => {
                const row = heatmap.map[day] || Array(24).fill(0);
                return (
                  <div className="heatrow" key={day}>
                    <div className="heatcell label">{day}</div>
                    {row.map((val, hour) => {
                      const intensity = Math.min(1, val / 60); // cap – 60 min = full
                      const bg = `rgba(37,99,235,${0.12 + intensity * 0.78})`;
                      return (
                        <div key={hour} title={`${val} min`} className="heatcell" style={{ background: bg }}>
                          {val ? val : ""}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
            <div className="muted small" style={{ marginTop: 8 }}>
              Heat = focused minutes in that hour. Brighter = more focus.
            </div>
          </section>

          <section className="dm-card dm-table">
            <h3>Recent sessions</h3>
            {sessions.length ? (
              <table className="sessions-table">
                <thead>
                  <tr>
                    <th>Start</th>
                    <th>Duration</th>
                    <th>Top domains</th>
                    <th>Rec. break</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.slice().reverse().slice(0, 12).map((s) => (
                    <tr key={s.id}>
                      <td>{formatTime(s.start)}</td>
                      <td>{Math.round((s.durationMs || 0) / 1000)}s</td>
                      <td>{(s.topDomains || []).slice(0, 3).join(", ") || "—"}</td>
                      <td>{s.recommendedBreak ? `${s.recommendedBreak.reason} (${s.recommendedBreak.lengthSec}s)` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="muted">No sessions recorded yet — start a session from the extension popup.</div>
            )}
          </section>
        </main>

        <footer className="dm-footer muted">
          <div>Privacy note: only lightweight session summaries are uploaded (no page content).</div>
          <div>
            Reference PS: <a href="file:///mnt/data/PS_merged.pdf" target="_blank" rel="noreferrer">PS_merged.pdf</a>
          </div>
        </footer>
      </div>
    </div>
  );
}
