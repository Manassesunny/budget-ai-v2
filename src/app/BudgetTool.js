"use client";

import { useState, useCallback, useRef } from "react";

const CATEGORY_COLORS = {
  Groceries: "#4ade80",
  Transport: "#60a5fa",
  Dining: "#f97316",
  Rent: "#a78bfa",
  Subscriptions: "#f472b6",
  Shopping: "#fbbf24",
  Healthcare: "#34d399",
  Entertainment: "#e879f9",
  Utilities: "#94a3b8",
  Income: "#86efac",
  Other: "#cbd5e1",
};

const CATEGORY_ICONS = {
  Groceries: "🛒",
  Transport: "🚗",
  Dining: "🍽️",
  Rent: "🏠",
  Subscriptions: "📱",
  Shopping: "🛍️",
  Healthcare: "💊",
  Entertainment: "🎬",
  Utilities: "⚡",
  Income: "💰",
  Other: "📦",
};

function parseCSV(text) {
  const lines = text.trim().split("\n");
  if (lines.length < 2) return [];
  const headers = lines[0].split(",").map((h) => h.trim().replace(/"/g, ""));
  return lines.slice(1).map((line) => {
    const vals = line.match(/(".*?"|[^,]+)/g) || [];
    const row = {};
    headers.forEach((h, i) => {
      row[h] = (vals[i] || "").replace(/"/g, "").trim();
    });
    return row;
  });
}

function detectColumns(rows) {
  if (!rows.length) return {};
  const keys = Object.keys(rows[0]);
  const dateKey = keys.find((k) => /date|time/i.test(k)) || keys[0];
  const descKey =
    keys.find((k) => /desc|narr|detail|merchant|payee|name/i.test(k)) ||
    keys[1];
  const amountKey =
    keys.find((k) => /amount|debit|credit|value|sum/i.test(k)) || keys[2];
  return { dateKey, descKey, amountKey };
}

export default function BudgetTool() {
  const [stage, setStage] = useState("upload");
  const [rows, setRows] = useState([]);
  const [categorised, setCategorised] = useState([]);
  const [progress, setProgress] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [error, setError] = useState(null);
  const fileRef = useRef();

  const processFile = useCallback(async (file) => {
    setError(null);
    const text = await file.text();
    const parsed = parseCSV(text);
    if (!parsed.length) {
      setError("Couldn't parse CSV — make sure it has headers and data rows.");
      return;
    }
    setRows(parsed);
    setStage("processing");
    await categoriseWithAI(parsed);
  }, []);

  async function categoriseWithAI(parsed) {
    const { dateKey, descKey, amountKey } = detectColumns(parsed);
    const descriptions = parsed.map((r) => r[descKey] || "Unknown");

    setProgress(20);

    try {
      const res = await fetch("/api/categorise", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ descriptions }),
      });

      setProgress(70);

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Server error");
      }

      const { categories } = await res.json();

      const result = parsed.map((row, i) => {
        const match = categories.find((c) => c.index === i);
        const amount = parseFloat(
          (row[amountKey] || "0").replace(/[£$€,\s]/g, "")
        );
        return {
          ...row,
          _date: row[dateKey] || "",
          _desc: row[descKey] || "Unknown",
          _amount: isNaN(amount) ? 0 : amount,
          _category: match?.category || "Other",
        };
      });

      setProgress(100);
      setCategorised(result);
      setTimeout(() => setStage("dashboard"), 400);
    } catch (e) {
      setError("AI categorisation failed: " + e.message);
      setStage("upload");
    }
  }

  const onDrop = useCallback(
    (e) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file) processFile(file);
    },
    [processFile]
  );

  const spending = categorised.filter((r) => r._category !== "Income");
  const income = categorised.filter((r) => r._category === "Income");
  const totalSpend = spending.reduce((s, r) => s + Math.abs(r._amount), 0);
  const totalIncome = income.reduce((s, r) => s + Math.abs(r._amount), 0);

  const byCategory = {};
  spending.forEach((r) => {
    if (!byCategory[r._category])
      byCategory[r._category] = { total: 0, count: 0, items: [] };
    byCategory[r._category].total += Math.abs(r._amount);
    byCategory[r._category].count += 1;
    byCategory[r._category].items.push(r);
  });

  const sortedCategories = Object.entries(byCategory).sort(
    (a, b) => b[1].total - a[1].total
  );
  const filteredItems = selectedCategory
    ? byCategory[selectedCategory]?.items || []
    : [];

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#0a0a0f",
        color: "#e8e8f0",
        fontFamily: "'DM Mono', 'Courier New', monospace",
      }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@300;400;500&family=Syne:wght@400;700;800&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: #0a0a0f; }
        ::-webkit-scrollbar-thumb { background: #333; border-radius: 2px; }
        @keyframes pulse { 0%,100% { opacity:1 } 50% { opacity:0.4 } }
        @keyframes slideUp { from { opacity:0; transform:translateY(20px) } to { opacity:1; transform:translateY(0) } }
        .card { background: #111118; border: 1px solid #1e1e2e; border-radius: 12px; }
        .upload-zone { border: 1.5px dashed #2a2a3e; border-radius: 16px; padding: 60px 40px; text-align: center; cursor: pointer; transition: all 0.2s; }
        .upload-zone:hover, .upload-zone.active { border-color: #7c6af7; background: #0d0d1a; }
        .cat-bar { height: 8px; border-radius: 4px; transition: width 0.6s cubic-bezier(.23,1,.32,1); }
        .cat-row { padding: 12px 16px; border-radius: 8px; cursor: pointer; transition: background 0.15s; display:flex; align-items:center; gap:12px; }
        .cat-row:hover { background: #1a1a28; }
        .cat-row.active { background: #1e1e2e; }
        .tx-row { padding: 10px 16px; border-bottom: 1px solid #1a1a28; display:flex; justify-content:space-between; align-items:center; animation: slideUp 0.2s ease; }
        .tx-row:last-child { border-bottom: none; }
        .badge { display:inline-block; padding: 2px 8px; border-radius: 20px; font-size: 10px; letter-spacing: 1px; text-transform:uppercase; }
        .stat-box { padding: 20px 24px; border-radius: 12px; background: #111118; border: 1px solid #1e1e2e; }
        .progress-bar { height: 3px; background: #1e1e2e; border-radius: 2px; overflow: hidden; }
        .progress-fill { height: 100%; background: linear-gradient(90deg, #7c6af7, #e879f9); border-radius: 2px; transition: width 0.4s ease; }
      `}</style>

      {/* Header */}
      <div
        style={{
          borderBottom: "1px solid #1e1e2e",
          padding: "16px 32px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              background: "#7c6af7",
              boxShadow: "0 0 8px #7c6af7",
            }}
          />
          <span
            style={{
              fontFamily: "'Syne', sans-serif",
              fontWeight: 800,
              fontSize: 15,
              letterSpacing: 2,
              color: "#e8e8f0",
            }}
          >
            BUDGET.AI
          </span>
        </div>
        {stage === "dashboard" && (
          <button
            onClick={() => {
              setStage("upload");
              setCategorised([]);
              setRows([]);
              setSelectedCategory(null);
            }}
            style={{
              background: "none",
              border: "1px solid #2a2a3e",
              color: "#888",
              padding: "6px 14px",
              borderRadius: 6,
              cursor: "pointer",
              fontSize: 11,
              letterSpacing: 1,
              fontFamily: "inherit",
            }}
          >
            NEW FILE
          </button>
        )}
      </div>

      <div style={{ maxWidth: 900, margin: "0 auto", padding: "40px 24px" }}>
        {/* UPLOAD */}
        {stage === "upload" && (
          <div style={{ animation: "slideUp 0.4s ease" }}>
            <div style={{ marginBottom: 48, textAlign: "center" }}>
              <h1
                style={{
                  fontFamily: "'Syne', sans-serif",
                  fontWeight: 800,
                  fontSize: 36,
                  letterSpacing: -1,
                  marginBottom: 12,
                }}
              >
                Your money,
                <br />
                <span
                  style={{
                    background: "linear-gradient(135deg, #7c6af7, #e879f9)",
                    WebkitBackgroundClip: "text",
                    WebkitTextFillColor: "transparent",
                  }}
                >
                  finally explained.
                </span>
              </h1>
              <p style={{ color: "#666", fontSize: 14, lineHeight: 1.7 }}>
                Upload your bank CSV and AI will categorise every transaction
                instantly.
              </p>
            </div>

            {error && (
              <div
                style={{
                  background: "#1a0a0a",
                  border: "1px solid #5a1a1a",
                  borderRadius: 8,
                  padding: "12px 16px",
                  marginBottom: 24,
                  color: "#f87171",
                  fontSize: 13,
                }}
              >
                ⚠️ {error}
              </div>
            )}

            <div
              className={`upload-zone ${dragOver ? "active" : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              onClick={() => fileRef.current.click()}
            >
              <div style={{ fontSize: 40, marginBottom: 16 }}>📂</div>
              <p style={{ color: "#aaa", marginBottom: 8, fontSize: 14 }}>
                Drag & drop your bank CSV here
              </p>
              <p style={{ color: "#444", fontSize: 12 }}>or click to browse</p>
              <input
                ref={fileRef}
                type="file"
                accept=".csv"
                style={{ display: "none" }}
                onChange={(e) =>
                  e.target.files[0] && processFile(e.target.files[0])
                }
              />
            </div>

            <div
              style={{
                marginTop: 40,
                display: "grid",
                gridTemplateColumns: "1fr 1fr 1fr",
                gap: 16,
              }}
            >
              {[
                {
                  icon: "🔒",
                  title: "Private",
                  desc: "Your CSV is never stored — processed and discarded",
                },
                {
                  icon: "⚡",
                  title: "Instant",
                  desc: "AI categorises hundreds of rows in seconds",
                },
                {
                  icon: "🎯",
                  title: "Smart",
                  desc: "Understands messy bank descriptions automatically",
                },
              ].map((f) => (
                <div key={f.title} className="card" style={{ padding: "20px" }}>
                  <div style={{ fontSize: 24, marginBottom: 8 }}>{f.icon}</div>
                  <div
                    style={{
                      fontFamily: "'Syne', sans-serif",
                      fontWeight: 700,
                      fontSize: 13,
                      marginBottom: 4,
                    }}
                  >
                    {f.title}
                  </div>
                  <div
                    style={{ color: "#555", fontSize: 12, lineHeight: 1.6 }}
                  >
                    {f.desc}
                  </div>
                </div>
              ))}
            </div>

            <div
              style={{
                marginTop: 32,
                padding: "16px 20px",
                background: "#0d0d18",
                border: "1px solid #1a1a2e",
                borderRadius: 10,
              }}
            >
              <p style={{ color: "#555", fontSize: 12, lineHeight: 1.8 }}>
                <span style={{ color: "#7c6af7" }}>Expected CSV format:</span>{" "}
                Any CSV with columns for Date, Description, and Amount.
                <br />
                Works with Monzo, Starling, Barclays, HSBC, Revolut, and most
                UK bank exports.
              </p>
            </div>
          </div>
        )}

        {/* PROCESSING */}
        {stage === "processing" && (
          <div
            style={{
              textAlign: "center",
              padding: "80px 0",
              animation: "slideUp 0.3s ease",
            }}
          >
            <div
              style={{
                fontSize: 48,
                marginBottom: 24,
                animation: "pulse 1.5s infinite",
              }}
            >
              🤖
            </div>
            <h2
              style={{
                fontFamily: "'Syne', sans-serif",
                fontWeight: 800,
                fontSize: 24,
                marginBottom: 8,
              }}
            >
              Analysing transactions
            </h2>
            <p style={{ color: "#555", fontSize: 13, marginBottom: 40 }}>
              AI is reading {rows.length} transactions…
            </p>
            <div style={{ maxWidth: 300, margin: "0 auto" }}>
              <div className="progress-bar">
                <div
                  className="progress-fill"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p
                style={{
                  color: "#444",
                  fontSize: 11,
                  marginTop: 10,
                  letterSpacing: 1,
                }}
              >
                {progress}% COMPLETE
              </p>
            </div>
          </div>
        )}

        {/* DASHBOARD */}
        {stage === "dashboard" && (
          <div style={{ animation: "slideUp 0.4s ease" }}>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr 1fr",
                gap: 16,
                marginBottom: 32,
              }}
            >
              <div className="stat-box">
                <div
                  style={{
                    color: "#555",
                    fontSize: 11,
                    letterSpacing: 1.5,
                    marginBottom: 8,
                  }}
                >
                  TOTAL SPEND
                </div>
                <div
                  style={{
                    fontFamily: "'Syne', sans-serif",
                    fontWeight: 800,
                    fontSize: 28,
                    color: "#f87171",
                  }}
                >
                  £{totalSpend.toFixed(2)}
                </div>
                <div style={{ color: "#444", fontSize: 11, marginTop: 4 }}>
                  {spending.length} transactions
                </div>
              </div>
              <div className="stat-box">
                <div
                  style={{
                    color: "#555",
                    fontSize: 11,
                    letterSpacing: 1.5,
                    marginBottom: 8,
                  }}
                >
                  TOTAL INCOME
                </div>
                <div
                  style={{
                    fontFamily: "'Syne', sans-serif",
                    fontWeight: 800,
                    fontSize: 28,
                    color: "#4ade80",
                  }}
                >
                  £{totalIncome.toFixed(2)}
                </div>
                <div style={{ color: "#444", fontSize: 11, marginTop: 4 }}>
                  {income.length} transactions
                </div>
              </div>
              <div className="stat-box">
                <div
                  style={{
                    color: "#555",
                    fontSize: 11,
                    letterSpacing: 1.5,
                    marginBottom: 8,
                  }}
                >
                  NET
                </div>
                <div
                  style={{
                    fontFamily: "'Syne', sans-serif",
                    fontWeight: 800,
                    fontSize: 28,
                    color:
                      totalIncome - totalSpend >= 0 ? "#4ade80" : "#f87171",
                  }}
                >
                  £{(totalIncome - totalSpend).toFixed(2)}
                </div>
                <div style={{ color: "#444", fontSize: 11, marginTop: 4 }}>
                  {sortedCategories.length} categories
                </div>
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 24,
              }}
            >
              <div className="card" style={{ padding: 24 }}>
                <h3
                  style={{
                    fontFamily: "'Syne', sans-serif",
                    fontWeight: 700,
                    fontSize: 13,
                    letterSpacing: 1,
                    color: "#888",
                    marginBottom: 20,
                  }}
                >
                  SPENDING BY CATEGORY
                </h3>
                {sortedCategories.map(([cat, data]) => (
                  <div
                    key={cat}
                    className={`cat-row ${
                      selectedCategory === cat ? "active" : ""
                    }`}
                    onClick={() =>
                      setSelectedCategory(
                        selectedCategory === cat ? null : cat
                      )
                    }
                  >
                    <span style={{ fontSize: 18, minWidth: 24 }}>
                      {CATEGORY_ICONS[cat] || "📦"}
                    </span>
                    <div style={{ flex: 1 }}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          marginBottom: 5,
                        }}
                      >
                        <span style={{ fontSize: 13, color: "#ccc" }}>
                          {cat}
                        </span>
                        <span
                          style={{
                            fontSize: 13,
                            fontWeight: 500,
                            color: "#e8e8f0",
                          }}
                        >
                          £{data.total.toFixed(2)}
                        </span>
                      </div>
                      <div
                        style={{
                          background: "#1e1e2e",
                          height: 6,
                          borderRadius: 3,
                          overflow: "hidden",
                        }}
                      >
                        <div
                          className="cat-bar"
                          style={{
                            width: `${(data.total / totalSpend) * 100}%`,
                            background: CATEGORY_COLORS[cat] || "#94a3b8",
                          }}
                        />
                      </div>
                      <div
                        style={{ color: "#444", fontSize: 11, marginTop: 3 }}
                      >
                        {data.count} transactions ·{" "}
                        {((data.total / totalSpend) * 100).toFixed(1)}%
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div
                className="card"
                style={{ padding: 24, overflow: "hidden" }}
              >
                {!selectedCategory ? (
                  <>
                    <h3
                      style={{
                        fontFamily: "'Syne', sans-serif",
                        fontWeight: 700,
                        fontSize: 13,
                        letterSpacing: 1,
                        color: "#888",
                        marginBottom: 20,
                      }}
                    >
                      SPENDING BREAKDOWN
                    </h3>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      {sortedCategories.slice(0, 6).map(([cat, data]) => (
                        <div
                          key={cat}
                          style={{ display: "flex", alignItems: "center", gap: 10 }}
                        >
                          <div
                            style={{
                              width: 10,
                              height: 10,
                              borderRadius: "50%",
                              background: CATEGORY_COLORS[cat] || "#94a3b8",
                              flexShrink: 0,
                            }}
                          />
                          <div
                            style={{
                              flex: 1,
                              height: 24,
                              background: "#1a1a28",
                              borderRadius: 4,
                              overflow: "hidden",
                              position: "relative",
                            }}
                          >
                            <div
                              style={{
                                position: "absolute",
                                left: 0,
                                top: 0,
                                height: "100%",
                                width: `${(data.total / totalSpend) * 100}%`,
                                background:
                                  (CATEGORY_COLORS[cat] || "#94a3b8") + "33",
                                borderRight: `2px solid ${
                                  CATEGORY_COLORS[cat] || "#94a3b8"
                                }`,
                                transition:
                                  "width 0.8s cubic-bezier(.23,1,.32,1)",
                              }}
                            />
                            <div
                              style={{
                                position: "absolute",
                                left: 8,
                                top: "50%",
                                transform: "translateY(-50%)",
                                fontSize: 11,
                                color: "#999",
                              }}
                            >
                              {cat}
                            </div>
                            <div
                              style={{
                                position: "absolute",
                                right: 8,
                                top: "50%",
                                transform: "translateY(-50%)",
                                fontSize: 11,
                                color: "#666",
                              }}
                            >
                              {((data.total / totalSpend) * 100).toFixed(0)}%
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                    <p
                      style={{
                        color: "#333",
                        fontSize: 11,
                        marginTop: 20,
                        textAlign: "center",
                      }}
                    >
                      ← Click a category to see transactions
                    </p>
                  </>
                ) : (
                  <>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: 16,
                      }}
                    >
                      <h3
                        style={{
                          fontFamily: "'Syne', sans-serif",
                          fontWeight: 700,
                          fontSize: 13,
                          letterSpacing: 1,
                          color: CATEGORY_COLORS[selectedCategory] || "#888",
                        }}
                      >
                        {CATEGORY_ICONS[selectedCategory]}{" "}
                        {selectedCategory.toUpperCase()}
                      </h3>
                      <button
                        onClick={() => setSelectedCategory(null)}
                        style={{
                          background: "none",
                          border: "none",
                          color: "#444",
                          cursor: "pointer",
                          fontSize: 18,
                        }}
                      >
                        ×
                      </button>
                    </div>
                    <div style={{ maxHeight: 400, overflowY: "auto" }}>
                      {filteredItems.map((item, i) => (
                        <div key={i} className="tx-row">
                          <div>
                            <div
                              style={{
                                fontSize: 12,
                                color: "#ccc",
                                marginBottom: 2,
                              }}
                            >
                              {item._desc}
                            </div>
                            <div style={{ fontSize: 10, color: "#444" }}>
                              {item._date}
                            </div>
                          </div>
                          <div
                            style={{
                              color: "#f87171",
                              fontSize: 13,
                              fontWeight: 500,
                              flexShrink: 0,
                              marginLeft: 12,
                            }}
                          >
                            £{Math.abs(item._amount).toFixed(2)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>

            <div
              className="card"
              style={{ marginTop: 24, padding: 0, overflow: "hidden" }}
            >
              <div
                style={{
                  padding: "16px 24px",
                  borderBottom: "1px solid #1e1e2e",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <h3
                  style={{
                    fontFamily: "'Syne', sans-serif",
                    fontWeight: 700,
                    fontSize: 13,
                    letterSpacing: 1,
                    color: "#888",
                  }}
                >
                  ALL TRANSACTIONS
                </h3>
                <span style={{ color: "#444", fontSize: 11 }}>
                  {categorised.length} rows
                </span>
              </div>
              <div style={{ maxHeight: 320, overflowY: "auto" }}>
                {categorised.map((row, i) => (
                  <div
                    key={i}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "10px 24px",
                      borderBottom: "1px solid #0f0f18",
                    }}
                  >
                    <div
                      style={{
                        color: "#444",
                        fontSize: 11,
                        width: 90,
                        flexShrink: 0,
                      }}
                    >
                      {row._date}
                    </div>
                    <div
                      style={{
                        flex: 1,
                        fontSize: 12,
                        color: "#aaa",
                        padding: "0 16px",
                      }}
                    >
                      {row._desc}
                    </div>
                    <div style={{ flexShrink: 0, marginRight: 16 }}>
                      <span
                        className="badge"
                        style={{
                          background:
                            (CATEGORY_COLORS[row._category] || "#94a3b8") +
                            "22",
                          color: CATEGORY_COLORS[row._category] || "#94a3b8",
                        }}
                      >
                        {row._category}
                      </span>
                    </div>
                    <div
                      style={{
                        color: row._amount < 0 ? "#f87171" : "#4ade80",
                        fontSize: 12,
                        fontWeight: 500,
                        width: 80,
                        textAlign: "right",
                      }}
                    >
                      £{Math.abs(row._amount).toFixed(2)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
