/**
 * App.jsx — Sarcasm-Aware Sentiment Analyzer
 * Fully upgraded: platform selector, image upload, sarcasm intensity,
 * confidence score, explainability, bell notifications, View All modal,
 * localStorage persistence, backend integration.
 */
import { useState, useEffect, useRef, createContext, useContext, useCallback } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar,
} from "recharts";

const API = "http://localhost:5000";

// ── Persistence context ────────────────────────────────────
const AppContext = createContext(null);
function useApp() { return useContext(AppContext); }

function AppProvider({ children }) {
  const [recent, setRecent] = useState(() => {
    try { return JSON.parse(localStorage.getItem("sa_recent") || "[]"); } catch { return []; }
  });
  const [notifications, setNotifications] = useState(() => {
    try { return JSON.parse(localStorage.getItem("sa_notifs") || "[]"); } catch { return []; }
  });

  const addResult = useCallback((r) => {
    const entry = {
      id: Date.now(),
      text: r.text,
      sentiment: r.adjustedSentiment || r.sentiment,
      sarcasm: r.sarcasm,
      sarcasm_intensity: r.sarcasm_intensity || "—",
      confidence: r.confidence,
      platform: r.platform || "reviews",
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      full: r,
    };
    setRecent(prev => {
      const next = [entry, ...prev].slice(0, 50);
      localStorage.setItem("sa_recent", JSON.stringify(next));
      return next;
    });
    setNotifications(prev => {
      const note = {
        id: Date.now(),
        text: `New analysis: "${r.text.slice(0, 40)}…"`,
        sentiment: entry.sentiment,
        time: entry.time,
        read: false,
      };
      const next = [note, ...prev].slice(0, 20);
      localStorage.setItem("sa_notifs", JSON.stringify(next));
      return next;
    });
  }, []);

  const markAllRead = useCallback(() => {
    setNotifications(prev => {
      const next = prev.map(n => ({ ...n, read: true }));
      localStorage.setItem("sa_notifs", JSON.stringify(next));
      return next;
    });
  }, []);

  const clearRecent = useCallback(() => {
    setRecent([]);
    localStorage.removeItem("sa_recent");
  }, []);

  return (
    <AppContext.Provider value={{ recent, addResult, clearRecent, notifications, markAllRead }}>
      {children}
    </AppContext.Provider>
  );
}

// ── Design tokens ──────────────────────────────────────────
const C = {
  bg: "#f8fafc", card: "#fff", border: "#e5e7eb",
  text: "#0f172a", muted: "#64748b", hint: "#94a3b8",
  green: "#16a34a", greenBg: "#f0fdf4", greenBorder: "#bbf7d0",
  red: "#dc2626",   redBg:   "#fef2f2", redBorder:   "#fecaca",
  yellow: "#d97706",yellowBg:"#fffbeb", yellowBorder:"#fde68a",
  purple: "#7c3aed",purpleBg:"#f5f3ff", purpleBorder:"#ddd6fe",
  blue: "#2563eb",  blueBg:  "#eff6ff",
};

const sentColor  = s => s === "Positive" ? C.green  : s === "Negative" ? C.red    : C.yellow;
const sentBg     = s => s === "Positive" ? C.greenBg: s === "Negative" ? C.redBg  : C.yellowBg;
const sentBorder = s => s === "Positive" ? C.greenBorder : s === "Negative" ? C.redBorder : C.yellowBorder;
const intensityColor = i => i === "High" ? C.red : i === "Medium" ? C.yellow : C.green;

// ── Tiny shared components ─────────────────────────────────
function Card({ children, style = {} }) {
  const [hov, setHov] = useState(false);
  return (
    <div onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12,
        padding: "20px 24px", transition: "box-shadow .2s",
        boxShadow: hov ? "0 4px 20px rgba(0,0,0,.08)" : "0 1px 3px rgba(0,0,0,.04)", ...style }} >
      {children}
    </div>
  );
}

function Badge({ value }) {
  return (
    <span style={{ display: "inline-block", padding: "2px 10px", borderRadius: 20,
      fontSize: 11, fontWeight: 700, letterSpacing: ".03em",
      background: sentBg(value), color: sentColor(value), border: `1px solid ${sentBorder(value)}` }}>
      {value}
    </span>
  );
}

function SarcasmBadge({ value }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4,
      padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 600,
      background: value ? C.purpleBg : "#f8fafc",
      color: value ? C.purple : C.hint, border: `1px solid ${value ? C.purpleBorder : C.border}` }}>
      {value ? "⊕ Yes" : "○ No"}
    </span>
  );
}

function IntensityBar({ score, intensity }) {
  const pct = Math.round((score || 0) * 100);
  const col  = intensityColor(intensity);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
        <span style={{ color: C.muted }}>Sarcasm intensity</span>
        <span style={{ color: col, fontWeight: 700 }}>{pct}% — {intensity || "—"}</span>
      </div>
      <div style={{ height: 6, background: "#f1f5f9", borderRadius: 4 }}>
        <div style={{ height: "100%", width: `${pct}%`, background: col, borderRadius: 4, transition: "width .5s" }} />
      </div>
    </div>
  );
}

function ConfidencePill({ value }) {
  if (!value) return null;
  const pct = Math.round(value * 100);
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 5,
      padding: "3px 12px", borderRadius: 20, fontSize: 12, fontWeight: 600,
      background: C.blueBg, color: C.blue, border: `1px solid #bfdbfe` }}>
      ◎ Confidence: {pct}%
    </span>
  );
}

// ── Platform selector ──────────────────────────────────────
function PlatformSelector({ value, onChange }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <span style={{ fontSize: 12, color: C.muted, fontWeight: 500, whiteSpace: "nowrap" }}>Platform:</span>
      <select value={value} onChange={e => onChange(e.target.value)}
        style={{ background: "#f8fafc", border: `1px solid ${C.border}`, borderRadius: 8,
          padding: "6px 10px", fontSize: 12, color: C.text, outline: "none",
          cursor: "pointer", fontFamily: "inherit" }}>
        <option value="reviews">🛒 Reviews</option>
        <option value="twitter">🐦 Twitter</option>
        <option value="news">📰 News</option>
      </select>
    </div>
  );
}

// ── Image upload component ─────────────────────────────────
function ImageUpload({ onResult, platform }) {
  const [preview, setPreview]     = useState(null);
  const [loading, setLoading]     = useState(false);
  const [extracted, setExtracted] = useState("");
  const [error, setError]         = useState("");
  const fileRef = useRef();

  const handleFile = async (file) => {
    if (!file) return;
    setPreview(URL.createObjectURL(file));
    setExtracted(""); setError(""); setLoading(true);
    const form = new FormData();
    form.append("image", file);
    form.append("platform", platform);
    try {
      const res  = await fetch(`${API}/analyze-image`, { method: "POST", body: form });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setExtracted(data.extracted_text || "");
      onResult({ ...data.analysis, text: data.extracted_text || "(image text)" });
    } catch (e) {
      setError(e.message || "OCR failed. Make sure pytesseract is installed.");
    } finally { setLoading(false); }
  };

  const onDrop = (e) => {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f && f.type.startsWith("image/")) handleFile(f);
  };

  return (
    <Card style={{ padding: 0, overflow: "hidden" }}>
      <div style={{ padding: "16px 20px", borderBottom: `1px solid #f1f5f9` }}>
        <span style={{ fontSize: 14, fontWeight: 600, color: C.text }}>Image Analysis (OCR)</span>
        <span style={{ fontSize: 12, color: C.hint, marginLeft: 8 }}>Upload an image containing text</span>
      </div>
      <div style={{ padding: "16px 20px" }}>
        {/* Drop zone */}
        <div onDrop={onDrop} onDragOver={e => e.preventDefault()}
          onClick={() => fileRef.current.click()}
          style={{ border: `2px dashed ${C.border}`, borderRadius: 10, padding: "24px",
            textAlign: "center", cursor: "pointer", background: "#f8fafc",
            transition: "border-color .15s" }}
          onMouseEnter={e => e.currentTarget.style.borderColor = "#93c5fd"}
          onMouseLeave={e => e.currentTarget.style.borderColor = C.border}>
          <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }}
            onChange={e => handleFile(e.target.files[0])} />
          <div style={{ fontSize: 28, marginBottom: 8 }}>🖼️</div>
          <div style={{ fontSize: 13, color: C.muted, fontWeight: 500 }}>
            {loading ? "Extracting text…" : "Click or drag an image here"}
          </div>
          <div style={{ fontSize: 11, color: C.hint, marginTop: 4 }}>PNG, JPG, JPEG supported</div>
        </div>

        {/* Preview */}
        {preview && (
          <div style={{ marginTop: 14, display: "flex", gap: 16, alignItems: "flex-start" }}>
            <img src={preview} alt="preview"
              style={{ width: 120, height: 90, objectFit: "cover", borderRadius: 8, border: `1px solid ${C.border}` }} />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 11, color: C.muted, fontWeight: 500, textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 6 }}>
                Extracted Text
              </div>
              {loading
                ? <div style={{ fontSize: 13, color: C.hint }}>Running OCR…</div>
                : extracted
                  ? <div style={{ fontSize: 13, color: C.text, lineHeight: 1.6, background: "#f8fafc",
                      border: `1px solid ${C.border}`, borderRadius: 8, padding: "8px 12px" }}>{extracted}</div>
                  : <div style={{ fontSize: 13, color: C.hint }}>No text extracted yet</div>
              }
            </div>
          </div>
        )}

        {error && (
          <div style={{ marginTop: 10, padding: "8px 12px", background: C.redBg,
            border: `1px solid ${C.redBorder}`, borderRadius: 8, fontSize: 12, color: C.red }}>
            ⚠ {error}
          </div>
        )}
      </div>
    </Card>
  );
}

// ── Rich explanation panel ─────────────────────────────────
function ExplanationPanel({ explanation }) {
  const [open, setOpen] = useState(true);
  if (!explanation) return null;

  const posWords  = explanation.positive_words  || explanation.positiveWords  || [];
  const negWords  = explanation.negative_words  || [];
  const triggers  = explanation.sarcasm_triggers || explanation.sarcasmTriggers || [];
  const reasoning = explanation.reasoning || "";

  return (
    <Card>
      <button onClick={() => setOpen(o => !o)} style={{
        display: "flex", justifyContent: "space-between", alignItems: "center",
        width: "100%", background: "none", border: "none", cursor: "pointer",
        padding: 0, fontFamily: "inherit", color: C.text, fontSize: 13, fontWeight: 600 }}>
        <span>Why this result?</span>
        <span style={{ color: C.hint, transition: "transform .2s", display: "inline-block",
          transform: open ? "rotate(90deg)" : "none" }}>›</span>
      </button>
      {open && (
        <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 10,
          paddingLeft: 14, borderLeft: `2px solid #f1f5f9` }}>
          {posWords.length > 0 && (
            <div style={{ fontSize: 13, color: C.muted }}>
              <span style={{ color: C.hint, marginRight: 4 }}>●</span>Positive words:{" "}
              {posWords.map((w, i) => (
                <span key={i} style={{ color: C.green, fontWeight: 600,
                  background: C.greenBg, padding: "1px 6px", borderRadius: 4, marginRight: 4 }}>{w}</span>
              ))}
            </div>
          )}
          {negWords.length > 0 && (
            <div style={{ fontSize: 13, color: C.muted }}>
              <span style={{ color: C.hint, marginRight: 4 }}>●</span>Negative words:{" "}
              {negWords.map((w, i) => (
                <span key={i} style={{ color: C.red, fontWeight: 600,
                  background: C.redBg, padding: "1px 6px", borderRadius: 4, marginRight: 4 }}>{w}</span>
              ))}
            </div>
          )}
          {triggers.length > 0 && (
            <div style={{ fontSize: 13, color: C.muted }}>
              <span style={{ color: C.hint, marginRight: 4 }}>●</span>Sarcasm triggers:{" "}
              {triggers.map((w, i) => (
                <span key={i} style={{ color: C.purple, fontWeight: 600,
                  background: C.purpleBg, padding: "1px 6px", borderRadius: 4, marginRight: 4 }}>{w}</span>
              ))}
            </div>
          )}
          {reasoning && (
            <div style={{ fontSize: 13, color: "#374151", background: "#f8fafc",
              border: `1px solid ${C.border}`, borderRadius: 8, padding: "8px 12px", lineHeight: 1.6 }}>
              {reasoning}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

// ── Result cards ───────────────────────────────────────────
function ResultSection({ result, showCopy = true }) {
  const [copied, setCopied] = useState(false);
  if (!result) return null;

  const copy = () => {
    const t = `Text: ${result.text}\nSarcasm: ${result.sarcasm}\nIntensity: ${result.sarcasm_intensity}\nRaw: ${result.sentiment}\nFinal: ${result.adjustedSentiment}\nConfidence: ${Math.round((result.confidence||0)*100)}%`;
    navigator.clipboard.writeText(t).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, animation: "fadeUp .25s ease" }}>
      {/* 3 result cards */}
      <div style={{ display: "flex", gap: 14 }}>
        {[
          { label: "Raw Sentiment",           value: result.sentiment,           color: sentColor(result.sentiment) },
          { label: "Sarcasm Detected",        value: result.sarcasm ? "Yes" : "No", color: result.sarcasm ? C.purple : C.green, sub: `Score: ${Math.round((result.sarcasm_score||result.confidence||0)*100)}%` },
          { label: "Final Adjusted Sentiment",value: result.adjustedSentiment,   color: sentColor(result.adjustedSentiment) },
        ].map(c => (
          <Card key={c.label} style={{ flex: 1 }}>
            <div style={{ color: C.hint, fontSize: 11, fontWeight: 500, textTransform: "uppercase", letterSpacing: ".06em" }}>{c.label}</div>
            <div style={{ color: c.color, fontSize: 22, fontWeight: 700, letterSpacing: "-.01em", marginTop: 10 }}>{c.value}</div>
            {c.sub && <div style={{ color: C.hint, fontSize: 11, marginTop: 4 }}>{c.sub}</div>}
          </Card>
        ))}
      </div>

      {/* Intensity bar + confidence + copy */}
      <Card>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <IntensityBar score={result.sarcasm_score || result.confidence || 0} intensity={result.sarcasm_intensity} />
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <ConfidencePill value={result.confidence} />
            {showCopy && (
              <button onClick={copy} style={{ background: "#f8fafc", border: `1px solid ${C.border}`,
                borderRadius: 6, padding: "4px 12px", fontSize: 12, color: C.muted,
                cursor: "pointer", fontFamily: "inherit" }}>
                {copied ? "✓ Copied" : "Copy result"}
              </button>
            )}
          </div>
        </div>
      </Card>

      <ExplanationPanel explanation={result.explanation} />
    </div>
  );
}

// ── Analyzer input ─────────────────────────────────────────
function AnalyzerInput({ onResult }) {
  const [text,     setText]     = useState("");
  const [platform, setPlatform] = useState("reviews");
  const [loading,  setLoading]  = useState(false);
  const [hint,     setHint]     = useState("");
  const [error,    setError]    = useState("");

  const SAMPLES = [
    "I love Mondays!", "This is just what I needed...",
    "Sure, that's exactly what I wanted.", "Scientists discover cure for cancer",
    "Oh wow, another brilliant idea from management",
  ];

  const updateHint = (val) => {
    if (!val.trim()) { setHint(""); return; }
    const l = val.toLowerCase();
    const sarcWords = ["sure","yeah","oh wow","obviously","brilliant","clearly","love mondays","needed"];
    setHint(sarcWords.some(w => l.includes(w)) ? "⚠ Possible sarcasm detected" : "✓ Looks genuine");
  };

  const analyze = async (t) => {
    const input = (t || text).trim();
    if (!input) return;
    setText(input); setLoading(true); setError(""); updateHint(input);
    try {
      const res  = await fetch(`${API}/analyze`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: input, platform }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      onResult({ ...data, text: input });
    } catch (e) {
      setError("Could not reach backend. Make sure app.py is running on port 5000.");
    } finally { setLoading(false); }
  };

  return (
    <Card>
      {/* Input row */}
      <div style={{ display: "flex", gap: 10 }}>
        <div style={{ flex: 1 }}>
          <textarea value={text}
            onChange={e => { setText(e.target.value); updateHint(e.target.value); }}
            onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); analyze(); } }}
            placeholder="Type a headline or sentence to analyze…" rows={2}
            style={{ width: "100%", background: "#f8fafc", border: `1px solid ${C.border}`, borderRadius: 8,
              padding: "10px 14px", resize: "none", color: C.text, fontSize: 14,
              fontFamily: "inherit", outline: "none", lineHeight: 1.6, transition: "border .15s", boxSizing: "border-box" }}
            onFocus={e => e.target.style.borderColor = "#3b82f6"}
            onBlur={e => e.target.style.borderColor = C.border}
          />
          {hint && text.trim() && (
            <div style={{ fontSize: 11, color: hint.startsWith("⚠") ? C.yellow : C.green,
              marginTop: 4, paddingLeft: 2, fontWeight: 500 }}>{hint}</div>
          )}
        </div>
        <button onClick={() => analyze()} disabled={loading || !text.trim()} style={{
          background: "#3b82f6", color: "#fff", border: "none", borderRadius: 8,
          padding: "0 22px", fontSize: 13, fontWeight: 600, fontFamily: "inherit",
          cursor: loading || !text.trim() ? "not-allowed" : "pointer",
          opacity: loading || !text.trim() ? .5 : 1, alignSelf: "flex-start", height: 42,
          display: "flex", alignItems: "center", gap: 6, whiteSpace: "nowrap", transition: "all .15s" }}>
          {loading
            ? <><span style={{ display: "inline-block", animation: "spin .8s linear infinite" }}>⟳</span> Analyzing</>
            : "Analyze →"}
        </button>
      </div>

      {/* Platform + samples row */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12, flexWrap: "wrap", gap: 8 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {SAMPLES.map(s => (
            <button key={s} onClick={() => analyze(s)} style={{
              background: "#f8fafc", border: `1px solid ${C.border}`, borderRadius: 20,
              padding: "3px 12px", fontSize: 12, color: C.muted, cursor: "pointer",
              fontFamily: "inherit", transition: "all .15s" }}
              onMouseEnter={e => { e.currentTarget.style.background = "#f1f5f9"; e.currentTarget.style.borderColor = "#cbd5e1"; }}
              onMouseLeave={e => { e.currentTarget.style.background = "#f8fafc"; e.currentTarget.style.borderColor = C.border; }}
            >{s}</button>
          ))}
        </div>
        <PlatformSelector value={platform} onChange={setPlatform} />
      </div>

      {error && (
        <div style={{ marginTop: 10, padding: "8px 12px", background: C.redBg,
          border: `1px solid ${C.redBorder}`, borderRadius: 8, fontSize: 12, color: C.red }}>⚠ {error}</div>
      )}
    </Card>
  );
}

// ── Recent table ───────────────────────────────────────────
function RecentTable({ items, onViewAll }) {
  return (
    <Card style={{ padding: 0, overflow: "hidden" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center",
        padding: "16px 20px", borderBottom: `1px solid #f1f5f9` }}>
        <span style={{ color: C.text, fontSize: 14, fontWeight: 600 }}>Recent Analyses</span>
        <button onClick={onViewAll} style={{ background: "none", border: "none", color: "#3b82f6",
          fontSize: 12, cursor: "pointer", fontFamily: "inherit", fontWeight: 500 }}>View All →</button>
      </div>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ background: "#f8fafc" }}>
            {["Text", "Sentiment", "Sarcasm", "Intensity", "Time"].map(h => (
              <th key={h} style={{ padding: "9px 16px", textAlign: "left", fontSize: 11,
                fontWeight: 500, color: C.hint, textTransform: "uppercase", letterSpacing: ".06em" }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.slice(0, 6).map((row, i) => (
            <tr key={row.id || i} style={{ borderTop: `1px solid #f8fafc`, transition: "background .15s" }}
              onMouseEnter={e => e.currentTarget.style.background = "#f8fafc"}
              onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
              <td style={{ padding: "11px 16px", color: "#374151", fontSize: 13,
                maxWidth: 200, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{row.text}</td>
              <td style={{ padding: "11px 16px" }}><Badge value={row.sentiment} /></td>
              <td style={{ padding: "11px 16px" }}><SarcasmBadge value={row.sarcasm} /></td>
              <td style={{ padding: "11px 16px" }}>
                {row.sarcasm_intensity && row.sarcasm_intensity !== "—" ? (
                  <span style={{ fontSize: 11, fontWeight: 700, color: intensityColor(row.sarcasm_intensity) }}>
                    {row.sarcasm_intensity}
                  </span>
                ) : <span style={{ color: C.hint, fontSize: 12 }}>—</span>}
              </td>
              <td style={{ padding: "11px 16px", color: C.hint, fontSize: 12 }}>{row.time}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {items.length === 0 && (
        <div style={{ padding: "28px 20px", textAlign: "center", color: C.hint, fontSize: 13 }}>
          No analyses yet. Try typing something above!
        </div>
      )}
    </Card>
  );
}

// ── View All modal ─────────────────────────────────────────
function ViewAllModal({ items, onClose, onClear }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.3)", zIndex: 100,
      display: "flex", alignItems: "center", justifyContent: "center" }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div style={{ background: C.card, borderRadius: 14, width: "min(860px, 95vw)",
        maxHeight: "80vh", display: "flex", flexDirection: "column",
        boxShadow: "0 20px 60px rgba(0,0,0,.15)", overflow: "hidden" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center",
          padding: "18px 24px", borderBottom: `1px solid ${C.border}` }}>
          <span style={{ fontSize: 16, fontWeight: 700, color: C.text }}>All Analyses ({items.length})</span>
          <div style={{ display: "flex", gap: 10 }}>
            <button onClick={onClear} style={{ background: C.redBg, border: `1px solid ${C.redBorder}`,
              borderRadius: 7, padding: "5px 12px", fontSize: 12, color: C.red, cursor: "pointer", fontFamily: "inherit" }}>
              Clear all
            </button>
            <button onClick={onClose} style={{ background: "#f1f5f9", border: `1px solid ${C.border}`,
              borderRadius: 7, padding: "5px 12px", fontSize: 12, color: C.muted, cursor: "pointer", fontFamily: "inherit" }}>
              ✕ Close
            </button>
          </div>
        </div>
        <div style={{ overflowY: "auto", flex: 1 }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead style={{ position: "sticky", top: 0, background: "#f8fafc", zIndex: 1 }}>
              <tr>
                {["#", "Text", "Sentiment", "Sarcasm", "Intensity", "Confidence", "Platform", "Time"].map(h => (
                  <th key={h} style={{ padding: "10px 16px", textAlign: "left", fontSize: 11,
                    fontWeight: 500, color: C.hint, textTransform: "uppercase", letterSpacing: ".05em",
                    borderBottom: `1px solid ${C.border}` }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.map((row, i) => (
                <tr key={row.id || i} style={{ borderTop: `1px solid #f8fafc` }}
                  onMouseEnter={e => e.currentTarget.style.background = "#f8fafc"}
                  onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
                  <td style={{ padding: "10px 16px", color: C.hint, fontSize: 12 }}>{i + 1}</td>
                  <td style={{ padding: "10px 16px", color: "#374151", fontSize: 13, maxWidth: 220,
                    overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{row.text}</td>
                  <td style={{ padding: "10px 16px" }}><Badge value={row.sentiment} /></td>
                  <td style={{ padding: "10px 16px" }}><SarcasmBadge value={row.sarcasm} /></td>
                  <td style={{ padding: "10px 16px" }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: intensityColor(row.sarcasm_intensity) }}>
                      {row.sarcasm_intensity || "—"}
                    </span>
                  </td>
                  <td style={{ padding: "10px 16px", color: C.blue, fontSize: 12, fontWeight: 600 }}>
                    {row.confidence ? `${Math.round(row.confidence * 100)}%` : "—"}
                  </td>
                  <td style={{ padding: "10px 16px" }}>
                    <span style={{ fontSize: 11, background: "#f1f5f9", borderRadius: 6,
                      padding: "2px 8px", color: C.muted, fontWeight: 500 }}>
                      {row.platform || "reviews"}
                    </span>
                  </td>
                  <td style={{ padding: "10px 16px", color: C.hint, fontSize: 12 }}>{row.time}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {items.length === 0 && (
            <div style={{ padding: 40, textAlign: "center", color: C.hint }}>No analyses yet.</div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Notification dropdown ──────────────────────────────────
function NotificationDropdown({ notifications, onMarkRead, onClose }) {
  const unread = notifications.filter(n => !n.read).length;
  return (
    <div style={{ position: "absolute", top: "calc(100% + 8px)", right: 0, width: 320,
      background: C.card, border: `1px solid ${C.border}`, borderRadius: 12,
      boxShadow: "0 8px 30px rgba(0,0,0,.12)", zIndex: 200, overflow: "hidden" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center",
        padding: "14px 16px", borderBottom: `1px solid #f1f5f9` }}>
        <span style={{ fontWeight: 600, fontSize: 14, color: C.text }}>
          Notifications {unread > 0 && <span style={{ background: "#ef4444", color: "#fff",
            fontSize: 10, borderRadius: "50%", padding: "1px 5px", marginLeft: 4 }}>{unread}</span>}
        </span>
        <div style={{ display: "flex", gap: 8 }}>
          {unread > 0 && <button onClick={onMarkRead} style={{ background: "none", border: "none",
            fontSize: 11, color: "#3b82f6", cursor: "pointer", fontFamily: "inherit" }}>Mark all read</button>}
          <button onClick={onClose} style={{ background: "none", border: "none",
            fontSize: 13, color: C.hint, cursor: "pointer" }}>✕</button>
        </div>
      </div>
      <div style={{ maxHeight: 280, overflowY: "auto" }}>
        {notifications.length === 0
          ? <div style={{ padding: "24px 16px", textAlign: "center", color: C.hint, fontSize: 13 }}>No notifications yet</div>
          : notifications.map((n, i) => (
            <div key={i} style={{ padding: "12px 16px", borderBottom: `1px solid #f8fafc`,
              background: n.read ? "transparent" : "#f8fafc" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <span style={{ fontSize: 12, color: n.read ? C.muted : C.text, lineHeight: 1.5 }}>{n.text}</span>
                {!n.read && <span style={{ width: 6, height: 6, borderRadius: "50%",
                  background: "#3b82f6", flexShrink: 0, marginTop: 4 }} />}
              </div>
              <div style={{ fontSize: 11, color: C.hint, marginTop: 3 }}>{n.time}</div>
            </div>
          ))
        }
      </div>
    </div>
  );
}

// ── Sidebar ────────────────────────────────────────────────
const MENU = [
  { id: "dashboard", label: "Dashboard",      icon: "⊞" },
  { id: "analyzer",  label: "Analyzer",       icon: "⊙" },
  { id: "insights",  label: "Model Insights", icon: "◎" },
  { id: "about",     label: "About",          icon: "≡" },
];

function Sidebar({ active, setActive }) {
  return (
    <aside style={{ width: 220, minHeight: "100vh", background: C.card,
      borderRight: `1px solid ${C.border}`, display: "flex", flexDirection: "column",
      padding: "24px 12px", position: "fixed", top: 0, left: 0, zIndex: 30 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "0 8px 32px" }}>
        <div style={{ width: 32, height: 32, borderRadius: 8, background: "#f1f5f9",
          border: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>😏</div>
        <span style={{ color: C.text, fontWeight: 700, fontSize: 14, letterSpacing: "-.01em" }}>Sentiment Analyzer</span>
      </div>
      {MENU.map(m => (
        <button key={m.id} onClick={() => setActive(m.id)} style={{
          display: "flex", alignItems: "center", gap: 10, padding: "9px 12px",
          borderRadius: 8, border: "none", cursor: "pointer", width: "100%", textAlign: "left",
          background: active === m.id ? "#f1f5f9" : "transparent",
          color: active === m.id ? C.text : C.muted, fontFamily: "inherit",
          fontSize: 13, fontWeight: active === m.id ? 600 : 400, transition: "all .15s", marginBottom: 2 }}
          onMouseEnter={e => { if (active !== m.id) e.currentTarget.style.background = "#f8fafc"; }}
          onMouseLeave={e => { if (active !== m.id) e.currentTarget.style.background = "transparent"; }}>
          <span style={{ fontSize: 15, opacity: .7 }}>{m.icon}</span>{m.label}
        </button>
      ))}
      <div style={{ marginTop: "auto", padding: "0 8px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8,
          padding: "10px 0", borderTop: `1px solid #f1f5f9` }}>
          <div style={{ width: 30, height: 30, borderRadius: "50%", background: "#e2e8f0",
            display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, color: C.muted, fontWeight: 600 }}>S</div>
          <div style={{ lineHeight: 1.3 }}>
            <div style={{ color: C.text, fontSize: 12, fontWeight: 600 }}>Student</div>
            <div style={{ color: C.hint, fontSize: 11 }}>ML Project</div>
          </div>
        </div>
      </div>
    </aside>
  );
}

// ── Topbar ─────────────────────────────────────────────────
function Topbar() {
  const { notifications, markAllRead } = useApp();
  const [showNotif, setShowNotif] = useState(false);
  const unread = notifications.filter(n => !n.read).length;
  const bellRef = useRef();

  useEffect(() => {
    const handler = (e) => { if (bellRef.current && !bellRef.current.contains(e.target)) setShowNotif(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <header style={{ height: 56, background: C.card, borderBottom: `1px solid ${C.border}`,
      display: "flex", alignItems: "center", justifyContent: "space-between",
      padding: "0 28px", position: "fixed", top: 0, left: 220, right: 0, zIndex: 20 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, background: "#f8fafc",
        border: `1px solid ${C.border}`, borderRadius: 8, padding: "6px 14px", width: 300 }}>
        <span style={{ color: C.hint, fontSize: 13 }}>🔍</span>
        <input placeholder="Search analyses..." style={{ background: "none", border: "none", outline: "none",
          color: C.text, fontSize: 13, width: "100%", fontFamily: "inherit" }} />
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        {/* Bell */}
        <div ref={bellRef} style={{ position: "relative", cursor: "pointer" }} onClick={() => setShowNotif(o => !o)}>
          <span style={{ fontSize: 18, color: C.hint }}>🔔</span>
          {unread > 0 && (
            <span style={{ position: "absolute", top: -2, right: -2, width: 16, height: 16,
              background: "#ef4444", borderRadius: "50%", border: "2px solid #fff",
              fontSize: 9, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700 }}>
              {unread > 9 ? "9+" : unread}
            </span>
          )}
          {showNotif && (
            <NotificationDropdown notifications={notifications}
              onMarkRead={() => { markAllRead(); }}
              onClose={() => setShowNotif(false)} />
          )}
        </div>
        {/* Avatar */}
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 32, height: 32, borderRadius: "50%", background: "#3b82f6",
            display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 13, fontWeight: 700 }}>G</div>
          <div style={{ lineHeight: 1.3 }}>
            <div style={{ color: C.text, fontSize: 13, fontWeight: 600 }}>Guy Hawkns</div>
            <div style={{ color: C.hint, fontSize: 11 }}>Admin</div>
          </div>
          <span style={{ color: C.hint, fontSize: 11 }}>▾</span>
        </div>
      </div>
    </header>
  );
}

// ═══════════════════════════════════════════════════════════
// ── PAGES ──────────────────────────────────────────────────
// ═══════════════════════════════════════════════════════════

// Mock chart data
const TREND_DATA = [
  { day:"Sun",positive:42,neutral:28,negative:18 },{ day:"Mon",positive:55,neutral:22,negative:24 },
  { day:"Tue",positive:48,neutral:30,negative:20 },{ day:"Wed",positive:62,neutral:18,negative:16 },
  { day:"Thu",positive:50,neutral:25,negative:22 },{ day:"Fri",positive:58,neutral:20,negative:19 },
  { day:"Sat",positive:65,neutral:15,negative:14 },
];
const DIST_DATA   = [{ name:"Positive",value:62 },{ name:"Neutral",value:19 },{ name:"Negative",value:19 }];
const WORD_DATA   = [{ word:"great",count:342 },{ word:"terrible",count:289 },{ word:"amazing",count:241 },
  { word:"horrible",count:198 },{ word:"brilliant",count:176 },{ word:"awful",count:154 }];
const DIST_COLORS = ["#22c55e","#f59e0b","#ef4444"];

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background:"#fff",border:`1px solid ${C.border}`,borderRadius:8,padding:"10px 14px",fontSize:12,boxShadow:"0 4px 16px rgba(0,0,0,.08)" }}>
      <div style={{ fontWeight:600,color:C.text,marginBottom:6 }}>{label}</div>
      {payload.map(p => <div key={p.name} style={{ color:p.color,marginBottom:2 }}>{p.name}: {p.value}</div>)}
    </div>
  );
}

function DonutWidget() {
  return (
    <Card>
      <div style={{ fontSize:14,fontWeight:600,color:C.text,marginBottom:4 }}>Sentiment Distribution</div>
      <div style={{ fontSize:12,color:C.hint,marginBottom:14 }}>Across all analyses</div>
      <div style={{ display:"flex",alignItems:"center",gap:20 }}>
        <div style={{ flexShrink:0 }}>
          <ResponsiveContainer width={110} height={110}>
            <PieChart>
              <Pie data={DIST_DATA} cx="50%" cy="50%" innerRadius={32} outerRadius={50} dataKey="value" paddingAngle={3}>
                {DIST_DATA.map((_,i) => <Cell key={i} fill={DIST_COLORS[i]} />)}
              </Pie>
              <text x="50%" y="48%" textAnchor="middle" dominantBaseline="middle" style={{ fontSize:14,fontWeight:700,fill:C.text }}>62%</text>
              <text x="50%" y="63%" textAnchor="middle" dominantBaseline="middle" style={{ fontSize:9,fill:C.hint }}>Positive</text>
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div style={{ flex:1 }}>
          {DIST_DATA.map((d,i) => (
            <div key={d.name} style={{ marginBottom:10 }}>
              <div style={{ display:"flex",justifyContent:"space-between",marginBottom:4 }}>
                <span style={{ fontSize:12,color:C.muted,display:"flex",alignItems:"center",gap:6 }}>
                  <span style={{ width:8,height:8,borderRadius:2,background:DIST_COLORS[i],display:"inline-block" }} />{d.name}
                </span>
                <span style={{ fontSize:12,fontWeight:600,color:C.text }}>{d.value}%</span>
              </div>
              <div style={{ height:4,background:"#f1f5f9",borderRadius:2 }}>
                <div style={{ height:"100%",width:`${d.value}%`,background:DIST_COLORS[i],borderRadius:2 }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}

// ── Dashboard page ─────────────────────────────────────────
function DashboardPage() {
  const { recent, addResult, clearRecent } = useApp();
  const [result,    setResult]    = useState(null);
  const [showAll,   setShowAll]   = useState(false);

  const handleResult = (r) => { setResult(r); addResult(r); };

  return (
    <div style={{ display:"flex",flexDirection:"column",gap:20 }}>
      <div>
        <h1 style={{ color:C.text,fontSize:22,fontWeight:700,margin:0,letterSpacing:"-.02em" }}>Sarcasm-Aware Sentiment Analyzer</h1>
        <p style={{ color:C.muted,fontSize:13,marginTop:4 }}>Understands tone. Detects sarcasm. Reveals true sentiment.</p>
      </div>

      {/* Stats */}
      <div style={{ display:"flex",gap:14 }}>
        {[
          { label:"Total Inputs", value:`${recent.length || 12584}`, trend:"↑ 8.1%", up:true },
          { label:"Positive",     value:"62%",  trend:"↑ 1.3%", up:true,  sub:"of all analyses" },
          { label:"Negative",     value:"28%",  trend:"↓ 0.2%", up:false, sub:"of all analyses" },
          { label:"Sarcasm Rate", value:"19%",  sub:"detected as sarcastic" },
        ].map(s => (
          <Card key={s.label} style={{ flex:1 }}>
            <div style={{ color:C.muted,fontSize:12,fontWeight:500 }}>{s.label}</div>
            <div style={{ display:"flex",alignItems:"baseline",gap:8,margin:"8px 0 4px" }}>
              <span style={{ color:C.text,fontSize:26,fontWeight:700,letterSpacing:"-.02em" }}>{s.value}</span>
              {s.trend && <span style={{ fontSize:12,color:s.up?C.green:C.red,fontWeight:600 }}>{s.trend}</span>}
            </div>
            {s.sub && <div style={{ color:C.hint,fontSize:12 }}>{s.sub}</div>}
          </Card>
        ))}
      </div>

      <AnalyzerInput onResult={handleResult} />
      {result && <ResultSection result={result} />}

      {/* Table + donut */}
      <div style={{ display:"grid",gridTemplateColumns:"1.3fr 1fr",gap:20 }}>
        <RecentTable items={recent} onViewAll={() => setShowAll(true)} />
        <DonutWidget />
      </div>

      {/* Charts */}
      <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:20 }}>
        <Card>
          <div style={{ fontSize:14,fontWeight:600,color:C.text,marginBottom:4 }}>Sentiment Trend</div>
          <div style={{ fontSize:12,color:C.hint,marginBottom:16 }}>Weekly distribution</div>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={TREND_DATA}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="day" tick={{ fill:C.hint,fontSize:11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill:C.hint,fontSize:11 }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTooltip />} />
              <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize:11 }} />
              <Line type="monotone" dataKey="positive" stroke="#22c55e" strokeWidth={2} dot={false} name="Positive" />
              <Line type="monotone" dataKey="neutral"  stroke="#f59e0b" strokeWidth={2} dot={false} name="Neutral" />
              <Line type="monotone" dataKey="negative" stroke="#ef4444" strokeWidth={2} dot={false} name="Negative" />
            </LineChart>
          </ResponsiveContainer>
        </Card>
        <Card>
          <div style={{ fontSize:14,fontWeight:600,color:C.text,marginBottom:4 }}>Top Sentiment Words</div>
          <div style={{ fontSize:12,color:C.hint,marginBottom:16 }}>Most frequent across all inputs</div>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={WORD_DATA} barSize={22}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis dataKey="word" tick={{ fill:C.hint,fontSize:10 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill:C.hint,fontSize:11 }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTooltip />} />
              <Bar dataKey="count" name="Count" fill="#3b82f6" radius={[4,4,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>

      {showAll && <ViewAllModal items={recent} onClose={() => setShowAll(false)} onClear={() => { clearRecent(); setShowAll(false); }} />}
    </div>
  );
}

// ── Analyzer page ──────────────────────────────────────────
function AnalyzerPage() {
  const { addResult } = useApp();
  const [result, setResult] = useState(null);
  const [imgResult, setImgResult] = useState(null);
  const [platform, setPlatform] = useState("reviews");

  const handleResult = (r) => { setResult(r); addResult(r); };
  const handleImgResult = (r) => { setImgResult(r); addResult(r); };

  return (
    <div style={{ display:"flex",flexDirection:"column",gap:20 }}>
      <div>
        <h2 style={{ color:C.text,fontSize:22,fontWeight:700,margin:0 }}>Analyzer</h2>
        <p style={{ color:C.muted,fontSize:13,marginTop:4 }}>Detect sarcasm, sentiment, and get full explanations</p>
      </div>

      {/* Text analyzer */}
      <AnalyzerInput onResult={handleResult} />
      {result && <ResultSection result={result} />}

      {/* Image analyzer */}
      <ImageUpload onResult={handleImgResult} platform={platform} />
      {imgResult && (
        <div style={{ display:"flex",flexDirection:"column",gap:10 }}>
          <div style={{ display:"flex",alignItems:"center",gap:8 }}>
            <span style={{ fontSize:12,color:C.muted,fontWeight:500 }}>Image analysis result:</span>
            <PlatformSelector value={platform} onChange={setPlatform} />
          </div>
          <ResultSection result={imgResult} />
        </div>
      )}
    </div>
  );
}

// ── Insights page ──────────────────────────────────────────
function InsightsPage() {
  const conf = { labels:["Not Sarcastic","Sarcastic"], values:[[2598,398],[688,1658]] };
  const barData = [
    { name:"Not Sarc.", precision:79, recall:87, f1:83 },
    { name:"Sarcastic", precision:81, recall:71, f1:75 },
  ];
  return (
    <div style={{ display:"flex",flexDirection:"column",gap:20 }}>
      <div>
        <h2 style={{ color:C.text,fontSize:22,fontWeight:700,margin:0 }}>Model Insights</h2>
        <p style={{ color:C.muted,fontSize:13,marginTop:4 }}>Performance metrics from the trained Logistic Regression classifier</p>
      </div>
      <div style={{ display:"flex",gap:14 }}>
        {[
          { label:"Accuracy",  value:"80%",    sub:"Test set (5,342 samples)" },
          { label:"F1 Score",  value:"0.79",   sub:"Macro average" },
          { label:"Precision", value:"0.80",   sub:"Weighted average" },
          { label:"Features",  value:"10,005", sub:"TF-IDF + manual signals" },
        ].map(m => (
          <Card key={m.label} style={{ flex:1 }}>
            <div style={{ color:C.muted,fontSize:12,fontWeight:500 }}>{m.label}</div>
            <div style={{ color:C.text,fontSize:26,fontWeight:700,letterSpacing:"-.02em",margin:"8px 0 4px" }}>{m.value}</div>
            <div style={{ color:C.hint,fontSize:12 }}>{m.sub}</div>
          </Card>
        ))}
      </div>
      <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:20 }}>
        <Card>
          <div style={{ fontSize:14,fontWeight:600,color:C.text,marginBottom:16 }}>Confusion Matrix</div>
          <table style={{ width:"100%",borderCollapse:"collapse",fontSize:13 }}>
            <thead><tr>
              <th style={{ color:C.hint,padding:"6px 10px",fontWeight:500,textAlign:"left" }}></th>
              {conf.labels.map(l => <th key={l} style={{ color:C.muted,padding:"6px 10px",fontWeight:500 }}>{l}</th>)}
            </tr></thead>
            <tbody>{conf.values.map((row,i) => (
              <tr key={i}><td style={{ color:C.muted,padding:"8px 10px",fontSize:12 }}>{conf.labels[i]}</td>
                {row.map((v,j) => (
                  <td key={j} style={{ padding:"10px",textAlign:"center",fontWeight:700,
                    color:i===j?C.green:C.red, background:i===j?C.greenBg:C.redBg,
                    borderRadius:6,border:`1px solid #f1f5f9` }}>{v}</td>
                ))}
              </tr>
            ))}</tbody>
          </table>
        </Card>
        <Card>
          <div style={{ fontSize:14,fontWeight:600,color:C.text,marginBottom:16 }}>Class Performance</div>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={barData} barGap={4}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis dataKey="name" tick={{ fill:C.hint,fontSize:11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill:C.hint,fontSize:11 }} axisLine={false} tickLine={false} domain={[60,95]} />
              <Tooltip content={<ChartTooltip />} />
              <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize:11 }} />
              <Bar dataKey="precision" name="Precision" fill="#3b82f6" radius={[3,3,0,0]} barSize={14} />
              <Bar dataKey="recall"    name="Recall"    fill="#8b5cf6" radius={[3,3,0,0]} barSize={14} />
              <Bar dataKey="f1"        name="F1"        fill="#22c55e" radius={[3,3,0,0]} barSize={14} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </div>
  );
}

// ── About page ─────────────────────────────────────────────
function AboutPage() {
  const steps = [
    ["Step 1–2","Data Loading & Preprocessing","26,709 headlines — lowercased, tokenized, stopwords removed"],
    ["Step 3",  "Feature Engineering",         "TF-IDF (10,000) + 5 handcrafted sarcasm signals"],
    ["Step 4",  "Sarcasm Classifier",          "Logistic Regression — 80% accuracy on 5,342 test samples"],
    ["Step 5",  "Sentiment Scoring",           "VADER compound score → Positive / Neutral / Negative"],
    ["Step 6",  "Pipeline Fusion",            "Sarcasm → flip raw sentiment to reveal true intent"],
    ["Step 7",  "Platform Adjustment",        "twitter ×1.2 | news ×0.8 | reviews ×1.0 (clamped 0–1)"],
    ["Step 8",  "OCR / Image Analysis",       "pytesseract extracts text from images → full pipeline"],
  ];
  return (
    <div style={{ maxWidth:720,display:"flex",flexDirection:"column",gap:20 }}>
      <div>
        <h2 style={{ color:C.text,fontSize:22,fontWeight:700,margin:0 }}>About the Project</h2>
        <p style={{ color:C.muted,fontSize:13,marginTop:4 }}>Context-Aware, Explainable Sarcasm Detection System</p>
      </div>
      <Card>
        <p style={{ color:"#374151",fontSize:14,lineHeight:1.8,margin:0 }}>
          Standard sentiment analysis fails on sarcasm. <em style={{ color:C.text,fontWeight:500 }}>"Oh great, another Monday!"</em>{" "}
          scores <span style={{ color:C.green,fontWeight:600 }}>positive</span> despite negative intent.
          This system adds sarcasm detection, platform-aware scoring, and OCR — revealing true emotional tone.
        </p>
      </Card>
      <Card style={{ padding:0,overflow:"hidden" }}>
        <div style={{ padding:"16px 24px",borderBottom:`1px solid #f1f5f9` }}>
          <span style={{ color:C.text,fontSize:14,fontWeight:600 }}>Pipeline Steps</span>
        </div>
        {steps.map(([step,title,desc],i) => (
          <div key={i} style={{ display:"flex",gap:20,padding:"14px 24px",borderBottom:i<steps.length-1?`1px solid #f8fafc`:"none" }}>
            <div style={{ minWidth:70,color:C.purple,fontSize:11,fontWeight:700,textTransform:"uppercase",letterSpacing:".04em",paddingTop:2 }}>{step}</div>
            <div>
              <div style={{ color:C.text,fontSize:13,fontWeight:600 }}>{title}</div>
              <div style={{ color:C.hint,fontSize:12,marginTop:2 }}>{desc}</div>
            </div>
          </div>
        ))}
      </Card>
      <Card>
        <div style={{ color:C.muted,fontSize:11,textTransform:"uppercase",letterSpacing:".06em",fontWeight:500,marginBottom:12 }}>Tech Stack</div>
        <div style={{ display:"flex",flexWrap:"wrap",gap:8 }}>
          {["Python 3.13","Scikit-learn","NLTK / VADER","Flask + CORS","pytesseract","React","Recharts","TF-IDF","Logistic Regression"].map(t => (
            <span key={t} style={{ background:"#f8fafc",border:`1px solid ${C.border}`,borderRadius:6,padding:"4px 12px",fontSize:12,color:C.muted }}>{t}</span>
          ))}
        </div>
      </Card>
    </div>
  );
}

// ── Root ───────────────────────────────────────────────────
export default function App() {
  const [page, setPage] = useState("dashboard");
  return (
    <AppProvider>
      <div style={{ background:C.bg,minHeight:"100vh",fontFamily:"'Inter','Segoe UI',system-ui,sans-serif" }}>
        <Sidebar active={page} setActive={setPage} />
        <Topbar />
        <main style={{ marginLeft:220,paddingTop:56 }}>
          <div style={{ padding:"32px 32px 60px",maxWidth:1160 }}>
            {page === "dashboard" && <DashboardPage />}
            {page === "analyzer"  && <AnalyzerPage />}
            {page === "insights"  && <InsightsPage />}
            {page === "about"     && <AboutPage />}
          </div>
        </main>
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
          *{box-sizing:border-box;margin:0;padding:0}
          body{background:#f8fafc}
          @keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
          @keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
          ::-webkit-scrollbar{width:5px}::-webkit-scrollbar-track{background:#f8fafc}::-webkit-scrollbar-thumb{background:#e2e8f0;border-radius:3px}
          textarea::placeholder,input::placeholder{color:#cbd5e1}
          select option{color:#0f172a}
        `}</style>
      </div>
    </AppProvider>
  );
}