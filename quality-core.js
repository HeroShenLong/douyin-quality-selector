(function attachQualityCore(scope) {
  "use strict";

  const TIERS = Object.freeze({
    "流畅": 50,
    "360P": 100,
    "480P": 200,
    "标清": 250,
    "540P": 300,
    "高清": 350,
    "720P": 400,
    "960P": 450,
    "1080P": 500,
    "超清": 550,
    "超高清": 550,
    "2K": 600,
    "1440P": 600,
    "4K": 700,
    "2160P": 700,
    "原画": 750,
    "8K": 800,
    "4320P": 800,
    "智能": 0,
    "自动": 0
  });

  const QUALITY_PATTERN = /^(?:超清|超高清|高清|标清|流畅)?(4320P|8K|2160P|4K|1440P|2K|1080P|960P|720P|540P|480P|360P|原画|智能|自动|流畅|标清|高清|超清|超高清)$/i;
  const TARGETS = ["highest", "smart", "4K", "2K", "1080P", "960P", "720P", "540P", "480P", "360P"];
  const FALLBACKS = ["lower", "highest", "smart", "keep"];
  const DEFAULT_SETTINGS = Object.freeze({ enabled: true, target: "highest", fallback: "lower" });

  function normalizeSettings(settings) {
    return {
      enabled: typeof settings.enabled === "boolean" ? settings.enabled : DEFAULT_SETTINGS.enabled,
      target: TARGETS.includes(settings.target) ? settings.target : DEFAULT_SETTINGS.target,
      fallback: FALLBACKS.includes(settings.fallback) ? settings.fallback : DEFAULT_SETTINGS.fallback
    };
  }

  function parseQuality(label) {
    const normalized = String(label ?? "")
      .normalize("NFKC")
      .replace(/[\s\u00a0]+/g, "")
      .toUpperCase();
    const match = normalized.match(QUALITY_PATTERN);
    if (!match) return null;

    const token = match[1].toUpperCase();
    const canonical = token === "4K" || token === "2160P" ? "4K"
      : token === "2K" || token === "1440P" ? "2K"
      : token;
    return { token, canonical, rank: TIERS[token] };
  }

  function highestQuality(options, maximum = Infinity) {
    return options.reduce((best, option) => {
      if (option.disabled) return best;
      const parsed = parseQuality(option.label);
      if (!parsed?.rank || parsed.rank > maximum) return best;
      if (!best || parsed.rank > best.rank) return { ...option, ...parsed };
      return best;
    }, null);
  }

  function findQuality(options, rank) {
    for (const option of options) {
      if (option.disabled) continue;
      const parsed = parseQuality(option.label);
      if (parsed && parsed.rank === rank) return { ...option, ...parsed };
    }
    return null;
  }

  function chooseQuality(options, settings) {
    if (!settings.enabled) return null;
    if (settings.target === "highest") return highestQuality(options);
    if (settings.target === "smart") return findQuality(options, 0);

    const targetRank = TIERS[settings.target];
    const exact = findQuality(options, targetRank);
    if (exact) return exact;

    switch (settings.fallback) {
      case "lower": return highestQuality(options, targetRank);
      case "highest": return highestQuality(options);
      case "smart": return findQuality(options, 0);
      default: return null;
    }
  }

  const api = Object.freeze({ parseQuality, highestQuality, chooseQuality, normalizeSettings, DEFAULT_SETTINGS });
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    scope.DouyinMaxQualityCore = api;
  }
})(globalThis);
