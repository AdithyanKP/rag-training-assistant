import { config } from "./config.js";

export const languageNames = {
  en: "English",
  hi: "Hindi",
  es: "Spanish",
};

function resolveLanguage(language) {
  return languageNames[language] ? language : "en";
}

export function buildPrompt({
  message,
  language,
  context,
  databaseFacts,
}) {
  const selectedLanguage = resolveLanguage(language);
  const sourceText = context
    .map(
      (item, index) =>
        `Source ${index + 1} (${item.payload.article}):\n${item.payload.content}`,
    )
    .join("\n\n");

  const facts = databaseFacts && databaseFacts !== "None"
    ? `\nDatabase facts:\n${databaseFacts}\n`
    : "";

  return `You are answering in ${languageNames[selectedLanguage]}.
Write only the final answer. Do not write labels like "Question", "Answer", or "In English".
Use the context to answer. Keep it to 2 or 3 short sentences.
Do not include code unless the user asks for code.
${facts}
Context:
${sourceText || "No relevant article found."}

Question:
${message}

Final answer:
`;
}

export async function* streamCompletion(prompt) {
  try {
    const response = await fetch(`${config.ollamaUrl}/api/generate`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: config.chatModel,
        prompt,
        stream: true,
        options: {
          temperature: 0.2,
          num_predict: 140,
          stop: ["\nQuestion:", "\nContext:", "\nFinal answer:"],
        },
      }),
    });

    if (!response.ok || !response.body) {
      throw new Error(`Ollama chat failed: ${response.status}`);
    }

    const decoder = new TextDecoder();
    let buffer = "";
    let answer = "";

    for await (const chunk of response.body) {
      buffer += decoder.decode(chunk, { stream: true });

      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        if (!line.trim()) continue;

        const data = JSON.parse(line);

        if (data.response) {
          answer += data.response;
        }

        if (data.done) {
          yield* streamCleanedAnswer(answer);
          return;
        }
      }
    }
  } catch (error) {
    console.warn(
      `Ollama unavailable, using transparent fallback response: ${error.message}`,
    );
    yield* fallbackTokens(prompt);
  }
}

async function* streamCleanedAnswer(answer) {
  const cleaned = cleanAnswer(answer);

  for (const token of cleaned.match(/\S+\s*/g) || []) {
    yield token;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

function cleanAnswer(answer) {
  return answer
    .replace(/^\s*(In\s+)?(English|Hindi|Spanish)\s*:?\s*/i, "")
    .replace(/^\s*Question\s*:\s*[\s\S]*?\bAnswer\s*:\s*/i, "")
    .replace(/^\s*(Answer|Final answer)\s*:\s*/i, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function* fallbackTokens(prompt) {
  const language =
    prompt.match(/Answer in\s*([^.\n]+)/)?.[1]?.trim() || "English";
  const facts = prompt
    .match(/Database facts:\n([\s\S]*?)\n\nContext:/)?.[1]
    ?.trim();
  const sources = [
    ...prompt.matchAll(
      /Source \d+ \(([^)]+)\):\n([\s\S]*?)(?=\n\nSource \d+ \(|\n\nQuestion:)/g,
    ),
  ].map((match) => ({
    article: match[1],
    content: match[2],
  }));
  const hasUsefulFacts = facts && facts !== "None";
  const sourceAnswer = buildSourceFallback(sources, language);
  const response = hasUsefulFacts
    ? formatFallbackFacts(facts, language)
    : sourceAnswer ||
      fallbackMessage(language);

  for (const token of response.match(/\S+\s*/g) || []) {
    yield token;
    await new Promise((resolve) => setTimeout(resolve, 15));
  }
}

function formatFallbackFacts(facts, language) {
  if (language === "Spanish") return `Segun la base de datos: ${facts} `;
  if (language === "Hindi") return `Database ke hisab se: ${facts} `;
  return `${facts} `;
}

function fallbackMessage(language) {
  if (language === "Spanish") {
    return "Encontre material relacionado, pero no tengo una respuesta completa ahora. ";
  }
  if (language === "Hindi") {
    return "Mujhe related training material mila, lekin abhi full answer available nahi hai. ";
  }
  return "I found related training material, but I do not have a full answer right now. ";
}

function buildSourceFallback(sources, language) {
  if (sources.length === 0) return "";

  const primary = sources[0];
  const cleaned = primary.content
    .replace(/^#+\s+/gm, "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  const sentences = cleaned.match(/[^.!?]+[.!?]/g) || [cleaned];
  const summary = sentences.slice(0, 3).join(" ").trim();

  if (!summary) return "";
  if (language === "Spanish") return `Segun ${primary.article}: ${summary} `;
  if (language === "Hindi") return `${primary.article} ke hisab se: ${summary} `;
  return `Based on ${primary.article}: ${summary} `;
}
