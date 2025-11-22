// service-worker.js
// Lightweight FlowMate background/service worker
const DEFAULT_BLOCKLIST = ['facebook.com','instagram.com','twitter.com','reddit.com','youtube.com'];
let blocklist = DEFAULT_BLOCKLIST.slice();
let isSessionActive = false;
let sessionStart = null;
let sessionEvents = [];
let lastActiveTabId = null;
const UPLOAD_INTERVAL_MIN = 1; // upload every 1 minute
const UPLOAD_URL = 'http://localhost:4000/api/upload'; // backend endpoint

function computeFlowScore(metrics) {
  const typingFactor = Math.min((metrics.typingSpeed || 0) / 200, 1);
  const mouseFactor = Math.min((metrics.mouseActivity || 0) / 100, 1);
  const tabPenalty = Math.min((metrics.tabSwitchRate || 0) / 10, 1);
  const idlePenalty = Math.min((metrics.idleSeconds || 0) / 60, 1);

  let score = 60;
  score += typingFactor * 25;
  score += mouseFactor * 10;
  score -= tabPenalty * 20;
  score -= idlePenalty * 15;
  if (metrics.distractionActive) score -= 30;
  score = Math.round(Math.max(0, Math.min(100, score)));
  let state = 'distracted';
  if (score >= 70) state = 'flow';
  else if (score >= 40) state = 'working';
  return { score, state };
}

async function postCommandToTab(tabId, cmd, payload) {
  try {
    // try sendMessage first
    chrome.tabs.sendMessage(tabId, { flowmateCmd: cmd, ...payload }, () => {});
  } catch (e) {
    try {
      await chrome.scripting.executeScript({
        target: { tabId },
        func: (cmd, payload) => window.postMessage({ flowmateCmd: cmd, ...payload }, '*'),
        args: [cmd, payload]
      });
    } catch(e){}
  }
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create('uploader', { periodInMinutes: UPLOAD_INTERVAL_MIN });
});

chrome.tabs.onActivated.addListener(async (activeInfo) => {
  lastActiveTabId = activeInfo.tabId;
  try {
    const tab = await chrome.tabs.get(activeInfo.tabId);
    if (isSessionActive) sessionEvents.push({type: 'tabActivated', ts: Date.now(), url: tab.url});
  } catch(e){}
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // messages from content.js forward events
  if (message && message._flowmate && message.payload) {
    sessionEvents.push({ type: message.payload.type, ts: message.payload.ts, url: sender.tab && sender.tab.url });
    // store minimal metrics for real-time processing (demo-level)
    // optionally compute a flow score per event and update extension popup
  }

  // commands from popup
  if (message && message.cmd) {
    if (message.cmd === 'startSession') {
      isSessionActive = true;
      sessionStart = Date.now();
      sessionEvents = [];
      sendResponse({ok:true});
    } else if (message.cmd === 'stopSession') {
      isSessionActive = false;
      uploadSessionSummary();
      sendResponse({ok:true});
    } else if (message.cmd === 'setBlocklist') {
      blocklist = message.list || DEFAULT_BLOCKLIST;
      sendResponse({ok:true});
    } else if (message.cmd === 'manualBlockTab') {
      const tabId = message.tabId;
      postCommandToTab(tabId, 'showOverlay', { reason: 'Site blocked by FlowMate' });
      sendResponse({ok:true});
    }
  }
  return true;
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'uploader' && isSessionActive) {
    await uploadSessionSummary();
  }
});

async function uploadSessionSummary() {
  try {
    const summary = buildSummary();
    // persist to chrome.storage.local
    const nowKey = 'sessions';
    const data = await chrome.storage.local.get(nowKey);
    const arr = data[nowKey] || [];
    arr.push(summary);
    await chrome.storage.local.set({ [nowKey]: arr });
    // upload to backend
    fetch(UPLOAD_URL, {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify(summary)
    }).catch(()=>{});
    sessionEvents = [];
  } catch(e) { console.error('uploadSessionSummary', e); }
}

function buildSummary() {
  const durationMs = Date.now() - (sessionStart || Date.now());
  const domains = {};
  for (const ev of sessionEvents) {
    if (ev.url) {
      try {
        const u = new URL(ev.url);
        domains[u.hostname] = (domains[u.hostname] || 0) + 1;
      } catch(e){}
    }
  }
  return {
    start: sessionStart,
    end: Date.now(),
    durationMs,
    events: sessionEvents.slice(0,200),
    topDomains: Object.entries(domains).sort((a,b)=>b[1]-a[1]).slice(0,10).map(x=>x[0])
  };
}
