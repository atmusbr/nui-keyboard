/**
 * Mock de ambiente NUI (FiveM) para rodar no navegador durante o dev.
 *
 * Fora do jogo não existe `GetParentResourceName`, o `fetch` para
 * `https://<resource>/<callback>` não resolve, e o client nunca dispara os
 * `SendNUIMessage`. Este módulo simula tudo isso. Todo o corpo fica atrás de
 * `import.meta.env.DEV && isBrowser()`, então em produção (`vite build`) vira
 * código morto e some do bundle, e dentro do CEF do FiveM não ativa.
 */
import isBrowser from "@utils/isBrowser";

if (import.meta.env.DEV && isBrowser()) {
  const THEME_URL = "https://atmusbr.github.io/theme.json";
  const BACKGROUND_URL = "https://atmusbr.github.io/background-blur.jpg";
  const FAVICON_URL = "https://atmusbr.github.io/favicon.png";

  // 1) Stub do resource name (usado por fetchNui/registerTheme).
  if (typeof window.GetParentResourceName !== "function") {
    window.GetParentResourceName = () => "keyboard";
  }

  // 2) Intercepta as chamadas NUI (https://<resource>/<callback>).
  const realFetch = window.fetch.bind(window);
  let themeCache = null;

  const getTheme = async () => {
    if (themeCache) return themeCache;
    try {
      const res = await realFetch(THEME_URL);
      themeCache = await res.json();
    } catch (err) {
      console.warn("[mock] falha ao buscar theme.json, usando defaults", err);
      themeCache = {};
    }
    return themeCache;
  };

  const callbacks = {
    // Tema buscado via fetchNui("Theme", {}, "vrp").
    Theme: () => getTheme(),
    // Ações: client só loga e fecha a NUI; devolvem {}.
    Success: (body) => {
      console.log("[mock] Success", body);
      return {};
    },
    Close: (body) => {
      console.log("[mock] Close", body);
      return {};
    },
    Button: (body) => {
      console.log("[mock] Button", body);
      return {};
    },
  };

  window.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : (input?.url ?? "");
    const match = /^https?:\/\/(?:keyboard|vrp|nui-fallback)\/(.+)$/.exec(url);
    if (!match) return realFetch(input, init);

    const method = match[1];
    let body = {};
    try {
      if (init?.body) body = JSON.parse(init.body);
    } catch {
      /* corpo não-JSON, ignora */
    }
    const handler = callbacks[method];
    const data = handler ? await handler(body) : {};
    return new Response(JSON.stringify(data ?? {}), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };

  // 3) Favicon + fundo (simula a cena do jogo atrás da NUI transparente).
  const applyAssets = () => {
    let icon = document.querySelector("link[rel~='icon']");
    if (!icon) {
      icon = document.createElement("link");
      icon.rel = "icon";
      document.head.appendChild(icon);
    }
    icon.href = FAVICON_URL;

    const s = document.body.style;
    s.backgroundImage = `url("${BACKGROUND_URL}")`;
    s.backgroundSize = "cover";
    s.backgroundPosition = "center";
    s.backgroundRepeat = "no-repeat";
  };
  if (document.body) applyAssets();
  else document.addEventListener("DOMContentLoaded", applyAssets);

  // 4) Helpers para testar pelo console do navegador (window.nui).
  const send = (Action, Payload) =>
    window.postMessage({ Action, Payload }, "*");

  // Dialog completo com todos os Modes do keyboard.
  const demoPayload = {
    Title: "Keyboard Mock",
    Subtitle: "Todos os modos de input",
    HideCancel: false,
    Rows: [
      { Mode: "text", Placeholder: "Texto livre", Required: true },
      { Mode: "number", Placeholder: "Número (> 0)", Required: true },
      { Mode: "password", Placeholder: "Senha" },
      { Mode: "area", Placeholder: "Área de texto" },
      {
        Mode: "options",
        Placeholder: "Escolha uma opção",
        Options: ["Um", "Dois", "Três"],
        Required: true,
      },
      { Mode: "slider", Placeholder: "Slider", Min: 0, Max: 100, Value: 50 },
      {
        Mode: "text",
        Placeholder: "Salvo (read-only)",
        Value: "abc123",
        Save: true,
      },
      {
        Mode: "button",
        Placeholder: "Disparar evento",
        Event: "demo:evento",
        Params: { x: 1 },
      },
    ],
  };

  window.nui = {
    send,
    open: (payload) => send("Open", payload ?? demoPayload),
    text: (placeholder = "Texto", required = false) =>
      send("Open", {
        Title: "Texto",
        Rows: [{ Mode: "text", Placeholder: placeholder, Required: required }],
      }),
  };

  const seed = () => {
    send("Open", demoPayload);

    console.log(
      [
        "%c[mock] Helpers de teste (window.nui):",
        "  nui.open()                                  // dialog demo (todos os modes)",
        "  nui.open({ Title, Subtitle, HideCancel, Rows })  // dialog customizado",
        "  nui.text('Placeholder', true)               // só um input text obrigatório",
        "  nui.send('Open', { Rows: [...] })            // qualquer payload manual",
      ].join("\n"),
      "font-weight:bold",
    );
  };

  // Espera o mount/listeners (useNuiEvent registra no onMounted).
  setTimeout(seed, 50);
}
