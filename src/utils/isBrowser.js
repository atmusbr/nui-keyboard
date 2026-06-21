/**
 * Detecta se a NUI roda num navegador comum (dev) e não dentro do CEF do FiveM.
 * Dentro do jogo existe `window.invokeNative`; no navegador, não.
 * @returns {boolean}
 */
export default function isBrowser() {
  return typeof window !== "undefined" && !window.invokeNative;
}
