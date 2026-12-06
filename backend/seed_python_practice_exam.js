const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5433/exam_db'
});

const WORD_BANK = ['string', '32.0', 'indented', '0', 'two', 'integer', 'three'];

const examData = {
  title: 'Practice Set: Python Practical Quiz (Up to If-Else Logic)',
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
          question_text_en: 'Which function is used to display output on the screen in Python?',
          question_text_bn: 'পাইথনে স্ক্রিনে কোনো লেখা বা আউটপুট দেখানোর জন্য কোন ফাংশনটা ব্যবহার করা হয়?',
          options: ['input()', 'print()', 'display()', 'show()'],
          correct_answer: 'print()',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'What is the output of `print(45 + 89)`?',
          question_text_bn: '`print(45 + 89)` কোডটা চালালে স্ক্রিনে কী দেখাবে?',
          options: ['45 + 89', '124', '134', 'Error'],
          correct_answer: '134',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'Find the error in this code: `print("Hello)`',
          question_text_bn: 'এই কোডটাতে কী ভুল আছে, খুঁজে বের করো: `print("Hello)`',
          options: [
            'Missing closing quote " / শেষের কোটেশন চিহ্ন " দেওয়া হয়নি',
            'Wrong operator (+ instead of -) / ভুল চিহ্ন (+ এর বদলে -)',
            'Extra bracket ) / একটা অতিরিক্ত ) ব্র্যাকেট আছে',
            'No error / কোনো ভুল নেই'
          ],
          correct_answer: 'Missing closing quote " / শেষের কোটেশন চিহ্ন " দেওয়া হয়নি',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'Which symbol is used to write a single-line comment in Python?',
          question_text_bn: 'পাইথনে এক লাইনের কমেন্ট (মন্তব্য) লেখার জন্য কোন চিহ্নটা ব্যবহার করা হয়?',
          options: ['//', '#', '/*', '--'],
          correct_answer: '#',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'What does `\\n` do inside a `print()` statement?',
          question_text_bn: '`print()` স্টেটমেন্টের ভেতরে `\\n` কী কাজ করে?',
          options: [
            'Adds a space / একটা স্পেস যোগ করে',
            'Prints the letter n / n অক্ষরটা প্রিন্ট করে',
            'Moves to a new line / পরের নতুন লাইনে নিয়ে যায়',
            'Repeats the text / লেখাটা বারবার দেখায়'
          ],
          correct_answer: 'Moves to a new line / পরের নতুন লাইনে নিয়ে যায়',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'Which line has a syntax error when taking whole-number (integer) input?',
          question_text_bn: 'পূর্ণসংখ্যা (integer) ইনপুট নেওয়ার সময় নিচের কোন লাইনটাতে ভুল আছে?',
          options: [
            'age = int(input("Enter age: "))',
            'num = input("Enter number: ")',
            'x = int("15")',
            'y = int(input("Enter num")"'
          ],
          correct_answer: 'y = int(input("Enter num")"',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'What is the result of `5 ** 2` in Python?',
          question_text_bn: 'পাইথনে `5 ** 2` এর ফলাফল কত হবে?',
          options: ['10', '25', '7', '52'],
          correct_answer: '25',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'Which operator gives the remainder after dividing one number by another?',
          question_text_bn: 'একটা সংখ্যাকে আরেকটা সংখ্যা দিয়ে ভাগ করলে যে ভাগশেষ থাকে, সেটা বের করতে কোন অপারেটর ব্যবহার করা হয়?',
          options: ['/', '//', '%', '*'],
          correct_answer: '%',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'What is the output of floor division `50 // 7` in Python?',
          question_text_bn: 'পাইথনে `50 // 7` এর মান কত হবে?',
          options: ['7.14', '7', '1', '8'],
          correct_answer: '7',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'What is wrong with `if age >= 18 print("Eligible")`?',
          question_text_bn: '`if age >= 18 print("Eligible")` — এই লাইনটাতে কী ভুল আছে?',
          options: [
            'Missing colon : after the condition / শর্তের পরে কোলন : দেওয়া হয়নি',
            'The >= symbol is invalid / >= চিহ্নটা ভুল',
            'print should be uppercase PRINT / print বড় হাতের অক্ষরে লিখতে হবে',
            'No error / কোনো ভুল নেই'
          ],
          correct_answer: 'Missing colon : after the condition / শর্তের পরে কোলন : দেওয়া হয়নি',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'Suppose `x = 15` and `y = 4`. After running `x, y = y, x`, what is the value of `x`?',
          question_text_bn: 'ধরো `x = 15` এবং `y = 4`। এখন `x, y = y, x` চালানোর পর `x`-এর মান কত হবে?',
          options: ['15', '4', '19', '0'],
          correct_answer: '4',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'Which data type is `5.2` in Python?',
          question_text_bn: 'পাইথনে `5.2` কোন ধরনের ডেটা টাইপ?',
          options: ['int', 'float', 'str', 'bool'],
          correct_answer: 'float',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'When `num = 47`, what is printed by `print(num % 2 == 0)`?',
          question_text_bn: '`num = 47` হলে `print(num % 2 == 0)` কোডটা স্ক্রিনে কী দেখাবে?',
          options: ['True', 'False', '47', '0'],
          correct_answer: 'False',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'Why does `print("Age: " + 14)` cause an error in Python?',
          question_text_bn: 'পাইথনে `print("Age: " + 14)` চালালে কেন এরর (error) আসে?',
          options: [
            'Cannot directly add (+) a string and an integer / স্ট্রিং আর সংখ্যাকে সরাসরি + দিয়ে যোগ করা যায় না',
            '"Age: " is not a valid string / "Age: " ঠিক স্ট্রিং নয়',
            '14 is too large to print / 14 প্রিন্ট করার জন্য অনেক বড়',
            'print() cannot take + / print()-এ + চিহ্ন চলে না'
          ],
          correct_answer: 'Cannot directly add (+) a string and an integer / স্ট্রিং আর সংখ্যাকে সরাসরি + দিয়ে যোগ করা যায় না',
          marks: 1
        },
        {
          question_type: 'MCQ',
          question_text_en: 'What is the output of the following Python code?\n```python\nn = -12\nif n > 0:\n    print("Positive")\nelif n == 0:\n    print("Zero")\nelse:\n    print("Negative")\n```',
          question_text_bn: 'নিচের পাইথন কোডটা চালালে আউটপুট কী আসবে?\n```python\nn = -12\nif n > 0:\n    print("Positive")\nelif n == 0:\n    print("Zero")\nelse:\n    print("Negative")\n```',
          options: ['Positive', 'Zero', 'Negative', 'Error'],
          correct_answer: 'Negative',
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
          question_text_en: 'The `input()` function always takes data from the user as a ___________ by default.',
          question_text_bn: '`input()` ফাংশন ব্যবহারকারীর কাছ থেকে নেওয়া ডেটাকে সবসময় ___________ হিসেবে ধরে নেয়।',
          options: WORD_BANK,
          correct_answer: JSON.stringify(['string']),
          marks: 1
        },
        {
          question_type: 'FITB',
          question_text_en: 'In the Celsius to Fahrenheit formula `F = (C * 9/5) + 32`, if `C = 0`, then `F` equals ___________.',
          question_text_bn: 'সেলসিয়াস থেকে ফারেনহাইট বের করার সূত্র `F = (C * 9/5) + 32`-তে যদি `C = 0` হয়, তবে `F`-এর মান ___________ হবে।',
          options: WORD_BANK,
          correct_answer: JSON.stringify(['32.0']),
          marks: 1
        },
        {
          question_type: 'FITB',
          question_text_en: 'In Python, the block of code inside an `if` or `else` statement must be properly ___________ from the left margin.',
          question_text_bn: 'পাইথনে `if` বা `else` স্টেটমেন্টের ভেতরের কোডগুলো বাম দিক থেকে একটু ___________ করে সাজিয়ে লিখতে হয়।',
          options: WORD_BANK,
          correct_answer: JSON.stringify(['indented']),
          marks: 1
        },
        {
          question_type: 'FITB',
          question_text_en: 'To check if a number is even, we test whether `num % 2 == ___________`.',
          question_text_bn: 'কোনো সংখ্যা জোড় কি না দেখতে হলে `num % 2 == ___________` মিলিয়ে দেখা হয়।',
          options: WORD_BANK,
          correct_answer: JSON.stringify(['0']),
          marks: 1
        },
        {
          question_type: 'FITB',
          question_text_en: 'To find the largest among `45, 89, 72` using logical `and`, we check if a number is greater than both of the other ___________ numbers.',
          question_text_bn: '`45, 89, 72`-এর মধ্যে সবচেয়ে বড় সংখ্যাটা খুঁজতে হলে `and` ব্যবহার করে দেখতে হয় একটা সংখ্যা বাকি ___________ সংখ্যার চেয়ে বড় কি না।',
          options: WORD_BANK,
          correct_answer: JSON.stringify(['two']),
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
          question_text_en: '`120 - 47` equals `73`.',
          question_text_bn: '`120 - 47` করলে উত্তর হয় `73`।',
          options: ['True', 'False'],
          correct_answer: 'True',
          marks: 1
        },
        {
          question_type: 'TF',
          question_text_en: '`print("Welcome")` and `Print("Welcome")` work the same way in Python.',
          question_text_bn: 'পাইথনে `print("Welcome")` আর `Print("Welcome")` দুটোই একইভাবে কাজ করে।',
          options: ['True', 'False'],
          correct_answer: 'False',
          marks: 1
        },
        {
          question_type: 'TF',
          question_text_en: 'If `age = 17`, then the condition `age >= 18` evaluates to `True`.',
          question_text_bn: 'যদি `age = 17` হয়, তবে `age >= 18` শর্তটা সত্য (`True`) হবে।',
          options: ['True', 'False'],
          correct_answer: 'False',
          marks: 1
        },
        {
          question_type: 'TF',
          question_text_en: 'The area of a rectangle with length `10` and breadth `5` is `50`.',
          question_text_bn: 'একটা আয়তক্ষেত্রের দৈর্ঘ্য `10` আর প্রস্থ `5` হলে তার ক্ষেত্রফল হবে `50`।',
          options: ['True', 'False'],
          correct_answer: 'True',
          marks: 1
        },
        {
          question_type: 'TF',
          question_text_en: 'In Python, `=` is used to assign a value to a variable, while `==` checks if two values are equal.',
          question_text_bn: 'পাইথনে ভেরিয়েবলে মান জমা রাখতে `=` এবং দুটো মান সমান কি না দেখতে `==` ব্যবহার করা হয়।',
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
  const traceQuestions = new Set(['4', '7', 'Negative']);
  for (const sec of sections) {
    sec.questions.forEach((q, idx) => {
      const en = (q.question_text_en || '').toLowerCase();
      const bn = (q.question_text_bn || '').toLowerCase();

      if (q.question_type === 'FITB') {
        const blanks = JSON.parse(q.correct_answer);
        for (const ans of blanks) {
          const escaped = String(ans).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const re = new RegExp(`(^|[^a-z0-9_])${escaped}([^a-z0-9_]|$)`, 'i');
          if (re.test(en) || re.test(bn)) {
            throw new Error(`FITB answer leak in ${sec.title} Q${idx + 1}: "${ans}" appears in question text`);
          }
        }
      } else if (q.question_type === 'MCQ') {
        const ans = String(q.correct_answer);
        if (!traceQuestions.has(ans) && ans.length <= 20 && !ans.includes('/')) {
          const needle = ans.toLowerCase();
          if (en.includes(needle) || bn.includes(needle)) {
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
