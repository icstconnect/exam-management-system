# ICST Exam Management System — Project Memory

Last Updated: 2026-12-06

## 1. Architecture & Stack
- **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS v4 (`frontend/`)
  - Routes in `frontend/src/App.tsx`:
    - `/` → `Login` (`frontend/src/pages/Login.tsx`)
    - `/exam/:session_id` → `ExamWorkspace` (`frontend/src/pages/ExamWorkspace.tsx`)
    - `/teacher` → `TeacherDashboard` (`frontend/src/pages/TeacherDashboard.tsx`, master password: `ICST`)
  - Shared UI primitives (`frontend/src/components/`):
    - `ToastProvider.tsx` (`ToastProvider`, `useToast`, `InlineAlert`) — global toast queue + inline banner alerts (replaces native `alert()`).
    - `Breadcrumbs.tsx` — accessible breadcrumb trail rendered across Login, ExamWorkspace, and all TeacherDashboard tabs/sub-views.
    - `ConfirmModal.tsx` — accessible confirmation dialog (replaces native `window.confirm()`).
    - `QuestionTextRenderer.tsx` — Markdown IDE code blocks (`CodeBlock` with PrismJS VS Code Dark+ theme including `.language-markup` HTML & `.language-css` token colors), `InlineCodeChip`, `OptionTextRenderer`, `renderTextWithInlineCode`, and `$...$` math cleanup.
    - `MatchQuestionViewer.tsx` — SVG bezier Left-Right matching question interactive UI.
  - Fonts (`frontend/public/fonts/` & `frontend/src/index.css`): Local `Noto Sans Bengali` (`Regular` & `Bold`) loaded via `@font-face` for offline LAN rendering.
- **Backend:** Node.js + Express 5 + TypeScript + Socket.IO (`backend/src/index.ts`, port `3001`)
- **Database:** PostgreSQL (`exam_db`, port `5433` per `backend/.env`)

## 2. Database Tables (`backend/src/db/schema.sql` & `backend/src/index.ts`)
- `students` (`student_id` PK VARCHAR(3), `name`, `phone_no`, `class`, `batch`)
- `batches` (`batch_id` UUID PK, `name` UNIQUE, `course_class`, `session`, `description`, `status`)
- `exams` (`exam_id` UUID PK, `title`, `duration_minutes`, `target_batch`, `full_marks`, `status` IN `DRAFT|CREATED|STARTED|PAUSED|ENDED`, `is_deleted`, `deleted_at`)
- `exam_batches` (`exam_id`, `batch_name`, `shuffle_enabled`) — allows a batch to be assigned to multiple exams simultaneously.
- `exam_sections` (`section_id`, `exam_id`, `title`, `section_marks`, `section_type` IN `MCQ|FITB|TF|MATCH`)
- `questions` (`question_id`, `exam_id`, `section_id`, `question_type`, `question_text_en`, `question_text_bn`, `options_json` JSONB, `correct_answer`, `marks`)
- `exam_runs` (`run_id`, `exam_id`, `batch_name`, `exam_name`, `started_at`, `ended_at`, `seconds_left`, `fullscreen_enforced`, `status`)
- `exam_sessions` (`session_id`, `exam_id`, `student_id`, `run_id`, `status` IN `READY|LOGGED_IN|EXAMINEE|PAUSED|COMPLETED|ABSENT`, `password_provided`, `tab_violation_count`, `seconds_left`, `score`)
- `exam_session_question_order` (`session_id`, `question_id`, `display_order`)
- `student_responses` (`session_id`, `question_id`, `selected_option`, `is_correct`, `awarded_marks`)
- `download_audit_logs` (`log_id`, `student_id`, `exam_id`, `session_id`, `download_timestamp`, `ip_address`)

## 3. Critical Domain & Socket.IO Logic (`backend/src/index.ts`)
- **Multi-Exam Batch Assignment & Conflict Prompt:**
  - A batch can be assigned to multiple examinations at the same time (`exam_batches`).
  - `findConflictingActiveRuns` & `checkAndResolveBatchStartConflict` check `exam_runs` for `status IN ('STARTED', 'PAUSED')` on the same `batch_name` (excluding `exam_id`) when `teacher_start_exam` or `teacher_resume_exam` runs.
  - On conflict without `resolution`, the server emits `exam_start_conflict` to the requesting teacher socket. Teacher chooses **Cancel**, **Start/Resume Anyway** (`resolution: 'force_start'`), or **Stop Active & Start/Resume** (`resolution: 'stop_conflicting'` via `stopExamBatchRun`).
- **Global Emergency Stop (`teacher_end_all_exams`):**
  - Clears all `activeExamTimers`, deletes unstarted `CREATED` runs (along with their waiting `READY`/`LOGGED_IN` `exam_sessions` and `exam_session_question_order` rows so no `0.00 COMPLETED` noise enters Results), ends all `STARTED`/`PAUSED`/`ACTIVE` runs across all exams and batches, auto-submits active student sessions via `forceSubmitExam`, and emits `end_all_exams_result`.
- **Run Scoping & Start/Pause/Resume/End Integrity:**
  - `teacher_start_exam` preserves the initialized run's real `fullscreen_enforced` setting and `seconds_left`, passes `effectiveSecondsLeft` to `startExamTimerEngine`, and emits `exam_start_signal` only to `exam_${exam_id}_${batch_name}` and `exam_run_${run_id}` so each student receives their own shuffled question order via `workspace_ready`.
  - `teacher_pause_exam` and `teacher_resume_exam` scope `exam_sessions` status transitions to sessions tied to non-ended runs (`es.run_id IS NULL OR COALESCE(er.status, 'ACTIVE') != 'ENDED'`).
  - `teacher_end_student_exam` rejects `READY` or `COMPLETED` sessions; `TeacherDashboard` Live Monitor only renders `End Exam` for `LOGGED_IN`/`EXAMINEE`/`PAUSED` students and `Resume Exam` for `PAUSED` students.
  - `broadcastDashboardUpdate` returns `status = 'DRAFT'` (and blocks live init/start controls in Monitor) when an exam is `DRAFT` with no open run.
- **Results & Answer Sheet Scoping:**
  - `GET /api/exam-runs` excludes unstarted `CREATED` runs from historical Results.
  - `GET /api/exams/:id/results/:student_id/answers` accepts optional `?session_id=` and `?run_id=` query parameters (passed by `TeacherDashboard.openAnswerSheet`) so viewing a student's historical attempt loads that exact attempt instead of a newer retest.
  - **Results Workspace (`TeacherDashboard.tsx`):** Viewport-locked split-pane layout (`lg:h-[calc(100vh-15.25rem)]`, zero full-page desktop scroll) with left scrollable runs list + pinned pagination, auto-selected latest run, right KPI summary strip (`Completed`, `Class Average`, `Pass Rate`, `Top Score`), in-run student search/status filter/sort controls, sticky table header, and `Practical` marks / PDF / CSV exports.
- **Student Login Resolution (`student_login`):**
  - Resolves against active/open `exam_runs` for `student.batch` (`status != 'ENDED'`, exam `status != 'DRAFT'`, `is_deleted = false`), prioritizing `STARTED` > `PAUSED` > `CREATED` > `ACTIVE`, ordered by `started_at DESC NULLS LAST, created_at DESC`.
  - Default password pattern: `${firstName.toUpperCase()}@${student_id}`.
- **Question Formats:**
  - `MCQ`: `options_json` is `string[]` (clean labels without `A)` prefix because `ExamWorkspace` adds `A.`, `B.`, `C.`, `D.`), `correct_answer` matches exact option string.
  - `FITB`: `question_text_*` uses `___________` (`/{2,}/`), `options_json` is word bank `string[]`, `correct_answer` is JSON array string (e.g. `'["<html>"]'`).
  - `TF`: `options_json` is `["True", "False"]`, `correct_answer` is `"True"` or `"False"` (frontend localizes to `সত্য` / `মিথ্যা`).
  - `MATCH`: `options_json` is `{ left: [{ id, text }], right: [{ id, text }] }`, `correct_answer` is JSON map string.

## 4. Seed Scripts (`backend/`)
- `seed_dita_exam.js` — DITA with AI Half Yearly Examination
- `seed_java_exam.js` — Java Question Set
- `seed_html_css_practice_exam.js` — 25-mark bilingual HTML & CSS Practice Set (`V,VI Batch 1`), includes `assertNoAnswerLeaks` validation.
- `seed_html_css_practice_exam_set2.js` — 25-mark bilingual HTML & CSS Practice Set 2 (`V,VI Batch 1`, `V,VI,VII Batch - 2`), uses fenced `html` snippet blocks and `assertNoAnswerLeaks` validation.
- `seed_python_practice_exam.js` — 25-mark bilingual Python Practical Quiz (Up to If-Else Logic) assigned to `JDX IX,X` and `VIII,IX Batch - 1`, includes `assertNoAnswerLeaks` validation.
- `seed_python_practice_exam_set2.js` — 25-mark bilingual Python Practical Quiz Set 2 assigned to `JDX IX,X` and `VIII,IX Batch - 1`, includes `assertNoAnswerLeaks` validation and fenced `python` snippets across MCQ, FITB, and TF.

## 5. Installed Skills & Tooling
- **Unslop Skill:** `.agents/skills/unslop/SKILL.md` (and global `C:/Users/icstc/.gemini/config/skills/unslop/SKILL.md`), using root `playwright` dev dependency + Chromium (`C:\Users\icstc\AppData\Local\ms-playwright\chromium-1255`). Note: `ffmpeg` is not yet on system `PATH` for `.mp4` story export.
  - **Viewport-Locked Desktop Layout (Zero Full-Page Scroll):** All pages (`Login`, `ExamWorkspace`, and all 5 `TeacherDashboard` tabs — 3-pane `Live Monitor` (`lg:h-[calc(100vh-13.25rem)]`) with a compact, non-scrollable (`lg:overflow-hidden`) `Examination Monitor` control column + full-height internally scrollable `Student Live Monitor`, `Students`, `Batches`, `Examinations` + Question Builder, `Results`) use viewport-bounded split/pane containers (`lg:h-[calc(100vh-13.25rem)]` / `lg:h-[calc(100vh-15.25rem)]` inside `TeacherDashboard` with `lg:h-[calc(100vh-10.75rem)]` sidebar; `lg:h-[calc(100vh-10.75rem)]` on `ExamWorkspace`) with sticky headers/controls and independent internal `overflow-y-auto` scroll regions (`scrollHeight === innerHeight` on `1440×900`, `1366×650`, & `1366×600`).
- **UI Design Direction (Unslop):** Graphite neutral surfaces (`#fafafa`/`#ffffff` light, `#0f0f10`/`#141415`/`#19191b`/`#232325` dark), cobalt accent (`#2563eb`), `tabular-nums`, quiet hairline borders, sidebar + fluid workspace layout, no purple/violet gradients, no emojis in UI, no native `alert`/`confirm`.
