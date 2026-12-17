const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5433/exam_db'
});

const WORD_BANK = ['<html>', '<head>', '<body>', 'background-color', '<p>', '<i>', '<u>'];

const examData = {
  title: 'Practice Set 2: HTML & CSS Code Assessment (Classes 1 & 4)',
  target_batch: 'V,VI Batch 1',
  batches: [
    { batch_name: 'V,VI Batch 1', shuffle_enabled: false },
    { batch_name: 'V,VI,VII Batch - 2', shuffle_enabled: false }
  ],
  duration_minutes: 30,
  full_marks: 25,
  status: 'CREATED',
  sections: [
    {
      title: 'Section A: Multiple Choice Questions (MCQs)',
      section_type: 'MCQ',
      section_marks: 15,
      questions: [
        {
          question_type: 'MCQ',
          question_text_en: 'Look at this code snippet. How will the text look on your webpage?\n```html\n<h1>My School</h1>\n```',
          question_text_bn: 'এই কোডটা দেখো তো—ওয়েব পেজে লেখাটা কেমন দেখাবে?\n```html\n<h1>My School</h1>\n```',
          options: [
            'Like a normal small sentence / সাধারণ ছোট্ট বাক্যের মতো',
            'Like the main big heading at the top / সবার ওপরে সবচেয়ে বড় হেডিংয়ের মতো',
            'Hidden inside the browser setup / ব্রাউজারের ভেতরে লুকানো থাকবে',
            'Underlined with a pink line / নিচে গোলাপি দাগ দেওয়া থাকবে'
          ],
          correct_answer: 'Like the main big heading at the top / সবার ওপরে সবচেয়ে বড় হেডিংয়ের মতো',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'Look at the code below. What mistake did the student make here?\n```html\n<p>I love coding<p>\n```',
          question_text_bn: 'নিচের কোডটা দেখো। এখানে স্টুডেন্ট কী ভুল করেছে?\n```html\n<p>I love coding<p>\n```',
          options: [
            'Forgot the `/` in the closing tag `</p>` / শেষের ট্যাগ বন্ধ করতে `/` দিতে ভুলে গেছে',
            'Used `<p>` instead of `<h1>` / `<h1>`-এর বদলে `<p>` লিখে ফেলেছে',
            'Wrote the text in English / লেখাটা ইংরেজিতে লিখেছে',
            'Forgot to add a background shade / ব্যাকগ্রাউন্ড রঙ দিতে ভুলে গেছে'
          ],
          correct_answer: 'Forgot the `/` in the closing tag `</p>` / শেষের ট্যাগ বন্ধ করতে `/` দিতে ভুলে গেছে',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'You want the word "Important" in this webpage code to look thick and dark (bold). Which tag pair goes in the blank?\n```html\n<p>This is an ___Important___ notice.</p>\n```',
          question_text_bn: 'তুমি চাও নিচের কোডে "Important" শব্দটা একটু মোটা (বোল্ড) দেখাক। শূন্যস্থানে কোন ট্যাগ বসবে?\n```html\n<p>This is an ___Important___ notice.</p>\n```',
          options: ['<i>...</i>', '<u>...</u>', '<b>...</b>', '<head>...</head>'],
          correct_answer: '<b>...</b>',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'Look at this code snippet. What change will appear on the webpage?\n```html\n<p style="color: blue;">Hello Friends!</p>\n```',
          question_text_bn: 'এই কোডটা দেখো। ওয়েব পেজে প্যারাগ্রাফটার কী বদল হবে?\n```html\n<p style="color: blue;">Hello Friends!</p>\n```',
          options: [
            'The background behind the text turns blue / লেখার পেছনের ব্যাকগ্রাউন্ড নীল হয়ে যাবে',
            'The text "Hello Friends!" turns blue / "Hello Friends!" লেখাটার রঙ নীল হয়ে যাবে',
            'The text becomes slanted / লেখাটা একটু বাঁকা হয়ে যাবে',
            'A blue line appears under the text / লেখার নিচে নীল দাগ পড়বে'
          ],
          correct_answer: 'The text "Hello Friends!" turns blue / "Hello Friends!" লেখাটার রঙ নীল হয়ে যাবে',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'Look at the code below. Why does "Secret Title" not appear on the main white screen of the webpage?\n```html\n<html>\n  <head>\n    Secret Title\n  </head>\n  <body>\n    <p>Welcome!</p>\n  </body>\n</html>\n```',
          question_text_bn: 'নিচের কোডটা দেখো। "Secret Title" লেখাটা ওয়েব পেজের সাদা স্ক্রিনে দেখা যাবে না কেন?\n```html\n<html>\n  <head>\n    Secret Title\n  </head>\n  <body>\n    <p>Welcome!</p>\n  </body>\n</html>\n```',
          options: [
            'It is inside `<head>`, not `<body>` / কারণ এটা `<body>`-এর বদলে `<head>`-এর ভেতরে লেখা হয়েছে',
            'The `<p>` tag is missing / কারণ `<p>` ট্যাগ দেওয়া হয়নি',
            'No color is added / কারণ কোনো রঙ দেওয়া হয়নি',
            '`<html>` is spelled wrong / কারণ `<html>` বানান ভুল লেখা হয়েছে'
          ],
          correct_answer: 'It is inside `<head>`, not `<body>` / কারণ এটা `<body>`-এর বদলে `<head>`-এর ভেতরে লেখা হয়েছে',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'You want a soft pink shade behind your heading. Which code snippet is completely correct?',
          question_text_bn: 'তুমি তোমার হেডিংয়ের পেছনে হালকা গোলাপি ব্যাকগ্রাউন্ড দিতে চাও। নিচের কোন কোডটা একদম ঠিক?',
          options: [
            '<h1 style="color: lightpink;">My Page</h1>',
            '<h1 style="background-color: lightpink;">My Page</h1>',
            '<h1 background="lightpink">My Page</h1>',
            '<h1 style="lightpink">My Page</h1>'
          ],
          correct_answer: '<h1 style="background-color: lightpink;">My Page</h1>',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'Look at this code snippet. How will "Chowberia" look on the webpage?\n```html\n<p>I live in <u>Chowberia</u>.</p>\n```',
          question_text_bn: 'এই কোডটা দেখো। ওয়েব পেজে "Chowberia" শব্দটা কেমন দেখাবে?\n```html\n<p>I live in <u>Chowberia</u>.</p>\n```',
          options: [
            'Slanted to the right / ডানদিকে একটু বাঁকা দেখাবে',
            'Thick and bold / মোটা আর গাঢ় দেখাবে',
            'With a line underneath it / শব্দটার নিচে একটা দাগ থাকবে',
            'Colored in blue / নীল রঙের দেখাবে'
          ],
          correct_answer: 'With a line underneath it / শব্দটার নিচে একটা দাগ থাকবে',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'Using the room-building analogy from class (one tool builds the bare walls, the other decorates them), which task is a CSS job rather than an HTML job?',
          question_text_bn: 'ক্লাসে শেখা ঘর বানানোর উদাহরণ অনুযায়ী (একটা দেয়াল বানায়, আরেকটা ঘর সাজায়), নিচের কোন কাজটা HTML নয়, CSS-এর কাজ?',
          options: [
            'Writing a paragraph with `<p>` / `<p>` দিয়ে একটা প্যারাগ্রাফ লেখা',
            'Changing the text color or background shade / লেখার রঙ বা ব্যাকগ্রাউন্ডের রঙ বদলানো',
            'Starting and ending the page with `<html>` / `<html>` দিয়ে পেজ শুরু আর শেষ করা',
            'Making a big heading with `<h1>` / `<h1>` দিয়ে বড় হেডিং বানানো'
          ],
          correct_answer: 'Changing the text color or background shade / লেখার রঙ বা ব্যাকগ্রাউন্ডের রঙ বদলানো',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'Look at this code snippet. Which tag makes the word "fast" look slanted (italic)?\n```html\n<p>Cheetahs run very <i>fast</i>!</p>\n```',
          question_text_bn: 'এই কোডটা দেখো। কোন ট্যাগটার জন্য "fast" শব্দটা একটু বাঁকা (ইটালিক) দেখাবে?\n```html\n<p>Cheetahs run very <i>fast</i>!</p>\n```',
          options: ['<p>...</p>', '<i>...</i>', '<b>...</b>', '<u>...</u>'],
          correct_answer: '<i>...</i>',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'Look at this HTML element. Which part is the visible content shown on the screen?\n```html\n<p>Hello World</p>\n```',
          question_text_bn: 'এই HTML কোডটা দেখো। এর মধ্যে কোন অংশটা মানুষ স্ক্রিনে দেখতে পায়?\n```html\n<p>Hello World</p>\n```',
          options: ['<p>', '</p>', 'Hello World', '/'],
          correct_answer: 'Hello World',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'Following the "Umbrella Rule", suppose you started bold text with this opening tag:\n```html\n<b>\n```\nWhat should you write right after finishing the bold words?',
          question_text_bn: '"ছাতার নিয়ম" অনুযায়ী ধরো তুমি এই শুরুর ট্যাগ দিয়ে মোটা লেখা শুরু করলে:\n```html\n<b>\n```\nলেখা শেষ হলে পরের অংশে কী লিখবে?',
          options: [
            'Close it with `</b>` / `</b>` দিয়ে বন্ধ করে দেব',
            'Open another `<b>` tag / আরও একটা `<b>` ট্যাগ খুলব',
            'Leave it open forever / সারাজীবন খোলা রেখে দেব',
            'Put `<head>` after it / এর পরে `<head>` বসাব'
          ],
          correct_answer: 'Close it with `</b>` / `</b>` দিয়ে বন্ধ করে দেব',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'Look at the code below. Why will this code NOT work properly?\n```html\n(h1)Welcome(/h1)\n```',
          question_text_bn: 'নিচের কোডটা দেখো। এই কোডটা ঠিকমতো কাজ করবে না কেন?\n```html\n(h1)Welcome(/h1)\n```',
          options: [
            'Tags must use angle brackets `< >`, not `( )` / ট্যাগ সবসময় অ্যাঙ্গেল ব্র্যাকেট `< >`-এ লিখতে হয়, `( )` দিয়ে নয়',
            '`h1` cannot be used for "Welcome" / "Welcome" লেখার জন্য `h1` ব্যবহার করা যায় না',
            'There is no CSS style inside it / এর ভেতরে কোনো CSS স্টাইল নেই',
            'It needs a `<p>` tag inside / এর ভেতরে একটা `<p>` ট্যাগ লাগবে'
          ],
          correct_answer: 'Tags must use angle brackets `< >`, not `( )` / ট্যাগ সবসময় অ্যাঙ্গেল ব্র্যাকেট `< >`-এ লিখতে হয়, `( )` দিয়ে নয়',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'According to the "Lego Bricks" example from class, how do we build a whole webpage?',
          question_text_bn: 'ক্লাসে শেখা "লেগো ব্লক"-এর উদাহরণ অনুযায়ী, আমরা কীভাবে একটা পুরো ওয়েব পেজ তৈরি করি?',
          options: [
            'By joining small HTML tags together like Lego pieces / ছোট ছোট HTML ট্যাগগুলোকে লেগো ব্লকের মতো একটার সাথে আরেকটা জুড়ে দিয়ে',
            'By writing only colors without any tags / কোনো ট্যাগ ছাড়াই শুধু রঙের নাম লিখে',
            'By putting everything inside `<head>` / সবকিছু `<head>`-এর ভেতরে ঢুকিয়ে',
            'By using only one tag without closing it / বন্ধ না করে শুধু একটা ট্যাগ ব্যবহার করে'
          ],
          correct_answer: 'By joining small HTML tags together like Lego pieces / ছোট ছোট HTML ট্যাগগুলোকে লেগো ব্লকের মতো একটার সাথে আরেকটা জুড়ে দিয়ে',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'Look at this code snippet. Which part is the Opening Tag?\n```html\n<u>My Name</u>\n```',
          question_text_bn: 'এই কোডটা দেখো। এর মধ্যে Opening Tag (শুরুর ট্যাগ) কোনটা?\n```html\n<u>My Name</u>\n```',
          options: ['<u>', 'My Name', '</u>', 'u'],
          correct_answer: '<u>',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'Suppose you write a webpage with these visible elements:\n```html\n<h1>ICST</h1>\n<p>Computer Class</p>\n<b>Welcome</b>\n```\nWhich container tag must wrap all three of them?',
          question_text_bn: 'ধরো তুমি ওয়েব পেজে নিচের তিনটে জিনিস দেখাতে চাও:\n```html\n<h1>ICST</h1>\n<p>Computer Class</p>\n<b>Welcome</b>\n```\nস্ক্রিনে দেখানোর এই তিনটে জিনিস কোন ট্যাগের ভেতরে রাখবে?',
          options: [
            'Inside `<body>...</body>` / `<body>...</body>`-এর ভেতরে',
            'Inside `<head>...</head>` / `<head>...</head>`-এর ভেতরে',
            'Outside `<html>...</html>` / `<html>...</html>`-এর বাইরে',
            'Inside `style="color: blue;"` / `style="color: blue;"`-এর ভেতরে'
          ],
          correct_answer: 'Inside `<body>...</body>` / `<body>...</body>`-এর ভেতরে',
          marks: 1
        }
      ]
    },
    {
      title: 'Section B: Fill in the Blanks',
      section_type: 'FITB',
      section_marks: 5,
      questions: [
        {
          question_type: 'FITB',
          question_text_en: 'Every webpage starts and ends with the ___________ tag so the browser knows it is an HTML document.',
          question_text_bn: 'প্রতিটা ওয়েব পেজ ___________ ট্যাগ দিয়ে শুরু আর শেষ হয়, যাতে ব্রাউজার বুঝতে পারে এটা একটা HTML পেজ।',
          options: WORD_BANK,
          correct_answer: JSON.stringify(['<html>']),
          marks: 1
        },
        {
          question_type: 'FITB',
          question_text_en: 'Like the brain in a human body, the ___________ section holds page setup details like the title rather than visible screen text.',
          question_text_bn: 'মানুষের শরীরের মগজের মতো ___________ অংশটা পেজের টাইটেল বা ভেতরের তথ্য রাখে, স্ক্রিনে দেখানোর লেখা নয়।',
          options: WORD_BANK,
          correct_answer: JSON.stringify(['<head>']),
          marks: 1
        },
        {
          question_type: 'FITB',
          question_text_en: 'Everything you actually see on the webpage screen goes inside the ___________ tag.',
          question_text_bn: 'ওয়েব পেজের স্ক্রিনে তুমি যা কিছু দেখতে পাও, তার সবই ___________ ট্যাগের ভেতরে থাকে।',
          options: WORD_BANK,
          correct_answer: JSON.stringify(['<body>']),
          marks: 1
        },
        {
          question_type: 'FITB',
          question_text_en: 'To give a soft pink shade behind this heading, complete the CSS code: `<h1 style="___________: lightpink;">Hello</h1>`.',
          question_text_bn: 'এই হেডিংয়ের পেছনে হালকা গোলাপি রঙ দিতে কোডের শূন্যস্থানটা পূরণ করো: `<h1 style="___________: lightpink;">Hello</h1>`।',
          options: WORD_BANK,
          correct_answer: JSON.stringify(['background-color']),
          marks: 1
        },
        {
          question_type: 'FITB',
          question_text_en: 'To write normal sentences in a paragraph on your webpage, you use the ___________ tag.',
          question_text_bn: 'ওয়েব পেজে সাধারণ বাক্য বা প্যারাগ্রাফ লেখার জন্য তুমি ___________ ট্যাগ ব্যবহার করো।',
          options: WORD_BANK,
          correct_answer: JSON.stringify(['<p>']),
          marks: 1
        }
      ]
    },
    {
      title: 'Section C: True or False Statements',
      section_type: 'TF',
      section_marks: 5,
      questions: [
        {
          question_type: 'TF',
          question_text_en: 'HTML stands for HyperText Markup Language, and we use it to create and structure web pages.',
          question_text_bn: 'HTML-এর পুরো নাম HyperText Markup Language, আর এটা দিয়ে আমরা ওয়েব পেজ তৈরি ও সাজাই।',
          options: ['True', 'False'],
          correct_answer: 'True',
          marks: 1
        },
        {
          question_type: 'TF',
          question_text_en: 'CSS stands for Cascading Style Sheets, and it adds colors, shading, and fonts to HTML pages.',
          question_text_bn: 'CSS-এর পুরো নাম Cascading Style Sheets, আর এটা HTML পেজে রঙ, ব্যাকগ্রাউন্ড আর ফন্ট যোগ করে।',
          options: ['True', 'False'],
          correct_answer: 'True',
          marks: 1
        },
        {
          question_type: 'TF',
          question_text_en: 'Look at this code snippet:\n```html\n<p style="color: blue;">Hi</p>\n```\nThis code turns the background behind "Hi" blue, not the text.',
          question_text_bn: 'এই কোডটা দেখো:\n```html\n<p style="color: blue;">Hi</p>\n```\nএটা লিখলে লেখার রঙের বদলে পেছনের ব্যাকগ্রাউন্ড নীল হয়ে যাবে।',
          options: ['True', 'False'],
          correct_answer: 'False',
          marks: 1
        },
        {
          question_type: 'TF',
          question_text_en: 'In the code below, the bold tag makes the word "Hello" look thick and dark:\n```html\n<b>Hello</b>\n```',
          question_text_bn: 'নিচের কোডে থাকা ট্যাগটা "Hello" শব্দটাকে মোটা বা বোল্ড করে দেখায়:\n```html\n<b>Hello</b>\n```',
          options: ['True', 'False'],
          correct_answer: 'True',
          marks: 1
        },
        {
          question_type: 'TF',
          question_text_en: 'A closing tag always includes a forward slash `/` before the tag name, as shown below:\n```html\n</p>\n```',
          question_text_bn: 'শেষের ট্যাগে (Closing tag) সবসময় ট্যাগের নামের আগে একটা `/` চিহ্ন থাকে, যেমন নিচে দেখানো হলো:\n```html\n</p>\n```',
          options: ['True', 'False'],
          correct_answer: 'True',
          marks: 1
        }
      ]
    }
  ]
};

/** Audit FITB blanks and non-snippet MCQ keyword answers against question stems. */
function assertNoAnswerLeaks(sections) {
  // Snippet-dissection MCQs ask students to identify which part of a shown code block serves a role.
  const snippetRoleAnswers = new Set(['<i>...</i>', 'Hello World', '<u>']);
  for (const sec of sections) {
    sec.questions.forEach((q, idx) => {
      const en = (q.question_text_en || '').toLowerCase();
      const bn = (q.question_text_bn || '').toLowerCase();

      if (q.question_type === 'FITB') {
        const blanks = JSON.parse(q.correct_answer);
        for (const ans of blanks) {
          const needle = String(ans).toLowerCase();
          if (en.includes(needle) || bn.includes(needle)) {
            throw new Error(`FITB answer leak in ${sec.title} Q${idx + 1}: "${ans}" appears in question text`);
          }
          if (needle === 'background-color' && (en.includes('background') || bn.includes('background'))) {
            throw new Error(`FITB partial stem leak in ${sec.title} Q${idx + 1}: "background" repeated in stem`);
          }
        }
      } else if (q.question_type === 'MCQ') {
        const ans = String(q.correct_answer);
        if (snippetRoleAnswers.has(ans)) return;
        const tokens = [];
        const tagMatch = ans.match(/^<([a-z0-9]+)>/i);
        if (tagMatch) {
          tokens.push(`<${tagMatch[1].toLowerCase()}>`, `</${tagMatch[1].toLowerCase()}>`);
        } else if (ans.length <= 24 && !ans.includes('/')) {
          tokens.push(ans.toLowerCase());
        }
        for (const t of tokens) {
          if (en.includes(t) || bn.includes(t)) {
            throw new Error(`MCQ answer leak in ${sec.title} Q${idx + 1}: "${t}" appears in question text`);
          }
        }
      }
    });
  }
}

async function seedExam() {
  assertNoAnswerLeaks(examData.sections);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(
      'DELETE FROM exams WHERE title = $1 AND COALESCE(is_deleted, false) = false',
      [examData.title]
    );

    const examRes = await client.query(
      `INSERT INTO exams (title, duration_minutes, target_batch, full_marks, status)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING exam_id`,
      [examData.title, examData.duration_minutes, examData.target_batch, examData.full_marks, examData.status]
    );

    const examId = examRes.rows[0].exam_id;
    console.log(`Created Exam ID: ${examId}`);

    for (const b of examData.batches) {
      await client.query(
        `INSERT INTO exam_batches (exam_id, batch_name, shuffle_enabled)
         VALUES ($1, $2, $3)
         ON CONFLICT (exam_id, batch_name) DO UPDATE SET shuffle_enabled = EXCLUDED.shuffle_enabled`,
        [examId, b.batch_name, !!b.shuffle_enabled]
      );
    }

    let totalQuestionsInserted = 0;

    for (const sec of examData.sections) {
      const secRes = await client.query(
        `INSERT INTO exam_sections (exam_id, title, section_marks, section_type)
         VALUES ($1, $2, $3, $4)
         RETURNING section_id`,
        [examId, sec.title, sec.section_marks, sec.section_type]
      );
      const sectionId = secRes.rows[0].section_id;

      for (const q of sec.questions) {
        await client.query(
          `INSERT INTO questions (exam_id, section_id, question_type, question_text_en, question_text_bn, options_json, correct_answer, marks)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            examId,
            sectionId,
            q.question_type,
            q.question_text_en,
            q.question_text_bn,
            JSON.stringify(q.options),
            q.correct_answer,
            q.marks || 1
          ]
        );
        totalQuestionsInserted++;
      }
    }

    await client.query('COMMIT');
    console.log(`SUCCESS: Seeded "${examData.title}" with ${totalQuestionsInserted} questions for batches: ${examData.batches.map(b => b.batch_name).join(', ')}! Exam ID: ${examId}`);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Failed to seed exam:', err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

seedExam();
