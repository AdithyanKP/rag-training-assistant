import { migrate, pool } from './db.js';

async function seed() {
  await migrate();

  await pool.query(`
    insert into users (id, name, preferred_language, role) values
      (1, 'Priya', 'en', 'backend learner'),
      (2, 'Raj', 'hi', 'frontend learner'),
      (3, 'Sara', 'es', 'data learner')
    on conflict (id) do nothing;

    insert into quizzes (id, title) values
      (1, 'Python Basics'),
      (2, 'Web Security')
    on conflict (id) do nothing;

    insert into quiz_questions (quiz_id, question, options, correct_answer)
    select 1, 'What does a Python list comprehension create?',
           '["A list", "A database table", "A package"]'::jsonb, 'A list'
    where not exists (select 1 from quiz_questions where quiz_id = 1 and question like 'What does%');

    insert into quiz_questions (quiz_id, question, options, correct_answer)
    select 2, 'What should APIs validate?',
           '["Only IDs", "Only passwords", "All untrusted input"]'::jsonb, 'All untrusted input'
    where not exists (select 1 from quiz_questions where quiz_id = 2 and question like 'What should%');

    insert into quiz_attempts (quiz_id, user_id, correct_count, total_count, attempted_at)
    select 1, 1, 8, 11, now() - interval '1 day'
    where not exists (select 1 from quiz_attempts where quiz_id = 1 and user_id = 1);

    insert into quiz_attempts (quiz_id, user_id, correct_count, total_count, attempted_at)
    select 1, 2, 10, 11, now() - interval '2 days'
    where not exists (select 1 from quiz_attempts where quiz_id = 1 and user_id = 2);

    insert into quiz_attempts (quiz_id, user_id, correct_count, total_count, attempted_at)
    select 2, 3, 9, 10, now() - interval '3 days'
    where not exists (select 1 from quiz_attempts where quiz_id = 2 and user_id = 3);

    insert into tips (language, body)
    select * from (values
      ('en', 'Validate input at every trust boundary, even when a client already checks it.'),
      ('en', 'Write the test name as the behavior you expect, not the implementation detail.'),
      ('hi', 'अपने कोड में input validation हमेशा server side पर भी करें।'),
      ('hi', 'छोटे functions पढ़ने, test करने और reuse करने में आसान होते हैं।'),
      ('es', 'Valida toda entrada externa antes de guardarla o procesarla.'),
      ('es', 'Prefiere funciones pequeñas con nombres claros y una sola responsabilidad.')
    ) as t(language, body)
    where not exists (select 1 from tips);
  `);

  await pool.end();
  console.log('Seeded database.');
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
