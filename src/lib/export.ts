import type { SnapshotCategory } from "./types";

export function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 60);
  return base || "faq-doc";
}

export function generateUniqueSlug(title: string): string {
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${slugify(title)}-${suffix}`;
}

export function toMarkdown(title: string, description: string, categories: SnapshotCategory[]): string {
  const lines: string[] = [`# ${title}`, ""];
  if (description) lines.push(description, "");
  for (const cat of categories) {
    lines.push(`## ${cat.title}`, "");
    for (const item of cat.items) {
      lines.push(`### ${item.question}`, "", item.answer, "");
    }
  }
  return lines.join("\n");
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function toHtml(title: string, description: string, categories: SnapshotCategory[]): string {
  const sections = categories
    .map(
      (cat) => `
    <section>
      <h2>${escapeHtml(cat.title)}</h2>
      ${cat.items
        .map(
          (item) => `
        <details open>
          <summary>${escapeHtml(item.question)}</summary>
          <p>${escapeHtml(item.answer).replace(/\n/g, "<br/>")}</p>
        </details>`
        )
        .join("\n")}
    </section>`
    )
    .join("\n");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 760px; margin: 3rem auto; padding: 0 1.25rem; line-height: 1.6; color: #18181b; }
    h1 { font-size: 2rem; margin-bottom: 0.25rem; }
    .desc { color: #52525b; margin-bottom: 2rem; }
    h2 { margin-top: 2.25rem; font-size: 1.25rem; border-bottom: 1px solid #e4e4e7; padding-bottom: 0.35rem; }
    details { border: 1px solid #e4e4e7; border-radius: 10px; padding: 0.85rem 1rem; margin: 0.75rem 0; background: #fafafa; }
    summary { font-weight: 600; cursor: pointer; }
    details p { margin: 0.6rem 0 0; color: #3f3f46; }
  </style>
</head>
<body>
  <h1>${escapeHtml(title)}</h1>
  ${description ? `<p class="desc">${escapeHtml(description)}</p>` : ""}
  ${sections}
</body>
</html>`;
}
