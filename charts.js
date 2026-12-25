/* ==========================================================================
   WaitWise – Icons, Formatters & Pure SVG / CSS Visualization Helpers
   Zero external library dependencies – works 100% offline.
   ========================================================================== */

(function () {
  const ICONS = {
    logo: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/><path d="M19 4l2 2"/></svg>`,
    search: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`,
    pin: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`,
    clock: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
    users: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    bell: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
    shield: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>`,
    building: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2"/><line x1="9" y1="22" x2="9" y2="18"/><line x1="15" y1="22" x2="15" y2="18"/><line x1="9" y1="6" x2="9.01" y2="6"/><line x1="15" y1="6" x2="15.01" y2="6"/><line x1="9" y1="10" x2="9.01" y2="10"/><line x1="15" y1="10" x2="15.01" y2="10"/><line x1="9" y1="14" x2="9.01" y2="14"/><line x1="15" y1="14" x2="15.01" y2="14"/></svg>`,
    ticket: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2"/><path d="M13 17v2"/><path d="M13 11v2"/></svg>`,
    check: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
    x: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
    alert: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
    spark: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L14.8 8.6L22 9.3L16.6 14L18.2 21L12 17.3L5.8 21L7.4 14L2 9.3L9.2 8.6L12 2Z"/></svg>`,
    trendUp: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>`,
    trendDown: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 18 13.5 8.5 8.5 13.5 1 6"/><polyline points="17 18 23 18 23 12"/></svg>`,
    arrowRight: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`,
    calendar: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
    chart: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>`,
    settings: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
    locate: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3"/><path d="M12 19v3"/><path d="M2 12h3"/><path d="M19 12h3"/><circle cx="12" cy="12" r="7"/></svg>`,
    help: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
    refresh: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>`,
    plus: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
    flag: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>`,
    pause: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>`,
    heart: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`,
    heartFilled: `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`,
    star: `<svg width="13" height="13" viewBox="0 0 24 24" fill="#f59e0b" stroke="#f59e0b" stroke-width="1.5"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
    map: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg>`,
    list: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>`,
    compare: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>`,
    user: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
    share: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>`,
    printer: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>`,
    navigation: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>`,
    copy: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
    // Category icons
    hospital: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16"/><path d="M12 7v6"/><path d="M9 10h6"/></svg>`,
    bank: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 22 7 12 2"/><line x1="6" y1="11" x2="6" y2="17"/><line x1="12" y1="11" x2="12" y2="17"/><line x1="18" y1="11" x2="18" y2="17"/><line x1="2" y1="21" x2="22" y2="21"/></svg>`,
    government: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21h16"/><path d="M6 21V11"/><path d="M10 21V11"/><path d="M14 21V11"/><path d="M18 21V11"/><path d="M12 3a6 6 0 0 0-6 6h12a6 6 0 0 0-6-6Z"/></svg>`,
    restaurant: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>`,
    diagnostic: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6"/><path d="M10 3v6.5L4.5 19A2 2 0 0 0 6.2 22h11.6a2 2 0 0 0 1.7-3L14 9.5V3"/><path d="M7.5 15h9"/></svg>`,
    all: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></svg>`
  };

  function icon(name) {
    return ICONS[name] || '';
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function timeAgo(ts) {
    if (!ts) return 'Unknown';
    const sec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (sec < 30) return 'Just now';
    if (sec < 60) return `${sec}s ago`;
    const min = Math.floor(sec / 60);
    if (min < 60) return `${min}m ago`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr}h ago`;
    const days = Math.floor(hr / 24);
    return `${days}d ago`;
  }

  function crowdBadge(crowd) {
    return `<span class="badge badge-${crowd.key}"><span class="badge-dot"></span>${escapeHtml(crowd.label)}</span>`;
  }

  function sourceBadge(place, pred) {
    if (pred && pred.isStale) {
      return `<span class="trust-pill stale" title="Last update is older than threshold">${icon('alert')} Update ${timeAgo(place.lastUpdated)}</span>`;
    }
    if (place.sourceType === 'token') {
      return `<span class="trust-pill token" title="Calculated automatically from digital token queue">${icon('ticket')} Digital tokens · ${timeAgo(place.lastUpdated)}</span>`;
    }
    if (place.sourceType === 'institution') {
      return `<span class="trust-pill verified" title="Verified update from institution dashboard">${icon('shield')} Institution · ${timeAgo(place.lastUpdated)}</span>`;
    }
    return `<span class="trust-pill" title="Estimated using recent community crowd reports">${icon('users')} Community · ${timeAgo(place.lastUpdated)}</span>`;
  }

  function renderHourlyBarChart(slots, selectedHourIndex, onClickAttrName) {
    const maxVal = Math.max(20, ...slots.map((s) => s.waitMinutes));
    const currentHour = new Date().getHours();
    const barsHtml = slots
      .map((s, idx) => {
        const pct = Math.max(8, Math.round((s.waitMinutes / maxVal) * 100));
        const selected = idx === selectedHourIndex ? 'selected' : '';
        return `
          <div class="bar-col ${s.crowd.key} ${selected}" data-${onClickAttrName || 'hour-idx'}="${idx}" title="${s.label}: ~${s.waitMinutes} min (${s.crowd.label})">
            <span class="bar-val">${s.waitMinutes}m</span>
            <div class="bar-fill" style="height:${pct}%"></div>
          </div>
        `;
      })
      .join('');

    const labelsHtml = slots
      .map((s) => `<span class="${s.hour24 === currentHour ? 'now' : ''}">${s.label.replace(' ', '')}</span>`)
      .join('');

    return `
      <div class="chart-container">
        <div class="bar-chart-grid">${barsHtml}</div>
        <div class="bar-labels-row">${labelsHtml}</div>
      </div>
    `;
  }

  function renderWeeklyTrendSVG(values, labels, accentColor) {
    const w = 520;
    const h = 155;
    const padX = 28;
    const padTop = 22;
    const padBottom = 30;
    const innerW = w - padX * 2;
    const innerH = h - padTop - padBottom;
    const max = Math.max(20, ...values) * 1.15;
    const color = accentColor || '#0d9488';

    const pts = values.map((v, i) => {
      const x = padX + (i / Math.max(1, values.length - 1)) * innerW;
      const y = padTop + innerH - (v / max) * innerH;
      return { x, y, v, label: labels[i] };
    });

    const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`;

    return `
      <svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" style="overflow:visible;">
        <defs>
          <linearGradient id="wwAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${color}" stop-opacity="0.28"/>
            <stop offset="100%" stop-color="${color}" stop-opacity="0.01"/>
          </linearGradient>
        </defs>
        <line x1="${padX}" y1="${padTop + innerH}" x2="${w - padX}" y2="${padTop + innerH}" stroke="#e2e8f0" stroke-width="1.5"/>
        <line x1="${padX}" y1="${padTop + innerH / 2}" x2="${w - padX}" y2="${padTop + innerH / 2}" stroke="#edf2f7" stroke-dasharray="4 4"/>
        <path d="${areaPath}" fill="url(#wwAreaGrad)"/>
        <path d="${linePath}" fill="none" stroke="${color}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
        ${pts
          .map(
            (p) => `
          <circle cx="${p.x}" cy="${p.y}" r="4.5" fill="#ffffff" stroke="${color}" stroke-width="2.5"/>
          <text x="${p.x}" y="${p.y - 10}" text-anchor="middle" font-size="11" font-weight="700" fill="#334155">${p.v}m</text>
          <text x="${p.x}" y="${h - 8}" text-anchor="middle" font-size="11" font-weight="600" fill="#64748b">${p.label}</text>
        `
          )
          .join('')}
      </svg>
    `;
  }

  function formatHour12(hFloat) {
    const h = Math.floor(hFloat);
    const m = Math.round((hFloat - h) * 60);
    const period = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return m ? `${h12}:${String(m).padStart(2, '0')} ${period}` : `${h12} ${period}`;
  }

  function getOpenStatus(place) {
    if (place.paused) return { open: false, label: 'Paused', cls: 'very-high' };
    const now = new Date();
    const cur = now.getHours() + now.getMinutes() / 60;
    const openH = place.openHour ?? 9;
    const closeH = place.closeHour ?? 19;
    if (cur >= openH && cur < closeH) {
      if (closeH - cur <= 1) {
        return { open: true, label: `Closing soon · ${formatHour12(closeH)}`, cls: 'moderate' };
      }
      return { open: true, label: `Open · Closes ${formatHour12(closeH)}`, cls: 'low' };
    }
    return { open: false, label: `Opens ${formatHour12(openH)}`, cls: 'neutral' };
  }

  function formatClockETA(minutesFromNow) {
    if (minutesFromNow === null || minutesFromNow === undefined) return '--';
    const d = new Date(Date.now() + minutesFromNow * 60000);
    return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
  }

  function renderTokenQR(seedText) {
    // Deterministic crisp 15x15 QR-style verification matrix (works offline)
    const size = 15;
    let hash = 2166136261;
    for (let i = 0; i < seedText.length; i++) {
      hash ^= seedText.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const isFinder = (r, c) =>
      (r < 5 && c < 5) || (r < 5 && c >= size - 5) || (r >= size - 5 && c < 5);
    const finderBit = (r, c) => {
      const lr = r < 5 ? r : r - (size - 5);
      const lc = c < 5 ? c : c - (size - 5);
      if (lr === 0 || lr === 4 || lc === 0 || lc === 4) return 1;
      if (lr === 2 && lc === 2) return 1;
      return 0;
    };
    let rects = '';
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        let on = false;
        if (isFinder(r, c)) {
          on = finderBit(r, c) === 1;
        } else {
          const v = Math.imul(hash ^ (r * 31 + c * 17), 2654435761) >>> 0;
          on = (v & 3) === 0 || (v & 7) === 3;
        }
        if (on) {
          rects += `<rect x="${c * 6 + 6}" y="${r * 6 + 6}" width="5.2" height="5.2" rx="1" fill="#0f172a"/>`;
        }
      }
    }
    return `<svg viewBox="0 0 ${size * 6 + 12} ${size * 6 + 12}" width="96" height="96" style="background:#fff;border-radius:10px;border:1px solid #e2e8f0;flex-shrink:0;" aria-label="Token verification QR">${rects}</svg>`;
  }

  function renderCityMap(cityMap, items, selectedPlaceId) {
    const mapCfg = cityMap || {
      riverPath: 'M -5 55 Q 35 45, 70 55 T 105 42',
      roads: ['M 0 35 L 100 35', 'M 0 68 L 100 68', 'M 40 0 L 40 100', 'M 68 0 L 68 100'],
      landmarks: []
    };

    const gridLines = [15, 30, 45, 60, 75, 90]
      .map(
        (v) =>
          `<line x1="${v}" y1="0" x2="${v}" y2="100" stroke="#e6edf5" stroke-width="0.28"/>` +
          `<line x1="0" y1="${v}" x2="100" y2="${v}" stroke="#e6edf5" stroke-width="0.28"/>`
      )
      .join('');

    const pinsHtml = items
      .map(({ place, prediction }) => {
        const isSel = place.id === selectedPlaceId;
        const color = prediction.paused
          ? '#64748b'
          : prediction.crowd.key === 'low'
            ? '#059669'
            : prediction.crowd.key === 'moderate'
              ? '#d97706'
              : prediction.crowd.key === 'high'
                ? '#ea580c'
                : '#dc2626';
        const label = prediction.paused ? 'Off' : `${prediction.waitMinutes}m`;
        return `
          <button
            type="button"
            class="map-pin ${isSel ? 'selected' : ''}"
            data-map-pin="${place.id}"
            style="left:${place.mapX ?? 50}%;top:${place.mapY ?? 50}%;--pin-color:${color};"
            title="${escapeHtml(place.name)} – ${prediction.paused ? 'Paused' : '~' + prediction.waitMinutes + ' min wait'}"
          >
            <span class="map-pin-dot"></span>
            <span class="map-pin-wait">${label}</span>
          </button>
        `;
      })
      .join('');

    const landmarksHtml = (mapCfg.landmarks || [])
      .map(
        (lm) => `
        <text
          x="${lm.x}"
          y="${lm.y}"
          text-anchor="middle"
          font-size="${lm.isRiver ? '2.1' : '2.35'}"
          font-weight="${lm.isRiver ? '600' : '700'}"
          font-style="${lm.isRiver ? 'italic' : 'normal'}"
          fill="${lm.isRiver ? '#3b82f6' : '#64748b'}"
          letter-spacing="0.08"
          opacity="${lm.isRiver ? '0.85' : '0.78'}"
        >${escapeHtml(lm.label)}</text>
      `
      )
      .join('');

    return `
      <div class="city-map-canvas">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" class="city-map-svg">
          <rect width="100" height="100" fill="#eef3f8"/>
          <!-- Parks / green zones -->
          <rect x="10" y="12" width="16" height="12" rx="3" fill="#d9f2e6" opacity="0.8"/>
          <rect x="70" y="14" width="14" height="11" rx="3" fill="#d9f2e6" opacity="0.75"/>
          <rect x="54" y="64" width="18" height="14" rx="4" fill="#d9f2e6" opacity="0.7"/>
          <rect x="12" y="60" width="11" height="11" rx="2.5" fill="#d9f2e6" opacity="0.6"/>
          ${gridLines}
          <!-- River -->
          <path d="${mapCfg.riverPath}" fill="none" stroke="#bfdbfe" stroke-width="3.6" stroke-linecap="round"/>
          <path d="${mapCfg.riverPath}" fill="none" stroke="#93c5fd" stroke-width="1.2" stroke-dasharray="1.2 2" opacity="0.6"/>
          <!-- Major roads -->
          ${(mapCfg.roads || []).map((r) => `<path d="${r}" fill="none" stroke="#ffffff" stroke-width="1.4"/>`).join('')}
          ${(mapCfg.roads || []).map((r) => `<path d="${r}" fill="none" stroke="#cbd5e1" stroke-width="0.28"/>`).join('')}
          <!-- City Center ring -->
          <circle cx="48" cy="46" r="14" fill="none" stroke="#0d9488" stroke-width="0.3" stroke-dasharray="1 1.2" opacity="0.35"/>
          ${landmarksHtml}
        </svg>

        <!-- "You are here" blue marker -->
        <div class="map-user-loc" style="left:48%;top:46%;" title="Approximate city centre (your location)">
          <span class="map-user-pulse"></span>
        </div>

        ${pinsHtml}

        <div class="map-legend">
          <span><i style="background:#059669;"></i> Low</span>
          <span><i style="background:#d97706;"></i> Mod</span>
          <span><i style="background:#ea580c;"></i> High</span>
          <span><i style="background:#dc2626;"></i> Heavy</span>
        </div>
      </div>
    `;
  }

  window.WAITWISE_UI = {
    icon,
    escapeHtml,
    timeAgo,
    formatClockETA,
    getOpenStatus,
    crowdBadge,
    sourceBadge,
    renderHourlyBarChart,
    renderWeeklyTrendSVG,
    renderTokenQR,
    renderCityMap
  };
})();
