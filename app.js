/* ==========================================================================
   WaitWise – Focused Working Flow
   1. Ask visitor what they want (NO institutions shown beforehand)
   2. Simply list matching institutions
   3. Inside selected institution: waiting list, live wait time, formula,
      enter visitor details & get token, crowd report, best time chart
   4. Clean Staff panel so queues & tokens work live across tabs
   ========================================================================== */

(function () {
  const { CATEGORIES, CITIES } = window.WAITWISE_DATA;
  const ENGINE = window.WAITWISE_ENGINE;
  const STORE = window.WAITWISE_STORE;

  const SERVICE_OPTIONS = {
    hospital: ['Any service', 'OPD', 'Registration', 'Pharmacy'],
    bank: ['Any service', 'Cash Deposit', 'Account Services', 'Passbook & KYC'],
    government: ['Any service', 'Driving License', 'Vehicle RC Desk', 'Aadhaar Update', 'Income / Caste Cert'],
    restaurant: ['Any service', 'Table for 2–4', 'Family Booth'],
    diagnostic: ['Any service', 'Registration', 'Sample Collection', 'X-Ray & Scan']
  };

  const ACCOUNTS_KEY = 'waitwise_accounts_v1';
  const SESSION_KEY = 'waitwise_session_v1';

  function loadAccounts() {
    try {
      const raw = localStorage.getItem(ACCOUNTS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveAccounts(list) {
    try {
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(list));
    } catch (e) {}
  }

  function loadSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function saveSession(session) {
    try {
      if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      else localStorage.removeItem(SESSION_KEY);
    } catch (e) {}
  }

  // Self-contained deterministic salted hash (works offline & on file://)
  function hashPassword(email, password) {
    const input = `ww_salt_2026::${email.toLowerCase().trim()}::${password}`;
    let h1 = 0xdeadbeef;
    let h2 = 0x41c6ce57;
    for (let i = 0; i < input.length; i++) {
      const ch = input.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
  }

  const initialSession = loadSession();

  const ui = {
    session: initialSession, // { id, name, email, role } | null
    authScreen: 'login',     // Always start on dual Sign In page ('login' | 'signup')
    signupRole: 'visitor',
    signupError: '',
    visitorLoginError: '',
    staffLoginError: '',
    authNotice: '',
    prefillEmail: '',
    step: 'ask',             // 'ask' | 'list' | 'detail'
    // Visitor selections (cascading: City -> Area -> Institute Name)
    city: 'lucknow',
    area: '',
    category: 'all',
    selectedPlaceId: '',
    // Inside selected institution
    placeId: null,
    serviceIdx: 0,
    reportLevel: 'moderate',
    // Staff panel state
    staffPlaceId: 'lko-city-care',
    staffServiceIdx: 0,
    staffCreateOpen: false,
    staffCreateCity: 'lucknow',
    staffCreateAreaMode: 'existing', // 'existing' | 'new'
    staffCreateArea: '',
    staffCreateError: '',
    staffDraft: { name: '', category: 'hospital', address: '', openHours: '9:00 AM – 6:00 PM', serviceName: 'Registration, OPD' }
  };

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(text, type = 'info') {
    const stack = document.getElementById('ww-toasts');
    if (!stack || !text) return;
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = text;
    stack.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }

  function badge(crowd) {
    return `<span class="badge badge-${crowd.key}">${esc(crowd.label)}</span>`;
  }

  function formatETA(minutes) {
    if (minutes === null || minutes === undefined) return '--';
    const d = new Date(Date.now() + minutes * 60000);
    return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
  }

  function timeAgo(ts) {
    if (!ts) return 'just now';
    const m = Math.max(0, Math.floor((Date.now() - ts) / 60000));
    if (m < 1) return 'just now';
    if (m < 60) return `${m}m ago`;
    return `${Math.floor(m / 60)}h ago`;
  }

  // ---------------- Header (strictly role-isolated after login) ----------------
  function renderHeader() {
    const header = document.getElementById('ww-header');
    const sess = ui.session;

    let rightHtml = '';
    if (sess) {
      rightHtml = `
        <div class="user-session-bar">
          <span class="session-pill ${sess.role === 'staff' ? 'staff' : ''}">
            <span class="session-name">${esc(sess.name)} ·</span>
            <span>${sess.role === 'staff' ? 'Staff' : 'Visitor'}</span>
          </span>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-logout">Logout</button>
        </div>
      `;
    } else {
      rightHtml = `
        <div class="user-session-bar">
          ${ui.authScreen === 'login'
            ? `<button type="button" class="btn btn-secondary btn-sm" id="btn-go-signup">Create Account</button>`
            : `<button type="button" class="btn btn-secondary btn-sm" id="btn-go-login">← Back to Sign In</button>`}
        </div>
      `;
    }

    header.innerHTML = `
      <div class="topbar-inner">
        <div class="brand" id="ww-brand-home" title="Home">
          <div class="brand-mark">W</div>
          <div>
            <div class="brand-title">WaitWise</div>
            <div class="brand-sub">Know Before You Go</div>
          </div>
        </div>
        ${rightHtml}
      </div>
    `;

    header.querySelector('#ww-brand-home').addEventListener('click', () => {
      if (ui.session && ui.session.role === 'visitor') {
        ui.step = 'ask';
        ui.placeId = null;
        renderAll(STORE.getState());
      } else if (ui.session && ui.session.role === 'staff') {
        renderAll(STORE.getState());
      }
    });

    const logoutBtn = header.querySelector('#btn-logout');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        saveSession(null);
        ui.session = null;
        ui.authScreen = 'login';
        ui.visitorLoginError = '';
        ui.staffLoginError = '';
        ui.authNotice = 'You have been signed out.';
        ui.step = 'ask';
        ui.placeId = null;
        renderAll(STORE.getState());
        showToast('Signed out successfully.', 'info');
      });
    }

    const goSignupBtn = header.querySelector('#btn-go-signup');
    if (goSignupBtn) {
      goSignupBtn.addEventListener('click', () => {
        ui.authScreen = 'signup';
        ui.signupError = '';
        ui.authNotice = '';
        renderAll(STORE.getState());
      });
    }

    const goLoginBtn = header.querySelector('#btn-go-login');
    if (goLoginBtn) {
      goLoginBtn.addEventListener('click', () => {
        ui.authScreen = 'login';
        ui.visitorLoginError = '';
        ui.staffLoginError = '';
        renderAll(STORE.getState());
      });
    }
  }

  // ---------------- Auth Screen 1: Fresh Registration (Generate Password) ----------------
  function renderSignupScreen(main) {
    const accounts = loadAccounts();
    main.innerHTML = `
      <div class="auth-page">
        <div class="auth-hero">
          <h1>Welcome to <span>WaitWise</span></h1>
          <p>${accounts.length === 0 ? 'First time here? Create your account and set your password to continue.' : 'Register a new Visitor or Staff account with its own password.'}</p>
        </div>

        <form class="auth-card auth-card-single" id="form-signup">
          <div class="auth-card-head">
            <div class="auth-icon-circle ${ui.signupRole}">${ui.signupRole === 'staff' ? 'S' : 'V'}</div>
            <div>
              <h2>Create Fresh Account</h2>
              <p>After registration, you'll be taken to the Visitor &amp; Staff Sign In page</p>
            </div>
          </div>

          ${ui.signupError ? `<div class="auth-error">${esc(ui.signupError)}</div>` : ''}

          <div class="field">
            <label>Register As *</label>
            <div class="auth-role-pick">
              <button type="button" class="choice-btn ${ui.signupRole === 'visitor' ? 'active' : ''}" data-su-role="visitor">Visitor</button>
              <button type="button" class="choice-btn ${ui.signupRole === 'staff' ? 'active' : ''}" data-su-role="staff">Staff</button>
            </div>
          </div>

          <div class="field">
            <label for="su-name">Full Name *</label>
            <input id="su-name" name="name" class="input" placeholder="Enter your full name" required />
          </div>

          <div class="field">
            <label for="su-email">Email or Username *</label>
            <input id="su-email" name="email" class="input" placeholder="e.g. aman@gmail.com or aman123" required />
          </div>

          <div class="form-row">
            <div class="field">
              <label for="su-pass">Generate Password *</label>
              <input id="su-pass" type="password" name="password" class="input" placeholder="Min. 4 characters" minlength="4" required />
            </div>
            <div class="field">
              <label for="su-confirm">Confirm Password *</label>
              <input id="su-confirm" type="password" name="confirmPassword" class="input" placeholder="Re-enter password" minlength="4" required />
            </div>
          </div>

          <label style="display:flex;align-items:center;gap:8px;font-size:0.82rem;color:var(--text-muted);cursor:pointer;">
            <input type="checkbox" id="su-show-pw" style="accent-color:var(--primary);" />
            Show password
          </label>

          <button type="submit" class="btn btn-primary btn-lg w-full">Create Account &amp; Continue to Sign In →</button>
        </form>

        <div class="auth-footer-link">Already have an account? <button type="button" class="link-btn" id="link-to-login">Back to Sign In page</button></div>
      </div>
    `;

    main.querySelectorAll('[data-su-role]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.signupRole = btn.getAttribute('data-su-role');
        renderSignupScreen(main);
      });
    });

    const showPw = main.querySelector('#su-show-pw');
    if (showPw) {
      showPw.addEventListener('change', (e) => {
        const type = e.target.checked ? 'text' : 'password';
        main.querySelector('#su-pass').type = type;
        main.querySelector('#su-confirm').type = type;
      });
    }

    const toLogin = main.querySelector('#link-to-login');
    if (toLogin) {
      toLogin.addEventListener('click', () => {
        ui.authScreen = 'login';
        ui.signupError = '';
        renderAll(STORE.getState());
      });
    }

    main.querySelector('#form-signup').addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const name = String(fd.get('name') || '').trim();
      const email = String(fd.get('email') || '').trim().toLowerCase();
      const password = String(fd.get('password') || '');
      const confirmPassword = String(fd.get('confirmPassword') || '');

      if (!name || !email) {
        ui.signupError = 'Please enter your name and email/username.';
        renderSignupScreen(main);
        return;
      }
      if (password.length < 4) {
        ui.signupError = 'Password must be at least 4 characters long.';
        renderSignupScreen(main);
        return;
      }
      if (password !== confirmPassword) {
        ui.signupError = 'Passwords do not match. Please re-enter them.';
        renderSignupScreen(main);
        return;
      }

      const list = loadAccounts();
      if (list.some((a) => a.email === email && a.role === ui.signupRole)) {
        ui.signupError = `A ${ui.signupRole} account with this email/username already exists. Please sign in.`;
        renderSignupScreen(main);
        return;
      }

      list.push({
        id: `usr-${Date.now().toString(36)}`,
        name,
        email,
        role: ui.signupRole,
        passwordHash: hashPassword(email, password),
        createdAt: Date.now()
      });
      saveAccounts(list);

      // Go straight to the dual Sign In page (Visitor or Staff)
      ui.signupError = '';
      ui.visitorLoginError = '';
      ui.staffLoginError = '';
      ui.prefillEmail = email;
      ui.authNotice = `Account created for ${name} as ${ui.signupRole.toUpperCase()}! Now sign in below.`;
      ui.authScreen = 'login';
      renderAll(STORE.getState());
      showToast('Account created! Please sign in.', 'success');
    });
  }

  // ---------------- Auth Screen 2: Dual Sign In (Visitor OR Staff) ----------------
  function renderDualLoginScreen(main) {
    const accounts = loadAccounts();
    const hasVisitor = accounts.some((a) => a.role === 'visitor');
    const hasStaff = accounts.some((a) => a.role === 'staff');

    main.innerHTML = `
      <div class="auth-page">
        <div class="auth-hero">
          <h1>Sign in to <span>WaitWise</span></h1>
          <p>Choose whether you want to enter as a <strong>Visitor</strong> or <strong>Staff</strong> member.</p>
        </div>

        ${ui.authNotice ? `<div class="auth-success" style="margin-bottom:18px;text-align:center;">${esc(ui.authNotice)}</div>` : ''}

        <div class="auth-dual-grid">
          <form class="auth-card visitor-card" id="form-login-visitor">
            <div class="auth-card-head">
              <div class="auth-icon-circle visitor">V</div>
              <div>
                <h2>Sign in as Visitor</h2>
                <p>See only Visitor section (Area, Institute, Registration &amp; Queue)</p>
              </div>
            </div>

            ${ui.visitorLoginError ? `<div class="auth-error">${esc(ui.visitorLoginError)}</div>` : ''}

            <div class="field">
              <label for="lv-email">Email or Username</label>
              <input id="lv-email" name="email" class="input" placeholder="Enter visitor email/username" value="${hasVisitor && ui.signupRole === 'visitor' ? esc(ui.prefillEmail) : ''}" required />
            </div>

            <div class="field">
              <label for="lv-pass">Password</label>
              <input id="lv-pass" type="password" name="password" class="input" placeholder="Enter your password" required />
            </div>

            <button type="submit" class="btn btn-primary w-full">Sign in as Visitor →</button>
          </form>

          <form class="auth-card staff-card" id="form-login-staff">
            <div class="auth-card-head">
              <div class="auth-icon-circle staff">S</div>
              <div>
                <h2>Sign in as Staff</h2>
                <p>See only Staff section (Queue Control, Counters &amp; Tokens)</p>
              </div>
            </div>

            ${ui.staffLoginError ? `<div class="auth-error">${esc(ui.staffLoginError)}</div>` : ''}

            <div class="field">
              <label for="ls-email">Email or Username</label>
              <input id="ls-email" name="email" class="input" placeholder="Enter staff email/username" value="${hasStaff && ui.signupRole === 'staff' ? esc(ui.prefillEmail) : ''}" required />
            </div>

            <div class="field">
              <label for="ls-pass">Password</label>
              <input id="ls-pass" type="password" name="password" class="input" placeholder="Enter your password" required />
            </div>

            <button type="submit" class="btn btn-primary w-full" style="background:#2563eb;">Sign in as Staff →</button>
          </form>
        </div>

        <div class="auth-footer-link">
          New to WaitWise or need a ${!hasStaff ? 'Staff' : !hasVisitor ? 'Visitor' : 'new'} account?
          <button type="button" class="link-btn" id="link-to-signup">Create fresh account &amp; generate password</button>
        </div>
      </div>
    `;

    main.querySelector('#link-to-signup').addEventListener('click', () => {
      ui.signupRole = !hasStaff ? 'staff' : 'visitor';
      ui.signupError = '';
      ui.authNotice = '';
      ui.authScreen = 'signup';
      renderAll(STORE.getState());
    });

    function handleLogin(role, formEl) {
      const fd = new FormData(formEl);
      const email = String(fd.get('email') || '').trim().toLowerCase();
      const password = String(fd.get('password') || '');
      const list = loadAccounts();
      const match = list.find((a) => a.email === email && a.role === role);

      if (!match) {
        const otherRole = role === 'staff' ? 'visitor' : 'staff';
        const existsInOther = list.some((a) => a.email === email && a.role === otherRole);
        const msg = existsInOther
          ? `This email/username is registered as ${otherRole.toUpperCase()}, not ${role.toUpperCase()}. Please use the ${otherRole === 'staff' ? 'Staff' : 'Visitor'} sign-in card or create a ${role} account.`
          : `No ${role === 'staff' ? 'Staff' : 'Visitor'} account found for "${email}". Click "Create fresh account" below to register first.`;
        if (role === 'staff') ui.staffLoginError = msg;
        else ui.visitorLoginError = msg;
        renderDualLoginScreen(main);
        return;
      }

      if (match.passwordHash !== hashPassword(email, password)) {
        const msg = 'Incorrect password. Please try again.';
        if (role === 'staff') ui.staffLoginError = msg;
        else ui.visitorLoginError = msg;
        renderDualLoginScreen(main);
        return;
      }

      const session = { id: match.id, name: match.name, email: match.email, role: match.role };
      saveSession(session);
      ui.session = session;
      ui.visitorLoginError = '';
      ui.staffLoginError = '';
      ui.authNotice = '';
      ui.step = 'ask';
      ui.placeId = null;
      renderAll(STORE.getState());
      showToast(`Signed in as ${match.name} (${role === 'staff' ? 'Staff' : 'Visitor'})`, 'success');
    }

    main.querySelector('#form-login-visitor').addEventListener('submit', (e) => {
      e.preventDefault();
      handleLogin('visitor', e.target);
    });

    main.querySelector('#form-login-staff').addEventListener('submit', (e) => {
      e.preventDefault();
      handleLogin('staff', e.target);
    });
  }

  // ---------------- Active Token Banner ----------------
  function renderMyTokenBanner(state) {
    const myTokens = STORE.getMyActiveTokens();
    if (!myTokens.length) return '';
    return myTokens
      .map((tk) => {
        const p = state.places.find((x) => x.id === tk.placeId);
        const s = p && p.services.find((x) => x.id === tk.serviceId);
        if (!p || !s) return '';
        const eta = ENGINE.predictTokenETA(p, s, tk, state.tokens, state.reports, state.modelConfig);
        return `
          <div class="my-token-banner ${tk.status === 'serving' ? 'serving' : ''}">
            <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;">
              <div class="my-token-num">#${tk.number}</div>
              <div>
                <div style="font-weight:700;font-size:1rem;">${esc(p.name)} · ${esc(s.name)}</div>
                <div style="font-size:0.84rem;opacity:0.92;">
                  ${tk.status === 'serving'
                    ? 'Your token is being served now! Please proceed to the counter.'
                    : `${esc(tk.holderName)} · ${eta.aheadCount} ahead · Est. wait ~${eta.etaMinutes ?? '--'} min (${formatETA(eta.etaMinutes)})`}
                </div>
              </div>
            </div>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-sm" style="background:rgba(255,255,255,0.18);color:#fff;border-color:rgba(255,255,255,0.3);" data-open-place="${p.id}">View Waiting List</button>
              <button type="button" class="btn btn-sm" style="background:rgba(0,0,0,0.22);color:#fff;" data-cancel-token="${tk.id}">Cancel</button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  // ---------------- Step 1: Select Area & Institute Name ----------------
  function getCityAreas(state, cityId) {
    const set = new Set();
    state.places
      .filter((p) => p.verificationStatus === 'verified' && p.city === cityId)
      .forEach((p) => set.add(p.area));
    return Array.from(set).sort();
  }

  function getFilteredDropdownPlaces(state) {
    return state.places
      .filter((p) => {
        if (p.verificationStatus !== 'verified') return false;
        if (p.city !== ui.city) return false;
        if (ui.area && p.area !== ui.area) return false;
        if (ui.category !== 'all' && p.category !== ui.category) return false;
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  function openInstituteDetail(state, placeId) {
    const place = state.places.find((p) => p.id === placeId);
    if (!place) return;
    ui.placeId = placeId;
    // Default to Registration service if available, otherwise first service
    const regIdx = place.services.findIndex((s) => s.id === 'reg' || s.name.toLowerCase().includes('registration'));
    ui.serviceIdx = regIdx >= 0 ? regIdx : 0;
    ui.step = 'detail';
    renderAll(state);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderAskScreen(main, state) {
    const areas = getCityAreas(state, ui.city);
    if (ui.area && !areas.includes(ui.area)) ui.area = '';

    const matchingForDropdown = getFilteredDropdownPlaces(state);
    if (ui.selectedPlaceId && !matchingForDropdown.some((p) => p.id === ui.selectedPlaceId)) {
      ui.selectedPlaceId = '';
    }

    const canSubmit = Boolean(ui.area || ui.selectedPlaceId);

    main.innerHTML = `
      <div class="ask-wrapper">
        ${renderMyTokenBanner(state)}

        <div class="ask-heading">
          <h1>Know before you go.<br/><span>Select your place.</span></h1>
          <p>Choose your area and institute name to enter registration, live waiting list, and wait time.</p>
        </div>

        <form class="ask-card" id="form-ask">
          <div class="form-row">
            <div class="field">
              <label for="ask-city"><span class="step-num">1</span> City</label>
              <select id="ask-city" class="select">
                ${CITIES.map((c) => `<option value="${c.id}" ${ui.city === c.id ? 'selected' : ''}>${esc(c.name)}, ${esc(c.state)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="ask-category">Type (Optional)</label>
              <select id="ask-category" class="select">
                ${CATEGORIES.map((c) => `<option value="${c.id}" ${ui.category === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="field">
            <label for="ask-area"><span class="step-num">2</span> Select Area *</label>
            <select id="ask-area" class="select">
              <option value="">-- Choose your area --</option>
              ${areas.map((a) => `<option value="${esc(a)}" ${ui.area === a ? 'selected' : ''}>${esc(a)}</option>`).join('')}
            </select>
          </div>

          <div class="field">
            <label for="ask-institute"><span class="step-num">3</span> Select Name of Institute *</label>
            <select id="ask-institute" class="select" ${!ui.area ? 'disabled' : ''}>
              <option value="">${!ui.area ? '-- First select an area above --' : '-- Choose an institute (or see all in area) --'}</option>
              ${matchingForDropdown
                .map((p) => `<option value="${p.id}" ${ui.selectedPlaceId === p.id ? 'selected' : ''}>${esc(p.name)}</option>`)
                .join('')}
            </select>
          </div>

          <button type="submit" class="btn btn-primary btn-lg w-full" ${!canSubmit ? 'disabled' : ''}>
            ${ui.selectedPlaceId ? 'Enter Institute & Registration →' : ui.area ? `Show Institutes in ${esc(ui.area)} →` : 'Select Area to Continue'}
          </button>
        </form>
      </div>
    `;

    main.querySelector('#ask-city').addEventListener('change', (e) => {
      ui.city = e.target.value;
      ui.area = '';
      ui.selectedPlaceId = '';
      renderAskScreen(main, STORE.getState());
    });

    main.querySelector('#ask-category').addEventListener('change', (e) => {
      ui.category = e.target.value;
      ui.selectedPlaceId = '';
      renderAskScreen(main, STORE.getState());
    });

    main.querySelector('#ask-area').addEventListener('change', (e) => {
      ui.area = e.target.value;
      ui.selectedPlaceId = '';
      renderAskScreen(main, STORE.getState());
    });

    main.querySelector('#ask-institute').addEventListener('change', (e) => {
      ui.selectedPlaceId = e.target.value;
      renderAskScreen(main, STORE.getState());
    });

    main.querySelector('#form-ask').addEventListener('submit', (e) => {
      e.preventDefault();
      STORE.setCity(ui.city);
      if (ui.selectedPlaceId) {
        openInstituteDetail(STORE.getState(), ui.selectedPlaceId);
      } else if (ui.area) {
        ui.step = 'list';
        renderAll(STORE.getState());
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });

    bindBannerActions(main);
  }

  // ---------------- Step 2: Institutes in Selected Area ----------------
  function getMatchingPlaces(state) {
    return getFilteredDropdownPlaces(state)
      .map((place) => {
        const svc = place.services[0];
        const prediction = ENGINE.predictServiceWait(place, svc, state.reports, state.modelConfig);
        return { place, service: svc, prediction };
      })
      .sort((a, b) => {
        const wa = a.prediction.paused ? 999 : a.prediction.waitMinutes;
        const wb = b.prediction.paused ? 999 : b.prediction.waitMinutes;
        return wa - wb;
      });
  }

  function renderListScreen(main, state) {
    const cityObj = CITIES.find((c) => c.id === ui.city);
    const matches = getMatchingPlaces(state);

    const rowsHtml = matches.length
      ? matches
          .map(
            ({ place, service, prediction }) => `
            <div class="inst-row-card" data-open-place="${place.id}">
              <div>
                <div class="inst-row-name">${esc(place.name)}</div>
                <div class="inst-row-meta">
                  ${esc(place.area)} · ${place.distanceKm} km · ${esc(place.services.map((s) => s.name).join(', '))}
                </div>
              </div>
              <div class="inst-row-right">
                ${badge(prediction.crowd)}
                <div>
                  <div class="wait-big">${prediction.paused ? 'Paused' : `~${prediction.waitMinutes} min`}</div>
                  <div class="wait-sub">${service.peopleWaiting} waiting</div>
                </div>
                <button type="button" class="btn btn-primary btn-sm" data-open-place="${place.id}">Enter →</button>
              </div>
            </div>
          `
          )
          .join('')
      : `
        <div class="empty-box">
          <h3 style="color:var(--text);margin-bottom:6px;">No institutes found in ${esc(ui.area || 'this area')}</h3>
          <p style="font-size:0.88rem;margin-bottom:14px;">Try changing the type or choosing another area.</p>
          <button type="button" class="btn btn-primary btn-sm" id="btn-change-search">Change Selection</button>
        </div>
      `;

    main.innerHTML = `
      ${renderMyTokenBanner(state)}

      <div class="section-top">
        <div>
          <h2>Institutes in ${esc(ui.area || (cityObj ? cityObj.name : ''))}</h2>
          <p class="section-sub">
            ${esc(cityObj ? cityObj.name : '')} · ${matches.length} institute${matches.length === 1 ? '' : 's'} · Click <strong>Enter</strong> for registration, waiting list &amp; details.
          </p>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" id="btn-change-search">← Change Area / Institute</button>
      </div>

      <div class="inst-list">${rowsHtml}</div>
    `;

    const changeBtn = main.querySelector('#btn-change-search');
    if (changeBtn) {
      changeBtn.addEventListener('click', () => {
        ui.step = 'ask';
        renderAll(STORE.getState());
      });
    }

    main.querySelectorAll('[data-open-place]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        openInstituteDetail(STORE.getState(), el.getAttribute('data-open-place'));
      });
    });

    bindBannerActions(main);
  }

  // ---------------- Step 3: Inside Selected Institute ----------------
  function renderDetailScreen(main, state) {
    const place = state.places.find((p) => p.id === ui.placeId);
    if (!place) {
      ui.step = 'list';
      renderListScreen(main, state);
      return;
    }
    if (ui.serviceIdx >= place.services.length) ui.serviceIdx = 0;
    const service = place.services[ui.serviceIdx];
    const pred = ENGINE.predictServiceWait(place, service, state.reports, state.modelConfig);
    const alts = ENGINE.findAlternatives(place, service, state.places, state.reports, state.modelConfig);
    const forecast = ENGINE.buildDayForecast(place, (new Date().getDay() + 6) % 7, ui.serviceIdx, state.reports, state.modelConfig);
    const maxSlot = Math.max(20, ...forecast.slots.map((s) => s.waitMinutes));

    // Real waiting list tokens for this institute + service
    const svcTokens = state.tokens
      .filter((t) => t.placeId === place.id && t.serviceId === service.id && t.status !== 'cancelled')
      .sort((a, b) => a.number - b.number);
    const servingToken = svcTokens.find((t) => t.status === 'serving');
    const waitingTokens = svcTokens.filter((t) => t.status === 'waiting');
    const recentCompleted = svcTokens.filter((t) => t.status === 'completed' || t.status === 'skipped').slice(-3);

    const waitingListHtml = `
      ${recentCompleted
        .map(
          (tk) => `
          <div class="queue-item completed">
            <div style="display:flex;align-items:center;gap:10px;">
              <span class="tk-num">#${tk.number}</span>
              <span>${esc(tk.holderName)}</span>
            </div>
            <span class="badge badge-neutral">${tk.status}</span>
          </div>
        `
        )
        .join('')}

      <div class="queue-item serving">
        <div style="display:flex;align-items:center;gap:10px;">
          <span class="tk-num">#${servingToken ? servingToken.number : service.currentToken}</span>
          <div>
            <div style="font-weight:700;">${esc(servingToken ? servingToken.holderName : 'Visitor at counter')}</div>
            <div style="font-size:0.74rem;color:var(--low);">At counter right now</div>
          </div>
        </div>
        <span class="badge badge-low">Being Served</span>
      </div>

      ${waitingTokens.length
        ? waitingTokens
            .map((tk, idx) => {
              const etaMin = pred.paused ? null : Math.max(1, Math.round(((idx + 1) * service.avgServiceTime) / Math.max(1, service.activeCounters)));
              return `
                <div class="queue-item ${tk.isMine ? 'mine' : ''}">
                  <div style="display:flex;align-items:center;gap:10px;">
                    <span class="tk-num">#${tk.number}</span>
                    <div>
                      <div style="font-weight:600;">${esc(tk.holderName)} ${tk.isMine ? '<span class="badge badge-info" style="margin-left:4px;">You</span>' : ''}</div>
                      <div style="font-size:0.74rem;color:var(--text-muted);">Position #${idx + 1} · Est. ~${etaMin ?? '--'} min${tk.note ? ` · ${esc(tk.note)}` : ''}</div>
                    </div>
                  </div>
                  ${tk.isMine
                    ? `<button type="button" class="btn btn-danger btn-sm" data-cancel-token="${tk.id}">Cancel</button>`
                    : `<span class="badge badge-moderate">Waiting</span>`}
                </div>
              `;
            })
            .join('')
        : `<div style="font-size:0.84rem;color:var(--text-muted);padding:10px 4px;">No digital tokens waiting right now. Total estimated walk-in queue: <strong>${service.peopleWaiting} people</strong>.</div>`}
    `;

    const topAlt = alts[0];
    const altHtml = topAlt
      ? `
        <div class="alt-banner">
          <div>
            <strong>Less crowded alternative:</strong> ${esc(topAlt.place.name)} (~${topAlt.prediction.waitMinutes} min wait) saves ~${topAlt.minutesSaved} min for ${esc(topAlt.service.name)}.
          </div>
          <button type="button" class="btn btn-success btn-sm" data-switch-place="${topAlt.place.id}">View Instead →</button>
        </div>
      `
      : '';

    main.innerHTML = `
      ${renderMyTokenBanner(state)}

      <div class="section-top">
        <div>
          <h2>${esc(place.name)} ${badge(pred.crowd)}</h2>
          <p class="section-sub">${esc(place.address)} · Hours: ${esc(place.openHours)} · Updated ${timeAgo(place.lastUpdated)}</p>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" id="btn-back-list">← Back to List</button>
      </div>

      <div class="service-tabs">
        ${place.services
          .map((s, idx) => {
            const sp = ENGINE.predictServiceWait(place, s, state.reports, state.modelConfig);
            return `<button type="button" class="service-tab ${idx === ui.serviceIdx ? 'active' : ''}" data-svc-idx="${idx}">${esc(s.name)} (${sp.paused ? 'Paused' : `~${sp.waitMinutes}m`})</button>`;
          })
          .join('')}
      </div>

      ${altHtml}

      <div class="stats-strip">
        <div class="stat-box">
          <div class="s-label">Estimated Wait</div>
          <div class="s-val" style="color:${pred.crowd.color};">${pred.paused ? 'Paused' : `~${pred.waitMinutes}m`}</div>
          <div class="s-foot">${pred.paused ? esc(place.pauseReason || 'Temporarily closed') : `Est. turn ${formatETA(pred.waitMinutes)}`}</div>
        </div>
        <div class="stat-box">
          <div class="s-label">People Waiting</div>
          <div class="s-val">${service.peopleWaiting}</div>
          <div class="s-foot">Avg ${service.avgServiceTime} min / person</div>
        </div>
        <div class="stat-box">
          <div class="s-label">Active Counters</div>
          <div class="s-val">${service.activeCounters}/${service.totalCounters}</div>
          <div class="s-foot">${pred.utilizationPct}% counters open</div>
        </div>
        <div class="stat-box">
          <div class="s-label">Now Serving</div>
          <div class="s-val">#${service.currentToken}</div>
          <div class="s-foot">${esc(service.name)}</div>
        </div>
      </div>

      <div class="detail-grid">
        <div class="stack-gap">
          <div class="panel" style="border-color:var(--primary-border);">
            <h3>Visitor Registration &amp; Token</h3>
            ${place.digitalTokensEnabled
              ? `
                <p class="panel-sub">Register for <strong>${esc(service.name)}</strong> · Next token is <strong>#${service.nextToken}</strong> (~${pred.paused ? 'Paused' : `${pred.waitMinutes} min wait`}).</p>
                <form id="form-join-queue" style="display:flex;flex-direction:column;gap:12px;">
                  <div class="field">
                    <label for="v-service">Service / Counter *</label>
                    <select id="v-service" name="serviceIdx" class="select">
                      ${place.services.map((s, idx) => `<option value="${idx}" ${idx === ui.serviceIdx ? 'selected' : ''}>${esc(s.name)} (${s.peopleWaiting} waiting)</option>`).join('')}
                    </select>
                  </div>
                  <div class="form-row">
                    <div class="field">
                      <label for="v-name">Full Name *</label>
                      <input id="v-name" name="holderName" class="input" placeholder="Enter your name" value="${ui.session ? esc(ui.session.name) : ''}" required />
                    </div>
                    <div class="field">
                      <label for="v-phone">Phone Number *</label>
                      <input id="v-phone" name="phone" class="input" placeholder="e.g. 98765 43210" required />
                    </div>
                  </div>
                  <div class="field">
                    <label for="v-note">Purpose / Problem / Note (optional)</label>
                    <input id="v-note" name="note" class="input" placeholder="e.g. New registration, fever check-up, cash deposit" />
                  </div>
                  <button type="submit" class="btn btn-primary btn-lg w-full" ${pred.paused ? 'disabled' : ''}>
                    Register &amp; Get Token #${service.nextToken}
                  </button>
                </form>
              `
              : `
                <p class="panel-sub" style="margin-bottom:0;">
                  This institute currently accepts <strong>walk-in registration only</strong> at the counter (online token booking is disabled). You can still track the live waiting list and crowd status below.
                </p>
              `}
          </div>

          <div class="panel">
            <h3>Live Waiting List · ${esc(service.name)}</h3>
            <p class="panel-sub">Shows completed, currently serving, and waiting tokens in order.</p>
            <div class="queue-list">${waitingListHtml}</div>
            ${pred.paused ? '' : `<div class="formula-strip">Wait Time = (${service.peopleWaiting} × ${service.avgServiceTime} min) ÷ ${service.activeCounters} counter${service.activeCounters > 1 ? 's' : ''} = <strong>~${pred.waitMinutes} min</strong></div>`}
          </div>
        </div>

        <div class="stack-gap">
          <div class="panel">
            <h3>Best Time to Visit Today</h3>
            <p class="panel-sub">Predicted crowd by hour (historical estimate). Best slot: <strong style="color:var(--low);">${forecast.bestSlot.label} (~${forecast.bestSlot.waitMinutes}m)</strong></p>
            <div class="hour-bars">
              ${forecast.slots
                .map((s) => {
                  const pct = Math.max(10, Math.round((s.waitMinutes / maxSlot) * 100));
                  return `<div class="hour-bar-col" title="${s.label}: ~${s.waitMinutes}m"><span>${s.waitMinutes}m</span><div class="hour-bar-fill ${s.crowd.key}" style="height:${pct}%"></div></div>`;
                })
                .join('')}
            </div>
            <div class="hour-labels">
              ${forecast.slots.map((s) => `<span>${s.label.replace(' ', '')}</span>`).join('')}
            </div>
          </div>

          <div class="panel">
            <h3>Report Current Crowd</h3>
            <p class="panel-sub">At this institute right now? Help others know the real wait time.</p>
            <form id="form-crowd-report" style="display:flex;flex-direction:column;gap:12px;">
              <div class="crowd-pills">
                <button type="button" class="crowd-pill low ${ui.reportLevel === 'low' ? 'active' : ''}" data-rep-lvl="low">Low</button>
                <button type="button" class="crowd-pill moderate ${ui.reportLevel === 'moderate' ? 'active' : ''}" data-rep-lvl="moderate">Moderate</button>
                <button type="button" class="crowd-pill heavy ${ui.reportLevel === 'heavy' ? 'active' : ''}" data-rep-lvl="heavy">Heavy</button>
              </div>
              <div class="field">
                <label for="r-wait">Approx. Wait Time Seen (minutes)</label>
                <input id="r-wait" type="number" min="1" max="240" name="observedWait" class="input" value="${ui.reportLevel === 'low' ? 10 : ui.reportLevel === 'moderate' ? 25 : 60}" required />
              </div>
              <button type="submit" class="btn btn-secondary w-full">Submit Report</button>
            </form>
          </div>
        </div>
      </div>
    `;

    main.querySelector('#btn-back-list').addEventListener('click', () => {
      ui.step = ui.selectedPlaceId ? 'ask' : 'list';
      renderAll(STORE.getState());
    });

    const regSvcSelect = main.querySelector('#v-service');
    if (regSvcSelect) {
      regSvcSelect.addEventListener('change', (e) => {
        ui.serviceIdx = Number(e.target.value);
        renderDetailScreen(main, STORE.getState());
      });
    }

    main.querySelectorAll('[data-svc-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.serviceIdx = Number(btn.getAttribute('data-svc-idx'));
        renderDetailScreen(main, STORE.getState());
      });
    });

    main.querySelectorAll('[data-switch-place]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.placeId = btn.getAttribute('data-switch-place');
        ui.serviceIdx = 0;
        renderAll(STORE.getState());
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    const joinForm = main.querySelector('#form-join-queue');
    if (joinForm) {
      joinForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(joinForm);
        const name = String(fd.get('holderName') || '').trim();
        const phone = String(fd.get('phone') || '').trim();
        const note = String(fd.get('note') || '').trim();
        if (!name) return;
        STORE.bookToken(place.id, service.id, name, phone, true, note);
      });
    }

    main.querySelectorAll('[data-rep-lvl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.reportLevel = btn.getAttribute('data-rep-lvl');
        renderDetailScreen(main, STORE.getState());
      });
    });

    const repForm = main.querySelector('#form-crowd-report');
    if (repForm) {
      repForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(repForm);
        STORE.submitReport({
          placeId: place.id,
          serviceId: service.id,
          level: ui.reportLevel,
          observedWait: Number(fd.get('observedWait')),
          note: '',
          reporterName: 'Visitor'
        });
      });
    }

    bindBannerActions(main);
  }

  // ---------------- Staff Panel (Live Queue Control + Create Own Institute) ----------------
  function renderStaffCreateForm(state) {
    const areas = getCityAreas(state, ui.staffCreateCity);
    const catChoices = CATEGORIES.filter((c) => c.id !== 'all');
    const isNewArea = ui.staffCreateAreaMode === 'new' || areas.length === 0;
    const selectedArea = !isNewArea && areas.includes(ui.staffCreateArea) ? ui.staffCreateArea : (areas[0] || '');

    return `
      <form class="panel" id="form-staff-create-inst" style="margin-bottom:20px;border-color:var(--primary-border);">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:14px;">
          <div>
            <h3>Create Your Own Institute</h3>
            <p class="panel-sub" style="margin-bottom:0;">Add your institute in any existing or brand-new area. It becomes immediately visible to Visitors.</p>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-cancel-create-inst">Cancel</button>
        </div>

        ${ui.staffCreateError ? `<div class="auth-error" style="margin-bottom:12px;">${esc(ui.staffCreateError)}</div>` : ''}

        <div class="form-row" style="margin-bottom:12px;">
          <div class="field">
            <label for="ci-name">Institute Name *</label>
            <input id="ci-name" name="name" class="input" placeholder="e.g. Hope Care Hospital" value="${esc(ui.staffDraft.name)}" required />
          </div>
          <div class="field">
            <label for="ci-category">Type *</label>
            <select id="ci-category" name="category" class="select">
              ${catChoices.map((c) => `<option value="${c.id}" ${ui.staffDraft.category === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="form-row" style="margin-bottom:12px;">
          <div class="field">
            <label for="ci-city">City *</label>
            <select id="ci-city" name="city" class="select">
              ${CITIES.map((c) => `<option value="${c.id}" ${ui.staffCreateCity === c.id ? 'selected' : ''}>${esc(c.name)}, ${esc(c.state)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="ci-area-select">Area *</label>
            <select id="ci-area-select" class="select">
              ${areas.map((a) => `<option value="${esc(a)}" ${!isNewArea && selectedArea === a ? 'selected' : ''}>${esc(a)}</option>`).join('')}
              <option value="__new__" ${isNewArea ? 'selected' : ''}>+ Add new area...</option>
            </select>
          </div>
        </div>

        ${isNewArea
          ? `
          <div class="field" style="margin-bottom:12px;">
            <label for="ci-new-area">New Area Name *</label>
            <input id="ci-new-area" name="newArea" class="input" placeholder="e.g. Jankipuram, Rajajipuram, Mahanagar" required />
          </div>`
          : ''}

        <div class="form-row" style="margin-bottom:12px;">
          <div class="field">
            <label for="ci-address">Full Address (optional)</label>
            <input id="ci-address" name="address" class="input" placeholder="Street / landmark" value="${esc(ui.staffDraft.address)}" />
          </div>
          <div class="field">
            <label for="ci-hours">Opening Hours</label>
            <input id="ci-hours" name="openHours" class="input" value="${esc(ui.staffDraft.openHours)}" />
          </div>
        </div>

        <div class="field" style="margin-bottom:12px;">
          <label for="ci-services">Services / Counters (comma-separated) *</label>
          <input id="ci-services" name="serviceName" class="input" value="${esc(ui.staffDraft.serviceName)}" placeholder="e.g. Registration, OPD, Pharmacy" required />
        </div>

        <div class="form-row" style="margin-bottom:12px;">
          <div class="field">
            <label for="ci-total-c">Total Counters</label>
            <input id="ci-total-c" type="number" min="1" max="20" name="totalCounters" class="input" value="2" />
          </div>
          <div class="field">
            <label for="ci-avg">Avg Service Time (min/person)</label>
            <input id="ci-avg" type="number" min="1" max="60" name="avgServiceTime" class="input" value="5" />
          </div>
        </div>

        <div class="form-row" style="margin-bottom:14px;align-items:end;">
          <div class="field">
            <label for="ci-init-q">Initial People Waiting</label>
            <input id="ci-init-q" type="number" min="0" max="200" name="initialQueue" class="input" value="0" />
          </div>
          <label style="display:flex;align-items:center;gap:8px;font-size:0.86rem;font-weight:600;padding:10px 0;cursor:pointer;">
            <input type="checkbox" name="digitalTokensEnabled" checked style="accent-color:var(--primary);width:16px;height:16px;" />
            Allow visitor online registration &amp; tokens
          </label>
        </div>

        <button type="submit" class="btn btn-primary w-full">Create Institute &amp; Publish Live →</button>
      </form>
    `;
  }

  function renderStaffScreen(main, state) {
    let place = state.places.find((p) => p.id === ui.staffPlaceId);
    if (!place) {
      place = state.places[0];
      ui.staffPlaceId = place.id;
    }
    if (ui.staffServiceIdx >= place.services.length) ui.staffServiceIdx = 0;
    const service = place.services[ui.staffServiceIdx];
    const pred = ENGINE.predictServiceWait(place, service, state.reports, state.modelConfig);

    const waiting = state.tokens
      .filter((t) => t.placeId === place.id && t.serviceId === service.id && t.status === 'waiting')
      .sort((a, b) => a.number - b.number);
    const serving = state.tokens.find((t) => t.placeId === place.id && t.serviceId === service.id && t.status === 'serving');

    main.innerHTML = `
      <div class="section-top">
        <div>
          <h2>Staff Queue Control</h2>
          <p class="section-sub">Update counts, serve tokens, or create your own institute — visitors see changes instantly.</p>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <select id="staff-place-select" class="select" style="width:auto;min-width:230px;">
            ${state.places.map((p) => `<option value="${p.id}" ${p.id === place.id ? 'selected' : ''}>${esc(p.name)} (${esc(p.area)})</option>`).join('')}
          </select>
          <button type="button" class="btn btn-primary btn-sm" id="btn-open-create-inst">
            ${ui.staffCreateOpen ? 'Hide Form' : '+ Create Institute'}
          </button>
        </div>
      </div>

      ${ui.staffCreateOpen ? renderStaffCreateForm(state) : ''}

      <div class="service-tabs">
        ${place.services
          .map((s, idx) => `<button type="button" class="service-tab ${idx === ui.staffServiceIdx ? 'active' : ''}" data-staff-svc="${idx}">${esc(s.name)} (${s.peopleWaiting})</button>`)
          .join('')}
      </div>

      <div class="detail-grid">
        <div class="panel">
          <h3>Update Live Queue · ${esc(service.name)}</h3>
          <p class="panel-sub">Estimated wait now: <strong>${pred.paused ? 'Paused' : `~${pred.waitMinutes} min`}</strong> ${badge(pred.crowd)}</p>

          <div class="form-row" style="margin-bottom:14px;">
            <div class="field">
              <label>People Waiting</label>
              <div class="stepper">
                <button type="button" data-q-delta="-1">−</button>
                <strong>${service.peopleWaiting}</strong>
                <button type="button" data-q-delta="1">+</button>
              </div>
            </div>
            <div class="field">
              <label>Active Counters (of ${service.totalCounters})</label>
              <div class="stepper">
                <button type="button" data-c-delta="-1">−</button>
                <strong>${service.activeCounters}</strong>
                <button type="button" data-c-delta="1">+</button>
              </div>
            </div>
          </div>

          <div class="field" style="margin-bottom:16px;">
            <label>Avg Service Time (min per person)</label>
            <div class="stepper">
              <button type="button" data-t-delta="-1">−</button>
              <strong>${service.avgServiceTime}m</strong>
              <button type="button" data-t-delta="1">+</button>
            </div>
          </div>

          <button type="button" class="btn ${place.paused ? 'btn-success' : 'btn-danger'} w-full" id="btn-toggle-pause">
            ${place.paused ? 'Resume Queue' : 'Pause Queue Temporarily'}
          </button>
        </div>

        <div class="panel">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px;">
            <div>
              <h3>Waiting List (${waiting.length})</h3>
              <p class="panel-sub" style="margin-bottom:0;">Currently serving #${serving ? serving.number : service.currentToken}</p>
            </div>
            <button type="button" class="btn btn-success btn-sm" id="btn-serve-next">Serve Next Token</button>
          </div>

          <div class="queue-list">
            <div class="queue-item serving">
              <div style="display:flex;align-items:center;gap:10px;">
                <span class="tk-num">#${serving ? serving.number : service.currentToken}</span>
                <strong>${esc(serving ? serving.holderName : 'Current Visitor')}</strong>
              </div>
              <span class="badge badge-low">Serving</span>
            </div>

            ${waiting.length
              ? waiting
                  .map(
                    (tk) => `
                  <div class="queue-item ${tk.isMine ? 'mine' : ''}">
                    <div style="display:flex;align-items:center;gap:10px;">
                      <span class="tk-num">#${tk.number}</span>
                      <div>
                        <div style="font-weight:600;">${esc(tk.holderName)}</div>
                        ${(tk.phone || tk.note) ? `<div style="font-size:0.74rem;color:var(--text-muted);">${esc([tk.phone, tk.note].filter(Boolean).join(' · '))}</div>` : ''}
                      </div>
                    </div>
                    <button type="button" class="btn btn-danger btn-sm" data-skip-tk="${tk.id}">Skip</button>
                  </div>
                `
                  )
                  .join('')
              : `<div style="font-size:0.84rem;color:var(--text-muted);padding:10px 0;">No waiting tokens right now.</div>`}
          </div>
        </div>
      </div>
    `;

    main.querySelector('#staff-place-select').addEventListener('change', (e) => {
      ui.staffPlaceId = e.target.value;
      ui.staffServiceIdx = 0;
      renderStaffScreen(main, STORE.getState());
    });

    const toggleCreateBtn = main.querySelector('#btn-open-create-inst');
    if (toggleCreateBtn) {
      toggleCreateBtn.addEventListener('click', () => {
        ui.staffCreateOpen = !ui.staffCreateOpen;
        ui.staffCreateError = '';
        if (ui.staffCreateOpen) {
          ui.staffCreateCity = place.city || ui.city;
          const areas = getCityAreas(STORE.getState(), ui.staffCreateCity);
          ui.staffCreateAreaMode = areas.length ? 'existing' : 'new';
          ui.staffCreateArea = areas[0] || '';
        }
        renderStaffScreen(main, STORE.getState());
      });
    }

    const cancelCreateBtn = main.querySelector('#btn-cancel-create-inst');
    if (cancelCreateBtn) {
      cancelCreateBtn.addEventListener('click', () => {
        ui.staffCreateOpen = false;
        ui.staffCreateError = '';
        renderStaffScreen(main, STORE.getState());
      });
    }

    const createForm = main.querySelector('#form-staff-create-inst');
    if (createForm) {
      const ciCity = createForm.querySelector('#ci-city');
      const ciAreaSel = createForm.querySelector('#ci-area-select');

      const saveDraft = () => {
        ui.staffDraft = {
          name: (createForm.querySelector('#ci-name') || {}).value || '',
          category: (createForm.querySelector('#ci-category') || {}).value || 'hospital',
          address: (createForm.querySelector('#ci-address') || {}).value || '',
          openHours: (createForm.querySelector('#ci-hours') || {}).value || '9:00 AM – 6:00 PM',
          serviceName: (createForm.querySelector('#ci-services') || {}).value || 'Registration, OPD'
        };
      };

      if (ciCity) {
        ciCity.addEventListener('change', (e) => {
          saveDraft();
          ui.staffCreateCity = e.target.value;
          const areas = getCityAreas(STORE.getState(), ui.staffCreateCity);
          ui.staffCreateAreaMode = areas.length ? 'existing' : 'new';
          ui.staffCreateArea = areas[0] || '';
          renderStaffScreen(main, STORE.getState());
        });
      }

      if (ciAreaSel) {
        ciAreaSel.addEventListener('change', (e) => {
          saveDraft();
          if (e.target.value === '__new__') {
            ui.staffCreateAreaMode = 'new';
            ui.staffCreateArea = '';
          } else {
            ui.staffCreateAreaMode = 'existing';
            ui.staffCreateArea = e.target.value;
          }
          renderStaffScreen(main, STORE.getState());
        });
      }

      createForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(createForm);
        const name = String(fd.get('name') || '').trim();
        const areaSelVal = ciAreaSel ? ciAreaSel.value : '__new__';
        const areaName = areaSelVal === '__new__'
          ? String(fd.get('newArea') || '').trim()
          : areaSelVal.trim();

        if (!name) {
          ui.staffCreateError = 'Please enter the institute name.';
          renderStaffScreen(main, STORE.getState());
          return;
        }
        if (!areaName) {
          ui.staffCreateError = 'Please select an area or enter a new area name.';
          renderStaffScreen(main, STORE.getState());
          return;
        }

        const totalCounters = Math.max(1, Number(fd.get('totalCounters')) || 2);
        const res = STORE.registerInstitution({
          name,
          category: String(fd.get('category') || 'hospital'),
          city: String(fd.get('city') || ui.staffCreateCity),
          area: areaName,
          address: String(fd.get('address') || '').trim() || `${areaName}`,
          openHours: String(fd.get('openHours') || '9:00 AM – 6:00 PM'),
          serviceName: String(fd.get('serviceName') || 'Registration'),
          ownerName: ui.session ? ui.session.name : 'Staff',
          phone: '',
          totalCounters,
          activeCounters: totalCounters,
          avgServiceTime: Math.max(1, Number(fd.get('avgServiceTime')) || 5),
          initialQueue: Math.max(0, Number(fd.get('initialQueue')) || 0),
          digitalTokensEnabled: fd.get('digitalTokensEnabled') === 'on',
          autoVerify: true
        });

        if (res.ok && res.place) {
          ui.staffPlaceId = res.place.id;
          ui.staffServiceIdx = 0;
          ui.staffCreateOpen = false;
          ui.staffCreateError = '';
          ui.staffDraft = { name: '', category: 'hospital', address: '', openHours: '9:00 AM – 6:00 PM', serviceName: 'Registration, OPD' };
          renderStaffScreen(main, STORE.getState());
        }
      });
    }

    main.querySelectorAll('[data-staff-svc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.staffServiceIdx = Number(btn.getAttribute('data-staff-svc'));
        renderStaffScreen(main, STORE.getState());
      });
    });

    main.querySelectorAll('[data-q-delta]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const d = Number(btn.getAttribute('data-q-delta'));
        STORE.updateServiceQueue(place.id, service.id, { peopleWaiting: Math.max(0, service.peopleWaiting + d) });
      });
    });

    main.querySelectorAll('[data-c-delta]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const d = Number(btn.getAttribute('data-c-delta'));
        STORE.updateServiceQueue(place.id, service.id, { activeCounters: Math.max(0, Math.min(service.totalCounters, service.activeCounters + d)) });
      });
    });

    main.querySelectorAll('[data-t-delta]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const d = Number(btn.getAttribute('data-t-delta'));
        STORE.updateServiceQueue(place.id, service.id, { avgServiceTime: Math.max(1, service.avgServiceTime + d) });
      });
    });

    main.querySelector('#btn-toggle-pause').addEventListener('click', () => {
      STORE.updatePlaceSettings(place.id, {
        paused: !place.paused,
        pauseReason: !place.paused ? 'Temporarily paused by staff' : ''
      });
    });

    main.querySelector('#btn-serve-next').addEventListener('click', () => {
      STORE.completeCurrentAndAdvance(place.id, service.id);
    });

    main.querySelectorAll('[data-skip-tk]').forEach((btn) => {
      btn.addEventListener('click', () => STORE.skipToken(btn.getAttribute('data-skip-tk')));
    });
  }

  function bindBannerActions(main) {
    main.querySelectorAll('[data-cancel-token]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        STORE.cancelToken(btn.getAttribute('data-cancel-token'));
      });
    });
    main.querySelectorAll('.my-token-banner [data-open-place]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        ui.placeId = btn.getAttribute('data-open-place');
        ui.step = 'detail';
        renderAll(STORE.getState());
      });
    });
  }

  function renderAll(state) {
    renderHeader();
    const main = document.getElementById('ww-main');

    // Not signed in -> show Fresh Registration (first time) or Dual Visitor/Staff Login
    if (!ui.session) {
      if (ui.authScreen === 'signup') {
        renderSignupScreen(main);
      } else {
        renderDualLoginScreen(main);
      }
      return;
    }

    // Strict role separation: Staff sees ONLY Staff section; Visitor sees ONLY Visitor section
    if (ui.session.role === 'staff') {
      renderStaffScreen(main, state);
    } else if (ui.step === 'ask') {
      renderAskScreen(main, state);
    } else if (ui.step === 'list') {
      renderListScreen(main, state);
    } else {
      renderDetailScreen(main, state);
    }
  }

  function init() {
    STORE.subscribe((nextState, meta) => {
      // Do not interrupt active typing during cross-tab updates
      const active = document.activeElement;
      const isTyping = active && ['INPUT', 'TEXTAREA'].includes(active.tagName);
      if (!(isTyping && meta && meta.external)) {
        renderAll(nextState);
      }
      if (meta && meta.toast && !meta.external) {
        showToast(meta.toast.text, meta.toast.type);
      }
    });

    renderAll(STORE.getState());
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
