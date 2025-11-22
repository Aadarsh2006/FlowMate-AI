// content.js — forwards events to extension background via chrome.runtime.sendMessage
(function(){
  if (window.__flowmate_installed) return;
  window.__flowmate_installed = true;

  function sendToBackground(payload) {
    try {
      chrome.runtime.sendMessage({ _flowmate: true, payload }, () => {});
    } catch (e) {
      // If chrome.runtime not available (page context), fallback
      window.postMessage({ flowmateEventBridge: payload }, '*');
    }
  }

  let lastKeyTs = Date.now();
  let keyCount = 0;
  let mouseMoveCount = 0;

  document.addEventListener('keydown', (ev) => {
    keyCount++;
    lastKeyTs = Date.now();
    sendToBackground({ type: 'key', ts: Date.now() });
  }, true);

  document.addEventListener('mousemove', (ev) => {
    mouseMoveCount++;
    sendToBackground({ type: 'mouse', ts: Date.now() });
  }, true);

  document.addEventListener('visibilitychange', () => {
    sendToBackground({ type: 'visibility', hidden: document.hidden, ts: Date.now() });
  }, true);

  // overlay commands from extension
  window.addEventListener('message', (ev) => {
    if (!ev.data || !ev.data.flowmateCmd) return;
    const cmd = ev.data.flowmateCmd;
    if (cmd === 'showOverlay') {
      showOverlay(ev.data.reason || 'Blocked');
    } else if (cmd === 'hideOverlay') {
      hideOverlay();
    }
  });

  let overlayEl = null;
  function showOverlay(reason) {
    if (overlayEl) return;
    overlayEl = document.createElement('div');
    overlayEl.style.position = 'fixed';
    overlayEl.style.inset = '0';
    overlayEl.style.zIndex = 2147483647;
    overlayEl.style.background = 'rgba(0,0,0,0.85)';
    overlayEl.style.color = 'white';
    overlayEl.style.display = 'flex';
    overlayEl.style.flexDirection = 'column';
    overlayEl.style.alignItems = 'center';
    overlayEl.style.justifyContent = 'center';
    overlayEl.style.fontFamily = 'Arial, sans-serif';
    overlayEl.innerHTML = `<div style="text-align:center"><h1 style="margin:0;padding:0">Take a break</h1><p style="margin-top:10px">${reason}</p><button id="flowmate-dismiss" style="margin-top:12px;padding:8px 12px">Continue anyway</button></div>`;
    document.body.appendChild(overlayEl);
    document.getElementById('flowmate-dismiss').addEventListener('click', () => {
      sendToBackground({ type: 'overlayDismiss', ts: Date.now() });
      hideOverlay();
    });
  }
  function hideOverlay() {
    if (!overlayEl) return;
    overlayEl.remove();
    overlayEl = null;
  }
})();
