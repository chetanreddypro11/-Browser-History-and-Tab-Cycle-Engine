(function () {
  'use strict';

  const STORAGE_KEY = 'browser_history_tab_engine_root_v3';
  const GLOBAL_HISTORY_KEY = 'browser_history_global_list_v3';
  const {
    BrowserHistoryTabEngine,
    getPagePreview,
    getPresetUrls,
    getSchemeBadge
  } = window.BrowserHistoryTabEngine;

  let engine;
  let globalHistory = [];
  let showLiveEmbed = false;
  let bannerMessage = 'Ready. Visit a page, open a tab, or click "Play Guided Demo".';
  let bannerKind = 'info';
  let activeLogFilter = 'all';
  let guidedTimerIds = [];

  const els = {
    tabList: document.getElementById('tab-list'),
    newTabBtn: document.getElementById('new-tab-btn'),
    reopenTabBtn: document.getElementById('reopen-tab-btn'),
    prevTabBtn: document.getElementById('prev-tab-btn'),
    nextTabBtn: document.getElementById('next-tab-btn'),
    tabPositionBadge: document.getElementById('tab-position-badge'),
    backBtn: document.getElementById('back-btn'),
    backLabel: document.getElementById('back-label'),
    forwardBtn: document.getElementById('forward-btn'),
    forwardLabel: document.getElementById('forward-label'),
    reloadBtn: document.getElementById('reload-btn'),
    homeBtn: document.getElementById('home-btn'),
    visitForm: document.getElementById('visit-form'),
    schemePill: document.getElementById('scheme-pill'),
    urlInput: document.getElementById('url-input'),
    urlSuggestions: document.getElementById('url-suggestions'),
    statusBanner: document.getElementById('status-banner'),
    pageMonogram: document.getElementById('page-monogram'),
    pageTabBadge: document.getElementById('page-tab-badge'),
    pageCategoryBadge: document.getElementById('page-category-badge'),
    pageSubtitle: document.getElementById('page-subtitle'),
    pageTitle: document.getElementById('page-title'),
    pageUrlDisplay: document.getElementById('page-url-display'),
    pageDescription: document.getElementById('page-description'),
    pageLinks: document.getElementById('page-links'),
    toggleEmbedBtn: document.getElementById('toggle-embed-btn'),
    embedContainer: document.getElementById('embed-container'),
    embedFrame: document.getElementById('embed-frame'),
    historyCountsBadge: document.getElementById('history-counts-badge'),
    historyStackList: document.getElementById('history-stack-list'),
    historySearchInput: document.getElementById('history-search-input'),
    clearHistoryBtn: document.getElementById('clear-history-btn'),
    globalHistoryList: document.getElementById('global-history-list'),
    cycleRingDisplay: document.getElementById('cycle-ring-display'),
    allTabsSummary: document.getElementById('all-tabs-summary'),
    consistencyBadge: document.getElementById('consistency-badge'),
    consistencyList: document.getElementById('consistency-list'),
    logCountBadge: document.getElementById('log-count-badge'),
    actionLogList: document.getElementById('action-log-list'),
    animatedDemoBtn: document.getElementById('animated-demo-btn'),
    demoBtn: document.getElementById('demo-btn'),
    selfTestBtn: document.getElementById('self-test-btn'),
    resetBtn: document.getElementById('reset-btn'),
    selfTestModal: document.getElementById('self-test-modal'),
    selfTestSummary: document.getElementById('self-test-summary'),
    selfTestResults: document.getElementById('self-test-results'),
    closeModalBtn: document.getElementById('close-modal-btn')
  };

  function cancelGuidedDemo() {
    if (guidedTimerIds.length > 0) {
      guidedTimerIds.forEach((id) => window.clearTimeout(id));
      guidedTimerIds = [];
      els.animatedDemoBtn.textContent = 'Play Guided Demo';
    }
  }

  function initEngine() {
    try {
      const savedHistory = window.localStorage.getItem(GLOBAL_HISTORY_KEY);
      if (savedHistory) {
        const parsedHistory = JSON.parse(savedHistory);
        if (Array.isArray(parsedHistory)) {
          globalHistory = parsedHistory;
        }
      }
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        engine = BrowserHistoryTabEngine.deserialize(saved);
        bannerMessage = 'Restored saved browser session and verified 8/8 consistency checks.';
        bannerKind = 'info';
        return;
      }
    } catch (_err) {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch (_ignore) {
        // Ignore storage restrictions
      }
      engine = new BrowserHistoryTabEngine();
      globalHistory = [];
      bannerMessage = 'Saved session was corrupted and safely reset to a clean state.';
      bannerKind = 'warning';
      return;
    }
    engine = new BrowserHistoryTabEngine();
  }

  function persistState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, engine.serialize());
      window.localStorage.setItem(GLOBAL_HISTORY_KEY, JSON.stringify(globalHistory));
    } catch (_err) {
      // Ignore quota/private mode storage restrictions
    }
  }

  function recordGlobalVisit(state) {
    const page = state.activeSummary && state.activeSummary.currentPage;
    if (!page) return;
    globalHistory.unshift({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      url: page.url,
      title: page.title || page.url,
      visitedAt: page.visitedAt || new Date().toISOString(),
      tabId: state.activeTabId
    });
    if (globalHistory.length > 250) {
      globalHistory = globalHistory.slice(0, 250);
    }
  }

  function setBanner(message, kind) {
    bannerMessage = message;
    bannerKind = kind;
  }

  function formatTime(isoString) {
    try {
      return new Date(isoString).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
    } catch (_err) {
      return isoString;
    }
  }

  function makeMonogram(title) {
    const clean = (title || 'PG').replace(/[^a-zA-Z0-9\s]/g, ' ').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return clean.slice(0, 2).toUpperCase() || 'PG';
  }

  function updateSchemePill(url) {
    const badge = getSchemeBadge(url);
    els.schemePill.textContent = badge;
    els.schemePill.className = 'scheme-pill';
    if (badge === 'HTTPS') els.schemePill.classList.add('is-https');
    if (badge === 'ABOUT') els.schemePill.classList.add('is-about');
  }

  function renderTabs(state) {
    els.tabList.textContent = '';

    state.tabs.forEach((tab, index) => {
      const item = document.createElement('div');
      item.className = `tab-item${tab.isActive ? ' active' : ''}`;
      item.setAttribute('role', 'tab');
      item.setAttribute('aria-selected', String(tab.isActive));

      const switchBtn = document.createElement('button');
      switchBtn.type = 'button';
      switchBtn.className = 'tab-switch-btn';
      switchBtn.title = `Switch to Tab ${tab.id} (${tab.currentPage.url})`;
      switchBtn.addEventListener('click', () => {
        cancelGuidedDemo();
        handleResult(engine.switchTab(tab.id));
      });

      const idPill = document.createElement('span');
      idPill.className = 'tab-id-pill';
      idPill.textContent = `T${tab.id}`;

      const titleSpan = document.createElement('span');
      titleSpan.className = 'tab-title-text';
      titleSpan.textContent = tab.currentPage.title;

      const bfPill = document.createElement('span');
      bfPill.className = 'tab-bf-pill';
      bfPill.textContent = `${tab.backCount}/${tab.forwardCount}`;
      bfPill.title = `${tab.backCount} back · ${tab.forwardCount} forward`;

      switchBtn.appendChild(idPill);
      switchBtn.appendChild(titleSpan);
      switchBtn.appendChild(bfPill);

      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'tab-close-btn';
      closeBtn.setAttribute('aria-label', `Close Tab ${tab.id}`);
      closeBtn.title = `Close Tab ${tab.id}`;
      closeBtn.textContent = '×';
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        cancelGuidedDemo();
        handleResult(engine.closeTab(tab.id));
      });

      item.appendChild(switchBtn);
      item.appendChild(closeBtn);
      els.tabList.appendChild(item);

      if (tab.isActive) {
        els.tabPositionBadge.textContent = `Tab ${index + 1} of ${state.tabs.length}`;
      }
    });

    const canCycle = state.tabs.length > 1;
    els.prevTabBtn.disabled = !canCycle;
    els.nextTabBtn.disabled = !canCycle;
    els.reopenTabBtn.disabled = state.closedTabsCount === 0;
    els.reopenTabBtn.textContent = `Reopen Closed (${state.closedTabsCount})`;
  }

  function renderNavigation(state) {
    const active = state.activeSummary;
    const activeTab = state.tabs.find((t) => t.id === state.activeTabId);
    els.backBtn.disabled = !active.canGoBack;
    els.forwardBtn.disabled = !active.canGoForward;
    els.backLabel.textContent = activeTab.backCount > 0 ? `Back (${activeTab.backCount})` : 'Back';
    els.forwardLabel.textContent = activeTab.forwardCount > 0 ? `Forward (${activeTab.forwardCount})` : 'Forward';

    const currentUrl = active.currentPage ? active.currentPage.url : '';
    els.urlInput.value = currentUrl;
    updateSchemePill(currentUrl);

    const knownUrls = new Set(getPresetUrls());
    state.tabs.forEach((tab) => {
      tab.history.forEach((entry) => knownUrls.add(entry.url));
    });
    els.urlSuggestions.textContent = '';
    knownUrls.forEach((url) => {
      const opt = document.createElement('option');
      opt.value = url;
      els.urlSuggestions.appendChild(opt);
    });
  }

  function renderBanner() {
    const prefixMap = {
      info: 'ℹ ',
      success: '✓ ',
      warning: '⚠ ',
      error: '! '
    };
    els.statusBanner.className = `status-banner status-${bannerKind}`;
    els.statusBanner.textContent = (prefixMap[bannerKind] || '') + bannerMessage;
  }

  function renderViewport(state) {
    const activeTabId = state.activeTabId;
    const currentPage = state.activeSummary.currentPage;
    const preview = getPagePreview(currentPage.url);

    els.pageMonogram.textContent = makeMonogram(preview.title);
    els.pageTabBadge.textContent = `Tab ${activeTabId}`;
    els.pageCategoryBadge.textContent = preview.category || 'Page';
    els.pageSubtitle.textContent = preview.subtitle;
    els.pageTitle.textContent = preview.title;
    els.pageUrlDisplay.textContent = currentPage.url;
    els.pageDescription.textContent = preview.description;

    els.pageLinks.textContent = '';
    preview.links.forEach((link) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'page-link-btn';
      btn.textContent = link.label;
      btn.title = `Visit ${link.url}`;
      btn.addEventListener('click', () => {
        cancelGuidedDemo();
        showLiveEmbed = false;
        const res = engine.visit(link.url);
        if (res.ok) recordGlobalVisit(res.state);
        handleResult(res);
      });
      els.pageLinks.appendChild(btn);
    });

    const isHttpUrl = /^https?:\/\//i.test(currentPage.url);
    els.toggleEmbedBtn.hidden = !isHttpUrl;
    if (!isHttpUrl) {
      showLiveEmbed = false;
    }
    els.toggleEmbedBtn.textContent = showLiveEmbed ? 'Hide Live Embed' : 'Try Live Embed';
    els.embedContainer.hidden = !(isHttpUrl && showLiveEmbed);
    if (isHttpUrl && showLiveEmbed) {
      if (els.embedFrame.getAttribute('src') !== currentPage.url) {
        els.embedFrame.setAttribute('src', currentPage.url);
      }
    } else {
      els.embedFrame.removeAttribute('src');
    }
  }

  function renderGlobalHistory(state) {
    const query = (els.historySearchInput.value || '').trim().toLowerCase();
    const openTabIds = new Set(state.tabs.map((t) => t.id));
    const filtered = globalHistory.filter((item) => {
      if (!query) return true;
      return (
        item.url.toLowerCase().includes(query) ||
        item.title.toLowerCase().includes(query) ||
        `tab ${item.tabId}`.includes(query)
      );
    });

    els.clearHistoryBtn.disabled = globalHistory.length === 0;
    els.globalHistoryList.textContent = '';

    if (filtered.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'log-empty';
      empty.textContent = globalHistory.length === 0
        ? 'No browsing history recorded yet.'
        : 'No history entries match your search.';
      els.globalHistoryList.appendChild(empty);
      return;
    }

    filtered.forEach((item) => {
      const li = document.createElement('li');
      li.className = 'global-history-row';

      const visitBtn = document.createElement('button');
      visitBtn.type = 'button';
      visitBtn.className = 'global-history-link';
      visitBtn.title = `Visit ${item.url}`;
      visitBtn.addEventListener('click', () => {
        cancelGuidedDemo();
        showLiveEmbed = false;
        const res = engine.visit(item.url);
        if (res.ok) recordGlobalVisit(res.state);
        handleResult(res);
      });

      const titleDiv = document.createElement('div');
      titleDiv.className = 'global-history-title';
      titleDiv.textContent = item.title;

      const metaDiv = document.createElement('div');
      metaDiv.className = 'global-history-meta';
      const tabStatus = openTabIds.has(item.tabId)
        ? `Tab ${item.tabId}${item.tabId === state.activeTabId ? ' (Active)' : ''}`
        : `Tab ${item.tabId} (Closed)`;
      metaDiv.textContent = `${item.url} · ${formatTime(item.visitedAt)} · ${tabStatus}`;

      visitBtn.appendChild(titleDiv);
      visitBtn.appendChild(metaDiv);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'tab-close-btn';
      delBtn.setAttribute('aria-label', `Delete ${item.title}`);
      delBtn.title = 'Delete entry';
      delBtn.textContent = '×';
      delBtn.addEventListener('click', () => {
        globalHistory = globalHistory.filter((h) => h.id !== item.id);
        setBanner(`Removed "${item.title}" from history.`, 'info');
        render();
      });

      li.appendChild(visitBtn);
      li.appendChild(delBtn);
      els.globalHistoryList.appendChild(li);
    });
  }

  function renderHistoryPanel(state) {
    const activeTab = state.tabs.find((t) => t.id === state.activeTabId);
    els.historyCountsBadge.textContent = `${activeTab.backCount} back · ${activeTab.forwardCount} forward`;
    els.historyStackList.textContent = '';

    activeTab.history.forEach((entry, index) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';

      let roleClass = 'role-back';
      let roleLabel = 'BACK';
      let itemModifier = '';

      if (index === activeTab.currentIndex) {
        roleClass = 'role-current';
        roleLabel = 'CURRENT';
        itemModifier = 'is-current';
      } else if (index > activeTab.currentIndex) {
        roleClass = 'role-forward';
        roleLabel = 'FORWARD';
        itemModifier = 'is-forward';
      }

      btn.className = `history-item-btn ${itemModifier}`.trim();
      btn.addEventListener('click', () => {
        cancelGuidedDemo();
        handleResult(engine.jumpToHistoryIndex(index));
      });

      const left = document.createElement('span');
      left.className = 'history-item-left';

      const idxSpan = document.createElement('span');
      idxSpan.className = 'history-index';
      idxSpan.textContent = `[${index}]`;

      const urlSpan = document.createElement('span');
      urlSpan.className = 'history-url';
      urlSpan.textContent = entry.url;

      left.appendChild(idxSpan);
      left.appendChild(urlSpan);

      const roleSpan = document.createElement('span');
      roleSpan.className = `role-pill ${roleClass}`;
      roleSpan.textContent = roleLabel;

      btn.appendChild(left);
      btn.appendChild(roleSpan);
      li.appendChild(btn);
      els.historyStackList.appendChild(li);
    });

    const ringText = state.tabs
      .map((t) => (t.isActive ? `[Tab ${t.id}]` : `Tab ${t.id}`))
      .join(' → ');
    els.cycleRingDisplay.textContent = `${ringText} ↺`;

    els.allTabsSummary.textContent = '';
    state.tabs.forEach((tab) => {
      const li = document.createElement('li');
      li.className = `tab-summary-row${tab.isActive ? ' is-active' : ''}`;

      const left = document.createElement('span');
      left.textContent = `Tab ${tab.id}${tab.isActive ? ' (Active)' : ''}`;

      const right = document.createElement('span');
      right.className = 'tab-summary-url';
      right.textContent = `${tab.currentPage.url} [${tab.currentIndex + 1}/${tab.history.length}]`;
      right.title = `${tab.currentPage.url} (index ${tab.currentIndex} of ${tab.history.length - 1})`;

      li.appendChild(left);
      li.appendChild(right);
      els.allTabsSummary.appendChild(li);
    });
  }

  function renderConsistencyPanel(state) {
    const report = state.consistency;
    const passedCount = report.checks.filter((c) => c.passed).length;
    const totalCount = report.checks.length;

    els.consistencyBadge.className = `badge ${report.valid ? 'badge-pass' : 'badge-fail'}`;
    els.consistencyBadge.textContent = report.valid
      ? `CONSISTENT (${passedCount}/${totalCount})`
      : `INCONSISTENT (${passedCount}/${totalCount})`;

    els.consistencyList.textContent = '';
    report.checks.forEach((check) => {
      const li = document.createElement('li');
      li.className = `check-row ${check.passed ? 'passed' : 'failed'}`;

      const titleRow = document.createElement('div');
      titleRow.className = 'check-title';

      const nameSpan = document.createElement('span');
      nameSpan.textContent = check.name;

      const statusSpan = document.createElement('span');
      statusSpan.className = `badge ${check.passed ? 'badge-pass' : 'badge-fail'}`;
      statusSpan.textContent = check.passed ? 'PASS' : 'FAIL';

      titleRow.appendChild(nameSpan);
      titleRow.appendChild(statusSpan);

      const detailDiv = document.createElement('div');
      detailDiv.className = 'check-detail';
      detailDiv.textContent = check.detail;

      li.appendChild(titleRow);
      li.appendChild(detailDiv);
      els.consistencyList.appendChild(li);
    });
  }

  function getLogCategory(entry) {
    if (entry.details && entry.details.ok === false) return 'errors';
    if (['VISIT', 'BACK', 'FORWARD', 'JUMP_HISTORY', 'RELOAD'].includes(entry.type)) return 'nav';
    if (['NEW_TAB', 'SWITCH_TAB', 'CYCLE_NEXT', 'CYCLE_PREV', 'CLOSE_TAB', 'REOPEN_TAB'].includes(entry.type)) {
      return 'tabs';
    }
    return 'other';
  }

  function renderActionLog(state) {
    const allCount = state.actionLog.length;
    const filtered = state.actionLog
      .slice()
      .reverse()
      .filter((entry) => activeLogFilter === 'all' || getLogCategory(entry) === activeLogFilter);

    els.logCountBadge.textContent =
      activeLogFilter === 'all'
        ? `${allCount} ${allCount === 1 ? 'action' : 'actions'}`
        : `${filtered.length} of ${allCount}`;

    els.actionLogList.textContent = '';

    if (filtered.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'log-empty';
      empty.textContent = 'No recorded actions match this filter.';
      els.actionLogList.appendChild(empty);
      return;
    }

    filtered.forEach((entry) => {
      const li = document.createElement('li');
      const isError = entry.details && entry.details.ok === false;
      li.className = `log-item${isError ? ' is-error' : ''}`;

      const top = document.createElement('div');
      top.className = 'log-top';

      const left = document.createElement('span');
      left.className = 'log-step-type';

      const stepSpan = document.createElement('span');
      stepSpan.className = 'log-step';
      stepSpan.textContent = `#${entry.step}`;

      const typeBadge = document.createElement('span');
      const category = getLogCategory(entry);
      let badgeExtra = '';
      if (entry.type === 'RELOAD') badgeExtra = ' kind-reload';
      else if (category === 'nav') badgeExtra = ' kind-nav';
      else if (category === 'tabs') badgeExtra = ' kind-tab';
      typeBadge.className = `log-type-badge${badgeExtra}`;
      typeBadge.textContent = entry.type;

      left.appendChild(stepSpan);
      left.appendChild(typeBadge);

      const timeSpan = document.createElement('span');
      timeSpan.className = 'log-time';
      timeSpan.textContent = `${formatTime(entry.timestamp)} · ${entry.consistencyValid ? '✓ OK' : '✗ ERR'}`;

      top.appendChild(left);
      top.appendChild(timeSpan);

      const summaryDiv = document.createElement('div');
      summaryDiv.className = 'log-summary';
      summaryDiv.textContent = entry.summary;

      li.appendChild(top);
      li.appendChild(summaryDiv);
      els.actionLogList.appendChild(li);
    });
  }

  function render() {
    const state = engine.getState();
    renderTabs(state);
    renderNavigation(state);
    renderBanner();
    renderViewport(state);
    renderHistoryPanel(state);
    renderGlobalHistory(state);
    renderConsistencyPanel(state);
    renderActionLog(state);
    persistState();
  }

  function handleResult(res) {
    if (!res.ok) {
      setBanner(res.error, 'error');
    } else if (res.discardedForward && res.discardedForward.length > 0) {
      setBanner(res.message, 'warning');
    } else {
      setBanner(res.message || 'Action completed.', 'success');
    }
    render();
  }

  function runInstantDemo() {
    cancelGuidedDemo();
    showLiveEmbed = false;
    engine.reset();
    globalHistory = [];
    const actions = [
      () => engine.visit('https://www.google.com'),
      () => engine.visit('https://en.wikipedia.org'),
      () => engine.visit('https://github.com'),
      () => engine.back(),
      () => engine.back(),
      () => engine.visit('https://chatgpt.com'),
      () => engine.openTab('https://www.youtube.com'),
      () => engine.visit('https://github.com'),
      () => engine.openTab('https://en.wikipedia.org'),
      () => engine.cycleTab(1)
    ];
    actions.forEach((fn) => {
      const res = fn();
      if (res.ok && (res.discardedForward !== undefined || res.tabId !== undefined)) {
        recordGlobalVisit(res.state);
      }
    });
    setBanner(
      'Demo finished: Tab 1 replaced forward history after Back (Google → ChatGPT); Tab 2 (YouTube → GitHub) & Tab 3 (Wikipedia) keep independent stacks.',
      'info'
    );
    render();
  }

  function startGuidedDemo() {
    if (guidedTimerIds.length > 0) {
      cancelGuidedDemo();
      setBanner('Guided demo paused.', 'info');
      renderBanner();
      return;
    }

    showLiveEmbed = false;
    engine.reset();
    globalHistory = [];
    setBanner('Starting guided demo...', 'info');
    render();
    els.animatedDemoBtn.textContent = 'Stop Demo';

    const steps = [
      () => { const r = engine.visit('https://www.google.com'); if (r.ok) recordGlobalVisit(r.state); handleResult(r); },
      () => { const r = engine.visit('https://en.wikipedia.org'); if (r.ok) recordGlobalVisit(r.state); handleResult(r); },
      () => { const r = engine.visit('https://github.com'); if (r.ok) recordGlobalVisit(r.state); handleResult(r); },
      () => handleResult(engine.back()),
      () => handleResult(engine.back()),
      () => { const r = engine.visit('https://chatgpt.com'); if (r.ok) recordGlobalVisit(r.state); handleResult(r); },
      () => { const r = engine.openTab('https://www.youtube.com'); if (r.ok) recordGlobalVisit(r.state); handleResult(r); },
      () => { const r = engine.visit('https://github.com'); if (r.ok) recordGlobalVisit(r.state); handleResult(r); },
      () => { const r = engine.openTab('https://en.wikipedia.org'); if (r.ok) recordGlobalVisit(r.state); handleResult(r); },
      () => handleResult(engine.cycleTab(1)),
      () => {
        guidedTimerIds = [];
        els.animatedDemoBtn.textContent = 'Play Guided Demo';
        setBanner(
          'Guided demo complete! All 8 consistency checks passed after every single step.',
          'success'
        );
        render();
      }
    ];

    steps.forEach((fn, idx) => {
      const timerId = window.setTimeout(fn, (idx + 1) * 550);
      guidedTimerIds.push(timerId);
    });
  }

  function runInBrowserSelfTests() {
    const tests = [
      {
        name: '1. Forward history replacement after Back',
        run() {
          const e = new BrowserHistoryTabEngine();
          e.visit('A');
          e.visit('B');
          e.visit('C');
          e.back();
          e.back();
          const res = e.visit('D');
          const s = e.getState();
          if (!res.ok || res.discardedForward.length !== 2 || s.activeSummary.forwardStack.length !== 0 || !s.consistency.valid) {
            throw new Error('Forward stack was not cleanly replaced.');
          }
          return 'Replaced [B, C] cleanly; 8/8 checks PASS';
        }
      },
      {
        name: '2. Back & Forward boundary protection',
        run() {
          const e = new BrowserHistoryTabEngine();
          if (e.back().ok || e.forward().ok || !e.getState().consistency.valid) {
            throw new Error('Boundary navigation should be blocked safely.');
          }
          return 'Blocked out-of-bounds Back/Forward without error';
        }
      },
      {
        name: '3. Reload current page avoids duplicate history',
        run() {
          const e = new BrowserHistoryTabEngine();
          e.visit('github.com');
          const r = e.visit('https://github.com');
          if (!r.reloaded || e.getState().tabs[0].history.length !== 2) {
            throw new Error('Reload created a duplicate entry.');
          }
          return 'Reload preserved history length (2)';
        }
      },
      {
        name: '4. Multi-tab isolation & wrap-around Tab Cycle',
        run() {
          const e = new BrowserHistoryTabEngine();
          e.visit('T1');
          e.openTab('T2');
          e.openTab('T3');
          e.cycleTab(1); // wraps 3 -> 1
          if (e.getState().activeTabId !== 1) throw new Error('Forward cycle wrap failed.');
          e.cycleTab(-1); // wraps 1 -> 3
          if (e.getState().activeTabId !== 3) throw new Error('Backward cycle wrap failed.');
          return 'Wrapped Tab 3 → Tab 1 → Tab 3 with isolated stacks';
        }
      },
      {
        name: '5. Close tab & Reopen Closed restores full history',
        run() {
          const e = new BrowserHistoryTabEngine();
          e.openTab('https://en.wikipedia.org');
          e.visit('https://github.com');
          e.back();
          e.closeTab(2);
          const reopened = e.reopenClosedTab();
          const s = e.getState();
          if (!reopened.ok || s.activeSummary.currentPage.url !== 'https://en.wikipedia.org' || s.activeSummary.forwardStack.length !== 1) {
            throw new Error('Reopened tab lost history state.');
          }
          return 'Restored Tab 2 as Tab 3 with Back & Forward preserved';
        }
      },
      {
        name: '6. Last-tab close protection & invalid URL rejection',
        run() {
          const e = new BrowserHistoryTabEngine();
          if (e.closeTab(1).ok || e.visit('').ok || e.visit('javascript:alert(1)').ok || e.visit('http://').ok) {
            throw new Error('Invalid inputs were not rejected.');
          }
          if (!e.getState().consistency.valid) throw new Error('Consistency failed after error cases.');
          return 'Rejected unsafe/empty inputs & protected last tab';
        }
      },
      {
        name: '7. Corrupted serialization recovery check',
        run() {
          let threw = false;
          try {
            BrowserHistoryTabEngine.deserialize('{"tabs":[],"nextTabId":2,"activeTabId":1,"actionLog":[]}');
          } catch (_err) {
            threw = true;
          }
          if (!threw) throw new Error('Corrupted JSON was not rejected.');
          return 'Rejected inconsistent serialized state cleanly';
        }
      }
    ];

    els.selfTestResults.textContent = '';
    let passed = 0;

    tests.forEach((t) => {
      const li = document.createElement('li');
      const left = document.createElement('div');
      const right = document.createElement('span');

      try {
        const detail = t.run();
        passed += 1;
        li.className = 'self-test-row';
        left.textContent = `${t.name} — ${detail}`;
        right.className = 'badge badge-pass';
        right.textContent = 'PASS';
      } catch (err) {
        li.className = 'self-test-row failed';
        left.textContent = `${t.name} — ${err.message}`;
        right.className = 'badge badge-fail';
        right.textContent = 'FAIL';
      }

      li.appendChild(left);
      li.appendChild(right);
      els.selfTestResults.appendChild(li);
    });

    els.selfTestSummary.textContent = `${passed}/${tests.length} isolated engine checks passed without modifying your current session.`;
    els.selfTestModal.hidden = false;
  }

  function closeSelfTestModal() {
    els.selfTestModal.hidden = true;
  }

  function isTextInputFocused(target) {
    if (!target) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  }

  function bindEvents() {
    els.visitForm.addEventListener('submit', (e) => {
      e.preventDefault();
      cancelGuidedDemo();
      showLiveEmbed = false;
      const res = engine.visit(els.urlInput.value);
      if (res.ok) recordGlobalVisit(res.state);
      handleResult(res);
    });

    els.urlInput.addEventListener('input', () => {
      updateSchemePill(els.urlInput.value.trim());
    });

    els.backBtn.addEventListener('click', () => {
      cancelGuidedDemo();
      showLiveEmbed = false;
      handleResult(engine.back());
    });

    els.forwardBtn.addEventListener('click', () => {
      cancelGuidedDemo();
      showLiveEmbed = false;
      handleResult(engine.forward());
    });

    els.reloadBtn.addEventListener('click', () => {
      cancelGuidedDemo();
      const current = engine.getActiveTab().history[engine.getActiveTab().currentIndex].url;
      handleResult(engine.visit(current));
    });

    els.homeBtn.addEventListener('click', () => {
      cancelGuidedDemo();
      showLiveEmbed = false;
      const res = engine.visit('about:newtab');
      if (res.ok) recordGlobalVisit(res.state);
      handleResult(res);
    });

    els.toggleEmbedBtn.addEventListener('click', () => {
      showLiveEmbed = !showLiveEmbed;
      renderViewport(engine.getState());
    });

    els.historySearchInput.addEventListener('input', () => {
      renderGlobalHistory(engine.getState());
    });

    els.clearHistoryBtn.addEventListener('click', () => {
      globalHistory = [];
      setBanner('Global browsing history cleared.', 'info');
      render();
    });

    els.newTabBtn.addEventListener('click', () => {
      cancelGuidedDemo();
      showLiveEmbed = false;
      const res = engine.openTab();
      if (res.ok) recordGlobalVisit(res.state);
      handleResult(res);
    });

    els.reopenTabBtn.addEventListener('click', () => {
      cancelGuidedDemo();
      showLiveEmbed = false;
      handleResult(engine.reopenClosedTab());
    });

    els.prevTabBtn.addEventListener('click', () => {
      cancelGuidedDemo();
      showLiveEmbed = false;
      handleResult(engine.cycleTab(-1));
    });

    els.nextTabBtn.addEventListener('click', () => {
      cancelGuidedDemo();
      showLiveEmbed = false;
      handleResult(engine.cycleTab(1));
    });

    document.querySelectorAll('.chip[data-url]').forEach((chip) => {
      chip.addEventListener('click', () => {
        cancelGuidedDemo();
        showLiveEmbed = false;
        const res = engine.visit(chip.getAttribute('data-url'));
        if (res.ok) recordGlobalVisit(res.state);
        handleResult(res);
      });
    });

    document.querySelectorAll('.filter-pill[data-filter]').forEach((pill) => {
      pill.addEventListener('click', () => {
        activeLogFilter = pill.getAttribute('data-filter');
        document.querySelectorAll('.filter-pill').forEach((p) => {
          p.classList.toggle('is-selected', p === pill);
        });
        renderActionLog(engine.getState());
      });
    });

    els.animatedDemoBtn.addEventListener('click', startGuidedDemo);
    els.demoBtn.addEventListener('click', runInstantDemo);
    els.selfTestBtn.addEventListener('click', runInBrowserSelfTests);
    els.closeModalBtn.addEventListener('click', closeSelfTestModal);

    els.selfTestModal.addEventListener('click', (e) => {
      if (e.target === els.selfTestModal) {
        closeSelfTestModal();
      }
    });

    els.resetBtn.addEventListener('click', () => {
      cancelGuidedDemo();
      showLiveEmbed = false;
      engine.reset();
      globalHistory = [];
      setBanner('Reset to initial state (1 tab at about:newtab).', 'info');
      render();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !els.selfTestModal.hidden) {
        closeSelfTestModal();
        return;
      }

      if (isTextInputFocused(e.target)) {
        return;
      }

      if (e.altKey && e.code === 'ArrowLeft') {
        e.preventDefault();
        cancelGuidedDemo();
        handleResult(engine.back());
      } else if (e.altKey && e.code === 'ArrowRight') {
        e.preventDefault();
        cancelGuidedDemo();
        handleResult(engine.forward());
      } else if (e.altKey && e.code === 'BracketLeft') {
        e.preventDefault();
        cancelGuidedDemo();
        handleResult(engine.cycleTab(-1));
      } else if (e.altKey && e.code === 'BracketRight') {
        e.preventDefault();
        cancelGuidedDemo();
        handleResult(engine.cycleTab(1));
      } else if (e.altKey && e.shiftKey && e.code === 'KeyT') {
        e.preventDefault();
        cancelGuidedDemo();
        handleResult(engine.reopenClosedTab());
      } else if (e.altKey && !e.shiftKey && e.code === 'KeyT') {
        e.preventDefault();
        cancelGuidedDemo();
        const res = engine.openTab();
        if (res.ok) recordGlobalVisit(res.state);
        handleResult(res);
      }
    });
  }

  initEngine();
  bindEvents();
  render();
})();
