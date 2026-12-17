import { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { socket, API_BASE } from '../App';
import { Languages, AlertTriangle, Clock, CheckCircle2, ChevronRight, X, Download, BookOpen, User, HelpCircle, Check, Award, Code2 } from 'lucide-react';
import { downloadStudentQuestionPaperPdf } from '../utils/pdfGenerator';
import { MatchQuestionViewer } from '../components/MatchQuestionViewer';
import QuestionTextRenderer, { OptionTextRenderer, renderTextWithInlineCode, parseMarkdownBlocks, normalizeLanguage, highlightCodeSegment } from '../components/QuestionTextRenderer';
import Breadcrumbs from '../components/Breadcrumbs';
import { InlineAlert, useToast } from '../components/ToastProvider';

interface Section {
  section_id: string;
  title: string;
  section_type: 'MCQ' | 'FITB' | 'TF' | 'MATCH';
  section_marks: number;
}

interface Question {
  question_id: string;
  section_id: string;
  question_type: 'MCQ' | 'FITB' | 'TF' | 'MATCH';
  question_text_en: string;
  question_text_bn: string;
  options_json: string[];
  marks?: number;
}

interface WaitingInfo {
  student_id: string;
  exam_roll: string;
  name: string;
  batch: string;
  class: string;
  exam_title: string;
  duration_minutes: number;
  full_marks: number;
  total_questions: number;
  total_sections: number;
  sections: Array<{
    section_id: string;
    title: string;
    section_type: string;
    section_marks: number;
    total_section_marks?: number;
    min_marks?: number;
    max_marks?: number;
    question_count: number;
    avg_marks_per_question?: number;
  }>;
}

export default function ExamWorkspace() {
  const { session_id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  
  const [status, setStatus] = useState<'LOADING' | 'WAITING' | 'STARTED' | 'PAUSED' | 'COMPLETED' | 'ERROR'>('LOADING');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [lang, setLang] = useState<'en' | 'bn'>('en');
  const [waitingInfo, setWaitingInfo] = useState<WaitingInfo | null>(null);
  const [fullscreenEnforced, setFullscreenEnforced] = useState<boolean>(true);
  const [showFullscreenPrompt, setShowFullscreenPrompt] = useState<boolean>(false);

  useEffect(() => {
    document.title = "Examination Portal - ICST";
  }, []);

  const enterFullscreen = () => {
    try {
      if (!document.fullscreenElement) {
        const docEl = document.documentElement as any;
        const requestMethod = docEl.requestFullscreen || docEl.webkitRequestFullscreen || docEl.mozRequestFullScreen || docEl.msRequestFullscreen;
        if (requestMethod) {
          requestMethod.call(docEl).then(() => {
            setShowFullscreenPrompt(false);
          }).catch((err: any) => {
            console.warn('Fullscreen automatic request prevented by browser gesture policy:', err);
            setShowFullscreenPrompt(true);
          });
        } else {
          setShowFullscreenPrompt(false);
        }
      } else {
        setShowFullscreenPrompt(false);
      }
    } catch(e) {
      console.warn('Fullscreen error:', e);
      setShowFullscreenPrompt(true);
    }
  };

  const exitFullscreen = () => {
    try {
      if (document.fullscreenElement) {
        const doc = document as any;
        const exitMethod = doc.exitFullscreen || doc.webkitExitFullscreen || doc.mozCancelFullScreen || doc.msExitFullscreen;
        if (exitMethod) {
          exitMethod.call(doc).catch(() => {});
        }
      }
    } catch(e) {}
    setShowFullscreenPrompt(false);
  };
  
  const [sections, setSections] = useState<Section[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  
  // Normal answers (MCQ/TF) + JSON strings for FITB/MATCH
  const [answers, setAnswers] = useState<Record<string, string>>({});
  
  // Interactive FITB mapping: qId -> blankIdx -> option
  const [fitbAnswers, setFitbAnswers] = useState<Record<string, Record<number, string>>>({});
  const [shuffledBanks, setShuffledBanks] = useState<Record<string, string[]>>({});
  const [activeBlank, setActiveBlank] = useState<{ qId: string; bIdx: number } | null>(null);

  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  // Fetch waiting screen dynamic info
  useEffect(() => {
    if (!session_id) return;
    fetch(`${API_BASE}/api/student-sessions/${session_id}/waiting-info`)
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data) setWaitingInfo(data);
      })
      .catch(console.error);
  }, [session_id]);

  const fullscreenEnforcedRef = useRef(fullscreenEnforced);
  fullscreenEnforcedRef.current = fullscreenEnforced;
  const statusRef = useRef(status);
  statusRef.current = status;

  // Poll workspace_ready while in WAITING state to guarantee immediate transition when exam starts
  useEffect(() => {
    if (status !== 'WAITING' || !session_id) return;
    const interval = setInterval(() => {
      socket.emit('workspace_ready', { session_id });
    }, 2000);
    return () => clearInterval(interval);
  }, [status, session_id]);

  useEffect(() => {
    if (!session_id) {
      navigate('/');
      return;
    }

    socket.emit('workspace_ready', { session_id });

    socket.on('exam_waiting', () => {
      setStatus('WAITING');
      exitFullscreen();
    });

    socket.on('session_error', (data: { message: string }) => {
      setErrorMessage(data.message || 'Session error');
      setStatus('ERROR');
      exitFullscreen();
    });

    const handleExamStarted = (data: { questions: Question[], sections: Section[], seconds_left: number, previous_answers: Record<string, string>, fullscreen_enforced?: boolean }) => {
      let fetchedQuestions = data.questions || [];
      let fetchedSections = data.sections || [];
      
      const sectionIds = new Set(fetchedSections.map(s => s.section_id));
      
      // Auto-generate synthetic sections for unmapped questions
      const unmapped = fetchedQuestions.filter(q => !q.section_id || !sectionIds.has(q.section_id));
      if (unmapped.length > 0) {
         const unmappedMCQ = unmapped.filter(q => q.question_type !== 'FITB');
         const unmappedFITB = unmapped.filter(q => q.question_type === 'FITB');
         
         if (unmappedMCQ.length > 0) {
            fetchedSections.push({
               section_id: 'default_mcq',
               title: 'General Questions',
               section_type: 'MCQ',
               section_marks: 0
            });
         }
         
         if (unmappedFITB.length > 0) {
            fetchedSections.push({
               section_id: 'default_fitb',
               title: 'Fill in the Blanks',
               section_type: 'FITB',
               section_marks: 0
            });
         }
         
         fetchedQuestions = fetchedQuestions.map(q => {
            if (!q.section_id || !sectionIds.has(q.section_id)) {
               return {
                  ...q,
                  section_id: q.question_type === 'FITB' ? 'default_fitb' : 'default_mcq'
               };
            }
            return q;
         });
      }

      setQuestions(fetchedQuestions);
      setSections(fetchedSections);
      setSecondsLeft(data.seconds_left);
      
      const isEnforced = data.fullscreen_enforced !== undefined ? !!data.fullscreen_enforced : true;
      setFullscreenEnforced(isEnforced);

      const parsedFitb: Record<string, Record<number, string>> = {};
      const newAnswers = data.previous_answers || {};
      
      fetchedQuestions.forEach(q => {
        if (q.question_type === 'FITB' && newAnswers[q.question_id]) {
          try {
            const arr = JSON.parse(newAnswers[q.question_id]);
            parsedFitb[q.question_id] = {};
            arr.forEach((ans: string, idx: number) => {
              if (ans) parsedFitb[q.question_id][idx] = ans;
            });
          } catch(e) {}
        }
      });
      
      setFitbAnswers(parsedFitb);
      setAnswers(newAnswers);
      setStatus('STARTED');

      if (isEnforced) {
        if (!document.fullscreenElement) {
          setShowFullscreenPrompt(true);
        }
      }
    };

    socket.on('exam_started', handleExamStarted);
    socket.on('exam_start_signal', () => {
      socket.emit('workspace_ready', { session_id });
    });

    socket.on('exam_paused', () => setStatus('PAUSED'));
    socket.on('exam_resumed', () => {
      if (statusRef.current === 'WAITING' || statusRef.current === 'LOADING') {
        socket.emit('workspace_ready', { session_id });
      } else {
        setStatus('STARTED');
        if (fullscreenEnforcedRef.current && !document.fullscreenElement) {
          setShowFullscreenPrompt(true);
        }
      }
    });
    socket.on('exam_completed', () => {
      setStatus('COMPLETED');
      exitFullscreen();
    });
    socket.on('exam_ended', () => {
      setStatus('COMPLETED');
      exitFullscreen();
    });
    socket.on('fullscreen_policy_updated', (data: { fullscreen_enforced: boolean }) => {
      const enforced = !!data.fullscreen_enforced;
      setFullscreenEnforced(enforced);
      if (enforced && statusRef.current === 'STARTED') {
        if (!document.fullscreenElement) {
          setShowFullscreenPrompt(true);
        }
      } else if (!enforced) {
        setShowFullscreenPrompt(false);
      }
    });
    socket.on('time_tick', (data: { seconds_left: number }) => {
      if (typeof data.seconds_left === 'number') {
        const remaining = Math.max(0, data.seconds_left);
        setSecondsLeft(remaining);
        if (remaining === 0) {
          handleStudentFinalSubmit();
        }
      }
    });

    return () => {
      socket.off('exam_waiting');
      socket.off('exam_started', handleExamStarted);
      socket.off('exam_start_signal');
      socket.off('exam_paused');
      socket.off('exam_resumed');
      socket.off('exam_completed');
      socket.off('exam_ended');
      socket.off('fullscreen_policy_updated');
      socket.off('session_error');
      socket.off('time_tick');
    };
  }, [session_id, navigate]);

  // Fullscreen exit detection & auto-restoration
  useEffect(() => {
    if (status !== 'STARTED') {
      if (status === 'COMPLETED' || status === 'WAITING' || status === 'ERROR') {
        exitFullscreen();
      }
      return;
    }

    if (!fullscreenEnforced) {
      setShowFullscreenPrompt(false);
      return;
    }

    if (!document.fullscreenElement) {
      setShowFullscreenPrompt(true);
    }

    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        if (status === 'STARTED' && fullscreenEnforced) {
          setShowFullscreenPrompt(true);
        }
      } else {
        setShowFullscreenPrompt(false);
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('mozfullscreenchange', handleFullscreenChange);
    document.addEventListener('MSFullscreenChange', handleFullscreenChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('mozfullscreenchange', handleFullscreenChange);
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange);
    };
  }, [status, fullscreenEnforced]);

  // Build answer banks for FITB sections
  useEffect(() => {
    if (sections.length > 0 && questions.length > 0 && Object.keys(shuffledBanks).length === 0) {
      const banks: Record<string, string[]> = {};
      sections.filter(s => s.section_type === 'FITB').forEach(sec => {
        const secQs = questions.filter(q => q.section_id === sec.section_id);
        let allOpts: string[] = [];
        secQs.forEach(q => allOpts = allOpts.concat(q.options_json || []));
        const uniqueOpts = Array.from(new Set(allOpts));
        
        for (let i = uniqueOpts.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [uniqueOpts[i], uniqueOpts[j]] = [uniqueOpts[j], uniqueOpts[i]];
        }
        banks[sec.section_id] = uniqueOpts;
      });
      setShuffledBanks(banks);
    }
  }, [sections, questions]);

  useEffect(() => {
    if (status !== 'STARTED') return;

    const handleVisibilityChange = () => {
      if (document.hidden && status === 'STARTED') {
        socket.emit('tab_violation', { session_id });
        setStatus('PAUSED');
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [status, session_id]);

  const questionsBySection = useMemo(() => {
    const grouped: Record<string, Question[]> = {};
    sections.forEach(s => grouped[s.section_id] = []);
    questions.forEach(q => {
      if (grouped[q.section_id]) grouped[q.section_id].push(q);
    });
    return grouped;
  }, [questions, sections]);

  const currentQuestion = questions[currentQuestionIndex];
  const currentSection = useMemo(() => {
    if (!currentQuestion) return null;
    return sections.find(s => s.section_id === currentQuestion.section_id) || null;
  }, [currentQuestion, sections]);

  useEffect(() => {
    setActiveBlank(null);
  }, [currentQuestionIndex]);

  const handleAnswerSelect = (question_id: string, option: string) => {
    setAnswers(prev => ({ ...prev, [question_id]: option }));
    socket.emit('submit_answer', { session_id, question_id, selected_option: option });
  };

  const getFitbOptionText = (optionId: string | null | undefined) => {
    if (!optionId) return '';
    for (const xq of questions) {
      let options: any = [];
      try {
        options = typeof xq.options_json === 'string' ? JSON.parse(xq.options_json) : xq.options_json;
      } catch (e) {
        options = xq.options_json;
      }
      if (Array.isArray(options)) {
        const found = options.find((opt: any) => opt && (opt.id === optionId || opt.text === optionId));
        if (found) return found.text;
      }
    }
    return optionId;
  };

  const getOptionUsage = (optionId: string) => {
    if (!currentSection) return null;
    const secQs = questionsBySection[currentSection.section_id] || [];
    for (const q of secQs) {
      const qId = q.question_id;
      const mapping = fitbAnswers[qId] || {};
      for (const [bIdxStr, assignedOpt] of Object.entries(mapping)) {
        if (assignedOpt === optionId) {
          const qIndex = questions.findIndex(xq => xq.question_id === qId);
          return { qId, bIdx: parseInt(bIdxStr), qIndex };
        }
      }
    }
    return null;
  };

  const clearBlank = (qId: string, bIdx: number) => {
    const newFitb = { ...fitbAnswers };
    newFitb[qId] = { ...newFitb[qId] };
    delete newFitb[qId][bIdx];
    setFitbAnswers(newFitb);

    const newAnswers = { ...answers };
    const q = questions.find(x => x.question_id === qId);
    if (q) {
      const partsEn = getLocalizedText(q.question_text_en, q.question_text_bn, lang).split(/_{2,}/);
      const numBlanks = partsEn.length - 1;
      const arr = [];
      for (let i = 0; i < numBlanks; i++) {
        arr.push(newFitb[qId]?.[i] || '');
      }
      const jsonStr = JSON.stringify(arr);
      newAnswers[qId] = jsonStr;
      socket.emit('submit_answer', { session_id, question_id: qId, selected_option: jsonStr });
    }
    setAnswers(newAnswers);
  };

  const handleBankOptionClick = (option: string) => {
    if (!activeBlank) return;
    const usage = getOptionUsage(option);
    
    const newFitb = { ...fitbAnswers };
    const { qId, bIdx } = activeBlank;
    
    if (usage) {
      newFitb[usage.qId] = { ...newFitb[usage.qId] };
      delete newFitb[usage.qId][usage.bIdx];
    }
    
    newFitb[qId] = { ...newFitb[qId], [bIdx]: option };
    setFitbAnswers(newFitb);
    
    const updatedQs = new Set([qId]);
    if (usage) updatedQs.add(usage.qId);
    
    const newAnswers = { ...answers };
    updatedQs.forEach(id => {
      const q = questions.find(x => x.question_id === id);
      if (q) {
        const partsEn = getLocalizedText(q.question_text_en, q.question_text_bn, lang).split(/_{2,}/);
        const numBlanks = partsEn.length - 1;
        const arr = [];
        for (let i = 0; i < numBlanks; i++) {
          arr.push(newFitb[id]?.[i] || '');
        }
        const jsonStr = JSON.stringify(arr);
        newAnswers[id] = jsonStr;
        socket.emit('submit_answer', { session_id, question_id: id, selected_option: jsonStr });
      }
    });
    setAnswers(newAnswers);
    setActiveBlank(null);
  };

  const renderFitbQuestion = (q: Question) => {
    const text = getLocalizedText(q.question_text_en, q.question_text_bn, lang);
    const blocks = parseMarkdownBlocks(text);
    let runningBlankIdx = 0;

    const renderBlankButton = (blankIdx: number, inCodeBlock = false) => {
      const assignedOpt = fitbAnswers[q.question_id]?.[blankIdx];
      const isActive = activeBlank?.qId === q.question_id && activeBlank?.bIdx === blankIdx;

      return (
        <span key={`blank-${blankIdx}`} className={`relative inline-block mx-1.5 ${inCodeBlock ? 'align-middle my-0.5' : 'translate-y-1.5'}`}>
          <button
            type="button"
            onClick={() => setActiveBlank({ qId: q.question_id, bIdx: blankIdx })}
            className={`${inCodeBlock ? 'min-w-[110px] px-2.5 py-0.5 text-sm' : 'min-w-[140px] px-4 py-1.5 pb-2 text-lg'} border-b-4 rounded-t-lg transition-colors text-center font-bold ${
              isActive
                ? 'border-blue-500 bg-blue-600 text-white ring-2 ring-blue-400'
                : assignedOpt
                  ? 'border-blue-400 dark:border-blue-500 bg-blue-50 dark:bg-blue-950/60 text-blue-900 dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-900/60'
                  : inCodeBlock
                    ? 'border-neutral-500 bg-[#2d2d30] text-neutral-300 hover:bg-[#3e3e42] border-dashed'
                    : 'border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-[#232325] text-neutral-500 dark:text-[#85858b] hover:bg-neutral-200 dark:hover:bg-[#2c2c2f] border-dashed'
            }`}
          >
            {assignedOpt ? getFitbOptionText(assignedOpt) : 'Click to select'}
          </button>
          {assignedOpt && isActive && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                clearBlank(q.question_id, blankIdx);
              }}
              className="absolute -top-2.5 -right-2 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs hover:bg-red-600 ring-2 ring-white"
            >
              <X size={12} />
            </button>
          )}
        </span>
      );
    };

    return (
      <div className="space-y-4 mb-6 mt-2">
        {blocks.map((block, bIdx) => {
          if (block.type === 'code') {
            const normLang = normalizeLanguage(block.language);
            const displayLang = (block.language || 'code').toUpperCase();
            const codeLines = block.content.split('\n');

            return (
              <div key={bIdx} className="rounded-xl overflow-hidden border border-neutral-800 bg-[#1e1e1e] font-mono text-sm leading-relaxed">
                <div className="flex items-center justify-between px-4 py-2 bg-[#252526] border-b border-white/[0.08] select-none">
                  <div className="flex items-center gap-2">
                    <div className="flex gap-1.5 mr-1.5">
                      <div className="w-2.5 h-2.5 rounded-full bg-[#ff5f56]" />
                      <div className="w-2.5 h-2.5 rounded-full bg-[#ffbd2e]" />
                      <div className="w-2.5 h-2.5 rounded-full bg-[#27c93f]" />
                    </div>
                    <Code2 size={14} className="text-[#9cdcfe]" />
                    <span className="text-[11px] font-semibold tracking-wider text-[#cccccc] bg-[#1e1e1e] px-2 py-0.5 rounded border border-white/[0.08]">
                      {displayLang}
                    </span>
                  </div>
                </div>
                <div className="flex overflow-x-auto p-4 text-[#d4d4d4]">
                  <div className="flex flex-col text-right pr-4 mr-4 text-[#858585] select-none border-r border-white/[0.08] font-mono text-xs leading-7 tabular-nums">
                    {codeLines.map((_, lineNum) => (
                      <span key={lineNum}>{lineNum + 1}</span>
                    ))}
                  </div>
                  <div
                    className={`flex-1 font-mono text-sm leading-7 language-${normLang}`}
                    style={{ fontFamily: "'JetBrains Mono', 'Fira Code', Consolas, Menlo, monospace", whiteSpace: 'pre' }}
                  >
                    {codeLines.map((line, lineIdx) => {
                      const segments = line.split(/(_{2,})/g);
                      return (
                        <div key={lineIdx} className="min-h-[1.75rem]">
                          {segments.map((seg, segIdx) => {
                            if (/^_{2,}$/.test(seg)) {
                              const currentIdx = runningBlankIdx++;
                              return renderBlankButton(currentIdx, true);
                            }
                            if (!seg) return null;
                            return (
                              <span
                                key={segIdx}
                                dangerouslySetInnerHTML={{ __html: highlightCodeSegment(seg, block.language) }}
                              />
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          }

          const segments = block.content.split(/(_{2,})/g);
          return (
            <div key={bIdx} className="text-xl sm:text-2xl font-semibold text-neutral-900 dark:text-[#ededed] leading-[3rem] whitespace-pre-wrap">
              {segments.map((seg, sIdx) => {
                if (/^_{2,}$/.test(seg)) {
                  const currentIdx = runningBlankIdx++;
                  return renderBlankButton(currentIdx, false);
                }
                if (!seg) return null;
                return <span key={sIdx}>{renderTextWithInlineCode(seg)}</span>;
              })}
            </div>
          );
        })}
      </div>
    );
  };

  const handleStudentFinalSubmit = async () => {
    setShowSubmitConfirm(false);
    setStatus('COMPLETED');
    exitFullscreen();
    if (session_id) {
      socket.emit('student_submit_exam', { session_id });
      try {
        await fetch(`${API_BASE}/api/student-sessions/${session_id}/submit`, { method: 'POST' });
      } catch(e) {}
    }
  };

  const handleDownloadStudentQuestionPaper = async () => {
    if (isDownloadingPdf || !session_id) return;
    setIsDownloadingPdf(true);

    try {
      const res = await fetch(`${API_BASE}/api/student-sessions/${session_id}/student-question-paper`);
      if (!res.ok) throw new Error('Failed to fetch student question paper data');
      const data = await res.json();

      await downloadStudentQuestionPaperPdf(data);

      // Audit download log
      fetch(`${API_BASE}/api/student-sessions/${session_id}/audit-log`, { method: 'POST' }).catch(() => {});
      showToast({ variant: 'success', title: 'Question paper downloaded', message: 'Your submitted answer paper PDF has been saved.' });
    } catch (e) {
      console.error('Error generating question paper PDF:', e);
      showToast({ variant: 'error', title: 'Download failed', message: 'Failed to generate your question paper PDF. Please try again.' });
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const formatTime = (totalSeconds: number | null) => {
    if (totalSeconds === null || totalSeconds === undefined) return '--:--';
    const safeSeconds = Math.max(0, totalSeconds);
    const m = Math.floor(safeSeconds / 60).toString().padStart(2, '0');
    const s = (safeSeconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  // ==========================================
  // LOADING / CONNECTING SCREEN
  // ==========================================
  if (status === 'LOADING') {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <Breadcrumbs items={[{ label: 'Student Portal', to: '/' }, { label: 'Connecting' }]} />
        <div className="flex flex-col items-center justify-center min-h-[55vh] text-center px-4">
          <div className="w-10 h-10 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mb-5"></div>
          <h3 className="text-xl font-semibold text-neutral-900 dark:text-[#ededed] mb-1.5">Connecting to examination</h3>
          <p className="text-sm text-neutral-500 dark:text-[#a1a1a6] max-w-sm">Verifying your student session and exam configuration.</p>
        </div>
      </div>
    );
  }

  // ==========================================
  // ERROR SCREEN
  // ==========================================
  if (status === 'ERROR') {
    return (
      <div className="max-w-xl mx-auto space-y-6 pt-4">
        <Breadcrumbs items={[{ label: 'Student Portal', to: '/' }, { label: 'Session Notice' }]} />
        <div className="bg-white dark:bg-[#19191b] rounded-2xl border border-neutral-200 dark:border-white/[0.08] p-8 text-center">
          <div className="w-12 h-12 mb-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/60 flex items-center justify-center mx-auto">
            <AlertTriangle className="text-red-600 dark:text-[#e5484d]" size={24} strokeWidth={1.75} />
          </div>
          <h2 className="text-xl font-semibold text-neutral-900 dark:text-[#ededed] mb-2">Examination session unavailable</h2>
          <InlineAlert variant="error" message={errorMessage || 'Invalid session or no active exam found.'} className="text-left mb-6" />
          <button
            onClick={() => navigate('/')}
            className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-lg font-medium text-sm transition-colors duration-150"
          >
            Back to Student Sign In
          </button>
        </div>
      </div>
    );
  }

  // ==========================================
  // WAITING / INSTRUCTION SCREEN (INFOGRAPHIC)
  // ==========================================
  if (status === 'WAITING') {
    return (
      <div className="max-w-5xl mx-auto space-y-6 pb-16">
        <Breadcrumbs
          items={[
            { label: 'Student Portal', to: '/' },
            { label: waitingInfo?.exam_title || 'Examination' },
            { label: 'Waiting Room' }
          ]}
        />

        {/* Header Summary Card */}
        <div className="bg-white dark:bg-[#19191b] p-6 sm:p-8 rounded-2xl border border-neutral-200 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-6">
          <div>
            <span className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-neutral-100 dark:bg-[#232325] text-neutral-700 dark:text-[#a1a1a6] text-xs font-medium border border-neutral-200 dark:border-white/[0.08] mb-3">
              <span className="w-2 h-2 rounded-full bg-blue-600"></span>
              Student waiting room
            </span>
            <h2 className="text-2xl sm:text-3xl font-semibold text-neutral-900 dark:text-[#ededed] tracking-tight">
              {waitingInfo?.exam_title || 'Examination'}
            </h2>
            <p className="text-neutral-600 dark:text-[#a1a1a6] text-sm mt-1">
              Review your seat details and section breakdown while waiting for your teacher to start the exam.
            </p>
          </div>

          <div className="bg-neutral-50 dark:bg-[#232325] px-4 py-3.5 rounded-xl border border-neutral-200 dark:border-white/[0.08] flex items-center gap-3.5">
            <div className="w-10 h-10 bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900/60 rounded-lg flex items-center justify-center">
              <Clock size={20} strokeWidth={1.75} className="text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="text-xs text-neutral-500 dark:text-[#85858b]">Exam status</p>
              <p className="text-sm font-semibold text-neutral-900 dark:text-[#ededed]">Waiting for teacher</p>
            </div>
          </div>
        </div>

        {/* Student Identity Card & Summary */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-[#19191b] p-5 rounded-xl border border-neutral-200 dark:border-white/[0.08] flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-lg bg-neutral-100 dark:bg-[#232325] flex items-center justify-center text-blue-600 dark:text-blue-400 border border-neutral-200 dark:border-white/[0.08]">
              <User size={20} strokeWidth={1.5} />
            </div>
            <div className="min-w-0">
              <span className="text-xs text-neutral-500 dark:text-[#85858b]">Student identity</span>
              <h4 className="text-base font-semibold text-neutral-900 dark:text-[#ededed] truncate">{waitingInfo?.name || 'Student Examinee'}</h4>
              <p className="text-xs font-mono font-medium text-blue-600 dark:text-blue-400 tabular-nums">{waitingInfo?.exam_roll || 'NYSDB01400001'}</p>
            </div>
          </div>

          <div className="bg-white dark:bg-[#19191b] p-5 rounded-xl border border-neutral-200 dark:border-white/[0.08] flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-lg bg-neutral-100 dark:bg-[#232325] flex items-center justify-center text-emerald-600 dark:text-[#4cc38a] border border-neutral-200 dark:border-white/[0.08]">
              <BookOpen size={20} strokeWidth={1.5} />
            </div>
            <div className="min-w-0">
              <span className="text-xs text-neutral-500 dark:text-[#85858b]">Class and batch</span>
              <h4 className="text-base font-semibold text-neutral-900 dark:text-[#ededed] truncate">{waitingInfo?.batch || 'Batch A'}</h4>
              <p className="text-xs text-neutral-500 dark:text-[#a1a1a6]">{waitingInfo?.class || 'Class 5'}</p>
            </div>
          </div>

          <div className="bg-white dark:bg-[#19191b] p-5 rounded-xl border border-neutral-200 dark:border-white/[0.08] flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-lg bg-neutral-100 dark:bg-[#232325] flex items-center justify-center text-neutral-700 dark:text-[#ededed] border border-neutral-200 dark:border-white/[0.08]">
              <Award size={20} strokeWidth={1.5} />
            </div>
            <div>
              <span className="text-xs text-neutral-500 dark:text-[#85858b]">Exam structure</span>
              <h4 className="text-base font-semibold text-neutral-900 dark:text-[#ededed] tabular-nums">{waitingInfo?.duration_minutes || 30} Minutes</h4>
              <p className="text-xs text-neutral-500 dark:text-[#a1a1a6] tabular-nums">Full marks: {waitingInfo?.full_marks || 100}</p>
            </div>
          </div>
        </div>

        {/* Dynamic Marks Distribution Table */}
        <div className="bg-white dark:bg-[#19191b] p-6 rounded-2xl border border-neutral-200 dark:border-white/[0.08]">
          <h3 className="text-base font-semibold text-neutral-900 dark:text-[#ededed] mb-4 flex items-center gap-2">
            <Award className="text-blue-600 dark:text-blue-400" size={17} strokeWidth={1.5} /> Section and marks distribution
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-neutral-200 dark:border-white/[0.08] text-xs font-medium text-neutral-500 dark:text-[#85858b]">
                  <th className="pb-3 px-4">Section</th>
                  <th className="pb-3 px-4">Question type</th>
                  <th className="pb-3 px-4 text-center">Questions</th>
                  <th className="pb-3 px-4 text-center">Marks / question</th>
                  <th className="pb-3 px-4 text-right">Section total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-white/[0.06]">
                {waitingInfo?.sections && waitingInfo.sections.length > 0 ? (
                  waitingInfo.sections.map((sec, idx) => {
                    const minM = sec.min_marks !== undefined ? sec.min_marks : (sec.question_count > 0 ? sec.section_marks / sec.question_count : 1);
                    const maxM = sec.max_marks !== undefined ? sec.max_marks : minM;
                    const secTotal = sec.total_section_marks && sec.total_section_marks > 0 ? sec.total_section_marks : (sec.section_marks || 0);

                    return (
                      <tr key={sec.section_id || idx} className="hover:bg-neutral-50 dark:hover:bg-[#232325]/60 transition-colors">
                        <td className="py-3 px-4 font-medium text-neutral-900 dark:text-[#ededed]">{sec.title}</td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 bg-neutral-100 dark:bg-[#232325] text-neutral-700 dark:text-[#a1a1a6] text-xs font-mono rounded border border-neutral-200 dark:border-white/[0.08]">
                            {sec.section_type}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center font-medium text-neutral-700 dark:text-[#ededed] tabular-nums">{sec.question_count}</td>
                        <td className="py-3 px-4 text-center text-neutral-600 dark:text-[#a1a1a6] tabular-nums">
                          {sec.question_count === 0 
                            ? '—' 
                            : minM === maxM 
                              ? `${minM} mark${minM > 1 ? 's' : ''}` 
                              : `${minM} – ${maxM} marks`}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-blue-600 dark:text-blue-400 tabular-nums">{secTotal} marks</td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="py-4 text-center text-neutral-500 dark:text-[#85858b]">Standard configuration active.</td>
                  </tr>
                )}
              </tbody>
              {waitingInfo && (
                <tfoot>
                  <tr className="border-t border-neutral-200 dark:border-white/[0.08] bg-neutral-50 dark:bg-[#232325]/60 font-medium text-neutral-900 dark:text-[#ededed] text-xs">
                    <td colSpan={2} className="py-3 px-4 text-neutral-600 dark:text-[#a1a1a6]">
                      Total ({waitingInfo.total_sections || waitingInfo.sections?.length || 0} sections)
                    </td>
                    <td className="py-3 px-4 text-center font-semibold text-sm tabular-nums">
                      {waitingInfo.total_questions || 0}
                    </td>
                    <td className="py-3 px-4 text-center text-neutral-400 dark:text-[#85858b]">
                      —
                    </td>
                    <td className="py-3 px-4 text-right text-blue-600 dark:text-blue-400 font-semibold text-sm tabular-nums">
                      {waitingInfo.full_marks || 100} marks
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>

        {/* Answer Status & Navigation Legend */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white dark:bg-[#19191b] p-6 rounded-2xl border border-neutral-200 dark:border-white/[0.08] space-y-4">
            <h3 className="text-base font-semibold text-neutral-900 dark:text-[#ededed] flex items-center gap-2">
              <HelpCircle className="text-blue-600 dark:text-blue-400" size={17} strokeWidth={1.5} /> Question palette legend
            </h3>
            <div className="grid grid-cols-2 gap-2.5 text-xs font-medium">
              <div className="flex items-center gap-2.5 p-2.5 bg-emerald-50 dark:bg-emerald-950/30 rounded-lg border border-emerald-200 dark:border-emerald-900/60">
                <span className="w-4 h-4 rounded bg-emerald-600 flex items-center justify-center text-white"><Check size={11}/></span>
                <span className="text-emerald-900 dark:text-emerald-200">Answered (সংরক্ষিত)</span>
              </div>
              <div className="flex items-center gap-2.5 p-2.5 bg-neutral-100 dark:bg-[#232325] rounded-lg border border-neutral-200 dark:border-white/[0.08]">
                <span className="w-4 h-4 rounded bg-neutral-300 dark:bg-neutral-700 border border-neutral-400 dark:border-neutral-600"></span>
                <span className="text-neutral-800 dark:text-[#ededed]">Not attempted</span>
              </div>
              <div className="flex items-center gap-2.5 p-2.5 bg-blue-50 dark:bg-blue-950/30 rounded-lg border border-blue-200 dark:border-blue-900/60">
                <span className="w-4 h-4 rounded bg-blue-600"></span>
                <span className="text-blue-900 dark:text-blue-200">Current question</span>
              </div>
              <div className="flex items-center gap-2.5 p-2.5 bg-amber-50 dark:bg-amber-950/30 rounded-lg border border-amber-200 dark:border-amber-900/60">
                <span className="w-4 h-4 rounded bg-amber-500"></span>
                <span className="text-amber-900 dark:text-amber-200">Marked / review</span>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-[#19191b] p-6 rounded-2xl border border-neutral-200 dark:border-white/[0.08] space-y-3">
            <h3 className="text-base font-semibold text-neutral-900 dark:text-[#ededed] flex items-center gap-2">
              <Languages className="text-blue-600 dark:text-blue-400" size={17} strokeWidth={1.5} /> Language and submission rules
            </h3>
            <p className="text-[13px] text-neutral-600 dark:text-[#a1a1a6] leading-relaxed">
              • <strong className="text-neutral-800 dark:text-[#ededed]">Bilingual support:</strong> Toggle questions between English and বাংলা anytime using the top bar button.
            </p>
            <p className="text-[13px] text-neutral-600 dark:text-[#a1a1a6] leading-relaxed">
              • <strong className="text-neutral-800 dark:text-[#ededed]">Question paper copy:</strong> Download your submitted question paper and responses as a PDF after finishing.
            </p>
            <p className="text-[13px] text-neutral-600 dark:text-[#a1a1a6] leading-relaxed">
              • <strong className="text-neutral-800 dark:text-[#ededed]">Focus protection:</strong> Switching browser tabs or minimizing the window pauses your session until unlocked by the teacher.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================
  // PAUSED / SCREEN LOCKED SCREEN
  // ==========================================
  if (status === 'PAUSED') {
    return (
      <div className="max-w-xl mx-auto space-y-6 pt-4">
        <Breadcrumbs
          items={[
            { label: 'Student Portal' },
            { label: waitingInfo?.exam_title || 'Examination' },
            { label: 'Screen Locked' }
          ]}
        />
        <div className="bg-white dark:bg-[#19191b] rounded-2xl border border-red-200 dark:border-red-900/60 p-8 text-center">
          <div className="w-14 h-14 mb-5 rounded-xl bg-red-50 dark:bg-red-950/50 flex items-center justify-center border border-red-200 dark:border-red-900/60 mx-auto">
            <AlertTriangle className="text-red-600 dark:text-[#e5484d]" size={28} strokeWidth={1.75} />
          </div>
          <h2 className="text-2xl font-semibold text-neutral-900 dark:text-[#ededed] mb-3">Screen locked</h2>
          <InlineAlert
            variant="warning"
            title="Examination paused by invigilation"
            message="You switched browser tabs, exited focus, or the teacher paused the examination. Please raise your hand and wait for the teacher to unlock your session."
            className="text-left"
          />
        </div>
      </div>
    );
  }

  // ==========================================
  // COMPLETED SCREEN
  // ==========================================
  if (status === 'COMPLETED') {
    return (
      <div className="max-w-xl mx-auto space-y-6 pt-4">
        <Breadcrumbs
          items={[
            { label: 'Student Portal', to: '/' },
            { label: waitingInfo?.exam_title || 'Examination' },
            { label: 'Submitted' }
          ]}
        />
        <div className="bg-white dark:bg-[#19191b] rounded-2xl border border-neutral-200 dark:border-white/[0.08] p-8 text-center">
          <div className="w-14 h-14 mb-5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center border border-emerald-200 dark:border-emerald-900/60 mx-auto">
            <CheckCircle2 className="text-emerald-600 dark:text-[#4cc38a]" size={28} strokeWidth={1.75} />
          </div>
          <h2 className="text-2xl font-semibold text-neutral-900 dark:text-[#ededed] mb-2">Examination submitted</h2>
          <p className="text-neutral-600 dark:text-[#a1a1a6] max-w-md mx-auto mb-6 text-sm leading-relaxed">
            Your answers have been recorded in the database. You can download a PDF copy of your submitted question paper below.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={handleDownloadStudentQuestionPaper}
              disabled={isDownloadingPdf}
              className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-5 py-2.5 rounded-lg font-medium text-sm flex items-center gap-2 transition-colors duration-150"
            >
              {isDownloadingPdf ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              ) : (
                <Download size={16} strokeWidth={1.75} />
              )}
              {isDownloadingPdf ? 'Generating PDF...' : 'Download Question Paper (PDF)'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="bg-neutral-100 dark:bg-[#232325] hover:bg-neutral-200 dark:hover:bg-[#2c2c2f] text-neutral-700 dark:text-[#ededed] border border-neutral-200 dark:border-white/[0.08] px-4 py-2.5 rounded-lg font-medium text-sm transition-colors duration-150"
            >
              Return to Portal
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================
  // ACTIVE EXAM WORKSPACE
  // ==========================================
  return (
    <div className={`flex flex-col gap-3.5 lg:h-[calc(100vh-10.75rem)] lg:overflow-hidden ${currentSection?.section_type === 'FITB' ? 'pb-48 lg:pb-24' : 'pb-6 lg:pb-0'}`}>
      <Breadcrumbs
        items={[
          { label: 'Student Portal' },
          { label: waitingInfo?.exam_title || 'Examination' },
          ...(currentSection ? [{ label: getLocalizedSectionTitle(currentSection.title, lang) }] : []),
          { label: `Question ${currentQuestionIndex + 1} of ${questions.length}` }
        ]}
      />

      {/* Top Fixed Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#19191b] px-4 py-3 rounded-xl border border-neutral-200 dark:border-white/[0.08] shrink-0">
        <div className="flex items-center gap-3">
          <div className="bg-neutral-100 dark:bg-[#232325] p-2.5 rounded-lg text-blue-600 dark:text-blue-400 border border-neutral-200 dark:border-white/[0.08]">
            <Clock size={20} strokeWidth={1.75} />
          </div>
          <div>
            <p className="text-xs text-neutral-500 dark:text-[#85858b]">Time remaining</p>
            <p className={`text-2xl font-semibold tabular-nums leading-tight ${secondsLeft !== null && secondsLeft < 300 ? 'text-red-600 dark:text-[#e5484d]' : 'text-neutral-900 dark:text-[#ededed]'}`}>
              {formatTime(secondsLeft)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button 
            onClick={() => setLang(l => l === 'en' ? 'bn' : 'en')}
            className="flex items-center gap-2 bg-neutral-100 dark:bg-[#232325] hover:bg-neutral-200 dark:hover:bg-[#2c2c2f] text-neutral-800 dark:text-[#ededed] px-3.5 py-2 rounded-lg font-medium text-xs transition-colors duration-150 border border-neutral-200 dark:border-white/[0.08]"
          >
            <Languages size={16} strokeWidth={1.5} />
            {lang === 'en' ? 'বাংলা' : 'English'}
          </button>

          <button 
            onClick={() => setShowSubmitConfirm(true)}
            className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg font-medium text-sm transition-colors duration-150"
          >
            <CheckCircle2 size={16} strokeWidth={1.75} /> {lang === 'bn' ? 'জমা দিন' : 'Submit Exam'}
          </button>
        </div>
      </div>

      {/* TOP SECTION NAVIGATION BAR */}
      {sections.length > 1 && (
        <div className="bg-white dark:bg-[#19191b] px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-white/[0.08] flex flex-wrap gap-2 items-center shrink-0">
          <span className="text-xs font-medium text-neutral-500 dark:text-[#85858b] px-2">Sections:</span>
          {sections.map(sec => {
            const isActive = currentSection?.section_id === sec.section_id;
            return (
              <button
                key={sec.section_id}
                onClick={() => {
                  const targetIdx = questions.findIndex(q => q.section_id === sec.section_id);
                  if (targetIdx !== -1) setCurrentQuestionIndex(targetIdx);
                }}
                className={`px-3.5 py-1.5 rounded-lg font-medium text-xs transition-colors duration-150 flex items-center gap-2 ${
                  isActive
                    ? 'bg-blue-600 text-white'
                    : 'bg-neutral-100 dark:bg-[#232325] text-neutral-700 dark:text-[#a1a1a6] hover:bg-neutral-200 dark:hover:bg-[#2c2c2f] border border-neutral-200 dark:border-white/[0.08]'
                }`}
              >
                <span>{getLocalizedSectionTitle(sec.title, lang)}</span>
                <span className={`text-[11px] px-1.5 py-0.5 rounded tabular-nums ${isActive ? 'bg-white/20 text-white' : 'bg-neutral-200 dark:bg-[#19191b] text-neutral-700 dark:text-[#ededed]'}`}>
                  {questionsBySection[sec.section_id]?.length || 0}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Question & Palette Area (Viewport-Locked Dual Panes) */}
      <div className="flex flex-col lg:flex-row gap-4 flex-1 min-h-0">
        {/* Main Question Area */}
        <div className="w-full lg:w-3/4 flex flex-col lg:h-full min-h-0">
          {questions.length > 0 && currentQuestion && (
            <div className="bg-white dark:bg-[#19191b] rounded-2xl border border-neutral-200 dark:border-white/[0.08] overflow-hidden flex flex-col lg:h-full min-h-0">
              {currentSection && (
                <div className="bg-neutral-50 dark:bg-[#232325]/60 border-b border-neutral-200 dark:border-white/[0.08] px-5 py-2.5 flex items-center justify-between text-neutral-600 dark:text-[#a1a1a6] font-medium text-xs shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-blue-600 dark:text-blue-400 font-semibold truncate">{getLocalizedSectionTitle(currentSection.title, lang)}</span>
                    <ChevronRight size={14} className="text-neutral-400 shrink-0" />
                    <span className="tabular-nums shrink-0">Question {currentQuestionIndex + 1} of {questions.length}</span>
                  </div>
                  <span className="bg-neutral-200/80 dark:bg-[#19191b] text-neutral-700 dark:text-[#ededed] px-2.5 py-0.5 rounded-md font-medium text-[11px] border border-neutral-200 dark:border-white/[0.08] tabular-nums shrink-0">
                    {currentQuestion.marks || 1} mark{(currentQuestion.marks || 1) > 1 ? 's' : ''}
                  </span>
                </div>
              )}

              <div className="p-5 sm:p-6 flex-1 min-h-0 overflow-y-auto">
                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-blue-600 text-white font-semibold rounded-lg flex items-center justify-center text-base tabular-nums">
                    {currentQuestionIndex + 1}
                  </div>
                  
                  <div className="flex-grow min-w-0">
                    {currentQuestion.question_type === 'FITB' ? (
                      renderFitbQuestion(currentQuestion)
                    ) : currentQuestion.question_type === 'MATCH' ? (
                      <MatchQuestionViewer 
                        question={currentQuestion}
                        mapping={answers[currentQuestion.question_id] ? JSON.parse(answers[currentQuestion.question_id]) : {}}
                        onMappingChange={(qId, mappingStr) => handleAnswerSelect(qId, mappingStr)}
                        lang={lang}
                        uiText={UI_TEXT}
                        sessionId={session_id}
                      />
                    ) : (
                      <>
                        <div className="mb-7 mt-1 text-neutral-900 dark:text-[#ededed]">
                          <QuestionTextRenderer text={getLocalizedText(currentQuestion.question_text_en, currentQuestion.question_text_bn, lang)} textSize="text-xl sm:text-2xl" />
                        </div>
                        
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          {(() => {
                            const getQuestionOptions = (q: any) => {
                              if (q.question_type === 'TF') {
                                const opts = q.options_json || [];
                                if (Array.isArray(opts) && opts.length > 0) return opts;
                                return ['True', 'False'];
                              }
                              return q.options_json || [];
                            };

                            return getQuestionOptions(currentQuestion).map((option: any, optIdx: number) => {
                              const optionId = typeof option === 'object' && option !== null ? option.id : option;
                              const optionText = typeof option === 'object' && option !== null ? option.text : option;
                              const isSelected = answers[currentQuestion.question_id] === optionId;

                              return (
                                <button
                                  key={optIdx}
                                  onClick={() => handleAnswerSelect(currentQuestion.question_id, optionId)}
                                  className={`text-left px-5 py-4 rounded-xl border-2 font-medium transition-colors duration-150 ${
                                    isSelected 
                                      ? 'border-blue-600 bg-blue-600 text-white' 
                                      : 'border-neutral-200 dark:border-white/[0.08] hover:border-blue-400 dark:hover:border-blue-500 hover:bg-neutral-50 dark:hover:bg-[#232325] text-neutral-800 dark:text-[#ededed] bg-white dark:bg-[#19191b]'
                                  }`}
                                >
                                  <span className={`inline-block w-6 font-semibold ${isSelected ? 'text-blue-100' : 'text-neutral-400 dark:text-[#85858b]'}`}>{String.fromCharCode(65 + optIdx)}.</span>
                                  {currentQuestion.question_type === 'TF' ? (lang === 'bn' ? (optionText === 'True' ? 'সত্য' : 'মিথ্যা') : optionText) : <OptionTextRenderer text={optionText} />}
                                </button>
                              );
                            });
                          })()}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Navigation Controls */}
              <div className="flex items-center justify-between bg-neutral-50 dark:bg-[#232325]/60 px-5 py-3 border-t border-neutral-200 dark:border-white/[0.08] shrink-0">
                <button
                  onClick={() => setCurrentQuestionIndex(prev => Math.max(0, prev - 1))}
                  disabled={currentQuestionIndex === 0}
                  className={`px-5 py-2 rounded-lg font-medium text-sm transition-colors duration-150 ${
                    currentQuestionIndex === 0 
                      ? 'bg-neutral-100 dark:bg-[#232325] text-neutral-400 dark:text-[#5c5c63] cursor-not-allowed' 
                      : 'bg-white dark:bg-[#19191b] border border-neutral-200 dark:border-white/[0.08] hover:bg-neutral-100 dark:hover:bg-[#2c2c2f] text-neutral-800 dark:text-[#ededed]'
                  }`}
                >
                  Previous
                </button>
                <button
                  onClick={() => setCurrentQuestionIndex(prev => Math.min(questions.length - 1, prev + 1))}
                  disabled={currentQuestionIndex === questions.length - 1}
                  className={`px-5 py-2 rounded-lg font-medium text-sm transition-colors duration-150 ${
                    currentQuestionIndex === questions.length - 1
                      ? 'bg-neutral-100 dark:bg-[#232325] text-neutral-400 dark:text-[#5c5c63] cursor-not-allowed'
                      : 'bg-blue-600 hover:bg-blue-700 text-white'
                  }`}
                >
                  Next Question
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Section-wise Question Palette Sidebar */}
        <div className="w-full lg:w-1/4 bg-white dark:bg-[#19191b] p-4 rounded-2xl border border-neutral-200 dark:border-white/[0.08] flex flex-col lg:h-full min-h-0 overflow-hidden">
          <h3 className="font-semibold text-neutral-900 dark:text-[#ededed] text-sm mb-3 flex items-center justify-between shrink-0">
            <span>Question palette</span>
            <span className="text-xs font-mono text-neutral-500 dark:text-[#a1a1a6] tabular-nums">
              {Object.keys(answers).length}/{questions.length}
            </span>
          </h3>
          
          <div className="space-y-4 flex-1 min-h-0 overflow-y-auto pr-1">
            {sections.map(sec => {
              const secQs = questionsBySection[sec.section_id] || [];
              if (secQs.length === 0) return null;
              
              return (
                <div key={sec.section_id}>
                  <h4 className="text-xs font-medium text-neutral-500 dark:text-[#85858b] mb-2">
                    {getLocalizedSectionTitle(sec.title, lang)}
                  </h4>
                  <div className="grid grid-cols-5 sm:grid-cols-6 lg:grid-cols-4 xl:grid-cols-5 gap-2">
                    {secQs.map((q) => {
                      const idx = questions.findIndex(x => x.question_id === q.question_id);
                      let isAnswered = false;
                      if (q.question_type === 'FITB') {
                         const mapping = fitbAnswers[q.question_id] || {};
                         isAnswered = Object.values(mapping).some(v => v.trim() !== '');
                      } else {
                         isAnswered = answers[q.question_id] !== undefined;
                      }
                      const isCurrent = idx === currentQuestionIndex;
                      
                      return (
                        <button
                          key={q.question_id}
                          onClick={() => setCurrentQuestionIndex(idx)}
                          className={`w-full aspect-square rounded-lg font-medium text-xs tabular-nums flex items-center justify-center transition-colors duration-150 relative ${
                            isCurrent 
                              ? 'bg-blue-600 text-white ring-2 ring-blue-500/40' 
                              : isAnswered 
                                ? 'bg-emerald-600 text-white hover:bg-emerald-700' 
                                : 'bg-neutral-100 dark:bg-[#232325] text-neutral-700 dark:text-[#a1a1a6] hover:bg-neutral-200 dark:hover:bg-[#2c2c2f] border border-neutral-200 dark:border-white/[0.06]'
                          }`}
                        >
                          {idx + 1}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          
          <div className="mt-3 space-y-1.5 border-t border-neutral-200 dark:border-white/[0.08] pt-3 text-xs text-neutral-600 dark:text-[#a1a1a6] shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-3.5 h-3.5 rounded bg-blue-600"></div>
              <span>Current question</span>
            </div>
            <div className="flex items-center gap-2.5">
              <div className="w-3.5 h-3.5 rounded bg-emerald-600"></div>
              <span>Answered</span>
            </div>
            <div className="flex items-center gap-2.5">
              <div className="w-3.5 h-3.5 rounded bg-neutral-100 dark:bg-[#232325] border border-neutral-300 dark:border-white/[0.12]"></div>
              <span>Not attempted</span>
            </div>
          </div>
        </div>
      </div>

      {/* Answer Bank Drawer for FITB */}
      {currentSection?.section_type === 'FITB' && (
        <div className="fixed bottom-0 left-0 right-0 bg-white/95 dark:bg-[#0f0f10]/95 border-t border-neutral-200 dark:border-white/[0.08] shadow-[0_-8px_24px_rgba(0,0,0,0.06)] z-50">
          <div className="max-w-6xl mx-auto px-6 py-4">
            <h4 className="text-xs font-medium text-neutral-500 dark:text-[#85858b] mb-3 flex items-center gap-2">
              {activeBlank ? <span className="text-blue-600 dark:text-blue-400 font-medium">Select an option below for the active blank</span> : 'Answer bank (click a blank first)'}
            </h4>
            <div className="flex flex-wrap gap-2">
              {(shuffledBanks[currentSection.section_id] || []).map((opt: any, idx) => {
                const optId = typeof opt === 'object' && opt !== null ? opt.id : opt;
                const optText = typeof opt === 'object' && opt !== null ? opt.text : opt;
                const usage = getOptionUsage(optId);
                
                return (
                  <button
                    key={idx}
                    onClick={() => handleBankOptionClick(optId)}
                    disabled={!activeBlank && !usage}
                    className={`px-4 py-2 rounded-lg font-medium text-sm transition-colors duration-150 border flex items-center gap-2 ${
                      usage 
                        ? 'bg-neutral-100 dark:bg-[#232325] border-neutral-200 dark:border-white/[0.08] text-neutral-400 dark:text-[#5c5c63]' 
                        : activeBlank
                          ? 'bg-white dark:bg-[#19191b] border-blue-400 dark:border-blue-500 text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/30 cursor-pointer'
                          : 'bg-neutral-50 dark:bg-[#19191b] border-neutral-200 dark:border-white/[0.06] text-neutral-400 dark:text-[#5c5c63] cursor-not-allowed opacity-75'
                    }`}
                  >
                    <span className="inline-flex items-center"><OptionTextRenderer text={optText} /></span>
                    {usage && (
                      <span className="text-[11px] font-mono bg-neutral-200 dark:bg-[#141415] text-neutral-600 dark:text-[#a1a1a6] px-1.5 py-0.5 rounded tabular-nums">
                        Q{usage.qIndex + 1}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Submitting Exam */}
      {showSubmitConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-[#19191b] rounded-2xl p-6 max-w-md w-full shadow-xl border border-neutral-200 dark:border-white/[0.08] text-center">
            <div className="w-12 h-12 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 rounded-xl flex items-center justify-center mx-auto mb-4 text-amber-600 dark:text-amber-400">
              <AlertTriangle size={22} strokeWidth={1.75} />
            </div>
            <h3 className="text-lg font-semibold text-neutral-900 dark:text-[#ededed] mb-1.5">Submit examination?</h3>
            <p className="text-neutral-600 dark:text-[#a1a1a6] text-sm mb-6 leading-relaxed">
              You have answered {Object.keys(answers).length} of {questions.length} questions. You cannot change your answers after submitting.
            </p>
            <div className="flex gap-2.5">
              <button onClick={() => setShowSubmitConfirm(false)} className="flex-1 px-4 py-2.5 bg-neutral-100 dark:bg-[#232325] hover:bg-neutral-200 dark:hover:bg-[#2c2c2f] text-neutral-700 dark:text-[#ededed] border border-neutral-200 dark:border-white/[0.08] font-medium rounded-lg text-sm transition-colors">
                Cancel
              </button>
              <button 
                onClick={handleStudentFinalSubmit} 
                className="flex-1 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg text-sm transition-colors"
              >
                Submit Exam
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Re-enter Fullscreen Prompt Overlay */}
      {showFullscreenPrompt && fullscreenEnforced && status === 'STARTED' && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-[#19191b] rounded-2xl p-6 sm:p-8 max-w-md w-full shadow-xl border border-neutral-200 dark:border-white/[0.08] text-center space-y-4">
            <div className="w-12 h-12 bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900/60 rounded-xl flex items-center justify-center mx-auto text-blue-600 dark:text-blue-400">
              <AlertTriangle size={22} strokeWidth={1.75} />
            </div>
            <h3 className="text-lg font-semibold text-neutral-900 dark:text-[#ededed]">Fullscreen mode required</h3>
            <p className="text-neutral-600 dark:text-[#a1a1a6] text-sm leading-relaxed">
              This examination requires fullscreen mode to continue. Click below to return to fullscreen mode.
            </p>
            <button
              onClick={enterFullscreen}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-5 rounded-lg text-sm transition-colors duration-150"
            >
              Resume Fullscreen Exam
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const getLocalizedText = (textEn: string, textBn: string, currentLang: string) => {
  if (currentLang === 'bn' && textBn && textBn.trim() !== '') return textBn;
  if (currentLang === 'en' && textEn && textEn.trim() !== '') return textEn;
  return textEn || textBn || '';
};

const getLocalizedSectionTitle = (title: string, lang: string) => {
  if (lang === 'en') return title;
  const t = title.toUpperCase();
  if (t.includes('MULTIPLE CHOICE')) return 'বহুনির্বাচনী প্রশ্ন';
  if (t.includes('FILL IN THE BLANKS')) return 'শূন্যস্থান পূরণ করো';
  if (t.includes('TRUE/ FALSE') || t.includes('TRUE/FALSE') || t.includes('TRUE / FALSE')) return 'সত্য/মিথ্যা নির্বাচন করো';
  if (t.includes('MATCH')) return 'বামদিকের সাথে ডানদিক মেলাও';
  return title;
};

const UI_TEXT = {
  en: {
    next: "Next",
    previous: "Previous",
    submit: "Submit Exam",
    clear: "Clear Match",
    noAnswer: "No Answer Submitted",
    studentResponse: "Student Response Sheet",
    clickLeftRight: "Click a left item, then a right item to draw a line. Double-click a left item to remove its match."
  },
  bn: {
    next: "পরবর্তী",
    previous: "পূর্ববর্তী",
    submit: "পরীক্ষা জমা দিন",
    clear: "ম্যাচ মুছুন",
    noAnswer: "কোনো উত্তর জমা দেওয়া হয়নি",
    studentResponse: "শিক্ষার্থীর উত্তরপত্র",
    clickLeftRight: "একটি লাইন আঁকতে বাম দিকের আইটেম এবং তারপর ডান দিকের আইটেমে ক্লিক করুন। ম্যাচ মুছতে বাম আইটেমে ডাবল-ক্লিক করুন।"
  }
};
