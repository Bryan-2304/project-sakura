/* Project Sakura v3.1 — PWA registration */
(() => {
  "use strict";

  if (!("serviceWorker" in navigator)) return;

  window.addEventListener("load", async () => {
    try {
      const registration = await navigator.serviceWorker.register(
        "../service-worker.js",
        { scope: "../" }
      );

      document.documentElement.classList.add("pwa-ready");
      document.dispatchEvent(
        new CustomEvent("sakura:pwa-ready", {
          detail: { scope: registration.scope }
        })
      );

      registration.addEventListener("updatefound", () => {
        const worker = registration.installing;
        if (!worker) return;

        worker.addEventListener("statechange", () => {
          if (
            worker.state === "installed" &&
            navigator.serviceWorker.controller
          ) {
            window.ProjectSakura?.showSavedToast?.("🌸 Update ready");
          }
        });
      });

      console.info("Project Sakura service worker registered:", registration.scope);
    } catch (error) {
      console.warn("Project Sakura service worker registration failed.", error);
    }
  });
})();
