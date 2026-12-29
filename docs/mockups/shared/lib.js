// Formatting, the figures the dashboard and pipeline show, and small SVG charts.
// Plain browser JavaScript so the mockups open from a file with no build step.

(function () {
  const D = window.DATA;
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const NS = "http://www.w3.org/2000/svg";

  const L = (window.L = {});

  /* ---------- formatting ---------- */
  L.num = (n) => "$" + Math.round(n).toLocaleString("en-US");          // $48,000
  L.money = (n) => L.num(n) + " USD";                                   // $48,000 USD
  L.compact = (n) => {
    if (n >= 1e6) return "$" + (n / 1e6).toFixed(n % 1e6 ? 1 : 0).replace(/\.0$/, "") + "M";
    if (n >= 1e3) return "$" + Math.round(n / 1e3) + "k";
    return "$" + Math.round(n);
  };
  L.date = (iso) => {
    const [y, m, dd] = iso.split("-").map(Number);
    return `${MONTHS[m - 1]} ${dd}, ${y}`;
  };
  L.dateShort = (iso) => {
    const [y, m, dd] = iso.split("-").map(Number);
    return `${MONTHS[m - 1]} ${dd}`;
  };
  const toDays = (iso) => Math.round(Date.UTC(...iso.split("-").map((v, i) => (i === 1 ? v - 1 : +v))) / 864e5);
  L.daysBetween = (a, b) => toDays(b) - toDays(a);
  L.time = (t) => {
    let h = +t.slice(0, 2), m = t.slice(3, 5), ap = h >= 12 ? "pm" : "am";
    h = h % 12 || 12;
    return `${h}:${m} ${ap}`;
  };
  L.when = (at) => {
    const day = at.slice(0, 10), diff = L.daysBetween(day, D.today);
    const t = L.time(at.slice(11, 16));
    if (diff === 0) return `Today, ${t}`;
    if (diff === 1) return `Yesterday, ${t}`;
    return `${L.dateShort(day)}, ${t}`;
  };
  L.initials = (name) => name.split(" ").map((w) => w[0]).slice(0, 2).join("");

  /* ---------- rules ---------- */
  L.stage = (key) => D.stages.find((s) => s.key === key);
  L.late = (deal) => L.stage(deal.stage).open && deal.close < D.today;
  L.daysLate = (deal) => L.daysBetween(deal.close, D.today);
  L.expected = (deal) => (deal.value * deal.prob) / 100;

  L.stageTotals = (key) => {
    const deals = D.deals.filter((x) => x.stage === key);
    return {
      deals,
      count: deals.length,
      value: deals.reduce((a, x) => a + x.value, 0),
      expected: deals.reduce((a, x) => a + L.expected(x), 0),
    };
  };
  L.openTotals = () => {
    const open = D.deals.filter((x) => L.stage(x.stage).open);
    return {
      count: open.length,
      value: open.reduce((a, x) => a + x.value, 0),
      expected: open.reduce((a, x) => a + L.expected(x), 0),
      late: open.filter(L.late).length,
    };
  };

  L.months = (n) => {
    const [y, m] = D.today.split("-").map(Number);
    const out = [];
    for (let i = n - 1; i >= 0; i--) {
      const idx = m - 1 - i;
      const yy = y + Math.floor(idx / 12), mm = ((idx % 12) + 12) % 12;
      out.push({ key: `${yy}-${String(mm + 1).padStart(2, "0")}`, label: MONTHS[mm], long: `${MONTHS[mm]} ${yy}` });
    }
    return out;
  };
  L.wonByMonth = (n) =>
    L.months(n).map((mo) => {
      const won = D.deals.filter((x) => x.stage === "won" && x.close.startsWith(mo.key));
      return { ...mo, deals: won.length, revenue: won.reduce((a, x) => a + x.value, 0) };
    });
  L.wonTotals = (n) => {
    const m = L.wonByMonth(n);
    return { deals: m.reduce((a, x) => a + x.deals, 0), revenue: m.reduce((a, x) => a + x.revenue, 0) };
  };

  // Value that reached each stage: a deal counts for every step up to the furthest it reached.
  L.funnel = () => {
    const steps = ["new", "qualified", "proposal", "negotiation", "won"].map((key, i) => {
      const deals = D.deals.filter((x) => x.reached >= i);
      return { key, label: L.stage(key).label, count: deals.length, value: deals.reduce((a, x) => a + x.value, 0) };
    });
    steps.forEach((s, i) => (s.share = i === 0 ? null : Math.round((s.value / steps[i - 1].value) * 100)));
    const lost = D.deals.filter((x) => x.stage === "lost");
    return { steps, lost: { count: lost.length, value: lost.reduce((a, x) => a + x.value, 0) } };
  };

  L.followUpState = (f) => {
    const diff = L.daysBetween(f.due, D.today);
    if (diff > 0) return { state: "overdue", days: diff, label: `${diff} ${diff === 1 ? "day" : "days"} overdue` };
    if (diff === 0) return { state: "today", days: 0, label: "Due today" };
    return { state: "upcoming", days: -diff, label: `Due ${L.dateShort(f.due)}` };
  };
  L.followUpGroups = (list) => {
    const g = { overdue: [], today: [], upcoming: [] };
    list.forEach((f) => g[L.followUpState(f).state].push(f));
    g.overdue.sort((a, b) => a.due.localeCompare(b.due));
    g.upcoming.sort((a, b) => a.due.localeCompare(b.due));
    return g;
  };

  /* ---------- tiny DOM helpers ---------- */
  L.h = (html) => {
    const t = document.createElement("template");
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  };
  L.esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  L.svg = (tag, attrs, parent) => {
    const el = document.createElementNS(NS, tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(el);
    return el;
  };

  /* ---------- tooltip ---------- */
  let tip;
  L.tip = (el, html) => {
    if (!tip) {
      tip = L.h('<div class="tip" role="status"></div>');
      document.body.appendChild(tip);
    }
    const show = (e) => {
      tip.innerHTML = typeof html === "function" ? html() : html;
      tip.style.opacity = 1;
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top;
      tip.style.left = Math.max(8, x - tip.offsetWidth / 2) + "px";
      tip.style.top = Math.max(8, y - tip.offsetHeight - 10) + "px";
    };
    const hide = () => (tip.style.opacity = 0);
    el.addEventListener("mouseenter", show);
    el.addEventListener("mouseleave", hide);
    el.addEventListener("focus", show);
    el.addEventListener("blur", hide);
  };

  /* ---------- charts ---------- */
  function niceMax(max) {
    const steps = [10e3, 20e3, 25e3, 50e3, 100e3, 200e3];
    for (const s of steps) if (max <= s * 4) return { top: Math.max(s * Math.ceil(max / s), s * 2), step: s };
    return { top: Math.ceil(max / 1e5) * 1e5, step: 1e5 };
  }

  // Draw a line chart of revenue by month into `el`. opts: height, color, areaOpacity, lineWidth, labels
  L.lineChart = (el, data, opts) => {
    opts = Object.assign({ height: 280, color: "#06D6A0", areaOpacity: 0.14, lineWidth: 3, labels: true, left: 48 }, opts);
    const draw = () => {
      el.innerHTML = "";
      const W = el.clientWidth, H = opts.height;
      if (W < 100) return; // hidden, so there is nothing to measure yet
      const pad = { l: opts.left, r: 16, t: 28, b: 30 };
      const svg = L.svg("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: "img" }, el);
      const max = Math.max(...data.map((d) => d.revenue), 1);
      const { top, step } = niceMax(max * 1.12);
      const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
      const y = (v) => pad.t + ih - (v / top) * ih;
      const x = (i) => pad.l + (iw / data.length) * (i + 0.5);

      for (let v = 0; v <= top; v += step) {
        L.svg("line", { x1: pad.l, x2: W - pad.r, y1: y(v), y2: y(v), stroke: "#E6ECEE", "stroke-width": 1 }, svg);
        const t = L.svg("text", { x: pad.l - 10, y: y(v) + 4, "text-anchor": "end", fill: "#4F6B76", "font-size": 12, "font-family": "JetBrains Mono" }, svg);
        t.textContent = v === 0 ? "$0" : L.compact(v);
      }
      const pts = data.map((d, i) => [x(i), y(d.revenue)]);
      const line = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
      if (opts.areaOpacity) {
        L.svg("path", { d: `${line} L${pts[pts.length - 1][0]} ${y(0)} L${pts[0][0]} ${y(0)} Z`, fill: opts.color, "fill-opacity": opts.areaOpacity }, svg);
      }
      L.svg("path", { d: line, fill: "none", stroke: opts.color, "stroke-width": opts.lineWidth, "stroke-linejoin": "round", "stroke-linecap": "round" }, svg);

      data.forEach((d, i) => {
        const last = i === data.length - 1;
        L.svg("circle", { cx: pts[i][0], cy: pts[i][1], r: last ? 6 : 4.5, fill: last ? opts.color : "#fff", stroke: opts.color, "stroke-width": 3 }, svg);
        const lx = L.svg("text", { x: pts[i][0], y: H - 8, "text-anchor": "middle", fill: "#4F6B76", "font-size": 12.5, "font-family": "Instrument Sans" }, svg);
        lx.textContent = d.label;
        if (opts.labels && d.revenue > 0) {
          const t = L.svg("text", { x: pts[i][0], y: pts[i][1] - 14, "text-anchor": "middle", fill: "#073B4C", "font-size": 12, "font-weight": 500, "font-family": "JetBrains Mono" }, svg);
          t.textContent = L.compact(d.revenue);
        }
        const hit = L.svg("rect", { x: x(i) - iw / data.length / 2, y: pad.t, width: iw / data.length, height: ih + pad.b, fill: "transparent", tabindex: 0, "aria-label": `${d.long}: ${L.money(d.revenue)}, ${d.deals} deals` }, svg);
        L.tip(hit, `<strong>${d.long}</strong><br><span class="mono">${L.money(d.revenue)}</span>, ${d.deals} ${d.deals === 1 ? "deal" : "deals"}`);
      });
    };
    draw();
    new ResizeObserver(() => draw()).observe(el);
    return draw;
  };

  // Draw a bar chart of deals won by month. opts: height, color, radius, barMax, labels
  L.barChart = (el, data, opts) => {
    opts = Object.assign({ height: 280, color: "#FFC145", radius: 6, barMax: 36, left: 32 }, opts);
    const draw = () => {
      el.innerHTML = "";
      const W = el.clientWidth, H = opts.height;
      if (W < 100) return; // hidden, so there is nothing to measure yet
      const pad = { l: opts.left, r: 8, t: 28, b: 30 };
      const svg = L.svg("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: "img" }, el);
      const max = Math.max(...data.map((d) => d.deals), 1);
      const top = Math.max(4, Math.ceil(max / 2) * 2);
      const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
      const y = (v) => pad.t + ih - (v / top) * ih;
      const band = iw / data.length;
      const bw = Math.min(opts.barMax, band * 0.6);

      for (let v = 0; v <= top; v += top / 4) {
        L.svg("line", { x1: pad.l, x2: W - pad.r, y1: y(v), y2: y(v), stroke: "#E6ECEE", "stroke-width": 1 }, svg);
        const t = L.svg("text", { x: pad.l - 8, y: y(v) + 4, "text-anchor": "end", fill: "#4F6B76", "font-size": 12, "font-family": "JetBrains Mono" }, svg);
        t.textContent = v;
      }
      data.forEach((d, i) => {
        const cx = pad.l + band * (i + 0.5), h = ih - (y(d.deals) - pad.t);
        if (d.deals > 0) {
          const r = Math.min(opts.radius, bw / 2, h);
          const x0 = cx - bw / 2, x1 = cx + bw / 2, yb = y(0), yt = y(d.deals);
          L.svg("path", { d: `M${x0} ${yb} V${yt + r} Q${x0} ${yt} ${x0 + r} ${yt} H${x1 - r} Q${x1} ${yt} ${x1} ${yt + r} V${yb} Z`, fill: opts.color }, svg);
        }
        const t = L.svg("text", { x: cx, y: y(d.deals) - 8, "text-anchor": "middle", fill: d.deals ? "#073B4C" : "#4F6B76", "font-size": 12, "font-weight": 500, "font-family": "JetBrains Mono" }, svg);
        t.textContent = d.deals;
        const lx = L.svg("text", { x: cx, y: H - 8, "text-anchor": "middle", fill: "#4F6B76", "font-size": 12.5, "font-family": "Instrument Sans" }, svg);
        lx.textContent = d.label;
        const hit = L.svg("rect", { x: cx - band / 2, y: pad.t, width: band, height: ih + pad.b, fill: "transparent", tabindex: 0, "aria-label": `${d.long}: ${d.deals} deals won` }, svg);
        L.tip(hit, `<strong>${d.long}</strong><br><span class="mono">${d.deals}</span> ${d.deals === 1 ? "deal" : "deals"} won, <span class="mono">${L.money(d.revenue)}</span>`);
      });
    };
    draw();
    new ResizeObserver(() => draw()).observe(el);
    return draw;
  };

  // Shared stage chip markup
  L.stageChip = (key) => {
    const s = L.stage(key);
    return `<span class="chip" style="background:var(--${key}-tint${key === "lost" ? "2" : ""});color:var(--${key}-text)"><i style="background:var(--${key})"></i>${s.label}</span>`;
  };
  L.activityIcon = (kind) => ({ note: "file-text", call: "phone", email: "mail", stage: "arrow-right-left" })[kind];
})();
