import { NextResponse } from "next/server";

const WIDGET_JS = `(() => {
  const script =
    document.currentScript ||
    document.querySelector('script[data-slug][src*="/embed.js"]');
  if (!script) return;

  const slug = script.getAttribute("data-slug");
  if (!slug) return;

  const rawAccent = script.getAttribute("data-accent") || "#4338ca";
  const accent = /^#[0-9a-fA-F]{3,8}$/.test(rawAccent) ? rawAccent : "#4338ca";
  const position = script.getAttribute("data-position") === "left" ? "left" : "right";
  const customLabel = script.getAttribute("data-label") || "Ask FAQ AI";
  const origin = new URL(script.src, window.location.href).origin;

  if (document.getElementById("faq-ai-widget-host-" + slug)) return;

  const host = document.createElement("div");
  host.id = "faq-ai-widget-host-" + slug;
  host.style.position = "fixed";
  host.style.bottom = "20px";
  host.style[position] = "20px";
  host.style.zIndex = "2147483000";
  host.style.fontFamily = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  document.body.appendChild(host);

  const shadow = host.attachShadow({ mode: "open" });

  const sideProp = position === "left" ? "left: 0;" : "right: 0;";
  shadow.innerHTML = \`
    <style>
      :host { all: initial; }
      * { box-sizing: border-box; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
      .launcher {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        background: \${accent};
        color: #ffffff;
        border: none;
        border-radius: 9999px;
        padding: 12px 18px;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
        box-shadow: 0 12px 30px -8px rgba(15, 23, 42, 0.35);
        transition: transform 0.15s ease, opacity 0.15s ease;
      }
      .launcher:hover { transform: translateY(-1px); opacity: 0.96; }
      .launcher:focus-visible { outline: 3px solid #818cf8; outline-offset: 2px; }
      .panel {
        position: absolute;
        bottom: 58px;
        \${sideProp}
        width: min(370px, calc(100vw - 32px));
        height: min(510px, calc(100vh - 108px));
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 20px;
        box-shadow: 0 24px 60px -16px rgba(15, 23, 42, 0.28);
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      .panel[hidden] { display: none; }
      .header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 14px 16px;
        background: #0b1020;
        color: #ffffff;
      }
      .header-title { font-size: 14px; font-weight: 600; margin: 0; line-height: 1.25; }
      .header-sub { font-size: 11px; color: #94a3b8; margin-top: 2px; }
      .close-btn {
        background: transparent;
        border: none;
        color: #cbd5e1;
        font-size: 20px;
        line-height: 1;
        cursor: pointer;
        padding: 4px 6px;
        border-radius: 8px;
      }
      .close-btn:hover { background: rgba(255,255,255,0.12); color: #fff; }
      .badge {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-size: 10px;
        font-weight: 600;
        color: #065f46;
        background: #ecfdf5;
        border-bottom: 1px solid #d1fae5;
        padding: 5px 14px;
      }
      .messages {
        flex: 1;
        overflow-y: auto;
        padding: 14px;
        display: flex;
        flex-direction: column;
        gap: 10px;
        background: #f8fafc;
      }
      .empty {
        text-align: center;
        color: #64748b;
        font-size: 12px;
        padding: 28px 16px;
        line-height: 1.5;
      }
      .msg {
        max-width: 88%;
        padding: 10px 13px;
        border-radius: 14px;
        font-size: 13px;
        line-height: 1.45;
        white-space: pre-wrap;
        word-wrap: break-word;
      }
      .msg.user {
        align-self: flex-end;
        background: \${accent};
        color: #ffffff;
        border-bottom-right-radius: 4px;
      }
      .msg.bot {
        align-self: flex-start;
        background: #ffffff;
        color: #0f172a;
        border: 1px solid #e2e8f0;
        border-bottom-left-radius: 4px;
      }
      .msg.miss {
        align-self: flex-start;
        background: #fffbeb;
        color: #78350f;
        border: 1px solid #fde68a;
        border-bottom-left-radius: 4px;
      }
      .cites {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        margin-top: 8px;
        padding-top: 8px;
        border-top: 1px solid #e2e8f0;
      }
      .cite {
        font-size: 10.5px;
        color: #047857;
        background: #ecfdf5;
        border: 1px solid #a7f3d0;
        border-radius: 999px;
        padding: 2px 8px;
        text-decoration: none;
      }
      .cite:hover { text-decoration: underline; }
      .gap-note { font-size: 11px; color: #92400e; margin-top: 6px; font-weight: 500; }
      .form {
        display: flex;
        gap: 8px;
        padding: 10px 12px;
        border-top: 1px solid #e2e8f0;
        background: #ffffff;
      }
      .input {
        flex: 1;
        border: 1px solid #cbd5e1;
        border-radius: 10px;
        padding: 9px 12px;
        font-size: 13px;
        color: #0f172a;
        outline: none;
      }
      .input:focus { border-color: \${accent}; box-shadow: 0 0 0 2px rgba(67,56,202,0.16); }
      .send {
        background: \${accent};
        color: #ffffff;
        border: none;
        border-radius: 10px;
        padding: 0 14px;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
      }
      .send:disabled { opacity: 0.5; cursor: not-allowed; }
      .footer {
        text-align: center;
        font-size: 10px;
        color: #94a3b8;
        padding: 5px 10px 7px;
        background: #ffffff;
      }
      .footer a { color: #64748b; text-decoration: none; font-weight: 600; }
      .footer a:hover { text-decoration: underline; }
      @media (prefers-reduced-motion: reduce) {
        .launcher { transition: none; }
      }
    </style>
    <div class="panel" hidden role="dialog" aria-label="\${escapeAttr(customLabel)}">
      <div class="header">
        <div>
          <p class="header-title" id="faq-title">\${escapeHtml(customLabel)}</p>
          <p class="header-sub" id="faq-sub">Verified answers from our FAQ</p>
        </div>
        <button class="close-btn" type="button" aria-label="Close chat">&times;</button>
      </div>
      <div class="badge">&#10003; Strictly grounded in curated FAQ</div>
      <div class="messages" id="messages">
        <div class="empty">Ask a question below. Answers come only from our approved FAQ entries.</div>
      </div>
      <form class="form" id="chat-form">
        <input class="input" id="chat-input" type="text" placeholder="Type your question..." autocomplete="off" required />
        <button class="send" id="chat-send" type="submit">Ask</button>
      </form>
      <div class="footer">
        <a href="\${origin}/f/\${encodeURIComponent(slug)}" target="_blank" rel="noopener">Browse full FAQ</a>
        &middot; Powered by <a href="\${origin}" target="_blank" rel="noopener">FAQ AI</a>
      </div>
    </div>
    <button class="launcher" type="button" aria-expanded="false">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
      </svg>
      <span>\${escapeHtml(customLabel)}</span>
    </button>
  \`;

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }
  function escapeAttr(str) { return escapeHtml(str); }

  const panel = shadow.querySelector(".panel");
  const launcher = shadow.querySelector(".launcher");
  const closeBtn = shadow.querySelector(".close-btn");
  const titleEl = shadow.getElementById("faq-title");
  const subEl = shadow.getElementById("faq-sub");
  const messagesEl = shadow.getElementById("messages");
  const form = shadow.getElementById("chat-form");
  const input = shadow.getElementById("chat-input");
  const sendBtn = shadow.getElementById("chat-send");

  let loadedMeta = false;
  let hasMessages = false;

  async function loadMeta() {
    if (loadedMeta) return;
    loadedMeta = true;
    try {
      const res = await fetch(origin + "/api/embed/" + encodeURIComponent(slug));
      if (!res.ok) return;
      const data = await res.json();
      if (data.title) titleEl.textContent = data.title;
      if (data.description) subEl.textContent = data.description.slice(0, 72);
    } catch {}
  }

  function setOpen(open) {
    panel.hidden = !open;
    launcher.setAttribute("aria-expanded", String(open));
    if (open) {
      loadMeta();
      setTimeout(() => input.focus(), 40);
    }
  }

  launcher.addEventListener("click", () => setOpen(panel.hidden));
  closeBtn.addEventListener("click", () => { setOpen(false); launcher.focus(); });
  shadow.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !panel.hidden) { setOpen(false); launcher.focus(); }
  });

  function addMessage(role, text, opts = {}) {
    if (!hasMessages) {
      messagesEl.innerHTML = "";
      hasMessages = true;
    }
    const div = document.createElement("div");
    div.className = "msg " + (role === "user" ? "user" : opts.answered === false ? "miss" : "bot");
    div.textContent = text;

    if (opts.citations && opts.citations.length > 0) {
      const cites = document.createElement("div");
      cites.className = "cites";
      opts.citations.forEach((c) => {
        const a = document.createElement("a");
        a.className = "cite";
        a.href = origin + "/f/" + encodeURIComponent(slug);
        a.target = "_blank";
        a.rel = "noopener";
        a.textContent = "[" + c.category_title + "] " + c.question.slice(0, 34);
        cites.appendChild(a);
      });
      div.appendChild(cites);
    }

    if (opts.gapLogged) {
      const note = document.createElement("div");
      note.className = "gap-note";
      note.textContent = "Logged so the team can add this answer.";
      div.appendChild(note);
    }

    messagesEl.appendChild(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return div;
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const query = input.value.trim();
    if (!query || sendBtn.disabled) return;

    addMessage("user", query);
    input.value = "";
    sendBtn.disabled = true;

    const pending = addMessage("bot", "Searching curated FAQ...");
    try {
      const res = await fetch(origin + "/api/embed/" + encodeURIComponent(slug) + "/rag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
      });
      const data = await res.json();
      pending.remove();
      if (!res.ok) {
        addMessage("bot", data.error || "Unable to reach FAQ assistant.", { answered: false });
      } else {
        addMessage("bot", data.answer, {
          answered: data.answered,
          citations: data.citations || [],
          gapLogged: Boolean(data.gap_logged),
        });
      }
    } catch {
      pending.remove();
      addMessage("bot", "Network error — please try again.", { answered: false });
    } finally {
      sendBtn.disabled = false;
      input.focus();
    }
  });
})();
`;

export async function GET() {
  return new NextResponse(WIDGET_JS, {
    status: 200,
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
