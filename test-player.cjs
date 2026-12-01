const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { chromium } = require("playwright");

test("selects the highest available quality when Douyin reuses its player", async () => {
  const browser = await chromium.launch({ channel: "msedge" });
  try {
    const page = await browser.newPage();
    const player = id => `<div id="${id}" class="xgplayer" data-e2e="feed-${id === "active" ? "active-" : ""}video">
      <video></video><xg-icon class="xgplayer-playclarity-setting">
        <div class="gear"><div class="virtual"></div><div class="btn"></div></div>
      </xg-icon>
    </div>`;
    await page.route("https://www.douyin.com/quality-test", route => route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: `<style>video { width: 300px; height: 160px; } .virtual { display: none; }</style>
        ${player("preload")}${player("active")}
        <script>
          window.clicks = [];
          window.setOptions = (id, labels, current, disabled) => {
            const scope = document.getElementById(id);
            const menu = scope.querySelector(".virtual");
            const button = scope.querySelector(".btn");
            button.textContent = current;
            menu.replaceChildren(...labels.map(label => {
              const option = document.createElement("div");
              option.className = label === current ? "item selected" : "item";
              option.textContent = label;
              if (label === disabled) option.setAttribute("aria-disabled", "true");
              option.onclick = () => {
                menu.querySelector(".selected")?.classList.remove("selected");
                option.classList.add("selected");
                button.textContent = label;
                window.clicks.push([id, label]);
              };
              return option;
            }));
          };
          setOptions("preload", ["智能", "超清 4K"], "智能");
          setOptions("active", ["智能", "高清 1080P", "超清 4K"], "智能");
        </script>`
    }));

    const scripts = ["quality-core.js", "content.js"]
      .map(file => readFileSync(join(__dirname, file), "utf8"));
    await page.addInitScript({ content: [`
      (() => {
        const settings = {};
        const handlers = [];
        window.chrome.storage = {
          local: { get: async defaults => ({ ...defaults, ...settings }) },
          onChanged: { addListener: handler => handlers.push(handler) }
        };
        window.updateSettings = changes => {
          Object.assign(settings, changes);
          for (const handler of handlers) handler(changes, "local");
        };
      })();
    `, ...scripts].join("\n") });
    await page.goto("https://www.douyin.com/quality-test");

    const waitForQuality = label => page.waitForFunction(
      expected => document.querySelector("#active .btn").textContent === expected,
      label,
      { timeout: 3000 }
    );
    const changeOptions = (...options) => page.evaluate(
      values => setOptions("active", ...values), options
    );

    await waitForQuality("超清 4K");
    await changeOptions(["智能", "高清 1080P"], "智能");
    await waitForQuality("高清 1080P");
    await changeOptions(["智能", "高清 1080P", "超清 4K"], "高清 1080P");
    await waitForQuality("超清 4K");
    await changeOptions(["智能", "高清 1080P", "超清 4K"], "智能", "超清 4K");
    await waitForQuality("高清 1080P");

    assert.deepEqual(await page.evaluate(() => window.clicks), [
      ["active", "超清 4K"],
      ["active", "高清 1080P"],
      ["active", "超清 4K"],
      ["active", "高清 1080P"]
    ]);
    await page.reload();
    await waitForQuality("超清 4K");

    await page.evaluate(() => updateSettings({ target: "1080P" }));
    await waitForQuality("高清 1080P");
    await page.evaluate(() => updateSettings({ target: "960P", fallback: "smart" }));
    await waitForQuality("智能");
    await page.evaluate(() => updateSettings({ enabled: false, target: "highest" }));
    await page.waitForTimeout(850);
    assert.equal(await page.locator("#active .btn").textContent(), "智能");
    await page.evaluate(() => updateSettings({ enabled: true }));
    await waitForQuality("超清 4K");
  } finally {
    await browser.close();
  }
});
