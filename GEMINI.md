---
description: Workspace guidelines for authoring examination questions, UI standards, batch conflict rules, and self-updating project memory in ICST Exam Management System
---

# ICST Exam Management System — Workspace Rules

## 1. Self-Updating Project Memory & Learned Skills
- Always consult [.agents/MEMORY.md](.agents/MEMORY.md) before modifying architecture, database schema, Socket.IO flows, or UI patterns.
- **Auto-Save & Update:** Whenever you introduce or change database tables, API/Socket.IO contracts, shared UI components, seed scripts, learned workflow rules, or installed skills, automatically update [.agents/MEMORY.md](.agents/MEMORY.md) (and this `GEMINI.md` file when a new standing rule is learned) in the same task without waiting to be asked.

## 2. Examination Question Authoring Rules
When creating, importing, editing, or seeding examination question sets:

1. **Never Keep Answers Inside the Question Text (No Answer Leaks):**
   - Do **not** include the correct answer, target HTML/CSS tag, CSS property name, syntax keyword, symbol example, or formula inside the question stem (`question_text_en` or `question_text_bn`).
     - *Bad:* `A student wants bold text (<b>Submit</b>). Which tag makes the text bold?` (Leaks `<b>...</b>`)
     - *Good:* `A student wants the text "Submit" on a button to look bold. Which HTML tag makes the text bold?`
     - *Bad:* `You want a soft pink background (style="background-color: lightpink;"). Which property name sets the background shade?` (Leaks `background-color`)
     - *Good:* `You want to give a paragraph a light pink background using CSS. Which CSS property name sets the background color?`
   - Do **not** include parenthetical explanations, definitions, or exact keyword hints in the question stem that directly give away the correct option.
   - For **Fill in the Blanks (FITB)**, do **not** repeat the missing answer word in the question sentence itself (e.g., use `"makes the text blue"` instead of `"changes the text color to blue"` when the blank answer is `color`).
   - Before saving or seeding any exam, **audit every question** (`MCQ`, `FITB`, `TF`, `MATCH`) in both English and Bengali against its options and `correct_answer` to verify there are zero answer leaks or giveaway hints.

2. **Simple Everyday Bengali:**
   - Write all `question_text_bn` and Bengali option text in simple, natural everyday Bengali (চলিত ভাষা) that school students can easily understand—avoid stiff, overly formal, or literal bookish translations.

## 3. Batch Assignment & Examination Control Rules
- A student batch may be assigned to multiple examinations at the same time. Only prompt the teacher if two or more examinations attempt to start/resume simultaneously for the same batch (`exam_start_conflict`).
- Keep `student_login` resolving via active/open `exam_runs` for the student's batch (`STARTED` > `PAUSED` > `CREATED`).
- Preserve the Monitor panel's separate global `End All Examinations` (`teacher_end_all_exams`) emergency control.

## 4. Production UI & UX Rules (Learned from Unslop)
- Never use native `window.alert()`, `window.confirm()`, or `window.prompt()`. Always use `useToast()`, `InlineAlert`, and `ConfirmModal` from `frontend/src/components/`.
- Provide `Breadcrumbs` on every page and sub-view.
- Follow the project's unslop design tokens: graphite neutral surfaces, 1px hairline borders, single cobalt accent (`#2563eb`), `tabular-nums` for clocks/marks/counts, no emojis in UI chrome, no purple/hue gradients, no decorative `animate-ping`/`animate-bounce`/`hover:scale`.
