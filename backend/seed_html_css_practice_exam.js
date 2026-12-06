const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5433/exam_db'
});

const WORD_BANK = ['<html>', '<head>', '<body>', 'color', '<p>', '<b>', '<u>'];

const examData = {
  title: 'Practice Set: HTML & CSS Theory Assessment (Classes 1 & 4)',
  target_batch: 'V,VI Batch 1',
  batches: [
    { batch_name: 'V,VI Batch 1', shuffle_enabled: false }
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
          question_text_en: 'You are building a webpage and want "Welcome to ICST" to appear as the main big heading at the top. Which code should you write?',
          question_text_bn: 'তুমি একটা ওয়েব পেজ বানাচ্ছ আর একদম ওপরে "Welcome to ICST" লেখাটা সবচেয়ে বড় হেডিং হিসেবে দেখাতে চাও। কোন কোডটা লিখবে?',
          options: [
            '<p>Welcome to ICST</p>',
            '<h1>Welcome to ICST</h1>',
            '<head>Welcome to ICST</head>',
            '<b>Welcome to ICST</b>'
          ],
          correct_answer: '<h1>Welcome to ICST</h1>',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'A student puts the page title setup inside the <body> tag instead of the <head> tag. What is the issue with this mistake?',
          question_text_bn: 'এক জন ছাত্র পেজের টাইটেল বা ভেতরের তথ্য <head> ট্যাগের বদলে <body> ট্যাগের ভেতরে লিখে ফেলেছে। এতে কী সমস্যা হবে?',
          options: [
            'The webpage will not open in the browser. / ওয়েব পেজটা ব্রাউজারে খুলবেই না।',
            'Page metadata/title setup is placed in the visible body area instead of the head section. / পেজের টাইটেল বা ভেতরের তথ্য <head>-এ না বসে, স্ক্রিনে দেখানোর জায়গা <body>-তে চলে গেছে।',
            'All text in the page becomes italic automatically. / পেজের সব লেখা নিজে থেকেই বাঁকা (italic) হয়ে যাবে।',
            'The <html> tag will stop working completely. / <html> ট্যাগটা একদম কাজ করা বন্ধ করে দেবে।'
          ],
          correct_answer: 'Page metadata/title setup is placed in the visible body area instead of the head section. / পেজের টাইটেল বা ভেতরের তথ্য <head>-এ না বসে, স্ক্রিনে দেখানোর জায়গা <body>-তে চলে গেছে।',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'Look at this HTML code:\n<p>My first line\n<p>My second line</p>\nApplying the "Umbrella Rule", what mistake happened in the first line?',
          question_text_bn: 'এই HTML কোডটা দেখো:\n<p>My first line\n<p>My second line</p>\n"ছাতার নিয়ম" অনুযায়ী প্রথম লাইনে কী ভুল হয়েছে?',
          options: [
            'You used angle brackets < > wrongly. / তুমি < > ব্র্যাকেটগুলো ভুল করেছ।',
            'You closed the paragraph tag before opening it. / তুমি প্যারাগ্রাফ ট্যাগ খোলার আগেই বন্ধ করে দিয়েছ।',
            'You did not close the open <p> tag properly. / তুমি খোলা <p> ট্যাগটা ঠিকভাবে বন্ধ করোনি।',
            'You wrote the text in English instead of Bengali. / তুমি লেখাটা বাংলার বদলে ইংরেজিতে লিখেছ।'
          ],
          correct_answer: 'You did not close the open <p> tag properly. / তুমি খোলা <p> ট্যাগটা ঠিকভাবে বন্ধ করোনি।',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'In the HTML element <p>Hello World</p>, which part is the content that appears on the webpage?',
          question_text_bn: '<p>Hello World</p> এই পুরো অংশটার মধ্যে কোনটা content হিসেবে ওয়েব পেজে দেখা যায়?',
          options: [
            '<p>',
            '</p>',
            'Hello World',
            '/'
          ],
          correct_answer: 'Hello World',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'Which of the following tasks is done using CSS rather than HTML?',
          question_text_bn: 'নিচের কোন কাজটা HTML নয়, CSS দিয়ে করা হয়?',
          options: [
            'Creating a paragraph on the page. / পেজে একটা প্যারাগ্রাফ লেখা।',
            'Adding a lightpink background color to an element. / কোনো লেখার পেছনে lightpink (হালকা গোলাপি) রঙ দেওয়া।',
            'Starting and ending the whole webpage. / পুরো ওয়েব পেজটা শুরু ও শেষ করা।',
            'Writing the main heading with <h1>. / <h1> দিয়ে বড় হেডিং লেখা।'
          ],
          correct_answer: 'Adding a lightpink background color to an element. / কোনো লেখার পেছনে lightpink (হালকা গোলাপি) রঙ দেওয়া।',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'You want a word in your sentence to look slanted (italic) in your HTML output. Which tag pair should you wrap around that word?',
          question_text_bn: 'তুমি চাও তোমার বাক্যের একটা শব্দ ওয়েব পেজে একটু বাঁকা (italic) হয়ে দেখাক। ওই শব্দটার দুদিকে কোন ট্যাগ দুটো বসাবে?',
          options: [
            '<b>...</b>',
            '<u>...</u>',
            '<i>...</i>',
            '<h1>...</h1>'
          ],
          correct_answer: '<i>...</i>',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'You want to underline an important phrase like "Important Notice" on your webpage. Which HTML tag puts an underline beneath the words?',
          question_text_bn: 'তুমি তোমার ওয়েব পেজের নোটিশে "Important Notice" লেখাটার নিচে দাগ দিতে চাও। লেখার নিচে দাগ দেওয়ার জন্য কোন ট্যাগটা ব্যবহার করা হয়?',
          options: [
            '<u>...</u>',
            '<i>...</i>',
            '<b>...</b>',
            '<p>...</p>'
          ],
          correct_answer: '<u>...</u>',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'A student wants the text "Submit" on a button to look bold. Which HTML tag makes the text bold?',
          question_text_bn: 'এক জন ছাত্র একটা বাটনের "Submit" লেখাটা মোটা (bold) করতে চায়। কোন ট্যাগটা লেখাকে মোটা করে?',
          options: [
            '<i>...</i>',
            '<b>...</b>',
            '<u>...</u>',
            '<head>...</head>'
          ],
          correct_answer: '<b>...</b>',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'Look at the inline CSS snippet: style="color: blue;". What change does this apply on the webpage?',
          question_text_bn: 'এই CSS কোডটা দেখো: style="color: blue;"। এটা দিলে ওয়েব পেজে কী বদল হবে?',
          options: [
            'It makes the background blue. / পেছনের ব্যাকগ্রাউন্ড রঙ নীল হয়ে যাবে।',
            'It changes the text color to blue. / লেখাটার রঙ নীল হয়ে যাবে।',
            'It underlines the text in blue. / লেখার নিচে নীল রঙের দাগ পড়বে।',
            'It makes the text bold and italic. / লেখাটা মোটা আর বাঁকা হয়ে যাবে।'
          ],
          correct_answer: 'It changes the text color to blue. / লেখাটার রঙ নীল হয়ে যাবে।',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'You want to give a paragraph a light pink background using inline CSS. Which CSS property name sets the background color?',
          question_text_bn: 'তুমি CSS দিয়ে একটা প্যারাগ্রাফের পেছনে হালকা গোলাপি রঙ দিতে চাও। পেছনের রঙ দেওয়ার জন্য কোন CSS প্রপার্টির নাম লেখা হয়?',
          options: [
            'color',
            'style',
            'background-color',
            'head'
          ],
          correct_answer: 'background-color',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'In HTML, what pair of symbols are tag names written inside?',
          question_text_bn: 'HTML-এ ট্যাগের নাম কোন দুটো চিহ্নের ভেতরে লেখা হয়?',
          options: [
            'Round brackets ( ) / গোল ব্র্যাকেট ( )',
            'Curly brackets { } / কার্লি ব্র্যাকেট { }',
            'Angle brackets < > / অ্যাঙ্গেল ব্র্যাকেট < >',
            'Square brackets [ ] / স্কোয়ার ব্র্যাকেট [ ]'
          ],
          correct_answer: 'Angle brackets < > / অ্যাঙ্গেল ব্র্যাকেট < >',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'What is the exact difference between an opening paragraph tag and a closing paragraph tag?',
          question_text_bn: 'শুরু করার প্যারাগ্রাফ ট্যাগ (Opening Tag) আর শেষ করার প্যারাগ্রাফ ট্যাগের (Closing Tag) মধ্যে আসল তফাৎ কী?',
          options: [
            'The closing tag has a forward slash / before p (</p>). / শেষের ট্যাগে p-এর আগে একটা ফরওয়ার্ড স্ল্যাশ (/) থাকে (</p>)।',
            'The opening tag uses capital letters (<P>). / শুরুর ট্যাগে বড় হাতের অক্ষর (<P>) লিখতে হয়।',
            'The closing tag does not use angle brackets. / শেষের ট্যাগে < > চিহ্ন থাকে না।',
            'The opening tag always comes at the end of the text. / শুরুর ট্যাগ সবসময় লেখার শেষে বসে।'
          ],
          correct_answer: 'The closing tag has a forward slash / before p (</p>). / শেষের ট্যাগে p-এর আগে একটা ফরওয়ার্ড স্ল্যাশ (/) থাকে (</p>)।',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'In HTML, how is a complete webpage built?',
          question_text_bn: 'HTML দিয়ে একটা পুরো ওয়েব পেজ কীভাবে বানানো হয়?',
          options: [
            'By joining small HTML tags together like building bricks. / ছোট ছোট HTML ট্যাগগুলোকে লেগো ব্লকের মতো পরপর জুড়ে দিয়ে।',
            'By writing only CSS colors without any HTML tags. / কোনো HTML ট্যাগ ছাড়াই শুধু CSS রঙ লিখে।',
            'By putting everything inside <head> and leaving <body> empty. / সবকিছু <head>-এর ভেতরে রেখে <body> ফাঁকা রেখে।',
            'By using only one <h1> tag with no closing tag. / বন্ধ করার ট্যাগ ছাড়া শুধু একটা <h1> ট্যাগ দিয়ে।'
          ],
          correct_answer: 'By joining small HTML tags together like building bricks. / ছোট ছোট HTML ট্যাগগুলোকে লেগো ব্লকের মতো পরপর জুড়ে দিয়ে।',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'You are writing normal sentences in a story on your webpage rather than a big title. Which tag should you use for normal paragraph text?',
          question_text_bn: 'তুমি তোমার ওয়েব পেজে বড় হেডিং না লিখে একটা গল্পের সাধারণ লাইন লিখছ। সাধারণ প্যারাগ্রাফ লেখার জন্য কোন ট্যাগটা ব্যবহার করবে?',
          options: [
            '<p>...</p>',
            '<h1>...</h1>',
            '<head>...</head>',
            '<html>...</html>'
          ],
          correct_answer: '<p>...</p>',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'Suppose you want to show a main heading (<h1>), a short paragraph (<p>), and bold text (<b>) on a webpage. Where should all three of these visible elements be placed?',
          question_text_bn: 'ধরো, তুমি ওয়েব পেজে একটা বড় হেডিং (<h1>), একটা ছোট প্যারাগ্রাফ (<p>) আর একটা মোটা লেখা (<b>) দেখাতে চাও। স্ক্রিনে দেখানোর এই তিনটে জিনিস কোন ট্যাগের ভেতরে রাখবে?',
          options: [
            'Inside <body>...</body> / <body>...</body>-এর ভেতরে',
            'Inside <head>...</head> / <head>...</head>-এর ভেতরে',
            'Outside <html>...</html> / <html>...</html>-এর বাইরে',
            'Inside style="color: blue;" / style="color: blue;"-এর ভেতরে'
          ],
          correct_answer: 'Inside <body>...</body> / <body>...</body>-এর ভেতরে',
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
          question_text_en: 'To start and end the whole webpage document, you wrap your page code inside the ___________ tag.',
          question_text_bn: 'পুরো ওয়েব পেজটা শুরু আর শেষ করার জন্য সব কোড ___________ ট্যাগের ভেতরে রাখতে হয়।',
          options: WORD_BANK,
          correct_answer: JSON.stringify(['<html>']),
          marks: 1
        },
        {
          question_type: 'FITB',
          question_text_en: 'Following the human-body rule, the ___________ section holds page information like the title rather than visible screen content.',
          question_text_bn: '"মানুষের শরীর" নিয়ম অনুযায়ী, স্ক্রিনে দেখানোর বদলে পেজের টাইটেল বা ভেতরের তথ্য ___________ অংশে থাকে।',
          options: WORD_BANK,
          correct_answer: JSON.stringify(['<head>']),
          marks: 1
        },
        {
          question_type: 'FITB',
          question_text_en: 'Everything visible on the screen—such as headings and paragraphs—is placed inside the ___________ tag.',
          question_text_bn: 'স্ক্রিনে যা যা দেখা যায়—যেমন হেডিং আর প্যারাগ্রাফ—সবকিছু ___________ ট্যাগের ভেতরে রাখা হয়।',
          options: WORD_BANK,
          correct_answer: JSON.stringify(['<body>']),
          marks: 1
        },
        {
          question_type: 'FITB',
          question_text_en: 'In inline CSS, writing style="___________: blue;" makes the text blue.',
          question_text_bn: 'CSS-এ style="___________: blue;" লিখলে লেখাটা নীল হয়ে যায়।',
          options: WORD_BANK,
          correct_answer: JSON.stringify(['color']),
          marks: 1
        },
        {
          question_type: 'FITB',
          question_text_en: 'To write normal paragraph text for sentences on a webpage, you use the ___________ tag.',
          question_text_bn: 'ওয়েব পেজে সাধারণ বাক্য বা প্যারাগ্রাফ লেখার জন্য ___________ ট্যাগ ব্যবহার করা হয়।',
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
          question_text_en: 'HTML stands for HyperText Markup Language and is used to create and structure web pages.',
          question_text_bn: 'HTML-এর পুরো নাম হলো HyperText Markup Language, আর এটা দিয়ে ওয়েব পেজ তৈরি ও সাজানো হয়।',
          options: ['True', 'False'],
          correct_answer: 'True',
          marks: 1
        },
        {
          question_type: 'TF',
          question_text_en: 'CSS stands for Cascading Style Sheets and is used to add colors, background shades, and styling to web pages.',
          question_text_bn: 'CSS-এর পুরো নাম হলো Cascading Style Sheets, আর এটা দিয়ে ওয়েব পেজে রঙ, ব্যাকগ্রাউন্ড আর সুন্দর স্টাইল দেওয়া হয়।',
          options: ['True', 'False'],
          correct_answer: 'True',
          marks: 1
        },
        {
          question_type: 'TF',
          question_text_en: 'In style="background-color: lightpink;", writing lightpink changes the text color to pink, not the background.',
          question_text_bn: 'style="background-color: lightpink;" লিখলে পেছনের রঙ না বদলে, লেখার রঙ গোলাপি হয়ে যায়।',
          options: ['True', 'False'],
          correct_answer: 'False',
          marks: 1
        },
        {
          question_type: 'TF',
          question_text_en: 'Using <i>...</i> around a word makes the text slanted (italic) on the webpage.',
          question_text_bn: 'কোনো শব্দের দুদিকে <i>...</i> দিলে ওয়েব পেজে লেখাটা একটু বাঁকা (italic) দেখায়।',
          options: ['True', 'False'],
          correct_answer: 'True',
          marks: 1
        },
        {
          question_type: 'TF',
          question_text_en: 'The <head> tag contains everything visible on the screen, while the <body> tag acts like the brain that holds page setup info.',
          question_text_bn: '<head> ট্যাগের ভেতরে স্ক্রিনের সব লেখা দেখা যায়, আর <body> ট্যাগ মগজের মতো কাজ করে পেজের ভেতরের তথ্য রাখে।',
          options: ['True', 'False'],
          correct_answer: 'False',
          marks: 1
        }
      ]
    }
  ]
};

/** Verify that no MCQ or FITB question stem leaks its own answer token. */
function assertNoAnswerLeaks(sections) {
  for (const sec of sections) {
    sec.questions.forEach((q, idx) => {
      const en = (q.question_text_en || '').toLowerCase();
      const bn = (q.question_text_bn || '').toLowerCase();

      if (q.question_type === 'FITB') {
        const blanks = JSON.parse(q.correct_answer);
        for (const ans of blanks) {
          const needle = String(ans).toLowerCase();
          if (en.includes(needle) || bn.includes(needle)) {
            throw new Error(`Answer leak in ${sec.title} Q${idx + 1}: "${ans}" appears in question text`);
          }
        }
      } else if (q.question_type === 'MCQ') {
        const ans = String(q.correct_answer);
        // Extract core tag/keyword if answer is like "<b>...</b>" -> "<b>" or "</b>", or short keyword like "background-color"
        const tokens = [];
        const tagMatch = ans.match(/^<([a-z0-9]+)>/i);
        if (tagMatch) {
          tokens.push(`<${tagMatch[1].toLowerCase()}>`, `</${tagMatch[1].toLowerCase()}>`);
        } else if (ans.length <= 24 && !ans.includes('/')) {
          tokens.push(ans.toLowerCase());
        }
        // Skip Q4 ("Hello World" is explicitly the quoted snippet being dissected)
        if (ans !== 'Hello World') {
          for (const t of tokens) {
            if (en.includes(t) || bn.includes(t)) {
              throw new Error(`Answer leak in ${sec.title} Q${idx + 1}: "${t}" appears in question text`);
            }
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

    // Remove existing un-deleted copy with exact same title if re-seeding
    await client.query(
      "DELETE FROM exams WHERE title = $1 AND COALESCE(is_deleted, false) = false",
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
    console.log(`SUCCESS: Seeded "${examData.title}" with ${totalQuestionsInserted} questions! Exam ID: ${examId}`);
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
