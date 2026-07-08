import { getLeaderboard, getRandomTip, getUser, getUserScores } from './db.js';
import { buildPrompt, streamCompletion } from './llm.js';
import { retrieveContext } from './retrieval.js';

function hasAny(text, words) {
  const normalized = text.toLowerCase();
  return words.some((word) => normalized.includes(word));
}

function detectIntent(message) {
  if (hasAny(message, ['leaderboard', 'top 3', 'top learners', 'ranking', 'लीडरबोर्ड', 'clasificación'])) {
    return 'leaderboard';
  }
  if (hasAny(message, ['last quiz', 'my quiz', 'scores', 'score', 'attempt history', 'कैसा किया', 'quiz', 'puntaje'])) {
    return 'scores';
  }
  if (hasAny(message, ['tip', 'टिप', 'consejo'])) {
    return 'tip';
  }
  return 'rag';
}

function normalizeLanguage(language, fallback = 'en') {
  return ['en', 'hi', 'es'].includes(language) ? language : fallback;
}

function formatScores(scores) {
  if (scores.length === 0) return 'This learner has no quiz attempts yet.';
  const latest = scores[0];
  return `Last quiz: ${latest.title}, ${latest.correct_count} out of ${latest.total_count}, ${latest.percent}%. Recent attempts: ${scores
    .slice(0, 3)
    .map((score) => `${score.title} ${score.percent}%`)
    .join('; ')}.`;
}

function formatLeaderboard(rows) {
  if (rows.length === 0) return 'There are no leaderboard entries for this week yet.';
  return `Weekly leaderboard: ${rows
    .map((row, index) => `${index + 1}. ${row.name} - ${row.percent}% on ${row.title}`)
    .join('; ')}.`;
}

export async function createChat({ message, userId, language }) {
  const user = await getUser(userId);
  const responseLanguage = normalizeLanguage(language, user?.preferred_language || 'en');
  const intent = detectIntent(message);
  const context = intent === 'rag' ? await retrieveContext(message) : [];
  let databaseFacts = '';

  if (intent === 'scores') {
    databaseFacts = formatScores(await getUserScores(userId));
  } else if (intent === 'leaderboard') {
    databaseFacts = formatLeaderboard(await getLeaderboard());
  } else if (intent === 'tip') {
    const tip = await getRandomTip(responseLanguage);
    databaseFacts = tip ? `Daily tip: ${tip.body}` : 'No daily tip is available.';
  }

  const prompt = buildPrompt({
    message,
    language: responseLanguage,
    user,
    context,
    databaseFacts
  });

  const sources = [...new Set(context.map((item) => item.payload.article))];
  return { sources, stream: streamCompletion(prompt) };
}
