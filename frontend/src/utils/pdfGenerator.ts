import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

/**
 * Escapes HTML entities to prevent XSS and rendering breakages.
 */
function escapeHtml(str: string | null | undefined): string {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Strips difficulty tags like [Theoretical - Easy] from strings.
 */
export function stripDifficultyTags(input: string): string {
  if (!input) return '';
  return input.replace(/^\s*\[[^\]]+\]\s*/gi, '');
}

/**
 * Strips LaTeX math dollar delimiters ($...$)
 */
export function cleanMathDollars(input: string): string {
  if (!input) return '';
  return input
    .replace(/\$\(r_1,\s*c_1\)\$/g, '(r1, c1)')
    .replace(/\$\(r_2,\s*c_2\)\$/g, '(r2, c2)')
    .replace(/\$\(r1,\s*c1\)\$/g, '(r1, c1)')
    .replace(/\$\(r2,\s*c2\)\$/g, '(r2, c2)')
    .replace(/\$\(r,\s*c\)\$/g, '(r, c)')
    .replace(/\$([+-]?\d+)\$/g, '$1')
    .replace(/\$([^\$]+)\$/g, '$1');
}

/**
 * Cleans question text by removing difficulty tags and duplicate question numbers (e.g. "13. What is...").
 */
export function cleanQuestionText(input: string): string {
  if (!input) return '';
  let text = stripDifficultyTags(input);
  text = text.replace(/^\s*(?:Q\s*\d+[\.\)\:\-]\s*|\d+[\.\)\:\-]\s*)/i, '');
  return cleanMathDollars(text).trim();
}

/**
 * Strips duplicate option prefixes like "A) ", "A. ", "(A) ", "A - "
 */
export function stripOptionPrefix(input: string): string {
  if (!input) return '';
  const cleaned = cleanMathDollars(input);
  return cleaned.replace(/^\s*[\(\[]?[A-Da-d1-4][\.\)\:\-\]\s]\s*/, '').trim();
}

// Fixed standard A4 dimensions at 96 DPI
const PAGE_WIDTH_PX = 794;
const PAGE_HEIGHT_PX = 1123;
const PAGE_PADDING_TOP = 24;
const PAGE_PADDING_RIGHT = 36;
const PAGE_PADDING_BOTTOM = 22;
const PAGE_PADDING_LEFT = 36;
const FOOTER_HEIGHT = 16;
const FOOTER_MARGIN_TOP = 6;
const SAFETY_BUFFER = 8;

const CONTENT_WIDTH_PX = PAGE_WIDTH_PX - PAGE_PADDING_LEFT - PAGE_PADDING_RIGHT; // 722px
const USABLE_PAGE_HEIGHT = PAGE_HEIGHT_PX - PAGE_PADDING_TOP - PAGE_PADDING_BOTTOM - FOOTER_HEIGHT - FOOTER_MARGIN_TOP - SAFETY_BUFFER; // ~1047px

/**
 * Creates an A4 page container element with fixed A4 dimensions.
 */
function createPageDom(): { pageEl: HTMLElement; contentEl: HTMLElement } {
  const pageEl = document.createElement('div');
  pageEl.style.width = `${PAGE_WIDTH_PX}px`;
  pageEl.style.height = `${PAGE_HEIGHT_PX}px`;
  pageEl.style.backgroundColor = '#ffffff';
  pageEl.style.color = '#1e293b';
  pageEl.style.fontFamily = "'Noto Sans Bengali', 'Segoe UI', Arial, sans-serif";
  pageEl.style.padding = `${PAGE_PADDING_TOP}px ${PAGE_PADDING_RIGHT}px ${PAGE_PADDING_BOTTOM}px ${PAGE_PADDING_LEFT}px`;
  pageEl.style.boxSizing = 'border-box';
  pageEl.style.position = 'relative';
  pageEl.style.overflow = 'hidden';

  const contentEl = document.createElement('div');
  contentEl.style.width = `${CONTENT_WIDTH_PX}px`;
  contentEl.style.boxSizing = 'border-box';
  contentEl.style.display = 'block';
  pageEl.appendChild(contentEl);

  return { pageEl, contentEl };
}

/**
 * Creates running footer with page number
 */
function createPageFooter(pageNumber: number, totalPages: number): string {
  return `
    <div style="border-top: 1px solid #cbd5e1; padding-top: 4px; display: flex; justify-content: space-between; align-items: center; font-size: 9.5px; color: #64748b; font-weight: 600;">
      <span>Institute of Computer Science &amp; Technology Chowberia</span>
      <span style="font-weight: 700; color: #1e293b;">Page ${pageNumber} of ${totalPages}</span>
      <span>Examination Management System</span>
    </div>
  `;
}

/**
 * Core PDF compiler that renders each page element using html2canvas into jsPDF.
 */
async function compilePagesToPdf(pages: HTMLElement[], filename: string): Promise<void> {
  if (pages.length === 0) return;

  const pdf = new jsPDF('p', 'mm', 'a4');
  const pdfWidth = 210;
  const pdfHeight = 297;

  for (let i = 0; i < pages.length; i++) {
    const pageEl = pages[i];
    const canvas = await html2canvas(pageEl, {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff',
      windowWidth: PAGE_WIDTH_PX
    });

    const imgData = canvas.toDataURL('image/jpeg', 0.96);
    if (i > 0) {
      pdf.addPage();
    }
    pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight);
  }

  pdf.save(filename);
}

/**
 * Generates the Teacher Question Paper with Answer Key PDF.
 */
export async function downloadTeacherQuestionPaperPdf(data: {
  exam: {
    title: string;
    duration_minutes: number;
    full_marks: number;
    target_batch?: string;
  };
  sections: Array<{
    section_id: string;
    title: string;
    section_type: string;
    section_marks: number;
    questions: Array<{
      question_id: string;
      question_type: string;
      question_text_en: string;
      question_text_bn?: string;
      options_json?: any;
      correct_answer?: string;
      marks: number;
    }>;
  }>;
}): Promise<void> {
  // Ensure fonts are fully ready before measuring
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const filename = `${data.exam.title.replace(/\s+/g, '_')}_Question_Paper_With_Answers.pdf`;

  const stagingHost = document.createElement('div');
  stagingHost.style.position = 'fixed';
  stagingHost.style.left = '-9999px';
  stagingHost.style.top = '0';
  stagingHost.style.zIndex = '-1000';
  document.body.appendChild(stagingHost);

  try {
    const mainHeaderHtml = `
      <div style="text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 6px; margin-bottom: 8px;">
        <h1 style="font-size: 14.5px; font-weight: 900; color: #0f172a; margin: 0; text-transform: uppercase; letter-spacing: 0.5px;">
          INSTITUTE OF COMPUTER SCIENCE &amp; TECHNOLOGY CHOWBERIA
        </h1>
        <h2 style="font-size: 12px; font-weight: 800; color: #2563eb; margin: 2px 0 0 0;">
          TEACHER QUESTION PAPER WITH ANSWER KEY
        </h2>
        <p style="font-size: 10.5px; font-weight: 700; color: #475569; margin: 2px 0 0 0;">
          Examination: ${escapeHtml(data.exam.title)}
        </p>
      </div>

      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 6px 12px; margin-bottom: 8px; display: flex; justify-content: space-between; font-size: 10.5px; font-weight: 700; color: #334155;">
        <div><b>Duration:</b> ${data.exam.duration_minutes} Minutes</div>
        <div><b>Full Marks:</b> ${data.exam.full_marks}</div>
        <div><b>Batch:</b> ${escapeHtml(data.exam.target_batch || 'All Batches')}</div>
      </div>
    `;

    const subHeaderHtml = `
      <div style="border-bottom: 1.5px solid #2563eb; padding-bottom: 3px; margin-bottom: 6px; display: flex; justify-content: space-between; align-items: center; font-size: 9.5px; font-weight: 800; color: #1e293b; text-transform: uppercase;">
        <span>ICST Chowberia — Teacher Question Paper</span>
        <span style="color: #2563eb;">${escapeHtml(data.exam.title)}</span>
      </div>
    `;

    const pages: { pageEl: HTMLElement; contentEl: HTMLElement }[] = [];

    const startNewPage = (isFirst: boolean = false) => {
      const page = createPageDom();
      stagingHost.appendChild(page.pageEl);
      page.contentEl.innerHTML = isFirst ? mainHeaderHtml : subHeaderHtml;
      pages.push(page);
      return page;
    };

    let currentPage = startNewPage(true);
    let qCounter = 1;

    (data.sections || []).forEach(sec => {
      // Build Section Header element
      const secHeaderDiv = document.createElement('div');
      secHeaderDiv.innerHTML = `
        <div style="background-color: #f1f5f9; border-left: 4px solid #2563eb; padding: 4px 10px; font-size: 11px; font-weight: 800; color: #1e293b; text-transform: uppercase; border-radius: 0 5px 5px 0; margin-top: 6px; margin-bottom: 6px;">
          SECTION: ${escapeHtml(sec.title)} (${escapeHtml(sec.section_type)}) — ${sec.section_marks} Marks
        </div>
      `;

      const questions = sec.questions || [];

      questions.forEach((q, qIndex) => {
        let optionsHtml = '';
        let parsedOpts: any[] = [];
        try {
          parsedOpts = typeof q.options_json === 'string' ? JSON.parse(q.options_json) : (q.options_json || []);
        } catch (e) {
          parsedOpts = [];
        }

        if (q.question_type === 'MCQ' || q.question_type === 'TF') {
          const opts = Array.isArray(parsedOpts) ? parsedOpts : (q.question_type === 'TF' ? ['True', 'False'] : []);
          
          const isShort = opts.every((opt: any) => {
            const t = typeof opt === 'object' && opt !== null ? opt.text : opt;
            return String(t || '').length <= 42;
          });

          const optsList = opts.map((opt: any, optIdx: number) => {
            const rawText = typeof opt === 'object' && opt !== null ? opt.text : opt;
            const rawId = typeof opt === 'object' && opt !== null ? opt.id : opt;
            const cleanText = stripOptionPrefix(rawText);
            const isCorrect = q.correct_answer === rawId || q.correct_answer === rawText || q.correct_answer === cleanText;
            const label = String.fromCharCode(65 + optIdx);

            return `
              <div style="min-height: 24px; padding: 3px 8px; border-radius: 5px; font-size: 11px; line-height: 1.3; display: flex; align-items: center; justify-content: space-between; gap: 6px; box-sizing: border-box; ${
                isCorrect
                  ? 'background-color: #ecfdf5; border: 1px solid #10b981; color: #047857; font-weight: 700;'
                  : 'background-color: #f8fafc; border: 1px solid #e2e8f0; color: #334155; font-weight: 500;'
              }">
                <div style="display: flex; align-items: center; gap: 5px; flex: 1; min-width: 0;">
                  <span style="font-weight: 800; color: ${isCorrect ? '#047857' : '#64748b'}; flex-shrink: 0;">(${label})</span>
                  <span style="word-break: break-word;">${escapeHtml(cleanText)}</span>
                </div>
                ${isCorrect ? '<span style="font-size: 8.5px; font-weight: 800; background: #059669; color: #ffffff; padding: 1.5px 6px; border-radius: 3px; margin-left: 8px; flex-shrink: 0; white-space: nowrap; line-height: 1.1;">✓ CORRECT</span>' : ''}
              </div>
            `;
          }).join('');

          if (isShort && opts.length >= 2) {
            optionsHtml = `<div style="margin-top: 4px; margin-left: 16px; display: grid; grid-template-columns: 1fr 1fr; gap: 4px; align-items: stretch;">${optsList}</div>`;
          } else {
            optionsHtml = `<div style="margin-top: 4px; margin-left: 16px; display: flex; flex-direction: column; gap: 3px;">${optsList}</div>`;
          }
        } else if (q.question_type === 'FITB') {
          optionsHtml = `
            <div style="margin-top: 4px; margin-left: 16px; padding: 4px 8px; background-color: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 5px; font-size: 11px; color: #047857; font-weight: 700;">
              <b>Correct Blanks:</b> ${escapeHtml(q.correct_answer || '(None)')}
            </div>
          `;
        } else if (q.question_type === 'MATCH') {
          let matchDisplay = '(None)';
          try {
            const parsed = typeof q.correct_answer === 'string' ? JSON.parse(q.correct_answer) : q.correct_answer;
            if (parsed && typeof parsed === 'object') {
              matchDisplay = Object.entries(parsed).map(([l, r]) => `${l} → ${r}`).join('  |  ');
            }
          } catch (e) {
            matchDisplay = q.correct_answer || '(None)';
          }
          optionsHtml = `
            <div style="margin-top: 4px; margin-left: 16px; padding: 4px 8px; background-color: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 5px; font-size: 11px; color: #047857; font-weight: 700;">
              <b>Correct Matching:</b> ${escapeHtml(matchDisplay)}
            </div>
          `;
        }

        const qEnText = cleanQuestionText(q.question_text_en);
        const qBnText = q.question_text_bn ? cleanQuestionText(q.question_text_bn) : '';

        const questionDiv = document.createElement('div');
        questionDiv.innerHTML = `
          <div style="margin-bottom: 7px; padding-bottom: 5px; border-bottom: 1px dashed #e2e8f0; box-sizing: border-box;">
            <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 8px;">
              <div style="font-size: 11.5px; font-weight: 800; color: #0f172a; line-height: 1.35; flex: 1; min-width: 0;">
                <span style="color: #2563eb; margin-right: 4px; font-weight: 900;">Q${qCounter}.</span> ${escapeHtml(qEnText)}
              </div>
              <span style="font-size: 9.5px; font-weight: 700; background: #f1f5f9; color: #475569; padding: 1.5px 5px; border-radius: 3px; white-space: nowrap; flex-shrink: 0; align-self: flex-start; line-height: 1.2;">
                [ Marks: ${q.marks || 1} ]
              </span>
            </div>

            ${
              qBnText
                ? `<div style="font-size: 11px; color: #475569; margin-top: 2px; margin-left: 18px; line-height: 1.35;">(বাংলা): ${escapeHtml(qBnText)}</div>`
                : ''
            }

            ${optionsHtml}
          </div>
        `;

        if (qIndex === 0) {
          // First question of the section: Section Header must travel with Q1!
          currentPage.contentEl.appendChild(secHeaderDiv);
          currentPage.contentEl.appendChild(questionDiv);

          if (currentPage.contentEl.scrollHeight > USABLE_PAGE_HEIGHT) {
            currentPage.contentEl.removeChild(questionDiv);
            currentPage.contentEl.removeChild(secHeaderDiv);

            currentPage = startNewPage(false);
            currentPage.contentEl.appendChild(secHeaderDiv);
            currentPage.contentEl.appendChild(questionDiv);
          }
        } else {
          // Subsequent questions
          currentPage.contentEl.appendChild(questionDiv);

          if (currentPage.contentEl.scrollHeight > USABLE_PAGE_HEIGHT) {
            currentPage.contentEl.removeChild(questionDiv);

            currentPage = startNewPage(false);
            currentPage.contentEl.appendChild(questionDiv);
          }
        }

        qCounter++;
      });
    });

    // Add footers with total page count to all pages
    const totalPages = pages.length;
    pages.forEach((p, pIdx) => {
      const footerEl = document.createElement('div');
      footerEl.style.position = 'absolute';
      footerEl.style.left = `${PAGE_PADDING_LEFT}px`;
      footerEl.style.right = `${PAGE_PADDING_RIGHT}px`;
      footerEl.style.bottom = `${PAGE_PADDING_BOTTOM}px`;
      footerEl.style.boxSizing = 'border-box';
      footerEl.innerHTML = createPageFooter(pIdx + 1, totalPages);
      p.pageEl.appendChild(footerEl);
    });

    const pageElements = pages.map(p => p.pageEl);
    await compilePagesToPdf(pageElements, filename);
  } finally {
    if (document.body.contains(stagingHost)) {
      document.body.removeChild(stagingHost);
    }
  }
}

/**
 * Generates the Student Examination Copy & Submitted Answers PDF.
 */
export async function downloadStudentQuestionPaperPdf(data: {
  student: {
    name: string;
    student_id: string;
    class?: string;
    batch?: string;
    exam_title: string;
    full_marks?: number;
    duration_minutes?: number;
  };
  questions: Array<{
    question_id: string;
    section_id: string;
    section_title?: string;
    question_type: string;
    question_text_en: string;
    question_text_bn?: string;
    options_json?: any;
    student_answer?: string;
    marks: number;
  }>;
}): Promise<void> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const rollNumber = `NYSDB01400${String(data.student.student_id).padStart(3, '0')}`;
  const filename = `${data.student.name.replace(/\s+/g, '_')}_Question_Paper.pdf`;

  const stagingHost = document.createElement('div');
  stagingHost.style.position = 'fixed';
  stagingHost.style.left = '-9999px';
  stagingHost.style.top = '0';
  stagingHost.style.zIndex = '-1000';
  document.body.appendChild(stagingHost);

  try {
    const mainHeaderHtml = `
      <div style="text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 6px; margin-bottom: 8px;">
        <h1 style="font-size: 14.5px; font-weight: 900; color: #0f172a; margin: 0; text-transform: uppercase; letter-spacing: 0.5px;">
          INSTITUTE OF COMPUTER SCIENCE &amp; TECHNOLOGY CHOWBERIA
        </h1>
        <h2 style="font-size: 12px; font-weight: 800; color: #2563eb; margin: 2px 0 0 0;">
          STUDENT EXAMINATION COPY &amp; SUBMITTED ANSWERS
        </h2>
        <p style="font-size: 10.5px; font-weight: 700; color: #475569; margin: 2px 0 0 0;">
          ${escapeHtml(data.student.exam_title)}
        </p>
      </div>

      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 6px 12px; margin-bottom: 8px;">
        <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 5px; font-size: 10.5px; color: #334155;">
          <div><b>Student Name:</b> ${escapeHtml(data.student.name)}</div>
          <div><b>Exam Roll:</b> <span style="font-family: monospace; font-weight: 800;">${rollNumber}</span></div>
          <div><b>Class:</b> ${escapeHtml(data.student.class || 'N/A')}</div>
          <div><b>Batch:</b> ${escapeHtml(data.student.batch || 'Standard')}</div>
          <div><b>Full Marks:</b> ${data.student.full_marks || '100'}</div>
          <div><b>Duration:</b> ${data.student.duration_minutes || 60} Mins</div>
        </div>
      </div>
    `;

    const subHeaderHtml = `
      <div style="border-bottom: 1.5px solid #2563eb; padding-bottom: 3px; margin-bottom: 6px; display: flex; justify-content: space-between; align-items: center; font-size: 9.5px; font-weight: 800; color: #1e293b; text-transform: uppercase;">
        <span>ICST Chowberia — Student Examination Copy</span>
        <span style="color: #2563eb;">${escapeHtml(data.student.name)} (${rollNumber})</span>
      </div>
    `;

    const pages: { pageEl: HTMLElement; contentEl: HTMLElement }[] = [];

    const startNewPage = (isFirst: boolean = false) => {
      const page = createPageDom();
      stagingHost.appendChild(page.pageEl);
      page.contentEl.innerHTML = isFirst ? mainHeaderHtml : subHeaderHtml;
      pages.push(page);
      return page;
    };

    let currentPage = startNewPage(true);
    let currentSecTitle = '';

    (data.questions || []).forEach((q, idx) => {
      let secHeaderDiv: HTMLElement | null = null;
      if (q.section_title && q.section_title !== currentSecTitle) {
        currentSecTitle = q.section_title;
        secHeaderDiv = document.createElement('div');
        secHeaderDiv.innerHTML = `
          <div style="background-color: #f1f5f9; border-left: 4px solid #2563eb; padding: 4px 10px; font-size: 11px; font-weight: 800; color: #1e293b; text-transform: uppercase; border-radius: 0 5px 5px 0; margin-top: 6px; margin-bottom: 6px;">
            SECTION: ${escapeHtml(currentSecTitle)}
          </div>
        `;
      }

      let optionsHtml = '';
      let parsedOpts: any[] = [];
      try {
        parsedOpts = typeof q.options_json === 'string' ? JSON.parse(q.options_json) : (q.options_json || []);
      } catch (e) {
        parsedOpts = [];
      }

      if (q.question_type === 'MCQ' || q.question_type === 'TF') {
        const opts = Array.isArray(parsedOpts) ? parsedOpts : (q.question_type === 'TF' ? ['True', 'False'] : []);
        
        const isShort = opts.every((opt: any) => {
          const t = typeof opt === 'object' && opt !== null ? opt.text : opt;
          return String(t || '').length <= 42;
        });

        const optsList = opts.map((opt: any, optIdx: number) => {
          const rawText = typeof opt === 'object' && opt !== null ? opt.text : opt;
          const rawId = typeof opt === 'object' && opt !== null ? opt.id : opt;
          const cleanText = stripOptionPrefix(rawText);
          const isStudentChosen = q.student_answer === rawId || q.student_answer === rawText || q.student_answer === cleanText;
          const label = String.fromCharCode(65 + optIdx);

          return `
            <div style="min-height: 24px; padding: 3px 8px; border-radius: 5px; font-size: 11px; line-height: 1.3; display: flex; align-items: center; justify-content: space-between; gap: 6px; box-sizing: border-box; ${
              isStudentChosen
                ? 'background-color: #eff6ff; border: 1.5px solid #3b82f6; color: #1d4ed8; font-weight: 700;'
                : 'background-color: #f8fafc; border: 1px solid #e2e8f0; color: #334155; font-weight: 500;'
            }">
              <div style="display: flex; align-items: center; gap: 5px; flex: 1; min-width: 0;">
                <span style="font-weight: 800; color: ${isStudentChosen ? '#1d4ed8' : '#64748b'}; flex-shrink: 0;">(${label})</span>
                <span style="word-break: break-word;">${escapeHtml(cleanText)}</span>
              </div>
              ${isStudentChosen ? '<span style="font-size: 8.5px; font-weight: 800; background: #2563eb; color: #ffffff; padding: 1.5px 6px; border-radius: 3px; margin-left: 8px; flex-shrink: 0; white-space: nowrap; line-height: 1.1;">YOUR ANSWER</span>' : ''}
            </div>
          `;
        }).join('');

        if (isShort && opts.length >= 2) {
          optionsHtml = `<div style="margin-top: 4px; margin-left: 16px; display: grid; grid-template-columns: 1fr 1fr; gap: 4px; align-items: stretch;">${optsList}</div>`;
        } else {
          optionsHtml = `<div style="margin-top: 4px; margin-left: 16px; display: flex; flex-direction: column; gap: 3px;">${optsList}</div>`;
        }
      } else if (q.question_type === 'FITB') {
        optionsHtml = `
          <div style="margin-top: 4px; margin-left: 16px; padding: 4px 8px; background-color: #eff6ff; border: 1.5px solid #3b82f6; border-radius: 5px; font-size: 11px; color: #1d4ed8; font-weight: 700;">
            <b>Your Submitted Blanks:</b> ${escapeHtml(q.student_answer || '(Left Blank)')}
          </div>
        `;
      } else if (q.question_type === 'MATCH') {
        let matchDisplay = '(No match)';
        try {
          const parsed = typeof q.student_answer === 'string' ? JSON.parse(q.student_answer) : q.student_answer;
          if (parsed && typeof parsed === 'object') {
            matchDisplay = Object.entries(parsed).map(([l, r]) => `${l} → ${r}`).join('  |  ');
          }
        } catch (e) {
          matchDisplay = q.student_answer || '(No match)';
        }
        optionsHtml = `
          <div style="margin-top: 4px; margin-left: 16px; padding: 4px 8px; background-color: #eff6ff; border: 1.5px solid #3b82f6; border-radius: 5px; font-size: 11px; color: #1d4ed8; font-weight: 700;">
            <b>Your Matching Pairs:</b> ${escapeHtml(matchDisplay)}
          </div>
        `;
      }

      const qEnText = cleanQuestionText(q.question_text_en);
      const qBnText = q.question_text_bn ? cleanQuestionText(q.question_text_bn) : '';

      const questionDiv = document.createElement('div');
      questionDiv.innerHTML = `
        <div style="margin-bottom: 7px; padding-bottom: 5px; border-bottom: 1px dashed #e2e8f0; box-sizing: border-box;">
          <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 8px;">
            <div style="font-size: 11.5px; font-weight: 800; color: #0f172a; line-height: 1.35; flex: 1; min-width: 0;">
              <span style="color: #2563eb; margin-right: 4px; font-weight: 900;">${idx + 1}.</span> ${escapeHtml(qEnText)}
            </div>
            <span style="font-size: 9.5px; font-weight: 700; background: #f1f5f9; color: #475569; padding: 1.5px 5px; border-radius: 3px; white-space: nowrap; flex-shrink: 0; align-self: flex-start; line-height: 1.2;">
              [ Marks: ${q.marks || 1} ]
            </span>
          </div>

          ${
            qBnText
              ? `<div style="font-size: 11px; color: #475569; margin-top: 2px; margin-left: 18px; line-height: 1.35;">(বাংলা): ${escapeHtml(qBnText)}</div>`
              : ''
          }

          ${optionsHtml}
        </div>
      `;

      if (secHeaderDiv) {
        currentPage.contentEl.appendChild(secHeaderDiv);
        currentPage.contentEl.appendChild(questionDiv);

        if (currentPage.contentEl.scrollHeight > USABLE_PAGE_HEIGHT) {
          currentPage.contentEl.removeChild(questionDiv);
          currentPage.contentEl.removeChild(secHeaderDiv);

          currentPage = startNewPage(false);
          currentPage.contentEl.appendChild(secHeaderDiv);
          currentPage.contentEl.appendChild(questionDiv);
        }
      } else {
        currentPage.contentEl.appendChild(questionDiv);

        if (currentPage.contentEl.scrollHeight > USABLE_PAGE_HEIGHT) {
          currentPage.contentEl.removeChild(questionDiv);

          currentPage = startNewPage(false);
          currentPage.contentEl.appendChild(questionDiv);
        }
      }
    });

    const totalPages = pages.length;
    pages.forEach((p, pIdx) => {
      const footerEl = document.createElement('div');
      footerEl.style.position = 'absolute';
      footerEl.style.left = `${PAGE_PADDING_LEFT}px`;
      footerEl.style.right = `${PAGE_PADDING_RIGHT}px`;
      footerEl.style.bottom = `${PAGE_PADDING_BOTTOM}px`;
      footerEl.style.boxSizing = 'border-box';
      footerEl.innerHTML = createPageFooter(pIdx + 1, totalPages);
      p.pageEl.appendChild(footerEl);
    });

    const pageElements = pages.map(p => p.pageEl);
    await compilePagesToPdf(pageElements, filename);
  } finally {
    if (document.body.contains(stagingHost)) {
      document.body.removeChild(stagingHost);
    }
  }
}

/**
 * Generates an Official Examination Attempt Scorecard PDF report with all individual student scores.
 */
export async function downloadExamScorecardPdf(data: {
  run_name: string;
  exam_title: string;
  full_marks: number;
  created_at: string;
  practical?: {
    full_marks: number;
    student_marks: { [student_id: string]: number };
  };
  students: Array<{
    student_id: string;
    name: string;
    batch?: string;
    score: number;
    full_marks: number;
    status: string;
    tab_violation_count?: number;
  }>;
}): Promise<void> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const hasPractical = Boolean(data.practical && data.practical.full_marks > 0);
  const practicalFullMarks = hasPractical ? data.practical!.full_marks : 0;
  const grandFullMarks = data.full_marks + practicalFullMarks;

  const filename = `${data.run_name.replace(/\s+/g, '_')}_Scorecard_Report.pdf`;

  const stagingHost = document.createElement('div');
  stagingHost.style.position = 'fixed';
  stagingHost.style.left = '-9999px';
  stagingHost.style.top = '0';
  stagingHost.style.zIndex = '-1000';
  document.body.appendChild(stagingHost);

  try {
    const students = data.students || [];
    const completedCount = students.filter(s => s.status === 'COMPLETED').length;
    
    // Calculate student total scores
    const studentTotalScores = students.map(s => {
      const theory = Number(s.score) || 0;
      const prac = hasPractical ? (Number(data.practical?.student_marks?.[s.student_id]) || 0) : 0;
      return {
        ...s,
        theory,
        prac,
        total: theory + prac
      };
    });

    const avgScore = studentTotalScores.length > 0
      ? (studentTotalScores.reduce((acc, s) => acc + s.total, 0) / studentTotalScores.length).toFixed(2)
      : '0.00';
    const highestScore = studentTotalScores.length > 0
      ? Math.max(...studentTotalScores.map(s => s.total))
      : 0;

    const mainHeaderHtml = `
      <div style="text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 6px; margin-bottom: 8px;">
        <h1 style="font-size: 14.5px; font-weight: 900; color: #0f172a; margin: 0; text-transform: uppercase; letter-spacing: 0.5px;">
          INSTITUTE OF COMPUTER SCIENCE &amp; TECHNOLOGY CHOWBERIA
        </h1>
        <h2 style="font-size: 12px; font-weight: 800; color: #4338ca; margin: 2px 0 0 0;">
          EXAMINATION ATTEMPT SCORECARD REPORT ${hasPractical ? '(THEORY + PRACTICAL)' : ''}
        </h2>
        <p style="font-size: 11px; font-weight: 700; color: #1e293b; margin: 2px 0 0 0;">
          ${escapeHtml(data.run_name)}
        </p>
      </div>

      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 6px 12px; margin-bottom: 8px; font-size: 10px; color: #334155;">
        <div style="display: grid; grid-template-columns: ${hasPractical ? '1.5fr 1fr 1fr 1fr 1fr' : '2fr 1fr 1fr 1fr'}; gap: 4px; font-weight: 700;">
          <div><b>Exam:</b> ${escapeHtml(data.exam_title)}</div>
          ${hasPractical ? `<div><b>Theory FM:</b> ${data.full_marks}</div><div><b>Practical FM:</b> ${practicalFullMarks}</div><div><b>Grand Total FM:</b> ${grandFullMarks}</div>` : `<div><b>Full Marks:</b> ${data.full_marks}</div>`}
          <div><b>Candidates:</b> ${students.length} (${completedCount} submitted)</div>
          <div><b>Date:</b> ${new Date(data.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
        </div>
        <div style="display: flex; gap: 16px; margin-top: 4px; padding-top: 3px; border-top: 1px dashed #cbd5e1; font-weight: 700; color: #1e293b;">
          <span><b>Batch Highest:</b> <span style="color: #059669;">${highestScore} / ${grandFullMarks}</span></span>
          <span><b>Batch Average:</b> <span style="color: #2563eb;">${avgScore} / ${grandFullMarks}</span></span>
        </div>
      </div>
    `;

    const subHeaderHtml = `
      <div style="border-bottom: 1.5px solid #4338ca; padding-bottom: 3px; margin-bottom: 6px; display: flex; justify-content: space-between; align-items: center; font-size: 9.5px; font-weight: 800; color: #1e293b; text-transform: uppercase;">
        <span>ICST Chowberia — Scorecard Report ${hasPractical ? '(Theory + Practical)' : ''}</span>
        <span style="color: #4338ca;">${escapeHtml(data.run_name)}</span>
      </div>
    `;

    const tableHeaderHtml = hasPractical ? `
      <div style="display: grid; grid-template-columns: 28px 70px 1fr 90px 55px 55px 75px 45px 65px; background-color: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 4px 4px 0 0; padding: 5px 6px; font-size: 9px; font-weight: 800; color: #1e293b; text-transform: uppercase; margin-top: 4px;">
        <div>SL</div>
        <div>Roll ID</div>
        <div>Student Name</div>
        <div>Batch</div>
        <div style="text-align: right;">Theory</div>
        <div style="text-align: right;">Practical</div>
        <div style="text-align: right;">Grand Total</div>
        <div style="text-align: right;">%</div>
        <div style="text-align: center;">Status</div>
      </div>
    ` : `
      <div style="display: grid; grid-template-columns: 32px 75px 1fr 110px 75px 45px 75px 55px; background-color: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 4px 4px 0 0; padding: 5px 6px; font-size: 9.5px; font-weight: 800; color: #1e293b; text-transform: uppercase; margin-top: 4px;">
        <div>SL</div>
        <div>Roll ID</div>
        <div>Student Name</div>
        <div>Batch</div>
        <div style="text-align: right;">Score</div>
        <div style="text-align: right;">%</div>
        <div style="text-align: center;">Status</div>
        <div style="text-align: center;">Violations</div>
      </div>
    `;

    const pages: { pageEl: HTMLElement; contentEl: HTMLElement }[] = [];

    const startNewPage = (isFirst: boolean = false) => {
      const page = createPageDom();
      stagingHost.appendChild(page.pageEl);
      page.contentEl.innerHTML = (isFirst ? mainHeaderHtml : subHeaderHtml) + tableHeaderHtml;
      pages.push(page);
      return page;
    };

    let currentPage = startNewPage(true);

    studentTotalScores.forEach((s, idx) => {
      const rollNumber = `NYSDB01400${String(s.student_id).padStart(3, '0')}`;
      const percentage = grandFullMarks > 0 ? ((s.total / grandFullMarks) * 100).toFixed(1) : '0';
      const isCompleted = s.status === 'COMPLETED';

      const rowDiv = document.createElement('div');

      if (hasPractical) {
        rowDiv.innerHTML = `
          <div style="display: grid; grid-template-columns: 28px 70px 1fr 90px 55px 55px 75px 45px 65px; padding: 4.5px 6px; font-size: 9px; border-bottom: 1px solid #e2e8f0; align-items: center; background-color: ${idx % 2 === 0 ? '#ffffff' : '#f8fafc'}; box-sizing: border-box;">
            <div style="font-weight: 700; color: #64748b;">${idx + 1}</div>
            <div style="font-family: monospace; font-weight: 800; color: #0f172a;">${rollNumber}</div>
            <div style="font-weight: 700; color: #0f172a; word-break: break-word;">${escapeHtml(s.name)}</div>
            <div style="color: #475569; font-size: 8.5px; word-break: break-word;">${escapeHtml(s.batch || 'Standard')}</div>
            <div style="text-align: right; font-weight: 700; color: #334155;">
              ${Number(s.theory).toFixed(1)}
            </div>
            <div style="text-align: right; font-weight: 700; color: #7c3aed;">
              ${Number(s.prac).toFixed(1)}
            </div>
            <div style="text-align: right; font-weight: 800; color: #2563eb;">
              ${Number(s.total).toFixed(1)} / ${grandFullMarks}
            </div>
            <div style="text-align: right; font-weight: 700; color: ${parseFloat(percentage) >= 40 ? '#059669' : '#dc2626'};">
              ${percentage}%
            </div>
            <div style="text-align: center;">
              <span style="font-size: 7.5px; font-weight: 800; text-transform: uppercase; padding: 1px 4px; border-radius: 3px; ${
                isCompleted
                  ? 'background-color: #ecfdf5; color: #059669; border: 1px solid #a7f3d0;'
                  : 'background-color: #f1f5f9; color: #475569; border: 1px solid #cbd5e1;'
              }">
                ${escapeHtml(s.status)}
              </span>
            </div>
          </div>
        `;
      } else {
        rowDiv.innerHTML = `
          <div style="display: grid; grid-template-columns: 32px 75px 1fr 110px 75px 45px 75px 55px; padding: 4.5px 6px; font-size: 9.5px; border-bottom: 1px solid #e2e8f0; align-items: center; background-color: ${idx % 2 === 0 ? '#ffffff' : '#f8fafc'}; box-sizing: border-box;">
            <div style="font-weight: 700; color: #64748b;">${idx + 1}</div>
            <div style="font-family: monospace; font-weight: 800; color: #0f172a;">${rollNumber}</div>
            <div style="font-weight: 700; color: #0f172a; word-break: break-word;">${escapeHtml(s.name)}</div>
            <div style="color: #475569; font-size: 9px; word-break: break-word;">${escapeHtml(s.batch || 'Standard')}</div>
            <div style="text-align: right; font-weight: 800; color: ${isCompleted ? '#2563eb' : '#64748b'};">
              ${(Number(s.score) || 0).toFixed(2)} / ${data.full_marks}
            </div>
            <div style="text-align: right; font-weight: 700; color: ${parseFloat(percentage) >= 40 ? '#059669' : '#dc2626'};">
              ${percentage}%
            </div>
            <div style="text-align: center;">
              <span style="font-size: 8px; font-weight: 800; text-transform: uppercase; padding: 1.5px 5px; border-radius: 3px; ${
                isCompleted
                  ? 'background-color: #ecfdf5; color: #059669; border: 1px solid #a7f3d0;'
                  : 'background-color: #f1f5f9; color: #475569; border: 1px solid #cbd5e1;'
              }">
                ${escapeHtml(s.status)}
              </span>
            </div>
            <div style="text-align: center; font-weight: 700; color: ${s.tab_violation_count ? '#dc2626' : '#64748b'};">
              ${s.tab_violation_count || 0}
            </div>
          </div>
        `;
      }

      currentPage.contentEl.appendChild(rowDiv);

      if (currentPage.contentEl.scrollHeight > USABLE_PAGE_HEIGHT) {
        currentPage.contentEl.removeChild(rowDiv);
        currentPage = startNewPage(false);
        currentPage.contentEl.appendChild(rowDiv);
      }
    });

    const totalPages = pages.length;
    pages.forEach((p, pIdx) => {
      const footerEl = document.createElement('div');
      footerEl.style.position = 'absolute';
      footerEl.style.left = `${PAGE_PADDING_LEFT}px`;
      footerEl.style.right = `${PAGE_PADDING_RIGHT}px`;
      footerEl.style.bottom = `${PAGE_PADDING_BOTTOM}px`;
      footerEl.style.boxSizing = 'border-box';
      footerEl.innerHTML = createPageFooter(pIdx + 1, totalPages);
      p.pageEl.appendChild(footerEl);
    });

    const pageElements = pages.map(p => p.pageEl);
    await compilePagesToPdf(pageElements, filename);
  } finally {
    if (document.body.contains(stagingHost)) {
      document.body.removeChild(stagingHost);
    }
  }
}


