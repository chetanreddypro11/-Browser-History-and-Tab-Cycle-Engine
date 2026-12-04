'use strict';

const assert = require('assert');
const {
  BrowserHistoryTabEngine,
  normalizePageInput,
  getPresetUrls,
  getSchemeBadge,
  DEFAULT_HOME_URL
} = require('./engine.js');

function assertConsistent(engine, context) {
  const state = engine.getState();
  assert.strictEqual(
    state.consistency.valid,
    true,
    `Consistency check failed (${context}): ${JSON.stringify(state.consistency.checks, null, 2)}`
  );
  assert.strictEqual(state.consistency.checks.length, 8);
  const directReport = engine.verifyInvariants();
  assert.strictEqual(
    directReport.valid,
    true,
    `Direct verifyInvariants failed (${context}): ${JSON.stringify(directReport.checks, null, 2)}`
  );
}

let passedTests = 0;
function test(name, fn) {
  fn();
  passedTests += 1;
  console.log(`PASS: ${name}`);
}

test('Initial state has 1 tab at about:newtab and valid consistency (8/8)', () => {
  const engine = new BrowserHistoryTabEngine();
  const state = engine.getState();
  assert.strictEqual(state.tabs.length, 1);
  assert.strictEqual(state.activeTabId, 1);
  assert.strictEqual(state.closedTabsCount, 0);
  assert.strictEqual(state.activeSummary.currentPage.url, DEFAULT_HOME_URL);
  assert.strictEqual(state.activeSummary.canGoBack, false);
  assert.strictEqual(state.activeSummary.canGoForward, false);
  assert.strictEqual(state.actionLog.length, 1);
  assertConsistent(engine, 'init');
});

test('Visit, Back, Forward, and Forward History Replacement after Back', () => {
  const engine = new BrowserHistoryTabEngine();

  engine.visit('Page A');
  engine.visit('Page B');
  engine.visit('Page C');
  assertConsistent(engine, 'after visiting A, B, C');

  let state = engine.getState();
  assert.deepStrictEqual(
    state.activeSummary.backStack.map((e) => e.url),
    ['about:newtab', 'Page A', 'Page B']
  );
  assert.strictEqual(state.activeSummary.currentPage.url, 'Page C');
  assert.deepStrictEqual(state.activeSummary.forwardStack, []);

  assert.strictEqual(engine.back().ok, true);
  assert.strictEqual(engine.back().ok, true);
  assertConsistent(engine, 'after 2x back');

  state = engine.getState();
  assert.strictEqual(state.activeSummary.currentPage.url, 'Page A');
  assert.deepStrictEqual(
    state.activeSummary.forwardStack.map((e) => e.url),
    ['Page B', 'Page C']
  );

  assert.strictEqual(engine.forward().ok, true);
  assertConsistent(engine, 'after 1x forward');
  assert.strictEqual(engine.getState().activeSummary.currentPage.url, 'Page B');

  assert.strictEqual(engine.back().ok, true);
  const visitD = engine.visit('Page D');
  assert.strictEqual(visitD.ok, true);
  assert.deepStrictEqual(visitD.discardedForward, ['Page B', 'Page C']);
  assertConsistent(engine, 'after replacing forward history with Page D');

  state = engine.getState();
  assert.deepStrictEqual(
    state.tabs[0].history.map((e) => e.url),
    ['about:newtab', 'Page A', 'Page D']
  );
  assert.strictEqual(state.activeSummary.currentPage.url, 'Page D');
  assert.strictEqual(state.activeSummary.canGoForward, false);
  assert.strictEqual(engine.forward().ok, false);
  assertConsistent(engine, 'after blocked forward');
});

test('Reloading current URL does not create duplicate entry or break forward stack', () => {
  const engine = new BrowserHistoryTabEngine();
  engine.visit('google.com');
  engine.visit('github.com');
  engine.back();
  const reloadRes = engine.visit('https://google.com');
  assert.strictEqual(reloadRes.ok, true);
  assert.strictEqual(reloadRes.reloaded, true);

  const state = engine.getState();
  assert.deepStrictEqual(
    state.tabs[0].history.map((e) => e.url),
    ['about:newtab', 'https://google.com', 'https://github.com']
  );
  assert.strictEqual(state.activeSummary.currentPage.url, 'https://google.com');
  assert.strictEqual(state.activeSummary.canGoForward, true);
  assertConsistent(engine, 'after reload');
});

test('Multi-tab isolation, switching, cycling (wrap-around), closing, and reopening closed tabs', () => {
  const engine = new BrowserHistoryTabEngine();
  engine.visit('Tab1-Page1');

  assert.strictEqual(engine.reopenClosedTab().ok, false);
  assert.strictEqual(engine.cycleTab(1).ok, false);
  assertConsistent(engine, 'single tab cycle & empty reopen blocked');

  const t2 = engine.openTab('https://en.wikipedia.org');
  assert.strictEqual(t2.ok, true);
  assert.strictEqual(t2.tabId, 2);
  engine.visit('https://github.com');
  engine.visit('https://developer.mozilla.org');
  engine.back(); // Tab 2 now at github.com with forward [developer.mozilla.org]

  const t3 = engine.openTab();
  assert.strictEqual(t3.ok, true);
  assert.strictEqual(t3.tabId, 3);
  engine.visit('Tab3-Page1');
  assertConsistent(engine, 'after opening 3 tabs');

  // Cycle Next from Tab 3 wraps around to Tab 1
  const wrapNext = engine.cycleTab(1);
  assert.strictEqual(wrapNext.ok, true);
  assert.strictEqual(engine.getState().activeTabId, 1);
  assert.strictEqual(engine.getState().activeSummary.currentPage.url, 'Tab1-Page1');
  assertConsistent(engine, 'after cycle wrap forward');

  // Cycle Prev from Tab 1 wraps around to Tab 3
  const wrapPrev = engine.cycleTab(-1);
  assert.strictEqual(wrapPrev.ok, true);
  assert.strictEqual(engine.getState().activeTabId, 3);
  assert.strictEqual(engine.getState().activeSummary.currentPage.url, 'Tab3-Page1');
  assertConsistent(engine, 'after cycle wrap backward');

  // Close Tab 2 and verify reopenClosedTab restores its entire Back/Forward history!
  assert.strictEqual(engine.closeTab(2).ok, true);
  assert.strictEqual(engine.getState().closedTabsCount, 1);
  assertConsistent(engine, 'after closing Tab 2');

  const reopened = engine.reopenClosedTab();
  assert.strictEqual(reopened.ok, true);
  assert.strictEqual(reopened.tabId, 4);
  const state = engine.getState();
  assert.strictEqual(state.activeTabId, 4);
  assert.strictEqual(state.closedTabsCount, 0);
  assert.strictEqual(state.activeSummary.currentPage.url, 'https://github.com');
  assert.strictEqual(state.activeSummary.backStack.length, 1);
  assert.strictEqual(state.activeSummary.forwardStack.length, 1);
  assertConsistent(engine, 'after reopening closed Tab 2 as Tab 4');

  // Close Tab 4 and Tab 3
  assert.strictEqual(engine.closeTab(4).ok, true);
  assert.strictEqual(engine.closeTab(3).ok, true);
  assert.strictEqual(engine.getState().tabs.length, 1);

  // Cannot close last remaining tab
  assert.strictEqual(engine.closeTab(1).ok, false);
  assert.strictEqual(engine.getState().tabs.length, 1);
  assertConsistent(engine, 'after blocked close of last tab');
});

test('Error handling: invalid URLs, bounds checks, invalid tab IDs, corrupted serialization', () => {
  const engine = new BrowserHistoryTabEngine();

  assert.strictEqual(engine.back().ok, false);
  assert.strictEqual(engine.forward().ok, false);
  assert.strictEqual(engine.visit('').ok, false);
  assert.strictEqual(engine.visit('   ').ok, false);
  assert.strictEqual(engine.visit('http://').ok, false);
  assert.strictEqual(engine.visit('javascript:alert(1)').ok, false);
  assert.strictEqual(engine.visit('data:text/html,hi').ok, false);
  assert.strictEqual(engine.visit('ftp://files.example.com').ok, false);
  assert.strictEqual(engine.visit('<script>alert(1)</script>').ok, false);
  assert.strictEqual(engine.switchTab(999).ok, false);
  assert.strictEqual(engine.closeTab(999).ok, false);
  assert.strictEqual(engine.jumpToHistoryIndex(-1).ok, false);
  assert.strictEqual(engine.jumpToHistoryIndex(99).ok, false);
  assert.strictEqual(engine.cycleTab(2).ok, false);
  assertConsistent(engine, 'after all error cases');

  assert.throws(() => BrowserHistoryTabEngine.deserialize('not-json'));
  assert.throws(() =>
    BrowserHistoryTabEngine.deserialize(JSON.stringify({ tabs: [], nextTabId: 2, activeTabId: 1, actionLog: [] }))
  );
  assert.throws(() =>
    BrowserHistoryTabEngine.deserialize(
      JSON.stringify({
        version: 2,
        nextTabId: 2,
        activeTabId: 1,
        tabs: [{ id: 1, history: [{ url: 'about:newtab' }], currentIndex: 0 }],
        closedTabs: 'bad-type',
        actionLog: []
      })
    )
  );
  assert.throws(() =>
    BrowserHistoryTabEngine.deserialize(
      JSON.stringify({
        version: 2,
        nextTabId: 2,
        activeTabId: 1,
        tabs: [{ id: 1, history: [{ url: 'about:newtab' }], currentIndex: 0 }],
        closedTabs: [{ history: [], currentIndex: 0 }],
        actionLog: []
      })
    )
  );

  // Valid round-trip serialize / deserialize with closed tabs preserved
  engine.visit('example.com');
  engine.openTab('docs.org');
  engine.visit('github.com');
  engine.closeTab(2);
  const raw = engine.serialize();
  const restored = BrowserHistoryTabEngine.deserialize(raw);
  assertConsistent(restored, 'after valid deserialize');
  assert.strictEqual(restored.getState().tabs.length, 1);
  assert.strictEqual(restored.getState().closedTabsCount, 1);
  assert.strictEqual(restored.reopenClosedTab().ok, true);
  assert.strictEqual(restored.getState().activeSummary.currentPage.url, 'https://github.com');
});

test('URL normalization, scheme badges, and preset catalog', () => {
  assert.strictEqual(normalizePageInput('google.com').url, 'https://google.com');
  assert.strictEqual(normalizePageInput('https://google.com/').url, 'https://google.com');
  assert.strictEqual(normalizePageInput('localhost:3000/app').url, 'http://localhost:3000/app');
  assert.strictEqual(normalizePageInput('ABOUT:NEWTAB').url, 'about:newtab');
  assert.strictEqual(normalizePageInput('Page Alpha').url, 'Page Alpha');

  assert.strictEqual(getSchemeBadge('https://github.com'), 'HTTPS');
  assert.strictEqual(getSchemeBadge('http://localhost:3000'), 'HTTP');
  assert.strictEqual(getSchemeBadge('about:newtab'), 'ABOUT');
  assert.strictEqual(getSchemeBadge('Page Alpha'), 'PAGE');

  assert.ok(getPresetUrls().includes('about:newtab'));
  assert.ok(getPresetUrls().includes('https://github.com'));
});

console.log(`\nAll ${passedTests} test suites passed!`);
