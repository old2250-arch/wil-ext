// content.js — Wil Ext
(function () {
  'use strict';
  if (document.getElementById('__wilext_host__')) return;

  /* ── constants ──────────────────────────────────────────── */
  const LOGO  = 'https://github.com/old2250-arch/logo-digitalpedia/raw/refs/heads/main/payment/IMG-20261207-WA0099.jpg';
  const MODEL = 'qwen/qwen3.8-27b';
  const SYS   = 'Kamu adalah Wil, asisten AI yang cerdas dan membantu. Jawab dalam bahasa yang sama dengan pengguna. Berikan jawaban yang jelas, akurat, dan ringkas.';

  /* ── state ──────────────────────────────────────────────── */
  let isOpen   = false;
  let stealth  = false;
  let apiHist  = [];      // { role, content } for Groq
  let dispHist = [];      // { role, text, imgUrl } for display
  let pending  = null;    // { dataUrl, name }
  let busy     = false;
  let didDrag  = false;

  /* ── shadow host ────────────────────────────────────────── */
  const host = document.createElement('div');
  host.id = '__wilext_host__';
  Object.assign(host.style, {
    position: 'fixed', top: '0', left: '0',
    width: '0', height: '0',
    zIndex: '2147483647', pointerEvents: 'none',
    overflow: 'visible'
  });
  document.documentElement.appendChild(host);
  const shadow = host.attachShadow({ mode: 'open' });

  /* ── styles ─────────────────────────────────────────────── */
  const styleEl = document.createElement('style');
  styleEl.textContent = `
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    /* ── floating button ── */
    #btn {
      position: fixed;
      bottom: 80px; right: 20px;
      width: 56px; height: 56px;
      border-radius: 50%;
      overflow: hidden;
      cursor: pointer;
      pointer-events: all;
      box-shadow: 0 4px 18px rgba(0,0,0,.55), 0 0 0 2.5px rgba(255,255,255,.12);
      background: #1a1a2e;
      border: none;
      display: flex; align-items: center; justify-content: center;
      user-select: none;
      transition: transform .18s, box-shadow .18s;
    }
    #btn:hover { transform: scale(1.07); box-shadow: 0 6px 26px rgba(0,0,0,.65), 0 0 0 2.5px rgba(140,110,255,.4); }
    #btn:active { transform: scale(.96); }
    #btn img { width: 100%; height: 100%; object-fit: cover; pointer-events: none; border-radius: 50%; }
    .fbk { font-size: 20px; font-weight: 700; color: #b0a0ff; font-family: system-ui; }

    /* stealth mode — hampir invisible */
    #btn.stealth {
      opacity: 0.045;
      box-shadow: none;
      filter: blur(0.4px) grayscale(0.6);
      transform: scale(0.88);
      transition: opacity .4s, transform .4s, filter .4s, box-shadow .4s;
    }
    #btn.stealth:hover {
      opacity: 0.28;
      filter: none;
      transform: scale(0.92);
      box-shadow: 0 2px 8px rgba(0,0,0,.3);
    }

    /* ── panel ── */
    #panel {
      position: fixed;
      width: 360px; height: 530px;
      background: #0d0d1b;
      border: 1px solid rgba(255,255,255,.1);
      border-radius: 18px;
      box-shadow: 0 12px 50px rgba(0,0,0,.72);
      pointer-events: all;
      display: flex; flex-direction: column;
      overflow: hidden;
      font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
      font-size: 13px;
      color: #d4d4ee;
      transition: opacity .2s, transform .22s;
      transform-origin: bottom right;
    }
    #panel.off {
      opacity: 0; pointer-events: none;
      transform: scale(.96) translateY(8px);
    }

    /* ── header ── */
    .hd {
      display: flex; align-items: center; gap: 7px;
      padding: 10px 13px;
      background: #111128;
      border-bottom: 1px solid rgba(255,255,255,.07);
      flex-shrink: 0;
    }
    .hd-logo { width: 25px; height: 25px; border-radius: 50%; object-fit: cover; flex-shrink: 0; }
    .hd-name { flex: 1; font-size: 13px; font-weight: 600; color: #ddd8ff; letter-spacing: .3px; }

    .stag {
      display: flex; align-items: center; gap: 5px;
      background: rgba(255,255,255,.07);
      border: 1px solid rgba(255,255,255,.1);
      border-radius: 20px; padding: 3px 9px;
      cursor: pointer; font-size: 11px; color: #777;
      transition: all .2s; white-space: nowrap;
    }
    .stag.on { background: rgba(90,60,210,.22); border-color: rgba(120,100,255,.35); color: #9080ee; }
    .sdot { width: 7px; height: 7px; border-radius: 50%; background: #3a3a5a; transition: background .2s; flex-shrink: 0; }
    .stag.on .sdot { background: #7060d8; }

    .ibtn {
      all: unset;
      color: #555; cursor: pointer;
      font-size: 16px; padding: 2px 5px; border-radius: 5px;
      transition: color .18s; line-height: 1; pointer-events: all;
    }
    .ibtn:hover { color: #aaa; }

    /* ── messages ── */
    #msgs {
      flex: 1; overflow-y: auto;
      padding: 11px 10px;
      display: flex; flex-direction: column; gap: 9px;
      scrollbar-width: thin;
      scrollbar-color: rgba(255,255,255,.07) transparent;
    }
    #msgs::-webkit-scrollbar { width: 4px; }
    #msgs::-webkit-scrollbar-thumb { background: rgba(255,255,255,.08); border-radius: 2px; }

    .empty {
      display: flex; flex-direction: column;
      align-items: center; justify-content: center;
      height: 100%; gap: 10px; color: #2e2e4a;
    }
    .empty img { width: 36px; height: 36px; border-radius: 50%; opacity: .18; }
    .empty p { font-size: 12px; }

    .msg { display: flex; flex-direction: column; max-width: 86%; }
    .msg.u { align-self: flex-end; align-items: flex-end; }
    .msg.a { align-self: flex-start; align-items: flex-start; }

    .bbl {
      padding: 9px 13px; border-radius: 14px;
      line-height: 1.55; word-break: break-word;
    }
    .msg.u .bbl {
      background: linear-gradient(135deg, #5035b8, #38268a);
      color: #eeeaff; border-bottom-right-radius: 4px;
    }
    .msg.a .bbl {
      background: #1b1b32; color: #d0d0ec;
      border: 1px solid rgba(255,255,255,.06); border-bottom-left-radius: 4px;
    }
    .bbl-img {
      max-width: 100%; max-height: 148px;
      border-radius: 8px; margin-bottom: 6px;
      object-fit: cover; display: block;
    }

    /* thinking dots */
    .thinking {
      display: flex; gap: 5px; padding: 10px 14px;
      background: #1b1b32; border-radius: 14px; border-bottom-left-radius: 4px;
      border: 1px solid rgba(255,255,255,.06); align-self: flex-start;
    }
    .dot {
      width: 7px; height: 7px; border-radius: 50%; background: #5035b8;
      animation: bounce 1.2s ease-in-out infinite;
    }
    .dot:nth-child(2) { animation-delay: .18s; }
    .dot:nth-child(3) { animation-delay: .36s; }
    @keyframes bounce {
      0%,60%,100% { transform: translateY(0); opacity: .55; }
      30% { transform: translateY(-6px); opacity: 1; }
    }

    /* code blocks */
    .bbl code {
      background: rgba(255,255,255,.1); padding: 1px 5px;
      border-radius: 3px; font-family: Consolas, 'Courier New', monospace; font-size: 12px;
    }
    .bbl pre {
      background: rgba(0,0,0,.35); border-radius: 7px;
      padding: 8px 10px; overflow-x: auto; margin: 5px 0;
      max-width: 100%;
    }
    .bbl pre code { background: none; padding: 0; }
    .bbl b, .bbl strong { color: #c0aaff; }

    /* ── image preview bar ── */
    #pbar {
      display: flex; align-items: center; gap: 8px;
      padding: 7px 12px; background: #111128;
      border-top: 1px solid rgba(255,255,255,.06); flex-shrink: 0;
    }
    #pbar.h { display: none; }
    .pth { width: 32px; height: 32px; border-radius: 6px; object-fit: cover; }
    .pnm { flex: 1; font-size: 11px; color: #666; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .prm { all: unset; color: #555; cursor: pointer; font-size: 15px; padding: 2px; pointer-events: all; }
    .prm:hover { color: #cc4455; }

    /* ── input area ── */
    .ir {
      display: flex; align-items: flex-end; gap: 7px;
      padding: 9px 11px; background: #111128;
      border-top: 1px solid rgba(255,255,255,.07); flex-shrink: 0;
    }
    .ul-btn {
      width: 34px; height: 34px; border-radius: 50%;
      background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.1);
      cursor: pointer; display: flex; align-items: center; justify-content: center;
      font-size: 15px; transition: background .2s; flex-shrink: 0; pointer-events: all;
    }
    .ul-btn:hover { background: rgba(255,255,255,.13); }

    #txt {
      flex: 1;
      background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.1);
      border-radius: 18px; padding: 7px 13px;
      color: #e0dfff; font-size: 13px; font-family: inherit;
      resize: none; outline: none;
      min-height: 34px; max-height: 100px; line-height: 1.4;
      transition: border-color .2s;
    }
    #txt::placeholder { color: #3e3e5a; }
    #txt:focus { border-color: rgba(90,60,200,.5); }

    #send {
      all: unset;
      width: 34px; height: 34px; border-radius: 50%;
      background: linear-gradient(135deg, #5035b8, #38268a);
      color: #fff; cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      font-size: 15px; flex-shrink: 0;
      transition: transform .18s, opacity .18s; pointer-events: all;
    }
    #send:hover { transform: scale(1.06); }
    #send[disabled] { opacity: .4; cursor: not-allowed; transform: none !important; }
  `;
  shadow.appendChild(styleEl);

  /* ── markup ─────────────────────────────────────────────── */
  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <button id="btn" title="Wil Ext">
      <img id="bimg" src="${LOGO}" />
    </button>

    <div id="panel" class="off">
      <div class="hd">
        <img class="hd-logo" src="${LOGO}" />
        <span class="hd-name">Wil Ext</span>
        <div class="stag" id="stag">
          <span class="sdot"></span>
          <span id="slbl">Samaran OFF</span>
        </div>
        <button class="ibtn" id="clr" title="Hapus chat">🗑</button>
        <button class="ibtn" id="cls" title="Tutup">✕</button>
      </div>

      <div id="msgs">
        <div class="empty" id="emp">
          <img src="${LOGO}" />
          <p>Ketik pertanyaan atau upload gambar…</p>
        </div>
      </div>

      <div id="pbar" class="h">
        <img class="pth" id="pth" />
        <span class="pnm" id="pnm"></span>
        <button class="prm" id="prm">✕</button>
      </div>

      <div class="ir">
        <div class="ul-btn" id="ul-btn" title="Upload gambar">📎</div>
        <input type="file" id="finp" accept="image/*" style="display:none" />
        <textarea id="txt" rows="1" placeholder="Ketik pesan…"></textarea>
        <button id="send">➤</button>
      </div>
    </div>
  `;
  shadow.appendChild(wrap);

  /* ── refs ───────────────────────────────────────────────── */
  const $ = s => shadow.querySelector(s);
  const btnEl   = $('#btn');
  const bimgEl  = $('#bimg');
  const panelEl = $('#panel');
  const msgsEl  = $('#msgs');
  const empEl   = $('#emp');
  const stagEl  = $('#stag');
  const slblEl  = $('#slbl');
  const clrEl   = $('#clr');
  const clsEl   = $('#cls');
  const pbarEl  = $('#pbar');
  const pthEl   = $('#pth');
  const pnmEl   = $('#pnm');
  const prmEl   = $('#prm');
  const ulBtnEl = $('#ul-btn');
  const finpEl  = $('#finp');
  const txtEl   = $('#txt');
  const sendEl  = $('#send');

  /* logo fallbacks */
  bimgEl.onerror = () => {
    bimgEl.style.display = 'none';
    const fb = document.createElement('span');
    fb.className = 'fbk'; fb.textContent = 'W';
    btnEl.appendChild(fb);
  };
  $('#emp img').onerror = function () { this.style.display = 'none'; };
  $('.hd-logo').onerror = function () { this.style.display = 'none'; };

  /* ── persist load ───────────────────────────────────────── */
  chrome.storage.local.get(['stealth', 'hist', 'btnB', 'btnR'], r => {
    if (r.stealth !== undefined) { stealth = r.stealth; updateStealth(); }
    if (r.btnB) btnEl.style.bottom = r.btnB;
    if (r.btnR) btnEl.style.right  = r.btnR;
    if (r.hist && r.hist.length) {
      dispHist = r.hist;
      apiHist  = r.hist.map(m => ({ role: m.role, content: m.text || '' }));
      renderHist();
    }
  });

  /* ── helpers ────────────────────────────────────────────── */
  function updateStealth() {
    if (stealth) {
      stagEl.classList.add('on');
      slblEl.textContent = 'Samaran ON';
      btnEl.classList.add('stealth');
    } else {
      stagEl.classList.remove('on');
      slblEl.textContent = 'Samaran OFF';
      btnEl.classList.remove('stealth');
    }
  }

  function posPanel() {
    const bRect = btnEl.getBoundingClientRect();
    const panW = 360, panH = 530;
    let right  = window.innerWidth  - bRect.right;
    let bottom = window.innerHeight - bRect.top + 8;
    right  = Math.max(8, Math.min(window.innerWidth  - panW - 8, right));
    bottom = Math.max(8, Math.min(window.innerHeight - panH - 8, bottom));
    panelEl.style.right  = right  + 'px';
    panelEl.style.bottom = bottom + 'px';
  }

  function openPanel() {
    posPanel();
    isOpen = true;
    panelEl.classList.remove('off');
    setTimeout(() => txtEl.focus(), 50);
    scrollDown();
  }

  function closePanel() {
    isOpen = false;
    panelEl.classList.add('off');
  }

  function scrollDown() {
    msgsEl.scrollTop = msgsEl.scrollHeight;
  }

  function clearMsgs() {
    msgsEl.innerHTML = '';
    msgsEl.appendChild(empEl);
    empEl.style.display = 'flex';
  }

  function renderHist() {
    clearMsgs();
    if (!dispHist.length) return;
    dispHist.forEach(m => _bubble(m.role === 'user' ? 'u' : 'a', m.text, m.imgUrl || null));
    scrollDown();
  }

  function _bubble(cls, text, imgUrl) {
    empEl.style.display = 'none';
    const msgDiv = document.createElement('div');
    msgDiv.className = `msg ${cls}`;
    const bbl = document.createElement('div');
    bbl.className = 'bbl';
    if (imgUrl) {
      const img = document.createElement('img');
      img.className = 'bbl-img'; img.src = imgUrl;
      bbl.appendChild(img);
    }
    if (text) {
      const span = document.createElement('span');
      span.innerHTML = fmtText(text);
      bbl.appendChild(span);
    }
    msgDiv.appendChild(bbl);
    msgsEl.appendChild(msgDiv);
    scrollDown();
  }

  function showThinking() {
    empEl.style.display = 'none';
    const t = document.createElement('div');
    t.id = 'thinking'; t.className = 'thinking';
    t.innerHTML = '<div class="dot"></div><div class="dot"></div><div class="dot"></div>';
    msgsEl.appendChild(t);
    scrollDown();
  }

  function hideThinking() {
    const t = shadow.getElementById('thinking');
    if (t) t.remove();
  }

  function fmtText(raw) {
    // Strip Qwen3 thinking tags
    let t = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
    if (!t) return '';
    // Basic markdown
    t = t
      .replace(/```[\w]*\n?([\s\S]*?)```/g, '<pre><code>$1</code></pre>')
      .replace(/`([^`\n]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/\n/g, '<br>');
    return t;
  }

  /* ── events ─────────────────────────────────────────────── */

  /* button click */
  btnEl.addEventListener('click', () => {
    if (didDrag) return;
    if (isOpen) closePanel(); else openPanel();
  });

  /* close button */
  clsEl.addEventListener('click', e => { e.stopPropagation(); closePanel(); });

  /* stealth toggle */
  stagEl.addEventListener('click', e => {
    e.stopPropagation();
    stealth = !stealth;
    updateStealth();
    chrome.storage.local.set({ stealth });
    if (stealth && isOpen) closePanel();
  });

  /* clear chat */
  clrEl.addEventListener('click', e => {
    e.stopPropagation();
    apiHist = []; dispHist = [];
    chrome.storage.local.set({ hist: [] });
    clearMsgs();
  });

  /* upload button */
  ulBtnEl.addEventListener('click', () => finpEl.click());

  /* file selected */
  finpEl.addEventListener('change', e => {
    const f = e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = ev => {
      pending = { dataUrl: ev.target.result, name: f.name };
      pthEl.src = pending.dataUrl;
      pnmEl.textContent = f.name;
      pbarEl.classList.remove('h');
    };
    r.readAsDataURL(f);
    finpEl.value = '';
  });

  /* remove pending image */
  prmEl.addEventListener('click', () => {
    pending = null;
    pbarEl.classList.add('h');
  });

  /* textarea auto-resize */
  txtEl.addEventListener('input', () => {
    txtEl.style.height = 'auto';
    txtEl.style.height = Math.min(txtEl.scrollHeight, 100) + 'px';
  });

  /* enter to send */
  txtEl.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  });

  sendEl.addEventListener('click', send);

  /* ── send ───────────────────────────────────────────────── */
  async function send() {
    const text = txtEl.value.trim();
    if ((!text && !pending) || busy) return;

    busy = true;
    sendEl.setAttribute('disabled', '');
    txtEl.value = '';
    txtEl.style.height = 'auto';

    const img = pending;
    pending = null;
    pbarEl.classList.add('h');

    // Show user message
    _bubble('u', text, img?.dataUrl || null);

    // Build API content
    let userContent;
    if (img) {
      userContent = [
        { type: 'image_url', image_url: { url: img.dataUrl } },
        { type: 'text',      text: text || 'Tolong jelaskan gambar ini.' }
      ];
    } else {
      userContent = text;
    }

    apiHist.push({ role: 'user', content: userContent });
    dispHist.push({ role: 'user', text, imgUrl: img?.dataUrl || null });

    showThinking();

    try {
      const payload = {
        model: MODEL,
        messages: [
          { role: 'system', content: SYS },
          ...apiHist
        ],
        max_tokens: 2048,
        temperature: 0.65
      };

      const resp = await new Promise((res, rej) => {
        const timer = setTimeout(() => rej(new Error('Timeout — tidak ada respons (60 detik)')), 60000);
        chrome.runtime.sendMessage({ type: 'CHAT', payload }, r => {
          clearTimeout(timer);
          if (chrome.runtime.lastError) {
            rej(new Error(chrome.runtime.lastError.message));
          } else {
            res(r);
          }
        });
      });

      hideThinking();

      if (!resp || !resp.ok) {
        throw new Error(resp?.error || 'API error tidak diketahui');
      }

      let replyText = resp.data.choices?.[0]?.message?.content || '';
      // Strip Qwen3 thinking tokens
      replyText = replyText.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
      if (!replyText) replyText = '(Respons kosong dari model)';

      apiHist.push({ role: 'assistant', content: replyText });
      dispHist.push({ role: 'assistant', text: replyText });
      _bubble('a', replyText);

      // Save history (text only — image data too large for storage)
      const toSave = dispHist.map(m => ({ role: m.role, text: m.text }));
      chrome.storage.local.set({ hist: toSave });

      // Stealth: auto-close after response shown
      if (stealth) {
        setTimeout(closePanel, 3000);
      }

    } catch (err) {
      hideThinking();
      _bubble('a', `⚠️ Error: ${err.message}`);
    }

    busy = false;
    sendEl.removeAttribute('disabled');
    txtEl.focus();
  }

  /* ── drag (mouse) ───────────────────────────────────────── */
  let dx0 = 0, dy0 = 0, bR0 = 0, bB0 = 0;

  btnEl.addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    didDrag = false;
    dx0 = e.clientX; dy0 = e.clientY;
    const cs  = window.getComputedStyle(btnEl);
    bR0 = parseFloat(cs.right)  || 20;
    bB0 = parseFloat(cs.bottom) || 80;

    function onMove(e) {
      const ddx = e.clientX - dx0;
      const ddy = e.clientY - dy0;
      if (!didDrag && (Math.abs(ddx) > 4 || Math.abs(ddy) > 4)) didDrag = true;
      if (!didDrag) return;
      const nR = Math.max(8, Math.min(window.innerWidth  - 64, bR0 - ddx));
      const nB = Math.max(8, Math.min(window.innerHeight - 64, bB0 + ddy));
      btnEl.style.right  = nR + 'px';
      btnEl.style.bottom = nB + 'px';
      if (isOpen) posPanel();
    }

    function onUp() {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup',   onUp);
      if (didDrag) {
        chrome.storage.local.set({ btnR: btnEl.style.right, btnB: btnEl.style.bottom });
        setTimeout(() => { didDrag = false; }, 60);
      }
    }

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup',   onUp);
  });

  /* ── drag (touch) ───────────────────────────────────────── */
  btnEl.addEventListener('touchstart', e => {
    if (e.touches.length !== 1) return;
    didDrag = false;
    const t  = e.touches[0];
    dx0 = t.clientX; dy0 = t.clientY;
    const cs = window.getComputedStyle(btnEl);
    bR0 = parseFloat(cs.right)  || 20;
    bB0 = parseFloat(cs.bottom) || 80;
    e.preventDefault();
  }, { passive: false });

  btnEl.addEventListener('touchmove', e => {
    if (e.touches.length !== 1) return;
    const t   = e.touches[0];
    const ddx = t.clientX - dx0;
    const ddy = t.clientY - dy0;
    if (!didDrag && (Math.abs(ddx) > 4 || Math.abs(ddy) > 4)) didDrag = true;
    if (!didDrag) return;
    const nR = Math.max(8, Math.min(window.innerWidth  - 64, bR0 - ddx));
    const nB = Math.max(8, Math.min(window.innerHeight - 64, bB0 + ddy));
    btnEl.style.right  = nR + 'px';
    btnEl.style.bottom = nB + 'px';
    if (isOpen) posPanel();
    e.preventDefault();
  }, { passive: false });

  btnEl.addEventListener('touchend', () => {
    if (!didDrag) {
      if (isOpen) closePanel(); else openPanel();
    } else {
      chrome.storage.local.set({ btnR: btnEl.style.right, btnB: btnEl.style.bottom });
      setTimeout(() => { didDrag = false; }, 60);
    }
  });

})();
