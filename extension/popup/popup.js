// popup.js
document.getElementById('startBtn').addEventListener('click', () => {
  chrome.runtime.sendMessage({cmd:'startSession'}, (res)=> {
    document.getElementById('sessionStatus').innerText = 'running';
  });
});
document.getElementById('stopBtn').addEventListener('click', () => {
  chrome.runtime.sendMessage({cmd:'stopSession'}, (res)=> {
    document.getElementById('sessionStatus').innerText = 'stopped';
  });
});
document.getElementById('saveBlock').addEventListener('click', () => {
  const list = document.getElementById('blocklist').value.split(',').map(s=>s.trim()).filter(Boolean);
  chrome.runtime.sendMessage({cmd:'setBlocklist', list}, ()=> alert('Saved'));
});

// show saved sessions count or last flow score
(async function init() {
  const data = await chrome.storage.local.get(['sessions']);
  const sessions = data.sessions || [];
  document.getElementById('flowScore').innerText = '-';
})();
