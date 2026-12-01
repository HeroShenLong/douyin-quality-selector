(() => {
  "use strict";

  const { DEFAULT_SETTINGS, normalizeSettings } = globalThis.DouyinMaxQualityCore;
  const form = document.querySelector("#settings");
  const { enabled, target, fallback } = form.elements;
  const note = document.querySelector("#fallback-note");
  const status = document.querySelector("#save-status");
  const reset = document.querySelector("#reset");
  const FALLBACK_NOTES = {
    lower: "选择低于目标的最高档位。没有更低档位时，保持当前设置。",
    highest: "选当前视频的最高档位，可能高于你设定的目标。",
    smart: "让抖音自动调节；如果该视频没有智能档，保持当前设置。",
    keep: "这个视频保留播放器当前的清晰度。"
  };
  let lastSave = 0;

  function render(settings) {
    enabled.checked = settings.enabled;
    target.value = settings.target;
    fallback.value = settings.fallback;
    updateFallback();
  }

  function updateFallback() {
    fallback.disabled = target.value === "highest" || target.value === "smart";
    if (target.value === "highest") {
      note.textContent = "每条视频都选择它提供的最高档位。";
    } else if (target.value === "smart") {
      note.textContent = "由抖音根据网络与播放状况调整清晰度。";
    } else {
      note.textContent = FALLBACK_NOTES[fallback.value];
    }
  }

  function showStatus(text, error = false) {
    status.textContent = text;
    status.toggleAttribute("data-error", error);
  }

  async function save(values) {
    const revision = ++lastSave;
    showStatus("正在保存");
    try {
      await chrome.storage.local.set(values);
      if (revision === lastSave) showStatus("已保存");
    } catch {
      if (revision === lastSave) showStatus("保存失败，请重试", true);
    }
  }

  form.addEventListener("change", event => {
    const control = event.target;
    updateFallback();
    const value = control === enabled ? control.checked : control.value;
    void save({ [control.name]: value });
  });

  reset.addEventListener("click", () => {
    render(DEFAULT_SETTINGS);
    void save(DEFAULT_SETTINGS);
  });

  chrome.storage.local.get(DEFAULT_SETTINGS).then(stored => {
    render(normalizeSettings(stored));
    form.inert = false;
  }).catch(() => showStatus("读取设置失败，请重开面板", true));
})();
