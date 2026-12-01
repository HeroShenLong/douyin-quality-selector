const test = require("node:test");
const assert = require("node:assert/strict");
const { parseQuality, highestQuality, chooseQuality, normalizeSettings, DEFAULT_SETTINGS } = require("./quality-core.js");

test("recognizes quality labels shown by Douyin", () => {
  assert.equal(parseQuality("高清 1080P").rank, 500);
  assert.equal(parseQuality("高清 720P").rank, 400);
  assert.equal(parseQuality("标清 540P").rank, 300);
  assert.equal(parseQuality("智能").rank, 0);
});

test("normalizes 2K/4K aliases and picks the highest available option", () => {
  const best = highestQuality([
    { label: "智能" },
    { label: "高清 720P" },
    { label: "高清 1080P" },
    { label: "超清 2K" },
    { label: "超清 4K" }
  ]);
  assert.equal(best.canonical, "4K");
  assert.equal(parseQuality("超清 2K").canonical, "2K");
});

test("does not mistake surrounding page text for a menu option", () => {
  assert.equal(parseQuality("正在播放 高清1080P"), null);
  assert.equal(parseQuality("高清1080P").rank, 500);
});

test("always picks a fixed quality when one is offered", () => {
  assert.equal(highestQuality([{ label: "智能" }, { label: "自动" }]), null);
  assert.equal(highestQuality([{ label: "智能" }, { label: "标清 540P" }]).canonical, "540P");
});

test("prefers the exact requested quality and applies the selected fallback when it is absent", () => {
  const options = ["超清 4K", "高清 1080P", "高清 720P", "智能"].map(label => ({ label }));
  const choose = settings => chooseQuality(options, normalizeSettings(settings));

  assert.equal(choose({ target: "1080P", fallback: "highest" }).canonical, "1080P");
  assert.equal(choose({ target: "960P" }).canonical, "720P");
  assert.equal(choose({ target: "960P", fallback: "highest" }).canonical, "4K");
  assert.equal(choose({ target: "960P", fallback: "smart" }).canonical, "智能");
  assert.equal(choose({ target: "960P", fallback: "keep" }), null);
  assert.equal(choose({ target: "360P" }), null);
  assert.equal(choose({ target: "smart" }).canonical, "智能");
  assert.equal(choose({ enabled: false }), null);
  assert.deepEqual(normalizeSettings({ target: "invalid", fallback: "invalid" }), DEFAULT_SETTINGS);
});
