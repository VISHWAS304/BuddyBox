/**
 * @license
 * Copyright (c) 2014, 2025, Oracle and/or its affiliates.
 * Licensed under The Universal Permissive License (UPL), Version 1.0
 * as shown at https://oss.oracle.com/licenses/upl/
 * @ignore
 */
/*
 * Your dashboard ViewModel code goes here
 */
define(["../accUtils"], function (accUtils) {
  function DashboardViewModel() {
    // Below are a set of the ViewModel methods invoked by the oj-module component.
    // Please reference the oj-module jsDoc for additional information.

    /**
     * Optional ViewModel method invoked after the View is inserted into the
     * document DOM.  The application can put logic that requires the DOM being
     * attached here.
     * This method might be called multiple times - after the View is created
     * and inserted into the DOM and after the View is reconnected
     * after being disconnected.
     */
    this.connected = () => {
      accUtils.announce("Dashboard page loaded.");
      document.title = "Dashboard";
      /* ---------- Config ---------- */
      const API_QUERY_RUN_DATA = "http://127.0.0.1:8004/api/query/run";
      const API_QUERY_RUN_DOCS = "http://127.0.0.1:8004/api/docs/run";
      const API_SUGG_BASE = "http://127.0.0.1:8002";
      const API_FOLLOWUPS_BY_KEY = (key) =>
        `http://127.0.0.1:8004/api/history/followups?cache_key=${encodeURIComponent(
          key
        )}`;

      const API_FOLLOWUPS_BY_USER = (uid) =>
        `http://127.0.0.1:8004/api/history/followups?user_id=${encodeURIComponent(
          uid
        )}&limit=8`;

      const USER_ID = "u123";
      // http://193.122.141.146:7001/api/query/run";
      /* ---------- DOM refs ---------- */
      const fab = document.getElementById("fab");
      const panel = document.getElementById("panel");
      const closeBtn = document.getElementById("close");
      const appTabs = document.querySelectorAll(".app-tab");
      const sidebar = document.getElementById("sidebar");
      const bodyGrid = document.getElementById("body");
      const resizer = document.getElementById("resizer");
      const sbToggle = document.getElementById("sb-toggle");
      const tabs = document.querySelectorAll("#sb-tabs .tab");
      const paneSugg = document.getElementById("pane-sugg");
      const paneRt = document.getElementById("pane-rt");
      const paneHist = document.getElementById("pane-hist");
      const messages = document.getElementById("messages");
      const qInput = document.getElementById("q");
      const sendBtn = document.getElementById("send");

      /* ---------- Chart DOM ---------- */
      const chartModal = document.getElementById("chart-modal");
      const chartClose = document.getElementById("chart-close");
      const chartTypeSel = document.getElementById("chart-type");
      const xColSel = document.getElementById("x-col");
      const yColsSel = document.getElementById("y-cols");
      const aggSel = document.getElementById("agg");
      const legendSel = document.getElementById("legend");
      const topnSel = document.getElementById("topn");
      const applyChartBtn = document.getElementById("apply-chart");
      const chartCanvas = document.getElementById("chart-canvas");
      const chartColorSel = document.getElementById("chart-color");
      const chartDownload = document.getElementById("chart-download");
      const stackedChk = document.getElementById("stacked");
      const labelsChk = document.getElementById("labels");
      const gridlinesChk = document.getElementById("gridlines");
      const chartTitleInput = document.getElementById("chart-title-input");
      const API_HISTORY_BY_USER = (uid, tid) =>
        `http://127.0.0.1:8004/api/history?user_id=${encodeURIComponent(
          uid
        )}&tenant_id=${encodeURIComponent(tid)}`;
      const TENANT_ID = "ECOUI";

      /* ---------- State ---------- */
      let blk = 0;
      let chatMode = localStorage.getItem("ovc_chat_mode") || "data";
      let routineQueries = JSON.parse(
        localStorage.getItem("ovc_routines_v1") || "[]"
      );
      const CACHE_KEY_DATA = "ovc_cache_v4_data";
      const CACHE_KEY_DOCS = "ovc_cache_v4_docs";
      let lastCacheKey = null;
      let lastRowsForChart = [];
      let chartInstance = null;

      /* ---------- Utils ---------- */
      const esc = (s) =>
        String(s).replace(
          /[&<>]/g,
          (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[m])
        );
      function nowStr(d) {
        return new Date(d).toLocaleString();
      }
      function appendMsg(html, who = "bot") {
        const d = document.createElement("div");
        d.className = `msg ${who === "user" ? "user" : "bot"}`;
        d.innerHTML = html;
        messages.appendChild(d);
        messages.scrollTop = messages.scrollHeight;
      }

      
      /* ---------- Resizable sidebar ---------- */
      (function makeResizable() {
        let startX = 0,
          startW = 0;
        const minW = 200,
          maxW = 520;
        resizer.addEventListener("mousedown", (e) => {
          e.preventDefault();
          startX = e.clientX;
          const cs = getComputedStyle(sidebar);
          startW = parseInt(cs.width, 10);
          document.addEventListener("mousemove", onMove);
          document.addEventListener("mouseup", onUp);
        });
        function onMove(e) {
          const dx = e.clientX - startX;
          const newW = Math.max(minW, Math.min(maxW, startW + dx));
          // grid: sidebar | resizer | main
          document.getElementById(
            "body"
          ).style.gridTemplateColumns = `${newW}px 8px 1fr`;
          // widen text area so long titles show
          document
            .querySelectorAll(".row .title")
            .forEach((el) => (el.style.maxWidth = newW - 80 + "px"));
        }
        function onUp() {
          document.removeEventListener("mousemove", onMove);
          document.removeEventListener("mouseup", onUp);
        }
      })();

      /* ---------- App tabs ---------- */
      function resetChatUIForMode() {
        messages.innerHTML = `<div class="msg bot"><b>OneVue Copilot:</b> Ask anything, click a suggestion, or pick a history entry.</div>`;
        qInput.value = "";
        qInput.placeholder =
          chatMode === "data"
            ? "Ask about your data…"
            : "Upload your invoice …";
        drawHistory();
        loadSuggestions();
        drawRoutines();
      }
      appTabs.forEach((t) => {
        t.addEventListener("click", () => {
          if (t.classList.contains("active")) return;
          appTabs.forEach((x) => x.classList.remove("active"));
          t.classList.add("active");
          chatMode = t.dataset.mode;
          localStorage.setItem("ovc_chat_mode", chatMode);
          resetChatUIForMode();
        });
      });
      appTabs.forEach((t) =>
        t.classList.toggle("active", t.dataset.mode === chatMode)
      );

      /* ---------- Sidebar + tabs ---------- */
      sbToggle.addEventListener("click", () => {
        bodyGrid.classList.toggle("sidebar-collapsed");
      });
      tabs.forEach((t) => {
        t.addEventListener("click", () => {
          tabs.forEach((x) => x.classList.remove("active"));
          t.classList.add("active");
          const tab = t.dataset.tab;
          paneSugg.style.display = tab === "suggestions" ? "" : "none";
          paneRt.style.display = tab === "routines" ? "" : "none";
          paneHist.style.display = tab === "history" ? "" : "none";
        });
      });

      /* ---------- Cache helpers ---------- */
      function cacheKey() {
        return chatMode === "data" ? CACHE_KEY_DATA : CACHE_KEY_DOCS;
      }
      function readCache() {
        try {
          return JSON.parse(localStorage.getItem(cacheKey()) || "[]");
        } catch {
          return [];
        }
      }
      function writeCache(arr) {
        localStorage.setItem(cacheKey(), JSON.stringify(arr));
      }
      function addCache(entry) {
        const arr = readCache();
        arr.unshift(entry);
        writeCache(arr.slice(0, 200));
      }
      function delCache(id) {
        writeCache(readCache().filter((e) => e.id !== id));
        drawHistory();
      }

      /* ---------- Suggestions / Routines / History ---------- */
      const SUGG_ENDPOINTS = [
        (uid) => `${API_SUGG_BASE}/api/suggestions/${encodeURIComponent(uid)}`,
        (uid) =>
          `${API_SUGG_BASE}/api/suggestions?user_id=${encodeURIComponent(uid)}`,
      ];
      async function loadSuggestions() {
        paneSugg.innerHTML = "";
        paneSugg.appendChild(
          rowTitle("Smart suggestions", [
            ["↻", "Refresh", () => loadSuggestions()],
          ])
        );
        const list = document.createElement("div");
        list.className = "list";
        paneSugg.appendChild(list);

        const defaults =
          chatMode === "data"
            ? [
                "Top 10 invoices by amount",
                "Top 10 customers by total billed",
                "Total invoices by month",
                "Products with highest sales",
              ]
            : [
                "Summarize latest PDF",
                "Extract key dates & owners",
                "List action items by owner",
                "Find emails in docs",
              ];

        const put = (arr) => {
          list.innerHTML = "";
          arr.slice(0, 12).forEach((text) => {
            const item = rowClickable(text, "", null);
            item.title = text; // full query on hover
            item.addEventListener("click", () => sendQuery(text));
            list.appendChild(item);
          });
        };

        for (const fn of SUGG_ENDPOINTS) {
          try {
            const r = await fetch(fn("u123"));
            if (!r.ok) throw 0;
            const j = await r.json();
            const arr = Array.isArray(j?.suggestions)
              ? j.suggestions
              : Array.isArray(j)
              ? j
              : [];
            if (arr?.length) {
              put(arr);
              return;
            }
          } catch {}
        }
        put(defaults);
      }
      /* ===========================================================
   🌿 Routine Queries Section — Functional + Elegant Version
   =========================================================== */

      /* Persistent localStorage data */
      let routineStats = JSON.parse(
        localStorage.getItem("ovc_routine_stats_v1") || "{}"
      );

      /* 🧱 Draw Routines UI */
      function drawRoutines() {
        paneRt.innerHTML = "";
        paneRt.appendChild(
          rowTitle("Routine queries", [
            [
              "＋",
              "Add",
              () => {
                const v = prompt("✨ Enter new routine query:");
                if (!v) return;
                if (
                  !routineQueries.some(
                    (x) => x.toLowerCase() === v.toLowerCase()
                  )
                ) {
                  routineQueries.push(v);
                  localStorage.setItem(
                    "ovc_routines_v1",
                    JSON.stringify(routineQueries)
                  );
                  drawRoutines();
                } else {
                  alert("⚠️ This routine already exists!");
                }
              },
            ],
          ])
        );

        const list = document.createElement("div");
        list.className = "list";
        paneRt.appendChild(list);

        if (!routineQueries.length) {
          list.appendChild(emptyNote("No routines yet. Click ＋ to add one."));
          return;
        }

        routineQueries.forEach((text, idx) => {
          const runs = routineStats[text] || 0;

          const row = document.createElement("div");
          row.className = "row rise-in routine-row";
          row.innerHTML = `
      <div style="min-width:0;display:flex;flex-direction:column;gap:2px">
        <div class="title">${esc(text)}</div>
        <div class="meta">
          Executed <span class="run-count">${runs}</span> ${
            runs === 1 ? "time" : "times"
          }
        </div>
      </div>
      <div class="row-actions">
        <span class="icon bin" title="Delete">🗑️</span>
      </div>
    `;

          /* ✅ Click = run query + increment count + animate */
          row.addEventListener("click", () => {
            sendQuery(text);
            const newCount = (routineStats[text] || 0) + 1;
            routineStats[text] = newCount;
            localStorage.setItem(
              "ovc_routine_stats_v1",
              JSON.stringify(routineStats)
            );

            const meta = row.querySelector(".meta");
            meta.innerHTML = `Executed <span class="run-count">${newCount}</span> ${
              newCount === 1 ? "time" : "times"
            }`;

            const badge = meta.querySelector(".run-count");
            badge.classList.add("pulse");
            setTimeout(() => badge.classList.remove("pulse"), 450);
          });

          /* 🗑️ Delete routine query */
          row.querySelector(".bin").addEventListener("click", (e) => {
            e.stopPropagation();
            if (confirm(`🗑️ Delete routine "${text}"?`)) {
              routineQueries.splice(idx, 1);
              delete routineStats[text];
              localStorage.setItem(
                "ovc_routines_v1",
                JSON.stringify(routineQueries)
              );
              localStorage.setItem(
                "ovc_routine_stats_v1",
                JSON.stringify(routineStats)
              );

              row.classList.add("hist-deleting");
              setTimeout(() => row.remove(), 400);
            }
          });

          list.appendChild(row);
        });
      }

      /* 🪶 Utility: show note when empty */
      function emptyNote(text) {
        const d = document.createElement("div");
        d.className = "muted rise-in";
        d.style.padding = "2px 4px";
        d.textContent = text;
        return d;
      }

      async function drawHistory() {
        paneHist.innerHTML = "";
        paneHist.appendChild(
          rowTitle("History", [["↻", "Reload", () => drawHistory()]])
        );

        // Filter bar
        const filter = document.createElement("div");
        filter.className = "row";
        filter.innerHTML = `
    <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1">
      <input id="hist-filter" placeholder="Filter…" style="flex:1; background:transparent; border:0; outline:0; color:inherit; font-size:var(--sb-text); min-width:0">
    </div>
    <div class="row-actions"><button class="icon" id="hist-search" title="Search">🔎</button></div>`;
        paneHist.appendChild(filter);

        const list = document.createElement("div");
        list.className = "list";
        paneHist.appendChild(list);

        try {
          const res = await fetch(API_HISTORY_BY_USER(USER_ID, TENANT_ID), {
            headers: {
              "X-Tenant-Id": TENANT_ID,
              "X-User-Id": USER_ID,
            },
          });
          if (!res.ok) throw new Error(`Failed to fetch: ${res.status}`);
          const data = await res.json();
          const items = data.history || [];

          const render = () => {
            list.innerHTML = "";
            const q = (
              document.getElementById("hist-filter").value || ""
            ).toLowerCase();
            const arr = items.filter(
              (e) =>
                !q ||
                e.NATURAL_QUERY?.toLowerCase().includes(q) ||
                e.GENERATED_SQL?.toLowerCase().includes(q)
            );
            if (!arr.length) {
              list.appendChild(emptyNote("No history found."));
              return;
            }

            const sbWidth = parseInt(getComputedStyle(sidebar).width, 10);

            arr.forEach((item, i) => {
              const title = item.NATURAL_QUERY || "(no query text)";
              const meta = `${new Date(item.EXECUTED_AT).toLocaleString()} • ${
                item.STATUS || "UNKNOWN"
              }`;

              const row = document.createElement("div");
              row.className = "row hist-row rise-in";
              row.style.animationDelay = `${i * 0.04}s`;

              // --- Determine tint ---
              const status = (item.STATUS || "").toUpperCase();
              let bg = "var(--chip)";
              let brd = "var(--chip-brd)";
              if (status.includes("SUCCESS") || status.includes("COMPLETED")) {
                row.classList.add("hist-success");
              } else if (status.includes("FAIL") || status.includes("ERROR")) {
                row.classList.add("hist-fail");
              }

              row.innerHTML = `
          <div style="min-width:0;display:flex;flex-direction:column;gap:2px">
            <div class="title">${esc(title)}</div>
            <div class="meta">${esc(meta)}</div>
          </div>
          <div class="row-actions">
            <span class="icon bin" title="Delete">🗑️</span>
          </div>
        `;
              row.querySelector(".title").style.maxWidth =
                Math.max(160, sbWidth - 120) + "px";

              // ✅ Click → restore query (proper parsing and rendering)
              row.addEventListener("click", () => {
                appendMsg(esc(title), "user");
                attachInlineRoutineButtonToLastUser(title);

                let raw = item.RESPONSE_TEXT || item.ERROR_MESSAGE || "";
                let parsed = null;

                // Try parsing multiple times (handles double-encoded or stringified arrays)
                try {
                  parsed = JSON.parse(raw);
                  if (
                    typeof parsed === "string" &&
                    parsed.trim().startsWith("{")
                  ) {
                    parsed = JSON.parse(parsed);
                  } else if (
                    Array.isArray(parsed) &&
                    typeof parsed[0] === "string"
                  ) {
                    parsed = parsed.map((x) => {
                      try {
                        return JSON.parse(x);
                      } catch {
                        return x;
                      }
                    });
                  }
                } catch {
                  try {
                    parsed = tryParseJSON(raw);
                  } catch {
                    parsed = { message: raw || "No response stored" };
                  }
                }

                // Normalize to { rows: [...] } shape for renderPayload
                const payload = Array.isArray(parsed)
                  ? { rows: parsed }
                  : parsed && typeof parsed === "object"
                  ? parsed
                  : { info: String(parsed) };

                appendMsg(
                  "<b>OneVue Copilot:</b> Restored previous result from history.",
                  "bot"
                );
                renderPayload(payload, title);
              });

              // Delete button (frontend only)
              row.querySelector(".bin").addEventListener("click", (e) => {
                e.stopPropagation();
                if (confirm("Delete this history item?")) {
                  row.classList.add("hist-deleting");
                  setTimeout(() => {
                    row.remove();
                    // 🟡 TODO: Connect to backend DELETE /api/history/:id
                    console.log("Pending delete:", item.ID || item.id);
                  }, 400);
                }
              });

              list.appendChild(row);
            });
          };

          render();
          document.getElementById("hist-search").onclick = render;
          document
            .getElementById("hist-filter")
            .addEventListener("keydown", (e) => {
              if (e.key === "Enter") render();
            });
        } catch (err) {
          console.error("History fetch error:", err);
          list.innerHTML = `<div class="muted">⚠️ ${esc(err.message)}</div>`;
        }
      }

      /* Row helpers */
      function rowTitle(text, actions = []) {
        const d = document.createElement("div");
        d.className = "row rise-in";
        d.style.cursor = "default";
        d.innerHTML = `<div style="min-width:0"><div class="title">${esc(
          text
        )}</div></div><div class="row-actions"></div>`;
        const ra = d.querySelector(".row-actions");
        actions.forEach(([icon, label, fn]) => {
          const b = document.createElement("button");
          b.className = "icon";
          b.textContent = icon;
          b.title = label;
          b.onclick = (e) => {
            e.stopPropagation();
            fn();
          };
          ra.appendChild(b);
        });
        return d;
      }
      function rowClickable(title, meta, onDelete) {
        const d = document.createElement("div");
        d.className = "row rise-in";
        d.innerHTML = `<div style="min-width:0;display:flex;flex-direction:column;gap:2px">
      <div class="title">${esc(title)}</div>
      <div class="meta">${esc(meta || "")}</div>
    </div>
    <div class="row-actions"></div>`;
        if (onDelete) {
          const del = document.createElement("span");
          del.className = "icon bin";
          del.textContent = "🗑️";
          del.title = "Delete";
          del.onclick = (e) => {
            e.stopPropagation();
            onDelete();
          };
          d.querySelector(".row-actions").appendChild(del);
        }
        return d;
      }
      function emptyNote(text) {
        const d = document.createElement("div");
        d.className = "muted rise-in";
        d.style.padding = "2px 4px";
        d.textContent = text;
        return d;
      }

      /* ---------- JSON parsing & rows ---------- */
      function tryParseJSON(raw) {
        try {
          return JSON.parse(raw);
        } catch {}
        try {
          const fixed = raw
            .replace(/(['"])?([a-zA-Z0-9_]+)\1?\s*:/g, '"$2":')
            .replace(/'/g, '"')
            .replace(/,\s*([}\]])/g, "$1");
          return JSON.parse(fixed);
        } catch {}
        return { message: String(raw || "") };
      }
      function deepFindRows(root) {
        const Q = [root],
          seen = new Set();
        const isObjArr = (a) =>
          Array.isArray(a) &&
          a.length > 0 &&
          a.every((v) => v && typeof v === "object" && !Array.isArray(v));
        const isColRows = (n) =>
          Array.isArray(n?.columns) &&
          Array.isArray(n?.rows) &&
          Array.isArray(n.rows[0]);
        while (Q.length) {
          const node = Q.shift();
          if (!node || typeof node !== "object" || seen.has(node)) continue;
          seen.add(node);
          if (isObjArr(node)) return { rows: node, hint: "<root[]>" };
          for (const k of [
            "result",
            "rows",
            "data",
            "items",
            "records",
            "results",
            "entries",
          ]) {
            const v = node[k];
            if (isObjArr(v)) return { rows: v, hint: k };
          }
          if (isColRows(node)) {
            const headers = node.columns.map((c) =>
              typeof c === "object"
                ? c.name || c.key || c.field || "col"
                : String(c)
            );
            const mapped = node.rows.map((r) =>
              Object.fromEntries(headers.map((h, i) => [h, r[i]]))
            );
            return { rows: mapped, hint: "columns+rows" };
          }
          for (const v of Object.values(node)) {
            if (v && typeof v === "object") Q.push(v);
          }
        }
        return { rows: [], hint: "no-match" };
      }
      function coerceRows(a) {
        if (!Array.isArray(a)) return [];
        if (!a.length) return [];
        if (typeof a[0] === "object" && !Array.isArray(a[0])) return a;
        return a.map((v) => ({ value: v }));
      }

      /* ---------- Modern progress console (bar + fading logs) ---------- */
      const PROG_STEPS = [
        ["🤝", "Connecting LLM"],
        ["🧠", "Generating SQL"],
        ["🗄️", "Connecting Database"],
        ["🔎", "Querying Data"],
        ["📥", "Getting Results"],
        ["🧹", "Cleaning & Formatting"],
        ["🧾", "Preparing Table"],
      ];
      function showProgressConsole() {
        const id = `pg-${++blk}`;
        const wrap = document.createElement("div");
        wrap.className = "msg bot progress";
        wrap.id = id;

        const log = document.createElement("div");
        log.className = "p-log";
        const bar = `<div class="bar-wrap">
      <div class="fill"></div>
      <div class="pct-badge" style="left:0%">0%</div>
    </div>`;
        wrap.appendChild(log);
        wrap.insertAdjacentHTML("beforeend", bar);
        messages.appendChild(wrap);
        messages.scrollTop = messages.scrollHeight;

        const fill = wrap.querySelector(".fill");
        const badge = wrap.querySelector(".pct-badge");
        let p = 0,
          idx = 0,
          timer = null,
          running = true;

        function to(val) {
          p = Math.max(p, Math.min(100, val));
          fill.style.width = p + "%";
          fill.classList.add("anim");
          const x = Math.max(6, Math.min(94, p));
          badge.style.left = x + "%";
          badge.textContent = Math.round(p) + "%";
        }
        function addEntry(icon, text) {
          const e = document.createElement("div");
          e.className = "entry";
          e.innerHTML = `<span class="p-ico">${icon}</span>${esc(text)}`;
          log.appendChild(e);
          messages.scrollTop = messages.scrollHeight;
          return e;
        }
        // sequentially add entries with fade-in
        const entries = [];
        function stepIn() {
          if (idx >= PROG_STEPS.length) return;
          const [ic, txt] = PROG_STEPS[idx];
          const e = addEntry(ic, txt);
          entries.push(e);
          idx++;
        }
        stepIn(); // first

        // drive bar + step additions
        timer = setInterval(() => {
          if (!running) return;
          const checkpoints = [12, 26, 42, 60, 78, 92, 98];
          if (
            entries.length < PROG_STEPS.length &&
            p >= (checkpoints[entries.length - 1] || 0) - 2
          ) {
            stepIn();
          }
          to(
            Math.min(
              checkpoints[entries.length - 1] || 98,
              p + Math.random() * 4 + 1.3
            )
          );
        }, 520);

        return {
          bumpToAlmostDone() {
            to(Math.max(p, 98));
            while (entries.length < PROG_STEPS.length) {
              stepIn();
            }
          },
          async finishAndWait() {
            running = false;
            clearInterval(timer);
            // sweep remaining to 100
            await new Promise((resolve) => {
              const start = p,
                end = 100,
                dur = 900,
                t0 = performance.now();
              function tick(t) {
                const k = Math.min(1, (t - t0) / dur);
                to(start + (end - start) * k);
                if (k < 1) requestAnimationFrame(tick);
                else resolve();
              }
              requestAnimationFrame(tick);
            });
            // fade out logs in a wave, then remove progress block
            let i = 0;
            const wave = () =>
              new Promise((res) => {
                const int = setInterval(() => {
                  if (i >= entries.length) {
                    clearInterval(int);
                    return res();
                  }
                  entries[i++].classList.add("fade-out");
                }, 80);
              });
            await wave();
            await new Promise((r) => setTimeout(r, 250));
          },
          remove() {
            wrap.remove();
          },
        };
      }

      /* ---------- Follow-ups helpers ---------- */
      function showFollowupsLoading() {
        const wrap = document.createElement("div");
        wrap.className = "msg bot rise-in";
        wrap.innerHTML = `<div class="fu-loading">Generating follow-ups…</div>`;
        messages.appendChild(wrap);
        messages.scrollTop = messages.scrollHeight;
        return { replace: (node) => wrap.replaceWith(node) };
      }
      async function fetchFollowups(cacheKey) {
        if (cacheKey) {
          try {
            const r = await fetch(API_FOLLOWUPS_BY_KEY(cacheKey));
            if (r.ok) {
              const j = await r.json();
              if (Array.isArray(j.followups) && j.followups.length)
                return j.followups;
            }
          } catch {}
        }
        try {
          const r2 = await fetch(API_FOLLOWUPS_BY_USER(USER_ID));
          if (r2.ok) {
            const j2 = await r2.json();
            if (Array.isArray(j2.followups) && j2.followups.length)
              return j2.followups;
          }
        } catch {}
        return [];
      }
      function buildHeuristicFollowups(rows) {
        if (!rows || !rows.length) return [];
        const cols = Object.keys(rows[0] || {});
        const numeric = cols.filter((c) =>
          rows.some((r) => !isNaN(parseFloat(r[c])))
        );
        const first = cols[0] || "group";
        const fups = [];
        if (numeric[0]) fups.push(`Average of ${numeric[0]}`);
        if (numeric[0]) fups.push(`Top 5 by ${numeric[0]}`);
        if (numeric[1]) fups.push(`Trend of ${numeric[1]} by ${first}`);
        fups.push(`Filter ${first} = …`);
        fups.push(`Count by ${first}`);
        return fups;
      }
      function followupsNode(list) {
        const limited = list.slice(0, 8);
        const box = document.createElement("div");
        box.className = "msg bot followups rise-in";
        const label = document.createElement("div");
        label.className = "fu-label";
        label.textContent = "💡 You could also ask:";
        const wrap = document.createElement("div");
        wrap.className = "fu-wrap";
        limited.forEach((text) => {
          const chip = document.createElement("span");
          chip.className = "fu-chip";
          chip.textContent = text;
          chip.addEventListener("click", (ev) => {
            ev.preventDefault();
            sendQuery(text);
          });
          wrap.appendChild(chip);
        });
        box.appendChild(label);
        box.appendChild(wrap);
        return box;
      }

      /* ---------- UI helpers ---------- */
      function attachInlineRoutineButtonToLastUser(queryText) {
        const last = [
          ...document.querySelectorAll("#messages .msg.user"),
        ].pop();
        if (!last) return;
        const btn = document.createElement("button");
        btn.className = "add-routine";
        btn.textContent = "☆ Add to routine";
        btn.onclick = (e) => {
          e.stopPropagation();
          if (
            !routineQueries.some(
              (q) => q.toLowerCase() === queryText.toLowerCase()
            )
          ) {
            routineQueries.push(queryText);
            localStorage.setItem(
              "ovc_routines_v1",
              JSON.stringify(routineQueries)
            );
            btn.textContent = "✓ Added";
            drawRoutines();
          } else {
            btn.textContent = "✓ Already added";
          }
        };
        last.appendChild(btn);
      }

      /* ---------- History load ---------- */
      function loadFromHistory(id) {
        const item = readCache().find((e) => e.id === id);
        if (!item) {
          appendMsg(`<span class="muted">History item missing.</span>`, "bot");
          return;
        }
        appendMsg(esc(item.query), "user");
        attachInlineRoutineButtonToLastUser(item.query);
        renderPayload(item.payload, item.query);
      }

      /* ==============================================================
   RENDERERS — Beautiful Google-Style Table + Export + Trends
   ============================================================== */

      /* ---------- Renderers ---------- */
      function renderTable(rows) {
        lastRowsForChart = rows;
        const block = document.createElement("div");
        block.className = "msg bot rise-in";

        if (!rows.length) {
          block.innerHTML = `<div class="muted"><em>No rows.</em> (source: database)</div>`;
          messages.appendChild(block);
          messages.scrollTop = messages.scrollHeight;
          return;
        }

        const headers = Object.keys(rows[0]);
        let html = `<table class="tbl"><thead><tr>`;
        headers.forEach((h) => (html += `<th>${esc(h)}</th>`));
        html += `</tr></thead><tbody>`;

        rows.forEach((r) => {
          html += `<tr>`;
          headers.forEach((h) => {
            let v = r[h];
            if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v))
              v = v.split("T")[0];

            // auto classification for alignment & styles
            let cls = "text";
            if (v == null || v === "") cls = "text";
            else if (!isNaN(parseFloat(v))) cls = "num";
            else if (/^\d{4}-\d{2}-\d{2}/.test(v)) cls = "date";
            else if (
              /(success|fail|error|pending|complete|running|progress)/i.test(v)
            )
              cls = "status";

            const attr =
              cls === "status"
                ? `data-val="${esc(String(v).toLowerCase())}"`
                : "";
            html += `<td class="${cls}" ${attr}>${
              v == null ? "" : esc(v)
            }</td>`;
          });
          html += `</tr>`;
        });

        html += `</tbody></table>
           <div class="actions">
             <button class="btn" data-csv type="button">⬇ CSV</button>
             <button class="btn" data-xlsx type="button">📘 XLSX</button>
             <button class="btn" data-trend type="button">📈 Trends</button>
           </div>
           <div class="muted" style="margin-top:6px">source: database</div>`;

        block.innerHTML = html;
        messages.appendChild(block);
        messages.scrollTop = messages.scrollHeight;

        // Action hooks
        block.querySelector("[data-csv]")?.addEventListener("click", (ev) => {
          ev.preventDefault();
          exportCSV(block);
        });
        block.querySelector("[data-xlsx]")?.addEventListener("click", (ev) => {
          ev.preventDefault();
          exportXLSX(block);
        });
        block.querySelector("[data-trend]")?.addEventListener("click", (ev) => {
          ev.preventDefault();
          openChartFromRows(rows);
        });
      }

      /* ---------- CSV Export ---------- */
      function exportCSV(container) {
        const table = container.querySelector(".tbl");
        if (!table) return;

        const rows = [...table.querySelectorAll("tr")];
        const csv = rows
          .map((tr) => {
            const cells = [...tr.querySelectorAll("th,td")].map((td) => {
              const s = td.textContent || "";
              return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
            });
            return cells.join(",");
          })
          .join("\n");

        const blob = new Blob(["\uFEFF" + csv], {
          type: "text/csv;charset=utf-8;",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "results.csv";
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      }

      /* ---------- XLSX Export (client-only) ---------- */
      function exportXLSX(container) {
        const table = container.querySelector(".tbl");
        if (!table) return;

        const rows = [...table.querySelectorAll("tr")].map((tr) =>
          [...tr.querySelectorAll("th,td")].map((td) => td.textContent || "")
        );

        // create minimal XLSX XML structure
        const sheet = rows
          .map(
            (row) =>
              "<row>" +
              row
                .map(
                  (v) =>
                    `<c t="inlineStr"><is><t>${v
                      .replace(/&/g, "&amp;")
                      .replace(/</g, "&lt;")}</t></is></c>`
                )
                .join("") +
              "</row>"
          )
          .join("");

        const xml = `<?xml version="1.0" encoding="UTF-8"?>
    <worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
    <sheetData>${sheet}</sheetData></worksheet>`;

        const zip = new JSZip();
        zip.file(
          "[Content_Types].xml",
          '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/></Types>'
        );
        zip
          .folder("_rels")
          .file(
            ".rels",
            '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'
          );
        zip
          .folder("xl")
          .file(
            "workbook.xml",
            '<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>'
          );
        zip.folder("xl").folder("worksheets").file("sheet1.xml", xml);
        zip
          .folder("xl")
          .folder("_rels")
          .file(
            "workbook.xml.rels",
            '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'
          );

        zip
          .generateAsync({ type: "blob" })
          .then((blob) => {
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = "results.xlsx";
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
          })
          .catch((e) => console.error("XLSX export failed:", e));
      }

      /* ---------- Info Messages ---------- */
      function renderInfo(payload) {
        const txt = payload?.answer || payload?.message || payload?.info;
        if (txt) appendMsg(`<b>OneVue Copilot:</b> ${esc(txt)}`, "bot");
      }

      /* ---------- Payload Renderer ---------- */
      async function renderPayload(data, originalQueryText) {
        renderInfo(data);
        const { rows } = deepFindRows(data);
        const coerced = coerceRows(rows);
        renderTable(coerced);

        const holder = showFollowupsLoading();
        const ck = data.cache_key || data.cacheKey;
        lastCacheKey = ck || lastCacheKey;
        let fups = await fetchFollowups(ck);
        if (!fups.length) fups = buildHeuristicFollowups(coerced);
        holder.replace(followupsNode(fups));
      }

      /* ---------- Query flow with modern progress ---------- */
      async function sendQuery(text) {
        if (!text) return;
        appendMsg(esc(text), "user");
        attachInlineRoutineButtonToLastUser(text);

        const prog = showProgressConsole();
        const endpoint =
          chatMode === "data" ? API_QUERY_RUN_DATA : API_QUERY_RUN_DOCS;

        try {
          const payload = {
            user_id: USER_ID,
            question: text,
            query: text,
            mode: chatMode,
          };
          const rPromise = fetch(endpoint, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Tenant-Id": "ECOUI",
              "X-User-Id": USER_ID,
            },
            body: JSON.stringify(payload),
          });

          const r = await rPromise;
          const raw = await r.text();
          const data = tryParseJSON(raw);

          prog.bumpToAlmostDone();
          await prog.finishAndWait();
          prog.remove();

          renderPayload(data, text);

          const entry = {
            id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
            query: text,
            ts: Date.now(),
            cache_key: data.cache_key || data.cacheKey || null,
            payload: data,
          };
          addCache(entry);
          drawHistory();
        } catch (err) {
          try {
            prog.bumpToAlmostDone();
            await prog.finishAndWait();
          } catch {}
          prog.remove();
          appendMsg(`⚠️ ${esc(err.message || err)}`, "bot");
        }
      }

      /* ---------- Charts (auto render + Apply) ---------- */
      function openChartFromRows(rows) {
        if (!rows || !rows.length) {
          alert("No data to chart.");
          return;
        }
        lastRowsForChart = rows;
        const headers = Object.keys(rows[0]);
        xColSel.innerHTML = "";
        yColsSel.innerHTML = "";
        headers.forEach((h, i) => {
          const ox = document.createElement("option");
          ox.value = h;
          ox.textContent = h;
          if (i === 0) ox.selected = true;
          xColSel.appendChild(ox);
          const oy = document.createElement("option");
          oy.value = h;
          oy.textContent = h;
          yColsSel.appendChild(oy);
        });
        const mostlyNum = (col) =>
          rows
            .slice(0, Math.min(rows.length, 30))
            .filter((r) => !isNaN(parseFloat(r[col]))).length >=
          Math.max(3, Math.ceil(Math.min(rows.length, 30) * 0.6));
        const defaults = headers
          .filter((h, i) => i > 0 && mostlyNum(h))
          .slice(0, 2);
        if (!defaults.length && headers[1]) defaults.push(headers[1]);
        [...yColsSel.options].forEach(
          (opt) => (opt.selected = defaults.includes(opt.value))
        );
        chartTitleInput.value = "";
        chartModal.style.display = "flex";
        renderChart();
      }
      function aggregate(rows, xCol, yCols, agg) {
        const map = new Map();
        rows.forEach((r) => {
          const k = (r[xCol] ?? "").toString();
          if (!map.has(k)) map.set(k, {});
          const obj = map.get(k);
          if (agg === "count") {
            obj.__count = (obj.__count || 0) + 1;
          } else {
            yCols.forEach((c) => {
              const n = parseFloat(r[c]);
              const slot = obj[c] || {
                sum: 0,
                count: 0,
                min: Infinity,
                max: -Infinity,
              };
              if (!isNaN(n)) {
                slot.sum += n;
                slot.count++;
                slot.min = Math.min(slot.min, n);
                slot.max = Math.max(slot.max, n);
              }
              obj[c] = slot;
            });
          }
        });
        const out = [];
        for (const [label, obj] of map.entries()) {
          const row = { [xCol]: label };
          if (agg === "count") {
            row.count = obj.__count || 0;
          } else {
            yCols.forEach((c) => {
              const s = obj[c] || { sum: 0, count: 0, min: 0, max: 0 };
              row[c] =
                agg === "sum"
                  ? s.sum
                  : agg === "avg"
                  ? s.count
                    ? s.sum / s.count
                    : 0
                  : agg === "min"
                  ? s.count
                    ? s.min
                    : 0
                  : s.count
                  ? s.max
                  : 0;
            });
          }
          out.push(row);
        }
        return out;
      }
      function renderChart() {
        if (!lastRowsForChart.length) return;
        let type = chartTypeSel.value;
        if (type === "area") type = "line";
        const xCol = xColSel.value;
        let yCols = [...yColsSel.options]
          .filter((o) => o.selected)
          .map((o) => o.value);
        const agg = aggSel.value;
        const legend = legendSel.value;
        const topn = parseInt(topnSel.value || "0", 10);

        if (["pie", "doughnut", "polarArea"].includes(type)) {
          if (!yCols.length) {
            const numeric = Object.keys(lastRowsForChart[0] || {}).find(
              (h, i) =>
                i > 0 && lastRowsForChart.some((r) => !isNaN(parseFloat(r[h])))
            );
            yCols = [numeric || Object.keys(lastRowsForChart[0] || {})[1]];
          }
          if (yCols.length > 1) yCols = [yCols[0]];
        } else if (!yCols.length) {
          yCols = [Object.keys(lastRowsForChart[0] || {})[1]];
        }

        let dataRows = aggregate(lastRowsForChart, xCol, yCols, agg);
        const key = agg === "count" ? "count" : yCols[0];
        dataRows.sort(
          (a, b) => (parseFloat(b[key]) || 0) - (parseFloat(a[key]) || 0)
        );
        if (topn > 0) dataRows = dataRows.slice(0, topn);

        const labels = dataRows.map((r) => r[xCol]);
        const chosen = chartColorSel?.value || "#1a73e8";

        if (chartInstance) {
          chartInstance.destroy();
          chartInstance = null;
        }
        const ctx = chartCanvas.getContext("2d");

        const whiteBG = {
          id: "whiteBG",
          beforeDraw(c) {
            const { ctx } = c;
            ctx.save();
            ctx.globalCompositeOperation = "destination-over";
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, c.width, c.height);
            ctx.restore();
          },
        };

        const datasets = (() => {
          if (type === "scatter") {
            const xNumeric = labels.every((v) => !isNaN(parseFloat(v)));
            return yCols.map((c) => ({
              label: c,
              data: dataRows.map((r, idx) => ({
                x: xNumeric ? parseFloat(r[xCol]) : idx + 1,
                y: parseFloat(r[c]) || 0,
              })),
              showLine: false,
              borderWidth: 2,
              borderColor: chosen,
              backgroundColor: chosen,
            }));
          }
          if (["pie", "doughnut", "polarArea"].includes(type)) {
            const c = yCols[0];
            return [
              {
                label: c,
                data: dataRows.map((r) => parseFloat(r[c]) || 0),
                backgroundColor: Array.from(
                  { length: dataRows.length },
                  () => chosen
                ),
              },
            ];
          }
          return yCols.map((c) => ({
            label: c,
            data: dataRows.map((r) => parseFloat(r[c]) || 0),
            borderWidth: 2,
            fill: chartTypeSel.value === "area",
            tension: 0.25,
            borderColor: chosen,
            backgroundColor: chosen,
            stack: document.getElementById("stacked").checked ? "s" : undefined,
          }));
        })();

        chartInstance = new Chart(ctx, {
          type: type,
          data: { labels, datasets },
          plugins: [ChartDataLabels, whiteBG],
          options: {
            responsive: true,
            plugins: {
              legend: { display: legend !== "hidden", position: legend },
              datalabels: {
                display: labelsChk.checked && !["scatter"].includes(type),
                formatter: (v) =>
                  typeof v === "number" ? v.toLocaleString() : v,
                align: "top",
                offset: 4,
                anchor: "end",
                clamp: true,
              },
              title: {
                display: !!chartTitleInput.value,
                text: chartTitleInput.value,
                font: { weight: "bold" },
              },
            },
            scales: ["pie", "doughnut", "polarArea"].includes(type)
              ? {}
              : {
                  x: {
                    stacked: stackedChk.checked,
                    grid: { display: gridlinesChk.checked },
                  },
                  y: {
                    stacked: stackedChk.checked,
                    grid: { display: gridlinesChk.checked },
                    ticks: { beginAtZero: true },
                  },
                },
          },
        });
      }
      applyChartBtn.onclick = (e) => {
        e.preventDefault();
        renderChart();
      };
      chartClose.onclick = (e) => {
        e.preventDefault();
        chartModal.style.display = "none";
      };
      chartModal.addEventListener("click", (e) => {
        if (e.target === chartModal) {
          chartModal.style.display = "none";
        }
      });
      chartDownload.onclick = (e) => {
        e.preventDefault();
        if (!chartInstance) return;
        const srcCanvas = chartInstance.canvas;
        const exportCanvas = document.createElement("canvas");
        exportCanvas.width = srcCanvas.width;
        exportCanvas.height = srcCanvas.height;
        const ex = exportCanvas.getContext("2d");
        ex.fillStyle = "#ffffff";
        ex.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
        ex.drawImage(srcCanvas, 0, 0);
        const link = document.createElement("a");
        link.download = "chart.png";
        link.href = exportCanvas.toDataURL("image/png", 1);
        link.click();
      };
      /* Live (auto) updates without pressing Apply */
      [
        chartTypeSel,
        xColSel,
        yColsSel,
        aggSel,
        legendSel,
        topnSel,
        chartColorSel,
        stackedChk,
        labelsChk,
        gridlinesChk,
        chartTitleInput,
      ].forEach((el) => {
        el.addEventListener("input", () => renderChart());
        el.addEventListener("change", () => renderChart());
      });

      /* ---------- Entrypoints ---------- */
      fab.onclick = () => {
        const open = panel.style.display === "flex";
        panel.style.display = open ? "none" : "flex";
        if (!open) {
          resetChatUIForMode();
        }
      };
      closeBtn.onclick = () => {
        panel.style.display = "none";
      };
      sendBtn.onclick = () => {
        const v = (qInput.value || "").trim();
        if (!v) return;
        qInput.value = "";
        sendQuery(v);
      };
      qInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          sendBtn.click();
        }
      });

      /* ---------- Init ---------- */
      resetChatUIForMode();

      // Implement further logic if needed
    };

    /**
     * Optional ViewModel method invoked after the View is disconnected from the DOM.
     */
    this.disconnected = () => {
      // Implement if needed
    };

    /**
     * Optional ViewModel method invoked after transition to the new View is complete.
     * That includes any possible animation between the old and the new View.
     */
    this.transitionCompleted = () => {
      // Implement if needed
    };
  }

  /*
   * Returns an instance of the ViewModel providing one instance of the ViewModel. If needed,
   * return a constructor for the ViewModel so that the ViewModel is constructed
   * each time the view is displayed.
   */
  return DashboardViewModel;
});
