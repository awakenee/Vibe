const SETTINGS_KEY = "pai.settings.v1";
const NOTES_KEY = "pai.notes.v1";
const CHAT_KEY = "pai.chat.v1";

const PRESETS = {
  openai: { baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini" },
  groq: { baseUrl: "https://api.groq.com/openai/v1", model: "llama-3.3-70b-versatile" },
  openrouter: { baseUrl: "https://openrouter.ai/api/v1", model: "openai/gpt-4o-mini" },
  ollama: { baseUrl: "http://localhost:11434/v1", model: "llama3.2" },
};

const DEFAULT_PROMPT =
  "You are the user's personal assistant. You know facts about them from their saved notes. Use those notes when relevant, be concise, and answer on a first-name-less, friendly basis.";

const settingsEl = {
  form: document.getElementById("settings-form"),
  baseUrl: document.getElementById("set-base-url"),
  apiKey: document.getElementById("set-api-key"),
  model: document.getElementById("set-model"),
  prompt: document.getElementById("set-prompt"),
  clearChat: document.getElementById("clear-chat"),
};

const chatEl = {
  log: document.getElementById("chat-log"),
  form: document.getElementById("chat-form"),
  input: document.getElementById("chat-input"),
  send: document.getElementById("chat-send"),
  badge: document.getElementById("model-badge"),
};

const noteEl = {
  form: document.getElementById("note-form"),
  input: document.getElementById("note-input"),
  search: document.getElementById("note-search"),
  list: document.getElementById("note-list"),
  count: document.getElementById("note-count"),
};

let settings = load(SETTINGS_KEY, {
  baseUrl: "https://api.openai.com/v1",
  apiKey: "",
  model: "gpt-4o-mini",
  prompt: DEFAULT_PROMPT,
});
let notes = load(NOTES_KEY, []);
let history = load(CHAT_KEY, []);
let busy = false;

function load(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function save(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function toast(message) {
  const el = document.getElementById("toast");
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (el.hidden = true), 2200);
}

function esc(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    tab.classList.add("active");
    document.getElementById("view-" + tab.dataset.tab).classList.add("active");
  });
});

function openSettings() {
  document.querySelector('.tab[data-tab="settings"]').click();
}

function renderBadge() {
  chatEl.badge.textContent = settings.model;
  chatEl.badge.hidden = !settings.model;
}

function renderNotes() {
  const query = noteEl.search.value.trim().toLowerCase();
  const visible = query
    ? notes.filter((n) => n.text.toLowerCase().includes(query))
    : notes;
  noteEl.list.innerHTML = "";
  for (const note of [...visible].reverse()) {
    const li = document.createElement("li");
    li.innerHTML = `
      <span class="note-text">${esc(note.text)}
        <span class="note-date">${new Date(note.at).toLocaleString()}</span>
      </span>
      <button type="button" aria-label="Delete note">✕</button>`;
    li.querySelector("button").addEventListener("click", () => {
      notes = notes.filter((n) => n.id !== note.id);
      save(NOTES_KEY, notes);
      renderNotes();
    });
    noteEl.list.appendChild(li);
  }
  noteEl.count.textContent = notes.length
    ? `${notes.length} note${notes.length === 1 ? "" : "s"} · used as memory in chats`
    : "No notes yet. Everything you save here becomes the AI's memory.";
}

noteEl.form.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = noteEl.input.value.trim();
  if (!text) return;
  notes.push({ id: crypto.randomUUID(), text, at: Date.now() });
  save(NOTES_KEY, notes);
  noteEl.input.value = "";
  renderNotes();
  toast("Note saved");
});

noteEl.search.addEventListener("input", renderNotes);

function loadSettingsForm() {
  settingsEl.baseUrl.value = settings.baseUrl;
  settingsEl.apiKey.value = settings.apiKey;
  settingsEl.model.value = settings.model;
  settingsEl.prompt.value = settings.prompt;
}

settingsEl.form.addEventListener("submit", (e) => {
  e.preventDefault();
  settings = {
    baseUrl: settingsEl.baseUrl.value.trim().replace(/\/+$/, ""),
    apiKey: settingsEl.apiKey.value.trim(),
    model: settingsEl.model.value.trim(),
    prompt: settingsEl.prompt.value.trim() || DEFAULT_PROMPT,
  };
  save(SETTINGS_KEY, settings);
  renderBadge();
  toast("Settings saved");
});

document.querySelectorAll(".presets [data-preset]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const preset = PRESETS[btn.dataset.preset];
    settingsEl.baseUrl.value = preset.baseUrl;
    settingsEl.model.value = preset.model;
  });
});

settingsEl.clearChat.addEventListener("click", () => {
  history = [];
  save(CHAT_KEY, history);
  renderChat();
  toast("Chat cleared");
});

function addMsg(role, text) {
  history.push({ role, text, at: Date.now() });
  save(CHAT_KEY, history);
  appendMsg(role, text);
  chatEl.log.scrollTop = chatEl.log.scrollHeight;
}

function appendMsg(role, text, meta) {
  const div = document.createElement("div");
  div.className = "msg " + role;
  div.innerHTML = meta ? `<span class="meta">${esc(meta)}</span>` : "";
  div.appendChild(document.createTextNode(text));
  chatEl.log.appendChild(div);
  return div;
}

function renderChat() {
  chatEl.log.innerHTML = "";
  if (!history.length) {
    const p = document.createElement("p");
    p.className = "hint";
    p.textContent = settings.apiKey
      ? "Say hi, or save facts about yourself in Notes so I remember them."
      : "Add your API key in Settings to start chatting. Save notes to give me memory.";
    chatEl.log.appendChild(p);
  }
  for (const m of history) appendMsg(m.role, m.text);
  chatEl.log.scrollTop = chatEl.log.scrollHeight;
}

function relevantNotes(message, k = 6) {
  const terms = message.toLowerCase().match(/[a-z0-9']{3,}/g) || [];
  const scored = notes.map((note) => {
    const lower = note.text.toLowerCase();
    let score = 0;
    for (const t of terms) if (lower.includes(t)) score++;
    return { note, score };
  });
  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((s) => s.note.text);
}

function buildMessages(message) {
  const memories = relevantNotes(message);
  let system = settings.prompt;
  if (memories.length) {
    system += "\n\nKnown facts about the user:\n- " + memories.join("\n- ");
  }
  const msgs = [{ role: "system", content: system }];
  for (const m of history.slice(-20)) {
    if (m.role === "user" || m.role === "assistant") {
      msgs.push({ role: m.role, content: m.text });
    }
  }
  return msgs;
}

async function streamChat(messages, onDelta) {
  const res = await fetch(settings.baseUrl + "/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + settings.apiKey,
    },
    body: JSON.stringify({
      model: settings.model,
      messages,
      stream: true,
      temperature: 0.7,
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`HTTP ${res.status} — ${body.slice(0, 300)}`);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop();
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const data = trimmed.slice(5).trim();
      if (data === "[DONE]") return;
      try {
        const json = JSON.parse(data);
        const delta = json.choices?.[0]?.delta?.content;
        if (delta) onDelta(delta);
      } catch {}
    }
  }
}

chatEl.form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (busy) return;
  const message = chatEl.input.value.trim();
  if (!message) return;
  if (!settings.apiKey && !settings.baseUrl.includes("localhost")) {
    toast("Add your API key in Settings first");
    openSettings();
    return;
  }

  busy = true;
  chatEl.send.disabled = true;
  chatEl.input.value = "";
  const hint = chatEl.log.querySelector(".hint");
  if (hint) hint.remove();

  addMsg("user", message);
  const bubble = appendMsg("assistant", "", "thinking…");
  chatEl.log.scrollTop = chatEl.log.scrollHeight;

  try {
    bubble.querySelector(".meta")?.remove();
    let reply = "";
    await streamChat(buildMessages(message), (delta) => {
      reply += delta;
      bubble.textContent = reply;
      chatEl.log.scrollTop = chatEl.log.scrollHeight;
    });
    if (!reply) {
      bubble.textContent = "(empty response — check the model name in Settings)";
      reply = "(empty response)";
    }
    history.push({ role: "assistant", text: reply, at: Date.now() });
    save(CHAT_KEY, history);
  } catch (err) {
    bubble.className = "msg error";
    bubble.textContent = "Request failed: " + err.message;
  } finally {
    busy = false;
    chatEl.send.disabled = false;
    chatEl.input.focus();
  }
});

loadSettingsForm();
renderBadge();
renderNotes();
renderChat();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js");
}
