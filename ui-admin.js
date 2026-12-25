/* ==========================================================================
   WaitWise – Admin Platform Moderation & Prediction Engine Console
   Institution Verification Queue, Community Report Moderation,
   Complaints Management, Global Prediction Model Tuner + What-If Simulator,
   and Real-Time Activity Log.
   ========================================================================== */

(function () {
  const ENGINE = window.WAITWISE_ENGINE;
  const STORE = window.WAITWISE_STORE;
  const UI = window.WAITWISE_UI;

  const adminState = {
    tab: 'verify', // verify | reports | complaints | engine | logs
    simPeople: 20,
    simCounters: 2,
    simServiceTime: 5,
    simArrivalRate: 1.0,
    simHour: 11
  };

  function renderAdminView(container, state) {
    const verifiedCount = state.places.filter((p) => p.verificationStatus === 'verified').length;
    const pendingPlaces = state.places.filter((p) => p.verificationStatus === 'pending');
    const flaggedOrPendingReports = state.reports.filter((r) => r.status === 'pending' || r.status === 'flagged');
    const openComplaints = state.complaints.filter((c) => c.status !== 'resolved');

    let tabBody = '';
    if (adminState.tab === 'verify') tabBody = renderVerifyTab(state);
    else if (adminState.tab === 'reports') tabBody = renderReportsTab(state);
    else if (adminState.tab === 'complaints') tabBody = renderComplaintsTab(state);
    else if (adminState.tab === 'engine') tabBody = renderEngineTab(state);
    else tabBody = renderLogsTab(state);

    container.innerHTML = `
      <div class="container">
        <div class="dash-header">
          <div>
            <div class="badge badge-purple" style="margin-bottom:8px;">${UI.icon('shield')} Platform Admin Console</div>
            <h1 class="dash-title">WaitWise Control Center</h1>
            <p class="dash-sub">Verify institutions, moderate crowdsourced reports, resolve complaints & tune the prediction model.</p>
          </div>
          <div class="flex gap-2">
            <button class="btn btn-secondary btn-sm" id="btn-admin-reset">${UI.icon('refresh')} Reset Demo Data</button>
          </div>
        </div>

        <div class="kpi-grid">
          <div class="kpi-card">
            <div class="kpi-label">Verified Centres</div>
            <div class="kpi-value" style="color:var(--low);">${verifiedCount}</div>
            <div class="kpi-foot">${state.places.length} total registered</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Pending Verification</div>
            <div class="kpi-value" style="color:var(--moderate);">${pendingPlaces.length}</div>
            <div class="kpi-foot">Awaiting admin approval</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Reports to Review</div>
            <div class="kpi-value" style="color:var(--info);">${flaggedOrPendingReports.length}</div>
            <div class="kpi-foot">${state.reports.length} total community reports</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Open Complaints</div>
            <div class="kpi-value" style="color:var(--very-high);">${openComplaints.length}</div>
            <div class="kpi-foot">${state.complaints.length} total tickets</div>
          </div>
        </div>

        <div class="dash-tabs">
          <button class="dash-tab ${adminState.tab === 'verify' ? 'active' : ''}" data-adm-tab="verify">
            ${UI.icon('shield')} Institution Verification ${pendingPlaces.length ? `<span class="role-badge-count" style="background:var(--moderate);">${pendingPlaces.length}</span>` : ''}
          </button>
          <button class="dash-tab ${adminState.tab === 'reports' ? 'active' : ''}" data-adm-tab="reports">
            ${UI.icon('users')} Reports Moderation ${flaggedOrPendingReports.length ? `<span class="role-badge-count" style="background:var(--info);">${flaggedOrPendingReports.length}</span>` : ''}
          </button>
          <button class="dash-tab ${adminState.tab === 'complaints' ? 'active' : ''}" data-adm-tab="complaints">
            ${UI.icon('flag')} Complaints ${openComplaints.length ? `<span class="role-badge-count">${openComplaints.length}</span>` : ''}
          </button>
          <button class="dash-tab ${adminState.tab === 'engine' ? 'active' : ''}" data-adm-tab="engine">
            ${UI.icon('spark')} Prediction Engine Lab
          </button>
          <button class="dash-tab ${adminState.tab === 'logs' ? 'active' : ''}" data-adm-tab="logs">
            ${UI.icon('clock')} Live Activity Log
          </button>
        </div>

        ${tabBody}
      </div>
    `;

    bindEvents(container, state);
  }

  function renderVerifyTab(state) {
    const rows = state.places
      .map((p) => {
        const stBadge = p.verificationStatus === 'verified'
          ? '<span class="badge badge-low">Verified</span>'
          : p.verificationStatus === 'pending'
            ? '<span class="badge badge-moderate">Pending</span>'
            : '<span class="badge badge-very-high">Rejected</span>';
        return `
          <tr>
            <td>
              <div class="font-bold">${UI.escapeHtml(p.name)}</div>
              <div class="text-xs text-muted">${UI.escapeHtml(p.area)}, ${p.city} · ${UI.escapeHtml(p.category)}</div>
            </td>
            <td>${p.submittedBy ? UI.escapeHtml(p.submittedBy) : 'Seeded Partner'}</td>
            <td>${p.digitalTokensEnabled ? '<span class="badge badge-info">Enabled</span>' : '<span class="badge badge-neutral">Walk-in</span>'}</td>
            <td>${stBadge}</td>
            <td>
              <div class="flex gap-2">
                ${p.verificationStatus !== 'verified' ? `<button class="btn btn-success btn-xs" data-verify-id="${p.id}" data-verify-st="verified">Approve</button>` : ''}
                ${p.verificationStatus !== 'pending' ? `<button class="btn btn-secondary btn-xs" data-verify-id="${p.id}" data-verify-st="pending">Hold</button>` : ''}
                ${p.verificationStatus !== 'rejected' ? `<button class="btn btn-danger btn-xs" data-verify-id="${p.id}" data-verify-st="rejected">Reject</button>` : ''}
              </div>
            </td>
          </tr>
        `;
      })
      .join('');

    return `
      <div class="panel">
        <div class="panel-header">
          <div>
            <div class="panel-title">Institution Verification Registry</div>
            <div class="panel-subtitle">Approve newly registered centres to make them visible in Visitor search immediately</div>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Institution</th><th>Submitted By</th><th>Digital Tokens</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderReportsTab(state) {
    const expiryMs = (state.modelConfig.reportExpiryMinutes || 45) * 60 * 1000;
    const rows = state.reports
      .map((r) => {
        const place = state.places.find((p) => p.id === r.placeId);
        const expired = (Date.now() - r.createdAt) > expiryMs;
        return `
          <tr>
            <td>
              <div class="font-bold">${UI.escapeHtml(place ? place.name : r.placeId)}</div>
              <div class="text-xs text-muted">${UI.escapeHtml(r.reporterName)} · ${UI.timeAgo(r.createdAt)}</div>
            </td>
            <td>
              <span class="badge badge-${r.level === 'heavy' ? 'very-high' : r.level}">${r.level}</span>
              <strong style="margin-left:6px;">~${r.observedWait}m</strong>
            </td>
            <td>
              <div class="flex gap-1 flex-wrap">
                ${r.verifiedVisitor ? '<span class="badge badge-info">Verified Visitor</span>' : '<span class="badge badge-neutral">Unverified</span>'}
                ${r.duplicateFlag ? '<span class="badge badge-high">Duplicate Flag</span>' : ''}
                ${expired ? '<span class="badge badge-neutral">Expired</span>' : ''}
              </div>
              ${r.note ? `<div class="text-xs text-muted" style="margin-top:3px;">"${UI.escapeHtml(r.note)}"</div>` : ''}
            </td>
            <td><span class="badge badge-${r.status === 'verified' ? 'low' : r.status === 'dismissed' ? 'neutral' : 'moderate'}">${r.status}</span></td>
            <td>
              <div class="flex gap-2">
                ${r.status !== 'verified' ? `<button class="btn btn-soft btn-xs" data-adm-rep="${r.id}" data-adm-rep-st="verified">Verify</button>` : ''}
                ${r.status !== 'dismissed' ? `<button class="btn btn-danger btn-xs" data-adm-rep="${r.id}" data-adm-rep-st="dismissed">Dismiss</button>` : ''}
              </div>
            </td>
          </tr>
        `;
      })
      .join('');

    return `
      <div class="panel">
        <div class="panel-header">
          <div>
            <div class="panel-title">Community Reports Moderation</div>
            <div class="panel-subtitle">Anti-abuse engine checks report expiry (${state.modelConfig.reportExpiryMinutes}m), duplicate cooldown (${state.modelConfig.duplicateCooldownMinutes}m) & verified visitor status</div>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Centre & Reporter</th><th>Reported Wait</th><th>Trust Signals</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderComplaintsTab(state) {
    const cards = state.complaints.length
      ? state.complaints
          .map((c) => {
            const p = state.places.find((x) => x.id === c.placeId);
            const badgeCls = c.status === 'resolved' ? 'low' : c.status === 'in_review' ? 'info' : 'very-high';
            return `
            <div class="panel" style="padding:16px;margin-bottom:12px;">
              <div class="flex items-center justify-between flex-wrap gap-2" style="margin-bottom:6px;">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="badge badge-${badgeCls}">${c.status.replace('_', ' ')}</span>
                  <strong>${UI.escapeHtml(p ? p.name : c.placeId)}</strong>
                  <span class="text-xs text-muted">· ${UI.escapeHtml(c.category)}</span>
                </div>
                <span class="text-xs text-muted">${UI.escapeHtml(c.reporterName)} · ${UI.timeAgo(c.createdAt)}</span>
              </div>
              <p class="text-sm" style="color:var(--text-secondary);margin-bottom:10px;">${UI.escapeHtml(c.description)}</p>
              <form class="flex gap-2 flex-wrap items-center" data-cmp-form="${c.id}">
                <input class="form-input" style="flex:1;min-width:220px;" name="adminNote" value="${UI.escapeHtml(c.adminNote || '')}" placeholder="Add admin resolution note..."/>
                <select class="select-pill" name="status">
                  <option value="open" ${c.status === 'open' ? 'selected' : ''}>Open</option>
                  <option value="in_review" ${c.status === 'in_review' ? 'selected' : ''}>In Review</option>
                  <option value="resolved" ${c.status === 'resolved' ? 'selected' : ''}>Resolved</option>
                </select>
                <button class="btn btn-primary btn-sm" type="submit">Update</button>
              </form>
            </div>
          `;
          })
          .join('')
      : `<div class="empty-state"><p>No complaints filed yet.</p></div>`;

    return `<div>${cards}</div>`;
  }

  function renderEngineTab(state) {
    const cfg = state.modelConfig;
    const dummyPlace = {
      id: 'sim',
      category: 'bank',
      sourceType: 'institution',
      paused: false,
      thresholds: { low: 15, moderate: 30, high: 60 },
      lastUpdated: Date.now()
    };
    const dummySvc = {
      id: 'sim-s',
      peopleWaiting: adminState.simPeople,
      activeCounters: adminState.simCounters,
      totalCounters: Math.max(adminState.simCounters, 4),
      avgServiceTime: adminState.simServiceTime,
      arrivalRate: adminState.simArrivalRate
    };
    const simPred = ENGINE.predictServiceWait(dummyPlace, dummySvc, [], cfg, { hourOverride: adminState.simHour });

    return `
      <div class="two-col-grid">
        <div class="panel">
          <div class="panel-title" style="margin-bottom:4px;">Global Prediction Parameters</div>
          <p class="text-xs text-muted" style="margin-bottom:16px;">Changes immediately recompute wait estimates across every WaitWise centre.</p>
          <form id="form-model-config" class="flex-col gap-3">
            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Arrival-Rate Weight (${cfg.arrivalRateWeight})</label>
                <input class="form-input" type="number" step="0.05" min="0" max="1" name="arrivalRateWeight" value="${cfg.arrivalRateWeight}"/>
              </div>
              <div class="form-group">
                <label class="form-label">Peak-Hour Factor (${cfg.peakHourFactor})</label>
                <input class="form-input" type="number" step="0.02" min="0" max="0.6" name="peakHourFactor" value="${cfg.peakHourFactor}"/>
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Lunch Slowdown Factor (${cfg.lunchSlowdownFactor})</label>
                <input class="form-input" type="number" step="0.02" min="0" max="0.6" name="lunchSlowdownFactor" value="${cfg.lunchSlowdownFactor}"/>
              </div>
              <div class="form-group">
                <label class="form-label">Community Report Weight (${cfg.communityWeight})</label>
                <input class="form-input" type="number" step="0.02" min="0" max="0.6" name="communityWeight" value="${cfg.communityWeight}"/>
              </div>
            </div>
            <div class="form-row-3">
              <div class="form-group">
                <label class="form-label">Report Expiry (min)</label>
                <input class="form-input" type="number" min="10" max="180" name="reportExpiryMinutes" value="${cfg.reportExpiryMinutes}"/>
              </div>
              <div class="form-group">
                <label class="form-label">Stale Warning (min)</label>
                <input class="form-input" type="number" min="5" max="120" name="staleWarningMinutes" value="${cfg.staleWarningMinutes}"/>
              </div>
              <div class="form-group">
                <label class="form-label">Spam Cooldown (min)</label>
                <input class="form-input" type="number" min="1" max="60" name="duplicateCooldownMinutes" value="${cfg.duplicateCooldownMinutes}"/>
              </div>
            </div>
            <button class="btn btn-primary" type="submit">Apply Global Model Parameters</button>
          </form>
        </div>

        <div class="panel">
          <div class="panel-title" style="margin-bottom:4px;">Interactive "What-If" Formula Simulator</div>
          <p class="text-xs text-muted" style="margin-bottom:14px;">Perfect for explaining the WaitWise algorithm during your viva presentation.</p>

          <div class="form-row" style="margin-bottom:12px;">
            <div class="form-group">
              <label class="form-label">People Waiting: <strong>${adminState.simPeople}</strong></label>
              <input type="range" id="sim-people" min="0" max="60" value="${adminState.simPeople}" style="accent-color:var(--primary);"/>
            </div>
            <div class="form-group">
              <label class="form-label">Active Counters: <strong>${adminState.simCounters}</strong></label>
              <input type="range" id="sim-counters" min="1" max="8" value="${adminState.simCounters}" style="accent-color:var(--primary);"/>
            </div>
          </div>

          <div class="form-row" style="margin-bottom:14px;">
            <div class="form-group">
              <label class="form-label">Avg Service Time: <strong>${adminState.simServiceTime}m</strong></label>
              <input type="range" id="sim-time" min="2" max="20" value="${adminState.simServiceTime}" style="accent-color:var(--primary);"/>
            </div>
            <div class="form-group">
              <label class="form-label">Arrival Rate: <strong>${adminState.simArrivalRate}×</strong></label>
              <input type="range" id="sim-rate" min="0.6" max="1.8" step="0.1" value="${adminState.simArrivalRate}" style="accent-color:var(--primary);"/>
            </div>
          </div>

          <div class="form-group" style="margin-bottom:14px;">
            <label class="form-label">Simulated Hour of Day</label>
            <select class="select-pill" id="sim-hour">
              <option value="11" ${adminState.simHour === 11 ? 'selected' : ''}>11 AM (Peak morning rush)</option>
              <option value="13" ${adminState.simHour === 13 ? 'selected' : ''}>1 PM (Lunch hour slowdown)</option>
              <option value="15" ${adminState.simHour === 15 ? 'selected' : ''}>3 PM (Normal afternoon)</option>
            </select>
          </div>

          <div class="formula-box">
            <div class="flex items-center justify-between">
              <span class="text-xs" style="color:#cbd5e1;">Simulated Prediction</span>
              ${UI.crowdBadge(simPred.crowd)}
            </div>
            <div class="formula-equation">
              <span class="formula-fraction">
                <span class="num">${adminState.simPeople} × ${adminState.simServiceTime}m</span>
                <span class="den">${adminState.simCounters} counters</span>
              </span>
              <span>= ${simPred.baseWait}m →</span>
              <span class="formula-result">~${simPred.waitMinutes} min</span>
            </div>
            <div class="text-xs" style="color:#94a3b8;text-align:center;">
              Arrival adj: ${simPred.arrivalAdjustment >= 0 ? '+' : ''}${simPred.arrivalAdjustment}m · ${simPred.timeFactorReason}: +${simPred.timeAdjustment}m
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderLogsTab(state) {
    const kindColor = {
      institution: '#059669',
      token: '#2563eb',
      report: '#d97706',
      admin: '#7c3aed',
      sim: '#64748b'
    };

    return `
      <div class="panel">
        <div class="panel-header">
          <div>
            <div class="panel-title">Live Platform Activity Log</div>
            <div class="panel-subtitle">Chronological audit trail of queue updates, token transitions, reports & admin actions</div>
          </div>
        </div>
        ${state.activityLog
          .map(
            (item) => `
          <div class="activity-item">
            <span class="activity-dot" style="background:${kindColor[item.kind] || '#64748b'};"></span>
            <div style="flex:1;">
              <div>${UI.escapeHtml(item.text)}</div>
              <div class="text-xs text-muted">${UI.timeAgo(item.time)} · ${item.kind.toUpperCase()}</div>
            </div>
          </div>
        `
          )
          .join('')}
      </div>
    `;
  }

  function bindEvents(container) {
    const resetBtn = container.querySelector('#btn-admin-reset');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (confirm('Reset all WaitWise demo data back to the initial snapshot?')) {
          STORE.resetDemoData();
        }
      });
    }

    container.querySelectorAll('[data-adm-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        adminState.tab = btn.getAttribute('data-adm-tab');
        renderAdminView(container, STORE.getState());
      });
    });

    container.querySelectorAll('[data-verify-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        STORE.setInstitutionVerification(btn.getAttribute('data-verify-id'), btn.getAttribute('data-verify-st'));
      });
    });

    container.querySelectorAll('[data-adm-rep]').forEach((btn) => {
      btn.addEventListener('click', () => {
        STORE.moderateReport(btn.getAttribute('data-adm-rep'), btn.getAttribute('data-adm-rep-st'));
      });
    });

    container.querySelectorAll('[data-cmp-form]').forEach((form) => {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        STORE.updateComplaint(form.getAttribute('data-cmp-form'), fd.get('status'), String(fd.get('adminNote') || ''));
      });
    });

    const cfgForm = container.querySelector('#form-model-config');
    if (cfgForm) {
      cfgForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(cfgForm);
        STORE.updateModelConfig({
          arrivalRateWeight: Number(fd.get('arrivalRateWeight')),
          peakHourFactor: Number(fd.get('peakHourFactor')),
          lunchSlowdownFactor: Number(fd.get('lunchSlowdownFactor')),
          communityWeight: Number(fd.get('communityWeight')),
          reportExpiryMinutes: Number(fd.get('reportExpiryMinutes')),
          staleWarningMinutes: Number(fd.get('staleWarningMinutes')),
          duplicateCooldownMinutes: Number(fd.get('duplicateCooldownMinutes'))
        });
      });
    }

    const bindRange = (id, key, isFloat) => {
      const el = container.querySelector(id);
      if (el) {
        el.addEventListener('input', (e) => {
          adminState[key] = isFloat ? parseFloat(e.target.value) : parseInt(e.target.value, 10);
          renderAdminView(container, STORE.getState());
        });
      }
    };
    bindRange('#sim-people', 'simPeople', false);
    bindRange('#sim-counters', 'simCounters', false);
    bindRange('#sim-time', 'simServiceTime', false);
    bindRange('#sim-rate', 'simArrivalRate', true);

    const simHour = container.querySelector('#sim-hour');
    if (simHour) {
      simHour.addEventListener('change', (e) => {
        adminState.simHour = Number(e.target.value);
        renderAdminView(container, STORE.getState());
      });
    }
  }

  window.WAITWISE_ADMIN = {
    render: renderAdminView
  };
})();
