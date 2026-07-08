import fs from 'node:fs/promises';
import path from 'node:path';

const kbDir = new URL('../kb', import.meta.url).pathname;

export async function loadMarkdownChunks() {
  const files = (await fs.readdir(kbDir)).filter((file) => file.endsWith('.md')).sort();
  const chunks = [];

  for (const file of files) {
    const article = await fs.readFile(path.join(kbDir, file), 'utf8');
    const title = article.match(/^#\s+(.+)$/m)?.[1] || file.replace(/\.md$/, '');
    const sections = article
      .split(/\n(?=##\s+)/)
      .map((chunk) => chunk.trim())
      .filter(Boolean);

    sections.forEach((content, index) => {
      chunks.push({
        id: `${file.replace(/[^a-z0-9]/gi, '-')}-${index}`,
        article: file,
        title,
        content
      });
    });
  }

  return chunks;
}
