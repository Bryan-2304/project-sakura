/* =========================================================
   Project Sakura v3.1
   Mission 01 — Component 01.7: progress.js

   Mission progress engine:
   - Calculates checklist completion
   - Updates progress bars and counters
   - Highlights current journey step
   - Saves/resumes active step
   - Detects mission completion
   - Emits mission progress events
   ========================================================= */

(() => {
  "use strict";

  const MISSION_ID = "mission01";

  const STEP_ORDER = [
    "hero",
    "airport-arrival",
    "immigration",
    "luggage",
    "transport",
    "nippori",
    "shinjuku",
    "hotel",
    "dinner",
    "night-walk",
    "mission-complete"
  ];

  const ICON_ORDER = ["🛬", "🛂", "🧳", "🚆", "🚉", "🏨", "🍜", "🌙"];

  const state = {
    currentStep: 0,
    completedTasks: 0,
    totalTasks: 0,
    percent: 0
  };

  function storageGet(key, fallback = null) {
    if (window.SakuraStorage?.get) {
      return window.SakuraStorage.get(MISSION_ID, key, fallback);
    }

    try {
      const raw = localStorage.getItem(`projectSakura:${MISSION_ID}:${key}`);
      return raw == null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function storageSet(key, value) {
    if (window.SakuraStorage?.set) {
      return window.SakuraStorage.set(MISSION_ID, key, value);
    }

    try {
      localStorage.setItem(
        `projectSakura:${MISSION_ID}:${key}`,
        JSON.stringify(value)
      );
      return true;
    } catch {
      return false;
    }
  }

  function getChecklistStats() {
    const items = [...document.querySelectorAll(".check-item")];
    const completed = items.filter((item) =>
      item.classList.contains("is-checked")
    ).length;

    return {
      total: items.length,
      completed,
      percent: items.length ? Math.round((completed / items.length) * 100) : 0
    };
  }

  function updateProgressBars(percent) {
    document.querySelectorAll(".progress-fill").forEach((bar) => {
      bar.style.width = `${percent}%`;
      bar.setAttribute("aria-valuenow", String(percent));
      bar.setAttribute("aria-valuemin", "0");
      bar.setAttribute("aria-valuemax", "100");
      bar.setAttribute("role", "progressbar");
    });

    document.querySelectorAll("[data-progress-percent]").forEach((el) => {
      el.textContent = `${percent}%`;
    });
  }

  function updateProgressCounters(completed, total) {
    document.querySelectorAll("[data-progress-count]").forEach((el) => {
      el.textContent = `${completed} / ${total}`;
    });

    document.querySelectorAll("[data-progress-completed]").forEach((el) => {
      el.textContent = String(completed);
    });

    document.querySelectorAll("[data-progress-total]").forEach((el) => {
      el.textContent = String(total);
    });
  }

  function getCurrentSectionIndex() {
    const saved = Number(storageGet("currentStep", 0));
    if (Number.isFinite(saved) && saved >= 0) {
      return Math.min(saved, STEP_ORDER.length - 1);
    }
    return 0;
  }

  function setCurrentStep(index, options = {}) {
    const { scroll = false, save = true } = options;
    const safeIndex = Math.max(0, Math.min(index, STEP_ORDER.length - 1));

    state.currentStep = safeIndex;

    if (save) {
      storageSet("currentStep", safeIndex);
    }

    updateJourneyState();

    if (scroll) {
      const sectionId = STEP_ORDER[safeIndex];
      const section = document.getElementById(sectionId);

      if (section) {
        const header = document.querySelector(".app-header");
        const offset = header ? header.getBoundingClientRect().height + 12 : 12;
        const top = section.getBoundingClientRect().top + window.scrollY - offset;

        window.scrollTo({
          top,
          behavior: "smooth"
        });
      }
    }

    document.dispatchEvent(
      new CustomEvent("sakura:step-changed", {
        detail: {
          missionId: MISSION_ID,
          index: safeIndex,
          sectionId: STEP_ORDER[safeIndex]
        }
      })
    );
  }

  function nextStep() {
    setCurrentStep(state.currentStep + 1, { scroll: true });
  }

  function previousStep() {
    setCurrentStep(state.currentStep - 1, { scroll: true });
  }

  function updateJourneyState() {
    const journeyNodes = [...document.querySelectorAll("[data-journey-step]")];

    journeyNodes.forEach((node, index) => {
      node.classList.remove("is-complete", "is-current", "is-upcoming");

      if (index < state.currentStep) {
        node.classList.add("is-complete");
      } else if (index === state.currentStep) {
        node.classList.add("is-current");
      } else {
        node.classList.add("is-upcoming");
      }

      node.setAttribute(
        "aria-current",
        index === state.currentStep ? "step" : "false"
      );
    });

    const stripIcons = [...document.querySelectorAll(".progress-strip span")];

    stripIcons.forEach((icon, index) => {
      icon.style.opacity = index <= state.currentStep ? "1" : "0.35";
      icon.style.transform =
        index === state.currentStep ? "scale(1.18)" : "scale(1)";
      icon.style.filter =
        index < state.currentStep ? "saturate(1.2)" : "none";
    });

    document.querySelectorAll("[data-current-step-label]").forEach((el) => {
      const sectionId = STEP_ORDER[state.currentStep];
      const section = document.getElementById(sectionId);
      const label =
        section?.dataset.stepLabel ||
        section?.querySelector("h2, h3")?.textContent?.trim() ||
        sectionId.replaceAll("-", " ");

      el.textContent = label;
    });

    document.querySelectorAll("[data-next-step-label]").forEach((el) => {
      const nextId = STEP_ORDER[state.currentStep + 1];
      if (!nextId) {
        el.textContent = "Mission Complete";
        return;
      }

      const section = document.getElementById(nextId);
      const label =
        section?.dataset.stepLabel ||
        section?.querySelector("h2, h3")?.textContent?.trim() ||
        nextId.replaceAll("-", " ");

      el.textContent = label;
    });
  }

  function recalculateProgress() {
    const stats = getChecklistStats();

    state.completedTasks = stats.completed;
    state.totalTasks = stats.total;
    state.percent = stats.percent;

    updateProgressBars(stats.percent);
    updateProgressCounters(stats.completed, stats.total);

    storageSet("progressSummary", {
      completed: stats.completed,
      total: stats.total,
      percent: stats.percent,
      updatedAt: new Date().toISOString()
    });

    checkMissionCompletion(stats);

    document.dispatchEvent(
      new CustomEvent("sakura:progress-updated", {
        detail: {
          missionId: MISSION_ID,
          ...stats
        }
      })
    );
  }

  function checkMissionCompletion(stats) {
    const requiredItems = [
      ...document.querySelectorAll(
        '.check-item[data-required="true"], .check-item.required'
      )
    ];

    const requiredComplete = requiredItems.length
      ? requiredItems.every((item) => item.classList.contains("is-checked"))
      : stats.total > 0 && stats.completed === stats.total;

    document.querySelectorAll("[data-mission-complete-state]").forEach((el) => {
      el.hidden = !requiredComplete;
    });

    document.querySelectorAll("[data-mission-incomplete-state]").forEach((el) => {
      el.hidden = requiredComplete;
    });

    if (requiredComplete) {
      storageSet("missionComplete", true);
      storageSet("missionCompletedAt", new Date().toISOString());

      document.body.classList.add("mission-is-complete");

      document.dispatchEvent(
        new CustomEvent("sakura:mission-complete", {
          detail: {
            missionId: MISSION_ID,
            completed: stats.completed,
            total: stats.total
          }
        })
      );
    } else {
      storageSet("missionComplete", false);
      document.body.classList.remove("mission-is-complete");
    }
  }

  function initializeStepButtons() {
    document.querySelectorAll("[data-next-step]").forEach((button) => {
      button.addEventListener("click", nextStep);
    });

    document.querySelectorAll("[data-previous-step]").forEach((button) => {
      button.addEventListener("click", previousStep);
    });

    document.querySelectorAll("[data-go-to-step]").forEach((button) => {
      button.addEventListener("click", () => {
        const index = Number(button.dataset.goToStep);
        if (Number.isFinite(index)) {
          setCurrentStep(index, { scroll: true });
        }
      });
    });
  }

  function initializeJourneyClicking() {
    document.querySelectorAll("[data-journey-step]").forEach((node, index) => {
      node.setAttribute("tabindex", "0");
      node.setAttribute("role", "button");

      const activate = () => {
        if (index <= state.currentStep) {
          setCurrentStep(index, { scroll: true });
        }
      };

      node.addEventListener("click", activate);
      node.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          activate();
        }
      });
    });
  }

  function restoreMissionState() {
    state.currentStep = getCurrentSectionIndex();
    const complete = Boolean(storageGet("missionComplete", false));

    if (complete) {
      document.body.classList.add("mission-is-complete");
    }

    updateJourneyState();
    recalculateProgress();
  }

  function exposeApi() {
    window.SakuraProgress = Object.freeze({
      missionId: MISSION_ID,
      stepOrder: [...STEP_ORDER],
      iconOrder: [...ICON_ORDER],

      getState: () => ({ ...state }),
      recalculate: recalculateProgress,
      setCurrentStep,
      nextStep,
      previousStep
    });
  }

  function initialize() {
    initializeStepButtons();
    initializeJourneyClicking();
    restoreMissionState();
    exposeApi();

    document.addEventListener("sakura:progress-changed", recalculateProgress);
    document.addEventListener("sakura:mission-cleared", () => {
      state.currentStep = 0;
      setCurrentStep(0, { save: false });
      recalculateProgress();
    });

    document.dispatchEvent(
      new CustomEvent("sakura:progress-ready", {
        detail: {
          missionId: MISSION_ID,
          currentStep: state.currentStep
        }
      })
    );

    console.info("Project Sakura progress engine ready.");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize, { once: true });
  } else {
    initialize();
  }
})();
