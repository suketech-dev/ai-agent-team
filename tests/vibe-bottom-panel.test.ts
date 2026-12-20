import { describe, expect, it } from "vitest";
import { renderVibeMarkup } from "../src/vibe/ui/markup.js";
import { renderVibeScript } from "../src/vibe/ui/client-script.js";

describe("Vibe UI bottom panel", () => {
  const html = renderVibeMarkup({ repoName: "demo-repo", modelName: "test-model" });
  const script = renderVibeScript({ csrfToken: "test-token" });

  it("keeps log, notes and verify inside one bottom panel", () => {
    const start = html.indexOf('id="bottomPanel"');
    expect(start).toBeGreaterThan(-1);
    const panel = html.slice(start, html.indexOf("</section>", start));
    for (const id of ["status", "panel-notes", "panel-verify", "clearLogBtn", "tabNotes", "tabVerify"]) {
      expect(panel).toContain('id="' + id + '"');
    }
    expect(html).toContain('id="bpResizer"');
  });

  it("removes notes, verify and the activity feed from the rail and composer", () => {
    expect(html).not.toContain('data-tab="notes"');
    expect(html).not.toContain('data-tab="verify"');
    expect(html).not.toContain('class="feed-wrap"');
  });

  it("generates syntactically valid browser JavaScript with panel helpers", () => {
    expect(() => new Function(script)).not.toThrow();
    expect(script).toContain("function showBottomTab");
    expect(script).toContain("function toggleBottomPanel");
  });
});
