/* ==========================================================================
   WaitWise – Queue Prediction Engine (Standalone Module)
   Formula: Base Wait = (People Ahead × Avg Service Time) ÷ Active Counters
   Enhanced with: arrival-rate pressure, lunch/peak hour modifiers, fresh
   community report blending, staleness confidence scoring, custom thresholds,
   Smart Visit Planner, and Alternative Place Recommendation.
   ========================================================================== */

(function () {
  const { HOUR_LABELS, DAY_LABELS, DEFAULT_MODEL_CONFIG } = window.WAITWISE_DATA;

  function classifyCrowd(waitMinutes, thresholds) {
    const t = thresholds || { low: 15, moderate: 30, high: 60 };
    if (waitMinutes <= t.low) {
      return { key: 'low', label: 'Low', color: '#059669' };
    }
    if (waitMinutes <= t.moderate) {
      return { key: 'moderate', label: 'Moderate', color: '#d97706' };
    }
    if (waitMinutes <= t.high) {
      return { key: 'high', label: 'High', color: '#ea580c' };
    }
    return { key: 'very-high', label: 'Very high', color: '#dc2626' };
  }

  function getMinutesSince(timestamp) {
    if (!timestamp) return 999;
    return Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
  }

  function isLunchHour(hour24) {
    return hour24 === 13; // 1 PM – 2 PM
  }

  function isPeakHourForCategory(category, hour24) {
    if (category === 'restaurant') {
      return (hour24 >= 13 && hour24 <= 14) || (hour24 >= 19 && hour24 <= 21);
    }
    if (category === 'diagnostic') {
      return hour24 >= 8 && hour24 <= 10;
    }
    return hour24 >= 10 && hour24 <= 12;
  }

  /**
   * Computes a detailed prediction for a single service at a place.
   */
  function predictServiceWait(place, service, reports, modelConfig, options) {
    const cfg = { ...DEFAULT_MODEL_CONFIG, ...(modelConfig || {}) };
    const opts = options || {};
    const peopleAhead = typeof opts.peopleAheadOverride === 'number'
      ? Math.max(0, opts.peopleAheadOverride)
      : Math.max(0, Number(service.peopleWaiting) || 0);
    const activeCounters = Math.max(0, Number(service.activeCounters) || 0);
    const totalCounters = Math.max(activeCounters, Number(service.totalCounters) || 1);
    const avgServiceTime = Math.max(1, Number(service.avgServiceTime) || 5);
    const arrivalRate = Math.max(0.5, Number(service.arrivalRate) || 1.0);
    const minutesSinceUpdate = getMinutesSince(place.lastUpdated);
    const isStale = minutesSinceUpdate >= cfg.staleWarningMinutes;

    // If paused or zero active counters
    if (place.paused || activeCounters === 0) {
      return {
        waitMinutes: null,
        paused: true,
        baseWait: 0,
        adjustedWait: 0,
        arrivalAdjustment: 0,
        timeAdjustment: 0,
        communityAdjustment: 0,
        crowd: { key: 'very-high', label: place.paused ? 'Paused' : 'No Counter', color: '#dc2626' },
        movement: 'Paused',
        movementKey: 'paused',
        confidenceScore: 88,
        confidenceLabel: 'Staff Paused',
        isStale,
        minutesSinceUpdate,
        freshReportsCount: 0,
        discrepancyDetected: false,
        utilizationPct: 0,
        inputs: { peopleAhead, activeCounters, totalCounters, avgServiceTime, arrivalRate }
      };
    }

    // 1. Core Formula: (People Ahead × Avg Service Time) ÷ Active Counters
    const baseWait = (peopleAhead * avgServiceTime) / activeCounters;

    // 2. Arrival-rate pressure modifier (growing vs clearing queue)
    const arrivalDelta = arrivalRate - 1.0; // >0 means more arrivals than exits
    const arrivalAdjustment = baseWait * arrivalDelta * cfg.arrivalRateWeight;

    // 3. Time-of-day modifier (lunch slowdown or category peak)
    const currentHour = opts.hourOverride !== undefined ? opts.hourOverride : new Date().getHours();
    let timeFactor = 0;
    let timeFactorReason = 'Normal hours';
    if (isLunchHour(currentHour) && place.category !== 'restaurant') {
      timeFactor = cfg.lunchSlowdownFactor;
      timeFactorReason = 'Lunch hour slowdown';
    } else if (isPeakHourForCategory(place.category, currentHour)) {
      timeFactor = cfg.peakHourFactor;
      timeFactorReason = 'Peak rush window';
    }
    const timeAdjustment = baseWait * timeFactor;

    // 4. Fresh community reports blending (institution source remains higher trust)
    const expiryMs = cfg.reportExpiryMinutes * 60 * 1000;
    const now = Date.now();
    const freshReports = (reports || []).filter((r) =>
      r.placeId === place.id &&
      (!r.serviceId || r.serviceId === service.id) &&
      r.status !== 'dismissed' &&
      !r.duplicateFlag &&
      (now - r.createdAt) <= expiryMs
    );

    let communityAdjustment = 0;
    let discrepancyDetected = false;
    if (freshReports.length > 0) {
      let weightedSum = 0;
      let totalWeight = 0;
      freshReports.forEach((r) => {
        const ageFactor = Math.max(0.25, 1 - (now - r.createdAt) / expiryMs);
        const trustMult = r.verifiedVisitor ? 1.4 : 0.85;
        const w = ageFactor * trustMult;
        weightedSum += (Number(r.observedWait) || baseWait) * w;
        totalWeight += w;
      });
      const communityAvg = weightedSum / totalWeight;
      const diff = communityAvg - (baseWait + arrivalAdjustment + timeAdjustment);
      const sourceScale = place.sourceType === 'community' ? 1.65 : 0.65;
      const blend = Math.min(0.45, cfg.communityWeight * sourceScale * Math.min(1.4, freshReports.length / 2));
      communityAdjustment = diff * blend;
      if (Math.abs(diff) >= 18 && freshReports.length >= 1) {
        discrepancyDetected = true;
      }
    }

    const rawTotal = baseWait + arrivalAdjustment + timeAdjustment + communityAdjustment;
    const waitMinutes = Math.max(0, Math.round(rawTotal));
    const crowd = classifyCrowd(waitMinutes, place.thresholds);

    // Queue movement indicator
    let movement = 'Steady';
    let movementKey = 'steady';
    if (arrivalRate >= 1.25) {
      movement = 'Growing fast';
      movementKey = 'growing';
    } else if (arrivalRate <= 0.92) {
      movement = 'Moving faster';
      movementKey = 'faster';
    }

    // Confidence score (0–100) based on source trust, recency, and reports
    let confidence = 62;
    if (place.sourceType === 'institution') confidence += 24;
    else if (place.sourceType === 'token') confidence += 28;
    else confidence += 8;

    if (minutesSinceUpdate <= 5) confidence += 10;
    else if (minutesSinceUpdate <= 15) confidence += 4;
    else if (minutesSinceUpdate > cfg.staleWarningMinutes) confidence -= 22;

    if (freshReports.length > 0 && !discrepancyDetected) confidence += 5;
    if (discrepancyDetected) confidence -= 10;

    confidence = Math.max(30, Math.min(99, Math.round(confidence)));
    const confidenceLabel = confidence >= 85 ? 'High confidence' : confidence >= 65 ? 'Moderate confidence' : 'Low confidence';

    // Counter utilization %
    const utilizationPct = Math.min(100, Math.round((activeCounters / totalCounters) * 100));

    return {
      waitMinutes,
      paused: false,
      baseWait: Math.round(baseWait * 10) / 10,
      adjustedWait: Math.round(rawTotal * 10) / 10,
      arrivalAdjustment: Math.round(arrivalAdjustment * 10) / 10,
      timeAdjustment: Math.round(timeAdjustment * 10) / 10,
      timeFactorReason,
      communityAdjustment: Math.round(communityAdjustment * 10) / 10,
      crowd,
      movement,
      movementKey,
      confidenceScore: confidence,
      confidenceLabel,
      isStale,
      minutesSinceUpdate,
      freshReportsCount: freshReports.length,
      discrepancyDetected,
      utilizationPct,
      inputs: { peopleAhead, activeCounters, totalCounters, avgServiceTime, arrivalRate }
    };
  }

  /**
   * Returns prediction for the primary (first) service of a place.
   */
  function predictPrimary(place, reports, modelConfig) {
    const primaryService = place.services[0];
    return {
      service: primaryService,
      prediction: predictServiceWait(place, primaryService, reports, modelConfig)
    };
  }

  /**
   * Smart Visit Planner: predicts hourly waits for a given day index (0=Mon..6=Sun).
   */
  function buildDayForecast(place, dayIndex, serviceIndex, reports, modelConfig) {
    const svc = place.services[serviceIndex || 0] || place.services[0];
    const baseProfile = place.hourlyProfile || [20, 26, 30, 24, 15, 14, 18, 22, 24, 20, 14, 10];
    const weekly = place.weeklyProfile || [30, 24, 22, 25, 27, 32, 18];
    const weeklyAvg = weekly.reduce((a, b) => a + b, 0) / weekly.length || 24;
    const dayScale = (weekly[dayIndex] || weeklyAvg) / weeklyAvg;
    const serviceScale = Math.max(0.65, Math.min(1.45, (svc.avgServiceTime / 5.5) * (place.services[0].avgServiceTime ? 1 : 1)));
    // Compare relative to primary service queue weight
    const primarySvc = place.services[0];
    const svcRatio = primarySvc && primarySvc.peopleWaiting > 0
      ? Math.max(0.45, Math.min(1.5, ((svc.peopleWaiting + 2) / (primarySvc.peopleWaiting + 2))))
      : 1;

    const slots = HOUR_LABELS.map((label, idx) => {
      const hour24 = idx + 9;
      const estimatedWait = Math.max(3, Math.round(baseProfile[idx] * dayScale * (idx === 4 ? 0.92 : 1) * (0.65 + 0.35 * svcRatio) * (0.8 + 0.2 * serviceScale)));
      const crowd = classifyCrowd(estimatedWait, place.thresholds);
      return {
        label,
        hour24,
        waitMinutes: estimatedWait,
        crowd
      };
    });

    // Pick best visit window (excluding very late hours for banks/govt)
    const eligible = slots.filter((s) => {
      if (place.category === 'bank' || place.category === 'government') return s.hour24 >= 10 && s.hour24 <= 16;
      if (place.category === 'restaurant') return s.hour24 >= 12 && s.hour24 <= 20;
      return s.hour24 >= 9 && s.hour24 <= 18;
    });
    const bestSlot = (eligible.length ? eligible : slots).reduce((best, cur) =>
      cur.waitMinutes < best.waitMinutes ? cur : best
    );

    const peakSlot = slots.reduce((max, cur) => (cur.waitMinutes > max.waitMinutes ? cur : max));

    return {
      dayLabel: DAY_LABELS[dayIndex] || 'Today',
      slots,
      bestSlot,
      peakSlot
    };
  }

  /**
   * Alternative Place Recommendation: finds less-crowded verified places in the
   * same city & category that offer the same (or similar) service.
   */
  function findAlternatives(targetPlace, targetService, allPlaces, reports, modelConfig) {
    const targetPred = predictServiceWait(targetPlace, targetService, reports, modelConfig);
    if (targetPred.paused && targetPred.waitMinutes === null) {
      // Any open alternative is great
    }
    const targetWait = targetPred.waitMinutes === null ? 999 : targetPred.waitMinutes;

    const candidates = allPlaces
      .filter((p) =>
        p.id !== targetPlace.id &&
        p.city === targetPlace.city &&
        p.category === targetPlace.category &&
        p.verificationStatus === 'verified' &&
        !p.paused
      )
      .map((p) => {
        // Match exact service id or name, else fall back to primary service
        const matchingSvc = p.services.find(
          (s) => s.id === targetService.id || s.name.toLowerCase() === targetService.name.toLowerCase()
        ) || p.services[0];
        const pred = predictServiceWait(p, matchingSvc, reports, modelConfig);
        if (pred.paused || pred.waitMinutes === null) return null;
        const minutesSaved = targetWait - pred.waitMinutes;
        return {
          place: p,
          service: matchingSvc,
          exactServiceMatch: matchingSvc.id === targetService.id || matchingSvc.name.toLowerCase() === targetService.name.toLowerCase(),
          prediction: pred,
          minutesSaved,
          distanceDiff: Math.round((p.distanceKm - targetPlace.distanceKm) * 10) / 10
        };
      })
      .filter((c) => c && c.minutesSaved >= 8)
      .sort((a, b) => {
        // Prioritize exact service match + minutes saved - tiny distance penalty
        const scoreA = a.minutesSaved + (a.exactServiceMatch ? 12 : 0) - a.place.distanceKm * 1.2;
        const scoreB = b.minutesSaved + (b.exactServiceMatch ? 12 : 0) - b.place.distanceKm * 1.2;
        return scoreB - scoreA;
      });

    return candidates.slice(0, 3);
  }

  /**
   * Computes personal ETA for a specific digital token.
   */
  function predictTokenETA(place, service, token, allTokens, reports, modelConfig) {
    if (!token || token.status === 'completed' || token.status === 'cancelled' || token.status === 'skipped') {
      return { aheadCount: 0, etaMinutes: 0, stateLabel: token ? token.status : 'unknown' };
    }
    if (token.status === 'serving') {
      return { aheadCount: 0, etaMinutes: 0, stateLabel: 'Being served now!' };
    }

    const activeAheadTokens = allTokens.filter((t) =>
      t.placeId === place.id &&
      t.serviceId === service.id &&
      (t.status === 'waiting' || t.status === 'serving') &&
      t.number < token.number
    ).length;

    // Combine actual token count with queue baseline if token numbers jump
    const aheadCount = Math.max(activeAheadTokens, Math.max(0, token.number - service.currentToken));
    const pred = predictServiceWait(place, service, reports, modelConfig, {
      peopleAheadOverride: aheadCount
    });
    return {
      aheadCount,
      etaMinutes: pred.paused ? null : pred.waitMinutes,
      stateLabel: aheadCount <= 2 ? 'Your turn is approaching!' : 'Waiting in queue'
    };
  }

  window.WAITWISE_ENGINE = {
    classifyCrowd,
    getMinutesSince,
    predictServiceWait,
    predictPrimary,
    buildDayForecast,
    findAlternatives,
    predictTokenETA
  };
})();
