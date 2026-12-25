/* ==========================================================================
   WaitWise – Visitor View & Place Detail Modal
   Smart Place Discovery, Live Queue Tracking, Formula Breakdown,
   Smart Visit Planner, Digital Token Booking, Alternative Recommendations,
   Community Crowd Reporting, and Complaints.
   ========================================================================== */

(function () {
  const { CATEGORIES, CITIES, DAY_LABELS } = window.WAITWISE_DATA;
  const ENGINE = window.WAITWISE_ENGINE;
  const STORE = window.WAITWISE_STORE;
  const UI = window.WAITWISE_UI;

  const viewState = {
    search: '',
    category: 'all',
    maxDistance: 99,
    crowdFilter: 'all',
    tokensOnly: false,
    savedOnly: false,
    viewMode: 'grid', // grid | map
    selectedMapPlaceId: null,
    sortBy: 'wait',
    // Modal state
    modalPlaceId: null,
    modalServiceIdx: 0,
    modalTab: 'live', // live | planner | token | report | info
    plannerDayIdx: (new Date().getDay() + 6) % 7, // 0=Mon..6=Sun
    plannerHourIdx: null,
    reportLevel: 'moderate',
    flashPlaceId: null
  };

  function getFilteredPlaces(state) {
    const cityPlaces = state.places.filter(
      (p) => p.city === state.selectedCity && p.verificationStatus === 'verified'
    );

    const q = viewState.search.trim().toLowerCase();
    const enriched = cityPlaces.map((place) => {
      const { service, prediction } = ENGINE.predictPrimary(place, state.reports, state.modelConfig);
      const alternatives = ENGINE.findAlternatives(place, service, state.places, state.reports, state.modelConfig);
      return { place, service, prediction, alternatives };
    });

    const filtered = enriched.filter(({ place, prediction }) => {
      if (viewState.category !== 'all' && place.category !== viewState.category) return false;
      if (place.distanceKm > viewState.maxDistance) return false;
      if (viewState.tokensOnly && !place.digitalTokensEnabled) return false;
      if (viewState.savedOnly && !(state.savedPlaceIds || []).includes(place.id)) return false;
      if (viewState.crowdFilter !== 'all' && prediction.crowd.key !== viewState.crowdFilter) return false;
      if (q) {
        const hay = [
          place.name,
          place.area,
          place.address,
          place.category,
          ...place.services.map((s) => s.name)
        ].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      if (viewState.sortBy === 'distance') return a.place.distanceKm - b.place.distanceKm;
      if (viewState.sortBy === 'confidence') return b.prediction.confidenceScore - a.prediction.confidenceScore;
      if (viewState.sortBy === 'recommended') {
        const waitA = a.prediction.waitMinutes ?? 120;
        const waitB = b.prediction.waitMinutes ?? 120;
        const scoreA = waitA + a.place.distanceKm * 3.5 - (a.place.digitalTokensEnabled ? 4 : 0);
        const scoreB = waitB + b.place.distanceKm * 3.5 - (b.place.digitalTokensEnabled ? 4 : 0);
        return scoreA - scoreB;
      }
      // Default: lowest wait
      const wa = a.prediction.paused ? 999 : a.prediction.waitMinutes;
      const wb = b.prediction.paused ? 999 : b.prediction.waitMinutes;
      return wa - wb;
    });

    return { cityPlaces, enriched, filtered };
  }

  function renderVisitorView(container, state, meta) {
    if (meta && meta.placeId && meta.kind !== 'report') {
      viewState.flashPlaceId = meta.placeId;
      setTimeout(() => {
        if (viewState.flashPlaceId === meta.placeId) viewState.flashPlaceId = null;
      }, 1200);
    }

    const cityObj = CITIES.find((c) => c.id === state.selectedCity) || CITIES[0];
    const { cityPlaces, enriched, filtered } = getFilteredPlaces(state);
    const lowCount = enriched.filter((e) => e.prediction.crowd.key === 'low').length;
    const tokenVenuesCount = enriched.filter((e) => e.place.digitalTokensEnabled).length;
    const validWaits = enriched.filter((e) => !e.prediction.paused && e.prediction.waitMinutes !== null).map((e) => e.prediction.waitMinutes);
    const avgWait = validWaits.length ? Math.round(validWaits.reduce((a, b) => a + b, 0) / validWaits.length) : 0;

    // Best swap recommendation banner
    let topSwap = null;
    filtered.forEach((item) => {
      if (item.alternatives.length > 0) {
        const best = item.alternatives[0];
        if (!topSwap || best.minutesSaved > topSwap.alt.minutesSaved) {
          topSwap = { from: item, alt: best };
        }
      }
    });

    // User's active digital tokens banner
    const myActiveTokens = STORE.getMyActiveTokens();
    const activeTokensHtml = myActiveTokens.length > 0
      ? `
      <div class="active-tokens-strip">
        ${myActiveTokens
          .map((tk) => {
            const p = state.places.find((x) => x.id === tk.placeId);
            const s = p && p.services.find((x) => x.id === tk.serviceId);
            if (!p || !s) return '';
            const eta = ENGINE.predictTokenETA(p, s, tk, state.tokens, state.reports, state.modelConfig);
            const cls = tk.status === 'serving' ? 'serving' : eta.aheadCount <= 2 ? 'approaching' : '';
            return `
              <div class="active-token-card ${cls}">
                <div class="flex items-center gap-3 flex-wrap">
                  <span class="token-pill-num">#${tk.number}</span>
                  <div>
                    <div class="font-bold" style="font-size:0.95rem;">${UI.escapeHtml(p.name)} · ${UI.escapeHtml(s.name)}</div>
                    <div class="text-xs" style="opacity:0.9;">
                      ${tk.status === 'serving'
                        ? 'Being served right now! Please proceed to the counter.'
                        : `${eta.aheadCount} ${eta.aheadCount === 1 ? 'person' : 'people'} ahead · Est. ~${eta.etaMinutes ?? '--'} min · ${eta.stateLabel}`}
                    </div>
                  </div>
                </div>
                <div class="flex items-center gap-2">
                  <button class="btn btn-sm" style="background:rgba(255,255,255,0.18);color:#fff;border-color:rgba(255,255,255,0.3);" data-open-place="${p.id}" data-open-tab="token">Track Live</button>
                  <button class="btn btn-sm" style="background:rgba(0,0,0,0.2);color:#fff;" data-cancel-token="${tk.id}">Cancel</button>
                </div>
              </div>
            `;
          })
          .join('')}
      </div>`
      : '';

    const catPillsHtml = CATEGORIES.map((c) => {
      const count = c.id === 'all' ? cityPlaces.length : cityPlaces.filter((p) => p.category === c.id).length;
      return `
        <button class="cat-pill ${viewState.category === c.id ? 'active' : ''}" data-cat="${c.id}">
          ${UI.icon(c.id)}
          <span>${UI.escapeHtml(c.short)}</span>
          <span class="cat-count">${count}</span>
        </button>
      `;
    }).join('');

    const cardsHtml = filtered.length === 0
      ? `
        <div class="empty-state">
          ${UI.icon('search')}
          <h3 style="font-size:1.1rem;color:var(--text);">No matching centres found</h3>
          <p class="text-sm">Try clearing a filter, widening the distance radius, or selecting another city.</p>
          <button class="btn btn-soft btn-sm" id="btn-reset-filters">Reset all filters</button>
        </div>
      `
      : viewState.viewMode === 'map'
        ? renderMapView(state, filtered)
        : `<div class="places-grid">${filtered.map((item) => renderPlaceCard(item, state)).join('')}</div>`;

    const compareIds = state.compareIds || [];
    const comparePlaces = compareIds.map((id) => state.places.find((p) => p.id === id)).filter(Boolean);
    const compareDockHtml = comparePlaces.length > 0
      ? `
        <div class="compare-dock">
          <div class="compare-dock-chips">
            <span class="text-xs font-bold" style="color:#5eead4;">Compare (${comparePlaces.length}/3):</span>
            ${comparePlaces.map((p) => `<span class="compare-dock-chip">${UI.escapeHtml(p.name.split('–')[0].trim())}</span>`).join('')}
          </div>
          <div class="flex items-center gap-2">
            <button class="btn btn-success btn-xs" id="btn-open-compare" ${comparePlaces.length < 2 ? 'disabled' : ''}>Compare Now</button>
            <button class="btn btn-xs" style="background:rgba(255,255,255,0.14);color:#fff;" id="btn-clear-compare">Clear</button>
          </div>
        </div>
      `
      : '';

    const quickTerms = ['OPD', 'Cash Deposit', 'Sample Collection', 'Aadhaar', 'Table'];

    container.innerHTML = `
      <section class="hero-section">
        <div class="container">
          <div class="hero-grid">
            <div>
              <div class="hero-eyebrow">
                <span class="pulse-dot live"></span>
                Live Crowd Intelligence · ${UI.escapeHtml(cityObj.name)}, ${UI.escapeHtml(cityObj.state)}
              </div>
              <h1 class="hero-title">
                Know before you go.<br/>
                Skip the <span class="accent">unexpected wait.</span>
              </h1>
              <p class="hero-subtitle">
                Compare real-time queue sizes, estimated wait times, best hours to visit, and less-crowded alternatives across hospitals, banks, govt offices, labs & restaurants.
              </p>
              <div class="hero-search-bar">
                ${UI.icon('search')}
                <input
                  id="visitor-search-input"
                  type="text"
                  placeholder="Search hospital, bank, OPD, cash deposit, area..."
                  value="${UI.escapeHtml(viewState.search)}"
                />
                <button class="btn btn-secondary btn-sm" id="btn-locate-me" title="Detect nearest supported city">
                  ${UI.icon('locate')} Locate
                </button>
                <button class="btn btn-primary btn-sm" id="btn-hero-search">
                  Search
                </button>
              </div>
              <div class="quick-chips">
                <span class="quick-chip-label">Popular:</span>
                ${quickTerms.map((t) => `<button type="button" class="quick-chip" data-quick-term="${t}">${t}</button>`).join('')}
              </div>
            </div>

            <div class="hero-stats-row">
              <div class="hero-stat-card">
                <div class="stat-label">${UI.icon('building')} Centres tracked</div>
                <div class="stat-value">${cityPlaces.length}</div>
                <div class="stat-sub">Verified in ${UI.escapeHtml(cityObj.name)}</div>
              </div>
              <div class="hero-stat-card">
                <div class="stat-label" style="color:var(--low);">${UI.icon('check')} Low crowd now</div>
                <div class="stat-value" style="color:var(--low);">${lowCount}</div>
                <div class="stat-sub">≤ 15 min estimated wait</div>
              </div>
              <div class="hero-stat-card">
                <div class="stat-label">${UI.icon('clock')} City avg wait</div>
                <div class="stat-value">${avgWait}<span class="wait-unit">min</span></div>
                <div class="stat-sub">Across open counters</div>
              </div>
              <div class="hero-stat-card">
                <div class="stat-label" style="color:var(--info);">${UI.icon('ticket')} Digital tokens</div>
                <div class="stat-value" style="color:var(--info);">${tokenVenuesCount}</div>
                <div class="stat-sub">Accepting live bookings</div>
              </div>
            </div>
          </div>

          ${activeTokensHtml}
        </div>
      </section>

      <div class="container">
        <div class="discovery-toolbar">
          <div class="category-pills">${catPillsHtml}</div>

          <div class="filter-controls">
            <div class="filter-group">
              <select class="select-pill" id="filter-distance" aria-label="Distance filter">
                <option value="99" ${viewState.maxDistance === 99 ? 'selected' : ''}>Any distance</option>
                <option value="2" ${viewState.maxDistance === 2 ? 'selected' : ''}>Within 2 km</option>
                <option value="4" ${viewState.maxDistance === 4 ? 'selected' : ''}>Within 4 km</option>
                <option value="6" ${viewState.maxDistance === 6 ? 'selected' : ''}>Within 6 km</option>
              </select>

              <select class="select-pill" id="filter-crowd" aria-label="Crowd level filter">
                <option value="all" ${viewState.crowdFilter === 'all' ? 'selected' : ''}>All crowd levels</option>
                <option value="low" ${viewState.crowdFilter === 'low' ? 'selected' : ''}>Low crowd only</option>
                <option value="moderate" ${viewState.crowdFilter === 'moderate' ? 'selected' : ''}>Moderate</option>
                <option value="high" ${viewState.crowdFilter === 'high' ? 'selected' : ''}>High</option>
                <option value="very-high" ${viewState.crowdFilter === 'very-high' ? 'selected' : ''}>Very high</option>
              </select>

              <label class="check-pill">
                <input type="checkbox" id="filter-tokens" ${viewState.tokensOnly ? 'checked' : ''}/>
                Digital tokens only
              </label>

              <label class="check-pill">
                <input type="checkbox" id="filter-saved" ${viewState.savedOnly ? 'checked' : ''}/>
                ${UI.icon('heart')} Saved (${(state.savedPlaceIds || []).length})
              </label>
            </div>

            <div class="filter-group">
              <div class="view-toggle" role="group" aria-label="View mode">
                <button type="button" class="${viewState.viewMode === 'grid' ? 'active' : ''}" data-view-mode="grid">${UI.icon('list')} List</button>
                <button type="button" class="${viewState.viewMode === 'map' ? 'active' : ''}" data-view-mode="map">${UI.icon('map')} Map</button>
              </div>
              <select class="select-pill" id="filter-sort" aria-label="Sort results">
                <option value="wait" ${viewState.sortBy === 'wait' ? 'selected' : ''}>Lowest wait time</option>
                <option value="recommended" ${viewState.sortBy === 'recommended' ? 'selected' : ''}>Best match (wait + distance)</option>
                <option value="distance" ${viewState.sortBy === 'distance' ? 'selected' : ''}>Nearest first</option>
                <option value="confidence" ${viewState.sortBy === 'confidence' ? 'selected' : ''}>Most reliable data</option>
              </select>
            </div>
          </div>
        </div>

        ${
          topSwap
            ? `
          <div class="smart-tip-banner">
            <div class="smart-tip-content">
              <div class="smart-tip-icon">${UI.icon('spark')}</div>
              <div>
                <div class="font-bold text-sm" style="color:#065f46;">
                  Smart Recommendation: Save ~${topSwap.alt.minutesSaved} min for ${UI.escapeHtml(topSwap.from.service.name)}
                </div>
                <div class="text-xs" style="color:#047857;">
                  Instead of <strong>${UI.escapeHtml(topSwap.from.place.name)}</strong> (~${topSwap.from.prediction.waitMinutes} min),
                  try <strong>${UI.escapeHtml(topSwap.alt.place.name)}</strong> (~${topSwap.alt.prediction.waitMinutes} min · ${topSwap.alt.place.distanceKm} km away).
                </div>
              </div>
            </div>
            <button class="btn btn-success btn-sm" data-open-place="${topSwap.alt.place.id}">
              View faster option ${UI.icon('arrowRight')}
            </button>
          </div>`
            : ''
        }

        <div class="flex items-center justify-between flex-wrap gap-2" style="margin-bottom:14px;">
          <h2 style="font-size:1.15rem;font-weight:800;">
            Nearby service centres <span class="text-muted font-semibold" style="font-size:0.9rem;">(${filtered.length})</span>
          </h2>
          <span class="text-xs text-muted">Save favourites, compare up to 3 centres, or switch to Map View</span>
        </div>

        ${cardsHtml}
        ${compareDockHtml}

        <section class="architecture-strip">
          <div class="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 style="font-size:1.08rem;font-weight:800;">How WaitWise Works Behind the Scenes</h3>
              <p class="text-xs text-muted" style="margin-top:2px;">Four-module architecture powering live wait estimates, digital tokens & crowd predictions</p>
            </div>
            <button class="btn btn-soft btn-sm" id="btn-arch-try-inst">
              Try Institution Dashboard ${UI.icon('arrowRight')}
            </button>
          </div>
          <div class="arch-flow">
            <div class="arch-node">
              <div class="arch-step">01 · Data Sources</div>
              <div class="font-bold text-sm">3-Layer Input</div>
              <p class="text-xs text-muted" style="margin-top:4px;">Institution staff dashboard (highest trust), digital token state machine & verified community reports with expiry.</p>
            </div>
            <div class="arch-node">
              <div class="arch-step">02 · Prediction Engine</div>
              <div class="font-bold text-sm">Wait-Time Math Model</div>
              <p class="text-xs text-muted" style="margin-top:4px;">(People × Avg Service Time) ÷ Active Counters, adjusted for arrival rate, lunch/peak hours & fresh reports.</p>
            </div>
            <div class="arch-node">
              <div class="arch-step">03 · Real-Time Sync</div>
              <div class="font-bold text-sm">Instant Broadcast</div>
              <p class="text-xs text-muted" style="margin-top:4px;">Uses BroadcastChannel + localStorage events to mirror WebSocket updates instantly across open browser tabs.</p>
            </div>
            <div class="arch-node">
              <div class="arch-step">04 · Decision Layer</div>
              <div class="font-bold text-sm">When & Where to Go</div>
              <p class="text-xs text-muted" style="margin-top:4px;">Smart Visit Planner predicts lowest-crowd hours & Alternative Recommender flags faster nearby centres.</p>
            </div>
          </div>
        </section>
      </div>
    `;

    bindVisitorEvents(container);

    // Keep open detail modal refreshed live if state changes
    if (viewState.modalPlaceId) {
      renderPlaceModal(state);
    }
  }

  function renderMapView(state, filtered) {
    const cityMap = state.cityMaps && state.cityMaps[state.selectedCity];
    const selectedId = filtered.some((x) => x.place.id === viewState.selectedMapPlaceId)
      ? viewState.selectedMapPlaceId
      : (filtered[0] ? filtered[0].place.id : null);

    const sideList = filtered
      .map(({ place, service, prediction }) => {
        const isActive = place.id === selectedId;
        const travel = place.travelMinutes || Math.max(4, Math.round(place.distanceKm * 3.4 + 2));
        const totalTrip = prediction.paused ? null : travel + prediction.waitMinutes;
        return `
          <div class="map-list-item ${isActive ? 'active' : ''}" data-map-select="${place.id}">
            <div class="flex items-center justify-between gap-2">
              <strong class="text-sm" style="color:var(--text);">${UI.escapeHtml(place.name)}</strong>
              ${UI.crowdBadge(prediction.crowd)}
            </div>
            <div class="flex items-center justify-between text-xs text-muted">
              <span>${UI.escapeHtml(place.area)} · ${place.distanceKm} km (~${travel}m drive)</span>
              <span class="rating-chip">${UI.icon('star')} ${place.rating || 4.3}</span>
            </div>
            <div class="flex items-center justify-between" style="margin-top:2px;">
              <span class="text-xs font-bold" style="color:${prediction.crowd.color};">
                ${prediction.paused ? 'Temporarily paused' : `~${prediction.waitMinutes}m wait · ${totalTrip}m total trip`}
              </span>
              <button type="button" class="btn btn-soft btn-xs" data-open-place="${place.id}">Open ${UI.icon('arrowRight')}</button>
            </div>
          </div>
        `;
      })
      .join('');

    return `
      <div class="map-layout">
        ${UI.renderCityMap(cityMap, filtered, selectedId)}
        <div class="map-sidebar">${sideList}</div>
      </div>
    `;
  }

  function renderPlaceCard({ place, service, prediction, alternatives }, state) {
    const flash = viewState.flashPlaceId === place.id ? 'updated-flash' : '';
    const isSaved = (state.savedPlaceIds || []).includes(place.id);
    const isCompared = (state.compareIds || []).includes(place.id);
    const openSt = UI.getOpenStatus(place);
    const travelMin = place.travelMinutes || Math.max(4, Math.round(place.distanceKm * 3.4 + 2));
    const totalTrip = prediction.paused ? null : travelMin + prediction.waitMinutes;
    const moveIcon = prediction.movementKey === 'growing'
      ? UI.icon('trendUp')
      : prediction.movementKey === 'faster'
        ? UI.icon('trendDown')
        : UI.icon('clock');
    const moveColor = prediction.movementKey === 'growing'
      ? 'var(--high)'
      : prediction.movementKey === 'faster'
        ? 'var(--low)'
        : 'var(--text-muted)';

    const topAlt = alternatives[0];
    const altHtml = topAlt
      ? `
        <div class="alt-chip">
          <span>${UI.icon('spark')} Faster: <strong>${UI.escapeHtml(topAlt.place.name)}</strong></span>
          <span>Save ~${topAlt.minutesSaved}m</span>
        </div>
      `
      : '';

    return `
      <article class="place-card crowd-${prediction.crowd.key} ${flash}" data-open-place="${place.id}">
        <div class="place-card-top">
          <div class="place-icon-title">
            <div class="cat-avatar ${place.category}">${UI.icon(place.category)}</div>
            <div style="min-width:0;">
              <h3 class="place-title">${UI.escapeHtml(place.name)}</h3>
              <div class="place-meta">
                <span>${UI.escapeHtml(place.area)}</span>
                <span>·</span>
                <span>${place.distanceKm} km</span>
                <span>·</span>
                <span class="rating-chip">${UI.icon('star')} ${place.rating || 4.4} <span class="rev-cnt">(${place.reviews || 120})</span></span>
              </div>
            </div>
          </div>
          <div class="card-icon-actions">
            <button type="button" class="card-action-icon ${isSaved ? 'saved' : ''}" data-save-place="${place.id}" title="${isSaved ? 'Remove bookmark' : 'Save centre'}">
              ${UI.icon(isSaved ? 'heartFilled' : 'heart')}
            </button>
            <button type="button" class="card-action-icon ${isCompared ? 'compared' : ''}" data-compare-place="${place.id}" title="Compare side-by-side">
              ${UI.icon('compare')}
            </button>
          </div>
        </div>

        <div class="wait-hero-row">
          <div>
            ${
              prediction.paused
                ? `<div class="wait-number" style="font-size:1.3rem;color:var(--very-high);">Paused</div>
                   <div class="wait-sub">${UI.escapeHtml(place.pauseReason || 'Counter temporarily closed')}</div>`
                : `<div class="wait-number">~${prediction.waitMinutes}<span class="wait-unit">min wait</span></div>
                   <div class="wait-sub" style="color:${moveColor};">${moveIcon} ${prediction.movement} · ${UI.escapeHtml(service.name)}</div>`
            }
          </div>
          <div style="text-align:right;display:flex;flex-direction:column;align-items:flex-end;gap:5px;">
            ${UI.crowdBadge(prediction.crowd)}
            <span class="text-xs text-muted">${prediction.paused ? 'Counter paused' : `Turn ~${UI.formatClockETA(prediction.waitMinutes)}`}</span>
          </div>
        </div>

        ${
          !prediction.paused
            ? `
          <div class="trip-time-strip">
            <span>${UI.icon('navigation')} Travel ~${travelMin}m + Wait ~${prediction.waitMinutes}m</span>
            <strong>${totalTrip} min total</strong>
          </div>`
            : ''
        }

        <div class="queue-mini-stats">
          <div class="mini-stat">
            <div class="ms-val">${service.peopleWaiting}</div>
            <div class="ms-label">In queue</div>
          </div>
          <div class="mini-stat">
            <div class="ms-val">${service.activeCounters}/${service.totalCounters}</div>
            <div class="ms-label">Counters</div>
          </div>
          <div class="mini-stat">
            <div class="ms-val">#${service.currentToken}</div>
            <div class="ms-label">Serving</div>
          </div>
        </div>

        <div class="place-tags-row">
          <span class="badge badge-${openSt.cls}">${UI.escapeHtml(openSt.label)}</span>
          ${place.digitalTokensEnabled
            ? `<span class="badge badge-info">${UI.icon('ticket')} Tokens live</span>`
            : `<span class="badge badge-neutral">Walk-in only</span>`}
          ${prediction.discrepancyDetected
            ? `<span class="badge badge-high">${UI.icon('alert')} Reports differ</span>`
            : ''}
        </div>

        ${altHtml}

        <div class="place-card-footer">
          ${UI.sourceBadge(place, prediction)}
          <span class="text-xs font-bold" style="color:var(--primary-hover);display:inline-flex;align-items:center;gap:4px;">
            View details ${UI.icon('arrowRight')}
          </span>
        </div>
      </article>
    `;
  }

  function bindVisitorEvents(container) {
    const searchInput = container.querySelector('#visitor-search-input');
    if (searchInput) {
      let timer;
      searchInput.addEventListener('input', (e) => {
        clearTimeout(timer);
        const val = e.target.value;
        timer = setTimeout(() => {
          viewState.search = val;
          renderVisitorView(container, STORE.getState());
          const nextInput = container.querySelector('#visitor-search-input');
          if (nextInput) {
            nextInput.focus();
            nextInput.setSelectionRange(val.length, val.length);
          }
        }, 120);
      });
    }

    const searchBtn = container.querySelector('#btn-hero-search');
    if (searchBtn) {
      searchBtn.addEventListener('click', () => {
        const input = container.querySelector('#visitor-search-input');
        viewState.search = input ? input.value : '';
        renderVisitorView(container, STORE.getState());
      });
    }

    const locateBtn = container.querySelector('#btn-locate-me');
    if (locateBtn) {
      locateBtn.addEventListener('click', () => {
        if (!navigator.geolocation) {
          window.WAITWISE_APP.showToast('Geolocation not supported – using Lucknow default.', 'info');
          return;
        }
        window.WAITWISE_APP.showToast('Detecting nearest supported WaitWise city...', 'info');
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const { latitude, longitude } = pos.coords;
            let bestCity = CITIES[0];
            let bestDist = Infinity;
            CITIES.forEach((c) => {
              const d = Math.hypot(latitude - c.coords.lat, longitude - c.coords.lng);
              if (d < bestDist) {
                bestDist = d;
                bestCity = c;
              }
            });
            STORE.setCity(bestCity.id);
            window.WAITWISE_APP.showToast(`Matched nearest supported city: ${bestCity.name}`, 'success');
          },
          () => {
            window.WAITWISE_APP.showToast('Location permission skipped – showing Lucknow sample data.', 'info');
          },
          { timeout: 4500 }
        );
      });
    }

    container.querySelectorAll('[data-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        viewState.category = btn.getAttribute('data-cat');
        renderVisitorView(container, STORE.getState());
      });
    });

    const distSel = container.querySelector('#filter-distance');
    if (distSel) {
      distSel.addEventListener('change', (e) => {
        viewState.maxDistance = Number(e.target.value);
        renderVisitorView(container, STORE.getState());
      });
    }

    const crowdSel = container.querySelector('#filter-crowd');
    if (crowdSel) {
      crowdSel.addEventListener('change', (e) => {
        viewState.crowdFilter = e.target.value;
        renderVisitorView(container, STORE.getState());
      });
    }

    const tokenCheck = container.querySelector('#filter-tokens');
    if (tokenCheck) {
      tokenCheck.addEventListener('change', (e) => {
        viewState.tokensOnly = e.target.checked;
        renderVisitorView(container, STORE.getState());
      });
    }

    const savedCheck = container.querySelector('#filter-saved');
    if (savedCheck) {
      savedCheck.addEventListener('change', (e) => {
        viewState.savedOnly = e.target.checked;
        renderVisitorView(container, STORE.getState());
      });
    }

    container.querySelectorAll('[data-quick-term]').forEach((chip) => {
      chip.addEventListener('click', () => {
        viewState.search = chip.getAttribute('data-quick-term');
        renderVisitorView(container, STORE.getState());
      });
    });

    container.querySelectorAll('[data-view-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        viewState.viewMode = btn.getAttribute('data-view-mode');
        renderVisitorView(container, STORE.getState());
      });
    });

    container.querySelectorAll('[data-save-place]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        STORE.toggleSavePlace(btn.getAttribute('data-save-place'));
      });
    });

    container.querySelectorAll('[data-compare-place]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const res = STORE.toggleComparePlace(btn.getAttribute('data-compare-place'));
        if (!res.ok) window.WAITWISE_APP.showToast(res.error, 'warning');
      });
    });

    container.querySelectorAll('[data-map-pin]').forEach((pin) => {
      pin.addEventListener('click', () => {
        viewState.selectedMapPlaceId = pin.getAttribute('data-map-pin');
        renderVisitorView(container, STORE.getState());
      });
    });

    container.querySelectorAll('[data-map-select]').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('[data-open-place]')) return;
        viewState.selectedMapPlaceId = card.getAttribute('data-map-select');
        renderVisitorView(container, STORE.getState());
      });
    });

    const openCompareBtn = container.querySelector('#btn-open-compare');
    if (openCompareBtn) {
      openCompareBtn.addEventListener('click', () => openCompareModal(STORE.getState()));
    }

    const clearCompareBtn = container.querySelector('#btn-clear-compare');
    if (clearCompareBtn) {
      clearCompareBtn.addEventListener('click', () => STORE.clearCompare());
    }

    const sortSel = container.querySelector('#filter-sort');
    if (sortSel) {
      sortSel.addEventListener('change', (e) => {
        viewState.sortBy = e.target.value;
        renderVisitorView(container, STORE.getState());
      });
    }

    const resetBtn = container.querySelector('#btn-reset-filters');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        viewState.search = '';
        viewState.category = 'all';
        viewState.maxDistance = 99;
        viewState.crowdFilter = 'all';
        viewState.tokensOnly = false;
        viewState.savedOnly = false;
        renderVisitorView(container, STORE.getState());
      });
    }

    const tryInst = container.querySelector('#btn-arch-try-inst');
    if (tryInst) {
      tryInst.addEventListener('click', () => window.WAITWISE_APP.switchRole('institution'));
    }

    container.querySelectorAll('[data-open-place]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const pid = el.getAttribute('data-open-place');
        const tab = el.getAttribute('data-open-tab') || 'live';
        openPlaceModal(pid, tab);
      });
    });

    container.querySelectorAll('[data-cancel-token]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        STORE.cancelToken(btn.getAttribute('data-cancel-token'));
      });
    });
  }

  // ---------------- Place Detail Modal ----------------
  function openPlaceModal(placeId, tab = 'live') {
    viewState.modalPlaceId = placeId;
    viewState.modalServiceIdx = 0;
    viewState.modalTab = tab;
    viewState.plannerHourIdx = null;
    const backdrop = document.getElementById('ww-modal-backdrop');
    const dialog = document.getElementById('ww-modal-dialog');
    dialog.className = 'modal-dialog';
    backdrop.classList.add('open');
    renderPlaceModal(STORE.getState());
  }

  function closeModal() {
    viewState.modalPlaceId = null;
    const backdrop = document.getElementById('ww-modal-backdrop');
    backdrop.classList.remove('open');
  }

  function renderPlaceModal(state) {
    const place = state.places.find((p) => p.id === viewState.modalPlaceId);
    if (!place) {
      closeModal();
      return;
    }
    if (viewState.modalServiceIdx >= place.services.length) viewState.modalServiceIdx = 0;
    const service = place.services[viewState.modalServiceIdx];
    const pred = ENGINE.predictServiceWait(place, service, state.reports, state.modelConfig);
    const alternatives = ENGINE.findAlternatives(place, service, state.places, state.reports, state.modelConfig);

    const headerEl = document.getElementById('ww-modal-header');
    const bodyEl = document.getElementById('ww-modal-body');

    headerEl.innerHTML = `
      <div class="flex items-start gap-3">
        <div class="cat-avatar ${place.category}" style="width:46px;height:46px;">${UI.icon(place.category)}</div>
        <div>
          <div class="flex items-center gap-2 flex-wrap">
            <h2 style="font-size:1.25rem;font-weight:800;">${UI.escapeHtml(place.name)}</h2>
            ${UI.crowdBadge(pred.crowd)}
            ${place.digitalTokensEnabled ? `<span class="badge badge-info">${UI.icon('ticket')} Tokens Enabled</span>` : ''}
          </div>
          <div class="place-meta" style="margin-top:4px;">
            <span>${UI.icon('pin')} ${UI.escapeHtml(place.area)} · ${place.distanceKm} km</span>
            <span>·</span>
            <span>${UI.escapeHtml(place.openHours)}</span>
          </div>
        </div>
      </div>
      <button class="modal-close" id="ww-modal-close" aria-label="Close modal">${UI.icon('x')}</button>
    `;

    const servicePillsHtml = place.services
      .map((s, idx) => {
        const sp = ENGINE.predictServiceWait(place, s, state.reports, state.modelConfig);
        return `
          <button class="service-pill ${idx === viewState.modalServiceIdx ? 'active' : ''}" data-svc-idx="${idx}">
            ${UI.escapeHtml(s.name)} · ${sp.paused ? 'Paused' : '~' + sp.waitMinutes + 'm'}
          </button>
        `;
      })
      .join('');

    const tabsHtml = `
      <div class="dash-tabs" style="margin-bottom:18px;">
        <button class="dash-tab ${viewState.modalTab === 'live' ? 'active' : ''}" data-mtab="live">${UI.icon('clock')} Live Queue & Math</button>
        <button class="dash-tab ${viewState.modalTab === 'planner' ? 'active' : ''}" data-mtab="planner">${UI.icon('calendar')} Smart Visit Planner</button>
        <button class="dash-tab ${viewState.modalTab === 'token' ? 'active' : ''}" data-mtab="token">${UI.icon('ticket')} Digital Token</button>
        <button class="dash-tab ${viewState.modalTab === 'report' ? 'active' : ''}" data-mtab="report">${UI.icon('users')} Community Report</button>
        <button class="dash-tab ${viewState.modalTab === 'info' ? 'active' : ''}" data-mtab="info">${UI.icon('flag')} Info & Feedback</button>
      </div>
    `;

    let tabContent = '';
    if (viewState.modalTab === 'live') {
      tabContent = renderLiveTab(place, service, pred, alternatives);
    } else if (viewState.modalTab === 'planner') {
      tabContent = renderPlannerTab(place, state);
    } else if (viewState.modalTab === 'token') {
      tabContent = renderTokenTab(place, service, pred, state);
    } else if (viewState.modalTab === 'report') {
      tabContent = renderReportTab(place, service, state);
    } else {
      tabContent = renderInfoTab(place);
    }

    bodyEl.innerHTML = `
      <div style="margin-bottom:14px;">
        <div class="text-xs font-semibold text-muted" style="margin-bottom:6px;">Select service counter:</div>
        <div class="service-pills">${servicePillsHtml}</div>
      </div>
      ${tabsHtml}
      ${tabContent}
    `;

    bindModalEvents(bodyEl, headerEl, place, service, state);
  }

  function renderLiveTab(place, service, pred, alternatives) {
    const altsHtml = alternatives.length
      ? alternatives
          .map(
            (a) => `
          <div class="alt-compare-card">
            <div>
              <div class="font-bold text-sm" style="color:#065f46;">
                ${UI.escapeHtml(a.place.name)}
                <span class="badge badge-low" style="margin-left:6px;">Save ~${a.minutesSaved} min</span>
              </div>
              <div class="text-xs" style="color:#047857;margin-top:2px;">
                ${UI.escapeHtml(a.service.name)} · ~${a.prediction.waitMinutes} min wait · ${a.place.distanceKm} km away (${a.distanceDiff > 0 ? '+' + a.distanceDiff : a.distanceDiff} km)
              </div>
            </div>
            <button class="btn btn-success btn-sm" data-switch-place="${a.place.id}">Compare / Go ${UI.icon('arrowRight')}</button>
          </div>
        `
          )
          .join('')
      : `<div class="text-sm text-muted" style="padding:10px 0;">Good choice! No significantly faster alternative exists nearby for <strong>${UI.escapeHtml(service.name)}</strong> right now.</div>`;

    return `
      ${
        pred.paused
          ? `<div class="badge badge-very-high" style="width:100%;padding:12px 14px;margin-bottom:16px;border-radius:12px;font-size:0.86rem;">
               ${UI.icon('pause')} Service paused: ${UI.escapeHtml(place.pauseReason || 'Temporarily unavailable')}
             </div>`
          : ''
      }
      <div class="kpi-grid" style="margin-bottom:18px;">
        <div class="kpi-card">
          <div class="kpi-label">Estimated Wait</div>
          <div class="kpi-value" style="color:${pred.crowd.color};">${pred.paused ? '—' : '~' + pred.waitMinutes + 'm'}</div>
          <div class="kpi-foot">${UI.escapeHtml(pred.movement)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">People Waiting</div>
          <div class="kpi-value">${service.peopleWaiting}</div>
          <div class="kpi-foot">Current token #${service.currentToken}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Active Counters</div>
          <div class="kpi-value">${service.activeCounters}<span style="font-size:1rem;color:var(--text-muted);">/${service.totalCounters}</span></div>
          <div class="kpi-foot">${pred.utilizationPct}% capacity open</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Confidence</div>
          <div class="kpi-value">${pred.confidenceScore}%</div>
          <div class="kpi-foot">${pred.confidenceLabel}</div>
        </div>
      </div>

      <div class="formula-box" style="margin-bottom:18px;">
        <div class="flex items-center justify-between flex-wrap gap-2">
          <div class="font-bold text-sm" style="color:#5eead4;">How WaitWise Calculated This Wait</div>
          <span class="text-xs" style="color:#cbd5e1;">Live Mathematical Prediction Engine</span>
        </div>
        ${
          pred.paused
            ? `<p class="text-sm" style="margin-top:10px;color:#fecaca;">Counter is currently paused or 0 active counters are open. Prediction resumes once staff open at least 1 counter.</p>`
            : `
          <div class="formula-equation">
            <span>Wait =</span>
            <span class="formula-fraction">
              <span class="num">${pred.inputs.peopleAhead} people × ${pred.inputs.avgServiceTime} min</span>
              <span class="den">${pred.inputs.activeCounters} active counter${pred.inputs.activeCounters > 1 ? 's' : ''}</span>
            </span>
            <span>= ${pred.baseWait}m</span>
            <span style="color:#94a3b8;">→ adjusted</span>
            <span class="formula-result">~${pred.waitMinutes} min</span>
          </div>
          <div class="formula-modifiers">
            <div class="mod-item">
              <div class="mod-label">Arrival-rate pressure</div>
              <div class="mod-val">${pred.arrivalAdjustment >= 0 ? '+' : ''}${pred.arrivalAdjustment} min (${pred.inputs.arrivalRate}×)</div>
            </div>
            <div class="mod-item">
              <div class="mod-label">${UI.escapeHtml(pred.timeFactorReason)}</div>
              <div class="mod-val">${pred.timeAdjustment >= 0 ? '+' : ''}${pred.timeAdjustment} min</div>
            </div>
            <div class="mod-item">
              <div class="mod-label">Community blend (${pred.freshReportsCount} fresh)</div>
              <div class="mod-val">${pred.communityAdjustment >= 0 ? '+' : ''}${pred.communityAdjustment} min</div>
            </div>
            <div class="mod-item">
              <div class="mod-label">Custom thresholds</div>
              <div class="mod-val">≤${place.thresholds.low} / ≤${place.thresholds.moderate} / ≤${place.thresholds.high}m</div>
            </div>
          </div>
        `
        }
      </div>

      <div class="panel" style="padding:16px;">
        <div class="panel-header" style="margin-bottom:10px;">
          <div>
            <div class="panel-title">${UI.icon('spark')} Less Crowded Alternatives Nearby</div>
            <div class="panel-subtitle">Compare centres offering the same category & service right now</div>
          </div>
        </div>
        ${altsHtml}
      </div>
    `;
  }

  function renderPlannerTab(place, state) {
    const forecast = ENGINE.buildDayForecast(place, viewState.plannerDayIdx, viewState.modalServiceIdx, state.reports, state.modelConfig);
    const selIdx = viewState.plannerHourIdx !== null ? viewState.plannerHourIdx : forecast.slots.indexOf(forecast.bestSlot);
    const selSlot = forecast.slots[selIdx] || forecast.bestSlot;

    const dayPills = DAY_LABELS.map(
      (d, idx) => `<button class="service-pill ${idx === viewState.plannerDayIdx ? 'active' : ''}" data-day-idx="${idx}">${d}</button>`
    ).join('');

    return `
      <div class="badge badge-info" style="margin-bottom:14px;border-radius:10px;padding:8px 12px;width:100%;">
        ${UI.icon('calendar')} Historical prediction only — actual live crowd conditions may vary.
      </div>

      <div class="flex items-center justify-between flex-wrap gap-2" style="margin-bottom:12px;">
        <div class="service-pills">${dayPills}</div>
      </div>

      <div class="two-col-grid" style="margin-bottom:18px;">
        <div class="panel" style="padding:16px;">
          <div class="panel-header" style="margin-bottom:6px;">
            <div class="panel-title">Hourly Crowd Forecast · ${forecast.dayLabel}</div>
            <span class="text-xs text-muted">Click a bar to inspect</span>
          </div>
          ${UI.renderHourlyBarChart(forecast.slots, selIdx, 'planner-hour')}
        </div>

        <div class="flex-col gap-3">
          <div class="panel" style="padding:15px;background:var(--low-bg);border-color:var(--low-border);">
            <div class="text-xs font-bold" style="color:var(--low);text-transform:uppercase;">Best Time to Visit (${forecast.dayLabel})</div>
            <div style="font-size:1.55rem;font-weight:800;color:#065f46;margin:4px 0;">${forecast.bestSlot.label}</div>
            <div class="text-sm" style="color:#047857;">Predicted ~${forecast.bestSlot.waitMinutes} min (${forecast.bestSlot.crowd.label} crowd)</div>
          </div>

          <div class="panel" style="padding:15px;">
            <div class="text-xs font-bold text-muted" style="text-transform:uppercase;">Selected Window</div>
            <div class="flex items-center justify-between" style="margin:6px 0;">
              <span style="font-size:1.25rem;font-weight:800;">${selSlot.label}</span>
              ${UI.crowdBadge(selSlot.crowd)}
            </div>
            <div class="text-sm text-muted">Estimated wait: <strong>~${selSlot.waitMinutes} minutes</strong></div>
            <div class="text-xs text-muted" style="margin-top:8px;">Peak hour: <strong>${forecast.peakSlot.label}</strong> (~${forecast.peakSlot.waitMinutes} min)</div>
          </div>
        </div>
      </div>

      <div class="panel" style="padding:16px;">
        <div class="panel-header" style="margin-bottom:8px;">
          <div>
            <div class="panel-title">${UI.icon('chart')} Weekly Crowd Pattern</div>
            <div class="panel-subtitle">${UI.escapeHtml(place.historyNote || 'Typical weekday vs weekend wait duration.')}</div>
          </div>
        </div>
        ${UI.renderWeeklyTrendSVG(place.weeklyProfile, DAY_LABELS, '#0d9488')}
      </div>
    `;
  }

  function renderTokenTab(place, service, pred, state) {
    if (!place.digitalTokensEnabled) {
      return `
        <div class="empty-state">
          ${UI.icon('ticket')}
          <h3 style="color:var(--text);">Digital Tokens Not Enabled</h3>
          <p class="text-sm" style="max-width:440px;">
            WaitWise only enables digital token booking when an institution officially participates and accepts remote bookings.
            You can still use <strong>${UI.escapeHtml(place.name)}</strong>'s live crowd forecast and community reports to plan your walk-in visit!
          </p>
        </div>
      `;
    }

    const myTokensHere = state.tokens.filter(
      (t) => t.isMine && t.placeId === place.id && (t.status === 'waiting' || t.status === 'serving')
    );

    const activeTokensHtml = myTokensHere.length
      ? myTokensHere
          .map((tk) => {
            const s = place.services.find((x) => x.id === tk.serviceId) || service;
            const eta = ENGINE.predictTokenETA(place, s, tk, state.tokens, state.reports, state.modelConfig);
            const clockEta = tk.status === 'serving' ? 'Now' : UI.formatClockETA(eta.etaMinutes);
            const passCode = `WW-${place.id.toUpperCase().slice(0, 3)}-${tk.number}`;
            return `
              <div class="ticket-pass">
                <div class="ticket-pass-top ${tk.status === 'serving' ? 'serving' : ''}">
                  <div>
                    <div class="text-xs" style="opacity:0.85;letter-spacing:0.06em;text-transform:uppercase;font-weight:700;">WaitWise Digital Token Pass</div>
                    <div class="font-bold" style="font-size:1.05rem;">${UI.escapeHtml(place.name)} · ${UI.escapeHtml(s.name)}</div>
                  </div>
                  <span class="badge" style="background:rgba(255,255,255,0.2);color:#fff;border-color:rgba(255,255,255,0.35);">
                    ${tk.status === 'serving' ? 'SERVING NOW' : eta.aheadCount <= 2 ? 'APPROACHING' : 'CONFIRMED'}
                  </span>
                </div>
                <div class="ticket-pass-body">
                  <div class="flex items-center gap-4">
                    <div>
                      <div class="text-xs text-muted font-semibold">TOKEN NO.</div>
                      <div class="ticket-big-num" style="color:var(--primary-hover);">#${tk.number}</div>
                    </div>
                    <div style="border-left:1px solid var(--border);padding-left:14px;">
                      <div class="text-xs text-muted">Holder: <strong style="color:var(--text);">${UI.escapeHtml(tk.holderName)}</strong></div>
                      <div class="text-xs text-muted" style="margin-top:3px;">Ahead: <strong style="color:var(--text);">${tk.status === 'serving' ? '0 (Your turn!)' : `${eta.aheadCount} people`}</strong></div>
                      <div class="text-xs text-muted" style="margin-top:3px;">Est. turn: <strong style="color:var(--text);">${clockEta} ${tk.status === 'serving' ? '' : `(~${eta.etaMinutes ?? '--'}m)`}</strong></div>
                    </div>
                  </div>
                  ${UI.renderTokenQR(passCode)}
                </div>
                <div class="ticket-pass-divider"></div>
                <div class="ticket-pass-foot">
                  <span class="text-xs text-muted">Pass ID: <code>${UI.escapeHtml(passCode)}</code></span>
                  <div class="flex gap-2">
                    <button type="button" class="btn btn-secondary btn-xs" data-copy-pass="${UI.escapeHtml(`WaitWise Token #${tk.number} | ${place.name} (${s.name}) | Est. turn ${clockEta} | ID: ${passCode}`)}">${UI.icon('copy')} Copy Pass</button>
                    <button type="button" class="btn btn-secondary btn-xs" data-print-pass="1">${UI.icon('printer')} Print</button>
                    <button type="button" class="btn btn-danger btn-xs" data-cancel-token="${tk.id}">Cancel</button>
                  </div>
                </div>
              </div>
            `;
          })
          .join('')
      : '';

    return `
      ${activeTokensHtml ? `<div style="margin-bottom:18px;"><div class="form-label" style="margin-bottom:8px;">Your Active Token(s)</div>${activeTokensHtml}</div>` : ''}

      <div class="two-col-grid">
        <div class="panel" style="padding:18px;">
          <h3 class="panel-title" style="margin-bottom:4px;">${UI.icon('ticket')} Request a Digital Token</h3>
          <p class="text-xs text-muted" style="margin-bottom:14px;">
            Next available token for <strong>${UI.escapeHtml(service.name)}</strong> is <strong>#${service.nextToken}</strong>.
          </p>
          <form id="form-book-token" class="flex-col gap-3">
            <div class="form-group">
              <label class="form-label">Visitor Name</label>
              <input class="form-input" name="holderName" placeholder="e.g. Aman Pratap" required />
            </div>
            <div class="form-group">
              <label class="form-label">Mobile Number (optional for alerts)</label>
              <input class="form-input" name="phone" placeholder="+91 98XXX XXXXX" />
            </div>
            <button class="btn btn-primary w-full" type="submit" ${pred.paused ? 'disabled' : ''}>
              ${UI.icon('ticket')} Confirm Token #${service.nextToken} (~${pred.paused ? 'Paused' : pred.waitMinutes + ' min'})
            </button>
          </form>
        </div>

        <div class="panel" style="padding:18px;background:var(--bg);">
          <div class="font-bold text-sm" style="margin-bottom:10px;">Live Queue Snapshot</div>
          <div class="flex-col gap-2 text-sm">
            <div class="flex justify-between"><span class="text-muted">Currently serving</span><strong>#${service.currentToken}</strong></div>
            <div class="flex justify-between"><span class="text-muted">Next issued token</span><strong>#${service.nextToken}</strong></div>
            <div class="flex justify-between"><span class="text-muted">People waiting</span><strong>${service.peopleWaiting}</strong></div>
            <div class="flex justify-between"><span class="text-muted">Active counters</span><strong>${service.activeCounters}/${service.totalCounters}</strong></div>
          </div>
          <p class="text-xs text-muted" style="margin-top:14px;line-height:1.5;">
            Tip: After booking, switch to the <strong>Institution Dashboard</strong> (or open it in a second tab!) and press <em>Complete & Call Next</em> to watch your token progress live with turn alerts.
          </p>
        </div>
      </div>
    `;
  }

  function renderReportTab(place, service, state) {
    const placeReports = state.reports.filter((r) => r.placeId === place.id).slice(0, 8);
    const hasTokenHere = state.tokens.some((t) => t.isMine && t.placeId === place.id);
    const expiryMs = (state.modelConfig.reportExpiryMinutes || 45) * 60 * 1000;

    return `
      <div class="two-col-grid">
        <div class="panel" style="padding:18px;">
          <div class="flex items-center justify-between" style="margin-bottom:8px;">
            <h3 class="panel-title">${UI.icon('users')} Share Live Crowd Update</h3>
            ${hasTokenHere ? `<span class="badge badge-low">${UI.icon('shield')} Verified Visitor</span>` : `<span class="badge badge-neutral">Community</span>`}
          </div>
          <p class="text-xs text-muted" style="margin-bottom:14px;">
            Reports expire automatically after <strong>${state.modelConfig.reportExpiryMinutes} min</strong>. Duplicate submissions within ${state.modelConfig.duplicateCooldownMinutes} min are flagged to prevent spam.
          </p>
          <form id="form-submit-report" class="flex-col gap-3">
            <div class="crowd-choice-grid">
              <button type="button" class="crowd-choice low ${viewState.reportLevel === 'low' ? 'selected' : ''}" data-rep-lvl="low">Low crowd</button>
              <button type="button" class="crowd-choice moderate ${viewState.reportLevel === 'moderate' ? 'selected' : ''}" data-rep-lvl="moderate">Moderate</button>
              <button type="button" class="crowd-choice heavy ${viewState.reportLevel === 'heavy' ? 'selected' : ''}" data-rep-lvl="heavy">Heavy crowd</button>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Approx. Wait Seen (min)</label>
                <input class="form-input" type="number" name="observedWait" min="1" max="240" value="${viewState.reportLevel === 'low' ? 10 : viewState.reportLevel === 'moderate' ? 25 : 65}" required/>
              </div>
              <div class="form-group">
                <label class="form-label">Your Name</label>
                <input class="form-input" name="reporterName" value="Demo Visitor"/>
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">Short Note (optional)</label>
              <input class="form-input" name="note" placeholder="e.g. 2 counters open, moving quickly..."/>
            </div>
            <button class="btn btn-primary w-full" type="submit">Submit Crowd Report</button>
          </form>
        </div>

        <div class="panel" style="padding:18px;">
          <h3 class="panel-title" style="margin-bottom:10px;">Recent Reports (${placeReports.length})</h3>
          ${
            placeReports.length === 0
              ? `<p class="text-sm text-muted">No reports yet. Be the first visitor to help others!</p>`
              : placeReports
                  .map((r) => {
                    const expired = (Date.now() - r.createdAt) > expiryMs;
                    return `
                    <div style="padding:10px 0;border-bottom:1px solid var(--border);">
                      <div class="flex items-center justify-between gap-2 flex-wrap">
                        <div class="flex items-center gap-2">
                          <span class="badge badge-${r.level === 'heavy' ? 'very-high' : r.level}">${r.level}</span>
                          <strong class="text-sm">~${r.observedWait} min</strong>
                          ${r.verifiedVisitor ? `<span class="badge badge-info">Verified</span>` : ''}
                          ${r.duplicateFlag ? `<span class="badge badge-high">Duplicate</span>` : ''}
                          ${expired ? `<span class="badge badge-neutral">Expired</span>` : ''}
                        </div>
                        <span class="text-xs text-muted">${UI.timeAgo(r.createdAt)}</span>
                      </div>
                      ${r.note ? `<p class="text-xs text-muted" style="margin-top:4px;">"${UI.escapeHtml(r.note)}"</p>` : ''}
                      <div class="text-xs text-muted" style="margin-top:2px;">by ${UI.escapeHtml(r.reporterName)} · Status: <strong>${r.status}</strong></div>
                    </div>`;
                  })
                  .join('')
          }
        </div>
      </div>
    `;
  }

  function renderInfoTab(place) {
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.name + ' ' + place.address)}`;
    const facilitiesHtml = (place.facilities || [])
      .map((f) => `<span class="facility-chip">${UI.escapeHtml(f)}</span>`)
      .join('');
    return `
      <div class="two-col-grid">
        <div class="panel" style="padding:18px;">
          <div class="flex items-center justify-between gap-2" style="margin-bottom:12px;">
            <h3 class="panel-title">Centre Details</h3>
            <div class="flex gap-2">
              <button type="button" class="btn btn-secondary btn-xs" data-share-place="${UI.escapeHtml(place.name + ' – ' + place.address)}">${UI.icon('share')} Share</button>
              <a class="btn btn-soft btn-xs" href="${mapsUrl}" target="_blank" rel="noopener noreferrer">${UI.icon('navigation')} Directions</a>
            </div>
          </div>
          <div class="flex-col gap-3 text-sm">
            <div><span class="text-muted text-xs font-semibold">ADDRESS</span><div>${UI.escapeHtml(place.address)}</div></div>
            <div><span class="text-muted text-xs font-semibold">OPERATING HOURS</span><div>${UI.escapeHtml(place.openHours)}</div></div>
            <div><span class="text-muted text-xs font-semibold">CONTACT</span><div>${UI.escapeHtml(place.phone)}</div></div>
            <div>
              <span class="text-muted text-xs font-semibold">FACILITIES & ACCESS</span>
              <div class="facilities-row" style="margin-top:6px;">${facilitiesHtml || '<span class="text-xs text-muted">Standard service counter</span>'}</div>
            </div>
            <div>
              <span class="text-muted text-xs font-semibold">CUSTOM CROWD THRESHOLDS</span>
              <div class="flex gap-2 flex-wrap" style="margin-top:4px;">
                <span class="badge badge-low">Low ≤ ${place.thresholds.low}m</span>
                <span class="badge badge-moderate">Mod ≤ ${place.thresholds.moderate}m</span>
                <span class="badge badge-high">High ≤ ${place.thresholds.high}m</span>
                <span class="badge badge-very-high">Very high &gt; ${place.thresholds.high}m</span>
              </div>
            </div>
          </div>
        </div>

        <div class="panel" style="padding:18px;">
          <h3 class="panel-title" style="margin-bottom:4px;">${UI.icon('flag')} Report Discrepancy / Complaint</h3>
          <p class="text-xs text-muted" style="margin-bottom:12px;">Sent directly to the WaitWise Admin Moderation queue.</p>
          <form id="form-submit-complaint" class="flex-col gap-3">
            <div class="form-group">
              <label class="form-label">Issue Type</label>
              <select class="form-select" name="category">
                <option>Outdated Queue Info</option>
                <option>Long Wait / Counter Closed</option>
                <option>Digital Token Issue</option>
                <option>Wrong Timings / Details</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Your Name</label>
              <input class="form-input" name="reporterName" value="Demo Visitor" required/>
            </div>
            <div class="form-group">
              <label class="form-label">Description</label>
              <textarea class="form-textarea" name="description" placeholder="Tell us what differed from the live estimate..." required></textarea>
            </div>
            <button class="btn btn-danger w-full" type="submit">Submit Complaint to Admin</button>
          </form>
        </div>
      </div>
    `;
  }

  function bindModalEvents(bodyEl, headerEl, place, service, state) {
    const closeBtn = headerEl.querySelector('#ww-modal-close');
    if (closeBtn) closeBtn.addEventListener('click', closeModal);

    bodyEl.querySelectorAll('[data-svc-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        viewState.modalServiceIdx = Number(btn.getAttribute('data-svc-idx'));
        renderPlaceModal(STORE.getState());
      });
    });

    bodyEl.querySelectorAll('[data-mtab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        viewState.modalTab = btn.getAttribute('data-mtab');
        renderPlaceModal(STORE.getState());
      });
    });

    bodyEl.querySelectorAll('[data-switch-place]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openPlaceModal(btn.getAttribute('data-switch-place'), 'live');
      });
    });

    bodyEl.querySelectorAll('[data-day-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        viewState.plannerDayIdx = Number(btn.getAttribute('data-day-idx'));
        viewState.plannerHourIdx = null;
        renderPlaceModal(STORE.getState());
      });
    });

    bodyEl.querySelectorAll('[data-planner-hour]').forEach((col) => {
      col.addEventListener('click', () => {
        viewState.plannerHourIdx = Number(col.getAttribute('data-planner-hour'));
        renderPlaceModal(STORE.getState());
      });
    });

    const tokenForm = bodyEl.querySelector('#form-book-token');
    if (tokenForm) {
      tokenForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(tokenForm);
        STORE.bookToken(place.id, service.id, fd.get('holderName'), fd.get('phone'), true);
      });
    }

    bodyEl.querySelectorAll('[data-cancel-token]').forEach((btn) => {
      btn.addEventListener('click', () => STORE.cancelToken(btn.getAttribute('data-cancel-token')));
    });

    bodyEl.querySelectorAll('[data-copy-pass]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const text = btn.getAttribute('data-copy-pass');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(() => window.WAITWISE_APP.showToast('Token pass copied to clipboard!', 'success'));
        } else {
          window.WAITWISE_APP.showToast('Token details ready to share: ' + text, 'info');
        }
      });
    });

    bodyEl.querySelectorAll('[data-print-pass]').forEach((btn) => {
      btn.addEventListener('click', () => window.print());
    });

    bodyEl.querySelectorAll('[data-share-place]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const text = 'Check live wait time on WaitWise: ' + btn.getAttribute('data-share-place');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(() => window.WAITWISE_APP.showToast('Centre link info copied!', 'success'));
        } else {
          window.WAITWISE_APP.showToast('Ready to share: ' + btn.getAttribute('data-share-place'), 'info');
        }
      });
    });

    bodyEl.querySelectorAll('[data-rep-lvl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        viewState.reportLevel = btn.getAttribute('data-rep-lvl');
        renderPlaceModal(STORE.getState());
      });
    });

    const reportForm = bodyEl.querySelector('#form-submit-report');
    if (reportForm) {
      reportForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(reportForm);
        STORE.submitReport({
          placeId: place.id,
          serviceId: service.id,
          level: viewState.reportLevel,
          observedWait: fd.get('observedWait'),
          note: fd.get('note'),
          reporterName: fd.get('reporterName')
        });
      });
    }

    const complaintForm = bodyEl.querySelector('#form-submit-complaint');
    if (complaintForm) {
      complaintForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(complaintForm);
        STORE.submitComplaint({
          placeId: place.id,
          reporterName: fd.get('reporterName'),
          category: fd.get('category'),
          description: fd.get('description')
        });
        viewState.modalTab = 'live';
        renderPlaceModal(STORE.getState());
      });
    }
  }

  function openCompareModal(state) {
    const comparePlaces = (state.compareIds || []).map((id) => state.places.find((p) => p.id === id)).filter(Boolean);
    if (comparePlaces.length < 2) return;
    const backdrop = document.getElementById('ww-modal-backdrop');
    const dialog = document.getElementById('ww-modal-dialog');
    const header = document.getElementById('ww-modal-header');
    const body = document.getElementById('ww-modal-body');

    viewState.modalPlaceId = null;
    dialog.className = 'modal-dialog';

    const items = comparePlaces.map((p) => {
      const { service, prediction } = ENGINE.predictPrimary(p, state.reports, state.modelConfig);
      const travel = p.travelMinutes || Math.max(4, Math.round(p.distanceKm * 3.4 + 2));
      const total = prediction.paused ? 999 : travel + prediction.waitMinutes;
      const forecast = ENGINE.buildDayForecast(p, (new Date().getDay() + 6) % 7, 0, state.reports, state.modelConfig);
      return { place: p, service, prediction, travel, total, bestSlot: forecast.bestSlot };
    });

    const winner = items.reduce((b, c) => (c.total < b.total ? c : b));

    header.innerHTML = `
      <div>
        <h2 style="font-size:1.25rem;font-weight:800;">Side-by-Side Comparison</h2>
        <p class="text-xs text-muted" style="margin-top:2px;">Fastest total trip right now: <strong style="color:var(--low);">${UI.escapeHtml(winner.place.name)}</strong> (~${winner.total === 999 ? 'Paused' : winner.total + ' min total'})</p>
      </div>
      <button class="modal-close" id="cmp-close">${UI.icon('x')}</button>
    `;

    const row = (label, fn) => `
      <tr>
        <td class="font-semibold text-muted" style="white-space:nowrap;">${label}</td>
        ${items.map((it) => `<td>${fn(it)}</td>`).join('')}
      </tr>
    `;

    body.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Metric</th>
              ${items
                .map(
                  (it) => `
                <th>
                  <div class="font-bold" style="color:var(--text);text-transform:none;font-size:0.9rem;">${UI.escapeHtml(it.place.name)}</div>
                  <div class="text-xs text-muted" style="text-transform:none;">${UI.escapeHtml(it.place.area)} ${it.place.id === winner.place.id ? '<span class="badge badge-low" style="margin-left:4px;">Fastest</span>' : ''}</div>
                </th>
              `
                )
                .join('')}
            </tr>
          </thead>
          <tbody>
            ${row('Crowd Status', (it) => UI.crowdBadge(it.prediction.crowd))}
            ${row('Estimated Wait', (it) => it.prediction.paused ? 'Paused' : `<strong>~${it.prediction.waitMinutes} min</strong>`)}
            ${row('Travel Time', (it) => `${it.place.distanceKm} km (~${it.travel} min)`)}
            ${row('Total Trip Time', (it) => it.prediction.paused ? '—' : `<strong style="color:var(--primary-hover);">~${it.total} min</strong>`)}
            ${row('Queue / Counters', (it) => `${it.service.peopleWaiting} waiting · ${it.service.activeCounters}/${it.service.totalCounters} open`)}
            ${row('Digital Tokens', (it) => it.place.digitalTokensEnabled ? '<span class="badge badge-info">Enabled</span>' : '<span class="badge badge-neutral">Walk-in only</span>')}
            ${row('Rating', (it) => `<span class="rating-chip">${UI.icon('star')} ${it.place.rating || 4.4} (${it.place.reviews || 120})</span>`)}
            ${row('Data Confidence', (it) => `${it.prediction.confidenceScore}% (${it.prediction.confidenceLabel})`)}
            ${row('Best Hour Today', (it) => `<strong>${it.bestSlot.label}</strong> (~${it.bestSlot.waitMinutes}m)`)}
            ${row('Action', (it) => `<button class="btn btn-primary btn-xs" data-cmp-open="${it.place.id}">View & Book</button>`)}
          </tbody>
        </table>
      </div>
    `;

    backdrop.classList.add('open');
    const closeBtn = header.querySelector('#cmp-close');
    if (closeBtn) closeBtn.addEventListener('click', () => backdrop.classList.remove('open'));
    body.querySelectorAll('[data-cmp-open]').forEach((btn) => {
      btn.addEventListener('click', () => openPlaceModal(btn.getAttribute('data-cmp-open'), 'live'));
    });
  }

  window.WAITWISE_VISITOR = {
    render: renderVisitorView,
    openPlaceModal,
    openCompareModal,
    closeModal,
    getOpenPlaceId: () => viewState.modalPlaceId
  };
})();
