import { renderClientCore } from "./client/core.js";
import { CLIENT_PIPELINE } from "./client/pipeline.js";
import { CLIENT_SESSIONS } from "./client/sessions.js";
import { CLIENT_FILES } from "./client/files.js";
import { CLIENT_DIFFS } from "./client/diffs.js";
import { CLIENT_RUNNER } from "./client/runner.js";
import { CLIENT_WORKSPACE } from "./client/workspace.js";
import { CLIENT_EDITOR_TABS } from "./client/editor-tabs.js";
import { CLIENT_PALETTE } from "./client/palette.js";
import { CLIENT_BOTTOM_PANEL } from "./client/bottom-panel.js";

export function renderVibeScript(params: { csrfToken: string }): string {
  return [
    renderClientCore(params),
    CLIENT_PIPELINE,
    CLIENT_SESSIONS,
    CLIENT_EDITOR_TABS,
    CLIENT_FILES,
    CLIENT_DIFFS,
    CLIENT_RUNNER,
    CLIENT_WORKSPACE,
    CLIENT_BOTTOM_PANEL,
    CLIENT_PALETTE,
  ].join("\n\n");
}
