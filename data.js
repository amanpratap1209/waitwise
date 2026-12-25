/* ==========================================================================
   WaitWise – Seed Data (Illustrative Sample Data)
   Cities, Categories, Institutions, Multi-Service Queues, Tokens, Reports,
   Complaints, and Historical Crowd Patterns
   ========================================================================== */

(function () {
  const now = Date.now();
  const minAgo = (m) => now - m * 60 * 1000;

  const CATEGORIES = [
    { id: 'all', name: 'All Places', short: 'All', color: '#0f172a' },
    { id: 'hospital', name: 'Hospitals & Clinics', short: 'Hospitals', color: '#059669' },
    { id: 'bank', name: 'Banks', short: 'Banks', color: '#2563eb' },
    { id: 'government', name: 'Govt Offices', short: 'Govt Offices', color: '#7c3aed' },
    { id: 'restaurant', name: 'Restaurants', short: 'Restaurants', color: '#ea580c' },
    { id: 'diagnostic', name: 'Diagnostics & Labs', short: 'Diagnostics', color: '#db2777' }
  ];

  const CITIES = [
    { id: 'lucknow', name: 'Lucknow', state: 'Uttar Pradesh', coords: { lat: 26.8467, lng: 80.9462 } },
    { id: 'delhi', name: 'New Delhi', state: 'Delhi NCR', coords: { lat: 28.6139, lng: 77.2090 } },
    { id: 'bengaluru', name: 'Bengaluru', state: 'Karnataka', coords: { lat: 12.9716, lng: 77.5946 } },
    { id: 'jaipur', name: 'Jaipur', state: 'Rajasthan', coords: { lat: 26.9124, lng: 75.7873 } }
  ];

  // Hourly multipliers from 9 AM (index 0) to 8 PM (index 11)
  const HOUR_LABELS = ['9 AM', '10 AM', '11 AM', '12 PM', '1 PM', '2 PM', '3 PM', '4 PM', '5 PM', '6 PM', '7 PM', '8 PM'];
  const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  const DEFAULT_MODEL_CONFIG = {
    arrivalRateWeight: 0.25,     // weight for net inflow (+ arriving vs serving)
    peakHourFactor: 0.12,        // extra wait multiplier during peak windows
    lunchSlowdownFactor: 0.18,   // extra wait multiplier during 1-2 PM lunch hour
    communityWeight: 0.22,       // max blend weight for fresh verified community reports
    reportExpiryMinutes: 45,     // community reports expire after 45 min
    staleWarningMinutes: 25,     // show "Update older than 25m" warning
    duplicateCooldownMinutes: 15 // prevent spam duplicate reports from same visitor
  };

  function makeHourlyProfile(category, baseMinutes) {
    // Representative Indian queue curves per category (illustrative)
    const curves = {
      hospital:   [1.15, 1.38, 1.42, 1.18, 0.72, 0.68, 0.85, 1.05, 1.12, 0.92, 0.62, 0.45],
      bank:       [0.88, 1.25, 1.45, 1.28, 0.65, 0.82, 1.15, 1.05, 0.55, 0.20, 0.15, 0.10],
      government: [0.95, 1.35, 1.50, 1.32, 0.58, 0.78, 1.12, 0.90, 0.48, 0.18, 0.10, 0.10],
      restaurant: [0.22, 0.28, 0.40, 0.92, 1.35, 1.18, 0.62, 0.55, 0.82, 1.22, 1.55, 1.42],
      diagnostic: [1.45, 1.32, 1.12, 0.88, 0.62, 0.58, 0.72, 0.80, 0.68, 0.45, 0.25, 0.18]
    };
    const curve = curves[category] || curves.hospital;
    return curve.map((factor) => Math.max(4, Math.round(baseMinutes * factor)));
  }

  function makeWeeklyProfile(category, baseMinutes) {
    const curves = {
      hospital:   [1.30, 0.98, 0.94, 1.02, 1.06, 1.18, 0.68],
      bank:       [1.32, 0.92, 0.95, 1.00, 1.15, 1.24, 0.20],
      government: [1.28, 1.02, 0.96, 1.05, 1.12, 0.72, 0.15],
      restaurant: [0.74, 0.72, 0.82, 0.90, 1.20, 1.48, 1.52],
      diagnostic: [1.25, 1.00, 0.95, 0.96, 1.04, 1.28, 0.75]
    };
    const curve = curves[category] || curves.hospital;
    return curve.map((factor) => Math.max(5, Math.round(baseMinutes * factor)));
  }

  function createSeedState() {
    const places = [
      // ---------------- LUCKNOW (Default demo city – rich dataset) ----------------
      {
        id: 'lko-city-care',
        name: 'City Care Hospital',
        city: 'lucknow',
        area: 'Hazratganj',
        address: '14 MG Marg, Hazratganj, Lucknow 226001',
        category: 'hospital',
        distanceKm: 1.8,
        verified: true,
        verificationStatus: 'verified',
        digitalTokensEnabled: true,
        openHours: '8:00 AM – 8:00 PM',
        phone: '+91 522 401 1122',
        sourceType: 'institution', // institution | token | community
        paused: false,
        pauseReason: '',
        thresholds: { low: 15, moderate: 30, high: 60 },
        lastUpdated: minAgo(3),
        services: [
          { id: 'opd', name: 'OPD', peopleWaiting: 5, activeCounters: 2, totalCounters: 3, avgServiceTime: 6, currentToken: 102, nextToken: 108, arrivalRate: 1.1, dailyServed: 94 },
          { id: 'reg', name: 'Registration', peopleWaiting: 4, activeCounters: 2, totalCounters: 2, avgServiceTime: 3, currentToken: 214, nextToken: 219, arrivalRate: 0.9, dailyServed: 142 },
          { id: 'pharm', name: 'Pharmacy', peopleWaiting: 8, activeCounters: 2, totalCounters: 2, avgServiceTime: 3, currentToken: 309, nextToken: 318, arrivalRate: 1.3, dailyServed: 118 }
        ],
        hourlyBase: 26,
        totalVisitsToday: 354,
        historyNote: 'Mon mornings are busiest; 2 PM – 3 PM usually sees the shortest OPD wait.'
      },
      {
        id: 'lko-central-clinic',
        name: 'Central Health Clinic',
        city: 'lucknow',
        area: 'Aliganj',
        address: 'Sector K, Near Purania Crossing, Aliganj, Lucknow',
        category: 'hospital',
        distanceKm: 3.1,
        verified: true,
        verificationStatus: 'verified',
        digitalTokensEnabled: true,
        openHours: '8:30 AM – 7:30 PM',
        phone: '+91 522 409 8831',
        sourceType: 'token',
        paused: false,
        pauseReason: '',
        thresholds: { low: 15, moderate: 30, high: 60 },
        lastUpdated: minAgo(6),
        services: [
          { id: 'opd', name: 'OPD', peopleWaiting: 14, activeCounters: 2, totalCounters: 3, avgServiceTime: 5.5, currentToken: 48, nextToken: 63, arrivalRate: 1.25, dailyServed: 76 },
          { id: 'reg', name: 'Registration', peopleWaiting: 7, activeCounters: 1, totalCounters: 2, avgServiceTime: 3.5, currentToken: 81, nextToken: 89, arrivalRate: 1.0, dailyServed: 98 }
        ],
        hourlyBase: 32,
        totalVisitsToday: 174,
        historyNote: 'Usually moderate midday with faster movement after 4 PM.'
      },
      {
        id: 'lko-civil-hospital',
        name: 'District Government Hospital',
        city: 'lucknow',
        area: 'Qaiserbagh',
        address: 'Dr Shyama Prasad Mukherjee Campus, Lucknow',
        category: 'hospital',
        distanceKm: 2.6,
        verified: true,
        verificationStatus: 'verified',
        digitalTokensEnabled: false, // demonstrates prompt rule: tokens only if participating
        openHours: '8:00 AM – 2:00 PM (OPD)',
        phone: '+91 522 262 3400',
        sourceType: 'community',
        paused: false,
        pauseReason: '',
        thresholds: { low: 15, moderate: 30, high: 60 },
        lastUpdated: minAgo(18),
        services: [
          { id: 'opd', name: 'OPD', peopleWaiting: 38, activeCounters: 3, totalCounters: 5, avgServiceTime: 6, currentToken: 245, nextToken: 284, arrivalRate: 1.65, dailyServed: 312 },
          { id: 'reg', name: 'Registration', peopleWaiting: 29, activeCounters: 2, totalCounters: 4, avgServiceTime: 3, currentToken: 410, nextToken: 440, arrivalRate: 1.5, dailyServed: 410 }
        ],
        hourlyBase: 58,
        totalVisitsToday: 722,
        historyNote: 'High crowd on weekday mornings; digital token booking not yet activated.'
      },
      {
        id: 'lko-metro-diag',
        name: 'Metro Diagnostic Centre',
        city: 'lucknow',
        area: 'Gomti Nagar',
        address: 'Vibhuti Khand, Near Lohia Park, Lucknow',
        category: 'diagnostic',
        distanceKm: 4.2,
        verified: true,
        verificationStatus: 'verified',
        digitalTokensEnabled: true,
        openHours: '7:00 AM – 8:00 PM',
        phone: '+91 522 411 7700',
        sourceType: 'institution',
        paused: false,
        pauseReason: '',
        thresholds: { low: 15, moderate: 30, high: 60 },
        lastUpdated: minAgo(4),
        services: [
          { id: 'reg', name: 'Registration', peopleWaiting: 28, activeCounters: 2, totalCounters: 3, avgServiceTime: 5, currentToken: 155, nextToken: 184, arrivalRate: 1.55, dailyServed: 164 },
          { id: 'blood', name: 'Sample Collection', peopleWaiting: 19, activeCounters: 2, totalCounters: 3, avgServiceTime: 5.5, currentToken: 112, nextToken: 132, arrivalRate: 1.35, dailyServed: 138 },
          { id: 'xray', name: 'X-Ray & Scan', peopleWaiting: 6, activeCounters: 1, totalCounters: 2, avgServiceTime: 10, currentToken: 28, nextToken: 35, arrivalRate: 0.9, dailyServed: 41 }
        ],
        hourlyBase: 46,
        totalVisitsToday: 343,
        historyNote: 'Fasting blood test rush peaks 7 AM – 10 AM; afternoons are very quick.'
      },
      {
        id: 'lko-apex-lab',
        name: 'Apex PathLab & Diagnostics',
        city: 'lucknow',
        area: 'Indira Nagar',
        address: 'Bhootnath Market Road, Indira Nagar, Lucknow',
        category: 'diagnostic',
        distanceKm: 3.4,
        verified: true,
        verificationStatus: 'verified',
        digitalTokensEnabled: true,
        openHours: '7:30 AM – 7:30 PM',
        phone: '+91 522 403 2240',
        sourceType: 'token',
        paused: false,
        pauseReason: '',
        thresholds: { low: 15, moderate: 30, high: 60 },
        lastUpdated: minAgo(5),
        services: [
          { id: 'reg', name: 'Registration', peopleWaiting: 4, activeCounters: 2, totalCounters: 2, avgServiceTime: 4, currentToken: 64, nextToken: 69, arrivalRate: 0.85, dailyServed: 82 },
          { id: 'blood', name: 'Sample Collection', peopleWaiting: 5, activeCounters: 2, totalCounters: 2, avgServiceTime: 5, currentToken: 58, nextToken: 64, arrivalRate: 0.9, dailyServed: 74 }
        ],
        hourlyBase: 22,
        totalVisitsToday: 156,
        historyNote: 'Consistently low afternoon queue with 2 active sample bays.'
      },
      {
        id: 'lko-sbi-hazrat',
        name: 'State Bank – Hazratganj Main',
        city: 'lucknow',
        area: 'Hazratganj',
        address: 'Moti Mahal Marg, Hazratganj, Lucknow',
        category: 'bank',
        distanceKm: 1.5,
        verified: true,
        verificationStatus: 'verified',
        digitalTokensEnabled: true,
        openHours: '10:00 AM – 4:00 PM',
        phone: '+91 522 220 9180',
        sourceType: 'institution',
        paused: false,
        pauseReason: '',
        thresholds: { low: 15, moderate: 30, high: 60 },
        lastUpdated: minAgo(2),
        services: [
          { id: 'cash', name: 'Cash Deposit', peopleWaiting: 20, activeCounters: 2, totalCounters: 3, avgServiceTime: 5, currentToken: 73, nextToken: 94, arrivalRate: 1.35, dailyServed: 112 },
          { id: 'acct', name: 'Account Services', peopleWaiting: 12, activeCounters: 2, totalCounters: 2, avgServiceTime: 7, currentToken: 41, nextToken: 54, arrivalRate: 1.1, dailyServed: 64 },
          { id: 'passbook', name: 'Passbook & KYC', peopleWaiting: 6, activeCounters: 1, totalCounters: 1, avgServiceTime: 4, currentToken: 29, nextToken: 36, arrivalRate: 0.9, dailyServed: 51 }
        ],
        hourlyBase: 40,
        totalVisitsToday: 227,
        historyNote: 'Month-end dates (25th–31st) and 11 AM–1 PM see noticeably higher queues.'
      },
      {
        id: 'lko-hdfc-gomti',
        name: 'HDFC Bank – Gomti Nagar',
        city: 'lucknow',
        area: 'Gomti Nagar',
        address: 'Patrakarpuram Crossing, Gomti Nagar, Lucknow',
        category: 'bank',
        distanceKm: 3.9,
        verified: true,
        verificationStatus: 'verified',
        digitalTokensEnabled: true,
        openHours: '9:30 AM – 4:30 PM',
        phone: '+91 522 415 6600',
        sourceType: 'token',
        paused: false,
        pauseReason: '',
        thresholds: { low: 15, moderate: 30, high: 60 },
        lastUpdated: minAgo(5),
        services: [
          { id: 'cash', name: 'Cash Deposit', peopleWaiting: 6, activeCounters: 2, totalCounters: 2, avgServiceTime: 4.5, currentToken: 32, nextToken: 39, arrivalRate: 0.9, dailyServed: 88 },
          { id: 'acct', name: 'Account Services', peopleWaiting: 5, activeCounters: 2, totalCounters: 3, avgServiceTime: 6, currentToken: 19, nextToken: 25, arrivalRate: 0.85, dailyServed: 47 }
        ],
        hourlyBase: 21,
        totalVisitsToday: 135,
        historyNote: 'Great alternative for quick cash deposit and account updates.'
      },
      {
        id: 'lko-bob-aliganj',
        name: 'Bank of Baroda – Aliganj',
        city: 'lucknow',
        area: 'Aliganj',
        address: 'Kapoorthala Complex, Aliganj, Lucknow',
        category: 'bank',
        distanceKm: 2.9,
        verified: true,
        verificationStatus: 'verified',
        digitalTokensEnabled: false,
        openHours: '10:00 AM – 4:00 PM',
        phone: '+91 522 232 4100',
        sourceType: 'community',
        paused: false,
        pauseReason: '',
        thresholds: { low: 15, moderate: 30, high: 60 },
        lastUpdated: minAgo(32), // intentionally older to demonstrate staleness badge!
        services: [
          { id: 'cash', name: 'Cash Deposit', peopleWaiting: 14, activeCounters: 2, totalCounters: 3, avgServiceTime: 5, currentToken: 55, nextToken: 70, arrivalRate: 1.15, dailyServed: 79 },
          { id: 'acct', name: 'Account Services', peopleWaiting: 8, activeCounters: 1, totalCounters: 2, avgServiceTime: 6.5, currentToken: 22, nextToken: 31, arrivalRate: 1.0, dailyServed: 38 }
        ],
        hourlyBase: 30,
        totalVisitsToday: 117,
        historyNote: 'Last update over 30 min ago – community reports help verify live movement.'
      },
      {
        id: 'lko-rto-office',
        name: 'Regional Transport Office (RTO)',
        city: 'lucknow',
        area: 'Transport Nagar',
        address: 'Kanpur Road, Transport Nagar, Lucknow',
        category: 'government',
        distanceKm: 5.8,
        verified: true,
        verificationStatus: 'verified',
        digitalTokensEnabled: true,
        openHours: '10:00 AM – 5:00 PM',
        phone: '+91 522 243 6001',
        sourceType: 'institution',
        paused: false,
        pauseReason: '',
        thresholds: { low: 15, moderate: 35, high: 65 },
        lastUpdated: minAgo(7),
        services: [
          { id: 'dl', name: 'Driving License', peopleWaiting: 32, activeCounters: 3, totalCounters: 4, avgServiceTime: 6, currentToken: 118, nextToken: 151, arrivalRate: 1.5, dailyServed: 145 },
          { id: 'rc', name: 'Vehicle RC Desk', peopleWaiting: 16, activeCounters: 2, totalCounters: 3, avgServiceTime: 5.5, currentToken: 84, nextToken: 101, arrivalRate: 1.15, dailyServed: 92 }
        ],
        hourlyBase: 48,
        totalVisitsToday: 237,
        historyNote: 'Arrive after 2:30 PM for shorter driving license verification queues.'
      },
      {
        id: 'lko-jsk-centre',
        name: 'Jan Suvidha & Aadhaar Kendra',
        city: 'lucknow',
        area: 'Vikramaditya Marg',
        address: 'Collectorate Campus, Lucknow',
        category: 'government',
        distanceKm: 2.3,
        verified: true,
        verificationStatus: 'verified',
        digitalTokensEnabled: false,
        openHours: '9:30 AM – 5:00 PM',
        phone: '+91 522 262 7811',
        sourceType: 'institution',
        paused: false,
        pauseReason: '',
        thresholds: { low: 15, moderate: 30, high: 60 },
        lastUpdated: minAgo(11),
        services: [
          { id: 'aadhaar', name: 'Aadhaar Update', peopleWaiting: 11, activeCounters: 2, totalCounters: 2, avgServiceTime: 5, currentToken: 64, nextToken: 76, arrivalRate: 1.05, dailyServed: 104 },
          { id: 'cert', name: 'Income / Caste Cert', peopleWaiting: 6, activeCounters: 2, totalCounters: 2, avgServiceTime: 4, currentToken: 39, nextToken: 46, arrivalRate: 0.9, dailyServed: 78 }
        ],
        hourlyBase: 26,
        totalVisitsToday: 182,
        historyNote: 'Smooth movement when both biometric stations are open.'
      },
      {
        id: 'lko-dastarkhwan',
        name: 'Spice Courtyard Kitchen',
        city: 'lucknow',
        area: 'Gomti Nagar',
        address: '1090 Chauraha Road, Gomti Nagar, Lucknow',
        category: 'restaurant',
        distanceKm: 3.6,
        verified: true,
        verificationStatus: 'verified',
        digitalTokensEnabled: true,
        openHours: '12:00 PM – 11:00 PM',
        phone: '+91 522 410 5544',
        sourceType: 'token',
        paused: false,
        pauseReason: '',
        thresholds: { low: 15, moderate: 30, high: 50 },
        lastUpdated: minAgo(2),
        services: [
          { id: 'dine', name: 'Table for 2–4', peopleWaiting: 9, activeCounters: 3, totalCounters: 4, avgServiceTime: 8, currentToken: 27, nextToken: 37, arrivalRate: 1.2, dailyServed: 86 },
          { id: 'family', name: 'Family Booth', peopleWaiting: 5, activeCounters: 2, totalCounters: 2, avgServiceTime: 12, currentToken: 11, nextToken: 17, arrivalRate: 1.0, dailyServed: 34 }
        ],
        hourlyBase: 24,
        totalVisitsToday: 120,
        historyNote: 'Peak dinner wait 7:30 PM – 9:30 PM; early lunch is quick.'
      },
      {
        id: 'lko-awadh-bistro',
        name: 'Awadh Heritage Bistro',
        city: 'lucknow',
        area: 'Hazratganj',
        address: 'Janpath Market Lane, Hazratganj, Lucknow',
        category: 'restaurant',
        distanceKm: 1.4,
        verified: true,
        verificationStatus: 'verified',
        digitalTokensEnabled: true,
        openHours: '11:30 AM – 10:30 PM',
        phone: '+91 522 402 9090',
        sourceType: 'institution',
        paused: false,
        pauseReason: '',
        thresholds: { low: 15, moderate: 30, high: 50 },
        lastUpdated: minAgo(4),
        services: [
          { id: 'dine', name: 'Table for 2–4', peopleWaiting: 4, activeCounters: 4, totalCounters: 4, avgServiceTime: 8, currentToken: 44, nextToken: 49, arrivalRate: 0.9, dailyServed: 95 },
          { id: 'family', name: 'Family Booth', peopleWaiting: 2, activeCounters: 2, totalCounters: 2, avgServiceTime: 11, currentToken: 16, nextToken: 19, arrivalRate: 0.8, dailyServed: 28 }
        ],
        hourlyBase: 17,
        totalVisitsToday: 123,
        historyNote: 'Immediate seating often available before 7 PM.'
      },

      // ---------------- NEW DELHI ----------------
      {
        id: 'del-safdar-clinic',
        name: 'MetroCare Multispeciality OPD',
        city: 'delhi',
        area: 'Saket',
        address: 'Press Enclave Road, Saket, New Delhi',
        category: 'hospital',
        distanceKm: 2.2,
        verified: true,
        verificationStatus: 'verified',
        digitalTokensEnabled: true,
        openHours: '8:00 AM – 8:00 PM',
        phone: '+91 11 4088 1234',
        sourceType: 'institution',
        paused: false,
        pauseReason: '',
        thresholds: { low: 15, moderate: 30, high: 60 },
        lastUpdated: minAgo(4),
        services: [
          { id: 'opd', name: 'OPD', peopleWaiting: 12, activeCounters: 3, totalCounters: 4, avgServiceTime: 6, currentToken: 141, nextToken: 154, arrivalRate: 1.15, dailyServed: 185 },
          { id: 'reg', name: 'Registration', peopleWaiting: 6, activeCounters: 2, totalCounters: 2, avgServiceTime: 3, currentToken: 210, nextToken: 217, arrivalRate: 0.95, dailyServed: 224 }
        ],
        hourlyBase: 28,
        totalVisitsToday: 409,
        historyNote: 'Efficient multi-counter OPD wing with live token tracking.'
      },
      {
        id: 'del-pnb-cp',
        name: 'Punjab National Bank – Connaught Place',
        city: 'delhi',
        area: 'Connaught Place',
        address: 'Block B, Inner Circle, New Delhi',
        category: 'bank',
        distanceKm: 3.1,
        verified: true,
        verificationStatus: 'verified',
        digitalTokensEnabled: true,
        openHours: '10:00 AM – 4:00 PM',
        phone: '+91 11 2341 5520',
        sourceType: 'token',
        paused: false,
        pauseReason: '',
        thresholds: { low: 15, moderate: 30, high: 60 },
        lastUpdated: minAgo(6),
        services: [
          { id: 'cash', name: 'Cash Deposit', peopleWaiting: 15, activeCounters: 2, totalCounters: 3, avgServiceTime: 5, currentToken: 88, nextToken: 104, arrivalRate: 1.25, dailyServed: 132 }
        ],
        hourlyBase: 34,
        totalVisitsToday: 132,
        historyNote: 'Post-lunch 2 PM – 3 PM offers the quickest service.'
      },
      {
        id: 'del-passport-seva',
        name: 'Passport Seva Kendra – ITO',
        city: 'delhi',
        area: 'ITO',
        address: 'Herald House, Bahadur Shah Zafar Marg, Delhi',
        category: 'government',
        distanceKm: 4.5,
        verified: true,
        verificationStatus: 'verified',
        digitalTokensEnabled: true,
        openHours: '9:00 AM – 5:00 PM',
        phone: '+91 11 2323 9900',
        sourceType: 'institution',
        paused: false,
        pauseReason: '',
        thresholds: { low: 15, moderate: 35, high: 65 },
        lastUpdated: minAgo(3),
        services: [
          { id: 'verify', name: 'Document Verification', peopleWaiting: 18, activeCounters: 4, totalCounters: 5, avgServiceTime: 5.5, currentToken: 204, nextToken: 223, arrivalRate: 1.15, dailyServed: 245 }
        ],
        hourlyBase: 26,
        totalVisitsToday: 245,
        historyNote: 'High throughput when 4+ verification counters are active.'
      },

      // ---------------- BENGALURU ----------------
      {
        id: 'blr-indiranagar-clinic',
        name: 'GreenLeaf Family Hospital',
        city: 'bengaluru',
        area: 'Indiranagar',
        address: '100 Feet Road, Indiranagar, Bengaluru',
        category: 'hospital',
        distanceKm: 1.9,
        verified: true,
        verificationStatus: 'verified',
        digitalTokensEnabled: true,
        openHours: '8:00 AM – 9:00 PM',
        phone: '+91 80 4123 7788',
        sourceType: 'institution',
        paused: false,
        pauseReason: '',
        thresholds: { low: 15, moderate: 30, high: 60 },
        lastUpdated: minAgo(2),
        services: [
          { id: 'opd', name: 'OPD', peopleWaiting: 7, activeCounters: 3, totalCounters: 3, avgServiceTime: 5.5, currentToken: 66, nextToken: 74, arrivalRate: 0.95, dailyServed: 118 }
        ],
        hourlyBase: 19,
        totalVisitsToday: 118,
        historyNote: 'Low morning wait with balanced specialist schedules.'
      },
      {
        id: 'blr-mtr-style',
        name: 'Darshini Spice House',
        city: 'bengaluru',
        area: 'Koramangala',
        address: '4th Block, 80 Feet Road, Koramangala, Bengaluru',
        category: 'restaurant',
        distanceKm: 2.8,
        verified: true,
        verificationStatus: 'verified',
        digitalTokensEnabled: true,
        openHours: '11:00 AM – 11:00 PM',
        phone: '+91 80 4099 2211',
        sourceType: 'token',
        paused: false,
        pauseReason: '',
        thresholds: { low: 15, moderate: 30, high: 50 },
        lastUpdated: minAgo(5),
        services: [
          { id: 'dine', name: 'Table for 2–4', peopleWaiting: 16, activeCounters: 3, totalCounters: 4, avgServiceTime: 8, currentToken: 91, nextToken: 108, arrivalRate: 1.4, dailyServed: 164 }
        ],
        hourlyBase: 34,
        totalVisitsToday: 164,
        historyNote: 'Weekend evenings routinely cross 45 min wait.'
      },

      // ---------------- JAIPUR ----------------
      {
        id: 'jpr-diag',
        name: 'PinkCity Diagnostics & Scan',
        city: 'jaipur',
        area: 'Malviya Nagar',
        address: 'GT Central Road, Malviya Nagar, Jaipur',
        category: 'diagnostic',
        distanceKm: 2.4,
        verified: true,
        verificationStatus: 'verified',
        digitalTokensEnabled: true,
        openHours: '7:00 AM – 8:00 PM',
        phone: '+91 141 402 3310',
        sourceType: 'institution',
        paused: false,
        pauseReason: '',
        thresholds: { low: 15, moderate: 30, high: 60 },
        lastUpdated: minAgo(6),
        services: [
          { id: 'blood', name: 'Sample Collection', peopleWaiting: 9, activeCounters: 2, totalCounters: 2, avgServiceTime: 4.5, currentToken: 52, nextToken: 62, arrivalRate: 1.0, dailyServed: 98 }
        ],
        hourlyBase: 22,
        totalVisitsToday: 98,
        historyNote: 'Fast report dispatch for morning sample bookings.'
      },

      // ---------------- PENDING VERIFICATION (For Admin Queue Demo) ----------------
      {
        id: 'lko-sunrise-dental',
        name: 'Sunrise Dental & Care Clinic',
        city: 'lucknow',
        area: 'Jankipuram',
        address: 'Engineering College Chauraha, Lucknow',
        category: 'hospital',
        distanceKm: 4.7,
        verified: false,
        verificationStatus: 'pending',
        digitalTokensEnabled: false,
        openHours: '9:30 AM – 7:30 PM',
        phone: '+91 98390 11223',
        sourceType: 'institution',
        paused: false,
        pauseReason: '',
        thresholds: { low: 15, moderate: 30, high: 60 },
        lastUpdated: minAgo(12),
        submittedBy: 'Dr. Neha Verma',
        submittedAt: minAgo(140),
        services: [
          { id: 'opd', name: 'Dental Check-up', peopleWaiting: 3, activeCounters: 1, totalCounters: 2, avgServiceTime: 10, currentToken: 14, nextToken: 18, arrivalRate: 0.9, dailyServed: 18 }
        ],
        hourlyBase: 20,
        totalVisitsToday: 18,
        historyNote: 'Awaiting Admin verification before appearing in public visitor results.'
      }
    ];

    // Attach generated hourly & weekly prediction curves
    places.forEach((p) => {
      p.hourlyProfile = makeHourlyProfile(p.category, p.hourlyBase);
      p.weeklyProfile = makeWeeklyProfile(p.category, p.hourlyBase);
    });

    // Seed digital tokens (live queue tracking examples)
    const tokens = [
      { id: 'tk-1', number: 100, placeId: 'lko-city-care', serviceId: 'opd', holderName: 'Rohan S.', phone: '', status: 'completed', isMine: false, createdAt: minAgo(40), completedAt: minAgo(18) },
      { id: 'tk-2', number: 101, placeId: 'lko-city-care', serviceId: 'opd', holderName: 'Meera D.', phone: '', status: 'completed', isMine: false, createdAt: minAgo(32), completedAt: minAgo(8) },
      { id: 'tk-3', number: 102, placeId: 'lko-city-care', serviceId: 'opd', holderName: 'Anil K.', phone: '', status: 'serving', isMine: false, createdAt: minAgo(25) },
      { id: 'tk-4', number: 103, placeId: 'lko-city-care', serviceId: 'opd', holderName: 'Priya M.', phone: '', status: 'waiting', isMine: false, createdAt: minAgo(19) },
      { id: 'tk-5', number: 104, placeId: 'lko-city-care', serviceId: 'opd', holderName: 'Sandeep R.', phone: '', status: 'waiting', isMine: false, createdAt: minAgo(14) },
      { id: 'tk-6', number: 105, placeId: 'lko-city-care', serviceId: 'opd', holderName: 'Kavita N.', phone: '', status: 'waiting', isMine: false, createdAt: minAgo(10) },
      { id: 'tk-7', number: 106, placeId: 'lko-city-care', serviceId: 'opd', holderName: 'Deepak T.', phone: '', status: 'waiting', isMine: false, createdAt: minAgo(6) },
      { id: 'tk-8', number: 107, placeId: 'lko-city-care', serviceId: 'opd', holderName: 'Asha G.', phone: '', status: 'waiting', isMine: false, createdAt: minAgo(3) },

      { id: 'tk-9', number: 73, placeId: 'lko-sbi-hazrat', serviceId: 'cash', holderName: 'Rajesh P.', phone: '', status: 'serving', isMine: false, createdAt: minAgo(20) },
      { id: 'tk-10', number: 74, placeId: 'lko-sbi-hazrat', serviceId: 'cash', holderName: 'Farhan A.', phone: '', status: 'waiting', isMine: false, createdAt: minAgo(15) },
      { id: 'tk-11', number: 75, placeId: 'lko-sbi-hazrat', serviceId: 'cash', holderName: 'Nitin V.', phone: '', status: 'waiting', isMine: false, createdAt: minAgo(11) },
      { id: 'tk-12', number: 76, placeId: 'lko-sbi-hazrat', serviceId: 'cash', holderName: 'Sunita B.', phone: '', status: 'waiting', isMine: false, createdAt: minAgo(7) }
    ];

    // Seed community reports
    const reports = [
      {
        id: 'rep-1',
        placeId: 'lko-civil-hospital',
        serviceId: 'opd',
        level: 'heavy',
        observedWait: 70,
        note: 'About 35+ people standing outside Room 4 OPD.',
        reporterName: 'Aditi Mishra',
        reporterId: 'vis-102',
        verifiedVisitor: true,
        status: 'verified',
        createdAt: minAgo(14),
        duplicateFlag: false
      },
      {
        id: 'rep-2',
        placeId: 'lko-bob-aliganj',
        serviceId: 'cash',
        level: 'moderate',
        observedWait: 25,
        note: 'Two cash counters active right now, moving steadily.',
        reporterName: 'Vikram Singh',
        reporterId: 'vis-118',
        verifiedVisitor: false,
        status: 'pending',
        createdAt: minAgo(18),
        duplicateFlag: false
      },
      {
        id: 'rep-3',
        placeId: 'lko-metro-diag',
        serviceId: 'reg',
        level: 'heavy',
        observedWait: 68,
        note: 'Registration hall is quite full after morning blood tests.',
        reporterName: 'Shruti Jain',
        reporterId: 'vis-209',
        verifiedVisitor: true,
        status: 'verified',
        createdAt: minAgo(9),
        duplicateFlag: false
      },
      {
        id: 'rep-4',
        placeId: 'lko-city-care',
        serviceId: 'opd',
        level: 'low',
        observedWait: 14,
        note: 'Got seen quickly, both OPD doctors are seated.',
        reporterName: 'Arjun Patel',
        reporterId: 'vis-301',
        verifiedVisitor: true,
        status: 'verified',
        createdAt: minAgo(11),
        duplicateFlag: false
      }
    ];

    // Seed complaints / discrepancy tickets
    const complaints = [
      {
        id: 'cmp-1',
        placeId: 'lko-bob-aliganj',
        reporterName: 'Karan Srivastava',
        category: 'Outdated Queue Info',
        description: 'Dashboard showed 18 min wait, but counter 2 went on lunch break for 25 mins without updating status.',
        status: 'open',
        adminNote: '',
        createdAt: minAgo(55)
      },
      {
        id: 'cmp-2',
        placeId: 'lko-civil-hospital',
        reporterName: 'Pooja Tiwari',
        category: 'Long Wait / Counter Closed',
        description: 'Only 3 of 5 registration/OPD windows were open during peak morning rush.',
        status: 'in_review',
        adminNote: 'Contacted OPD nodal desk to encourage onboarding on WaitWise staff dashboard.',
        createdAt: minAgo(190)
      }
    ];

    // Seed notifications
    const notifications = [
      {
        id: 'ntf-1',
        type: 'alt',
        title: 'Less crowded alternative available',
        message: 'City Care Hospital (~15 min wait) is ~25 min faster than Central Health Clinic for OPD.',
        placeId: 'lko-city-care',
        read: false,
        createdAt: minAgo(5)
      },
      {
        id: 'ntf-2',
        type: 'alert',
        title: 'Queue surge at Metro Diagnostic',
        message: 'Registration wait climbed to ~70+ min. Apex PathLab is ~8 min nearby.',
        placeId: 'lko-metro-diag',
        read: false,
        createdAt: minAgo(12)
      },
      {
        id: 'ntf-3',
        type: 'info',
        title: 'Live queue alerts enabled',
        message: 'Bookmark regular hospitals or banks to track live waits and receive approaching-turn notifications.',
        placeId: null,
        read: true,
        createdAt: minAgo(25)
      }
    ];

    // Realistic map landmarks & metadata enrichment per city
    const CITY_MAPS = {
      lucknow: {
        riverPath: 'M -5 54 Q 24 44, 48 50 T 105 38',
        roads: [
          'M 0 32 L 100 32',
          'M 0 68 L 100 60',
          'M 32 0 L 38 100',
          'M 64 0 L 60 100',
          'M 12 10 L 88 86'
        ],
        landmarks: [
          { label: 'Hazratganj', x: 48, y: 47 },
          { label: 'Gomti Nagar', x: 76, y: 39 },
          { label: 'Aliganj', x: 42, y: 20 },
          { label: 'Indira Nagar', x: 67, y: 21 },
          { label: 'Qaiserbagh', x: 30, y: 48 },
          { label: 'Transport Nagar', x: 24, y: 80 },
          { label: 'Gomti River', x: 84, y: 48, isRiver: true }
        ]
      },
      delhi: {
        riverPath: 'M 74 -5 Q 70 30, 78 58 T 84 105',
        roads: ['M 0 30 L 100 30', 'M 0 65 L 100 65', 'M 42 0 L 42 100', 'M 10 90 L 85 10'],
        landmarks: [
          { label: 'Connaught Place', x: 44, y: 32 },
          { label: 'ITO', x: 62, y: 36 },
          { label: 'Saket', x: 38, y: 74 },
          { label: 'Yamuna', x: 82, y: 55, isRiver: true }
        ]
      },
      bengaluru: {
        riverPath: 'M -5 78 Q 35 72, 65 82 T 105 70',
        roads: ['M 0 36 L 100 32', 'M 0 60 L 100 56', 'M 35 0 L 40 100', 'M 68 0 L 62 100'],
        landmarks: [
          { label: 'Indiranagar', x: 64, y: 36 },
          { label: 'Koramangala', x: 54, y: 66 },
          { label: 'MG Road', x: 36, y: 42 },
          { label: 'Bellandur Lake', x: 82, y: 74, isRiver: true }
        ]
      },
      jaipur: {
        riverPath: 'M -5 22 Q 40 14, 78 24 T 105 18',
        roads: ['M 0 42 L 100 42', 'M 0 70 L 100 68', 'M 48 0 L 48 100'],
        landmarks: [
          { label: 'Pink City', x: 44, y: 34 },
          { label: 'Malviya Nagar', x: 58, y: 68 },
          { label: 'C-Scheme', x: 38, y: 54 }
        ]
      }
    };

    const REALISTIC_META = {
      'lko-city-care':     { x: 49, y: 44, rating: 4.6, reviews: 342, openHour: 8, closeHour: 20, facilities: ['AC Waiting Hall', 'Wheelchair Access', 'Pharmacy Inside', 'UPI / Card'] },
      'lko-central-clinic':{ x: 43, y: 22, rating: 4.4, reviews: 186, openHour: 8.5, closeHour: 19.5, facilities: ['Digital Token TV', 'Parking', 'Senior Citizen Desk'] },
      'lko-civil-hospital':{ x: 31, y: 49, rating: 3.9, reviews: 1240, openHour: 8, closeHour: 14, facilities: ['Govt Subsidized', 'Emergency 24x7', 'Wheelchair Access'] },
      'lko-metro-diag':    { x: 77, y: 35, rating: 4.5, reviews: 428, openHour: 7, closeHour: 20, facilities: ['Home Collection', 'Online Reports', 'AC Waiting Hall', 'Parking'] },
      'lko-apex-lab':      { x: 66, y: 23, rating: 4.7, reviews: 215, openHour: 7.5, closeHour: 19.5, facilities: ['Express Reports', 'Online Reports', 'UPI / Card'] },
      'lko-sbi-hazrat':    { x: 52, y: 50, rating: 4.0, reviews: 512, openHour: 10, closeHour: 16, facilities: ['Token Display', 'ATM Lobby', 'Senior Citizen Desk'] },
      'lko-hdfc-gomti':    { x: 74, y: 44, rating: 4.5, reviews: 279, openHour: 9.5, closeHour: 16.5, facilities: ['Priority Desk', 'AC Waiting Hall', 'Valet Parking'] },
      'lko-bob-aliganj':   { x: 37, y: 25, rating: 3.8, reviews: 164, openHour: 10, closeHour: 16, facilities: ['Cash Deposit Machine', 'ATM Lobby', 'Passbook Kiosk'] },
      'lko-rto-office':    { x: 24, y: 78, rating: 3.7, reviews: 690, openHour: 10, closeHour: 17, facilities: ['Biometric Desk', 'Helpdesk', 'Parking'] },
      'lko-jsk-centre':    { x: 40, y: 58, rating: 4.2, reviews: 204, openHour: 9.5, closeHour: 17, facilities: ['Aadhaar Biometric', 'Token Display', 'Drinking Water'] },
      'lko-dastarkhwan':   { x: 79, y: 49, rating: 4.6, reviews: 885, openHour: 12, closeHour: 23, facilities: ['Family Seating', 'AC Dining', 'Valet Parking', 'UPI / Card'] },
      'lko-awadh-bistro':  { x: 45, y: 41, rating: 4.8, reviews: 612, openHour: 11.5, closeHour: 22.5, facilities: ['Live Waitlist', 'Kids Friendly', 'Rooftop Tables'] },
      'lko-sunrise-dental':{ x: 54, y: 14, rating: 4.5, reviews: 42, openHour: 9.5, closeHour: 19.5, facilities: ['Digital X-Ray', 'AC Waiting Hall'] },
      'del-safdar-clinic': { x: 39, y: 72, rating: 4.6, reviews: 530, openHour: 8, closeHour: 20, facilities: ['AC Waiting Hall', 'Online Reports', 'Parking'] },
      'del-pnb-cp':        { x: 45, y: 31, rating: 4.1, reviews: 390, openHour: 10, closeHour: 16, facilities: ['Token Display', 'ATM Lobby'] },
      'del-passport-seva': { x: 61, y: 37, rating: 4.3, reviews: 1120, openHour: 9, closeHour: 17, facilities: ['Security Check', 'AC Waiting Hall', 'Helpdesk'] },
      'blr-indiranagar-clinic': { x: 63, y: 35, rating: 4.7, reviews: 410, openHour: 8, closeHour: 21, facilities: ['Pharmacy Inside', 'Digital Token TV', 'Parking'] },
      'blr-mtr-style':     { x: 53, y: 65, rating: 4.6, reviews: 980, openHour: 11, closeHour: 23, facilities: ['Family Seating', 'Quick Takeaway', 'UPI / Card'] },
      'jpr-diag':          { x: 58, y: 66, rating: 4.5, reviews: 245, openHour: 7, closeHour: 20, facilities: ['Online Reports', 'Home Collection', 'Parking'] }
    };

    const FACILITY_DEFAULTS = {
      hospital: ['AC Waiting Hall', 'Wheelchair Access', 'Pharmacy Inside'],
      bank: ['Token Display', 'ATM Lobby', 'Senior Citizen Desk'],
      government: ['Helpdesk', 'Drinking Water', 'Parking'],
      restaurant: ['AC Dining', 'Family Seating', 'UPI / Card'],
      diagnostic: ['Online Reports', 'AC Waiting Hall', 'UPI / Card']
    };

    places.forEach((p, idx) => {
      const m = REALISTIC_META[p.id];
      p.mapX = m ? m.x : 22 + ((idx * 17) % 60);
      p.mapY = m ? m.y : 22 + ((idx * 23) % 56);
      p.rating = m ? m.rating : Number((4.0 + (idx % 7) * 0.1).toFixed(1));
      p.reviews = m ? m.reviews : 48 + idx * 19;
      p.openHour = m ? m.openHour : 9;
      p.closeHour = m ? m.closeHour : 19;
      p.facilities = m ? m.facilities : (FACILITY_DEFAULTS[p.category] || []);
      // Realistic urban travel time estimate (~3.5 min/km + 3 min signal buffer)
      p.travelMinutes = Math.max(4, Math.round(p.distanceKm * 3.4 + 2));
    });

    // Activity Log
    const activityLog = [
      { id: 'act-1', kind: 'institution', text: 'City Care Hospital updated OPD queue to 5 waiting (2 active counters).', time: minAgo(3) },
      { id: 'act-2', kind: 'institution', text: 'State Bank – Hazratganj published Cash Deposit wait update (20 waiting).', time: minAgo(2) },
      { id: 'act-3', kind: 'report', text: 'Verified visitor reported Heavy crowd at Metro Diagnostic Centre.', time: minAgo(9) },
      { id: 'act-4', kind: 'admin', text: 'Sunrise Dental & Care Clinic submitted institution verification request.', time: minAgo(140) }
    ];

    return {
      version: 2,
      selectedCity: 'lucknow',
      visitorId: 'vis-demo-me',
      user: null, // { name, email, role, initials }
      savedPlaceIds: ['lko-city-care', 'lko-hdfc-gomti'],
      compareIds: [],
      modelConfig: { ...DEFAULT_MODEL_CONFIG },
      cityMaps: CITY_MAPS,
      places,
      tokens,
      reports,
      complaints,
      notifications,
      activityLog
    };
  }

  window.WAITWISE_DATA = {
    CATEGORIES,
    CITIES,
    HOUR_LABELS,
    DAY_LABELS,
    DEFAULT_MODEL_CONFIG,
    createSeedState
  };
})();
