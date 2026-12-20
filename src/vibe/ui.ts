import { VIBE_STYLES } from "./ui/styles.js";
import { renderVibeMarkup } from "./ui/markup.js";
import { renderVibeScript } from "./ui/client-script.js";

export function renderVibeHtml(params: {
  csrfToken: string;
  repoName: string;
  modelName: string;
}): string {
  return `<!doctype html>
<html lang="th" data-theme="dark">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>AI Agent Team — Vibe Studio</title>
<style>
${VIBE_STYLES}
</style>
${renderVibeMarkup(params)}
<script>
${renderVibeScript(params)}
</script>
</body>
</html>`;
}