(() => {
  "use strict";

  const { parseQuality, chooseQuality, normalizeSettings, DEFAULT_SETTINGS } = globalThis.DouyinMaxQualityCore;
  const SETTING = ".xgplayer-playclarity-setting";
  const INACTIVE_SLIDE = '[data-e2e="feed-video"]';
  const DISABLED = '[disabled], [aria-disabled="true"], .disabled';
  const RETRY_DELAYS_MS = [500, 1000, 2500];
  let attempts = new WeakMap();
  let settings;
  let settingsRead = 0;

  function visibleArea(element) {
    const rect = element.getBoundingClientRect();
    const width = Math.min(rect.right, innerWidth) - Math.max(rect.left, 0);
    const height = Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0);
    return Math.max(0, width) * Math.max(0, height);
  }

  function activeSetting() {
    const fullscreen = document.fullscreenElement;
    const scope = fullscreen?.closest(".xgplayer") ?? fullscreen ?? document;
    let best = null;

    for (const setting of scope.querySelectorAll(SETTING)) {
      if (setting.closest(INACTIVE_SLIDE)) continue;
      const player = setting.closest(".xgplayer");
      const video = player?.querySelector("video");
      if (!video) continue;

      const area = visibleArea(video);
      if (area === 0 || getComputedStyle(video).visibility !== "visible") continue;
      const playing = !video.paused && !video.ended;
      if (!best || (playing && !best.playing) || (playing === best.playing && area > best.area)) {
        best = { setting, playing, area };
      }
    }

    return best?.setting;
  }

  function qualityOptions(setting, button) {
    const popupId = button?.getAttribute("aria-controls") || button?.getAttribute("data-popupid");
    const menu = setting.querySelector(".gear .virtual, ul")
      ?? (popupId && document.getElementById(popupId));
    if (!menu) return [];

    return [...menu.querySelectorAll(".item, li, [role='option'], [role='menuitemradio']")]
      .map(element => ({
        element,
        label: element.textContent,
        selected: element.matches('.selected, .active, [aria-selected="true"], [aria-checked="true"]'),
        disabled: element.matches(DISABLED)
      }));
  }

  function applyQualitySetting() {
    if (!settings?.enabled || document.hidden) return;
    const setting = activeSetting();
    if (!setting) return;

    const button = setting.querySelector(".gear .btn, [aria-haspopup]");
    const options = qualityOptions(setting, button);
    const best = chooseQuality(options, settings);
    if (!best) return;

    const selected = options.find(option => option.selected);
    const current = parseQuality(selected?.label ?? button?.textContent);
    if (current?.rank === best.rank) {
      attempts.delete(setting);
      return;
    }

    const previous = attempts.get(setting);
    const now = performance.now();
    const sameTarget = previous && previous.option === best.element && previous.current === current?.rank;
    const count = sameTarget ? previous.count : 0;
    if (sameTarget && (now < previous.retryAt || count > RETRY_DELAYS_MS.length)) return;

    attempts.set(setting, {
      option: best.element,
      current: current?.rank,
      count: count + 1,
      retryAt: now + (RETRY_DELAYS_MS[count] ?? 0)
    });
    // The player's menu items already exist while the menu is hidden.
    best.element.click();
  }

  async function readSettings() {
    const read = ++settingsRead;
    try {
      const stored = await chrome.storage.local.get(DEFAULT_SETTINGS);
      if (read !== settingsRead) return;
      settings = normalizeSettings(stored);
      attempts = new WeakMap();
      applyQualitySetting();
    } catch {
      if (read === settingsRead) settings = undefined;
    }
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && Object.keys(DEFAULT_SETTINGS).some(key => Object.hasOwn(changes, key))) {
      void readSettings();
    }
  });
  window.setInterval(applyQualitySetting, 400);
  document.addEventListener("visibilitychange", applyQualitySetting);
  void readSettings();
})();
