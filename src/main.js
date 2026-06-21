import { createApp } from "vue";
import App from "./App.vue";
import isBrowser from "@utils/isBrowser";
import "./style.css";

async function bootstrap() {
  // Só em dev e fora do CEF: ativa o mock antes do mount (patch de fetch).
  if (import.meta.env.DEV && isBrowser()) {
    await import("./mock/browser");
  }
  createApp(App).mount("#app");
}

bootstrap();
