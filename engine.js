(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.BrowserHistoryTabEngine = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DEFAULT_HOME_URL = 'about:newtab';
  const MAX_URL_LENGTH = 2048;
  const MAX_CLOSED_TABS = 20;

  const PRESET_PAGES = {
    'about:newtab': {
      title: 'New Tab',
      category: 'Start Page',
      subtitle: 'Quick Launch · Browser Home',
      description:
        'Start navigating by entering any URL or page label in the address bar above, or choose a destination below.',
      links: [
        { label: 'Google', url: 'https://www.google.com' },
        { label: 'YouTube', url: 'https://www.youtube.com' },
        { label: 'GitHub', url: 'https://github.com' },
        { label: 'Wikipedia', url: 'https://en.wikipedia.org' },
        { label: 'ChatGPT', url: 'https://chatgpt.com' }
      ]
    },
    'https://www.google.com': {
      title: 'Google',
      category: 'Search Engine',
      subtitle: 'Simulated Page · Search',
      description:
        'Search the web or jump to popular developer resources. Step Back and visit another page to observe forward-history replacement.',
      links: [
        { label: 'Wikipedia', url: 'https://en.wikipedia.org' },
        { label: 'YouTube', url: 'https://www.youtube.com' },
        { label: 'GitHub', url: 'https://github.com' }
      ]
    },
    'https://www.youtube.com': {
      title: 'YouTube',
      category: 'Video Streaming',
      subtitle: 'Simulated Page · Media',
      description:
        'Watch developer talks, tutorials, and systems engineering deep dives.',
      links: [
        { label: 'Google', url: 'https://www.google.com' },
        { label: 'ChatGPT', url: 'https://chatgpt.com' },
        { label: 'GitHub', url: 'https://github.com' }
      ]
    },
    'https://chatgpt.com': {
      title: 'ChatGPT',
      category: 'AI Assistant',
      subtitle: 'Simulated Page · Workspace',
      description:
        'AI coding and architecture assistant workspace.',
      links: [
        { label: 'GitHub', url: 'https://github.com' },
        { label: 'Wikipedia', url: 'https://en.wikipedia.org' },
        { label: 'New Tab', url: 'about:newtab' }
      ]
    },
    'https://en.wikipedia.org': {
      title: 'Wikipedia — The Free Encyclopedia',
      category: 'Knowledge Base',
      subtitle: 'Simulated Page · Reference',
      description:
        'Explore interconnected encyclopedia articles. Step Back after clicking an article and visit a different one to see forward-history replacement.',
      links: [
        { label: 'Stack (Data Structure)', url: 'https://en.wikipedia.org/wiki/Stack_(abstract_data_type)' },
        { label: 'Web Browser', url: 'https://en.wikipedia.org/wiki/Web_browser' },
        { label: 'GitHub', url: 'https://github.com' }
      ]
    },
    'https://en.wikipedia.org/wiki/Stack_(abstract_data_type)': {
      title: 'Stack (Abstract Data Type) — Wikipedia',
      category: 'Computer Science',
      subtitle: 'Simulated Article · LIFO Structure',
      description:
        'A stack is an abstract data type with push and pop operations. Browser Back and Forward histories behave like paired stacks around the current page pointer.',
      links: [
        { label: 'Web Browser', url: 'https://en.wikipedia.org/wiki/Web_browser' },
        { label: 'Wikipedia Home', url: 'https://en.wikipedia.org' },
        { label: 'History API (MDN)', url: 'https://developer.mozilla.org/en-US/docs/Web/API/History_API' }
      ]
    },
    'https://en.wikipedia.org/wiki/Web_browser': {
      title: 'Web Browser — Wikipedia',
      category: 'Computer Science',
      subtitle: 'Simulated Article · Architecture',
      description:
        'Modern web browsers isolate per-tab session histories so going Back in one tab never alters the history stack of another open tab.',
      links: [
        { label: 'Stack (Data Structure)', url: 'https://en.wikipedia.org/wiki/Stack_(abstract_data_type)' },
        { label: 'MDN Web Docs', url: 'https://developer.mozilla.org' },
        { label: 'New Tab', url: 'about:newtab' }
      ]
    },
    'https://github.com': {
      title: 'GitHub — Build Software Together',
      category: 'Developer Platform',
      subtitle: 'Simulated Page · Code Hosting',
      description:
        'Browse repositories, pull requests, and documentation. Ideal for testing multi-tab workflows and tab cycling.',
      links: [
        { label: 'Explore Trending', url: 'https://github.com/explore' },
        { label: 'GitHub Docs', url: 'https://docs.github.com' },
        { label: 'MDN Web Docs', url: 'https://developer.mozilla.org' }
      ]
    },
    'https://github.com/explore': {
      title: 'Explore Repositories — GitHub',
      category: 'Developer Platform',
      subtitle: 'Simulated Page · Trending Projects',
      description:
        'Discover open-source projects across JavaScript, Python, systems programming, and developer tools.',
      links: [
        { label: 'GitHub Home', url: 'https://github.com' },
        { label: 'GitHub Docs', url: 'https://docs.github.com' },
        { label: 'News Daily', url: 'https://news.example.com' }
      ]
    },
    'https://docs.github.com': {
      title: 'GitHub Documentation',
      category: 'Documentation',
      subtitle: 'Simulated Page · Guides & Reference',
      description:
        'Guides for version control, pull requests, workflows, and collaboration.',
      links: [
        { label: 'GitHub Home', url: 'https://github.com' },
        { label: 'Explore Trending', url: 'https://github.com/explore' },
        { label: 'MDN Web Docs', url: 'https://developer.mozilla.org' }
      ]
    },
    'https://developer.mozilla.org': {
      title: 'MDN Web Docs',
      category: 'Web Standards',
      subtitle: 'Simulated Page · Developer Reference',
      description:
        'Resources for web developers, documenting HTML, CSS, JavaScript, and Browser APIs.',
      links: [
        { label: 'History API', url: 'https://developer.mozilla.org/en-US/docs/Web/API/History_API' },
        { label: 'JavaScript Guide', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript' },
        { label: 'Wikipedia', url: 'https://en.wikipedia.org' }
      ]
    },
    'https://developer.mozilla.org/en-US/docs/Web/API/History_API': {
      title: 'History API — MDN Web Docs',
      category: 'Web APIs',
      subtitle: 'Simulated Reference · Session History',
      description:
        'The DOM History interface provides access to the browser session history and methods for stepping backward, forward, and updating state.',
      links: [
        { label: 'JavaScript Guide', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript' },
        { label: 'MDN Home', url: 'https://developer.mozilla.org' },
        { label: 'Stack (Wikipedia)', url: 'https://en.wikipedia.org/wiki/Stack_(abstract_data_type)' }
      ]
    },
    'https://developer.mozilla.org/en-US/docs/Web/JavaScript': {
      title: 'JavaScript Guide — MDN Web Docs',
      category: 'Programming',
      subtitle: 'Simulated Reference · Language Guide',
      description:
        'Learn core JavaScript data structures, closures, modules, and clean state management patterns.',
      links: [
        { label: 'History API', url: 'https://developer.mozilla.org/en-US/docs/Web/API/History_API' },
        { label: 'MDN Home', url: 'https://developer.mozilla.org' },
        { label: 'GitHub', url: 'https://github.com' }
      ]
    },
    'https://news.example.com': {
      title: 'News Daily',
      category: 'Headlines',
      subtitle: 'Simulated Page · Top Stories',
      description:
        'Daily dispatches in technology and science. Open articles in this tab or spawn new tabs to test independent histories.',
      links: [
        { label: 'Tech Brief', url: 'https://news.example.com/tech' },
        { label: 'Science Desk', url: 'https://news.example.com/science' },
        { label: 'New Tab', url: 'about:newtab' }
      ]
    },
    'https://news.example.com/tech': {
      title: 'Tech Brief — News Daily',
      category: 'Technology',
      subtitle: 'Simulated Article · Engineering',
      description:
        'Coverage of browser engines, developer tooling, and reliable software architectures.',
      links: [
        { label: 'Science Desk', url: 'https://news.example.com/science' },
        { label: 'News Home', url: 'https://news.example.com' },
        { label: 'GitHub', url: 'https://github.com' }
      ]
    },
    'https://news.example.com/science': {
      title: 'Science Desk — News Daily',
      category: 'Science',
      subtitle: 'Simulated Article · Research',
      description:
        'Highlights from mathematics, computing theory, and empirical verification.',
      links: [
        { label: 'Tech Brief', url: 'https://news.example.com/tech' },
        { label: 'News Home', url: 'https://news.example.com' },
        { label: 'Wikipedia', url: 'https://en.wikipedia.org' }
      ]
    }
  };

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function getSchemeBadge(url) {
    if (typeof url !== 'string') return 'PAGE';
    const lower = url.toLowerCase();
    if (lower.startsWith('https://')) return 'HTTPS';
    if (lower.startsWith('http://')) return 'HTTP';
    if (lower.startsWith('about:')) return 'ABOUT';
    return 'PAGE';
  }

  /**
   * Validates and normalizes a user-entered URL or page identifier.
   * Returns { ok: true, url, title } or { ok: false, error }.
   */
  function normalizePageInput(rawInput) {
    if (typeof rawInput !== 'string') {
      return { ok: false, error: 'URL input must be text.' };
    }

    const trimmed = rawInput.trim();
    if (!trimmed) {
      return { ok: false, error: 'Please enter a page URL or name.' };
    }

    if (trimmed.length > MAX_URL_LENGTH) {
      return { ok: false, error: `URL is too long (max ${MAX_URL_LENGTH} characters).` };
    }

    if (/[\u0000-\u001F\u007F<>]/.test(trimmed)) {
      return { ok: false, error: 'URL or page name contains invalid characters.' };
    }

    const lower = trimmed.toLowerCase();
    const blockedSchemes = ['javascript:', 'data:', 'vbscript:', 'file:'];
    for (const scheme of blockedSchemes) {
      if (lower.startsWith(scheme)) {
        return { ok: false, error: `Blocked unsafe URL scheme (${scheme}).` };
      }
    }

    if (lower.startsWith('about:')) {
      const target = lower.slice('about:'.length).trim();
      if (!target || /\s/.test(target)) {
        return { ok: false, error: 'Invalid about: page name.' };
      }
      const normalized = `about:${target}`;
      return { ok: true, url: normalized, title: deriveTitle(normalized) };
    }

    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)) {
      if (!/^https?:\/\//i.test(trimmed)) {
        return { ok: false, error: 'Only http://, https://, about:, or page names are supported.' };
      }
      try {
        const parsed = new URL(trimmed);
        if (!parsed.hostname) {
          return { ok: false, error: 'Invalid URL: missing host name.' };
        }
        const normalized =
          parsed.pathname === '/' && !parsed.search && !parsed.hash
            ? parsed.origin
            : parsed.href;
        return { ok: true, url: normalized, title: deriveTitle(normalized) };
      } catch (_err) {
        return { ok: false, error: 'Invalid URL format.' };
      }
    }

    if (
      !/\s/.test(trimmed) &&
      (/^localhost(:\d+)?(\/.*)?$/i.test(trimmed) ||
        /^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+(:\d+)?(\/.*)?$/.test(trimmed))
    ) {
      const prefix = /^localhost/i.test(trimmed) ? 'http://' : 'https://';
      try {
        const parsed = new URL(prefix + trimmed);
        if (!parsed.hostname) {
          return { ok: false, error: 'Invalid domain name.' };
        }
        const normalized =
          parsed.pathname === '/' && !parsed.search && !parsed.hash
            ? parsed.origin
            : parsed.href;
        return { ok: true, url: normalized, title: deriveTitle(normalized) };
      } catch (_err) {
        return { ok: false, error: 'Invalid domain format.' };
      }
    }

    return { ok: true, url: trimmed, title: deriveTitle(trimmed) };
  }

  const PRESET_ALIASES = {
    'https://google.com': 'https://www.google.com',
    'https://youtube.com': 'https://www.youtube.com',
    'https://wikipedia.org': 'https://en.wikipedia.org'
  };

  function lookupPreset(url) {
    return PRESET_PAGES[url] || PRESET_PAGES[PRESET_ALIASES[url]] || null;
  }

  function deriveTitle(url) {
    const preset = lookupPreset(url);
    if (preset) {
      return preset.title;
    }
    if (url.startsWith('about:')) {
      const name = url.slice('about:'.length);
      return name === 'newtab' ? 'New Tab' : `about:${name}`;
    }
    try {
      if (/^https?:\/\//i.test(url)) {
        const parsed = new URL(url);
        const path = parsed.pathname && parsed.pathname !== '/' ? parsed.pathname : '';
        return path ? `${parsed.hostname}${path}` : parsed.hostname;
      }
    } catch (_err) {
      // Fallback to raw label
    }
    return url;
  }

  function getPagePreview(url) {
    const preset = lookupPreset(url);
    if (preset) {
      return clone(preset);
    }
    const title = deriveTitle(url);
    return {
      title,
      category: /^https?:\/\//i.test(url) ? 'Web Page' : 'Custom Page',
      subtitle: /^https?:\/\//i.test(url) ? 'Simulated Web Page' : 'Simulated Page Node',
      description: `You are currently viewing "${url}". Use Back, Forward, or click a link below to inspect how this tab's history stack updates.`,
      links: [
        { label: 'New Tab', url: 'about:newtab' },
        { label: 'Wikipedia', url: 'https://en.wikipedia.org' },
        { label: 'GitHub', url: 'https://github.com' },
        { label: 'MDN Web Docs', url: 'https://developer.mozilla.org' }
      ]
    };
  }

  function getPresetUrls() {
    return Object.keys(PRESET_PAGES);
  }

  class BrowserHistoryTabEngine {
    constructor() {
      this.reset({ recordInitialAction: true });
    }

    reset(options = {}) {
      const recordInitialAction = options.recordInitialAction !== false;
      this.nextTabId = 2;
      this.tabs = [
        {
          id: 1,
          history: [
            {
              url: DEFAULT_HOME_URL,
              title: deriveTitle(DEFAULT_HOME_URL),
              visitedAt: nowIso()
            }
          ],
          currentIndex: 0,
          createdAt: nowIso()
        }
      ];
      this.closedTabs = [];
      this.activeTabId = 1;
      this.actionLog = [];
      if (recordInitialAction) {
        this._recordAndVerify('INIT', 'Initialized browser with Tab 1 at about:newtab', {
          tabId: 1,
          url: DEFAULT_HOME_URL,
          ok: true
        });
      } else {
        this.lastCheck = this.verifyInvariants();
      }
      return this.getState();
    }

    getActiveTabIndex() {
      return this.tabs.findIndex((t) => t.id === this.activeTabId);
    }

    getActiveTab() {
      const idx = this.getActiveTabIndex();
      return idx >= 0 ? this.tabs[idx] : null;
    }

    visit(rawInput) {
      const parsed = normalizePageInput(rawInput);
      if (!parsed.ok) {
        this._recordAndVerify('VISIT_ERROR', `Rejected invalid page input: ${parsed.error}`, {
          tabId: this.activeTabId,
          input: typeof rawInput === 'string' ? rawInput : String(rawInput),
          ok: false,
          error: parsed.error
        });
        return { ok: false, error: parsed.error, state: this.getState() };
      }

      const tab = this.getActiveTab();
      const currentEntry = tab.history[tab.currentIndex];

      if (currentEntry.url === parsed.url) {
        currentEntry.visitedAt = nowIso();
        this._recordAndVerify('RELOAD', `Reloaded "${parsed.url}" on Tab ${tab.id} (no duplicate history entry)`, {
          tabId: tab.id,
          url: parsed.url,
          ok: true
        });
        return {
          ok: true,
          reloaded: true,
          message: `Reloaded "${parsed.url}" (no duplicate entry added).`,
          state: this.getState()
        };
      }

      const discardedForward = tab.history.slice(tab.currentIndex + 1).map((e) => e.url);
      if (discardedForward.length > 0) {
        tab.history = tab.history.slice(0, tab.currentIndex + 1);
      }

      tab.history.push({
        url: parsed.url,
        title: parsed.title,
        visitedAt: nowIso()
      });
      tab.currentIndex = tab.history.length - 1;

      const truncationNote =
        discardedForward.length > 0
          ? ` — replaced ${discardedForward.length} forward ${discardedForward.length === 1 ? 'entry' : 'entries'} [${discardedForward.join(', ')}]`
          : '';

      this._recordAndVerify('VISIT', `Tab ${tab.id} visited "${parsed.url}"${truncationNote}`, {
        tabId: tab.id,
        url: parsed.url,
        discardedForward,
        ok: true
      });

      return {
        ok: true,
        discardedForward,
        message:
          discardedForward.length > 0
            ? `Visited "${parsed.url}" and replaced ${discardedForward.length} old forward ${discardedForward.length === 1 ? 'page' : 'pages'}.`
            : `Visited "${parsed.url}".`,
        state: this.getState()
      };
    }

    back() {
      const tab = this.getActiveTab();
      if (tab.currentIndex <= 0) {
        const error = `Cannot go Back on Tab ${tab.id}: already at the oldest page ("${tab.history[0].url}").`;
        this._recordAndVerify('BACK_BLOCKED', error, {
          tabId: tab.id,
          ok: false,
          error
        });
        return { ok: false, error, state: this.getState() };
      }

      const fromUrl = tab.history[tab.currentIndex].url;
      tab.currentIndex -= 1;
      const toUrl = tab.history[tab.currentIndex].url;

      this._recordAndVerify('BACK', `Tab ${tab.id} went Back: "${fromUrl}" → "${toUrl}"`, {
        tabId: tab.id,
        fromUrl,
        toUrl,
        ok: true
      });

      return { ok: true, message: `Went Back to "${toUrl}".`, state: this.getState() };
    }

    forward() {
      const tab = this.getActiveTab();
      if (tab.currentIndex >= tab.history.length - 1) {
        const error = `Cannot go Forward on Tab ${tab.id}: already at the newest page ("${tab.history[tab.currentIndex].url}").`;
        this._recordAndVerify('FORWARD_BLOCKED', error, {
          tabId: tab.id,
          ok: false,
          error
        });
        return { ok: false, error, state: this.getState() };
      }

      const fromUrl = tab.history[tab.currentIndex].url;
      tab.currentIndex += 1;
      const toUrl = tab.history[tab.currentIndex].url;

      this._recordAndVerify('FORWARD', `Tab ${tab.id} went Forward: "${fromUrl}" → "${toUrl}"`, {
        tabId: tab.id,
        fromUrl,
        toUrl,
        ok: true
      });

      return { ok: true, message: `Went Forward to "${toUrl}".`, state: this.getState() };
    }

    jumpToHistoryIndex(targetIndex) {
      const tab = this.getActiveTab();
      if (!Number.isInteger(targetIndex) || targetIndex < 0 || targetIndex >= tab.history.length) {
        const error = `Invalid history index ${targetIndex} for Tab ${tab.id}.`;
        this._recordAndVerify('JUMP_ERROR', error, { tabId: tab.id, targetIndex, ok: false, error });
        return { ok: false, error, state: this.getState() };
      }

      if (targetIndex === tab.currentIndex) {
        return { ok: true, message: 'Already at selected history entry.', state: this.getState() };
      }

      const fromUrl = tab.history[tab.currentIndex].url;
      const direction = targetIndex < tab.currentIndex ? 'Back' : 'Forward';
      tab.currentIndex = targetIndex;
      const toUrl = tab.history[tab.currentIndex].url;

      this._recordAndVerify(
        'JUMP_HISTORY',
        `Tab ${tab.id} jumped ${direction} to #${targetIndex + 1}: "${fromUrl}" → "${toUrl}"`,
        {
          tabId: tab.id,
          targetIndex,
          fromUrl,
          toUrl,
          ok: true
        }
      );

      return { ok: true, message: `Jumped to "${toUrl}".`, state: this.getState() };
    }

    openTab(rawUrl = DEFAULT_HOME_URL) {
      const parsed = normalizePageInput(rawUrl);
      if (!parsed.ok) {
        this._recordAndVerify('NEW_TAB_ERROR', `Rejected new tab URL: ${parsed.error}`, {
          input: rawUrl,
          ok: false,
          error: parsed.error
        });
        return { ok: false, error: parsed.error, state: this.getState() };
      }

      const newId = this.nextTabId++;
      const newTab = {
        id: newId,
        history: [
          {
            url: parsed.url,
            title: parsed.title,
            visitedAt: nowIso()
          }
        ],
        currentIndex: 0,
        createdAt: nowIso()
      };

      this.tabs.push(newTab);
      this.activeTabId = newId;

      this._recordAndVerify('NEW_TAB', `Opened Tab ${newId} at "${parsed.url}" and switched to it`, {
        tabId: newId,
        url: parsed.url,
        ok: true
      });

      return { ok: true, tabId: newId, message: `Opened Tab ${newId}.`, state: this.getState() };
    }

    switchTab(tabId) {
      const numericId = Number(tabId);
      const targetTab = this.tabs.find((t) => t.id === numericId);
      if (!targetTab) {
        const error = `Cannot switch tabs: Tab ${tabId} does not exist.`;
        this._recordAndVerify('SWITCH_TAB_ERROR', error, { tabId, ok: false, error });
        return { ok: false, error, state: this.getState() };
      }

      if (this.activeTabId === numericId) {
        return { ok: true, message: `Tab ${numericId} is already active.`, state: this.getState() };
      }

      const previousId = this.activeTabId;
      this.activeTabId = numericId;
      const currentUrl = targetTab.history[targetTab.currentIndex].url;

      this._recordAndVerify('SWITCH_TAB', `Switched from Tab ${previousId} → Tab ${numericId} ("${currentUrl}")`, {
        fromTabId: previousId,
        toTabId: numericId,
        url: currentUrl,
        ok: true
      });

      return { ok: true, message: `Switched to Tab ${numericId}.`, state: this.getState() };
    }

    cycleTab(direction = 1) {
      if (direction !== 1 && direction !== -1) {
        const error = `Invalid cycle direction: ${direction}. Must be 1 or -1.`;
        this._recordAndVerify('CYCLE_TAB_ERROR', error, { direction, ok: false, error });
        return { ok: false, error, state: this.getState() };
      }

      if (this.tabs.length <= 1) {
        const error = 'Cannot cycle tabs: only 1 tab is open.';
        this._recordAndVerify('CYCLE_TAB_BLOCKED', error, {
          tabId: this.activeTabId,
          direction,
          ok: false,
          error
        });
        return { ok: false, error, state: this.getState() };
      }

      const currentIdx = this.getActiveTabIndex();
      const nextIdx = (currentIdx + direction + this.tabs.length) % this.tabs.length;
      const previousId = this.activeTabId;
      const nextTab = this.tabs[nextIdx];
      this.activeTabId = nextTab.id;
      const currentUrl = nextTab.history[nextTab.currentIndex].url;
      const label = direction === 1 ? 'Next' : 'Previous';

      this._recordAndVerify(
        direction === 1 ? 'CYCLE_NEXT' : 'CYCLE_PREV',
        `Cycled ${label} Tab: Tab ${previousId} → Tab ${nextTab.id} ("${currentUrl}")`,
        {
          fromTabId: previousId,
          toTabId: nextTab.id,
          direction,
          wrapped:
            (direction === 1 && currentIdx === this.tabs.length - 1) ||
            (direction === -1 && currentIdx === 0),
          ok: true
        }
      );

      return { ok: true, tabId: nextTab.id, message: `Cycled to Tab ${nextTab.id}.`, state: this.getState() };
    }

    closeTab(tabId) {
      const numericId = Number(tabId);
      const idx = this.tabs.findIndex((t) => t.id === numericId);
      if (idx === -1) {
        const error = `Cannot close Tab ${tabId}: tab does not exist.`;
        this._recordAndVerify('CLOSE_TAB_ERROR', error, { tabId, ok: false, error });
        return { ok: false, error, state: this.getState() };
      }

      if (this.tabs.length === 1) {
        const error = 'Cannot close the last remaining tab. Use Reset to start fresh.';
        this._recordAndVerify('CLOSE_TAB_BLOCKED', error, { tabId: numericId, ok: false, error });
        return { ok: false, error, state: this.getState() };
      }

      const closedTab = this.tabs[idx];
      const closedUrl = closedTab.history[closedTab.currentIndex].url;
      this.tabs.splice(idx, 1);

      this.closedTabs.push({
        originalTabId: closedTab.id,
        history: clone(closedTab.history),
        currentIndex: closedTab.currentIndex,
        createdAt: closedTab.createdAt,
        closedAt: nowIso()
      });
      if (this.closedTabs.length > MAX_CLOSED_TABS) {
        this.closedTabs.shift();
      }

      if (this.activeTabId === numericId) {
        const nextActiveIdx = Math.min(idx, this.tabs.length - 1);
        this.activeTabId = this.tabs[nextActiveIdx].id;
      }

      this._recordAndVerify(
        'CLOSE_TAB',
        `Closed Tab ${numericId} ("${closedUrl}"); active tab is now Tab ${this.activeTabId}`,
        {
          closedTabId: numericId,
          activeTabId: this.activeTabId,
          ok: true
        }
      );

      return { ok: true, message: `Closed Tab ${numericId} (available to reopen).`, state: this.getState() };
    }

    reopenClosedTab() {
      if (this.closedTabs.length === 0) {
        const error = 'No recently closed tabs available to reopen.';
        this._recordAndVerify('REOPEN_TAB_BLOCKED', error, { ok: false, error });
        return { ok: false, error, state: this.getState() };
      }

      const snapshot = this.closedTabs.pop();
      const newId = this.nextTabId++;
      const restoredTab = {
        id: newId,
        history: clone(snapshot.history),
        currentIndex: snapshot.currentIndex,
        createdAt: snapshot.createdAt || nowIso()
      };

      this.tabs.push(restoredTab);
      this.activeTabId = newId;
      const currentUrl = restoredTab.history[restoredTab.currentIndex].url;

      this._recordAndVerify(
        'REOPEN_TAB',
        `Reopened previously closed Tab ${snapshot.originalTabId} as Tab ${newId} ("${currentUrl}", ${restoredTab.history.length} history entries preserved)`,
        {
          originalTabId: snapshot.originalTabId,
          tabId: newId,
          url: currentUrl,
          historyLength: restoredTab.history.length,
          ok: true
        }
      );

      return {
        ok: true,
        tabId: newId,
        message: `Reopened closed tab as Tab ${newId} with ${restoredTab.history.length} history entries restored.`,
        state: this.getState()
      };
    }

    _validateTabStructure(tab, label) {
      if (!tab || !Array.isArray(tab.history) || tab.history.length < 1) {
        return `${label} has empty/invalid history`;
      }
      if (!Number.isInteger(tab.currentIndex) || tab.currentIndex < 0 || tab.currentIndex >= tab.history.length) {
        return `${label} currentIndex (${tab.currentIndex}) out of bounds [0..${tab.history.length - 1}]`;
      }
      const invalidEntry = tab.history.find((e) => !e || typeof e.url !== 'string' || !e.url.trim());
      if (invalidEntry) {
        return `${label} contains an invalid history entry`;
      }
      return null;
    }

    /**
     * Checks all structural and behavioral consistency invariants across
     * the tab list, per-tab history stacks, closed-tab snapshots, active pointers, and action log.
     */
    verifyInvariants(lastActionType = null) {
      const checks = [];

      // 1. At least one tab open
      const hasTabs = Array.isArray(this.tabs) && this.tabs.length >= 1;
      checks.push({
        id: 'non_empty_tabs',
        name: 'Tab list is non-empty',
        passed: hasTabs,
        detail: hasTabs ? `${this.tabs.length} tab(s) open` : 'Tab list is empty'
      });

      // 2. Unique positive integer tab IDs & monotonic nextTabId
      const seenIds = new Set();
      let uniqueIds = true;
      let maxId = 0;
      for (const tab of this.tabs) {
        if (!Number.isInteger(tab.id) || tab.id <= 0 || seenIds.has(tab.id)) {
          uniqueIds = false;
          break;
        }
        seenIds.add(tab.id);
        if (tab.id > maxId) {
          maxId = tab.id;
        }
      }
      const monotonicNextId = Number.isInteger(this.nextTabId) && this.nextTabId > maxId;
      const idsValid = uniqueIds && monotonicNextId;
      checks.push({
        id: 'unique_tab_ids',
        name: 'All tab IDs are unique & nextTabId is safe',
        passed: idsValid,
        detail: idsValid
          ? `IDs: [${Array.from(seenIds).join(', ')}], nextTabId: ${this.nextTabId}`
          : 'Duplicate/invalid tab ID or unsafe nextTabId detected'
      });

      // 3. Exactly one valid active tab
      const activeMatches = this.tabs.filter((t) => t.id === this.activeTabId);
      const validActive = activeMatches.length === 1;
      checks.push({
        id: 'valid_active_tab',
        name: 'Active tab exists in tab list',
        passed: validActive,
        detail: validActive ? `Active Tab ID = ${this.activeTabId}` : `Invalid activeTabId = ${this.activeTabId}`
      });

      // 4. Every tab has valid non-empty history and valid currentIndex bounds
      let validHistories = true;
      let historyDetail = '';
      for (const tab of this.tabs) {
        const err = this._validateTabStructure(tab, `Tab ${tab.id}`);
        if (err) {
          validHistories = false;
          historyDetail = err;
          break;
        }
      }
      if (validHistories) {
        const activeTab = activeMatches[0];
        historyDetail = activeTab
          ? `All ${this.tabs.length} tab(s) valid; Active Tab ${activeTab.id} index ${activeTab.currentIndex}/${activeTab.history.length - 1}`
          : 'All tab histories valid';
      }
      checks.push({
        id: 'history_bounds',
        name: 'Every tab history & pointer is in bounds',
        passed: validHistories,
        detail: historyDetail
      });

      // 5. Back + Current + Forward partition consistency
      let partitionOk = true;
      let partitionDetail = '';
      for (const tab of this.tabs) {
        if (!Array.isArray(tab.history) || !Number.isInteger(tab.currentIndex)) {
          partitionOk = false;
          partitionDetail = `Tab ${tab.id} history structure invalid`;
          break;
        }
        const backCount = tab.currentIndex;
        const forwardCount = tab.history.length - 1 - tab.currentIndex;
        if (backCount < 0 || forwardCount < 0 || backCount + 1 + forwardCount !== tab.history.length) {
          partitionOk = false;
          partitionDetail = `Tab ${tab.id} stack partition mismatch`;
          break;
        }
      }
      if (partitionOk && activeMatches[0]) {
        const t = activeMatches[0];
        partitionDetail = `Active Tab ${t.id}: ${t.currentIndex} back + 1 current + ${t.history.length - 1 - t.currentIndex} forward = ${t.history.length}`;
      }
      checks.push({
        id: 'stack_partition',
        name: 'Back / Current / Forward stacks partition cleanly',
        passed: partitionOk,
        detail: partitionDetail || 'Partition verified'
      });

      // 6. Visit forward-truncation invariant (when last action was VISIT)
      let visitRuleOk = true;
      let visitRuleDetail = 'Not applicable (last action was not VISIT)';
      if (lastActionType === 'VISIT' && activeMatches[0]) {
        const t = activeMatches[0];
        visitRuleOk = t.currentIndex === t.history.length - 1;
        visitRuleDetail = visitRuleOk
          ? `Forward stack is empty (pointer at top index ${t.currentIndex})`
          : `Stale forward entries remain after VISIT (index ${t.currentIndex} of ${t.history.length - 1})`;
      }
      checks.push({
        id: 'visit_forward_truncation',
        name: 'Visiting a new page clears stale forward history',
        passed: visitRuleOk,
        detail: visitRuleDetail
      });

      // 7. Closed-tab recovery stack integrity
      let closedTabsOk = Array.isArray(this.closedTabs) && this.closedTabs.length <= MAX_CLOSED_TABS;
      let closedTabsDetail = '';
      if (closedTabsOk) {
        for (let i = 0; i < this.closedTabs.length; i++) {
          const err = this._validateTabStructure(this.closedTabs[i], `Closed snapshot #${i + 1}`);
          if (err) {
            closedTabsOk = false;
            closedTabsDetail = err;
            break;
          }
        }
      } else {
        closedTabsDetail = 'Closed tabs buffer is invalid or exceeds limit';
      }
      if (closedTabsOk) {
        closedTabsDetail = `${this.closedTabs.length} closed tab snapshot(s) valid`;
      }
      checks.push({
        id: 'closed_tabs_integrity',
        name: 'Closed-tab recovery stack is valid',
        passed: closedTabsOk,
        detail: closedTabsDetail
      });

      // 8. Action log sequential integrity
      let logOk = Array.isArray(this.actionLog);
      if (logOk) {
        for (let i = 0; i < this.actionLog.length; i++) {
          if (this.actionLog[i].step !== i + 1) {
            logOk = false;
            break;
          }
        }
      }
      checks.push({
        id: 'action_log_order',
        name: 'Action log steps are sequential',
        passed: logOk,
        detail: logOk ? `${this.actionLog.length} sequential step(s) recorded` : 'Action log step numbering gap detected'
      });

      const valid = checks.every((c) => c.passed);
      return {
        valid,
        checkedAt: nowIso(),
        checks
      };
    }

    _recordAndVerify(type, summary, details = {}) {
      const step = this.actionLog.length + 1;
      const entry = {
        step,
        type,
        summary,
        details: clone(details),
        timestamp: nowIso(),
        consistencyValid: true
      };
      this.actionLog.push(entry);

      const report = this.verifyInvariants(type);
      entry.consistencyValid = report.valid;
      this.lastCheck = report;
    }

    getState() {
      const activeTab = this.getActiveTab();
      const activeBack = activeTab ? activeTab.history.slice(0, activeTab.currentIndex) : [];
      const activeCurrent = activeTab ? activeTab.history[activeTab.currentIndex] : null;
      const activeForward = activeTab ? activeTab.history.slice(activeTab.currentIndex + 1) : [];

      return {
        activeTabId: this.activeTabId,
        nextTabId: this.nextTabId,
        closedTabsCount: this.closedTabs.length,
        tabs: this.tabs.map((tab) => ({
          id: tab.id,
          isActive: tab.id === this.activeTabId,
          currentIndex: tab.currentIndex,
          currentPage: clone(tab.history[tab.currentIndex]),
          canGoBack: tab.currentIndex > 0,
          canGoForward: tab.currentIndex < tab.history.length - 1,
          backCount: tab.currentIndex,
          forwardCount: tab.history.length - 1 - tab.currentIndex,
          history: clone(tab.history),
          createdAt: tab.createdAt
        })),
        activeSummary: {
          tabId: activeTab ? activeTab.id : null,
          currentPage: clone(activeCurrent),
          backStack: clone(activeBack),
          forwardStack: clone(activeForward),
          canGoBack: activeBack.length > 0,
          canGoForward: activeForward.length > 0
        },
        actionLog: clone(this.actionLog),
        consistency: clone(this.lastCheck)
      };
    }

    serialize() {
      return JSON.stringify({
        version: 2,
        nextTabId: this.nextTabId,
        activeTabId: this.activeTabId,
        tabs: this.tabs,
        closedTabs: this.closedTabs,
        actionLog: this.actionLog
      });
    }

    static deserialize(jsonStr) {
      if (typeof jsonStr !== 'string' || !jsonStr.trim()) {
        throw new Error('Saved state is empty.');
      }
      const parsed = JSON.parse(jsonStr);
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.tabs) || !Array.isArray(parsed.actionLog)) {
        throw new Error('Saved state structure is invalid.');
      }
      if (!Number.isInteger(parsed.nextTabId) || parsed.nextTabId <= 1) {
        throw new Error('Saved nextTabId is invalid.');
      }
      if (parsed.closedTabs !== undefined && !Array.isArray(parsed.closedTabs)) {
        throw new Error('Saved closedTabs list is invalid.');
      }

      const engine = new BrowserHistoryTabEngine();
      engine.tabs = clone(parsed.tabs);
      engine.closedTabs = Array.isArray(parsed.closedTabs) ? clone(parsed.closedTabs) : [];
      engine.activeTabId = parsed.activeTabId;
      engine.nextTabId = parsed.nextTabId;
      engine.actionLog = clone(parsed.actionLog);

      const report = engine.verifyInvariants();
      if (!report.valid) {
        const failedNames = report.checks.filter((c) => !c.passed).map((c) => c.name).join('; ');
        throw new Error(`Restored state failed consistency checks: ${failedNames}`);
      }
      engine.lastCheck = report;
      return engine;
    }
  }

  return {
    BrowserHistoryTabEngine,
    normalizePageInput,
    deriveTitle,
    getPagePreview,
    getPresetUrls,
    getSchemeBadge,
    DEFAULT_HOME_URL
  };
});
