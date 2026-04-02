import { useState } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell,
  BarChart, Bar,
} from "recharts";

// ── Mock Data ─────────────────────────────────────────────
const TREND_DATA = [
  { day: "Sun", positive: 42, neutral: 28, negative: 18 },
  { day: "Mon", positive: 55, neutral: 22, negative: 24 },
  { day: "Tue", positive: 48, neutral: 30, negative: 20 },
  { day: "Wed", positive: 62, neutral: 18, negative: 16 },
  { day: "Thu", positive: 50, neutral: 25, negative: 22 },
  { day: "Fri", positive: 58, neutral: 20, negative: 19 },
  { day: "Sat", positive: 65, neutral: 15, negative: 14 },
];
const DIST_DATA  = [{ name: "Positive", value: 62 }, { name: "Neutral", value: 19 }, { name: "Negative", value: 19 }];
const WORD_DATA  = [
  { word: "great", count: 342 }, { word: "terrible", count: 289 }, { word: "amazing", count: 241 },
  { word: "horrible", count: 198 }, { word: "brilliant", count: 176 }, { word: "awful", count: 154 }, { word: "perfect", count: 132 },
];
const RECENT_INIT = [
  { text: "Oh wow, another brilliant idea from management!", sentiment: "Negative", sarcasm: true,  time: "1m ago" },
  { text: "Wow, what a fantastic surprise!",                 sentiment: "Positive", sarcasm: false, time: "5m ago" },
  { text: "Sure, this meeting is exactly how I wanted to spend my Friday", sentiment: "Negative", sarcasm: true, time: "13m ago" },
  { text: "Amazing work as always, absolutely top-notch delivery.", sentiment: "Positive", sarcasm: false, time: "20m ago" },
  { text: "This new feature is just the worst.",             sentiment: "Negative", sarcasm: true,  time: "23m ago" },
];
const SAMPLES = [
  "I love Mondays!", "This is just what I needed...",
  "Sure, that's exactly what I wanted.", "Scientists discover cure for cancer",
  "Oh wow, another brilliant idea from management",
];
const MENU = [
  { id: "dashboard", label: "Dashboard",      icon: "⊞" },
  { id: "analyzer",  label: "Analyzer",       icon: "⊙" },
  { id: "insights",  label: "Model Insights", icon: "◎" },
  { id: "about",     label: "About",          icon: "≡" },
];
const DIST_COLORS = ["#22c55e", "#f59e0b", "#ef4444"];

// ── Helpers ───────────────────────────────────────────────
const sentColor = s => s === "Positive" ? "#16a34a" : s === "Negative" ? "#dc2626" : "#d97706";
const sentBg    = s => s === "Positive" ? "#f0fdf4" : s === "Negative" ? "#fef2f2" : "#fffbeb";
const sentBorder= s => s === "Positive" ? "#bbf7d0" : s === "Negative" ? "#fecaca" : "#fde68a";

function runMockAnalysis(input) {
  const lower = input.toLowerCase();
  const SARC  = ["sure","yeah","right","oh wow","great","obviously","brilliant","clearly","love mondays","needed","exactly what i"];
  const POS   = ["great","love","amazing","brilliant","fantastic","wonderful","perfect","best"];
  const NEG   = ["terrible","awful","horrible","worst","hate","bad","fear","worst"];
  const isSarcastic  = SARC.some(w => lower.includes(w));
  const hasPositive  = POS.some(w => lower.includes(w));
  const hasNegative  = NEG.some(w => lower.includes(w));
  const raw          = hasPositive ? "Positive" : hasNegative ? "Negative" : "Neutral";
  const final        = isSarcastic ? (raw === "Positive" ? "Negative" : raw === "Negative" ? "Positive" : "Neutral") : raw;
  const foundPos     = POS.filter(w => lower.includes(w));
  const foundSarc    = isSarcastic ? SARC.filter(w => lower.includes(w)) : [];
  return {
    text: input, sentiment: raw, sarcasm: isSarcastic, adjustedSentiment: final,
    confidence: isSarcastic ? 0.78 + Math.random() * 0.15 : 0.10 + Math.random() * 0.18,
    explanation: {
      positiveWords: foundPos, sarcasmTriggers: foundSarc,
      reasoning: isSarcastic
        ? `Positive word(s) (${foundPos.join(", ") || "tone"}) used sarcastically — sentiment inverted to reveal true meaning.`
        : "No sarcasm detected. Sentiment reflects the literal meaning of the text.",
    },
  };
}

// ── Base components ───────────────────────────────────────
function Card({ children, style = {} }) {
  return (
    <div style={{
      background: "#fff", border: "1px solid #e5e7eb", borderRadius: 12,
      padding: "20px 24px", boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
      transition: "box-shadow 0.2s", ...style,
    }}
      onMouseEnter={e => e.currentTarget.style.boxShadow = "0 4px 20px rgba(0,0,0,0.08)"}
      onMouseLeave={e => e.currentTarget.style.boxShadow = "0 1px 3px rgba(0,0,0,0.04)"}
    >{children}</div>
  );
}

function Badge({ value }) {
  return (
    <span style={{
      display: "inline-block", padding: "2px 10px", borderRadius: 20,
      fontSize: 11, fontWeight: 700, letterSpacing: "0.03em",
      background: sentBg(value), color: sentColor(value), border: `1px solid ${sentBorder(value)}`,
    }}>{value}</span>
  );
}

function SarcasmBadge({ value }) {
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 4, padding: "2px 10px",
      borderRadius: 20, fontSize: 11, fontWeight: 600,
      background: value ? "#f5f3ff" : "#f8fafc",
      color: value ? "#7c3aed" : "#94a3b8",
      border: `1px solid ${value ? "#ddd6fe" : "#e5e7eb"}`,
    }}>{value ? "⊕ Yes" : "○ No"}</span>
  );
}

// ── Sidebar ───────────────────────────────────────────────
function Sidebar({ active, setActive }) {
  return (
    <aside style={{
      width: 220, minHeight: "100vh", background: "#fff",
      borderRight: "1px solid #e5e7eb", display: "flex", flexDirection: "column",
      padding: "24px 12px", position: "fixed", top: 0, left: 0, zIndex: 30,
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "0 8px 32px" }}>
        <div style={{ width: 32, height: 32, borderRadius: 8, background: "#f1f5f9", border: "1px solid #e5e7eb", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>😏</div>
        <span style={{ color: "#0f172a", fontWeight: 700, fontSize: 14, letterSpacing: "-0.01em" }}>Sentiment Analyzer</span>
      </div>
      {MENU.map(m => (
        <button key={m.id} onClick={() => setActive(m.id)} style={{
          display: "flex", alignItems: "center", gap: 10, padding: "9px 12px",
          borderRadius: 8, border: "none", cursor: "pointer", width: "100%", textAlign: "left",
          background: active === m.id ? "#f1f5f9" : "transparent",
          color: active === m.id ? "#0f172a" : "#64748b",
          fontSize: 13, fontWeight: active === m.id ? 600 : 400,
          transition: "all 0.15s", marginBottom: 2, fontFamily: "inherit",
        }}
          onMouseEnter={e => { if (active !== m.id) e.currentTarget.style.background = "#f8fafc"; }}
          onMouseLeave={e => { if (active !== m.id) e.currentTarget.style.background = "transparent"; }}
        >
          <span style={{ fontSize: 15, opacity: 0.7 }}>{m.icon}</span>{m.label}
        </button>
      ))}
      <div style={{ marginTop: "auto", padding: "0 8px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 0", borderTop: "1px solid #f1f5f9" }}>
          <div style={{ width: 30, height: 30, borderRadius: "50%", background: "#e2e8f0", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, color: "#64748b", fontWeight: 600 }}>S</div>
          <div style={{ lineHeight: 1.3 }}>
            <div style={{ color: "#0f172a", fontSize: 12, fontWeight: 600 }}>Student</div>
            <div style={{ color: "#94a3b8", fontSize: 11 }}>ML Project</div>
          </div>
        </div>
      </div>
    </aside>
  );
}

// ── Topbar ────────────────────────────────────────────────
function Topbar() {
  return (
    <header style={{
      height: 56, background: "#fff", borderBottom: "1px solid #e5e7eb",
      display: "flex", alignItems: "center", justifyContent: "space-between",
      padding: "0 28px", position: "fixed", top: 0, left: 220, right: 0, zIndex: 20,
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, background: "#f8fafc", border: "1px solid #e5e7eb", borderRadius: 8, padding: "6px 14px", width: 300 }}>
        <span style={{ color: "#94a3b8", fontSize: 13 }}>🔍</span>
        <input placeholder="Search analyses..." style={{ background: "none", border: "none", outline: "none", color: "#0f172a", fontSize: 13, width: "100%", fontFamily: "inherit" }} />
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <div style={{ position: "relative", cursor: "pointer" }}>
          <span style={{ fontSize: 18, color: "#94a3b8" }}>🔔</span>
          <span style={{ position: "absolute", top: -2, right: -2, width: 8, height: 8, background: "#ef4444", borderRadius: "50%", border: "1px solid #fff" }} />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}>
          <div style={{ width: 32, height: 32, borderRadius: "50%", background: "#3b82f6", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 13, fontWeight: 700 }}>G</div>
          <div style={{ lineHeight: 1.3 }}>
            <div style={{ color: "#0f172a", fontSize: 13, fontWeight: 600 }}>Guy Hawkns</div>
            <div style={{ color: "#94a3b8", fontSize: 11 }}>Admin</div>
          </div>
          <span style={{ color: "#94a3b8", fontSize: 11 }}>▾</span>
        </div>
      </div>
    </header>
  );
}

// ── Analyzer input ────────────────────────────────────────
function AnalyzerInput({ onResult }) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [hint, setHint] = useState("");

  const updateHint = (val) => {
    if (!val.trim()) { setHint(""); return; }
    const lower = val.toLowerCase();
    const sarc = ["sure","yeah","oh wow","obviously","brilliant","clearly","love mondays","needed"];
    setHint(sarc.some(w => lower.includes(w))
      ? "⚠ Possible sarcasm — result may be inverted"
      : "✓ Looks genuine");
  };

  const analyze = (t) => {
    const input = (t || text).trim();
    if (!input) return;
    setText(input);
    setLoading(true);
    updateHint(input);
    setTimeout(() => { onResult(runMockAnalysis(input)); setLoading(false); }, 900);
  };

  return (
    <Card>
      <div style={{ display: "flex", gap: 12 }}>
        <div style={{ flex: 1 }}>
          <textarea value={text}
            onChange={e => { setText(e.target.value); updateHint(e.target.value); }}
            onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); analyze(); } }}
            placeholder="Type a headline or sentence to analyze…" rows={2}
            style={{
              width: "100%", background: "#f8fafc", border: "1px solid #e5e7eb", borderRadius: 8,
              padding: "10px 14px", resize: "none", color: "#0f172a", fontSize: 14,
              fontFamily: "inherit", outline: "none", lineHeight: 1.6, transition: "border 0.15s", boxSizing: "border-box",
            }}
            onFocus={e => e.target.style.borderColor = "#3b82f6"}
            onBlur={e => e.target.style.borderColor = "#e5e7eb"}
          />
          {hint && text.trim() && (
            <div style={{ fontSize: 11, color: hint.startsWith("⚠") ? "#d97706" : "#16a34a", marginTop: 4, paddingLeft: 2, fontWeight: 500 }}>{hint}</div>
          )}
        </div>
        <button onClick={() => analyze()} disabled={loading || !text.trim()} style={{
          background: "#3b82f6", color: "#fff", border: "none", borderRadius: 8,
          padding: "0 22px", fontSize: 13, fontWeight: 600, cursor: loading || !text.trim() ? "not-allowed" : "pointer",
          opacity: loading || !text.trim() ? 0.5 : 1, alignSelf: "flex-start", height: 42,
          display: "flex", alignItems: "center", gap: 8, transition: "all 0.15s", whiteSpace: "nowrap", fontFamily: "inherit",
        }}>
          {loading ? <><span style={{ display:"inline-block", animation:"spin 0.8s linear infinite" }}>⟳</span> Analyzing</> : "Analyze →"}
        </button>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 12 }}>
        {SAMPLES.map(s => (
          <button key={s} onClick={() => analyze(s)} style={{
            background: "#f8fafc", border: "1px solid #e5e7eb", borderRadius: 20,
            padding: "3px 12px", fontSize: 12, color: "#64748b", cursor: "pointer", fontFamily: "inherit", transition: "all 0.15s",
          }}
            onMouseEnter={e => { e.currentTarget.style.background = "#f1f5f9"; e.currentTarget.style.borderColor = "#cbd5e1"; }}
            onMouseLeave={e => { e.currentTarget.style.background = "#f8fafc"; e.currentTarget.style.borderColor = "#e5e7eb"; }}
          >{s}</button>
        ))}
      </div>
    </Card>
  );
}

// ── Result section ────────────────────────────────────────
function ResultSection({ result }) {
  const [open, setOpen] = useState(true);
  const [copied, setCopied] = useState(false);
  if (!result) return null;

  const copy = () => {
    navigator.clipboard.writeText(`Text: ${result.text}\nSarcasm: ${result.sarcasm}\nRaw: ${result.sentiment}\nFinal: ${result.adjustedSentiment}\nConfidence: ${(result.confidence*100).toFixed(1)}%`)
      .then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });
  };

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:16, animation:"fadeUp 0.25s ease" }}>
      <div style={{ display:"flex", gap:16 }}>
        {[
          { label:"Raw Sentiment",           value:result.sentiment,         color:sentColor(result.sentiment) },
          { label:"Sarcasm Detected",        value:result.sarcasm?"Yes":"No",color:result.sarcasm?"#7c3aed":"#16a34a", sub:`Confidence: ${(result.confidence*100).toFixed(1)}%` },
          { label:"Final Adjusted Sentiment",value:result.adjustedSentiment, color:sentColor(result.adjustedSentiment) },
        ].map(c => (
          <Card key={c.label} style={{ flex:1 }}>
            <div style={{ color:"#94a3b8", fontSize:11, fontWeight:500, textTransform:"uppercase", letterSpacing:"0.06em" }}>{c.label}</div>
            <div style={{ color:c.color, fontSize:24, fontWeight:700, letterSpacing:"-0.01em", marginTop:12 }}>{c.value}</div>
            {c.sub && <div style={{ color:"#94a3b8", fontSize:11, marginTop:4 }}>{c.sub}</div>}
          </Card>
        ))}
      </div>
      <Card>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
          <button onClick={() => setOpen(o=>!o)} style={{ background:"none", border:"none", cursor:"pointer", color:"#0f172a", fontSize:13, fontWeight:600, padding:0, fontFamily:"inherit", display:"flex", alignItems:"center", gap:6 }}>
            <span style={{ color:"#94a3b8", transition:"transform 0.2s", display:"inline-block", transform:open?"rotate(90deg)":"none" }}>›</span>
            Why this result?
          </button>
          <button onClick={copy} style={{ background:"#f8fafc", border:"1px solid #e5e7eb", borderRadius:6, padding:"4px 12px", fontSize:12, color:"#64748b", cursor:"pointer", fontFamily:"inherit" }}>
            {copied ? "✓ Copied" : "Copy result"}
          </button>
        </div>
        {open && (
          <div style={{ marginTop:14, display:"flex", flexDirection:"column", gap:8, paddingLeft:16, borderLeft:"2px solid #f1f5f9" }}>
            {result.explanation.positiveWords?.length > 0 && (
              <div style={{ fontSize:13, color:"#64748b" }}>
                Positive word(s):{" "}
                {result.explanation.positiveWords.map((w,i) => (
                  <span key={i} style={{ color:"#16a34a", fontWeight:600, background:"#f0fdf4", padding:"1px 6px", borderRadius:4, marginRight:4 }}>{w}</span>
                ))}
              </div>
            )}
            {result.explanation.sarcasmTriggers?.length > 0 && (
              <div style={{ fontSize:13, color:"#64748b" }}>
                Sarcasm triggers:{" "}
                {result.explanation.sarcasmTriggers.map((w,i) => (
                  <span key={i} style={{ color:"#7c3aed", fontWeight:600, background:"#f5f3ff", padding:"1px 6px", borderRadius:4, marginRight:4 }}>{w}</span>
                ))}
              </div>
            )}
            <div style={{ fontSize:13, color:"#374151" }}>{result.explanation.reasoning}</div>
          </div>
        )}
      </Card>
    </div>
  );
}

// ── Recent table ──────────────────────────────────────────
function RecentTable({ items }) {
  return (
    <Card style={{ padding:0, overflow:"hidden" }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"16px 20px", borderBottom:"1px solid #f1f5f9" }}>
        <span style={{ color:"#0f172a", fontSize:14, fontWeight:600 }}>Recent Analyses</span>
        <button style={{ background:"none", border:"none", color:"#3b82f6", fontSize:12, cursor:"pointer", fontFamily:"inherit" }}>View All →</button>
      </div>
      <table style={{ width:"100%", borderCollapse:"collapse" }}>
        <thead>
          <tr style={{ background:"#f8fafc" }}>
            {["Text","Sentiment","Sarcasm","Time"].map(h => (
              <th key={h} style={{ padding:"10px 20px", textAlign:"left", fontSize:11, fontWeight:500, color:"#94a3b8", textTransform:"uppercase", letterSpacing:"0.06em" }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((row, i) => (
            <tr key={i} style={{ borderTop:"1px solid #f8fafc", transition:"background 0.15s" }}
              onMouseEnter={e => e.currentTarget.style.background = "#f8fafc"}
              onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
              <td style={{ padding:"11px 20px", color:"#374151", fontSize:13, maxWidth:240, overflow:"hidden", whiteSpace:"nowrap", textOverflow:"ellipsis" }}>{row.text}</td>
              <td style={{ padding:"11px 20px" }}><Badge value={row.sentiment} /></td>
              <td style={{ padding:"11px 20px" }}><SarcasmBadge value={row.sarcasm} /></td>
              <td style={{ padding:"11px 20px", color:"#94a3b8", fontSize:12 }}>{row.time}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

// ── Custom tooltip ────────────────────────────────────────
function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background:"#fff", border:"1px solid #e5e7eb", borderRadius:8, padding:"10px 14px", fontSize:12, boxShadow:"0 4px 16px rgba(0,0,0,0.08)" }}>
      <div style={{ fontWeight:600, color:"#0f172a", marginBottom:6 }}>{label}</div>
      {payload.map(p => <div key={p.name} style={{ color:p.color, marginBottom:2 }}>{p.name}: {p.value}</div>)}
    </div>
  );
}

// ── Dashboard page ────────────────────────────────────────
function DashboardPage() {
  const [result, setResult] = useState(null);
  const [recent, setRecent] = useState(RECENT_INIT);

  const handleResult = (r) => {
    setResult(r);
    setRecent(prev => [{ text:r.text, sentiment:r.adjustedSentiment, sarcasm:r.sarcasm, time:"just now" }, ...prev.slice(0,4)]);
  };

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:20 }}>
      <div>
        <h1 style={{ color:"#0f172a", fontSize:22, fontWeight:700, margin:0, letterSpacing:"-0.02em" }}>Sarcasm-Aware Sentiment Analyzer</h1>
        <p style={{ color:"#64748b", fontSize:13, marginTop:4 }}>Understands tone. Detects sarcasm. Reveals true sentiment.</p>
      </div>
      {/* Stats row */}
      <div style={{ display:"flex", gap:16 }}>
        {[
          { label:"Total Inputs",  value:"12,584", trend:"↑ 8.1%", up:true },
          { label:"Positive",      value:"62%",    trend:"↑ 1.3%", up:true,  sub:"of all analyses" },
          { label:"Negative",      value:"28%",    trend:"↓ 0.2%", up:false, sub:"of all analyses" },
          { label:"Sarcasm Rate",  value:"19%",    sub:"detected as sarcastic" },
        ].map(s => (
          <Card key={s.label} style={{ flex:1 }}>
            <div style={{ color:"#64748b", fontSize:12, fontWeight:500 }}>{s.label}</div>
            <div style={{ display:"flex", alignItems:"baseline", gap:8, margin:"8px 0 4px" }}>
              <span style={{ color:"#0f172a", fontSize:26, fontWeight:700, letterSpacing:"-0.02em" }}>{s.value}</span>
              {s.trend && <span style={{ fontSize:12, color:s.up?"#16a34a":"#dc2626", fontWeight:600 }}>{s.trend}</span>}
            </div>
            {s.sub && <div style={{ color:"#94a3b8", fontSize:12 }}>{s.sub}</div>}
          </Card>
        ))}
      </div>

      {/* Analyzer */}
      <AnalyzerInput onResult={handleResult} />
      {result && <ResultSection result={result} />}

      {/* Table + donut */}
      <div style={{ display:"grid", gridTemplateColumns:"1.3fr 1fr", gap:20 }}>
        <RecentTable items={recent} />
        <Card>
          <div style={{ fontSize:14, fontWeight:600, color:"#0f172a", marginBottom:4 }}>Sentiment Distribution</div>
          <div style={{ fontSize:12, color:"#94a3b8", marginBottom:14 }}>Across all analyses</div>
          <div style={{ display:"flex", alignItems:"center", gap:20 }}>
            <div style={{ flexShrink:0 }}>
              <ResponsiveContainer width={110} height={110}>
                <PieChart>
                  <Pie data={DIST_DATA} cx="50%" cy="50%" innerRadius={32} outerRadius={50} dataKey="value" paddingAngle={3}>
                    {DIST_DATA.map((_,i) => <Cell key={i} fill={DIST_COLORS[i]} />)}
                  </Pie>
                  <text x="50%" y="48%" textAnchor="middle" dominantBaseline="middle" style={{ fontSize:14, fontWeight:700, fill:"#0f172a" }}>62%</text>
                  <text x="50%" y="62%" textAnchor="middle" dominantBaseline="middle" style={{ fontSize:9, fill:"#94a3b8" }}>Positive</text>
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div style={{ flex:1 }}>
              {DIST_DATA.map((d,i) => (
                <div key={d.name} style={{ marginBottom:10 }}>
                  <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4 }}>
                    <span style={{ fontSize:12, color:"#64748b", display:"flex", alignItems:"center", gap:6 }}>
                      <span style={{ width:8, height:8, borderRadius:2, background:DIST_COLORS[i], display:"inline-block" }} />{d.name}
                    </span>
                    <span style={{ fontSize:12, fontWeight:600, color:"#0f172a" }}>{d.value}%</span>
                  </div>
                  <div style={{ height:4, background:"#f1f5f9", borderRadius:2 }}>
                    <div style={{ height:"100%", width:`${d.value}%`, background:DIST_COLORS[i], borderRadius:2 }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* Charts row */}
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:20 }}>
        <Card>
          <div style={{ fontSize:14, fontWeight:600, color:"#0f172a", marginBottom:4 }}>Sentiment Trend</div>
          <div style={{ fontSize:12, color:"#94a3b8", marginBottom:16 }}>Weekly distribution</div>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={TREND_DATA}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="day" tick={{ fill:"#94a3b8", fontSize:11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill:"#94a3b8", fontSize:11 }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTooltip />} />
              <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize:11 }} />
              <Line type="monotone" dataKey="positive" stroke="#22c55e" strokeWidth={2} dot={false} name="Positive" />
              <Line type="monotone" dataKey="neutral"  stroke="#f59e0b" strokeWidth={2} dot={false} name="Neutral" />
              <Line type="monotone" dataKey="negative" stroke="#ef4444" strokeWidth={2} dot={false} name="Negative" />
            </LineChart>
          </ResponsiveContainer>
        </Card>
        <Card>
          <div style={{ fontSize:14, fontWeight:600, color:"#0f172a", marginBottom:4 }}>Top Sentiment Words</div>
          <div style={{ fontSize:12, color:"#94a3b8", marginBottom:16 }}>Most frequent across all inputs</div>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={WORD_DATA} barSize={22}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis dataKey="word" tick={{ fill:"#94a3b8", fontSize:10 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill:"#94a3b8", fontSize:11 }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTooltip />} />
              <Bar dataKey="count" name="Count" fill="#3b82f6" radius={[4,4,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </div>
  );
}

// ── Analyzer page ─────────────────────────────────────────
function AnalyzerPage() {
  const [result, setResult] = useState(null);
  return (
    <div style={{ maxWidth:800, display:"flex", flexDirection:"column", gap:20 }}>
      <div>
        <h2 style={{ color:"#0f172a", fontSize:22, fontWeight:700, margin:0 }}>Analyzer</h2>
        <p style={{ color:"#64748b", fontSize:13, marginTop:4 }}>Enter any text to detect sarcasm and get adjusted sentiment</p>
      </div>
      <AnalyzerInput onResult={setResult} />
      {result && <ResultSection result={result} />}
    </div>
  );
}

// ── Insights page ─────────────────────────────────────────
function InsightsPage() {
  const conf = { labels:["Not Sarcastic","Sarcastic"], values:[[2598,398],[688,1658]] };
  const barData = [
    { name:"Not Sarcastic", precision:79, recall:87, f1:83 },
    { name:"Sarcastic",     precision:81, recall:71, f1:75 },
  ];
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:20 }}>
      <div>
        <h2 style={{ color:"#0f172a", fontSize:22, fontWeight:700, margin:0 }}>Model Insights</h2>
        <p style={{ color:"#64748b", fontSize:13, marginTop:4 }}>Performance metrics from the trained Logistic Regression classifier</p>
      </div>
      <div style={{ display:"flex", gap:16 }}>
        {[
          { label:"Accuracy",     value:"80%",    sub:"Test set (5,342 samples)" },
          { label:"F1 Score",     value:"0.79",   sub:"Macro average" },
          { label:"Precision",    value:"0.80",   sub:"Weighted average" },
          { label:"Features",     value:"10,005", sub:"TF-IDF + manual signals" },
        ].map(m => (
          <Card key={m.label} style={{ flex:1 }}>
            <div style={{ color:"#64748b", fontSize:12, fontWeight:500 }}>{m.label}</div>
            <div style={{ color:"#0f172a", fontSize:26, fontWeight:700, letterSpacing:"-0.02em", margin:"8px 0 4px" }}>{m.value}</div>
            <div style={{ color:"#94a3b8", fontSize:12 }}>{m.sub}</div>
          </Card>
        ))}
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:20 }}>
        <Card>
          <div style={{ fontSize:14, fontWeight:600, color:"#0f172a", marginBottom:16 }}>Confusion Matrix</div>
          <table style={{ width:"100%", borderCollapse:"collapse", fontSize:13 }}>
            <thead>
              <tr>
                <th style={{ color:"#94a3b8", padding:"6px 10px", fontWeight:500, textAlign:"left" }}></th>
                {conf.labels.map(l => <th key={l} style={{ color:"#64748b", padding:"6px 10px", fontWeight:500 }}>{l}</th>)}
              </tr>
            </thead>
            <tbody>
              {conf.values.map((row,i) => (
                <tr key={i}>
                  <td style={{ color:"#64748b", padding:"8px 10px", fontSize:12 }}>{conf.labels[i]}</td>
                  {row.map((v,j) => (
                    <td key={j} style={{ padding:"10px", textAlign:"center", fontWeight:700, color:i===j?"#16a34a":"#dc2626", background:i===j?"#f0fdf4":"#fef2f2", borderRadius:6, border:"1px solid #f1f5f9" }}>{v}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card>
          <div style={{ fontSize:14, fontWeight:600, color:"#0f172a", marginBottom:16 }}>Class Performance</div>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={barData} barGap={4}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis dataKey="name" tick={{ fill:"#94a3b8", fontSize:11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill:"#94a3b8", fontSize:11 }} axisLine={false} tickLine={false} domain={[60,95]} />
              <Tooltip content={<ChartTooltip />} />
              <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize:11 }} />
              <Bar dataKey="precision" name="Precision" fill="#3b82f6" radius={[3,3,0,0]} barSize={16} />
              <Bar dataKey="recall"    name="Recall"    fill="#8b5cf6" radius={[3,3,0,0]} barSize={16} />
              <Bar dataKey="f1"        name="F1"        fill="#22c55e" radius={[3,3,0,0]} barSize={16} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </div>
  );
}

// ── About page ────────────────────────────────────────────
function AboutPage() {
  const steps = [
    ["Step 1–2", "Data Loading & Preprocessing",  "26,709 headlines — lowercased, tokenized, stopwords removed"],
    ["Step 3",   "Feature Engineering",            "TF-IDF (10,000 features) + 5 handcrafted sarcasm signals"],
    ["Step 4",   "Sarcasm Classifier",             "Logistic Regression — 80% accuracy on 5,342 test samples"],
    ["Step 5",   "Sentiment Scoring",              "VADER compound score → Positive / Neutral / Negative"],
    ["Step 6",   "Pipeline Fusion",               "Sarcasm detected → flip raw sentiment to reveal true intent"],
    ["Step 7–8", "Evaluation & Demo",             "Results dashboard, metrics, and interactive headline testing"],
  ];
  return (
    <div style={{ maxWidth:720, display:"flex", flexDirection:"column", gap:20 }}>
      <div>
        <h2 style={{ color:"#0f172a", fontSize:22, fontWeight:700, margin:0 }}>About the Project</h2>
        <p style={{ color:"#64748b", fontSize:13, marginTop:4 }}>Sarcasm-Aware Sentiment Analysis using Contextual Text Features</p>
      </div>
      <Card>
        <p style={{ color:"#374151", fontSize:14, lineHeight:1.8, margin:0 }}>
          Standard sentiment analysis fails on sarcasm. A headline like{" "}
          <em style={{ color:"#0f172a", fontWeight:500 }}>"Oh great, another Monday!"</em>{" "}
          scores <span style={{ color:"#16a34a", fontWeight:600 }}>positive</span> despite its negative intent.
          This two-stage pipeline adds sarcasm detection that intercepts and corrects the output — revealing the true emotional tone.
        </p>
      </Card>
      <Card style={{ padding:0, overflow:"hidden" }}>
        <div style={{ padding:"16px 24px", borderBottom:"1px solid #f1f5f9" }}>
          <span style={{ color:"#0f172a", fontSize:14, fontWeight:600 }}>Pipeline Steps</span>
        </div>
        {steps.map(([step,title,desc],i) => (
          <div key={i} style={{ display:"flex", gap:20, padding:"14px 24px", borderBottom:i<steps.length-1?"1px solid #f8fafc":"none" }}>
            <div style={{ minWidth:70, color:"#8b5cf6", fontSize:11, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.04em", paddingTop:2 }}>{step}</div>
            <div>
              <div style={{ color:"#0f172a", fontSize:13, fontWeight:600 }}>{title}</div>
              <div style={{ color:"#94a3b8", fontSize:12, marginTop:2 }}>{desc}</div>
            </div>
          </div>
        ))}
      </Card>
      <Card>
        <div style={{ color:"#64748b", fontSize:11, textTransform:"uppercase", letterSpacing:"0.06em", fontWeight:500, marginBottom:12 }}>Tech Stack</div>
        <div style={{ display:"flex", flexWrap:"wrap", gap:8 }}>
          {["Python 3.13","Scikit-learn","NLTK / VADER","Flask + CORS","React","Recharts","TF-IDF","Logistic Regression"].map(t => (
            <span key={t} style={{ background:"#f8fafc", border:"1px solid #e5e7eb", borderRadius:6, padding:"4px 12px", fontSize:12, color:"#64748b" }}>{t}</span>
          ))}
        </div>
      </Card>
    </div>
  );
}

// ── Root ──────────────────────────────────────────────────
export default function App() {
  const [page, setPage] = useState("dashboard");
  return (
    <div style={{ background:"#f8fafc", minHeight:"100vh", fontFamily:"'Inter','Segoe UI',system-ui,sans-serif" }}>
      <Sidebar active={page} setActive={setPage} />
      <Topbar />
      <main style={{ marginLeft:220, paddingTop:56 }}>
        <div style={{ padding:"32px 32px 60px", maxWidth:1160 }}>
          {page === "dashboard" && <DashboardPage />}
          {page === "analyzer"  && <AnalyzerPage />}
          {page === "insights"  && <InsightsPage />}
          {page === "about"     && <AboutPage />}
        </div>
      </main>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
        * { box-sizing:border-box; margin:0; padding:0; }
        body { background:#f8fafc; }
        @keyframes fadeUp { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
        @keyframes spin   { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
        ::-webkit-scrollbar{width:5px} ::-webkit-scrollbar-track{background:#f8fafc} ::-webkit-scrollbar-thumb{background:#e2e8f0;border-radius:3px}
        textarea::placeholder,input::placeholder{color:#cbd5e1}
      `}</style>
    </div>
  );
}