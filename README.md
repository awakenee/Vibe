# Vibe

# Personal AI

A private, phone-first AI assistant as an installable PWA. It chats with you and grows a memory from the notes you save — relevant notes are automatically injected into every conversation.

No backend, no database: everything (notes, chat history, API key) stays on your device in `localStorage`, and requests go straight from your browser to your chosen OpenAI-compatible provider.

## Features

- **Chat** — streaming responses from any OpenAI-compatible API (OpenAI, Groq, OpenRouter, Ollama, …)
- **Notes & memory** — save facts and preferences; the most relevant notes are added to the AI's context on every message
- **Search** — filter notes instantly
- **Offline shell** — service worker caches the app so it opens without a connection
- **Private by design** — key and data never leave your phone except to call the model provider

## Run locally

```sh
python3 -m http.server 8080
```

Open `http://localhost:8080` — on the same Wi-Fi you can open `http://<computer-ip>:8080` on your phone.

## Put it on your phone

1. Host the folder somewhere with HTTPS — the easiest free option is GitHub Pages (push this folder to a repo, then Settings → Pages → deploy from branch).
2. On **Android (Chrome)**: open the URL → menu ⋮ → *Add to Home screen* → *Install*.
3. On **iPhone (Safari)**: open the URL → Share → *Add to Home Screen*.

It then runs fullscreen like a native app.

## Configure

Open the **Settings** tab:

1. Pick a provider preset (OpenAI / Groq / OpenRouter / Ollama) or enter any OpenAI-compatible base URL.
2. Paste your API key.
3. Set the model name.
4. Optionally edit the system prompt to tune the assistant's personality.

For a fully local setup, run [Ollama](https://ollama.com) and start it with `OLLAMA_ORIGINS=* ollama serve` so the browser may call it, then use the Ollama preset with key left empty.

> Note: the API host must allow browser (CORS) requests. OpenAI, Groq, and OpenRouter do. Some self-hosted proxies may need CORS configured.

## Files

```
index.html            app shell (chat / notes / settings tabs)
styles.css            dark, mobile-first UI
app.js                state, memory retrieval, streaming chat client
manifest.webmanifest  PWA manifest
sw.js                 offline cache
icons/                app icons
```
