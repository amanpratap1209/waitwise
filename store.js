/* ==========================================================================
   WaitWise – Store / Simulated Backend API & Real-Time Cross-Tab Sync
   Uses localStorage for persistence + BroadcastChannel / storage events
   to deliver instant WebSocket-like live updates across open browser tabs.
   ========================================================================== */

(function () {
  const STORAGE_KEY = 'waitwise_state_v2';
  const CHANNEL_NAME = 'waitwise_live_sync';

  let state = loadState();
  let listeners = [];
  let channel = null;

  try {
    if ('BroadcastChannel' in window) {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = (event) => {
        if (event.data && event.data.type === 'STATE_UPDATED') {
          state = loadState();
          notifyListeners(event.data.meta || { external: true });
        }
      };
    }
  } catch (e) {
    // Graceful fallback to storage event only
  }

  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY && e.newValue) {
      try {
        state = JSON.parse(e.newValue);
        notifyListeners({ external: true });
      } catch (err) {
        // Ignore corrupt external write
      }
    }
  });

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.places) && parsed.places.length > 0 && parsed.version >= 2) {
          if (!Array.isArray(parsed.savedPlaceIds)) parsed.savedPlaceIds = [];
          if (!Array.isArray(parsed.compareIds)) parsed.compareIds = [];
          return parsed;
        }
      }
    } catch (e) {
      // Fall through to seed
    }
    const seed = window.WAITWISE_DATA.createSeedState();
    saveRaw(seed);
    return seed;
  }

  function saveRaw(nextState) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch (e) {
      // Storage quota fallback
    }
  }

  function persist(meta) {
    saveRaw(state);
    if (channel) {
      try {
        channel.postMessage({ type: 'STATE_UPDATED', meta: { ...(meta || {}), external: true } });
      } catch (e) {}
    }
    notifyListeners(meta || {});
  }

  function notifyListeners(meta) {
    listeners.forEach((fn) => {
      try {
        fn(state, meta || {});
      } catch (err) {
        console.error('Store listener error:', err);
      }
    });
  }

  function uid(prefix) {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  }

  function pushActivity(kind, text) {
    state.activityLog.unshift({
      id: uid('act'),
      kind,
      text,
      time: Date.now()
    });
    if (state.activityLog.length > 60) state.activityLog = state.activityLog.slice(0, 60);
  }

  function pushNotification({ type, title, message, placeId }) {
    state.notifications.unshift({
      id: uid('ntf'),
      type: type || 'info',
      title,
      message,
      placeId: placeId || null,
      read: false,
      createdAt: Date.now()
    });
    if (state.notifications.length > 35) state.notifications = state.notifications.slice(0, 35);
  }

  function checkMyTokenNotifications(place, service) {
    const myActiveTokens = state.tokens.filter(
      (t) => t.isMine && t.placeId === place.id && t.serviceId === service.id && (t.status === 'waiting' || t.status === 'serving')
    );
    myActiveTokens.forEach((tk) => {
      const eta = window.WAITWISE_ENGINE.predictTokenETA(place, service, tk, state.tokens, state.reports, state.modelConfig);
      if (tk.status === 'serving' && !tk.notifiedServing) {
        tk.notifiedServing = true;
        pushNotification({
          type: 'token',
          title: `Token #${tk.number} is being served!`,
          message: `Please proceed to the ${service.name} counter at ${place.name}.`,
          placeId: place.id
        });
      } else if (eta.aheadCount <= 2 && tk.status === 'waiting' && !tk.notifiedApproaching) {
        tk.notifiedApproaching = true;
        pushNotification({
          type: 'token',
          title: `Your turn is approaching (#${tk.number})`,
          message: `${eta.aheadCount} ${eta.aheadCount === 1 ? 'person' : 'people'} ahead at ${place.name} (${service.name}).`,
          placeId: place.id
        });
      }
    });
  }

  // ---------------- Public Store API ----------------
  const API = {
    getState: () => state,

    subscribe(fn) {
      listeners.push(fn);
      return () => {
        listeners = listeners.filter((x) => x !== fn);
      };
    },

    resetDemoData() {
      state = window.WAITWISE_DATA.createSeedState();
      persist({ kind: 'reset', toast: { type: 'info', text: 'Demo data restored to default snapshot.' } });
    },

    setCity(cityId) {
      state.selectedCity = cityId;
      persist({ kind: 'city' });
    },

    getPlace(placeId) {
      return state.places.find((p) => p.id === placeId) || null;
    },

    getVerifiedPlaces(cityId) {
      return state.places.filter((p) =>
        p.verificationStatus === 'verified' && (!cityId || p.city === cityId)
      );
    },

    getMyActiveTokens() {
      return state.tokens.filter((t) => t.isMine && (t.status === 'waiting' || t.status === 'serving'));
    },

    // ---------- Institution Queue Management ----------
    updateServiceQueue(placeId, serviceId, patch, sourceLabel) {
      const place = state.places.find((p) => p.id === placeId);
      if (!place) return { ok: false, error: 'Place not found' };
      const service = place.services.find((s) => s.id === serviceId);
      if (!service) return { ok: false, error: 'Service not found' };

      const prevPred = window.WAITWISE_ENGINE.predictServiceWait(place, service, state.reports, state.modelConfig);

      if (typeof patch.peopleWaiting === 'number') service.peopleWaiting = Math.max(0, Math.round(patch.peopleWaiting));
      if (typeof patch.activeCounters === 'number') {
        service.activeCounters = Math.max(0, Math.min(service.totalCounters, Math.round(patch.activeCounters)));
      }
      if (typeof patch.totalCounters === 'number') {
        service.totalCounters = Math.max(1, Math.round(patch.totalCounters));
        if (service.activeCounters > service.totalCounters) service.activeCounters = service.totalCounters;
      }
      if (typeof patch.avgServiceTime === 'number') service.avgServiceTime = Math.max(1, Math.round(patch.avgServiceTime * 2) / 2);
      if (typeof patch.arrivalRate === 'number') service.arrivalRate = Math.max(0.5, Math.min(2.2, Number(patch.arrivalRate.toFixed(2))));

      place.sourceType = place.digitalTokensEnabled && sourceLabel === 'token' ? 'token' : 'institution';
      place.lastUpdated = Date.now();

      const nextPred = window.WAITWISE_ENGINE.predictServiceWait(place, service, state.reports, state.modelConfig);

      pushActivity(
        'institution',
        `${place.name} (${service.name}) updated: ${service.peopleWaiting} waiting, ${service.activeCounters}/${service.totalCounters} counters (${nextPred.paused ? 'Paused' : '~' + nextPred.waitMinutes + ' min'}).`
      );

      // Alert if wait jumped significantly
      if (prevPred.waitMinutes !== null && nextPred.waitMinutes !== null && nextPred.waitMinutes - prevPred.waitMinutes >= 15) {
        pushNotification({
          type: 'alert',
          title: `Queue surge at ${place.name}`,
          message: `${service.name} wait increased from ~${prevPred.waitMinutes}m to ~${nextPred.waitMinutes}m.`,
          placeId: place.id
        });
      }

      checkMyTokenNotifications(place, service);

      persist({
        kind: 'queue_update',
        placeId: place.id,
        toast: sourceLabel === 'sim' ? null : {
          type: 'success',
          text: `${place.name} (${service.name}) live queue published (~${nextPred.paused ? 'Paused' : nextPred.waitMinutes + ' min'}).`
        }
      });
      return { ok: true, prediction: nextPred };
    },

    updatePlaceSettings(placeId, patch) {
      const place = state.places.find((p) => p.id === placeId);
      if (!place) return { ok: false };

      if (typeof patch.paused === 'boolean') place.paused = patch.paused;
      if (typeof patch.pauseReason === 'string') place.pauseReason = patch.pauseReason;
      if (typeof patch.digitalTokensEnabled === 'boolean') place.digitalTokensEnabled = patch.digitalTokensEnabled;
      if (patch.thresholds) {
        const low = Math.max(5, Number(patch.thresholds.low) || 15);
        const moderate = Math.max(low + 5, Number(patch.thresholds.moderate) || 30);
        const high = Math.max(moderate + 10, Number(patch.thresholds.high) || 60);
        place.thresholds = { low, moderate, high };
      }
      place.lastUpdated = Date.now();
      pushActivity('institution', `${place.name} updated operational settings${place.paused ? ' (Queue paused)' : ''}.`);
      persist({ kind: 'place_settings', placeId: place.id, toast: { type: 'success', text: `Settings saved for ${place.name}.` } });
      return { ok: true };
    },

    // ---------- Register New Institution (Staff instant-live OR Admin Pending Queue) ----------
    registerInstitution(data) {
      const id = uid('inst');
      const autoVerify = Boolean(data.autoVerify);
      const totalC = Math.max(1, Number(data.totalCounters) || 2);
      const activeC = Math.max(1, Math.min(totalC, Number(data.activeCounters) || totalC));
      const initQ = Math.max(0, Number(data.initialQueue) || 0);
      const avgTime = Math.max(1, Number(data.avgServiceTime) || 5);

      // Allow single service OR comma-separated services (e.g. "Registration, OPD, Pharmacy")
      const rawServiceNames = String(data.serviceName || 'Registration')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const serviceNames = rawServiceNames.length ? rawServiceNames : ['Registration'];

      const services = serviceNames.map((svcName, idx) => {
        const qCount = idx === 0 ? initQ : 0;
        const slug = svcName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `svc-${idx + 1}`;
        return {
          id: `${slug}-${idx + 1}`,
          name: svcName,
          peopleWaiting: qCount,
          activeCounters: activeC,
          totalCounters: totalC,
          avgServiceTime: avgTime,
          currentToken: 1,
          nextToken: qCount + 2,
          arrivalRate: 1.0,
          dailyServed: 0
        };
      });

      const newPlace = {
        id,
        name: data.name.trim(),
        city: data.city,
        area: data.area.trim(),
        address: (data.address || '').trim() || `${data.area.trim()}, ${data.city}`,
        category: data.category || 'hospital',
        distanceKm: Number((1.2 + Math.random() * 4.5).toFixed(1)),
        mapX: 28 + Math.round(Math.random() * 48),
        mapY: 22 + Math.round(Math.random() * 48),
        rating: 4.5,
        reviews: 1,
        openHour: 9,
        closeHour: 18,
        facilities: ['New Partner', 'AC Waiting Hall'],
        travelMinutes: Math.max(5, Math.round(3.4 * 2.5 + 2)),
        verified: autoVerify,
        verificationStatus: autoVerify ? 'verified' : 'pending',
        digitalTokensEnabled: Boolean(data.digitalTokensEnabled),
        openHours: (data.openHours || '').trim() || '9:00 AM – 6:00 PM',
        phone: (data.phone || '').trim() || '+91 522 000 0000',
        sourceType: 'institution',
        paused: false,
        pauseReason: '',
        thresholds: { low: 15, moderate: 30, high: 60 },
        lastUpdated: Date.now(),
        submittedBy: (data.ownerName || '').trim() || 'Staff Representative',
        submittedAt: Date.now(),
        services,
        hourlyBase: 22,
        hourlyProfile: [20, 26, 30, 24, 14, 14, 18, 22, 24, 20, 14, 10],
        weeklyProfile: [28, 22, 20, 24, 25, 29, 14],
        totalVisitsToday: 0,
        historyNote: autoVerify
          ? 'Added directly by Staff — live for visitors.'
          : 'Newly onboarded institution pending Admin verification.'
      };
      state.places.unshift(newPlace);
      pushActivity(
        autoVerify ? 'institution' : 'admin',
        autoVerify
          ? `Staff created ${newPlace.name} (${newPlace.area}) — now live for visitors.`
          : `New institution registration: ${newPlace.name} (${newPlace.area}) awaiting verification.`
      );
      pushNotification({
        type: 'info',
        title: autoVerify ? 'New institute live!' : 'Verification request submitted',
        message: autoVerify
          ? `${newPlace.name} in ${newPlace.area} is now available for visitors.`
          : `${newPlace.name} is now in the Admin Verification Queue.`,
        placeId: id
      });
      persist({
        kind: 'register_institution',
        placeId: id,
        toast: {
          type: 'success',
          text: autoVerify
            ? `${newPlace.name} (${newPlace.area}) created & visible to visitors!`
            : `${newPlace.name} submitted! Switch to Admin tab to verify.`
        }
      });
      return { ok: true, place: newPlace };
    },

    // ---------- Digital Token Booking & State Machine ----------
    bookToken(placeId, serviceId, holderName, phone, isMine = true, note = '') {
      const place = state.places.find((p) => p.id === placeId);
      if (!place) return { ok: false, error: 'Place not found.' };
      if (!place.digitalTokensEnabled) {
        return { ok: false, error: 'Digital tokens are not enabled by this institution.' };
      }
      if (place.paused) {
        return { ok: false, error: 'Queue is temporarily paused. Please try again shortly.' };
      }
      const service = place.services.find((s) => s.id === serviceId);
      if (!service) return { ok: false, error: 'Service not found.' };

      const number = service.nextToken || (service.currentToken + service.peopleWaiting + 1);
      service.nextToken = number + 1;
      service.peopleWaiting = Math.max(0, service.peopleWaiting + 1);
      place.lastUpdated = Date.now();

      const token = {
        id: uid('tk'),
        number,
        placeId,
        serviceId,
        holderName: (holderName || '').trim() || (isMine ? 'You (Visitor)' : 'Walk-in Visitor'),
        phone: (phone || '').trim(),
        note: (note || '').trim(),
        status: 'waiting',
        isMine,
        createdAt: Date.now()
      };
      state.tokens.push(token);

      const eta = window.WAITWISE_ENGINE.predictTokenETA(place, service, token, state.tokens, state.reports, state.modelConfig);

      pushActivity('token', `Token #${number} issued for ${place.name} – ${service.name} (${token.holderName}).`);
      if (isMine) {
        pushNotification({
          type: 'token',
          title: `Token #${number} confirmed!`,
          message: `${place.name} (${service.name}) · ~${eta.etaMinutes} min estimated wait.`,
          placeId
        });
      }

      persist({
        kind: 'token_booked',
        placeId,
        toast: { type: 'success', text: `Token #${number} booked at ${place.name}!` }
      });
      return { ok: true, token, eta };
    },

    cancelToken(tokenId) {
      const tk = state.tokens.find((t) => t.id === tokenId);
      if (!tk || tk.status === 'completed' || tk.status === 'cancelled') return { ok: false };
      tk.status = 'cancelled';
      const place = state.places.find((p) => p.id === tk.placeId);
      const service = place && place.services.find((s) => s.id === tk.serviceId);
      if (place && service && service.peopleWaiting > 0) {
        service.peopleWaiting -= 1;
        place.lastUpdated = Date.now();
        checkMyTokenNotifications(place, service);
      }
      pushActivity('token', `Token #${tk.number} cancelled at ${place ? place.name : tk.placeId}.`);
      persist({ kind: 'token_cancelled', placeId: tk.placeId, toast: { type: 'info', text: `Token #${tk.number} cancelled.` } });
      return { ok: true };
    },

    completeCurrentAndAdvance(placeId, serviceId) {
      const place = state.places.find((p) => p.id === placeId);
      if (!place) return { ok: false };
      const service = place.services.find((s) => s.id === serviceId);
      if (!service) return { ok: false };

      const servingToken = state.tokens.find(
        (t) => t.placeId === placeId && t.serviceId === serviceId && t.status === 'serving'
      );
      if (servingToken) {
        servingToken.status = 'completed';
        servingToken.completedAt = Date.now();
      }

      const nextWaiting = state.tokens
        .filter((t) => t.placeId === placeId && t.serviceId === serviceId && t.status === 'waiting')
        .sort((a, b) => a.number - b.number)[0];

      if (nextWaiting) {
        nextWaiting.status = 'serving';
        service.currentToken = nextWaiting.number;
      } else {
        service.currentToken += 1;
      }

      service.peopleWaiting = Math.max(0, service.peopleWaiting - 1);
      service.dailyServed = (service.dailyServed || 0) + 1;
      place.totalVisitsToday = (place.totalVisitsToday || 0) + 1;
      place.sourceType = 'token';
      place.lastUpdated = Date.now();

      checkMyTokenNotifications(place, service);

      pushActivity(
        'token',
        `${place.name} (${service.name}) completed token${servingToken ? ' #' + servingToken.number : ''} → now serving #${service.currentToken}.`
      );
      persist({
        kind: 'token_advanced',
        placeId,
        toast: { type: 'success', text: `Now serving Token #${service.currentToken} (${service.peopleWaiting} left).` }
      });
      return { ok: true, currentToken: service.currentToken };
    },

    skipToken(tokenId) {
      const tk = state.tokens.find((t) => t.id === tokenId);
      if (!tk) return { ok: false };
      const wasServing = tk.status === 'serving';
      tk.status = 'skipped';
      const place = state.places.find((p) => p.id === tk.placeId);
      const service = place && place.services.find((s) => s.id === tk.serviceId);
      if (place && service) {
        if (service.peopleWaiting > 0) service.peopleWaiting -= 1;
        if (wasServing) {
          const next = state.tokens
            .filter((t) => t.placeId === place.id && t.serviceId === service.id && t.status === 'waiting')
            .sort((a, b) => a.number - b.number)[0];
          if (next) {
            next.status = 'serving';
            service.currentToken = next.number;
          }
        }
        place.lastUpdated = Date.now();
        checkMyTokenNotifications(place, service);
      }
      pushActivity('token', `Token #${tk.number} marked skipped/no-show.`);
      persist({ kind: 'token_skipped', placeId: tk.placeId, toast: { type: 'warning', text: `Token #${tk.number} skipped.` } });
      return { ok: true };
    },

    // ---------- Community Reporting (Anti-Spam + Expiry + Verification) ----------
    submitReport({ placeId, serviceId, level, observedWait, note, reporterName }) {
      const place = state.places.find((p) => p.id === placeId);
      if (!place) return { ok: false, error: 'Place not found' };

      const cooldownMs = (state.modelConfig.duplicateCooldownMinutes || 15) * 60 * 1000;
      const now = Date.now();
      const recentDuplicate = state.reports.find(
        (r) =>
          r.placeId === placeId &&
          r.reporterId === state.visitorId &&
          (now - r.createdAt) < cooldownMs
      );

      // Automatically verify if visitor holds/completed a token at this venue
      const hasTokenHere = state.tokens.some((t) => t.isMine && t.placeId === placeId);

      const report = {
        id: uid('rep'),
        placeId,
        serviceId: serviceId || place.services[0].id,
        level,
        observedWait: Math.max(1, Math.min(240, Math.round(Number(observedWait) || 15))),
        note: (note || '').trim(),
        reporterName: (reporterName || '').trim() || 'Demo Visitor',
        reporterId: state.visitorId,
        verifiedVisitor: hasTokenHere,
        duplicateFlag: Boolean(recentDuplicate),
        status: recentDuplicate ? 'flagged' : hasTokenHere ? 'verified' : 'pending',
        createdAt: now
      };
      state.reports.unshift(report);

      if (recentDuplicate) {
        pushActivity('report', `Duplicate report flagged at ${place.name} (submitted within ${state.modelConfig.duplicateCooldownMinutes} min cooldown).`);
        persist({
          kind: 'report',
          placeId,
          toast: { type: 'warning', text: 'Duplicate report detected within cooldown — flagged for Admin review.' }
        });
        return { ok: true, report, duplicate: true };
      }

      pushActivity('report', `${report.verifiedVisitor ? 'Verified visitor' : 'Community'} reported ${level.toUpperCase()} crowd (~${report.observedWait}m) at ${place.name}.`);
      pushNotification({
        type: 'info',
        title: `Crowd report submitted`,
        message: `Thank you! Your report at ${place.name} (${report.observedWait} min) is now active for ${state.modelConfig.reportExpiryMinutes} min.`,
        placeId
      });

      persist({
        kind: 'report',
        placeId,
        toast: { type: 'success', text: report.verifiedVisitor ? 'Verified report submitted & weighted into prediction!' : 'Report submitted! Expires in ' + state.modelConfig.reportExpiryMinutes + ' min.' }
      });
      return { ok: true, report, duplicate: false };
    },

    moderateReport(reportId, status) {
      const r = state.reports.find((x) => x.id === reportId);
      if (!r) return { ok: false };
      r.status = status;
      if (status === 'verified') r.duplicateFlag = false;
      const place = state.places.find((p) => p.id === r.placeId);
      pushActivity('admin', `Report at ${place ? place.name : r.placeId} marked ${status}.`);
      if (r.reporterId === state.visitorId && status === 'verified') {
        pushNotification({
          type: 'info',
          title: 'Your crowd report was verified',
          message: `Admin verified your update at ${place ? place.name : 'the venue'}.`,
          placeId: r.placeId
        });
      }
      persist({ kind: 'report_mod', placeId: r.placeId, toast: { type: 'success', text: `Report marked as ${status}.` } });
      return { ok: true };
    },

    // ---------- Complaints ----------
    submitComplaint({ placeId, reporterName, category, description }) {
      const place = state.places.find((p) => p.id === placeId);
      const c = {
        id: uid('cmp'),
        placeId,
        reporterName: (reporterName || '').trim() || 'Anonymous Visitor',
        category: category || 'Queue Discrepancy',
        description: (description || '').trim(),
        status: 'open',
        adminNote: '',
        createdAt: Date.now()
      };
      state.complaints.unshift(c);
      pushActivity('admin', `New complaint filed against ${place ? place.name : placeId}: ${c.category}.`);
      persist({ kind: 'complaint', toast: { type: 'success', text: 'Complaint sent to Admin Moderation queue.' } });
      return { ok: true, complaint: c };
    },

    updateComplaint(complaintId, status, adminNote) {
      const c = state.complaints.find((x) => x.id === complaintId);
      if (!c) return { ok: false };
      c.status = status;
      if (typeof adminNote === 'string') c.adminNote = adminNote;
      pushActivity('admin', `Complaint #${c.id.slice(-4)} status changed to ${status.replace('_', ' ')}.`);
      persist({ kind: 'complaint_update', toast: { type: 'success', text: `Complaint updated to ${status.replace('_', ' ')}.` } });
      return { ok: true };
    },

    // ---------- Admin Institution Verification ----------
    setInstitutionVerification(placeId, status) {
      const p = state.places.find((x) => x.id === placeId);
      if (!p) return { ok: false };
      p.verificationStatus = status; // verified | pending | rejected
      p.verified = status === 'verified';
      pushActivity('admin', `Institution ${p.name} marked ${status.toUpperCase()} by Admin.`);
      if (status === 'verified') {
        pushNotification({
          type: 'info',
          title: 'New verified centre live!',
          message: `${p.name} (${p.area}) is now live in WaitWise visitor discovery.`,
          placeId: p.id
        });
      }
      persist({ kind: 'verification', toast: { type: 'success', text: `${p.name} marked as ${status}.` } });
      return { ok: true };
    },

    // ---------- Admin Prediction Model Tuning ----------
    updateModelConfig(patch) {
      state.modelConfig = { ...state.modelConfig, ...patch };
      pushActivity('admin', `Prediction engine parameters updated (Community weight: ${Math.round(state.modelConfig.communityWeight * 100)}%, Expiry: ${state.modelConfig.reportExpiryMinutes}m).`);
      persist({ kind: 'model_config', toast: { type: 'success', text: 'Prediction engine updated across all places.' } });
    },

    // ---------- Notifications ----------
    markNotificationRead(id) {
      const n = state.notifications.find((x) => x.id === id);
      if (n) {
        n.read = true;
        persist({ kind: 'notif' });
      }
    },

    markAllNotificationsRead() {
      state.notifications.forEach((n) => (n.read = true));
      persist({ kind: 'notif' });
    },

    // ---------- Auth / Account ----------
    signIn({ name, email, role }) {
      const cleanName = (name || '').trim() || 'Aman Pratap';
      const parts = cleanName.split(/\s+/).filter(Boolean);
      const initials = ((parts[0] ? parts[0][0] : 'W') + (parts[1] ? parts[1][0] : '')).toUpperCase();
      state.user = {
        name: cleanName,
        email: (email || '').trim() || 'visitor@waitwise.in',
        role: role || 'visitor',
        initials
      };
      pushActivity('info', `${cleanName} signed in as ${role || 'visitor'}.`);
      persist({ kind: 'auth', toast: { type: 'success', text: `Welcome, ${cleanName}!` } });
      return { ok: true, user: state.user };
    },

    signOut() {
      const prev = state.user ? state.user.name : 'User';
      state.user = null;
      persist({ kind: 'auth', toast: { type: 'info', text: `Signed out of ${prev}'s account.` } });
    },

    // ---------- Saved / Bookmarked Centres ----------
    toggleSavePlace(placeId) {
      if (!Array.isArray(state.savedPlaceIds)) state.savedPlaceIds = [];
      const exists = state.savedPlaceIds.includes(placeId);
      if (exists) {
        state.savedPlaceIds = state.savedPlaceIds.filter((id) => id !== placeId);
      } else {
        state.savedPlaceIds.push(placeId);
      }
      const p = state.places.find((x) => x.id === placeId);
      persist({
        kind: 'bookmark',
        toast: {
          type: exists ? 'info' : 'success',
          text: exists ? `Removed ${p ? p.name : 'centre'} from Saved.` : `Saved ${p ? p.name : 'centre'} for quick live tracking!`
        }
      });
      return !exists;
    },

    // ---------- Compare Centres (Up to 3 side-by-side) ----------
    toggleComparePlace(placeId) {
      if (!Array.isArray(state.compareIds)) state.compareIds = [];
      if (state.compareIds.includes(placeId)) {
        state.compareIds = state.compareIds.filter((id) => id !== placeId);
        persist({ kind: 'compare' });
        return { ok: true, added: false };
      }
      if (state.compareIds.length >= 3) {
        return { ok: false, error: 'You can compare up to 3 centres at once.' };
      }
      state.compareIds.push(placeId);
      persist({ kind: 'compare' });
      return { ok: true, added: true };
    },

    clearCompare() {
      state.compareIds = [];
      persist({ kind: 'compare' });
    },

    // ---------- Optional Gentle Live Simulator Step ----------
    simulateTick() {
      const cityPlaces = state.places.filter((p) => p.city === state.selectedCity && p.verificationStatus === 'verified' && !p.paused);
      if (!cityPlaces.length) return;
      const place = cityPlaces[Math.floor(Math.random() * cityPlaces.length)];
      const svc = place.services[0];
      if (!svc) return;

      const delta = Math.random() > 0.48 ? 1 : -1;
      const nextCount = Math.max(0, Math.min(48, svc.peopleWaiting + delta));
      if (nextCount === svc.peopleWaiting) return;

      if (delta < 0) {
        svc.currentToken += 1;
        svc.dailyServed = (svc.dailyServed || 0) + 1;
      }
      svc.peopleWaiting = nextCount;
      svc.arrivalRate = Number(Math.max(0.75, Math.min(1.65, svc.arrivalRate + (delta > 0 ? 0.05 : -0.05))).toFixed(2));
      place.lastUpdated = Date.now();
      checkMyTokenNotifications(place, svc);
      pushActivity('sim', `Live pulse: ${place.name} (${svc.name}) ${delta > 0 ? '+1 arrived' : '1 served'} → ${nextCount} waiting.`);
      persist({ kind: 'sim_tick', placeId: place.id });
    }
  };

  window.WAITWISE_STORE = API;
})();
