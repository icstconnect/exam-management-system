const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5433/exam_db'
});

const WORD_BANK = ['int', '100.0', 'colon', '""', '24', 'str', 'semicolon'];

const examData = {
  title: 'Practice Set 2: Python Practical Quiz (Up to If-Else Logic)',
  target_batch: 'JDX IX,X',
  batches: [
    { batch_name: 'JDX IX,X', shuffle_enabled: false },
    { batch_name: 'VIII,IX Batch - 1', shuffle_enabled: false }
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
          question_text_en: 'Which Python function is used to take input from the user?',
          question_text_bn: 'পাইথনে ইউজারের কাছ থেকে ইনপুট নিতে কোন ফাংশন ব্যবহার করা হয়?',
          options: ['print()', 'input()', 'scan()', 'read()'],
          correct_answer: 'input()',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'What will this code show on the screen?\n```python\nprice = 15\nqty = 12\nprint(price * qty)\n```',
          question_text_bn: 'এই কোডটা চালালে স্ক্রিনে কী দেখাবে?\n```python\nprice = 15\nqty = 12\nprint(price * qty)\n```',
          options: ['15 * 12', '27', '180', 'Error'],
          correct_answer: '180',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'Find the mistake in this Python code:\n```python\nprint"Hello Kids"\n```',
          question_text_bn: 'এই পাইথন কোডটাতে ভুল কোথায়, খুঁজে বের করো:\n```python\nprint"Hello Kids"\n```',
          options: [
            'Brackets () are missing / () ব্র্যাকেট দেওয়া হয়নি',
            'Wrong spelling of print / print বানান ভুল',
            'Numbers are missing / সংখ্যা দেওয়া হয়নি',
            'No mistake / কোনো ভুল নেই'
          ],
          correct_answer: 'Brackets () are missing / () ব্র্যাকেট দেওয়া হয়নি',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'Python ignores lines starting with which symbol?',
          question_text_bn: 'কোন চিহ্ন দিয়ে শুরু হওয়া লাইন পাইথন পড়ে না (ignore করে)?',
          options: ['@', '$', '#', '&'],
          correct_answer: '#',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'What is the output of this code?\n```python\nitem1 = "Pen"\nitem2 = "Book"\nprint(item1, item2, sep=" | ")\n```',
          question_text_bn: 'এই কোডটা চালালে আউটপুট কী হবে?\n```python\nitem1 = "Pen"\nitem2 = "Book"\nprint(item1, item2, sep=" | ")\n```',
          options: ['Pen Book', 'Pen | Book', 'Pen, Book', 'Error'],
          correct_answer: 'Pen | Book',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'What is wrong with this variable assignment?\n```python\n1st_name = "Riya"\n```',
          question_text_bn: 'এই ভেরিয়েবলের নামটাতে কী ভুল আছে?\n```python\n1st_name = "Riya"\n```',
          options: [
            'Cannot start a variable name with a number / ভেরিয়েবলের নাম সংখ্যা দিয়ে শুরু করা যায় না',
            '"Riya" cannot be stored / "Riya" রাখা যাবে না',
            '= sign is wrong / = চিহ্নটা ভুল',
            'No mistake / কোনো ভুল নেই'
          ],
          correct_answer: 'Cannot start a variable name with a number / ভেরিয়েবলের নাম সংখ্যা দিয়ে শুরু করা যায় না',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'What is the answer of `2 ** 3` in Python?',
          question_text_bn: 'পাইথনে `2 ** 3`-এর উত্তর কত হবে?',
          options: ['6', '5', '8', '23'],
          correct_answer: '8',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'Which operator is used to check if two values are equal?',
          question_text_bn: 'দুটো মান সমান কি না দেখতে কোন চিহ্ন ব্যবহার করা হয়?',
          options: ['=', '==', '!=', '>='],
          correct_answer: '==',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'What will this code print?\n```python\ndays = 50\nextra_days = days % 7\nprint(extra_days)\n```',
          question_text_bn: 'এই কোডটা চালালে কী প্রিন্ট হবে?\n```python\ndays = 50\nextra_days = days % 7\nprint(extra_days)\n```',
          options: ['7', '1', '0', '50'],
          correct_answer: '1',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'Find the error in this line:\n```python\nelse age < 18:\n```',
          question_text_bn: 'নিচের লাইনটাতে কী ভুল আছে, খুঁজে বের করো:\n```python\nelse age < 18:\n```',
          options: [
            'else cannot have a condition / else-এর সাথে কোনো শর্ত বা condition বসে না',
            'Colon : should not be there / শেষে : বসবে না',
            '< is not allowed / < চিহ্ন চলবে না',
            'No mistake / কোনো ভুল নেই'
          ],
          correct_answer: 'else cannot have a condition / else-এর সাথে কোনো শর্ত বা condition বসে না',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'What will this code print?\n```python\nbirth_year = 2012\nage = 2026 - birth_year\nprint(age)\n```',
          question_text_bn: 'এই কোডটা কী প্রিন্ট করবে?\n```python\nbirth_year = 2012\nage = 2026 - birth_year\nprint(age)\n```',
          options: ['2012', '2026', '14', '12'],
          correct_answer: '14',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'Which keyword is used to check a second condition after `if`?',
          question_text_bn: '`if`-এর পর আরেকটা নতুন শর্ত (condition) চেক করতে কোন শব্দটা ব্যবহার হয়?',
          options: ['elseif', 'elif', 'else if', 'next'],
          correct_answer: 'elif',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'What is the output of `print("5" + "5")`?',
          question_text_bn: '`print("5" + "5")` লিখলে স্ক্রিনে কী আউটপুট আসবে?',
          options: ['10', '55', '5 + 5', 'Error'],
          correct_answer: '55',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'Why does missing extra spaces at the start of the second line cause an error in this code?\n```python\nif 10 > 5:\nprint("Big")\n```',
          question_text_bn: 'নিচের কোডে দ্বিতীয় লাইনের শুরুতে ফাঁকা জায়গা (indentation) না দিলে কেন এরর দেখায়?\n```python\nif 10 > 5:\nprint("Big")\n```',
          options: [
            'Python uses indentation to know which code belongs inside `if` / `if`-এর ভেতরের কোড চেনার জন্য পাইথনে ইন্ডেন্টেশন দিতেই হয়',
            '10 > 5 is false / 10 > 5 কথাটা মিথ্যা',
            '> cannot be used with numbers / > চিহ্ন সংখ্যার সাথে চলে না',
            'Indentation is optional in Python / পাইথনে ফাঁকা জায়গা না দিলেও চলে'
          ],
          correct_answer: 'Python uses indentation to know which code belongs inside `if` / `if`-এর ভেতরের কোড চেনার জন্য পাইথনে ইন্ডেন্টেশন দিতেই হয়',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'What is the output of this code?\n```python\na = 10\nb = 20\nif a > 5 and b > 15:\n    print("Yes")\nelse:\n    print("No")\n```',
          question_text_bn: 'এই কোডটার আউটপুট কী হবে?\n```python\na = 10\nb = 20\nif a > 5 and b > 15:\n    print("Yes")\nelse:\n    print("No")\n```',
          options: ['Yes', 'No', '10', 'Error'],
          correct_answer: 'Yes',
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
          question_text_en: 'To convert text input into a whole number, we wrap `input()` inside ___________().',
          question_text_bn: 'টেক্সট ইনপুটকে পূর্ণসংখ্যায় বদলাতে `input()`-কে ___________()-এর ভেতরে লিখতে হয়।',
          options: WORD_BANK,
          correct_answer: JSON.stringify(['int']),
          marks: 1
        },
        {
          question_type: 'FITB',
          question_text_en: 'Look at the code below. The final printed value of `I` will be ___________.\n```python\nP = 1000\nT = 2\nR = 5\nI = (P * T * R) / 100\nprint(I)\n```',
          question_text_bn: 'নিচের কোডটা দেখো। শেষে `I`-এর মান প্রিন্ট হবে ___________।\n```python\nP = 1000\nT = 2\nR = 5\nI = (P * T * R) / 100\nprint(I)\n```',
          options: WORD_BANK,
          correct_answer: JSON.stringify(['100.0']),
          marks: 1
        },
        {
          question_type: 'FITB',
          question_text_en: 'Every `if`, `elif`, and `else` header line in Python must end with a ___________ symbol.',
          question_text_bn: 'পাইথনে প্রতিটা `if`, `elif`, আর `else` লাইনের শেষে একটা ___________ চিহ্ন দিতেই হয়।',
          options: WORD_BANK,
          correct_answer: JSON.stringify(['colon']),
          marks: 1
        },
        {
          question_type: 'FITB',
          question_text_en: 'Strings (text) in Python can be written inside single `\'\'` or double ___________ quotes.',
          question_text_bn: 'পাইথনে যেকোনো লেখা বা স্ট্রিং সিঙ্গেল `\'\'` অথবা ডাবল ___________ চিহ্নের ভেতরে লিখতে হয়।',
          options: WORD_BANK,
          correct_answer: JSON.stringify(['""']),
          marks: 1
        },
        {
          question_type: 'FITB',
          question_text_en: 'If length `L = 8` and breadth `B = 4`, then Perimeter `2 * (L + B)` equals ___________.',
          question_text_bn: 'দৈর্ঘ্য `L = 8` এবং প্রস্থ `B = 4` হলে পরিসীমা `2 * (L + B)`-এর মান ___________ হবে।',
          options: WORD_BANK,
          correct_answer: JSON.stringify(['24']),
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
          question_text_en: 'In Python, `+` can join two strings together (like `"Hi " + "Riya"`).',
          question_text_bn: 'পাইথনে `+` চিহ্ন দিয়ে দুটো লেখা বা স্ট্রিং জোড়া লাগানো যায় (যেমন `"Hi " + "Riya"`)।',
          options: ['True', 'False'],
          correct_answer: 'True',
          marks: 1
        },
        {
          question_type: 'TF',
          question_text_en: '`x = 10` and `x == 10` mean the exact same thing in Python.',
          question_text_bn: 'পাইথনে `x = 10` এবং `x == 10`-এর মানে একদম এক।',
          options: ['True', 'False'],
          correct_answer: 'False',
          marks: 1
        },
        {
          question_type: 'TF',
          question_text_en: 'The code below will print `Even`.\n```python\nnum = 16\nif num % 2 == 0:\n    print("Even")\nelse:\n    print("Odd")\n```',
          question_text_bn: 'নিচের কোডটা চালালে `Even` প্রিন্ট হবে।\n```python\nnum = 16\nif num % 2 == 0:\n    print("Even")\nelse:\n    print("Odd")\n```',
          options: ['True', 'False'],
          correct_answer: 'True',
          marks: 1
        },
        {
          question_type: 'TF',
          question_text_en: 'A comment written after `#` shows up in the final output screen.',
          question_text_bn: '`#` চিহ্নের পর লেখা কমেন্ট আউটপুট স্ক্রিনে দেখা যায়।',
          options: ['True', 'False'],
          correct_answer: 'False',
          marks: 1
        },
        {
          question_type: 'TF',
          question_text_en: 'The code below will print `True`.\n```python\nprint(10 > 20 or 5 < 8)\n```',
          question_text_bn: 'নিচের কোডটা চালালে `True` প্রিন্ট হবে।\n```python\nprint(10 > 20 or 5 < 8)\n```',
          options: ['True', 'False'],
          correct_answer: 'True',
          marks: 1
        }
      ]
    }
  ]
};

/** Audit FITB blanks and standalone MCQ keyword answers against question stems. */
function assertNoAnswerLeaks(sections) {
  const traceQuestions = new Set(['Yes']);
  for (const sec of sections) {
    sec.questions.forEach((q, idx) => {
      const en = (q.question_text_en || '').toLowerCase();
      const bn = (q.question_text_bn || '').toLowerCase();

      if (q.question_type === 'FITB') {
        const blanks = JSON.parse(q.correct_answer);
        for (const ans of blanks) {
          const raw = String(ans).toLowerCase();
          if (raw === 'colon' && (en.includes('(:)') || en.includes('colon') || bn.includes('(:)'))) {
            throw new Error(`FITB hint leak in ${sec.title} Q${idx + 1}: colon hint in stem`);
          }
          const escaped = raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const re = new RegExp(`(^|[^a-z0-9_])${escaped}([^a-z0-9_]|$)`, 'i');
          if (re.test(en) || re.test(bn)) {
            throw new Error(`FITB answer leak in ${sec.title} Q${idx + 1}: "${ans}" appears in question text`);
          }
        }
      } else if (q.question_type === 'MCQ') {
        const ans = String(q.correct_answer);
        if (!traceQuestions.has(ans) && ans.length <= 20 && !ans.includes('/')) {
          const escaped = ans.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const re = /^[a-z0-9_]+$/i.test(ans)
            ? new RegExp(`(^|[^a-z0-9_])${escaped}([^a-z0-9_]|$)`, 'i')
            : new RegExp(escaped, 'i');
          if (re.test(en) || re.test(bn)) {
            throw new Error(`MCQ answer leak in ${sec.title} Q${idx + 1}: "${ans}" appears in question text`);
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
