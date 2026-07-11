/* =========================================================
   Project Sakura v3.1
   Mission 01 — Component 01.6: storage.js

   Robust local persistence layer:
   - Mission-scoped storage
   - JSON serialization
   - Safe read/write/remove
   - Mission reset
   - Export/import helpers
   - Storage quota handling
   - Versioned data envelope
   ========================================================= */

(() => {
  "use strict";

  const APP_NAMESPACE = "projectSakura";
  const STORAGE_VERSION = 1;

  function missionPrefix(missionId) {
    return `${APP_NAMESPACE}:${missionId}:`;
  }

  function fullKey(missionId, key) {
    return `${missionPrefix(missionId)}${key}`;
  }

  function encode(value) {
    return JSON.stringify({
      version: STORAGE_VERSION,
      savedAt: new Date().toISOString(),
      value
    });
  }

  function decode(raw, fallback = null) {
    if (raw == null) return fallback;

    try {
      const parsed = JSON.parse(raw);

      if (
        parsed &&
        typeof parsed === "object" &&
        Object.prototype.hasOwnProperty.call(parsed, "value")
      ) {
        return parsed.value;
      }

      return parsed;
    } catch (error) {
      console.warn("Project Sakura: failed to decode stored value.", error);
      return fallback;
    }
  }

  function set(missionId, key, value) {
    if (!missionId || !key) {
      throw new Error("Mission ID and key are required.");
    }

    try {
      localStorage.setItem(fullKey(missionId, key), encode(value));
      return true;
    } catch (error) {
      if (error?.name === "QuotaExceededError") {
        console.warn(
          "Project Sakura: storage quota exceeded. Consider removing large photos."
        );
      } else {
        console.warn("Project Sakura: unable to save data.", error);
      }
      return false;
    }
  }

  function get(missionId, key, fallback = null) {
    if (!missionId || !key) return fallback;

    try {
      const raw = localStorage.getItem(fullKey(missionId, key));
      return decode(raw, fallback);
    } catch (error) {
      console.warn("Project Sakura: unable to read data.", error);
      return fallback;
    }
  }

  function remove(missionId, key) {
    if (!missionId || !key) return false;

    try {
      localStorage.removeItem(fullKey(missionId, key));
      return true;
    } catch (error) {
      console.warn("Project Sakura: unable to remove data.", error);
      return false;
    }
  }

  function has(missionId, key) {
    if (!missionId || !key) return false;

    try {
      return localStorage.getItem(fullKey(missionId, key)) !== null;
    } catch {
      return false;
    }
  }

  function listMissionKeys(missionId) {
    const prefix = missionPrefix(missionId);
    const keys = [];

    try {
      for (let index = 0; index < localStorage.length; index += 1) {
        const key = localStorage.key(index);
        if (key?.startsWith(prefix)) {
          keys.push(key.slice(prefix.length));
        }
      }
    } catch (error) {
      console.warn("Project Sakura: unable to list mission keys.", error);
    }

    return keys.sort();
  }

  function getMissionData(missionId) {
    const result = {};

    listMissionKeys(missionId).forEach((key) => {
      result[key] = get(missionId, key);
    });

    return result;
  }

  function clearMission(missionId) {
    const prefix = missionPrefix(missionId);
    const keysToRemove = [];

    try {
      for (let index = 0; index < localStorage.length; index += 1) {
        const key = localStorage.key(index);
        if (key?.startsWith(prefix)) keysToRemove.push(key);
      }

      keysToRemove.forEach((key) => localStorage.removeItem(key));

      document.dispatchEvent(
        new CustomEvent("sakura:mission-cleared", {
          detail: {
            missionId,
            removedItems: keysToRemove.length
          }
        })
      );

      return keysToRemove.length;
    } catch (error) {
      console.warn("Project Sakura: unable to clear mission.", error);
      return 0;
    }
  }

  function clearAll() {
    const keysToRemove = [];

    try {
      for (let index = 0; index < localStorage.length; index += 1) {
        const key = localStorage.key(index);
        if (key?.startsWith(`${APP_NAMESPACE}:`)) {
          keysToRemove.push(key);
        }
      }

      keysToRemove.forEach((key) => localStorage.removeItem(key));
      return keysToRemove.length;
    } catch (error) {
      console.warn("Project Sakura: unable to clear all app data.", error);
      return 0;
    }
  }

  function exportMission(missionId) {
    return {
      app: "Project Sakura",
      storageVersion: STORAGE_VERSION,
      missionId,
      exportedAt: new Date().toISOString(),
      data: getMissionData(missionId)
    };
  }

  function exportMissionAsJson(missionId) {
    return JSON.stringify(exportMission(missionId), null, 2);
  }

  function downloadMissionBackup(missionId) {
    try {
      const json = exportMissionAsJson(missionId);
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");

      anchor.href = url;
      anchor.download = `${missionId}-project-sakura-backup.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();

      window.setTimeout(() => URL.revokeObjectURL(url), 500);
      return true;
    } catch (error) {
      console.warn("Project Sakura: backup download failed.", error);
      return false;
    }
  }

  function importMission(payload, options = {}) {
    const { overwrite = true } = options;

    if (!payload || typeof payload !== "object") {
      throw new Error("Invalid backup payload.");
    }

    if (!payload.missionId || !payload.data) {
      throw new Error("Backup is missing missionId or data.");
    }

    const missionId = payload.missionId;

    Object.entries(payload.data).forEach(([key, value]) => {
      if (!overwrite && has(missionId, key)) return;
      set(missionId, key, value);
    });

    document.dispatchEvent(
      new CustomEvent("sakura:mission-imported", {
        detail: {
          missionId,
          importedItems: Object.keys(payload.data).length
        }
      })
    );

    return missionId;
  }

  function importMissionFromJson(jsonText, options = {}) {
    let payload;

    try {
      payload = JSON.parse(jsonText);
    } catch {
      throw new Error("The selected backup file is not valid JSON.");
    }

    return importMission(payload, options);
  }

  function estimateMissionSize(missionId) {
    let bytes = 0;

    listMissionKeys(missionId).forEach((key) => {
      const raw = localStorage.getItem(fullKey(missionId, key)) || "";
      bytes += new Blob([raw]).size;
    });

    return {
      bytes,
      kilobytes: Number((bytes / 1024).toFixed(2)),
      megabytes: Number((bytes / 1024 / 1024).toFixed(2))
    };
  }

  function isStorageAvailable() {
    const testKey = `${APP_NAMESPACE}:storage-test`;

    try {
      localStorage.setItem(testKey, "1");
      localStorage.removeItem(testKey);
      return true;
    } catch {
      return false;
    }
  }

  const api = Object.freeze({
    namespace: APP_NAMESPACE,
    version: STORAGE_VERSION,
    available: isStorageAvailable(),

    set,
    get,
    remove,
    has,

    listMissionKeys,
    getMissionData,
    clearMission,
    clearAll,

    exportMission,
    exportMissionAsJson,
    downloadMissionBackup,
    importMission,
    importMissionFromJson,

    estimateMissionSize
  });

  window.SakuraStorage = api;

  document.dispatchEvent(
    new CustomEvent("sakura:storage-ready", {
      detail: {
        available: api.available,
        version: STORAGE_VERSION
      }
    })
  );

  console.info(
    `Project Sakura storage ready. Local storage available: ${api.available}`
  );
})();
