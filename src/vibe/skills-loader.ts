import fs from "node:fs";
import path from "node:path";

export interface LoadedSkill {
  name: string;
  description: string;
  body: string;
}

function parseSkillFile(filePath: string, fallbackName: string): LoadedSkill {
  const raw = fs.readFileSync(filePath, "utf8");
  const fmMatch = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!fmMatch) {
    return { name: fallbackName, description: "", body: raw.trim() };
  }
  const frontmatter = fmMatch[1] ?? "";
  const body = (fmMatch[2] ?? "").trim();
  const nameMatch = frontmatter.match(/^name:\s*(.+)$/m);
  const descMatch = frontmatter.match(/^description:\s*(.+)$/m);
  return {
    name: (nameMatch?.[1] ?? fallbackName).trim().replace(/^["']|["']$/g, ""),
    description: (descMatch?.[1] ?? "").trim().replace(/^["']|["']$/g, ""),
    body,
  };
}

export function loadRepoSkills(repoRoot: string): Map<string, LoadedSkill> {
  const map = new Map<string, LoadedSkill>();
  const skillsDir = path.join(repoRoot, "skills");
  if (!fs.existsSync(skillsDir)) return map;

  for (const entry of fs.readdirSync(skillsDir, { withFileTypes: true })) {
    const full = path.join(skillsDir, entry.name);
    if (entry.isDirectory()) {
      const skillMd = path.join(full, "SKILL.md");
      if (fs.existsSync(skillMd)) {
        const skill = parseSkillFile(skillMd, entry.name);
        map.set(skill.name.toLowerCase(), skill);
      }
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      const base = entry.name.replace(/\.md$/, "");
      const skill = parseSkillFile(full, base);
      map.set(skill.name.toLowerCase(), skill);
    }
  }
  return map;
}

export function pickSkillsPrompt(
  skills: Map<string, LoadedSkill>,
  preferredKeywords: string[],
  maxChars = 4_000
): string {
  const matched: LoadedSkill[] = [];
  for (const [key, skill] of skills.entries()) {
    const haystack = `${key} ${skill.name} ${skill.description}`.toLowerCase();
    if (preferredKeywords.some((kw) => haystack.includes(kw.toLowerCase()))) {
      matched.push(skill);
    }
  }
  if (matched.length === 0) return "";

  let text = "## Active Role Skills\n";
  for (const skill of matched) {
    const snippet = skill.body.slice(0, 1_500);
    if (text.length + snippet.length > maxChars) break;
    text += `\n### ${skill.name}\n${snippet}\n`;
  }
  return text;
}
