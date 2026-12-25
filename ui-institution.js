/* ==========================================================================
   WaitWise – Business / Institution Dashboard
   Live Queue Updates, Counter Toggles, Temporary Closures, Custom Crowd
   Thresholds, Digital Token Console, Walk-in Token Issuance, Analytics,
   Community Reports Review, and New Institution Registration.
   ========================================================================== */

(function () {
  const { CITIES, CATEGORIES, DAY_LABELS } = window.WAITWISE_DATA;
  const ENGINE = window.WAITWISE_ENGINE;
  const STORE = window.WAITWISE_STORE;
  const UI = window.WAITWISE_UI;

  const instState = {
    selectedPlaceId: 'lko-city-care',
    selectedServiceIdx: 0,
    tab: 'queue' // queue | tokens | analytics | settings | register
  };

  function getSelectedPlace(state) {
    let place = state.places.find((p) => p.id === instState.selectedPlaceId);
    if (!place) {
      place = state.places.find((p) => p.city === state.selectedCity) || state.places[0];
      instState.selectedPlaceId = place.id;
      instState.selectedServiceIdx = 0;
    }
    if (instState.selectedServiceIdx >= place.services.length) instState.selectedServiceIdx = 0;
    return place;
  }

  function renderInstitutionView(container, state) {
    const place = getSelectedPlace(state);
    const service = place.services[instState.selectedServiceIdx];
    const pred = ENGINE.predictServiceWait(place, service, state.reports, state.modelConfig);

    const placeTokens = state.tokens.filter((t) => t.placeId === place.id && t.serviceId === service.id);
    const waitingTokensCount = placeTokens.filter((t) => t.status === 'waiting').length;
    const placeReports = state.reports.filter((r) => r.placeId === place.id);

    const venueOptions = state.places
      .map(
        (p) => `<option value="${p.id}" ${p.id === place.id ? 'selected' : ''}>${UI.escapeHtml(p.name)} (${UI.escapeHtml(p.area)})${p.verificationStatus === 'pending' ? ' · Pending' : ''}</option>`
      )
      .join('');

    const servicePills = place.services
      .map((s, idx) => {
        const sp = ENGINE.predictServiceWait(place, s, state.reports, state.modelConfig);
        return `<button class="service-pill ${idx === instState.selectedServiceIdx ? 'active' : ''}" data-inst-svc="${idx}">
          ${UI.escapeHtml(s.name)} (${s.peopleWaiting} waiting · ${sp.paused ? 'Paused' : '~' + sp.waitMinutes + 'm'})
        </button>`;
      })
      .join('');

    let tabBody = '';
    if (instState.tab === 'queue') tabBody = renderQueueControlTab(place, service, pred, placeReports);
    else if (instState.tab === 'tokens') tabBody = renderTokenConsoleTab(place, service, pred, placeTokens);
    else if (instState.tab === 'analytics') tabBody = renderAnalyticsTab(place, service, pred, state);
    else if (instState.tab === 'settings') tabBody = renderSettingsTab(place);
    else tabBody = renderRegisterTab(state);

    container.innerHTML = `
      <div class="container">
        <div class="dash-header">
          <div>
            <div class="badge badge-primary" style="margin-bottom:8px;">${UI.icon('building')} Institution Staff Portal</div>
            <h1 class="dash-title">${UI.escapeHtml(place.name)}</h1>
            <p class="dash-sub">
              ${UI.escapeHtml(place.area)} · Updates broadcast instantly to all Visitor views
              ${place.verificationStatus === 'pending' ? '<span class="badge badge-moderate" style="margin-left:8px;">Pending Admin Verification</span>' : '<span class="badge badge-low" style="margin-left:8px;">Verified</span>'}
            </p>
          </div>
          <div class="flex items-center gap-2 flex-wrap">
            <label class="text-xs font-semibold text-muted" for="inst-venue-select">Manage Centre:</label>
            <select class="select-pill" id="inst-venue-select" style="min-width:240px;">${venueOptions}</select>
          </div>
        </div>

        <div class="kpi-grid">
          <div class="kpi-card">
            <div class="kpi-label">Live Est. Wait ${UI.crowdBadge(pred.crowd)}</div>
            <div class="kpi-value" style="color:${pred.crowd.color};">${pred.paused ? 'Paused' : '~' + pred.waitMinutes + 'm'}</div>
            <div class="kpi-foot">${UI.escapeHtml(service.name)} · Updated ${UI.timeAgo(place.lastUpdated)}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">People Waiting</div>
            <div class="kpi-value">${service.peopleWaiting}</div>
            <div class="kpi-foot">Active digital tokens: ${waitingTokensCount}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Counter Utilization</div>
            <div class="kpi-value">${pred.utilizationPct}%</div>
            <div class="kpi-foot">${service.activeCounters} of ${service.totalCounters} counters open</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Served Today</div>
            <div class="kpi-value">${service.dailyServed || 0}</div>
            <div class="kpi-foot">Venue total: ${place.totalVisitsToday || 0} visitors</div>
          </div>
        </div>

        <div style="margin-bottom:14px;">
          <div class="service-pills">${servicePills}</div>
        </div>

        <div class="dash-tabs">
          <button class="dash-tab ${instState.tab === 'queue' ? 'active' : ''}" data-inst-tab="queue">${UI.icon('clock')} Live Queue Controls</button>
          <button class="dash-tab ${instState.tab === 'tokens' ? 'active' : ''}" data-inst-tab="tokens">${UI.icon('ticket')} Digital Token Console</button>
          <button class="dash-tab ${instState.tab === 'analytics' ? 'active' : ''}" data-inst-tab="analytics">${UI.icon('chart')} Analytics & Peak Hours</button>
          <button class="dash-tab ${instState.tab === 'settings' ? 'active' : ''}" data-inst-tab="settings">${UI.icon('settings')} Thresholds & Status</button>
          <button class="dash-tab ${instState.tab === 'register' ? 'active' : ''}" data-inst-tab="register">${UI.icon('plus')} Register New Centre</button>
        </div>

        ${tabBody}
      </div>
    `;

    bindEvents(container, place, service);
  }

  function renderQueueControlTab(place, service, pred, placeReports) {
    const counterTiles = Array.from({ length: service.totalCounters }, (_, i) => {
      const isOpen = i < service.activeCounters;
      return `
        <button type="button" class="counter-tile ${isOpen ? 'open' : ''}" data-set-counters="${isOpen ? Math.max(0, i) : i + 1}">
          <span class="pulse-dot ${isOpen ? 'live' : ''}"></span>
          Counter ${i + 1}: ${isOpen ? 'OPEN' : 'CLOSED'}
        </button>
      `;
    }).join('');

    const reportsHtml = placeReports.slice(0, 4).length
      ? placeReports
          .slice(0, 4)
          .map(
            (r) => `
          <div style="padding:10px 0;border-bottom:1px solid var(--border);">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="badge badge-${r.level === 'heavy' ? 'very-high' : r.level}">${r.level}</span>
                <strong class="text-sm">~${r.observedWait}m</strong>
                ${r.verifiedVisitor ? `<span class="badge badge-info">Verified</span>` : ''}
              </div>
              <span class="text-xs text-muted">${UI.timeAgo(r.createdAt)}</span>
            </div>
            ${r.note ? `<p class="text-xs text-muted" style="margin-top:4px;">"${UI.escapeHtml(r.note)}"</p>` : ''}
            <div class="flex gap-2" style="margin-top:6px;">
              ${r.status !== 'verified' ? `<button class="btn btn-soft btn-xs" data-mod-rep="${r.id}" data-mod-status="verified">Confirm accurate</button>` : `<span class="text-xs font-semibold" style="color:var(--low);">Confirmed</span>`}
              ${r.status !== 'dismissed' ? `<button class="btn btn-secondary btn-xs" data-mod-rep="${r.id}" data-mod-status="dismissed">Dismiss</button>` : ''}
            </div>
          </div>
        `
          )
          .join('')
      : `<p class="text-sm text-muted">No recent visitor reports for this centre.</p>`;

    return `
      <div class="two-col-grid">
        <div class="panel">
          <div class="panel-header">
            <div>
              <div class="panel-title">Update Queue · ${UI.escapeHtml(service.name)}</div>
              <div class="panel-subtitle">Changes immediately recalculate wait times & sync across tabs</div>
            </div>
            <label class="switch">
              <input type="checkbox" id="toggle-pause" ${place.paused ? 'checked' : ''}/>
              <span>Pause Queue</span>
            </label>
          </div>

          <div class="equal-two-col" style="gap:14px;margin-bottom:16px;">
            <div class="stepper-box">
              <div class="form-label">Current People Waiting</div>
              <div class="stepper-control">
                <button class="stepper-btn" data-q-delta="-1" title="Remove 1">−</button>
                <span class="stepper-value">${service.peopleWaiting}</span>
                <button class="stepper-btn" data-q-delta="1" title="Add 1">+</button>
              </div>
              <div class="flex gap-2 justify-center">
                <button class="btn btn-secondary btn-xs" data-q-delta="-5">−5</button>
                <button class="btn btn-secondary btn-xs" data-q-delta="5">+5</button>
                <button class="btn btn-secondary btn-xs" data-q-set="0">Clear</button>
              </div>
            </div>

            <div class="stepper-box">
              <div class="form-label">Avg Service Time (min/person)</div>
              <div class="stepper-control">
                <button class="stepper-btn" data-svc-time-delta="-0.5">−</button>
                <span class="stepper-value">${service.avgServiceTime}m</span>
                <button class="stepper-btn" data-svc-time-delta="0.5">+</button>
              </div>
              <div class="text-xs text-muted" style="text-align:center;">
                Arrival pressure: <strong>${service.arrivalRate}×</strong>
              </div>
            </div>
          </div>

          <div style="margin-bottom:16px;">
            <div class="flex items-center justify-between" style="margin-bottom:8px;">
              <span class="form-label">Active Counters (click to toggle open/closed)</span>
              <span class="text-xs text-muted">${service.activeCounters} / ${service.totalCounters} active</span>
            </div>
            <div class="counters-grid">${counterTiles}</div>
          </div>

          <form id="form-direct-queue" class="flex-col gap-3" style="padding-top:14px;border-top:1px solid var(--border);">
            <div class="form-row-3">
              <div class="form-group">
                <label class="form-label">Exact Waiting</label>
                <input class="form-input" type="number" name="peopleWaiting" min="0" max="300" value="${service.peopleWaiting}"/>
              </div>
              <div class="form-group">
                <label class="form-label">Arrival Rate (×)</label>
                <input class="form-input" type="number" step="0.05" name="arrivalRate" min="0.5" max="2.2" value="${service.arrivalRate}"/>
              </div>
              <div class="form-group">
                <label class="form-label">Total Counters</label>
                <input class="form-input" type="number" name="totalCounters" min="1" max="15" value="${service.totalCounters}"/>
              </div>
            </div>
            <button class="btn btn-primary" type="submit">${UI.icon('check')} Publish Exact Queue Snapshot</button>
          </form>
        </div>

        <div class="flex-col gap-4">
          <div class="formula-box">
            <div class="font-bold text-sm" style="color:#5eead4;">Live Prediction Formula Output</div>
            <div class="formula-equation">
              <span class="formula-fraction">
                <span class="num">${service.peopleWaiting} × ${service.avgServiceTime}m</span>
                <span class="den">${service.activeCounters} counter${service.activeCounters !== 1 ? 's' : ''}</span>
              </span>
              <span>=</span>
              <span class="formula-result">${pred.paused ? 'Paused' : '~' + pred.waitMinutes + ' min'}</span>
            </div>
            <div class="text-xs" style="color:#cbd5e1;text-align:center;">
              Crowd level classified as <strong>${pred.crowd.label}</strong> using your custom thresholds (≤${place.thresholds.low}/${place.thresholds.moderate}/${place.thresholds.high}m).
            </div>
          </div>

          <div class="panel">
            <div class="panel-header" style="margin-bottom:8px;">
              <div>
                <div class="panel-title">Recent Community Reports</div>
                <div class="panel-subtitle">Verify or dismiss visitor observations</div>
              </div>
            </div>
            ${reportsHtml}
          </div>
        </div>
      </div>
    `;
  }

  function renderTokenConsoleTab(place, service, pred, placeTokens) {
    const serving = placeTokens.find((t) => t.status === 'serving');
    const waiting = placeTokens.filter((t) => t.status === 'waiting').sort((a, b) => a.number - b.number);
    const completed = placeTokens.filter((t) => t.status === 'completed' || t.status === 'skipped').slice(-6).reverse();

    return `
      <div class="panel" style="margin-bottom:18px;">
        <div class="flex items-center justify-between flex-wrap gap-3">
          <div>
            <div class="font-bold">Digital Token Booking Status</div>
            <p class="text-xs text-muted">Visitors can book tokens remotely only while this toggle is enabled.</p>
          </div>
          <label class="switch">
            <input type="checkbox" id="toggle-digital-tokens" ${place.digitalTokensEnabled ? 'checked' : ''}/>
            <span>${place.digitalTokensEnabled ? 'Accepting Digital Tokens' : 'Disabled (Walk-in Only)'}</span>
          </label>
        </div>
      </div>

      <div class="two-col-grid">
        <div class="panel">
          <div class="panel-header">
            <div>
              <div class="panel-title">Now Serving & Next Queue</div>
              <div class="panel-subtitle">Completing a token auto-recalculates ETAs & alerts approaching visitors</div>
            </div>
            <button class="btn btn-success btn-sm" id="btn-advance-token">
              ${UI.icon('check')} Complete & Call Next
            </button>
          </div>

          <div style="margin-bottom:16px;">
            <div class="text-xs font-bold text-muted" style="margin-bottom:6px;text-transform:uppercase;">Currently Being Served</div>
            <div class="token-row serving">
              <div class="flex items-center gap-3">
                <div class="token-num-box">#${serving ? serving.number : service.currentToken}</div>
                <div>
                  <div class="font-bold text-sm">${UI.escapeHtml(serving ? serving.holderName : 'Active Counter Visitor')}</div>
                  <div class="text-xs" style="color:var(--low);">${serving && serving.isMine ? 'WaitWise Demo Visitor Token' : 'In progress'}</div>
                </div>
              </div>
              <div class="flex gap-2">
                ${serving ? `<button class="btn btn-secondary btn-xs" data-skip-tk="${serving.id}">No-show</button>` : ''}
                <button class="btn btn-success btn-xs" id="btn-complete-inline">Done</button>
              </div>
            </div>
          </div>

          <div style="margin-bottom:16px;">
            <div class="text-xs font-bold text-muted" style="margin-bottom:6px;text-transform:uppercase;">Waiting Tokens (${waiting.length})</div>
            ${
              waiting.length === 0
                ? `<div class="text-sm text-muted" style="padding:12px 0;">No active digital tokens in queue. Issue a walk-in token or book one from the Visitor tab!</div>`
                : waiting
                    .map(
                      (tk) => `
                    <div class="token-row">
                      <div class="flex items-center gap-3">
                        <div class="token-num-box">#${tk.number}</div>
                        <div>
                          <div class="font-bold text-sm">${UI.escapeHtml(tk.holderName)} ${tk.isMine ? '<span class="badge badge-primary">Visitor</span>' : ''}</div>
                          <div class="text-xs text-muted">Issued ${UI.timeAgo(tk.createdAt)}</div>
                        </div>
                      </div>
                      <button class="btn btn-danger btn-xs" data-skip-tk="${tk.id}">Skip</button>
                    </div>
                  `
                    )
                    .join('')
            }
          </div>

          ${
            completed.length
              ? `
            <div>
              <div class="text-xs font-bold text-muted" style="margin-bottom:6px;text-transform:uppercase;">Recently Completed / Skipped</div>
              ${completed
                .map(
                  (tk) => `
                <div class="token-row completed">
                  <div class="flex items-center gap-3">
                    <div class="token-num-box">#${tk.number}</div>
                    <span class="text-sm">${UI.escapeHtml(tk.holderName)}</span>
                  </div>
                  <span class="badge badge-neutral">${tk.status}</span>
                </div>
              `
                )
                .join('')}
            </div>`
              : ''
          }
        </div>

        <div class="panel">
          <h3 class="panel-title" style="margin-bottom:4px;">${UI.icon('plus')} Issue Walk-in Token</h3>
          <p class="text-xs text-muted" style="margin-bottom:14px;">For visitors arriving directly at the desk without the app.</p>
          <form id="form-walkin-token" class="flex-col gap-3">
            <div class="form-group">
              <label class="form-label">Visitor Name</label>
              <input class="form-input" name="holderName" placeholder="e.g. Ramesh Verma" required />
            </div>
            <div class="form-group">
              <label class="form-label">Phone (optional)</label>
              <input class="form-input" name="phone" placeholder="+91 ..." />
            </div>
            <button class="btn btn-primary w-full" type="submit" ${!place.digitalTokensEnabled ? 'disabled' : ''}>
              Issue Token #${service.nextToken}
            </button>
          </form>
        </div>
      </div>
    `;
  }

  function renderAnalyticsTab(place, service, pred, state) {
    const forecast = ENGINE.buildDayForecast(place, (new Date().getDay() + 6) % 7, instState.selectedServiceIdx, state.reports, state.modelConfig);
    return `
      <div class="equal-two-col">
        <div class="panel">
          <div class="panel-header">
            <div>
              <div class="panel-title">Today's Peak Hours Curve</div>
              <div class="panel-subtitle">Predicted wait time across operating hours</div>
            </div>
            <span class="badge badge-high">Peak: ${forecast.peakSlot.label}</span>
          </div>
          ${UI.renderHourlyBarChart(forecast.slots, forecast.slots.indexOf(forecast.peakSlot), 'inst-hour')}
        </div>

        <div class="panel">
          <div class="panel-header">
            <div>
              <div class="panel-title">7-Day Average Wait Trend</div>
              <div class="panel-subtitle">${UI.escapeHtml(place.historyNote || 'Weekly crowd distribution')}</div>
            </div>
          </div>
          ${UI.renderWeeklyTrendSVG(place.weeklyProfile, DAY_LABELS, '#2563eb')}
        </div>
      </div>

      <div class="panel" style="margin-top:20px;">
        <div class="panel-title" style="margin-bottom:14px;">Service Efficiency Breakdown</div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Service</th>
                <th>Waiting</th>
                <th>Avg Service Time</th>
                <th>Counters Open</th>
                <th>Utilization</th>
                <th>Est. Wait</th>
                <th>Served Today</th>
              </tr>
            </thead>
            <tbody>
              ${place.services
                .map((s) => {
                  const sp = ENGINE.predictServiceWait(place, s, state.reports, state.modelConfig);
                  return `
                  <tr>
                    <td><strong>${UI.escapeHtml(s.name)}</strong></td>
                    <td>${s.peopleWaiting}</td>
                    <td>${s.avgServiceTime} min</td>
                    <td>${s.activeCounters}/${s.totalCounters}</td>
                    <td style="min-width:140px;">
                      <div class="flex items-center gap-2">
                        <div class="progress-track"><div class="progress-fill ${sp.crowd.key}" style="width:${sp.utilizationPct}%"></div></div>
                        <span class="text-xs font-bold">${sp.utilizationPct}%</span>
                      </div>
                    </td>
                    <td>${sp.paused ? 'Paused' : `<strong>~${sp.waitMinutes}m</strong>`}</td>
                    <td>${s.dailyServed || 0}</td>
                  </tr>
                `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderSettingsTab(place) {
    return `
      <div class="panel" style="max-width:680px;">
        <div class="panel-title" style="margin-bottom:4px;">Customize Crowd Thresholds & Pause Note</div>
        <p class="text-xs text-muted" style="margin-bottom:16px;">Every institution can customize what counts as Low, Moderate, High, or Very High wait time.</p>
        <form id="form-place-settings" class="flex-col gap-4">
          <div class="form-row-3">
            <div class="form-group">
              <label class="form-label">Low Crowd Max (min)</label>
              <input class="form-input" type="number" name="low" value="${place.thresholds.low}" min="5" max="60"/>
            </div>
            <div class="form-group">
              <label class="form-label">Moderate Max (min)</label>
              <input class="form-input" type="number" name="moderate" value="${place.thresholds.moderate}" min="10" max="120"/>
            </div>
            <div class="form-group">
              <label class="form-label">High Max (min)</label>
              <input class="form-input" type="number" name="high" value="${place.thresholds.high}" min="20" max="180"/>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Temporary Pause / Counter Closure Reason</label>
            <input class="form-input" name="pauseReason" value="${UI.escapeHtml(place.pauseReason || '')}" placeholder="e.g. Lunch break until 2:00 PM / Server maintenance"/>
          </div>
          <button class="btn btn-primary" type="submit">Save Institution Settings</button>
        </form>
      </div>
    `;
  }

  function renderRegisterTab(state) {
    const cityOpts = CITIES.map((c) => `<option value="${c.id}" ${c.id === state.selectedCity ? 'selected' : ''}>${c.name}</option>`).join('');
    const catOpts = CATEGORIES.filter((c) => c.id !== 'all')
      .map((c) => `<option value="${c.id}">${c.name}</option>`)
      .join('');

    return `
      <div class="panel" style="max-width:760px;">
        <div class="panel-title" style="margin-bottom:4px;">${UI.icon('plus')} Register a New Institution / Business</div>
        <p class="text-xs text-muted" style="margin-bottom:16px;">New centres enter the <strong>Admin Verification Queue</strong> before appearing in public Visitor search results.</p>
        <form id="form-register-inst" class="flex-col gap-3">
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Institution Name</label>
              <input class="form-input" name="name" placeholder="e.g. Lifecare Wellness Clinic" required />
            </div>
            <div class="form-group">
              <label class="form-label">Category</label>
              <select class="form-select" name="category">${catOpts}</select>
            </div>
          </div>
          <div class="form-row-3">
            <div class="form-group">
              <label class="form-label">City</label>
              <select class="form-select" name="city">${cityOpts}</select>
            </div>
            <div class="form-group">
              <label class="form-label">Area / Locality</label>
              <input class="form-input" name="area" placeholder="e.g. Mahanagar" required />
            </div>
            <div class="form-group">
              <label class="form-label">Primary Service</label>
              <input class="form-input" name="serviceName" placeholder="e.g. OPD / Cash Desk" required />
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Full Address</label>
            <input class="form-input" name="address" placeholder="Street, landmark, city" required />
          </div>
          <div class="form-row-3">
            <div class="form-group">
              <label class="form-label">Contact Person</label>
              <input class="form-input" name="ownerName" placeholder="e.g. Dr. Rahul Saxena" required />
            </div>
            <div class="form-group">
              <label class="form-label">Phone</label>
              <input class="form-input" name="phone" placeholder="+91 98XXX XXXXX" />
            </div>
            <div class="form-group">
              <label class="form-label">Open Hours</label>
              <input class="form-input" name="openHours" value="9:00 AM – 6:00 PM" />
            </div>
          </div>
          <div class="form-row-3">
            <div class="form-group">
              <label class="form-label">Total Counters</label>
              <input class="form-input" type="number" name="totalCounters" min="1" max="15" value="2" />
            </div>
            <div class="form-group">
              <label class="form-label">Avg Service Time (min)</label>
              <input class="form-input" type="number" name="avgServiceTime" min="2" max="45" value="5" />
            </div>
            <div class="form-group">
              <label class="form-label">Initial People Waiting</label>
              <input class="form-input" type="number" name="initialQueue" min="0" max="100" value="4" />
            </div>
          </div>
          <label class="switch" style="margin:6px 0;">
            <input type="checkbox" name="digitalTokensEnabled" checked/>
            <span>Enable WaitWise Digital Token Booking</span>
          </label>
          <button class="btn btn-primary" type="submit">Submit for Admin Verification</button>
        </form>
      </div>
    `;
  }

  function bindEvents(container, place, service) {
    const venueSel = container.querySelector('#inst-venue-select');
    if (venueSel) {
      venueSel.addEventListener('change', (e) => {
        instState.selectedPlaceId = e.target.value;
        instState.selectedServiceIdx = 0;
        renderInstitutionView(container, STORE.getState());
      });
    }

    container.querySelectorAll('[data-inst-svc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        instState.selectedServiceIdx = Number(btn.getAttribute('data-inst-svc'));
        renderInstitutionView(container, STORE.getState());
      });
    });

    container.querySelectorAll('[data-inst-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        instState.tab = btn.getAttribute('data-inst-tab');
        renderInstitutionView(container, STORE.getState());
      });
    });

    const pauseToggle = container.querySelector('#toggle-pause');
    if (pauseToggle) {
      pauseToggle.addEventListener('change', (e) => {
        STORE.updatePlaceSettings(place.id, {
          paused: e.target.checked,
          pauseReason: e.target.checked ? (place.pauseReason || 'Temporary counter closure') : ''
        });
      });
    }

    const tokenToggle = container.querySelector('#toggle-digital-tokens');
    if (tokenToggle) {
      tokenToggle.addEventListener('change', (e) => {
        STORE.updatePlaceSettings(place.id, { digitalTokensEnabled: e.target.checked });
      });
    }

    container.querySelectorAll('[data-q-delta]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const delta = Number(btn.getAttribute('data-q-delta'));
        STORE.updateServiceQueue(place.id, service.id, { peopleWaiting: Math.max(0, service.peopleWaiting + delta) });
      });
    });

    container.querySelectorAll('[data-q-set]').forEach((btn) => {
      btn.addEventListener('click', () => {
        STORE.updateServiceQueue(place.id, service.id, { peopleWaiting: Number(btn.getAttribute('data-q-set')) });
      });
    });

    container.querySelectorAll('[data-svc-time-delta]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const d = Number(btn.getAttribute('data-svc-time-delta'));
        STORE.updateServiceQueue(place.id, service.id, { avgServiceTime: Math.max(1, service.avgServiceTime + d) });
      });
    });

    container.querySelectorAll('[data-set-counters]').forEach((btn) => {
      btn.addEventListener('click', () => {
        STORE.updateServiceQueue(place.id, service.id, { activeCounters: Number(btn.getAttribute('data-set-counters')) });
      });
    });

    const directForm = container.querySelector('#form-direct-queue');
    if (directForm) {
      directForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(directForm);
        STORE.updateServiceQueue(place.id, service.id, {
          peopleWaiting: Number(fd.get('peopleWaiting')),
          arrivalRate: Number(fd.get('arrivalRate')),
          totalCounters: Number(fd.get('totalCounters'))
        });
      });
    }

    const advanceBtn = container.querySelector('#btn-advance-token');
    const inlineDone = container.querySelector('#btn-complete-inline');
    if (advanceBtn) advanceBtn.addEventListener('click', () => STORE.completeCurrentAndAdvance(place.id, service.id));
    if (inlineDone) inlineDone.addEventListener('click', () => STORE.completeCurrentAndAdvance(place.id, service.id));

    container.querySelectorAll('[data-skip-tk]').forEach((btn) => {
      btn.addEventListener('click', () => STORE.skipToken(btn.getAttribute('data-skip-tk')));
    });

    const walkinForm = container.querySelector('#form-walkin-token');
    if (walkinForm) {
      walkinForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(walkinForm);
        STORE.bookToken(place.id, service.id, fd.get('holderName'), fd.get('phone'), false);
      });
    }

    container.querySelectorAll('[data-mod-rep]').forEach((btn) => {
      btn.addEventListener('click', () => {
        STORE.moderateReport(btn.getAttribute('data-mod-rep'), btn.getAttribute('data-mod-status'));
      });
    });

    const settingsForm = container.querySelector('#form-place-settings');
    if (settingsForm) {
      settingsForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(settingsForm);
        STORE.updatePlaceSettings(place.id, {
          thresholds: {
            low: Number(fd.get('low')),
            moderate: Number(fd.get('moderate')),
            high: Number(fd.get('high'))
          },
          pauseReason: String(fd.get('pauseReason') || '')
        });
      });
    }

    const regForm = container.querySelector('#form-register-inst');
    if (regForm) {
      regForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(regForm);
        const res = STORE.registerInstitution({
          name: fd.get('name'),
          category: fd.get('category'),
          city: fd.get('city'),
          area: fd.get('area'),
          address: fd.get('address'),
          serviceName: fd.get('serviceName'),
          ownerName: fd.get('ownerName'),
          phone: fd.get('phone'),
          openHours: fd.get('openHours'),
          totalCounters: Number(fd.get('totalCounters')),
          activeCounters: Number(fd.get('totalCounters')),
          avgServiceTime: Number(fd.get('avgServiceTime')),
          initialQueue: Number(fd.get('initialQueue')),
          digitalTokensEnabled: fd.get('digitalTokensEnabled') === 'on'
        });
        if (res.ok) {
          instState.selectedPlaceId = res.place.id;
          instState.tab = 'queue';
          renderInstitutionView(container, STORE.getState());
        }
      });
    }
  }

  window.WAITWISE_INSTITUTION = {
    render: renderInstitutionView
  };
})();
