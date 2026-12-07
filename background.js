// background.js — Wil Ext: Groq API proxy
'use strict';

const API_KEY = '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';
const API_URL = 'https://api.groq.com/openai/v1/chat/completions';

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type !== 'CHAT') return false;

  (async () => {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 55000);

      const res = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${API_KEY}`
        },
        body: JSON.stringify(msg.payload),
        signal: ctrl.signal
      });

      clearTimeout(timer);

      if (!res.ok) {
        let errMsg = `HTTP ${res.status}`;
        try {
          const e = await res.json();
          errMsg = e.error?.message || errMsg;
        } catch {}
        sendResponse({ ok: false, error: errMsg });
        return;
      }

      const data = await res.json();
      sendResponse({ ok: true, data });
    } catch (e) {
      const msg = e.name === 'AbortError' ? 'Request timeout (55s)' : e.message;
      sendResponse({ ok: false, error: msg });
    }
  })();

  return true; // keep channel open for async
});
