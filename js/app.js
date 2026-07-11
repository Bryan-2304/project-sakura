/* =========================================================
   Project Sakura v3.1
   Mission 01 — Component 01.5: app.js

   Core interaction layer:
   - Bottom navigation
   - Smooth section navigation
   - Interactive checklists
   - Rating controls
   - Photo upload previews
   - Notes autosave hooks
   - Saved toast notifications
   - Active section tracking
   - Theme hooks
   - Graceful fallbacks before storage.js/progress.js are added
   ========================================================= */

(() => {
  "use strict";

  const APP_NAME = "Project Sakura";
  const MISSION_ID = "mission01";
  const STORAGE_PREFIX = "projectSakura";

  const state = {
    activeSection: null,
    saveTimer: null,
    observer: null
  };

  const selectors = {
    header: ".app-header",
    content: ".content",
    bottomNav: ".bottom-nav",
    bottomNavButtons: ".bottom-nav button",
    sections: ".content section",
    checkItems: ".check-item",
    ratings: ".rating",
    photoInputs: 'input[type="file"][data-photo-upload], .photo-upload input[type="file"]',
    noteFields: ".note-field, .text-field, textarea[data-save], input[data-save]",
    themeControls: "[data-theme-toggle]",
    resetControls: "[data-reset-mission]",
    saveToast: "[data-save-toast]"
  };

  const navTargets = [
    { label: "Home", section: "hero" },
    { label: "Route", section: "journey-overview" },
    { label: "Memory", section: "mission-complete" },
    { label: "Journal", section: "couple" },
    { label: "Settings", section: "resources" }
  ];

  function storageKey(key) {
    return `${STORAGE_PREFIX}:${MISSION_ID}:${key}`;
  }

  function hasExternalStorage() {
    return Boolean(
      window.SakuraStorage &&
      typeof window.SakuraStorage.get === "function" &&
      typeof window.SakuraStorage.set === "function"
    );
  }

  function storeValue(key, value) {
    try {
      if (hasExternalStorage()) {
        window.SakuraStorage.set(MISSION_ID, key, value);
      } else {
        localStorage.setItem(storageKey(key), JSON.stringify(value));
      }
      return true;
    } catch (error) {
      console.warn(`${APP_NAME}: unable to save "${key}".`, error);
      return false;
    }
  }

  function readValue(key, fallback = null) {
    try {
      if (hasExternalStorage()) {
        const value = window.SakuraStorage.get(MISSION_ID, key);
        return value ?? fallback;
      }

      const raw = localStorage.getItem(storageKey(key));
      return raw === null ? fallback : JSON.parse(raw);
    } catch (error) {
      console.warn(`${APP_NAME}: unable to read "${key}".`, error);
      return fallback;
    }
  }

  function removeValue(key) {
    try {
      if (
        window.SakuraStorage &&
        typeof window.SakuraStorage.remove === "function"
      ) {
        window.SakuraStorage.remove(MISSION_ID, key);
      } else {
        localStorage.removeItem(storageKey(key));
      }
    } catch (error) {
      console.warn(`${APP_NAME}: unable to remove "${key}".`, error);
    }
  }

  function ensureElementId(element, prefix, index) {
    if (element.id) return element.id;
    const generated = `${prefix}-${index + 1}`;
    element.id = generated;
    return generated;
  }

  function showSavedToast(message = "✔ Saved") {
    let toast = document.querySelector(selectors.saveToast);

    if (!toast) {
      toast = document.createElement("div");
      toast.dataset.saveToast = "true";
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      toast.style.cssText = [
        "position:fixed",
        "left:50%",
        "bottom:calc(var(--bottom-nav-height, 76px) + var(--safe-bottom, 0px) + 18px)",
        "transform:translate(-50%, 12px)",
        "z-index:3000",
        "padding:10px 14px",
        "border-radius:999px",
        "background:rgba(17,24,39,.92)",
        "color:#f8fafc",
        "border:1px solid rgba(255,255,255,.12)",
        "box-shadow:0 10px 30px rgba(0,0,0,.28)",
        "backdrop-filter:blur(16px)",
        "-webkit-backdrop-filter:blur(16px)",
        "font:600 .875rem -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif",
        "opacity:0",
        "pointer-events:none",
        "transition:opacity .2s ease,transform .2s ease"
      ].join(";");
      document.body.appendChild(toast);
    }

    toast.textContent = message;
    toast.style.opacity = "1";
    toast.style.transform = "translate(-50%, 0)";

    window.clearTimeout(state.saveTimer);
    state.saveTimer = window.setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translate(-50%, 12px)";
    }, 1100);
  }

  function scrollToSection(sectionId) {
    const section = document.getElementById(sectionId);
    if (!section) return;

    const header = document.querySelector(selectors.header);
    const offset = header ? header.getBoundingClientRect().height + 12 : 12;
    const top = section.getBoundingClientRect().top + window.scrollY - offset;

    window.scrollTo({
      top,
      behavior: "smooth"
    });

    section.setAttribute("tabindex", "-1");
    window.setTimeout(() => section.focus({ preventScroll: true }), 350);
  }

  function initializeBottomNavigation() {
    const nav = document.querySelector(selectors.bottomNav);
    if (!nav) return;

    const buttons = [...nav.querySelectorAll("button")];

    buttons.forEach((button, index) => {
      const mapping = navTargets[index];
      if (!mapping) return;

      button.type = "button";
      button.dataset.target = mapping.section;
      button.setAttribute("aria-label", mapping.label);

      button.addEventListener("click", () => {
        scrollToSection(mapping.section);
        setActiveNav(button);
      });
    });

    setActiveNav(buttons[0]);
  }

  function setActiveNav(activeButton) {
    document.querySelectorAll(selectors.bottomNavButtons).forEach((button) => {
      const isActive = button === activeButton;
      button.classList.toggle("active", isActive);
      button.setAttribute("aria-current", isActive ? "page" : "false");
    });
  }

  function initializeSectionObserver() {
    const sections = [...document.querySelectorAll(selectors.sections)]
      .filter((section) => section.id);

    if (!sections.length || !("IntersectionObserver" in window)) return;

    const header = document.querySelector(selectors.header);
    const headerHeight = header ? header.getBoundingClientRect().height : 0;

    state.observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];

        if (!visible) return;
        state.activeSection = visible.target.id;

        const navIndex = navTargets.findIndex(
          (item) => item.section === visible.target.id
        );

        if (navIndex >= 0) {
          const button = document.querySelectorAll(
            selectors.bottomNavButtons
          )[navIndex];
          if (button) setActiveNav(button);
        }
      },
      {
        root: null,
        rootMargin: `-${Math.round(headerHeight + 8)}px 0px -55% 0px`,
        threshold: [0.18, 0.35, 0.55]
      }
    );

    sections.forEach((section) => state.observer.observe(section));
  }

  function initializeChecklists() {
    const checkItems = [...document.querySelectorAll(selectors.checkItems)];

    checkItems.forEach((item, index) => {
      const id = ensureElementId(item, "check-item", index);
      const input =
        item.querySelector('input[type="checkbox"]') ||
        createCheckboxInput(item, id);

      const saved = readValue(`check:${id}`, input.checked);
      input.checked = Boolean(saved);
      updateCheckItemAppearance(item, input.checked);

      item.setAttribute("role", "checkbox");
      item.setAttribute("tabindex", "0");
      item.setAttribute("aria-checked", String(input.checked));

      const toggle = () => {
        input.checked = !input.checked;
        updateCheckItemAppearance(item, input.checked);
        storeValue(`check:${id}`, input.checked);
        showSavedToast(input.checked ? "✓ Completed" : "↶ Reopened");
        notifyProgressChanged();
      };

      item.addEventListener("click", (event) => {
        if (event.target.closest("a, button, input, textarea, select")) return;
        toggle();
      });

      item.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          toggle();
        }
      });

      input.addEventListener("change", () => {
        updateCheckItemAppearance(item, input.checked);
        storeValue(`check:${id}`, input.checked);
        showSavedToast();
        notifyProgressChanged();
      });
    });

    notifyProgressChanged();
  }

  function createCheckboxInput(item, id) {
    const input = document.createElement("input");
    input.type = "checkbox";
    input.id = `${id}-input`;
    item.prepend(input);
    return input;
  }

  function updateCheckItemAppearance(item, isChecked) {
    item.classList.toggle("is-checked", isChecked);
    item.setAttribute("aria-checked", String(isChecked));

    const box = item.querySelector(".check-box");
    if (box) box.textContent = isChecked ? "✓" : "";
  }

  function notifyProgressChanged() {
    document.dispatchEvent(
      new CustomEvent("sakura:progress-changed", {
        detail: {
          missionId: MISSION_ID,
          completed: document.querySelectorAll(
            `${selectors.checkItems}.is-checked`
          ).length,
          total: document.querySelectorAll(selectors.checkItems).length
        }
      })
    );
  }

  function initializeRatings() {
    const ratingGroups = [...document.querySelectorAll(selectors.ratings)];

    ratingGroups.forEach((group, groupIndex) => {
      const groupId = ensureElementId(group, "rating", groupIndex);
      const buttons = [...group.querySelectorAll("button")];

      buttons.forEach((button, index) => {
        button.type = "button";
        button.dataset.value = String(index + 1);
        button.setAttribute("aria-label", `${index + 1} star rating`);

        button.addEventListener("click", () => {
          const value = index + 1;
          applyRating(group, value);
          storeValue(`rating:${groupId}`, value);
          showSavedToast(`${value}★ saved`);
        });

        button.addEventListener("mouseenter", () => {
          previewRating(group, index + 1);
        });
      });

      group.addEventListener("mouseleave", () => {
        const saved = readValue(`rating:${groupId}`, 0);
        applyRating(group, Number(saved) || 0);
      });

      const saved = readValue(`rating:${groupId}`, 0);
      applyRating(group, Number(saved) || 0);
    });
  }

  function previewRating(group, value) {
    [...group.querySelectorAll("button")].forEach((button, index) => {
      button.classList.toggle("is-active", index < value);
    });
  }

  function applyRating(group, value) {
    group.dataset.rating = String(value);
    previewRating(group, value);
    group.setAttribute("aria-label", `Current rating: ${value} out of 5`);
  }

  function initializePhotoUploads() {
    const inputs = [...document.querySelectorAll(selectors.photoInputs)];

    inputs.forEach((input, index) => {
      const inputId = ensureElementId(input, "photo-upload", index);
      const card =
        input.closest(".memory-card, .photo-upload, .card") || input.parentElement;
      const preview =
        card?.querySelector(".photo-preview img") ||
        card?.querySelector("[data-photo-preview]");
      const uploadArea = input.closest(".photo-upload") || card;

      const savedPhoto = readValue(`photo:${inputId}`, null);
      if (savedPhoto && preview) {
        preview.src = savedPhoto;
        revealPhotoPreview(card);
      }

      input.accept = input.accept || "image/*";

      input.addEventListener("change", async () => {
        const file = input.files?.[0];
        if (!file) return;

        if (!file.type.startsWith("image/")) {
          window.alert("Please choose an image file.");
          input.value = "";
          return;
        }

        try {
          const dataUrl = await compressImage(file, 1600, 0.82);

          if (preview) {
            preview.src = dataUrl;
            revealPhotoPreview(card);
          } else if (uploadArea) {
            createInlinePreview(uploadArea, dataUrl);
          }

          const saved = storeValue(`photo:${inputId}`, dataUrl);
          showSavedToast(saved ? "📸 Photo saved" : "Photo preview ready");
        } catch (error) {
          console.error(`${APP_NAME}: photo processing failed.`, error);
          window.alert("The photo could not be loaded. Please try another image.");
        }
      });
    });
  }

  function compressImage(file, maxDimension, quality) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onerror = () => reject(reader.error);
      reader.onload = () => {
        const image = new Image();

        image.onerror = () => reject(new Error("Invalid image"));
        image.onload = () => {
          let { width, height } = image;
          const longestSide = Math.max(width, height);

          if (longestSide > maxDimension) {
            const scale = maxDimension / longestSide;
            width = Math.round(width * scale);
            height = Math.round(height * scale);
          }

          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;

          const context = canvas.getContext("2d", { alpha: false });
          context.fillStyle = "#ffffff";
          context.fillRect(0, 0, width, height);
          context.drawImage(image, 0, 0, width, height);

          resolve(canvas.toDataURL("image/jpeg", quality));
        };

        image.src = reader.result;
      };

      reader.readAsDataURL(file);
    });
  }

  function revealPhotoPreview(card) {
    if (!card) return;
    card.classList.add("has-photo");

    const placeholder = card.querySelector(".photo-upload");
    const preview = card.querySelector(".photo-preview");

    if (placeholder && preview) {
      placeholder.hidden = true;
      preview.hidden = false;
    }
  }

  function createInlinePreview(container, dataUrl) {
    let image = container.querySelector("img[data-generated-preview]");

    if (!image) {
      image = document.createElement("img");
      image.dataset.generatedPreview = "true";
      image.alt = "Uploaded travel memory";
      image.style.cssText =
        "width:100%;max-height:320px;object-fit:cover;border-radius:18px;margin-top:12px;";
      container.appendChild(image);
    }

    image.src = dataUrl;
  }

  function initializeSavedFields() {
    const fields = [...document.querySelectorAll(selectors.noteFields)];

    fields.forEach((field, index) => {
      const id = ensureElementId(field, "saved-field", index);
      const saved = readValue(`field:${id}`, "");

      if (typeof saved === "string" && saved.length) {
        field.value = saved;
      }

      let debounceTimer;

      const save = () => {
        storeValue(`field:${id}`, field.value);
        showSavedToast();
      };

      field.addEventListener("input", () => {
        window.clearTimeout(debounceTimer);
        debounceTimer = window.setTimeout(save, 420);
      });

      field.addEventListener("change", save);
      field.addEventListener("blur", save);
    });
  }

  function initializeThemeControls() {
    const controls = [...document.querySelectorAll(selectors.themeControls)];
    const savedTheme = readValue("theme", "dark");

    applyTheme(savedTheme);

    controls.forEach((control) => {
      control.addEventListener("click", () => {
        const current =
          document.documentElement.dataset.theme === "light"
            ? "light"
            : "dark";
        const next = current === "dark" ? "light" : "dark";

        applyTheme(next);
        storeValue("theme", next);
        showSavedToast(next === "dark" ? "🌙 Dark mode" : "☀️ Light mode");
      });
    });
  }

  function applyTheme(theme) {
    const safeTheme = theme === "light" ? "light" : "dark";
    document.documentElement.dataset.theme = safeTheme;
    document.documentElement.style.colorScheme = safeTheme;
  }

  function initializeResetControls() {
    document.querySelectorAll(selectors.resetControls).forEach((button) => {
      button.addEventListener("click", () => {
        const confirmed = window.confirm(
          "Reset Mission 01 progress, notes, ratings and locally saved photos?"
        );

        if (!confirmed) return;

        try {
          if (
            window.SakuraStorage &&
            typeof window.SakuraStorage.clearMission === "function"
          ) {
            window.SakuraStorage.clearMission(MISSION_ID);
          } else {
            const keys = [];
            for (let index = 0; index < localStorage.length; index += 1) {
              const key = localStorage.key(index);
              if (key?.startsWith(`${STORAGE_PREFIX}:${MISSION_ID}:`)) {
                keys.push(key);
              }
            }
            keys.forEach((key) => localStorage.removeItem(key));
          }

          window.location.reload();
        } catch (error) {
          console.error(`${APP_NAME}: reset failed.`, error);
          window.alert("Mission data could not be reset.");
        }
      });
    });
  }

  function initializeStartButtons() {
    document.querySelectorAll("[data-scroll-to]").forEach((button) => {
      button.addEventListener("click", () => {
        const target = button.dataset.scrollTo;
        if (target) scrollToSection(target);
      });
    });
  }

  function exposePublicApi() {
    window.ProjectSakura = Object.freeze({
      missionId: MISSION_ID,
      scrollToSection,
      showSavedToast,
      readValue,
      storeValue,
      removeValue,
      refreshProgress: notifyProgressChanged
    });
  }

  function initialize() {
    document.documentElement.classList.add("js-enabled");

    initializeBottomNavigation();
    initializeSectionObserver();
    initializeChecklists();
    initializeRatings();
    initializePhotoUploads();
    initializeSavedFields();
    initializeThemeControls();
    initializeResetControls();
    initializeStartButtons();
    exposePublicApi();

    document.dispatchEvent(
      new CustomEvent("sakura:ready", {
        detail: { missionId: MISSION_ID }
      })
    );

    console.info(`${APP_NAME}: Mission 01 app shell ready.`);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize, { once: true });
  } else {
    initialize();
  }
})();
