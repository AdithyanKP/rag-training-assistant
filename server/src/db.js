import pg from 'pg';
import { config } from './config.js';

export const pool = new pg.Pool({ connectionString: config.postgresUrl });

export async function migrate() {
  await pool.query(`
    create table if not exists users (
      id serial primary key,
      name text not null,
      preferred_language text not null default 'en',
      role text not null default 'learner'
    );

    create table if not exists quizzes (
      id serial primary key,
      title text not null
    );

    create table if not exists quiz_questions (
      id serial primary key,
      quiz_id integer not null references quizzes(id) on delete cascade,
      question text not null,
      options jsonb not null,
      correct_answer text not null
    );

    create table if not exists quiz_attempts (
      id serial primary key,
      quiz_id integer not null references quizzes(id) on delete cascade,
      user_id integer not null references users(id) on delete cascade,
      correct_count integer not null,
      total_count integer not null,
      attempted_at timestamptz not null default now()
    );

    create table if not exists tips (
      id serial primary key,
      language text not null,
      body text not null
    );
  `);
}

export async function getUser(userId) {
  const { rows } = await pool.query('select * from users where id = $1', [userId]);
  return rows[0] || null;
}

export async function getRandomTip(language = 'en') {
  const { rows } = await pool.query(
    'select body, language from tips where language = $1 order by random() limit 1',
    [language]
  );
  if (rows[0]) return rows[0];

  const fallback = await pool.query('select body, language from tips where language = $1 order by random() limit 1', ['en']);
  return fallback.rows[0] || null;
}

export async function getUserScores(userId) {
  const { rows } = await pool.query(
    `select qa.id, q.title, qa.correct_count, qa.total_count, qa.attempted_at,
            round((qa.correct_count::numeric / nullif(qa.total_count, 0)) * 100) as percent
       from quiz_attempts qa
       join quizzes q on q.id = qa.quiz_id
      where qa.user_id = $1
      order by qa.attempted_at desc`,
    [userId]
  );
  return rows;
}

export async function getLeaderboard() {
  const { rows } = await pool.query(`
    select u.name, q.title,
           round(avg((qa.correct_count::numeric / nullif(qa.total_count, 0)) * 100)) as percent
      from quiz_attempts qa
      join users u on u.id = qa.user_id
      join quizzes q on q.id = qa.quiz_id
     where qa.attempted_at >= now() - interval '7 days'
     group by u.name, q.title
     order by percent desc
     limit 5
  `);
  return rows;
}
