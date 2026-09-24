import { useState, useEffect, useRef, useMemo } from 'react';
import { socket, API_BASE } from '../App';
import { Users, Play, Unlock, UserPlus, BookOpen, Plus, AlertTriangle, ArrowLeft, Trash2, Square, CheckSquare, Award, Download, Lock, Edit, Eye, EyeOff, X, ChevronLeft, ChevronRight, RotateCcw, Search, Shuffle, Layers, ArrowRightLeft, FileText, List, LayoutGrid, Maximize2, Loader2, Send, CheckCircle2 } from 'lucide-react';
import { downloadTeacherQuestionPaperPdf, downloadExamScorecardPdf } from '../utils/pdfGenerator';

interface StudentSession {
  session_id: string;
  student_id: string;
  name: string;
  batch?: string;
  class?: string;
  status: 'LOGGED_IN' | 'EXAMINEE' | 'PAUSED' | 'COMPLETED' | 'ABSENT' | 'READY';
  tab_violation_count: number;
  seconds_left: number | null;
  password_provided?: string;
}

interface Student {
  student_id: string;
  name: string;
  phone_no: string;
  class: string;
  batch: string;
}

interface BatchItem {
  batch_id: string;
  name: string;
  course_class: string;
  session: string;
  description: string;
  status: string;
  student_count: number;
  created_at: string;
}

interface ExamBatchConfig {
  batch_name: string;
  shuffle_enabled: boolean;
}

interface Exam {
  exam_id: string;
  title: string;
  duration_minutes: number;
  target_batch: string;
  full_marks: number;
  status: 'DRAFT' | 'CREATED' | 'STARTED' | 'PAUSED' | 'ENDED';
  assigned_batches?: ExamBatchConfig[];
}

interface Section {
  section_id: string;
  exam_id: string;
  title: string;
  section_marks: number;
  section_type: string;
  total_questions_expected?: number;
  questions: any[];
}

interface ResultData {
  student_id: string;
  name: string;
  score: number;
  full_marks: number;
  status: string;
  tab_violation_count: number;
  batch?: string;
  class?: string;
  session_id?: string;
}

interface ExamRun {
  run_id: string;
  exam_id: string;
  exam_name: string;
  created_at: string;
  started_at: string | null;
  ended_at: string | null;
  status: string;
  exam_title: string;
  duration_minutes: number;
  full_marks: number;
  total_students: number;
  completed_students: number;
}

const DEFAULT_BATCHES = [
  'V,VI Batch 1',
  'V,VI,VII Batch -2',
  'VIII,IX Batch - 1',
  'VII,VIII,IX Batch 2',
  'KIDS III, IV, V',
  'JDX IX,X',
  'CJE (Java)'
];

const CLASSES = [
  'Class 2',
  'Class 3',
  'Class 4',
  'Class 5',
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
  'UG'
];



export default function TeacherDashboard() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authPassword, setAuthPassword] = useState('');
  const [showAuthPassword, setShowAuthPassword] = useState(false);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    document.title = "Teacher Panel - ICST";
  }, []);

  const [activeTab, setActiveTab] = useState<'MONITOR' | 'REGISTRATION' | 'BATCHES' | 'EXAMS' | 'RESULTS'>('MONITOR');
  
  // Registration State
  const [students, setStudents] = useState<Student[]>([]);
  const [newStudent, setNewStudent] = useState({ student_id: '', name: '', phone_no: '', student_class: 'Class 5', batch: DEFAULT_BATCHES[0] });
  const [searchStudentQuery, setSearchStudentQuery] = useState('');
  const [isEditingStudent, setIsEditingStudent] = useState(false);

  // Batches State
  const [batchesList, setBatchesList] = useState<BatchItem[]>([]);
  const [batchSearchQuery, setBatchSearchQuery] = useState('');
  const [creatingBatch, setCreatingBatch] = useState(false);
  const [newBatchForm, setNewBatchForm] = useState({ name: '', course_class: 'Class 5', session: '2026', description: '', status: 'ACTIVE' });
  const [editingBatch, setEditingBatch] = useState<BatchItem | null>(null);
  const [viewingBatchStudents, setViewingBatchStudents] = useState<BatchItem | null>(null);
  const [batchStudents, setBatchStudents] = useState<Student[]>([]);
  const [selectedStudentsToMove, setSelectedStudentsToMove] = useState<string[]>([]);
  const [targetMoveBatch, setTargetMoveBatch] = useState<string>('');

  // Exams Management State
  const [examsList, setExamsList] = useState<Exam[]>([]);
  const [creatingExam, setCreatingExam] = useState(false);
  const [examForm, setExamForm] = useState({ 
    title: '', 
    duration_minutes: 30, 
    full_marks: 100, 
    assigned_batches: [{ batch_name: DEFAULT_BATCHES[0], shuffle_enabled: false }] 
  });
  const [selectedExamIdBuilder, setSelectedExamIdBuilder] = useState<string | null>(null);
  const [editingExamId, setEditingExamId] = useState<string | null>(null);
  const [editExamForm, setEditExamForm] = useState({ 
    title: '', 
    duration_minutes: 30, 
    full_marks: 100, 
    assigned_batches: [] as ExamBatchConfig[] 
  });
  
  // Section & Question Builder State
  const [builderSections, setBuilderSections] = useState<Section[]>([]);
  const [newSectionForm, setNewSectionForm] = useState({
    title: '',
    section_marks: 20,
    section_type: 'MCQ',
    total_questions_expected: 10,
    marks_per_question: 2
  });
  const [editingSection, setEditingSection] = useState<Section | null>(null);
  const [editSectionForm, setEditSectionForm] = useState({
    title: '',
    section_marks: 20,
    section_type: 'MCQ',
    total_questions_expected: 10,
    marks_per_question: 2
  });
  const [isUpdatingSection, setIsUpdatingSection] = useState(false);
  const [confirmDeleteSection, setConfirmDeleteSection] = useState<Section | null>(null);

  // Computed Exam & Section Marks Allocation
  const currentBuilderExam = useMemo(() => {
    return examsList.find(e => e.exam_id === selectedExamIdBuilder);
  }, [examsList, selectedExamIdBuilder]);

  const examFullMarks = currentBuilderExam?.full_marks || 0;

  const totalAssignedSectionMarks = useMemo(() => {
    return Math.round(builderSections.reduce((sum, s) => sum + (Number(s.section_marks) || 0), 0) * 100) / 100;
  }, [builderSections]);

  const examMarksLeftToAssign = Math.round((examFullMarks - totalAssignedSectionMarks) * 100) / 100;

  const [isPublishing, setIsPublishing] = useState(false);

  const publishBlockReason = useMemo(() => {
    if (!currentBuilderExam) return 'No exam selected.';
    if (examMarksLeftToAssign > 0) {
      return `${examMarksLeftToAssign} exam marks left to assign across sections.`;
    }
    if (examMarksLeftToAssign < 0) {
      return `Assigned section marks exceed exam full marks by ${Math.abs(examMarksLeftToAssign)} marks.`;
    }
    if (builderSections.length === 0) {
      return 'Please create at least one section.';
    }
    for (const sec of builderSections) {
      if (!sec.questions || sec.questions.length === 0) {
        return `Section "${sec.title}" has no questions yet.`;
      }
      const qMarks = Math.round((sec.questions || []).reduce((sum, q) => sum + (Number(q.marks) || 0), 0) * 100) / 100;
      const diff = Math.round(((Number(sec.section_marks) || 0) - qMarks) * 100) / 100;
      if (diff > 0) {
        return `Section "${sec.title}" has ${diff} marks left to assign to questions.`;
      }
      if (diff < 0) {
        return `Section "${sec.title}" questions exceed section marks by ${Math.abs(diff)} marks.`;
      }
    }
    return null;
  }, [currentBuilderExam, examMarksLeftToAssign, builderSections]);

  const isFullyAssigned = publishBlockReason === null;

  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);
  const [questionForm, setQuestionForm] = useState({ 
    text_en: '', text_bn: '', 
    options: ['', '', '', ''], 
    correct_answer: '', 
    marks: 1, 
    fitb_blanks: [''], 
    fitb_extras: [] as string[], 
    match_pairs: [{ left: '', right: '' }, { left: '', right: '' }] 
  });
  const [builderStatus, setBuilderStatus] = useState('');
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [downloadingExamId, setDownloadingExamId] = useState<string | null>(null);
  const [confirmDeleteExam, setConfirmDeleteExam] = useState<Exam | null>(null);
  const [isDeletingExam, setIsDeletingExam] = useState(false);
  const [deleteExamError, setDeleteExamError] = useState('');
  const [deleteSuccessToast, setDeleteSuccessToast] = useState('');

  // View Modes (List View vs Card View)
  const [studentsViewMode, setStudentsViewMode] = useState<'list' | 'card'>('list');
  const [batchesViewMode, setBatchesViewMode] = useState<'list' | 'card'>('card');
  const [examsViewMode, setExamsViewMode] = useState<'list' | 'card'>('list');
  const [runsViewMode, setRunsViewMode] = useState<'list' | 'card'>('list');
  const [monitorViewMode, setMonitorViewMode] = useState<'card' | 'list'>(() => {
    return (localStorage.getItem('icst_monitor_view_mode') as 'card' | 'list') || 'card';
  });

  const handleSetMonitorViewMode = (mode: 'card' | 'list') => {
    setMonitorViewMode(mode);
    localStorage.setItem('icst_monitor_view_mode', mode);
  };

  // Monitor State
  const [selectedMonitorExamId, setSelectedMonitorExamId] = useState<string>('');
  const selectedMonitorExamIdRef = useRef(selectedMonitorExamId);
  const [selectedMonitorBatch, setSelectedMonitorBatch] = useState<string>('');
  const selectedMonitorBatchRef = useRef(selectedMonitorBatch);
  const [monitorBatchStatus, setMonitorBatchStatus] = useState<string>('CREATED');
  const [studentsSession, setStudentsSession] = useState<StudentSession[]>([]);
  const [examSecondsLeft, setExamSecondsLeft] = useState<number | null>(null);
  const [fullscreenEnforced, setFullscreenEnforced] = useState<boolean>(true);
  const [studentToEnd, setStudentToEnd] = useState<StudentSession | null>(null);
  const [showGlobalEndConfirm, setShowGlobalEndConfirm] = useState<boolean>(false);

  useEffect(() => {
    selectedMonitorExamIdRef.current = selectedMonitorExamId;
  }, [selectedMonitorExamId]);

  useEffect(() => {
    selectedMonitorBatchRef.current = selectedMonitorBatch;
  }, [selectedMonitorBatch]);

  // Examination Name Initialization Modal
  const [showInitModal, setShowInitModal] = useState(false);
  const [initExamName, setInitExamName] = useState('');
  const [initTargetStudentId, setInitTargetStudentId] = useState<string | null>(null);
  const [isInitializingRun, setIsInitializingRun] = useState(false);

  // Results State (Paginated Runs)
  const [examRuns, setExamRuns] = useState<ExamRun[]>([]);
  const [examRunsSearch, setExamRunsSearch] = useState('');
  const [examRunsOffset, setExamRunsOffset] = useState(0);
  const [examRunsTotal, setExamRunsTotal] = useState(0);
  const [isRunsLoading, setIsRunsLoading] = useState(false);
  const [selectedRun, setSelectedRun] = useState<ExamRun | null>(null);
  const [runResultsData, setRunResultsData] = useState<ResultData[]>([]);

  // Delete Run Confirmation Modal State
  const [runToDelete, setRunToDelete] = useState<ExamRun | null>(null);
  const [isDeletingRun, setIsDeletingRun] = useState(false);
  const [deleteRunError, setDeleteRunError] = useState('');

  // Answer Sheet View State
  const [selectedStudentForAnswers, setSelectedStudentForAnswers] = useState<string | null>(null);
  const [answerSheetData, setAnswerSheetData] = useState<any>(null);
  const [isAnswerSheetLoading, setIsAnswerSheetLoading] = useState(false);

  const fetchBatches = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/batches`);
      if (res.ok) setBatchesList(await res.json());
    } catch (e) { console.error('Error fetching batches:', e); }
  };

  const fetchExamRuns = async (offset = 0, search = '') => {
    setIsRunsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/exam-runs?limit=10&offset=${offset}&search=${encodeURIComponent(search)}`);
      if (res.ok) {
        const data = await res.json();
        setExamRuns(data.runs || []);
        setExamRunsTotal(data.total_count || 0);
        setExamRunsOffset(data.offset || 0);
      }
    } catch (e) {
      console.error('Error fetching exam runs:', e);
    } finally {
      setIsRunsLoading(false);
    }
  };

  const openRunResults = async (run: ExamRun) => {
    setSelectedRun(run);
    setRunResultsData([]);

    // Restore saved practical marks for this run
    const savedPrac = localStorage.getItem(`practical_marks_${run.run_id}`);
    if (savedPrac) {
      try {
        const parsed = JSON.parse(savedPrac);
        setPracticalMarks(parsed.marks || {});
        if (parsed.full_marks) setPracticalFullMarks(parsed.full_marks);
        if (parsed.included !== undefined) setIncludePractical(parsed.included);
      } catch(e) {}
    } else {
      setPracticalMarks({});
      setIncludePractical(false);
    }

    try {
      const res = await fetch(`${API_BASE}/api/exam-runs/${run.run_id}/results`);
      if (res.ok) {
        const data = await res.json();
        setRunResultsData(data.results || []);
      }
    } catch (e) {
      console.error('Error loading run results:', e);
    }
  };

  const handleConfirmDeleteRun = async () => {
    if (!runToDelete) return;
    setIsDeletingRun(true);
    setDeleteRunError('');
    try {
      const res = await fetch(`${API_BASE}/api/exam-runs/${runToDelete.run_id}`, { method: 'DELETE' });
      if (res.ok) {
        if (selectedRun?.run_id === runToDelete.run_id) {
          setSelectedRun(null);
          setRunResultsData([]);
        }
        setRunToDelete(null);
        fetchExamRuns(examRunsOffset, examRunsSearch);
      } else {
        const data = await res.json().catch(() => ({}));
        setDeleteRunError(data.message || 'Unable to delete this examination run. Please try again.');
      }
    } catch (e) {
      console.error('Error deleting exam run:', e);
      setDeleteRunError('Unable to delete this examination run. Please try again.');
    } finally {
      setIsDeletingRun(false);
    }
  };

  const openAnswerSheet = async (student_id: string, exam_id?: string) => {
    setSelectedStudentForAnswers(student_id);
    setAnswerSheetData(null);
    setIsAnswerSheetLoading(true);
    try {
      const targetExamId = exam_id || selectedRun?.exam_id || selectedMonitorExamId;
      const res = await fetch(`${API_BASE}/api/exams/${targetExamId}/results/${student_id}/answers`);
      if (res.ok) {
        setAnswerSheetData(await res.json());
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsAnswerSheetLoading(false);
    }
  };

  const closeAnswerSheet = () => {
    setSelectedStudentForAnswers(null);
    setAnswerSheetData(null);
  };
  
  const navigateAnswerSheet = (direction: 'prev' | 'next') => {
    if (!selectedStudentForAnswers || runResultsData.length === 0) return;
    const currentIndex = runResultsData.findIndex(r => r.student_id === selectedStudentForAnswers);
    if (currentIndex === -1) return;
    
    let newIndex = currentIndex;
    if (direction === 'prev' && currentIndex > 0) newIndex = currentIndex - 1;
    if (direction === 'next' && currentIndex < runResultsData.length - 1) newIndex = currentIndex + 1;
    
    if (newIndex !== currentIndex) {
      openAnswerSheet(runResultsData[newIndex].student_id);
    }
  };

  const handleDownloadTeacherQuestionPaper = async (exam_id: string, _exam_title: string) => {
    if (downloadingExamId) return;
    setDownloadingExamId(exam_id);
    try {
      const res = await fetch(`${API_BASE}/api/exams/${exam_id}/teacher-question-paper`);
      if (!res.ok) throw new Error('Failed to fetch question paper data');
      const data = await res.json();
      await downloadTeacherQuestionPaperPdf(data);
    } catch (e) {
      console.error('Error downloading question paper:', e);
      alert('Failed to generate Teacher Question Paper.');
    } finally {
      setDownloadingExamId(null);
    }
  };

  const [isDownloadingScorecard, setIsDownloadingScorecard] = useState(false);
  const [includePractical, setIncludePractical] = useState(false);
  const [practicalFullMarks, setPracticalFullMarks] = useState<number>(100);
  const [practicalMarks, setPracticalMarks] = useState<{ [studentId: string]: number | '' }>({});
  const handleSetStudentPracticalMark = (studentId: string, val: string) => {
    const numVal: number | '' = val === '' ? '' : Math.max(0, Math.min(practicalFullMarks, parseFloat(val) || 0));
    setPracticalMarks(prev => {
      const updated: { [studentId: string]: number | '' } = { ...prev, [studentId]: numVal };
      if (selectedRun) {
        localStorage.setItem(`practical_marks_${selectedRun.run_id}`, JSON.stringify({
          included: includePractical,
          full_marks: practicalFullMarks,
          marks: updated
        }));
      }
      return updated;
    });
  };

  const handleToggleIncludePractical = () => {
    const nextVal = !includePractical;
    setIncludePractical(nextVal);
    if (selectedRun) {
      localStorage.setItem(`practical_marks_${selectedRun.run_id}`, JSON.stringify({
        included: nextVal,
        full_marks: practicalFullMarks,
        marks: practicalMarks
      }));
    }
  };

  const handleSetPracticalFullMarks = (fm: number) => {
    setPracticalFullMarks(fm);
    if (selectedRun) {
      localStorage.setItem(`practical_marks_${selectedRun.run_id}`, JSON.stringify({
        included: includePractical,
        full_marks: fm,
        marks: practicalMarks
      }));
    }
  };

  const handleDownloadScorecardPdf = async () => {
    if (!selectedRun || isDownloadingScorecard) return;
    setIsDownloadingScorecard(true);
    try {
      const practicalData = includePractical && practicalFullMarks > 0 ? {
        full_marks: practicalFullMarks,
        student_marks: Object.fromEntries(
          runResultsData.map(s => [s.student_id, Number(practicalMarks[s.student_id]) || 0])
        )
      } : undefined;

      await downloadExamScorecardPdf({
        run_name: selectedRun.exam_name,
        exam_title: selectedRun.exam_title,
        full_marks: selectedRun.full_marks,
        created_at: selectedRun.created_at,
        practical: practicalData,
        students: runResultsData
      });
    } catch (e) {
      console.error('Error downloading scorecard report PDF:', e);
      alert('Failed to generate Scorecard Report PDF.');
    } finally {
      setIsDownloadingScorecard(false);
    }
  };

  const handleExportScorecardCsv = () => {
    if (!selectedRun || runResultsData.length === 0) return;
    const hasPractical = includePractical && practicalFullMarks > 0;
    const grandFullMarks = selectedRun.full_marks + (hasPractical ? practicalFullMarks : 0);

    const headers = hasPractical
      ? ['SL', 'Roll ID', 'Student Name', 'Batch', 'Theory Score', 'Theory Full Marks', 'Practical Score', 'Practical Full Marks', 'Grand Total Score', 'Grand Total Full Marks', 'Percentage', 'Status', 'Tab Violations']
      : ['SL', 'Roll ID', 'Student Name', 'Batch', 'Score', 'Full Marks', 'Percentage', 'Status', 'Tab Violations'];

    const rows = runResultsData.map((s, idx) => {
      const rollNumber = `NYSDB01400${String(s.student_id).padStart(3, '0')}`;
      const theory = Number(s.score) || 0;
      const prac = hasPractical ? (Number(practicalMarks[s.student_id]) || 0) : 0;
      const total = theory + prac;
      const percentage = grandFullMarks > 0 ? ((total / grandFullMarks) * 100).toFixed(1) + '%' : '0%';

      if (hasPractical) {
        return [
          idx + 1,
          `"${rollNumber}"`,
          `"${s.name.replace(/"/g, '""')}"`,
          `"${(s.batch || '').replace(/"/g, '""')}"`,
          theory,
          selectedRun.full_marks,
          prac,
          practicalFullMarks,
          total,
          grandFullMarks,
          `"${percentage}"`,
          `"${s.status}"`,
          s.tab_violation_count || 0
        ].join(',');
      }

      return [
        idx + 1,
        `"${rollNumber}"`,
        `"${s.name.replace(/"/g, '""')}"`,
        `"${(s.batch || '').replace(/"/g, '""')}"`,
        s.score,
        selectedRun.full_marks,
        `"${percentage}"`,
        `"${s.status}"`,
        s.tab_violation_count || 0
      ].join(',');
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${selectedRun.exam_name.replace(/\s+/g, '_')}_Scorecard.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const fetchData = async () => {
    try {
      const [studentsRes, examsRes] = await Promise.all([
        fetch(API_BASE + '/api/students'),
        fetch(API_BASE + '/api/exams')
      ]);
      if (studentsRes.ok) setStudents(await studentsRes.json());
      if (examsRes.ok) {
        const exams = await examsRes.json();
        setExamsList(exams);
        if (!selectedMonitorExamId && exams.length > 0) {
          const defaultExam = exams.find((e: Exam) => e.status !== 'ENDED') || exams[0];
          setSelectedMonitorExamId(defaultExam.exam_id);
        }
      }
    } catch (e) { console.error(e); }
  };

  const checkRecovery = async () => {
    try {
      const res = await fetch(API_BASE + '/api/exams/active');
      if (res.ok) {
        const data = await res.json();
        if (data.active_exam) {
          setSelectedMonitorExamId(data.active_exam.exam_id);
        }
      }
    } catch (e) { console.error(e); }
  };

  const currentExamAssignedBatches = useMemo(() => {
    const exam = examsList.find(e => e.exam_id === selectedMonitorExamId);
    if (!exam) return [];
    if (Array.isArray(exam.assigned_batches) && exam.assigned_batches.length > 0) {
      return exam.assigned_batches.map((b: any) => typeof b === 'string' ? b : b.batch_name).filter(Boolean);
    }
    if (exam.target_batch) return [exam.target_batch];
    return [];
  }, [selectedMonitorExamId, examsList]);

  useEffect(() => {
    socket.emit('join_teacher_dashboard');
    fetchData();
    fetchBatches();
    checkRecovery();
    
    socket.on('dashboard_update', (data: { exam_id?: string, target_batch?: string | null, students: StudentSession[], status: any, global_seconds_left?: number, assigned_batches?: string[], fullscreen_enforced?: boolean }) => {
      if (data.exam_id && data.exam_id !== selectedMonitorExamIdRef.current) return;
      if (data.target_batch && selectedMonitorBatchRef.current && data.target_batch !== selectedMonitorBatchRef.current) return;

      if (data.target_batch && !selectedMonitorBatchRef.current) {
        setSelectedMonitorBatch(data.target_batch);
      }

      const uniqueMap = new Map<string, StudentSession>();
      (data.students || []).forEach(st => {
        if (!uniqueMap.has(st.student_id)) {
          uniqueMap.set(st.student_id, st);
        } else {
          const existing = uniqueMap.get(st.student_id)!;
          if (!existing.session_id && st.session_id) {
            uniqueMap.set(st.student_id, st);
          }
        }
      });
      setStudentsSession(Array.from(uniqueMap.values()));
      setIsInitializingRun(false);
      if (data.status) {
        setMonitorBatchStatus(data.status);
      }
      if (data.global_seconds_left !== undefined) {
        setExamSecondsLeft(data.global_seconds_left);
      }
      if (data.fullscreen_enforced !== undefined) {
        setFullscreenEnforced(data.fullscreen_enforced);
      }
    });

    socket.on('fullscreen_policy_updated', (data: { exam_id?: string, batch_name?: string, fullscreen_enforced: boolean }) => {
      if (data.exam_id && data.exam_id !== selectedMonitorExamIdRef.current) return;
      if (data.batch_name && selectedMonitorBatchRef.current && data.batch_name !== selectedMonitorBatchRef.current) return;
      setFullscreenEnforced(data.fullscreen_enforced);
    });

    socket.on('student_status_update', (data: { student_id: string, status: any, tab_violation_count?: number }) => {
      setStudentsSession(prev => prev.map(s => {
        if (String(s.student_id) === String(data.student_id)) {
          return {
            ...s,
            status: data.status,
            tab_violation_count: data.tab_violation_count !== undefined ? data.tab_violation_count : s.tab_violation_count
          };
        }
        return s;
      }));
    });

    socket.on('exam_status_update', (data: { exam_id: string, batch_name?: string, status: any }) => {
      if (data.exam_id === selectedMonitorExamIdRef.current) {
        if (!data.batch_name || !selectedMonitorBatchRef.current || data.batch_name === selectedMonitorBatchRef.current) {
          setMonitorBatchStatus(data.status);
        }
      }
      setExamsList(prev => prev.map(e => e.exam_id === data.exam_id ? { ...e, status: data.status } : e));
    });

    socket.on('time_tick', (data: { exam_id?: string, batch_name?: string, seconds_left: number }) => {
      if (data.exam_id && data.exam_id !== selectedMonitorExamIdRef.current) return;
      if (data.batch_name && selectedMonitorBatchRef.current && data.batch_name !== selectedMonitorBatchRef.current) return;
      setExamSecondsLeft(data.seconds_left);
    });

    return () => {
      socket.off('dashboard_update');
      socket.off('fullscreen_policy_updated');
      socket.off('student_status_update');
      socket.off('exam_status_update');
      socket.off('time_tick');
    };
  }, []);

  useEffect(() => {
    if (selectedMonitorExamId) {
      const exam = examsList.find(e => e.exam_id === selectedMonitorExamId);
      let assigned: string[] = [];
      if (exam) {
        if (Array.isArray(exam.assigned_batches) && exam.assigned_batches.length > 0) {
          assigned = exam.assigned_batches.map((b: any) => typeof b === 'string' ? b : b.batch_name).filter(Boolean);
        } else if (exam.target_batch) {
          assigned = [exam.target_batch];
        }
      }
      if (assigned.length === 1) {
        setSelectedMonitorBatch(assigned[0]);
        socket.emit('monitor_exam', { exam_id: selectedMonitorExamId, batch_name: assigned[0] });
      } else {
        setSelectedMonitorBatch(prev => {
          if (prev && assigned.includes(prev)) {
            socket.emit('monitor_exam', { exam_id: selectedMonitorExamId, batch_name: prev });
            return prev;
          }
          setStudentsSession([]);
          socket.emit('monitor_exam', { exam_id: selectedMonitorExamId });
          return '';
        });
      }
    }
  }, [selectedMonitorExamId, examsList]);

  useEffect(() => {
    if (activeTab === 'RESULTS') {
      fetchExamRuns(0, examRunsSearch);
    }
  }, [activeTab]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (authPassword === 'ICST') {
      setIsAuthenticated(true);
      setAuthError('');
    } else {
      setAuthError('Incorrect teacher password');
    }
  };

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/api/students`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newStudent)
      });
      if (res.ok) {
        fetchData();
        fetchBatches();
        setNewStudent({ student_id: '', name: '', phone_no: '', student_class: 'Class 5', batch: batchesList[0]?.name || DEFAULT_BATCHES[0] });
        setIsEditingStudent(false);
      }
    } catch (e) { console.error(e); }
  };

  const handleDeleteStudent = async (id: string) => {
    if (!window.confirm(`Are you sure you want to delete student ${id}?`)) return;
    try {
      const res = await fetch(`${API_BASE}/api/students/${id}`, { method: 'DELETE' });
      if (res.ok) {
        fetchData();
        fetchBatches();
      }
    } catch (e) { console.error(e); }
  };

  // Batch Management Handlers
  const handleCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/api/batches`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newBatchForm)
      });
      if (res.ok) {
        fetchBatches();
        setCreatingBatch(false);
        setNewBatchForm({ name: '', course_class: 'Class 5', session: '2026', description: '', status: 'ACTIVE' });
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to create batch');
      }
    } catch (e) { console.error(e); }
  };

  const handleUpdateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBatch) return;
    try {
      const res = await fetch(`${API_BASE}/api/batches/${editingBatch.batch_id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingBatch)
      });
      if (res.ok) {
        fetchBatches();
        fetchData();
        setEditingBatch(null);
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to update batch');
      }
    } catch (e) { console.error(e); }
  };

  const handleDeleteBatch = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this batch?')) return;
    try {
      const res = await fetch(`${API_BASE}/api/batches/${id}`, { method: 'DELETE' });
      if (res.ok) {
        fetchBatches();
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to delete batch');
      }
    } catch (e) { console.error(e); }
  };

  const openViewBatchStudents = async (batch: BatchItem) => {
    setViewingBatchStudents(batch);
    setSelectedStudentsToMove([]);
    try {
      const res = await fetch(`${API_BASE}/api/batches/${batch.batch_id}/students`);
      if (res.ok) {
        const data = await res.json();
        setBatchStudents(data.students || []);
      }
    } catch (e) { console.error(e); }
  };

  const handleMoveStudents = async () => {
    if (!targetMoveBatch || selectedStudentsToMove.length === 0) return;
    try {
      const res = await fetch(`${API_BASE}/api/batches/move-students`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_ids: selectedStudentsToMove,
          target_batch: targetMoveBatch
        })
      });
      if (res.ok) {
        alert(`Successfully moved ${selectedStudentsToMove.length} student(s) to ${targetMoveBatch}!`);
        if (viewingBatchStudents) {
          openViewBatchStudents(viewingBatchStudents);
        }
        fetchBatches();
        fetchData();
        setSelectedStudentsToMove([]);
      }
    } catch (e) { console.error(e); }
  };

  // Exam Builder Handlers
  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/api/exams`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: examForm.title,
          duration_minutes: examForm.duration_minutes,
          full_marks: examForm.full_marks,
          batches: examForm.assigned_batches
        })
      });
      if (res.ok) {
        const data = await res.json();
        fetchData();
        setCreatingExam(false);
        setSelectedExamIdBuilder(data.exam.exam_id);
      }
    } catch (e) { console.error(e); }
  };

  const handleOpenEditExam = async (exam: Exam) => {
    setEditingExamId(exam.exam_id);
    let assigned = exam.assigned_batches || [];
    if (!assigned || assigned.length === 0) {
      try {
        const res = await fetch(`${API_BASE}/api/exams/${exam.exam_id}/batches`);
        if (res.ok) assigned = await res.json();
      } catch (e) {}
    }
    setEditExamForm({
      title: exam.title,
      duration_minutes: exam.duration_minutes,
      full_marks: exam.full_marks,
      assigned_batches: assigned.length > 0 ? assigned : [{ batch_name: exam.target_batch, shuffle_enabled: false }]
    });
  };

  const handleSaveEditExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingExamId) return;
    try {
      const res = await fetch(`${API_BASE}/api/exams/${editingExamId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editExamForm.title,
          duration_minutes: editExamForm.duration_minutes,
          full_marks: editExamForm.full_marks,
          batches: editExamForm.assigned_batches
        })
      });
      if (res.ok) {
        fetchData();
        setEditingExamId(null);
      }
    } catch (e) { console.error(e); }
  };

  const handleExecuteDeleteExam = async () => {
    if (!confirmDeleteExam || isDeletingExam) return;
    setIsDeletingExam(true);
    setDeleteExamError('');

    try {
      const res = await fetch(`${API_BASE}/api/exams/${confirmDeleteExam.exam_id}`, {
        method: 'DELETE'
      });
      const data = await res.json();

      if (res.ok) {
        setExamsList(prev => prev.filter(e => e.exam_id !== confirmDeleteExam.exam_id));
        setDeleteSuccessToast(`Examination '${confirmDeleteExam.title}' removed from active sets. Historical results and student responses remain safely preserved.`);
        setTimeout(() => setDeleteSuccessToast(''), 6000);
        setConfirmDeleteExam(null);
        fetchData();
      } else {
        setDeleteExamError(data.error || 'Failed to delete examination.');
      }
    } catch (e) {
      console.error('Error deleting exam:', e);
      setDeleteExamError('Network error while deleting examination. Please try again.');
    } finally {
      setIsDeletingExam(false);
    }
  };

  // Section Builder Handlers
  const fetchSections = async (exam_id: string) => {
    try {
      const res = await fetch(`${API_BASE}/api/exams/${exam_id}/sections`);
      if (res.ok) {
        const data = await res.json();
        setBuilderSections(data);
        if (!activeSectionId && data.length > 0) {
          setActiveSectionId(data[0].section_id);
        }
      }
    } catch (e) { console.error(e); }
  };

  useEffect(() => {
    if (selectedExamIdBuilder) {
      fetchSections(selectedExamIdBuilder);
    }
  }, [selectedExamIdBuilder]);

  const handleAddSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExamIdBuilder) return;
    try {
      const res = await fetch(`${API_BASE}/api/sections`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          exam_id: selectedExamIdBuilder,
          title: newSectionForm.title,
          section_marks: newSectionForm.section_marks,
          section_type: newSectionForm.section_type,
          total_questions_expected: newSectionForm.total_questions_expected
        })
      });
      if (res.ok) {
        setNewSectionForm({
          title: '',
          section_marks: 20,
          section_type: 'MCQ',
          total_questions_expected: 10,
          marks_per_question: 2
        });
        fetchSections(selectedExamIdBuilder);
        fetchData();
      }
    } catch (e) { console.error(e); }
  };

  const handleOpenEditSection = (sec: Section, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEditingSection(sec);
    const totalQ = sec.total_questions_expected && sec.total_questions_expected > 0 
      ? sec.total_questions_expected 
      : (sec.questions && sec.questions.length > 0 ? sec.questions.length : 10);
    const marks = sec.section_marks || 20;
    const perQ = Math.round((marks / (totalQ || 1)) * 100) / 100;

    setEditSectionForm({
      title: sec.title,
      section_marks: marks,
      section_type: sec.section_type || 'MCQ',
      total_questions_expected: totalQ,
      marks_per_question: perQ
    });
  };

  const handleUpdateSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSection || !selectedExamIdBuilder) return;
    setIsUpdatingSection(true);
    try {
      const res = await fetch(`${API_BASE}/api/sections/${editingSection.section_id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editSectionForm.title,
          section_marks: editSectionForm.section_marks,
          section_type: editSectionForm.section_type,
          total_questions_expected: editSectionForm.total_questions_expected
        })
      });
      if (res.ok) {
        setEditingSection(null);
        fetchSections(selectedExamIdBuilder);
        fetchData();
      } else {
        alert('Failed to update section details');
      }
    } catch(e) {
      console.error('Error updating section:', e);
      alert('Error updating section');
    } finally {
      setIsUpdatingSection(false);
    }
  };

  const handleDeleteSection = async (section_id: string) => {
    if (!selectedExamIdBuilder) return;
    try {
      const res = await fetch(`${API_BASE}/api/sections/${section_id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setConfirmDeleteSection(null);
        if (activeSectionId === section_id) {
          setActiveSectionId(null);
        }
        fetchSections(selectedExamIdBuilder);
      } else {
        alert('Failed to delete section');
      }
    } catch(e) {
      console.error('Error deleting section:', e);
      alert('Error deleting section');
    }
  };

  const handlePublishExam = async (examId: string) => {
    setIsPublishing(true);
    try {
      const res = await fetch(`${API_BASE}/api/exams/${examId}/publish`, {
        method: 'POST'
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Failed to publish exam');
      } else {
        setBuilderStatus('🎉 Examination published successfully! It is now ready for students.');
        setTimeout(() => setBuilderStatus(''), 5000);
        await fetchData();
      }
    } catch (err) {
      console.error(err);
      alert('Network error while publishing exam.');
    } finally {
      setIsPublishing(false);
    }
  };

  const handleUnpublishExam = async (examId: string) => {
    if (!confirm('Revert this exam to DRAFT status? This will allow you to edit question sets again.')) return;
    setIsPublishing(true);
    try {
      const res = await fetch(`${API_BASE}/api/exams/${examId}/unpublish`, {
        method: 'POST'
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Failed to revert exam to draft');
      } else {
        setBuilderStatus('Exam reverted to draft.');
        setTimeout(() => setBuilderStatus(''), 4000);
        await fetchData();
      }
    } catch (err) {
      console.error(err);
      alert('Network error while reverting exam.');
    } finally {
      setIsPublishing(false);
    }
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExamIdBuilder || !activeSectionId) return;

    const currentSection = builderSections.find(s => s.section_id === activeSectionId);
    if (!currentSection) return;

    let payloadOptions: any = questionForm.options;
    let payloadAnswer = questionForm.correct_answer;

    if (currentSection.section_type === 'TF') {
      payloadOptions = ['True', 'False'];
    } else if (currentSection.section_type === 'FITB') {
      const allBlanks = questionForm.fitb_blanks.filter(b => b.trim() !== '');
      if (allBlanks.length === 0) {
        alert('Please provide at least one correct answer for the blank(s).');
        return;
      }
      const allExtras = questionForm.fitb_extras.filter(b => b.trim() !== '');
      payloadOptions = [...allBlanks, ...allExtras];
      payloadAnswer = JSON.stringify(allBlanks);
    } else if (currentSection.section_type === 'MATCH') {
      const validPairs = questionForm.match_pairs.filter(p => p.left.trim() !== '' && p.right.trim() !== '');
      if (validPairs.length < 2) {
        alert('Please provide at least two matching pairs.');
        return;
      }
      const leftItems = validPairs.map((p, idx) => ({ id: `L${idx + 1}`, text: p.left }));
      const rightItems = validPairs.map((p, idx) => ({ id: `R${idx + 1}`, text: p.right }));
      payloadOptions = { left: leftItems, right: rightItems };
      const correctMap: Record<string, string> = {};
      validPairs.forEach((_, idx) => {
        correctMap[`L${idx + 1}`] = `R${idx + 1}`;
      });
      payloadAnswer = JSON.stringify(correctMap);
    }

    try {
      let res;
      if (editingQuestionId) {
        res = await fetch(`${API_BASE}/api/questions/${editingQuestionId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            question_text_en: questionForm.text_en,
            question_text_bn: questionForm.text_bn,
            options_json: payloadOptions,
            correct_answer: payloadAnswer,
            marks: questionForm.marks
          })
        });
      } else {
        res = await fetch(`${API_BASE}/api/questions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            exam_id: selectedExamIdBuilder,
            section_id: activeSectionId,
            question_type: currentSection.section_type,
            question_text_en: questionForm.text_en,
            question_text_bn: questionForm.text_bn,
            options_json: payloadOptions,
            correct_answer: payloadAnswer,
            marks: questionForm.marks
          })
        });
      }

      if (res.ok) {
        fetchSections(selectedExamIdBuilder);
        setEditingQuestionId(null);
        setQuestionForm({
          text_en: '',
          text_bn: '',
          options: ['', '', '', ''],
          correct_answer: '',
          marks: 1,
          fitb_blanks: [''],
          fitb_extras: [],
          match_pairs: [{ left: '', right: '' }, { left: '', right: '' }]
        });
        setBuilderStatus('Question saved successfully!');
        setTimeout(() => setBuilderStatus(''), 3000);
      }
    } catch (e) { console.error(e); }
  };

  const handleEditQuestion = (q: any) => {
    setEditingQuestionId(q.question_id);
    let opts = ['', '', '', ''];
    let blanks = [''];
    let extras: string[] = [];
    let pairs = [{ left: '', right: '' }, { left: '', right: '' }];

    if (q.question_type === 'FITB') {
      try {
        const correctArr = JSON.parse(q.correct_answer);
        blanks = Array.isArray(correctArr) ? correctArr : [''];
        let allOpts: string[] = [];
        try { allOpts = typeof q.options_json === 'string' ? JSON.parse(q.options_json) : q.options_json; } catch(e) {}
        extras = allOpts.filter(o => !blanks.includes(o));
      } catch(e) {}
    } else if (q.question_type === 'MATCH') {
      let optObj: any = { left: [], right: [] };
      try { optObj = typeof q.options_json === 'string' ? JSON.parse(q.options_json) : q.options_json; } catch(e) {}
      if (optObj.left && optObj.right) {
        pairs = optObj.left.map((l: any, i: number) => ({
          left: l.text,
          right: optObj.right[i] ? optObj.right[i].text : ''
        }));
      }
    } else {
      try {
        const parsed = typeof q.options_json === 'string' ? JSON.parse(q.options_json) : q.options_json;
        if (Array.isArray(parsed)) opts = parsed;
      } catch(e) {}
    }

    setQuestionForm({
      text_en: q.question_text_en,
      text_bn: q.question_text_bn,
      options: opts,
      correct_answer: q.correct_answer,
      marks: q.marks,
      fitb_blanks: blanks,
      fitb_extras: extras,
      match_pairs: pairs
    });
  };

  // Monitor Exam Controls
  const handleSelectMonitorExam = (examId: string) => {
    setSelectedMonitorExamId(examId);
    const exam = examsList.find(e => e.exam_id === examId);
    let assigned: string[] = [];
    if (exam) {
      if (Array.isArray(exam.assigned_batches) && exam.assigned_batches.length > 0) {
        assigned = exam.assigned_batches.map((b: any) => typeof b === 'string' ? b : b.batch_name).filter(Boolean);
      } else if (exam.target_batch) {
        assigned = [exam.target_batch];
      }
    }
    if (assigned.length === 1) {
      setSelectedMonitorBatch(assigned[0]);
      socket.emit('monitor_exam', { exam_id: examId, batch_name: assigned[0] });
    } else {
      setSelectedMonitorBatch('');
      setStudentsSession([]);
      socket.emit('monitor_exam', { exam_id: examId });
    }
  };

  const handleSelectMonitorBatch = (batchName: string) => {
    setSelectedMonitorBatch(batchName);
    if (selectedMonitorExamId && batchName) {
      socket.emit('monitor_exam', { exam_id: selectedMonitorExamId, batch_name: batchName });
    } else {
      setStudentsSession([]);
      socket.emit('monitor_exam', { exam_id: selectedMonitorExamId });
    }
  };

  const triggerInitializeExam = () => {
    if (!selectedMonitorBatch) {
      alert('Please select a Target Batch first.');
      return;
    }
    const activeExam = examsList.find(e => e.exam_id === selectedMonitorExamId);
    const dateStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
    setInitExamName(activeExam ? `${activeExam.title} - ${selectedMonitorBatch} (${dateStr})` : `Exam Attempt - ${dateStr}`);
    setInitTargetStudentId(null);
    setShowInitModal(true);
  };

  const triggerNewAttempt = () => {
    if (!selectedMonitorBatch) {
      alert('Please select a Target Batch first.');
      return;
    }
    const activeExam = examsList.find(e => e.exam_id === selectedMonitorExamId);
    const dateStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
    setInitExamName(activeExam ? `${activeExam.title} - ${selectedMonitorBatch} (Retest - ${dateStr})` : `Exam Retest - ${dateStr}`);
    setInitTargetStudentId(null);
    setShowInitModal(true);
  };

  const triggerInitializeStudent = (student_id: string) => {
    if (!selectedMonitorBatch) {
      alert('Please select a Target Batch first.');
      return;
    }
    const activeExam = examsList.find(e => e.exam_id === selectedMonitorExamId);
    const dateStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
    setInitExamName(activeExam ? `${activeExam.title} - ${selectedMonitorBatch} (${dateStr})` : `Exam Run - ${dateStr}`);
    setInitTargetStudentId(student_id);
    setShowInitModal(true);
  };

  const handleConfirmInitialize = () => {
    if (!selectedMonitorBatch) {
      alert('Please select a Target Batch first.');
      return;
    }
    setIsInitializingRun(true);
    if (initTargetStudentId) {
      socket.emit('teacher_initialize_student', {
        exam_id: selectedMonitorExamId,
        student_id: initTargetStudentId,
        batch_name: selectedMonitorBatch,
        exam_name: initExamName
      });
    } else {
      socket.emit('teacher_initialize_exam', {
        exam_id: selectedMonitorExamId,
        batch_name: selectedMonitorBatch,
        exam_name: initExamName
      });
    }
    setShowInitModal(false);
  };

  const handleStartExam = () => {
    if (!selectedMonitorBatch) {
      alert('Please select a Target Batch first before starting the exam.');
      return;
    }
    socket.emit('teacher_start_exam', { exam_id: selectedMonitorExamId, batch_name: selectedMonitorBatch });
  };

  const handlePauseExam = () => {
    if (!selectedMonitorBatch) return;
    socket.emit('teacher_pause_exam', { exam_id: selectedMonitorExamId, batch_name: selectedMonitorBatch });
  };

  const handleResumeExam = () => {
    if (!selectedMonitorBatch) return;
    socket.emit('teacher_resume_exam', { exam_id: selectedMonitorExamId, batch_name: selectedMonitorBatch });
  };

  const handleStopExam = () => {
    if (!selectedMonitorBatch) return;
    setShowGlobalEndConfirm(true);
  };

  const handleConfirmGlobalEndExam = () => {
    if (!selectedMonitorBatch) return;
    socket.emit('teacher_stop_exam', { exam_id: selectedMonitorExamId, batch_name: selectedMonitorBatch });
    setShowGlobalEndConfirm(false);
  };

  const handleConfirmEndStudentExam = () => {
    if (!studentToEnd || !studentToEnd.session_id) return;
    socket.emit('teacher_end_student_exam', {
      exam_id: selectedMonitorExamId,
      batch_name: selectedMonitorBatch,
      session_id: studentToEnd.session_id,
      student_id: studentToEnd.student_id
    });
    setStudentToEnd(null);
  };

  const handleToggleFullscreenPolicy = () => {
    if (!selectedMonitorBatch || !selectedMonitorExamId) return;
    const newPolicy = !fullscreenEnforced;
    setFullscreenEnforced(newPolicy);
    socket.emit('teacher_set_fullscreen_policy', {
      exam_id: selectedMonitorExamId,
      batch_name: selectedMonitorBatch,
      fullscreen_enforced: newPolicy
    });
  };

  const handleUnpauseStudent = (session_id: string) => {
    socket.emit('teacher_unpause_student', { session_id });
  };

  const formatTimer = (totalSeconds: number | null, status?: string) => {
    if (status === 'CREATED' && (!totalSeconds || totalSeconds === 0)) {
      const exam = examsList.find(e => e.exam_id === selectedMonitorExamId);
      if (exam && exam.duration_minutes) {
        return `${String(exam.duration_minutes).padStart(2, '0')}:00`;
      }
      return 'Not Started';
    }
    if (status === 'PAUSED') {
      if (totalSeconds === null || totalSeconds === undefined) return 'PAUSED';
      const m = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
      const s = (totalSeconds % 60).toString().padStart(2, '0');
      return `${m}:${s} (PAUSED)`;
    }
    if (status === 'ENDED') return '00:00';
    if (totalSeconds === null || totalSeconds === undefined) return '--:--';
    const m = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
    const s = (totalSeconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const renderAnswerContent = (qa: any, rawVal: string, isCorrectVal?: boolean) => {
    if (!rawVal) return <span className="italic text-slate-400 font-medium">(No submission)</span>;
    
    if (qa.question_type === 'MATCH') {
      try {
        const parsed = typeof rawVal === 'string' ? JSON.parse(rawVal) : rawVal;
        if (typeof parsed === 'object' && parsed !== null && Object.keys(parsed).length > 0) {
          let correctMap: Record<string, string> = {};
          try {
            correctMap = typeof qa.correct_answer === 'string' ? JSON.parse(qa.correct_answer) : (qa.correct_answer || {});
          } catch(e) {}

          let leftLabels: Record<string, string> = {};
          let rightLabels: Record<string, string> = {};
          try {
            const opts = typeof qa.options_json === 'string' ? JSON.parse(qa.options_json) : (qa.options_json || {});
            if (Array.isArray(opts?.left)) {
              opts.left.forEach((item: any) => { if (item?.id) leftLabels[item.id] = item.text || item.id; });
            }
            if (Array.isArray(opts?.right)) {
              opts.right.forEach((item: any) => { if (item?.id) rightLabels[item.id] = item.text || item.id; });
            }
          } catch(e) {}

          return (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1.5">
              {Object.entries(parsed).map(([left, right], pIdx) => {
                const isPairCorrect = isCorrectVal === true || (correctMap[left] !== undefined && String(correctMap[left]).trim() === String(right).trim());
                const lText = leftLabels[left] && leftLabels[left] !== left ? `${left} (${leftLabels[left]})` : String(left);
                const rText = rightLabels[right as string] && rightLabels[right as string] !== right ? `${right} (${rightLabels[right as string]})` : String(right);

                return (
                  <div 
                    key={pIdx} 
                    className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 break-words transition-colors ${
                      isCorrectVal 
                        ? 'bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-950 dark:text-emerald-200' 
                        : isPairCorrect 
                        ? 'bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-950 dark:text-emerald-200 ring-1 ring-emerald-400/30'
                        : 'bg-rose-50/90 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900 text-rose-950 dark:text-rose-200'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      <span className="font-extrabold text-blue-900 dark:text-blue-300 break-words">{lText}</span>
                      <span className="text-slate-400 font-black">➔</span>
                      <span className="font-extrabold text-purple-900 dark:text-purple-300 break-words">{rText}</span>
                    </div>
                    {!isCorrectVal && (
                      <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-md flex-shrink-0 flex items-center gap-0.5 ${
                        isPairCorrect 
                          ? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300' 
                          : 'bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300'
                      }`}>
                        {isPairCorrect ? '✓ Correct' : '✗ Incorrect'}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          );
        }
      } catch(e) {}
    }

    if (qa.question_type === 'FITB') {
      try {
        const parsed = typeof rawVal === 'string' ? JSON.parse(rawVal) : rawVal;
        if (Array.isArray(parsed)) {
          return (
            <div className="flex flex-wrap gap-1.5 mt-1">
              {parsed.map((blk: any, bIdx: number) => (
                <span key={bIdx} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-bold border border-slate-200 text-xs break-words">
                  <span className="text-slate-400 text-[10px]">[{bIdx + 1}]</span> {String(blk)}
                </span>
              ))}
            </div>
          );
        }
      } catch(e) {}
    }

    return <span className="font-black break-words whitespace-pre-wrap">{rawVal}</span>;
  };

  if (!isAuthenticated) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] px-4">
        <div className="w-full max-w-md bg-white dark:bg-[#111827] rounded-3xl shadow-xl dark:shadow-2xl dark:shadow-blue-950/20 overflow-hidden border border-slate-200/80 dark:border-slate-800 p-8 transition-colors">
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-primary-50 dark:bg-primary-950/60 rounded-2xl flex items-center justify-center mx-auto mb-4 text-primary-600 dark:text-primary-400 border border-primary-100 dark:border-primary-900/60">
              <Lock size={32} />
            </div>
            <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">Teacher Control Panel</h2>
            <p className="text-slate-500 dark:text-slate-400 text-sm font-medium mt-1">Please enter the teacher master password to proceed</p>
          </div>

          {authError && (
            <div className="bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 p-3.5 rounded-2xl text-xs font-bold mb-6 text-center border border-red-200 dark:border-red-900/60 flex items-center justify-center gap-2">
              <AlertTriangle size={16} /> {authError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">Master Password</label>
              <div className="relative">
                <input
                  type={showAuthPassword ? "text" : "password"}
                  required
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="Enter master password (e.g. ICST)"
                  className="block w-full pl-4 pr-11 py-3.5 bg-slate-50 dark:bg-[#1e293b]/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-2xl focus:ring-2 focus:ring-primary-500 focus:border-primary-500 font-bold text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowAuthPassword(prev => !prev)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 focus:outline-none transition-colors"
                  title={showAuthPassword ? "Hide password" : "Show password"}
                >
                  {showAuthPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              className="w-full bg-primary-600 hover:bg-primary-700 text-white font-extrabold py-3.5 px-4 rounded-2xl transition-all shadow-md shadow-primary-500/20 mt-4 text-sm"
            >
              Access Dashboard
            </button>
          </form>
        </div>
      </div>
    );
  }

  const selectedMonitorExam = examsList.find(e => e.exam_id === selectedMonitorExamId);

  return (
    <div className="space-y-6 pb-20">
      {/* Top Navbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-[#111827] p-4 rounded-2xl shadow-sm border border-slate-200/80 dark:border-slate-800 transition-colors">
        <div className="flex items-center gap-2 overflow-x-auto">
          <button
            onClick={() => setActiveTab('MONITOR')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-extrabold text-sm transition-all ${
              activeTab === 'MONITOR' ? 'bg-primary-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Play size={18} /> Monitor
          </button>
          <button
            onClick={() => setActiveTab('REGISTRATION')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-extrabold text-sm transition-all ${
              activeTab === 'REGISTRATION' ? 'bg-primary-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <UserPlus size={18} /> Registration
          </button>
          <button
            onClick={() => setActiveTab('BATCHES')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-extrabold text-sm transition-all ${
              activeTab === 'BATCHES' ? 'bg-primary-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Layers size={18} /> Batches
          </button>
          <button
            onClick={() => setActiveTab('EXAMS')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-extrabold text-sm transition-all ${
              activeTab === 'EXAMS' ? 'bg-primary-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <BookOpen size={18} /> Exams
          </button>
          <button
            onClick={() => setActiveTab('RESULTS')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-extrabold text-sm transition-all ${
              activeTab === 'RESULTS' ? 'bg-primary-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Award size={18} /> Results
          </button>
        </div>

        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-green-50 dark:bg-green-950/50 text-green-700 dark:text-green-400 text-xs font-bold rounded-full border border-green-200 dark:border-green-800/60">
            <span className="w-2 h-2 rounded-full bg-green-500 animate-ping"></span> LAN Online
          </span>
          <button
            onClick={() => setIsAuthenticated(false)}
            className="text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
          >
            Lock Panel
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 1. MONITOR TAB */}
      {/* ========================================================================= */}
      {activeTab === 'MONITOR' && (
        <div className="space-y-6">
          {/* Exam Selector & Controls */}
          <div className="bg-white dark:bg-[#111827] p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-6 transition-colors">
            <div className="flex flex-wrap items-center gap-4 flex-1 min-w-[320px]">
              {/* Examination Selector */}
              <div className="flex-1 min-w-[240px]">
                <label className="block text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2">
                  Select Active Exam to Monitor
                </label>
                <select
                  value={selectedMonitorExamId}
                  onChange={(e) => handleSelectMonitorExam(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-[#1e293b]/70 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-800 dark:text-slate-100 text-sm focus:ring-2 focus:ring-primary-500"
                >
                  {examsList.map(e => (
                    <option key={e.exam_id} value={e.exam_id} className="dark:bg-[#111827]">
                      {e.title}
                    </option>
                  ))}
                </select>
              </div>

              {/* Target Batch Selector */}
              <div className="flex-1 min-w-[200px]">
                <label className="block text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2">
                  Target Batch <span className="text-red-500">*</span>
                </label>
                <select
                  value={selectedMonitorBatch}
                  onChange={(e) => handleSelectMonitorBatch(e.target.value)}
                  className={`w-full px-4 py-3 bg-slate-50 dark:bg-[#1e293b]/70 border rounded-xl font-bold text-sm focus:ring-2 focus:ring-primary-500 ${
                    !selectedMonitorBatch 
                      ? 'border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-400 bg-amber-50/40 dark:bg-amber-950/20' 
                      : 'border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'
                  }`}
                >
                  {currentExamAssignedBatches.length > 1 && (
                    <option value="" className="dark:bg-[#111827]">-- Select Target Batch --</option>
                  )}
                  {currentExamAssignedBatches.map(b => (
                    <option key={b} value={b} className="dark:bg-[#111827]">
                      {b}
                    </option>
                  ))}
                  {currentExamAssignedBatches.length === 0 && (
                    <option value="" className="dark:bg-[#111827]">No batches assigned</option>
                  )}
                </select>
              </div>
            </div>

            {selectedMonitorExam && (
              <div className="flex flex-wrap items-center gap-3">
                <div className="bg-slate-50 dark:bg-[#1e293b]/70 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-center">
                  <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">Remaining Time</p>
                  <p className="text-xl font-black text-slate-800 dark:text-white">
                    {!selectedMonitorBatch ? '--:--' : formatTimer(examSecondsLeft, monitorBatchStatus)}
                  </p>
                </div>

                {selectedMonitorBatch && (
                  <button
                    type="button"
                    onClick={handleToggleFullscreenPolicy}
                    title={fullscreenEnforced ? 'Disable fullscreen enforcement for this batch' : 'Enable fullscreen enforcement for this batch'}
                    className={`px-3.5 py-2 rounded-xl font-bold text-xs flex items-center gap-2 transition-all border shadow-sm ${
                      fullscreenEnforced
                        ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100'
                        : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    <Maximize2 size={15} />
                    <span>Fullscreen:</span>
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-black tracking-wide ${
                      fullscreenEnforced ? 'bg-indigo-600 text-white' : 'bg-slate-300 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                    }`}>
                      {fullscreenEnforced ? 'ON' : 'OFF'}
                    </span>
                  </button>
                )}

                {monitorBatchStatus === 'CREATED' && (
                  <>
                    <button
                      onClick={triggerInitializeExam}
                      disabled={isInitializingRun}
                      className="bg-primary-600 hover:bg-primary-700 disabled:opacity-60 text-white font-bold px-4 py-2.5 rounded-xl text-sm flex items-center gap-2 shadow-sm transition-all"
                    >
                      {isInitializingRun ? <Loader2 size={16} className="animate-spin" /> : <RotateCcw size={16} />}
                      <span>{isInitializingRun ? 'Initializing...' : 'Initialize Exam'}</span>
                    </button>
                    <button
                      onClick={handleStartExam}
                      className="bg-green-600 hover:bg-green-700 text-white font-bold px-5 py-2.5 rounded-xl text-sm flex items-center gap-2 shadow-md transition-all transform hover:scale-105"
                    >
                      <Play size={16} /> Start Exam
                    </button>
                  </>
                )}

                {monitorBatchStatus === 'STARTED' && (
                  <>
                    <button
                      onClick={handlePauseExam}
                      className="bg-amber-500 hover:bg-amber-600 text-white font-bold px-4 py-2.5 rounded-xl text-sm flex items-center gap-2 shadow-sm transition-all"
                    >
                      <Lock size={16} /> Pause Exam
                    </button>
                    <button
                      onClick={handleStopExam}
                      className="bg-red-600 hover:bg-red-700 text-white font-bold px-4 py-2.5 rounded-xl text-sm flex items-center gap-2 shadow-sm transition-all"
                    >
                      <Square size={16} /> Stop Exam
                    </button>
                  </>
                )}

                {monitorBatchStatus === 'PAUSED' && (
                  <>
                    <button
                      onClick={handleResumeExam}
                      className="bg-green-600 hover:bg-green-700 text-white font-bold px-4 py-2.5 rounded-xl text-sm flex items-center gap-2 shadow-sm transition-all"
                    >
                      <Play size={16} /> Resume Exam
                    </button>
                    <button
                      onClick={handleStopExam}
                      className="bg-red-600 hover:bg-red-700 text-white font-bold px-4 py-2.5 rounded-xl text-sm flex items-center gap-2 shadow-sm transition-all"
                    >
                      <Square size={16} /> Stop Exam
                    </button>
                  </>
                )}

                {monitorBatchStatus === 'ENDED' && (
                  <button
                    onClick={triggerNewAttempt}
                    disabled={isInitializingRun}
                    className="bg-slate-800 dark:bg-slate-700 hover:bg-black dark:hover:bg-slate-600 disabled:opacity-60 text-white font-bold px-4 py-2.5 rounded-xl text-sm flex items-center gap-2 shadow-sm transition-all"
                  >
                    {isInitializingRun ? <Loader2 size={16} className="animate-spin text-primary-400" /> : <RotateCcw size={16} />}
                    <span>{isInitializingRun ? 'Preparing New Attempt...' : 'New Attempt / Retest'}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Student Live Monitor Section */}
          <div className="bg-white dark:bg-[#111827] p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-800 relative overflow-hidden transition-colors">
            {isInitializingRun && (
              <div className="absolute inset-0 bg-white/85 dark:bg-[#111827]/85 backdrop-blur-[2px] z-30 flex flex-col items-center justify-center gap-3 animate-fadeIn">
                <Loader2 size={44} className="animate-spin text-primary-600 dark:text-primary-400" />
                <div className="text-center">
                  <h4 className="text-base font-black text-slate-800 dark:text-white">Preparing Fresh Attempt...</h4>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">Generating student sessions & shuffled question sets for {selectedMonitorBatch}</p>
                </div>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <div>
                <h3 className="text-xl font-black text-slate-800 dark:text-white">Student Live Monitor</h3>
                <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 mt-0.5">
                  {selectedMonitorExam ? selectedMonitorExam.title : 'No exam selected'} • Target Batch: <span className="text-primary-600 dark:text-primary-400 font-bold">{selectedMonitorBatch || 'None Selected'}</span> • Status: <span className="font-bold text-slate-700 dark:text-slate-300">{monitorBatchStatus}</span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                {/* Status Legend */}
                <div className="flex items-center gap-3 text-xs font-bold">
                  <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400"><span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-600"></span> Ready</span>
                  <span className="flex items-center gap-1.5 text-blue-700 dark:text-blue-400"><span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span> Logged In</span>
                  <span className="flex items-center gap-1.5 text-green-700 dark:text-green-400"><span className="w-2.5 h-2.5 rounded-full bg-green-500"></span> Examinee</span>
                  <span className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400"><span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span> Paused</span>
                  <span className="flex items-center gap-1.5 text-purple-700 dark:text-purple-400"><span className="w-2.5 h-2.5 rounded-full bg-purple-500"></span> Completed</span>
                </div>

                {/* View Toggle (Icons only: Card View / List View) */}
                <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => handleSetMonitorViewMode('card')}
                    title="Card View"
                    aria-label="Card View"
                    className={`p-1.5 rounded-lg transition-all ${
                      monitorViewMode === 'card'
                        ? 'bg-white dark:bg-slate-700 text-primary-600 dark:text-primary-400 shadow-sm'
                        : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                    }`}
                  >
                    <LayoutGrid size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetMonitorViewMode('list')}
                    title="List View"
                    aria-label="List View"
                    className={`p-1.5 rounded-lg transition-all ${
                      monitorViewMode === 'list'
                        ? 'bg-white dark:bg-slate-700 text-primary-600 dark:text-primary-400 shadow-sm'
                        : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                    }`}
                  >
                    <List size={18} />
                  </button>
                </div>
              </div>
            </div>

            {!selectedMonitorBatch ? (
              <div className="p-12 text-center text-amber-800 dark:text-amber-300 bg-amber-50/60 dark:bg-amber-950/30 rounded-2xl border border-dashed border-amber-200 dark:border-amber-800 font-bold">
                Please select a <span className="underline">Target Batch</span> from the dropdown above to view and control examinees.
              </div>
            ) : studentsSession.length === 0 ? (
              <div className="p-12 text-center text-slate-400 dark:text-slate-500 font-bold bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700">
                No examinees initialized for {selectedMonitorBatch} yet. Click &quot;Initialize Exam&quot; to assign passwords and prepare sessions.
              </div>
            ) : monitorViewMode === 'list' ? (
              /* ================= LIST VIEW ================= */
              <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                      <th className="py-3.5 px-4">Student ID</th>
                      <th className="py-3.5 px-4">Student Name</th>
                      <th className="py-3.5 px-4">Batch</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4 text-center">Violations</th>
                      <th className="py-3.5 px-4">Password</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 bg-white dark:bg-[#111827] font-medium">
                    {studentsSession.map((st) => {
                      let statusBadge = 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700';
                      if (st.status === 'LOGGED_IN') {
                        statusBadge = 'bg-blue-100 dark:bg-blue-950/80 text-blue-800 dark:text-blue-300 border-blue-300 dark:border-blue-700';
                      } else if (st.status === 'EXAMINEE') {
                        statusBadge = 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700';
                      } else if (st.status === 'PAUSED') {
                        statusBadge = 'bg-amber-100 dark:bg-amber-950/80 text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-700 animate-pulse';
                      } else if (st.status === 'COMPLETED') {
                        statusBadge = 'bg-purple-100 dark:bg-purple-950/80 text-purple-800 dark:text-purple-300 border-purple-300 dark:border-purple-700';
                      }

                      return (
                        <tr key={st.session_id ? `${st.student_id}-${st.session_id}` : st.student_id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="py-3.5 px-4 font-mono font-bold text-slate-500 dark:text-slate-400 text-xs">
                            {st.student_id}
                          </td>
                          <td className="py-3.5 px-4 font-extrabold text-slate-800 dark:text-slate-100">
                            {st.name}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-700">
                              {st.batch || selectedMonitorBatch || '-'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className={`text-[11px] font-black uppercase px-2.5 py-1 rounded-full border ${statusBadge}`}>
                              {st.status || 'READY'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <span className={`font-extrabold text-xs px-2 py-0.5 rounded-md ${
                              (st.tab_violation_count || 0) > 0 ? 'bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 font-black' : 'text-slate-400 dark:text-slate-500'
                            }`}>
                              {st.tab_violation_count || 0}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            {st.password_provided ? (
                              <span className="font-mono font-black text-slate-700 dark:text-slate-200 text-xs bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-200/60 dark:border-slate-700">
                                {st.password_provided}
                              </span>
                            ) : (
                              <span className="text-slate-400 dark:text-slate-500 text-xs italic">Not generated</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {st.session_id && st.status !== 'COMPLETED' && (st.status === 'PAUSED' || (st.tab_violation_count || 0) > 0) && (
                                <button
                                  onClick={() => handleUnpauseStudent(st.session_id)}
                                  title="Unlock student exam workspace"
                                  className="px-2.5 py-1 bg-amber-500 hover:bg-amber-600 text-white font-bold text-[11px] rounded-lg flex items-center gap-1 shadow-sm transition-colors"
                                >
                                  <Unlock size={12} /> Unlock
                                </button>
                              )}
                              {st.session_id && st.status !== 'COMPLETED' && (
                                <button
                                  onClick={() => setStudentToEnd(st)}
                                  title="End this student's examination"
                                  className="px-2.5 py-1 bg-red-50 dark:bg-red-950/50 hover:bg-red-100 dark:hover:bg-red-900/60 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800 font-bold text-[11px] rounded-lg flex items-center gap-1 shadow-sm transition-colors"
                                >
                                  <Square size={12} /> End Exam
                                </button>
                              )}
                              {!st.session_id && (
                                <button
                                  onClick={() => triggerInitializeStudent(st.student_id)}
                                  className="px-2.5 py-1 bg-primary-600 hover:bg-primary-700 text-white font-bold text-[11px] rounded-lg shadow-sm transition-colors"
                                >
                                  Init
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              /* ================= CARD VIEW (DEFAULT) ================= */
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {studentsSession.map((st) => {
                  let statusBg = 'bg-slate-50/50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800';
                  let statusBadge = 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-300 border border-slate-300 dark:border-slate-700';

                  if (st.status === 'LOGGED_IN') {
                    statusBg = 'bg-blue-50/50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800/80';
                    statusBadge = 'bg-blue-100 dark:bg-blue-950/80 text-blue-800 dark:text-blue-300 border border-blue-300 dark:border-blue-700';
                  } else if (st.status === 'EXAMINEE') {
                    statusBg = 'bg-green-50/50 dark:bg-green-950/20 border-green-200 dark:border-green-800/80';
                    statusBadge = 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700';
                  } else if (st.status === 'PAUSED') {
                    statusBg = 'bg-amber-50/50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700/80';
                    statusBadge = 'bg-amber-100 dark:bg-amber-950/80 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-700 animate-pulse';
                  } else if (st.status === 'COMPLETED') {
                    statusBg = 'bg-purple-50/50 dark:bg-purple-950/20 border-purple-200 dark:border-purple-800/80';
                    statusBadge = 'bg-purple-100 dark:bg-purple-950/80 text-purple-800 dark:text-purple-300 border border-purple-300 dark:border-purple-700';
                  }

                  return (
                    <div key={st.session_id ? `${st.student_id}-${st.session_id}` : st.student_id} className={`p-4 rounded-2xl border transition-all ${statusBg}`}>
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <span className="text-xs font-black text-slate-400 dark:text-slate-500">ID: {st.student_id}</span>
                          <h4 className="font-extrabold text-slate-800 dark:text-white text-base leading-snug">{st.name}</h4>
                          {st.batch && <span className="text-[10px] font-bold bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded-full">{st.batch}</span>}
                        </div>
                        <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${statusBadge}`}>
                          {st.status || 'READY'}
                        </span>
                      </div>

                      {st.password_provided && (
                        <div className="bg-white/80 dark:bg-[#1e293b] p-2 rounded-xl border border-slate-200/60 dark:border-slate-700 my-2 text-xs">
                          <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase block">Password</span>
                          <span className="font-mono font-black text-slate-700 dark:text-slate-200">{st.password_provided}</span>
                        </div>
                      )}

                      <div className="flex items-center justify-between mt-3 pt-2 border-t border-slate-200/50 dark:border-slate-700/50 text-xs">
                        <span className="font-bold text-slate-500 dark:text-slate-400">Violations: <b className="text-red-500">{st.tab_violation_count || 0}</b></span>
                        
                        <div className="flex items-center gap-1.5">
                          {st.session_id && st.status !== 'COMPLETED' && (st.status === 'PAUSED' || (st.tab_violation_count || 0) > 0) && (
                            <button
                              onClick={() => handleUnpauseStudent(st.session_id)}
                              title="Unlock student exam workspace"
                              className="px-2.5 py-1 bg-amber-500 hover:bg-amber-600 text-white font-bold text-[11px] rounded-lg flex items-center gap-1 shadow-sm transition-colors"
                            >
                              <Unlock size={12} /> Unlock
                            </button>
                          )}
                          {st.session_id && st.status !== 'COMPLETED' && (
                            <button
                              onClick={() => setStudentToEnd(st)}
                              title="End this student's examination"
                              className="px-2.5 py-1 bg-red-50 dark:bg-red-950/50 hover:bg-red-100 dark:hover:bg-red-900/60 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800 font-bold text-[11px] rounded-lg flex items-center gap-1 shadow-sm transition-colors"
                            >
                              <Square size={12} /> End Exam
                            </button>
                          )}
                          {!st.session_id && (
                            <button
                              onClick={() => triggerInitializeStudent(st.student_id)}
                              className="px-2.5 py-1 bg-primary-600 hover:bg-primary-700 text-white font-bold text-[11px] rounded-lg shadow-sm"
                            >
                              Init
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. REGISTRATION TAB */}
      {/* ========================================================================= */}
      {activeTab === 'REGISTRATION' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Add / Edit Student Form */}
          <div className="bg-white dark:bg-[#111827] p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-800 h-fit transition-colors">
            <h3 className="text-lg font-black text-slate-800 dark:text-white mb-4 flex items-center gap-2">
              <UserPlus className="text-primary-600 dark:text-primary-400" size={20} />
              {isEditingStudent ? 'Edit Student Details' : 'Register New Student'}
            </h3>

            <form onSubmit={handleCreateStudent} className="space-y-4">
              <div>
                <label className="block text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Student ID (3-Digit)</label>
                <input
                  type="text"
                  required
                  value={newStudent.student_id}
                  onChange={(e) => setNewStudent({ ...newStudent, student_id: e.target.value })}
                  placeholder="e.g. 001, 067"
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#1e293b]/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl font-bold text-sm focus:ring-2 focus:ring-primary-500"
                />
              </div>

              <div>
                <label className="block text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Student Full Name</label>
                <input
                  type="text"
                  required
                  value={newStudent.name}
                  onChange={(e) => setNewStudent({ ...newStudent, name: e.target.value })}
                  placeholder="e.g. Rahul Sharma"
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#1e293b]/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl font-bold text-sm focus:ring-2 focus:ring-primary-500"
                />
              </div>

              <div>
                <label className="block text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Phone Number</label>
                <input
                  type="text"
                  required
                  value={newStudent.phone_no}
                  onChange={(e) => setNewStudent({ ...newStudent, phone_no: e.target.value })}
                  placeholder="e.g. 9876543210"
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#1e293b]/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl font-bold text-sm focus:ring-2 focus:ring-primary-500"
                />
              </div>

              <div>
                <label className="block text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Class / Standard</label>
                <select
                  value={newStudent.student_class}
                  onChange={(e) => setNewStudent({ ...newStudent, student_class: e.target.value })}
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#1e293b]/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl font-bold text-sm focus:ring-2 focus:ring-primary-500"
                >
                  {CLASSES.map(c => <option key={c} value={c} className="dark:bg-[#111827]">{c}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Assigned Batch</label>
                <select
                  value={newStudent.batch}
                  onChange={(e) => setNewStudent({ ...newStudent, batch: e.target.value })}
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#1e293b]/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl font-bold text-sm focus:ring-2 focus:ring-primary-500"
                >
                  {batchesList.map(b => <option key={b.batch_id} value={b.name} className="dark:bg-[#111827]">{b.name}</option>)}
                </select>
              </div>

              <div className="flex gap-2 pt-2">
                {isEditingStudent && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingStudent(false);
                      setNewStudent({ student_id: '', name: '', phone_no: '', student_class: 'Class 5', batch: batchesList[0]?.name || DEFAULT_BATCHES[0] });
                    }}
                    className="flex-1 px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-xl text-sm transition-colors"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  className="flex-1 px-4 py-2.5 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-xl text-sm shadow-sm"
                >
                  {isEditingStudent ? 'Update Student' : 'Save Student'}
                </button>
              </div>
            </form>
          </div>

          {/* Student List */}
          <div className="lg:col-span-2 bg-white dark:bg-[#111827] p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-800 transition-colors">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <div>
                <h3 className="text-lg font-black text-slate-800 dark:text-white">All Registered Students</h3>
                <p className="text-xs font-bold text-slate-400 dark:text-slate-500">Total: {students.length} students</p>
              </div>
              <div className="flex items-center gap-3">
                {/* View Mode Toggle */}
                <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                  <button
                    onClick={() => setStudentsViewMode('list')}
                    title="List View"
                    className={`p-1.5 rounded-lg transition-all ${
                      studentsViewMode === 'list' ? 'bg-white dark:bg-slate-700 text-primary-600 dark:text-primary-400 shadow-sm' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                    }`}
                  >
                    <List size={18} />
                  </button>
                  <button
                    onClick={() => setStudentsViewMode('card')}
                    title="Card View"
                    className={`p-1.5 rounded-lg transition-all ${
                      studentsViewMode === 'card' ? 'bg-white dark:bg-slate-700 text-primary-600 dark:text-primary-400 shadow-sm' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                    }`}
                  >
                    <LayoutGrid size={18} />
                  </button>
                </div>

                <div className="relative w-56 sm:w-64">
                  <Search className="absolute left-3 top-2.5 text-slate-400 dark:text-slate-500" size={16} />
                  <input
                    type="text"
                    placeholder="Search name, ID or batch..."
                    value={searchStudentQuery}
                    onChange={(e) => setSearchStudentQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-[#1e293b]/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl text-sm font-medium focus:ring-2 focus:ring-primary-500"
                  />
                </div>
              </div>
            </div>

            {studentsViewMode === 'list' ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                      <th className="pb-3 px-3">Roll ID</th>
                      <th className="pb-3 px-3">Name</th>
                      <th className="pb-3 px-3">Batch</th>
                      <th className="pb-3 px-3">Class</th>
                      <th className="pb-3 px-3">Phone</th>
                      <th className="pb-3 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {students
                      .filter(s => 
                        s.name.toLowerCase().includes(searchStudentQuery.toLowerCase()) ||
                        s.student_id.includes(searchStudentQuery) ||
                        (s.batch && s.batch.toLowerCase().includes(searchStudentQuery.toLowerCase()))
                      )
                      .map(s => (
                        <tr key={s.student_id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="py-3 px-3 font-mono font-black text-slate-800 dark:text-slate-100">{s.student_id}</td>
                          <td className="py-3 px-3 font-bold text-slate-800 dark:text-slate-100">{s.name}</td>
                          <td className="py-3 px-3">
                            <span className="px-2.5 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold rounded-md border border-slate-200 dark:border-slate-700">
                              {s.batch}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-slate-600 dark:text-slate-400 font-medium">{s.class}</td>
                          <td className="py-3 px-3 text-slate-500 dark:text-slate-400 font-mono text-xs">{s.phone_no}</td>
                          <td className="py-3 px-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => {
                                  setNewStudent({
                                    student_id: s.student_id,
                                    name: s.name,
                                    phone_no: s.phone_no,
                                    student_class: s.class,
                                    batch: s.batch
                                  });
                                  setIsEditingStudent(true);
                                }}
                                title="Edit Student"
                                className="p-1.5 text-slate-400 hover:text-primary-600 hover:bg-primary-50 dark:hover:bg-slate-800 rounded-lg transition-colors"
                              >
                                <Edit size={16} />
                              </button>
                              <button
                                onClick={() => handleDeleteStudent(s.student_id)}
                                title="Delete Student"
                                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            ) : (
              /* Card Grid View */
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {students
                  .filter(s => 
                    s.name.toLowerCase().includes(searchStudentQuery.toLowerCase()) ||
                    s.student_id.includes(searchStudentQuery) ||
                    (s.batch && s.batch.toLowerCase().includes(searchStudentQuery.toLowerCase()))
                  )
                  .map(s => (
                    <div key={s.student_id} className="p-4 rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-[#151f32] hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-all flex flex-col justify-between">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div>
                          <span className="font-mono text-[11px] font-black bg-primary-50 dark:bg-primary-950/60 text-primary-700 dark:text-primary-400 px-2 py-0.5 rounded-md border border-primary-100 dark:border-primary-900/60 inline-block mb-1">
                            ID: {s.student_id}
                          </span>
                          <h4 className="font-extrabold text-slate-800 dark:text-white text-sm leading-tight">{s.name}</h4>
                          <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 font-mono mt-0.5">{s.phone_no}</p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => {
                              setNewStudent({
                                student_id: s.student_id,
                                name: s.name,
                                phone_no: s.phone_no,
                                student_class: s.class,
                                batch: s.batch
                              });
                              setIsEditingStudent(true);
                            }}
                            title="Edit Student"
                            className="p-1.5 text-slate-400 hover:text-primary-600 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-colors"
                          >
                            <Edit size={16} />
                          </button>
                          <button
                            onClick={() => handleDeleteStudent(s.student_id)}
                            title="Delete Student"
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-colors"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 dark:border-slate-800 text-xs font-bold mt-1">
                        <span className="text-slate-500 dark:text-slate-400">{s.class}</span>
                        <span className="bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2.5 py-0.5 rounded-full text-[10px] font-black border border-slate-200 dark:border-slate-700">
                          {s.batch}
                        </span>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. BATCHES MANAGEMENT TAB */}
      {/* ========================================================================= */}
      {activeTab === 'BATCHES' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-[#111827] p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-800 transition-colors">
            <div>
              <h3 className="text-xl font-black text-slate-800 dark:text-white">Batch Management</h3>
              <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 mt-0.5">Create, edit, rename batches and organize students</p>
            </div>
            <div className="flex items-center gap-3">
              {/* View Mode Toggle */}
              <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                <button
                  onClick={() => setBatchesViewMode('list')}
                  title="List View"
                  className={`p-1.5 rounded-lg transition-all ${
                    batchesViewMode === 'list' ? 'bg-white dark:bg-slate-700 text-primary-600 dark:text-primary-400 shadow-sm' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                  }`}
                >
                  <List size={18} />
                </button>
                <button
                  onClick={() => setBatchesViewMode('card')}
                  title="Card View"
                  className={`p-1.5 rounded-lg transition-all ${
                    batchesViewMode === 'card' ? 'bg-white dark:bg-slate-700 text-primary-600 dark:text-primary-400 shadow-sm' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                  }`}
                >
                  <LayoutGrid size={18} />
                </button>
              </div>

              <div className="relative w-56 sm:w-64">
                <Search className="absolute left-3 top-2.5 text-slate-400 dark:text-slate-500" size={16} />
                <input
                  type="text"
                  placeholder="Search batch..."
                  value={batchSearchQuery}
                  onChange={(e) => setBatchSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-[#1e293b]/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl text-sm font-medium focus:ring-2 focus:ring-primary-500"
                />
              </div>
              <button
                onClick={() => setCreatingBatch(true)}
                className="bg-primary-600 hover:bg-primary-700 text-white font-bold px-4 py-2.5 rounded-xl text-sm flex items-center gap-2 shadow-sm"
              >
                <Plus size={18} /> New Batch
              </button>
            </div>
          </div>

          {batchesViewMode === 'card' ? (
            /* Batches Grid View */
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {batchesList
                .filter(b => b.name.toLowerCase().includes(batchSearchQuery.toLowerCase()))
                .map(batch => (
                  <div key={batch.batch_id} className="bg-white dark:bg-[#111827] p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between hover:shadow-md transition-all">
                    <div>
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <h4 className="text-lg font-black text-slate-800 dark:text-white">{batch.name}</h4>
                          <span className="text-xs font-bold text-slate-400 dark:text-slate-500">{batch.course_class || 'Class Standard'} • Session {batch.session || '2026'}</span>
                        </div>
                        <span className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-full ${
                          batch.status === 'ACTIVE' ? 'bg-green-100 dark:bg-green-950/60 text-green-700 dark:text-green-400 border border-green-200 dark:border-green-800' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
                        }`}>
                          {batch.status}
                        </span>
                      </div>

                      {batch.description && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium line-clamp-2 mb-4">{batch.description}</p>
                      )}

                      <div className="flex items-center gap-2 bg-slate-50 dark:bg-[#1e293b]/70 p-3 rounded-2xl mb-4 border border-slate-100 dark:border-slate-700">
                        <Users size={18} className="text-primary-600 dark:text-primary-400" />
                        <span className="text-sm font-extrabold text-slate-700 dark:text-slate-200">{batch.student_count || 0} Students Assigned</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
                      <button
                        onClick={() => openViewBatchStudents(batch)}
                        className="text-xs font-bold text-primary-600 dark:text-primary-400 hover:text-primary-700 flex items-center gap-1"
                      >
                        <Eye size={14} /> View Students
                      </button>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setEditingBatch(batch)}
                          className="p-1.5 text-slate-400 hover:text-primary-600 hover:bg-primary-50 dark:hover:bg-slate-800 rounded-lg transition-colors"
                        >
                          <Edit size={16} />
                        </button>
                        <button
                          onClick={() => handleDeleteBatch(batch.batch_id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          ) : (
            /* Batches Table View */
            <div className="bg-white dark:bg-[#111827] p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-800 overflow-x-auto transition-colors">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                    <th className="pb-3 px-3">Batch Name</th>
                    <th className="pb-3 px-3">Class / Course</th>
                    <th className="pb-3 px-3">Session</th>
                    <th className="pb-3 px-3">Students</th>
                    <th className="pb-3 px-3">Status</th>
                    <th className="pb-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {batchesList
                    .filter(b => b.name.toLowerCase().includes(batchSearchQuery.toLowerCase()))
                    .map(batch => (
                      <tr key={batch.batch_id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-3.5 px-3 font-bold text-slate-800 dark:text-slate-100">
                          {batch.name}
                          {batch.description && <p className="text-xs text-slate-400 dark:text-slate-500 font-normal line-clamp-1">{batch.description}</p>}
                        </td>
                        <td className="py-3.5 px-3 text-slate-600 dark:text-slate-400 font-medium">{batch.course_class || 'Class 5'}</td>
                        <td className="py-3.5 px-3 text-slate-600 dark:text-slate-400 font-medium">{batch.session || '2026'}</td>
                        <td className="py-3.5 px-3">
                          <span className="px-2.5 py-0.5 bg-primary-50 dark:bg-primary-950/60 text-primary-700 dark:text-primary-400 text-xs font-black rounded-md border border-primary-100 dark:border-primary-900/60">
                            {batch.student_count || 0} students
                          </span>
                        </td>
                        <td className="py-3.5 px-3">
                          <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${
                            batch.status === 'ACTIVE' ? 'bg-green-100 dark:bg-green-950/60 text-green-700 dark:text-green-400 border border-green-200 dark:border-green-800' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
                          }`}>
                            {batch.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => openViewBatchStudents(batch)}
                              title="View Students"
                              className="px-2.5 py-1 bg-primary-50 dark:bg-primary-950/60 hover:bg-primary-100 dark:hover:bg-primary-900/60 text-primary-700 dark:text-primary-400 text-xs font-bold rounded-lg transition-colors flex items-center gap-1 border border-primary-100 dark:border-primary-900/60"
                            >
                              <Eye size={13} /> View
                            </button>
                            <button
                              onClick={() => setEditingBatch(batch)}
                              title="Edit Batch"
                              className="p-1.5 text-slate-400 hover:text-primary-600 hover:bg-primary-50 dark:hover:bg-slate-800 rounded-lg transition-colors"
                            >
                              <Edit size={16} />
                            </button>
                            <button
                              onClick={() => handleDeleteBatch(batch.batch_id)}
                              title="Delete Batch"
                              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Create Batch Modal */}
          {creatingBatch && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
              <div className="bg-white dark:bg-[#111827] rounded-3xl p-8 max-w-md w-full shadow-2xl border border-slate-200 dark:border-slate-800 animate-fadeIn">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-xl font-black text-slate-800 dark:text-white">Create New Batch</h3>
                  <button onClick={() => setCreatingBatch(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"><X size={20}/></button>
                </div>
                <form onSubmit={handleCreateBatch} className="space-y-4">
                  <div>
                    <label className="block text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Batch Name</label>
                    <input
                      type="text"
                      required
                      value={newBatchForm.name}
                      onChange={(e) => setNewBatchForm({ ...newBatchForm, name: e.target.value })}
                      placeholder="e.g. IX,X Batch 3"
                      className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#1e293b]/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl font-bold text-sm focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Class / Course</label>
                    <input
                      type="text"
                      value={newBatchForm.course_class}
                      onChange={(e) => setNewBatchForm({ ...newBatchForm, course_class: e.target.value })}
                      placeholder="e.g. Class 9, 10"
                      className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#1e293b]/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl font-bold text-sm focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Academic Session</label>
                    <input
                      type="text"
                      value={newBatchForm.session}
                      onChange={(e) => setNewBatchForm({ ...newBatchForm, session: e.target.value })}
                      placeholder="e.g. 2026-2027"
                      className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#1e293b]/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl font-bold text-sm focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Description</label>
                    <textarea
                      value={newBatchForm.description}
                      onChange={(e) => setNewBatchForm({ ...newBatchForm, description: e.target.value })}
                      rows={2}
                      placeholder="Optional notes or schedule..."
                      className="w-full px-4 py-2 bg-slate-50 dark:bg-[#1e293b]/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl font-medium text-sm focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                  <div className="flex gap-3 pt-4">
                    <button type="button" onClick={() => setCreatingBatch(false)} className="flex-1 px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-xl text-sm transition-colors">Cancel</button>
                    <button type="submit" className="flex-1 px-4 py-2.5 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-xl shadow-md">Create Batch</button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Edit Batch Modal */}
          {editingBatch && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
              <div className="bg-white dark:bg-[#111827] rounded-3xl p-8 max-w-md w-full shadow-2xl border border-slate-200 dark:border-slate-800 animate-fadeIn">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-xl font-black text-slate-800 dark:text-white">Edit / Rename Batch</h3>
                  <button onClick={() => setEditingBatch(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"><X size={20}/></button>
                </div>
                <form onSubmit={handleUpdateBatch} className="space-y-4">
                  <div>
                    <label className="block text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Batch Name (Rename)</label>
                    <input
                      type="text"
                      required
                      value={editingBatch.name}
                      onChange={(e) => setEditingBatch({ ...editingBatch, name: e.target.value })}
                      className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#1e293b]/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl font-bold text-sm focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Class / Course</label>
                    <input
                      type="text"
                      value={editingBatch.course_class || ''}
                      onChange={(e) => setEditingBatch({ ...editingBatch, course_class: e.target.value })}
                      className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#1e293b]/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl font-bold text-sm focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Status</label>
                    <select
                      value={editingBatch.status}
                      onChange={(e) => setEditingBatch({ ...editingBatch, status: e.target.value })}
                      className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#1e293b]/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl font-bold text-sm focus:ring-2 focus:ring-primary-500"
                    >
                      <option value="ACTIVE" className="dark:bg-[#111827]">ACTIVE</option>
                      <option value="INACTIVE" className="dark:bg-[#111827]">INACTIVE</option>
                    </select>
                  </div>
                  <div className="flex gap-3 pt-4">
                    <button type="button" onClick={() => setEditingBatch(null)} className="flex-1 px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-xl text-sm transition-colors">Cancel</button>
                    <button type="submit" className="flex-1 px-4 py-2.5 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-xl shadow-md">Save Changes</button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* View Batch Students & Transfer Modal */}
          {viewingBatchStudents && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
              <div className="bg-white dark:bg-[#111827] rounded-3xl p-8 max-w-3xl w-full shadow-2xl border border-slate-200 dark:border-slate-800 max-h-[85vh] flex flex-col animate-fadeIn">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-xl font-black text-slate-800 dark:text-white">Students in {viewingBatchStudents.name}</h3>
                    <p className="text-xs font-bold text-slate-400 dark:text-slate-500">{batchStudents.length} total enrolled student(s)</p>
                  </div>
                  <button onClick={() => setViewingBatchStudents(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"><X size={20}/></button>
                </div>

                {/* Transfer Bar */}
                <div className="bg-slate-50 dark:bg-[#1e293b]/70 p-4 rounded-2xl mb-4 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                    Selected: <b className="text-primary-600 dark:text-primary-400 font-black">{selectedStudentsToMove.length}</b> student(s)
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={targetMoveBatch}
                      onChange={(e) => setTargetMoveBatch(e.target.value)}
                      className="px-3 py-1.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold bg-white dark:bg-[#111827] text-slate-800 dark:text-white"
                    >
                      <option value="">Select Destination Batch...</option>
                      {batchesList
                        .filter(b => b.name !== viewingBatchStudents.name)
                        .map(b => <option key={b.batch_id} value={b.name}>{b.name}</option>)}
                    </select>
                    <button
                      onClick={handleMoveStudents}
                      disabled={!targetMoveBatch || selectedStudentsToMove.length === 0}
                      className="px-4 py-1.5 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-sm flex items-center gap-1"
                    >
                      <ArrowRightLeft size={14} /> Move Selected
                    </button>
                  </div>
                </div>

                {/* Student Table */}
                <div className="overflow-y-auto flex-1 border border-slate-100 dark:border-slate-800 rounded-2xl">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 dark:bg-[#151f32] sticky top-0">
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                        <th className="p-3 w-10">
                          <input
                            type="checkbox"
                            checked={selectedStudentsToMove.length === batchStudents.length && batchStudents.length > 0}
                            onChange={(e) => {
                              if (e.target.checked) setSelectedStudentsToMove(batchStudents.map(s => s.student_id));
                              else setSelectedStudentsToMove([]);
                            }}
                            className="rounded border-slate-300 dark:border-slate-700 text-primary-600 focus:ring-primary-500"
                          />
                        </th>
                        <th className="p-3">Roll ID</th>
                        <th className="p-3">Name</th>
                        <th className="p-3">Class</th>
                        <th className="p-3">Phone</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {batchStudents.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="p-8 text-center text-slate-400 dark:text-slate-500 font-bold">No students in this batch yet.</td>
                        </tr>
                      ) : (
                        batchStudents.map(s => {
                          const isSelected = selectedStudentsToMove.includes(s.student_id);
                          return (
                            <tr key={s.student_id} className={`hover:bg-slate-50 dark:hover:bg-slate-800/50 ${isSelected ? 'bg-primary-50/50 dark:bg-primary-950/40' : ''}`}>
                              <td className="p-3">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={(e) => {
                                    if (e.target.checked) setSelectedStudentsToMove(prev => [...prev, s.student_id]);
                                    else setSelectedStudentsToMove(prev => prev.filter(id => id !== s.student_id));
                                  }}
                                  className="rounded border-slate-300 dark:border-slate-700 text-primary-600 focus:ring-primary-500"
                                />
                              </td>
                              <td className="p-3 font-mono font-black text-slate-800 dark:text-slate-100">{s.student_id}</td>
                              <td className="p-3 font-bold text-slate-800 dark:text-slate-100">{s.name}</td>
                              <td className="p-3 text-slate-600 dark:text-slate-400">{s.class}</td>
                              <td className="p-3 text-slate-500 dark:text-slate-400 font-mono text-xs">{s.phone_no}</td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. EXAMS & QUESTION BUILDER TAB */}
      {/* ========================================================================= */}
      {activeTab === 'EXAMS' && (
        <div className="space-y-6">
          {!selectedExamIdBuilder ? (
            <div className="bg-white dark:bg-[#111827] p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-800 transition-colors">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                <div>
                  <h3 className="text-xl font-black text-slate-800 dark:text-white">Examination Sets</h3>
                  <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 mt-0.5">Manage question sets and multi-batch assignments</p>
                </div>
                <div className="flex items-center gap-3">
                  {/* View Mode Toggle */}
                  <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                    <button
                      onClick={() => setExamsViewMode('list')}
                      title="List View"
                      className={`p-1.5 rounded-lg transition-all ${
                        examsViewMode === 'list' ? 'bg-white dark:bg-slate-700 text-primary-600 dark:text-primary-400 shadow-sm' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                      }`}
                    >
                      <List size={18} />
                    </button>
                    <button
                      onClick={() => setExamsViewMode('card')}
                      title="Card View"
                      className={`p-1.5 rounded-lg transition-all ${
                        examsViewMode === 'card' ? 'bg-white dark:bg-slate-700 text-primary-600 dark:text-primary-400 shadow-sm' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                      }`}
                    >
                      <LayoutGrid size={18} />
                    </button>
                  </div>

                  <button
                    onClick={() => setCreatingExam(true)}
                    className="bg-primary-600 hover:bg-primary-700 text-white font-bold px-4 py-2.5 rounded-xl text-sm flex items-center gap-2 shadow-sm"
                  >
                    <Plus size={18} /> Create Examination
                  </button>
                </div>
              </div>

              {deleteSuccessToast && (
                <div className="mb-4 p-3.5 bg-green-50 dark:bg-green-950/60 border border-green-200 dark:border-green-800 text-green-800 dark:text-green-300 rounded-2xl text-xs font-bold flex items-center justify-between shadow-sm animate-fade-in">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-green-500"></span>
                    <span>{deleteSuccessToast}</span>
                  </div>
                  <button onClick={() => setDeleteSuccessToast('')} className="text-green-600 hover:text-green-800 font-black"><X size={14}/></button>
                </div>
              )}

              {examsViewMode === 'list' ? (
                /* Exams Table View */
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                        <th className="pb-3 px-3">Title</th>
                        <th className="pb-3 px-3">Assigned Batches</th>
                        <th className="pb-3 px-3">Duration</th>
                        <th className="pb-3 px-3">Full Marks</th>
                        <th className="pb-3 px-3">Status</th>
                        <th className="pb-3 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {examsList.map(e => (
                        <tr key={e.exam_id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="py-3.5 px-3 font-bold text-slate-800 dark:text-slate-100">{e.title}</td>
                          <td className="py-3.5 px-3">
                            <div className="flex flex-wrap gap-1">
                              {e.assigned_batches && e.assigned_batches.length > 0 ? (
                                e.assigned_batches.map(b => (
                                  <span key={b.batch_name} className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold rounded flex items-center gap-1 border border-slate-200 dark:border-slate-700">
                                    {b.batch_name}
                                    {b.shuffle_enabled && <Shuffle size={10} className="text-primary-600 dark:text-primary-400" />}
                                  </span>
                                ))
                              ) : (
                                <span className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold rounded border border-slate-200 dark:border-slate-700">
                                  {e.target_batch}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-3 text-slate-600 dark:text-slate-400 font-medium">{e.duration_minutes} Mins</td>
                          <td className="py-3.5 px-3 font-bold text-slate-700 dark:text-slate-200">{e.full_marks}</td>
                          <td className="py-3.5 px-3">
                            <span className={`px-2.5 py-0.5 text-xs font-black rounded-full uppercase border ${
                              e.status === 'CREATED'
                                ? 'bg-blue-100 dark:bg-blue-950/80 text-blue-800 dark:text-blue-300 border-blue-300 dark:border-blue-700'
                                : e.status === 'STARTED'
                                  ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
                                  : 'bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                            }`}>
                              {e.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => handleDownloadTeacherQuestionPaper(e.exam_id, e.title)}
                                title="Download Full Question Set with Answers (PDF)"
                                disabled={downloadingExamId !== null}
                                className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-lg flex items-center gap-1.5 transition-colors border border-slate-200 dark:border-slate-700 disabled:opacity-60"
                              >
                                {downloadingExamId === e.exam_id ? (
                                  <>
                                    <Loader2 size={14} className="animate-spin text-primary-600 dark:text-primary-400" />
                                    <span>Generating PDF...</span>
                                  </>
                                ) : (
                                  <>
                                    <Download size={14} />
                                    <span>Download Set</span>
                                  </>
                                )}
                              </button>
                              <button
                                onClick={() => setSelectedExamIdBuilder(e.exam_id)}
                                className="px-3.5 py-1.5 bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold rounded-xl shadow-sm transition-all hover:scale-105"
                              >
                                Edit Questions
                              </button>
                              <button
                                onClick={() => handleOpenEditExam(e)}
                                title="Edit Examination Configuration"
                                className="p-1.5 text-slate-400 hover:text-primary-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                              >
                                <Edit size={16} />
                              </button>
                              <button
                                onClick={() => {
                                  setDeleteExamError('');
                                  setConfirmDeleteExam(e);
                                }}
                                title="Delete Examination"
                                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                /* Exams Card Grid View */
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {examsList.map(e => (
                    <div key={e.exam_id} className="p-6 rounded-3xl border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-[#151f32] hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:shadow-md transition-all flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-3">
                          <h4 className="font-black text-slate-800 dark:text-white text-base leading-snug">{e.title}</h4>
                          <span className={`px-2.5 py-0.5 text-[10px] font-black rounded-full uppercase border ${
                            e.status === 'CREATED'
                              ? 'bg-blue-100 dark:bg-blue-950/80 text-blue-800 dark:text-blue-300 border-blue-300 dark:border-blue-700'
                              : e.status === 'STARTED'
                                ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                          }`}>
                            {e.status}
                          </span>
                        </div>

                        <div className="space-y-2 mb-4 text-xs font-bold text-slate-500 dark:text-slate-400">
                          <div className="flex items-center justify-between">
                            <span>Duration:</span>
                            <span className="text-slate-800 dark:text-slate-200">{e.duration_minutes} Minutes</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span>Full Marks:</span>
                            <span className="text-slate-800 dark:text-slate-200">{e.full_marks}</span>
                          </div>
                          <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800">
                            <span className="text-[10px] uppercase text-slate-400 dark:text-slate-500 tracking-wider block mb-1">Batches:</span>
                            <div className="flex flex-wrap gap-1">
                              {e.assigned_batches && e.assigned_batches.length > 0 ? (
                                e.assigned_batches.map(b => (
                                  <span key={b.batch_name} className="px-2 py-0.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-bold rounded-md border border-slate-200 dark:border-slate-700 flex items-center gap-1">
                                    {b.batch_name}
                                    {b.shuffle_enabled && <Shuffle size={10} className="text-primary-600 dark:text-primary-400" />}
                                  </span>
                                ))
                              ) : (
                                <span className="px-2 py-0.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-bold rounded-md border border-slate-200 dark:border-slate-700">
                                  {e.target_batch}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="pt-4 border-t border-slate-200/60 dark:border-slate-800 flex items-center justify-between gap-2">
                        <button
                          onClick={() => handleDownloadTeacherQuestionPaper(e.exam_id, e.title)}
                          title="Download Full Question Set (PDF)"
                          disabled={downloadingExamId !== null}
                          className="px-2.5 py-1.5 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-lg flex items-center gap-1 border border-slate-200 dark:border-slate-700 transition-colors disabled:opacity-60"
                        >
                          {downloadingExamId === e.exam_id ? (
                            <>
                              <Loader2 size={13} className="animate-spin text-primary-600 dark:text-primary-400" />
                              <span>Generating...</span>
                            </>
                          ) : (
                            <>
                              <Download size={13} />
                              <span>PDF</span>
                            </>
                          )}
                        </button>
                        <button
                          onClick={() => setSelectedExamIdBuilder(e.exam_id)}
                          className="px-3 py-1.5 bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold rounded-lg shadow-sm transition-colors"
                        >
                          Edit Questions
                        </button>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleOpenEditExam(e)}
                            title="Edit Exam Config"
                            className="p-1.5 text-slate-400 hover:text-primary-600 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-colors"
                          >
                            <Edit size={16} />
                          </button>
                          <button
                            onClick={() => {
                              setDeleteExamError('');
                              setConfirmDeleteExam(e);
                            }}
                            title="Delete Examination"
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-colors"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            /* Question & Section Builder Screen */
            <div className="space-y-6">
              <div className="flex items-center justify-between bg-white dark:bg-[#111827] p-4 rounded-2xl shadow-sm border border-slate-200/80 dark:border-slate-800 transition-colors">
                <button
                  onClick={() => setSelectedExamIdBuilder(null)}
                  className="flex items-center gap-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-bold text-sm"
                >
                  <ArrowLeft size={18} /> Back to Exam Sets
                </button>
                
                {builderStatus && (
                  <span className="text-xs font-bold text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-950/60 px-3 py-1 rounded-full border border-green-200 dark:border-green-800">
                    {builderStatus}
                  </span>
                )}

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={() => {
                      const exam = examsList.find(e => e.exam_id === selectedExamIdBuilder);
                      if (exam) handleDownloadTeacherQuestionPaper(exam.exam_id, exam.title);
                    }}
                    disabled={downloadingExamId !== null}
                    className="bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-60 text-slate-700 dark:text-slate-200 font-bold px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 transition-all"
                  >
                    {downloadingExamId === selectedExamIdBuilder ? (
                      <>
                        <Loader2 size={14} className="animate-spin text-primary-600 dark:text-primary-400" />
                        <span>Generating PDF...</span>
                      </>
                    ) : (
                      <>
                        <Download size={14} />
                        <span>Download Question Set (PDF)</span>
                      </>
                    )}
                  </button>

                  {/* Publish / Status Control */}
                  {currentBuilderExam?.status === 'DRAFT' ? (
                    isFullyAssigned ? (
                      <button
                        onClick={() => handlePublishExam(selectedExamIdBuilder!)}
                        disabled={isPublishing}
                        className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-black px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 shadow-md shadow-emerald-600/30 transition-all cursor-pointer"
                        title="All marks and questions are assigned! Click to publish."
                      >
                        {isPublishing ? (
                          <>
                            <Loader2 size={14} className="animate-spin text-white" />
                            <span>Publishing...</span>
                          </>
                        ) : (
                          <>
                            <Send size={14} />
                            <span>Publish Exam</span>
                          </>
                        )}
                      </button>
                    ) : (
                      <div className="relative group">
                        <button
                          disabled
                          className="bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 cursor-not-allowed border border-slate-200 dark:border-slate-700"
                        >
                          <Send size={14} />
                          <span>Publish Exam</span>
                        </button>
                        <div className="absolute right-0 top-full mt-2 hidden group-hover:block z-40 w-72 p-3 bg-slate-900 text-white text-xs font-semibold rounded-2xl shadow-xl border border-slate-700">
                          <p className="font-extrabold text-amber-400 flex items-center gap-1.5 mb-1">
                            <AlertTriangle size={14} /> Cannot Publish Yet
                          </p>
                          <p className="text-[11px] text-slate-300 leading-snug">
                            {publishBlockReason}
                          </p>
                        </div>
                      </div>
                    )
                  ) : currentBuilderExam?.status === 'CREATED' ? (
                    <div className="flex items-center gap-2">
                      <span className="bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 text-xs font-black px-3 py-1.5 rounded-xl flex items-center gap-1.5">
                        <CheckCircle2 size={14} className="text-emerald-600 dark:text-emerald-400" />
                        Published (Ready)
                      </span>
                      <button
                        onClick={() => handleUnpublishExam(selectedExamIdBuilder!)}
                        disabled={isPublishing}
                        className="text-xs font-bold text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:underline px-1.5 py-1"
                        title="Revert back to draft if you need to modify sections/questions"
                      >
                        Revert to Draft
                      </button>
                    </div>
                  ) : (
                    <span className="bg-primary-50 dark:bg-primary-950/80 text-primary-700 dark:text-primary-300 border border-primary-200 dark:border-primary-800 text-xs font-black px-3 py-1.5 rounded-xl flex items-center gap-1.5">
                      Status: {currentBuilderExam?.status}
                    </span>
                  )}
                </div>
              </div>

              {/* Sections Bar */}
              <div className="bg-white dark:bg-[#111827] p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-800 transition-colors">
                <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
                  <div>
                    <h4 className="text-sm font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">Examination Sections</h4>
                    {currentBuilderExam && (
                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                        Exam Full Marks: <b className="text-slate-800 dark:text-slate-200">{examFullMarks} Marks</b>
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                      Assigned: <b className="text-slate-900 dark:text-white">{totalAssignedSectionMarks} M</b> / {examFullMarks} M
                    </span>
                    <span className={`text-xs font-extrabold px-3 py-1.5 rounded-xl border flex items-center gap-1.5 ${
                      examMarksLeftToAssign === 0 
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800' 
                        : examMarksLeftToAssign > 0 
                          ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800' 
                          : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800'
                    }`}>
                      Marks Left to Assign: <b>{examMarksLeftToAssign > 0 ? `${examMarksLeftToAssign} Marks` : examMarksLeftToAssign === 0 ? '0 Marks (Fully Assigned)' : `${Math.abs(examMarksLeftToAssign)} Marks Exceeded!`}</b>
                    </span>
                  </div>
                </div>

                {/* Fully Assigned & Ready to Publish Banner */}
                {isFullyAssigned && currentBuilderExam?.status === 'DRAFT' && (
                  <div className="mb-4 p-3.5 bg-gradient-to-r from-emerald-500/15 via-emerald-500/5 to-transparent rounded-2xl border border-emerald-300 dark:border-emerald-800 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                      <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-900/80 text-emerald-600 dark:text-emerald-300 flex items-center justify-center flex-shrink-0">
                        <CheckCircle2 size={18} />
                      </div>
                      <div>
                        <p className="font-black text-sm text-emerald-900 dark:text-emerald-200">Exam Fully Assigned!</p>
                        <p className="text-[11px] text-emerald-700 dark:text-emerald-400">All {examFullMarks} marks and question sets are completely allocated. You can now publish this exam for students.</p>
                      </div>
                    </div>
                    <button
                      onClick={() => handlePublishExam(selectedExamIdBuilder!)}
                      disabled={isPublishing}
                      className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-black px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 shadow-md shadow-emerald-600/30 transition-all flex-shrink-0 cursor-pointer"
                    >
                      {isPublishing ? (
                        <>
                          <Loader2 size={14} className="animate-spin text-white" />
                          <span>Publishing...</span>
                        </>
                      ) : (
                        <>
                          <Send size={14} />
                          <span>Publish Exam Now</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 mb-6">
                  {builderSections.map(sec => {
                    const isActive = activeSectionId === sec.section_id;
                    const totalQ = sec.total_questions_expected && sec.total_questions_expected > 0 
                      ? sec.total_questions_expected 
                      : (sec.questions?.length ? sec.questions.length : 1);
                    const perQ = Math.round(((sec.section_marks || 20) / totalQ) * 100) / 100;
                    const secQuestionsMarks = Math.round((sec.questions || []).reduce((sum, q) => sum + (Number(q.marks) || 0), 0) * 100) / 100;
                    const secMarksLeft = Math.round(((Number(sec.section_marks) || 0) - secQuestionsMarks) * 100) / 100;

                    return (
                      <div
                        key={sec.section_id}
                        onClick={() => setActiveSectionId(sec.section_id)}
                        className={`px-4 py-2.5 rounded-2xl font-bold text-sm transition-all flex items-center gap-2 cursor-pointer select-none ${
                          isActive
                            ? 'bg-primary-600 text-white shadow-md'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        <span>{sec.title}</span>
                        <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${isActive ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'}`}>
                          {sec.questions ? sec.questions.length : 0}/{totalQ} Qs
                        </span>
                        <span className={`text-[10px] uppercase font-black px-1.5 py-0.5 rounded ${isActive ? 'bg-primary-700 text-primary-100' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}>
                          {sec.section_type}
                        </span>
                        <span className={`text-[11px] font-bold ${isActive ? 'text-primary-100' : 'text-slate-500 dark:text-slate-400'}`}>
                          ({sec.section_marks} M • {perQ} M/Q{secMarksLeft > 0 ? ` • ${secMarksLeft} M left` : ''})
                        </span>

                        {/* Edit Section Details Button */}
                        <button
                          type="button"
                          onClick={(e) => handleOpenEditSection(sec, e)}
                          title="Change Section Details & Marks Distribution"
                          className={`p-1 rounded-lg transition-colors ml-1 ${
                            isActive ? 'hover:bg-white/20 text-white' : 'hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300'
                          }`}
                        >
                          <Edit size={14} />
                        </button>

                        {/* Delete Section Button */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDeleteSection(sec);
                          }}
                          title="Delete Section"
                          className={`p-1 rounded-lg transition-colors ${
                            isActive ? 'hover:bg-red-500 hover:text-white text-white/80' : 'hover:bg-red-100 dark:hover:bg-red-950/60 hover:text-red-600 text-slate-400'
                          }`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Edit Section Details Modal */}
                {editingSection && (
                  <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white dark:bg-[#111827] rounded-3xl p-6 max-w-lg w-full shadow-2xl border border-slate-200 dark:border-slate-800 animate-fadeIn">
                      <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 mb-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-10 h-10 rounded-xl bg-primary-50 dark:bg-primary-950/60 text-primary-600 dark:text-primary-400 flex items-center justify-center">
                            <Edit size={20} />
                          </div>
                          <div>
                            <h3 className="text-lg font-black text-slate-800 dark:text-white">Change Section Details</h3>
                            <p className="text-xs font-semibold text-slate-400 dark:text-slate-500">Set total questions & automatically distribute marks evenly</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setEditingSection(null)}
                          className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg"
                        >
                          <X size={20} />
                        </button>
                      </div>

                      <form onSubmit={handleUpdateSection} className="space-y-4">
                        <div>
                          <label className="block text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1.5">
                            Section Title <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            value={editSectionForm.title}
                            onChange={(e) => setEditSectionForm({ ...editSectionForm, title: e.target.value })}
                            placeholder="e.g. Section 1: Multiple Choice Questions"
                            className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#1e293b]/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl text-sm font-bold focus:ring-2 focus:ring-primary-500"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1.5">
                            Question Type
                          </label>
                          <select
                            value={editSectionForm.section_type}
                            onChange={(e) => setEditSectionForm({ ...editSectionForm, section_type: e.target.value })}
                            className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold bg-white dark:bg-[#1e293b]/70 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary-500"
                          >
                            <option value="MCQ" className="dark:bg-[#111827]">Multiple Choice (MCQ)</option>
                            <option value="FITB" className="dark:bg-[#111827]">Fill in the Blanks (FITB)</option>
                            <option value="TF" className="dark:bg-[#111827]">True / False</option>
                            <option value="MATCH" className="dark:bg-[#111827]">Match the Following</option>
                          </select>
                        </div>

                        <div className="grid grid-cols-3 gap-3 bg-slate-50 dark:bg-[#1e293b]/50 p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
                          <div>
                            <label className="block text-[11px] font-black text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
                              Total Questions
                            </label>
                            <input
                              type="number"
                              min="1"
                              required
                              value={editSectionForm.total_questions_expected}
                              onChange={(e) => {
                                const totalQ = parseInt(e.target.value) || 1;
                                const marks = editSectionForm.section_marks || 20;
                                const perQ = Math.round((marks / totalQ) * 100) / 100;
                                setEditSectionForm({ ...editSectionForm, total_questions_expected: totalQ, marks_per_question: perQ });
                              }}
                              className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold bg-white dark:bg-[#111827] text-slate-900 dark:text-white focus:ring-2 focus:ring-primary-500"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-black text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
                              Section Total Marks
                            </label>
                            <input
                              type="number"
                              min="1"
                              required
                              value={editSectionForm.section_marks}
                              onChange={(e) => {
                                const marks = parseFloat(e.target.value) || 0;
                                const totalQ = editSectionForm.total_questions_expected || 1;
                                const perQ = Math.round((marks / totalQ) * 100) / 100;
                                setEditSectionForm({ ...editSectionForm, section_marks: marks, marks_per_question: perQ });
                              }}
                              className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold bg-white dark:bg-[#111827] text-slate-900 dark:text-white focus:ring-2 focus:ring-primary-500"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-black text-primary-700 dark:text-primary-400 uppercase tracking-wider mb-1">
                              Marks / Question
                            </label>
                            <input
                              type="number"
                              step="0.1"
                              min="0.1"
                              required
                              value={editSectionForm.marks_per_question}
                              onChange={(e) => {
                                const perQ = parseFloat(e.target.value) || 1;
                                const totalQ = editSectionForm.total_questions_expected || 1;
                                const totalMarks = Math.round(perQ * totalQ);
                                setEditSectionForm({ ...editSectionForm, marks_per_question: perQ, section_marks: totalMarks });
                              }}
                              className="w-full px-3 py-2 border border-primary-300 dark:border-primary-700 rounded-xl text-sm font-extrabold text-primary-700 dark:text-primary-300 bg-primary-50/50 dark:bg-primary-950/40 focus:ring-2 focus:ring-primary-500"
                            />
                          </div>
                        </div>

                        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                          ✨ <b>Auto Even Distribution:</b> All questions in this section will automatically receive <b>{editSectionForm.marks_per_question} Marks</b> each ({editSectionForm.section_marks} Marks ÷ {editSectionForm.total_questions_expected} Questions).
                        </div>

                        {(() => {
                          const otherSectionsMarks = Math.round(builderSections
                            .filter(s => s.section_id !== editingSection?.section_id)
                            .reduce((sum, s) => sum + (Number(s.section_marks) || 0), 0) * 100) / 100;
                          const remainingExamMarks = Math.round((examFullMarks - otherSectionsMarks - (editSectionForm.section_marks || 0)) * 100) / 100;

                          return (
                            <div className="flex items-center justify-between px-3 py-2 bg-slate-50 dark:bg-[#1e293b]/60 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                              <span className="font-bold text-slate-600 dark:text-slate-400">Exam Marks Left to Assign:</span>
                              <span className={`font-black ${
                                remainingExamMarks === 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : remainingExamMarks > 0
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-rose-600 dark:text-rose-400'
                              }`}>
                                {remainingExamMarks > 0 ? `${remainingExamMarks} Marks Remaining` : remainingExamMarks === 0 ? '0 Marks (Exact Match)' : `${Math.abs(remainingExamMarks)} Marks Over Limit!`}
                              </span>
                            </div>
                          );
                        })()}

                        <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100 dark:border-slate-800">
                          <button
                            type="button"
                            onClick={() => setEditingSection(null)}
                            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={isUpdatingSection}
                            className="px-5 py-2.5 bg-primary-600 hover:bg-primary-700 text-white font-bold text-xs rounded-xl shadow-md disabled:opacity-50"
                          >
                            {isUpdatingSection ? 'Saving...' : 'Save & Distribute Marks'}
                          </button>
                        </div>
                      </form>
                    </div>
                  </div>
                )}

                {/* Confirm Delete Section Modal */}
                {confirmDeleteSection && (
                  <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white dark:bg-[#111827] rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-200 dark:border-slate-800 text-center animate-fadeIn">
                      <div className="w-14 h-14 bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 rounded-2xl flex items-center justify-center mx-auto mb-3 border border-red-200 dark:border-red-800">
                        <Trash2 size={28} />
                      </div>
                      <h3 className="text-lg font-black text-slate-800 dark:text-white mb-1">Delete Section?</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mb-4">
                        Are you sure you want to delete <b className="text-slate-800 dark:text-white">{confirmDeleteSection.title}</b>? All {confirmDeleteSection.questions?.length || 0} questions inside this section will also be removed.
                      </p>
                      <div className="flex gap-2.5">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteSection(null)}
                          className="flex-1 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-xl text-xs transition-colors"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSection(confirmDeleteSection.section_id)}
                          className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl text-xs shadow-md"
                        >
                          Yes, Delete Section
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Add Section Form with Auto Even Marks Distribution */}
                <form onSubmit={handleAddSection} className="flex flex-wrap items-center gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <input
                    type="text"
                    required
                    placeholder="New Section Title (e.g. Section A - Multiple Choice)"
                    value={newSectionForm.title}
                    onChange={(e) => setNewSectionForm({ ...newSectionForm, title: e.target.value })}
                    className="flex-1 min-w-[200px] px-3.5 py-2 bg-slate-50 dark:bg-[#1e293b]/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl text-sm font-medium focus:ring-2 focus:ring-primary-500"
                  />
                  <select
                    value={newSectionForm.section_type}
                    onChange={(e) => setNewSectionForm({ ...newSectionForm, section_type: e.target.value })}
                    className="px-3.5 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold bg-white dark:bg-[#1e293b]/70 text-slate-900 dark:text-white"
                  >
                    <option value="MCQ" className="dark:bg-[#111827]">Multiple Choice (MCQ)</option>
                    <option value="FITB" className="dark:bg-[#111827]">Fill in the Blanks (FITB)</option>
                    <option value="TF" className="dark:bg-[#111827]">True / False</option>
                    <option value="MATCH" className="dark:bg-[#111827]">Match the Following</option>
                  </select>

                  <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-[#1e293b]/70 px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700">
                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Total Qs:</span>
                    <input
                      type="number"
                      min="1"
                      value={newSectionForm.total_questions_expected}
                      onChange={(e) => {
                        const totalQ = parseInt(e.target.value) || 1;
                        const marks = newSectionForm.section_marks || 20;
                        const perQ = Math.round((marks / totalQ) * 100) / 100;
                        setNewSectionForm({ ...newSectionForm, total_questions_expected: totalQ, marks_per_question: perQ });
                      }}
                      placeholder="Total Qs"
                      className="w-16 px-2 py-1 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold bg-white dark:bg-[#111827] text-slate-900 dark:text-white text-center"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-[#1e293b]/70 px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700">
                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Total Marks:</span>
                    <input
                      type="number"
                      min="1"
                      value={newSectionForm.section_marks}
                      onChange={(e) => {
                        const marks = parseFloat(e.target.value) || 0;
                        const totalQ = newSectionForm.total_questions_expected || 1;
                        const perQ = Math.round((marks / totalQ) * 100) / 100;
                        setNewSectionForm({ ...newSectionForm, section_marks: marks, marks_per_question: perQ });
                      }}
                      placeholder="Marks"
                      className="w-16 px-2 py-1 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold bg-white dark:bg-[#111827] text-slate-900 dark:text-white text-center"
                    />
                  </div>

                  <span className="text-xs font-black text-primary-700 dark:text-primary-300 bg-primary-50 dark:bg-primary-950/60 px-2.5 py-1.5 rounded-lg border border-primary-200 dark:border-primary-800">
                    = {newSectionForm.marks_per_question || 2} M / Q
                  </span>

                  {examMarksLeftToAssign > 0 && examMarksLeftToAssign !== newSectionForm.section_marks && (
                    <button
                      type="button"
                      onClick={() => {
                        const totalQ = newSectionForm.total_questions_expected || 1;
                        const perQ = Math.round((examMarksLeftToAssign / totalQ) * 100) / 100;
                        setNewSectionForm({ ...newSectionForm, section_marks: examMarksLeftToAssign, marks_per_question: perQ });
                      }}
                      className="text-[11px] font-bold bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 px-2.5 py-1.5 rounded-xl border border-amber-300 dark:border-amber-800 hover:bg-amber-200 dark:hover:bg-amber-900/60 transition-colors"
                      title="Set section marks to the remaining unassigned marks of this exam"
                    >
                      Use Remaining ({examMarksLeftToAssign} M)
                    </button>
                  )}

                  <button
                    type="submit"
                    className="px-4 py-2 bg-slate-800 dark:bg-slate-700 hover:bg-black dark:hover:bg-slate-600 text-white font-bold text-sm rounded-xl shadow-sm transition-colors"
                  >
                    Add Section
                  </button>
                </form>
              </div>

              {/* Question Editor */}
              {activeSectionId && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Create / Edit Question Form */}
                  <div className="bg-white dark:bg-[#111827] p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-800 transition-colors">
                    <div className="flex items-center justify-between mb-4">
                      <h4 className="text-base font-black text-slate-800 dark:text-white">
                        {editingQuestionId ? 'Edit Question' : 'Add Question to Section'}
                      </h4>
                      {(() => {
                        const sec = builderSections.find(s => s.section_id === activeSectionId);
                        const totalQ = sec?.total_questions_expected && sec.total_questions_expected > 0 ? sec.total_questions_expected : (sec?.questions?.length || 1);
                        const autoPerQ = sec ? Math.round(((sec.section_marks || 20) / totalQ) * 100) / 100 : 1;
                        const secQuestionsMarks = Math.round((sec?.questions || [])
                          .filter(q => q.question_id !== editingQuestionId)
                          .reduce((sum, q) => sum + (Number(q.marks) || 0), 0) * 100) / 100;
                        const secMarksLeft = Math.round(((Number(sec?.section_marks) || 0) - secQuestionsMarks) * 100) / 100;

                        return (
                          <div className="flex items-center gap-2 flex-wrap justify-end">
                            <span className="text-xs font-bold bg-primary-50 dark:bg-primary-950/60 text-primary-700 dark:text-primary-400 px-3 py-1 rounded-full border border-primary-100 dark:border-primary-900/60">
                              Auto Marks: <b>{autoPerQ} M</b>/question
                            </span>
                            <span className={`text-xs font-extrabold px-3 py-1 rounded-full border ${
                              secMarksLeft === 0 
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800' 
                                : secMarksLeft > 0 
                                  ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800' 
                                  : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800'
                            }`}>
                              Marks Left to Assign: <b>{secMarksLeft > 0 ? `${secMarksLeft} Marks` : secMarksLeft === 0 ? '0 Marks (Section Full)' : `${Math.abs(secMarksLeft)} Marks Exceeded!`}</b>
                            </span>
                          </div>
                        );
                      })()}
                    </div>

                    <form onSubmit={handleSaveQuestion} className="space-y-4">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">Question Text (English)</label>
                          {builderSections.find(s => s.section_id === activeSectionId)?.section_type === 'FITB' && (
                            <span className="text-[11px] font-bold text-primary-600 dark:text-primary-400">
                              Use <code className="bg-primary-50 dark:bg-primary-950/60 px-1 py-0.5 rounded font-mono">____</code> (4 underscores) for blanks
                            </span>
                          )}
                        </div>
                        <textarea
                          required
                          rows={2}
                          value={questionForm.text_en}
                          onChange={(e) => setQuestionForm({ ...questionForm, text_en: e.target.value })}
                          placeholder={
                            builderSections.find(s => s.section_id === activeSectionId)?.section_type === 'FITB'
                              ? "e.g. Code placed inside an if-then block executes only when condition is ____."
                              : "e.g. Which keyword is used to inherit a class in Java?"
                          }
                          className="w-full px-3.5 py-2 bg-slate-50 dark:bg-[#1e293b]/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl text-sm font-medium focus:ring-2 focus:ring-primary-500"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Question Text (Bengali Optional)</label>
                        <textarea
                          rows={2}
                          value={questionForm.text_bn}
                          onChange={(e) => setQuestionForm({ ...questionForm, text_bn: e.target.value })}
                          placeholder={
                            builderSections.find(s => s.section_id === activeSectionId)?.section_type === 'FITB'
                              ? "বাংলা প্রশ্ন লিখুন, শূন্যস্থানের জন্য ____ ব্যবহার করুন (ঐচ্ছিক)..."
                              : "বাংলা প্রশ্ন লিখুন (ঐচ্ছিক)..."
                          }
                          className="w-full px-3.5 py-2 bg-slate-50 dark:bg-[#1e293b]/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl text-sm font-medium focus:ring-2 focus:ring-primary-500"
                        />
                      </div>

                      {/* Options rendering by section type */}
                      {(() => {
                        const sec = builderSections.find(s => s.section_id === activeSectionId);
                        if (sec?.section_type === 'MCQ') {
                          return (
                            <div className="space-y-2">
                              <label className="block text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">Options & Correct Answer</label>
                              {questionForm.options.map((opt, optIdx) => (
                                <div key={optIdx} className="flex items-center gap-2">
                                  <input
                                    type="radio"
                                    name="correctOption"
                                    checked={questionForm.correct_answer === opt && opt.trim() !== ''}
                                    onChange={() => setQuestionForm({ ...questionForm, correct_answer: opt })}
                                    className="text-primary-600 focus:ring-primary-500"
                                  />
                                  <input
                                    type="text"
                                    required
                                    placeholder={`Option ${String.fromCharCode(65 + optIdx)}`}
                                    value={opt}
                                    onChange={(e) => {
                                      const newOpts = [...questionForm.options];
                                      newOpts[optIdx] = e.target.value;
                                      setQuestionForm({ ...questionForm, options: newOpts });
                                    }}
                                    className="flex-1 px-3 py-1.5 bg-slate-50 dark:bg-[#1e293b]/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl text-sm font-medium"
                                  />
                                </div>
                              ))}
                            </div>
                          );
                        } else if (sec?.section_type === 'TF') {
                          return (
                            <div>
                              <label className="block text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2">Select Correct Answer</label>
                              <div className="flex gap-4">
                                <label className="flex items-center gap-2 font-bold text-sm text-slate-800 dark:text-slate-200">
                                  <input
                                    type="radio"
                                    name="tfAns"
                                    value="True"
                                    checked={questionForm.correct_answer === 'True'}
                                    onChange={() => setQuestionForm({ ...questionForm, correct_answer: 'True' })}
                                    className="text-primary-600 focus:ring-primary-500"
                                  />
                                  True (সত্য)
                                </label>
                                <label className="flex items-center gap-2 font-bold text-sm text-slate-800 dark:text-slate-200">
                                  <input
                                    type="radio"
                                    name="tfAns"
                                    value="False"
                                    checked={questionForm.correct_answer === 'False'}
                                    onChange={() => setQuestionForm({ ...questionForm, correct_answer: 'False' })}
                                    className="text-primary-600 focus:ring-primary-500"
                                  />
                                  False (মিথ্যা)
                                </label>
                              </div>
                            </div>
                          );
                        } else if (sec?.section_type === 'FITB') {
                          return (
                            <div className="space-y-4 bg-slate-50/70 dark:bg-[#1e293b]/50 p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
                              <div>
                                <div className="flex items-center justify-between mb-1">
                                  <label className="block text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                                    Blank Correct Answers
                                  </label>
                                  <span className="text-[11px] text-primary-600 dark:text-primary-400 font-bold">
                                    Use <code className="bg-primary-50 dark:bg-primary-950 px-1 py-0.5 rounded font-mono">____</code> in question text
                                  </span>
                                </div>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                                  Add the correct word for each blank in order (Blank 1 fills the 1st blank, Blank 2 fills the 2nd blank, etc.).
                                </p>
                                <div className="space-y-2">
                                  {questionForm.fitb_blanks.map((blank, i) => (
                                    <div key={`blank-${i}`} className="flex gap-2 items-center">
                                      <span className="font-extrabold text-xs text-slate-500 dark:text-slate-400 w-16">
                                        Blank {i + 1}
                                      </span>
                                      <input
                                        type="text"
                                        required
                                        value={blank}
                                        onChange={(e) => {
                                          const newBlanks = [...questionForm.fitb_blanks];
                                          newBlanks[i] = e.target.value;
                                          setQuestionForm({ ...questionForm, fitb_blanks: newBlanks });
                                        }}
                                        className="flex-1 px-3 py-1.5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl text-sm font-medium focus:ring-2 focus:ring-primary-500"
                                        placeholder={`Correct answer for Blank ${i + 1}...`}
                                      />
                                      {questionForm.fitb_blanks.length > 1 && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const newBlanks = questionForm.fitb_blanks.filter((_, idx) => idx !== i);
                                            setQuestionForm({ ...questionForm, fitb_blanks: newBlanks });
                                          }}
                                          className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors"
                                          title="Remove Blank"
                                        >
                                          <Trash2 size={16} />
                                        </button>
                                      )}
                                    </div>
                                  ))}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setQuestionForm({ ...questionForm, fitb_blanks: [...questionForm.fitb_blanks, ''] })}
                                  className="mt-3 text-xs font-bold text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 flex items-center gap-1.5 transition-colors"
                                >
                                  <Plus size={14} /> Add Another Blank
                                </button>
                              </div>

                              <div className="pt-3 border-t border-slate-200 dark:border-slate-700">
                                <label className="block text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                                  Extra Distractor Options (Optional)
                                </label>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                                  Add incorrect words to the student's word bank pool to increase difficulty.
                                </p>
                                <div className="space-y-2">
                                  {questionForm.fitb_extras.map((extra, i) => (
                                    <div key={`extra-${i}`} className="flex gap-2 items-center">
                                      <input
                                        type="text"
                                        value={extra}
                                        onChange={(e) => {
                                          const newExtras = [...questionForm.fitb_extras];
                                          newExtras[i] = e.target.value;
                                          setQuestionForm({ ...questionForm, fitb_extras: newExtras });
                                        }}
                                        className="flex-1 px-3 py-1.5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl text-sm font-medium focus:ring-2 focus:ring-primary-500"
                                        placeholder={`Distractor option ${i + 1}...`}
                                      />
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const newExtras = questionForm.fitb_extras.filter((_, idx) => idx !== i);
                                          setQuestionForm({ ...questionForm, fitb_extras: newExtras });
                                        }}
                                        className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors"
                                        title="Remove Distractor"
                                      >
                                        <Trash2 size={16} />
                                      </button>
                                    </div>
                                  ))}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setQuestionForm({ ...questionForm, fitb_extras: [...questionForm.fitb_extras, ''] })}
                                  className="mt-2.5 text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 flex items-center gap-1.5 transition-colors"
                                >
                                  <Plus size={14} /> Add Distractor Option
                                </button>
                              </div>
                            </div>
                          );
                        } else if (sec?.section_type === 'MATCH') {
                          return (
                            <div className="space-y-3 bg-slate-50/70 dark:bg-[#1e293b]/50 p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
                              <label className="block text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                                Matching Pairs (Left & Right)
                              </label>
                              <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                                Define corresponding pairs. The right side will be shuffled for students during the exam.
                              </p>
                              <div className="space-y-2">
                                {(questionForm.match_pairs || []).map((pair, i) => (
                                  <div key={`match-${i}`} className="flex gap-2 items-center">
                                    <span className="font-extrabold text-xs text-slate-500 dark:text-slate-400 w-10">
                                      #{i + 1}
                                    </span>
                                    <input
                                      type="text"
                                      required
                                      value={pair.left}
                                      onChange={(e) => {
                                        const newPairs = [...questionForm.match_pairs];
                                        newPairs[i] = { ...newPairs[i], left: e.target.value };
                                        setQuestionForm({ ...questionForm, match_pairs: newPairs });
                                      }}
                                      className="flex-1 px-3 py-1.5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl text-sm font-medium focus:ring-2 focus:ring-primary-500"
                                      placeholder="Left prompt / item..."
                                    />
                                    <span className="text-slate-400 font-bold px-1">→</span>
                                    <input
                                      type="text"
                                      required
                                      value={pair.right}
                                      onChange={(e) => {
                                        const newPairs = [...questionForm.match_pairs];
                                        newPairs[i] = { ...newPairs[i], right: e.target.value };
                                        setQuestionForm({ ...questionForm, match_pairs: newPairs });
                                      }}
                                      className="flex-1 px-3 py-1.5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl text-sm font-medium focus:ring-2 focus:ring-primary-500"
                                      placeholder="Matching right answer..."
                                    />
                                    {questionForm.match_pairs.length > 2 && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const newPairs = questionForm.match_pairs.filter((_, idx) => idx !== i);
                                          setQuestionForm({ ...questionForm, match_pairs: newPairs });
                                        }}
                                        className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors"
                                        title="Remove Pair"
                                      >
                                        <Trash2 size={16} />
                                      </button>
                                    )}
                                  </div>
                                ))}
                              </div>
                              <button
                                type="button"
                                onClick={() => setQuestionForm({ ...questionForm, match_pairs: [...questionForm.match_pairs, { left: '', right: '' }] })}
                                className="mt-2 text-xs font-bold text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 flex items-center gap-1.5 transition-colors"
                              >
                                <Plus size={14} /> Add Another Pair
                              </button>
                            </div>
                          );
                        }
                        return null;
                      })()}

                      {/* Auto Marks Indicator with Marks Left to Assign */}
                      {(() => {
                        const sec = builderSections.find(s => s.section_id === activeSectionId);
                        const secTotal = sec?.section_marks || 0;
                        const assignedQMarks = Math.round((sec?.questions || [])
                          .filter(q => q.question_id !== editingQuestionId)
                          .reduce((sum, q) => sum + (Number(q.marks) || 0), 0) * 100) / 100;
                        const marksLeft = Math.round((secTotal - assignedQMarks) * 100) / 100;

                        return (
                          <div className="bg-slate-50 dark:bg-[#1e293b]/70 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2.5">
                            <div className="flex items-center justify-between">
                              <div>
                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block">Question Marks</span>
                                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                                  Section Total: <b>{secTotal} M</b> • Allocated: <b>{assignedQMarks} M</b>
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <input
                                  type="number"
                                  step="0.1"
                                  min="0.1"
                                  value={questionForm.marks}
                                  onChange={(e) => setQuestionForm({ ...questionForm, marks: parseFloat(e.target.value) || 1 })}
                                  className="w-20 px-2.5 py-1 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-extrabold text-primary-700 dark:text-primary-400 bg-white dark:bg-[#111827] text-center"
                                />
                                <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Marks</span>
                              </div>
                            </div>

                            <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 dark:border-slate-700/60 text-xs">
                              <span className="font-bold text-slate-600 dark:text-slate-400">
                                Marks Left to Assign in Section:
                              </span>
                              <div className="flex items-center gap-2">
                                <span className={`font-black px-2 py-0.5 rounded-lg ${
                                  marksLeft === 0 
                                    ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300' 
                                    : marksLeft > 0 
                                      ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300' 
                                      : 'bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300'
                                }`}>
                                  {marksLeft > 0 ? `${marksLeft} Marks` : marksLeft === 0 ? '0 Marks (Fully Allocated)' : `${Math.abs(marksLeft)} Marks Exceeded!`}
                                </span>
                                {marksLeft > 0 && marksLeft !== questionForm.marks && (
                                  <button
                                    type="button"
                                    onClick={() => setQuestionForm({ ...questionForm, marks: marksLeft })}
                                    className="text-[11px] font-bold text-primary-600 dark:text-primary-400 hover:underline"
                                    title="Set question marks to fill the exact remainder of this section"
                                  >
                                    Set to {marksLeft} M
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })()}

                      <div className="flex gap-2 pt-2">
                        {editingQuestionId && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingQuestionId(null);
                              setQuestionForm({
                                text_en: '', text_bn: '', options: ['', '', '', ''], correct_answer: '', marks: 1, fitb_blanks: [''], fitb_extras: [], match_pairs: [{ left: '', right: '' }, { left: '', right: '' }]
                              });
                            }}
                            className="flex-1 px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold rounded-xl text-sm transition-colors"
                          >
                            Cancel
                          </button>
                        )}
                        <button
                          type="submit"
                          className="flex-1 px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-xl text-sm shadow-md"
                        >
                          {editingQuestionId ? 'Update Question' : 'Save Question'}
                        </button>
                      </div>
                    </form>
                  </div>

                  {/* Section Questions List */}
                  <div className="bg-white dark:bg-[#111827] p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-800 transition-colors">
                    <h4 className="text-base font-black text-slate-800 dark:text-white mb-4">Questions in Section</h4>
                    <div className="space-y-4 max-h-[600px] overflow-y-auto pr-1">
                      {builderSections
                        .find(s => s.section_id === activeSectionId)
                        ?.questions?.map((q, qIdx) => (
                          <div key={q.question_id} className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-[#151f32] hover:border-primary-300 dark:hover:border-slate-700 transition-all">
                            <div className="flex items-start justify-between gap-2 mb-2">
                              <span className="font-extrabold text-slate-800 dark:text-slate-100 text-sm leading-snug">
                                <span className="text-primary-600 dark:text-primary-400 mr-1.5">Q{qIdx + 1}.</span> {q.question_text_en}
                              </span>
                              <div className="flex items-center gap-1 flex-shrink-0">
                                <button
                                  onClick={() => handleEditQuestion(q)}
                                  title="Edit Question"
                                  className="p-1.5 text-slate-400 hover:text-primary-600 dark:hover:text-primary-400 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                >
                                  <Edit size={14} />
                                </button>
                              </div>
                            </div>
                            {q.question_text_bn && (
                              <p className="text-xs text-slate-500 dark:text-slate-400 mb-2 font-medium">{q.question_text_bn}</p>
                            )}
                            <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-200/60 dark:border-slate-800/80 text-xs">
                              <span className="text-emerald-800 dark:text-emerald-300 font-bold bg-emerald-100/80 dark:bg-emerald-950/70 px-2.5 py-0.5 rounded-full border border-emerald-300 dark:border-emerald-800">
                                Ans: <b>{(() => {
                                  try {
                                    const parsed = JSON.parse(q.correct_answer);
                                    if (Array.isArray(parsed)) {
                                      return parsed.length > 0 ? parsed.join(', ') : <span className="text-rose-500 font-normal italic">No answers set</span>;
                                    }
                                    if (typeof parsed === 'object' && parsed !== null) {
                                      return Object.entries(parsed).map(([k, v]) => `${k}→${v}`).join(', ');
                                    }
                                  } catch(e) {}
                                  return q.correct_answer || <span className="text-rose-500 font-normal italic">No answer set</span>;
                                })()}</b>
                              </span>
                              <span className="text-slate-500 dark:text-slate-400 font-bold">
                                {q.marks || 1} Mark(s)
                              </span>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Create Exam Modal with Multi-Batch Checkboxes & Per-Batch Shuffle */}
          {creatingExam && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
              <div className="bg-white dark:bg-[#111827] rounded-3xl p-8 max-w-lg w-full shadow-2xl border border-slate-200 dark:border-slate-800 animate-fadeIn">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-xl font-black text-slate-800 dark:text-white">Create Examination</h3>
                  <button onClick={() => setCreatingExam(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"><X size={20}/></button>
                </div>
                <form onSubmit={handleCreateExam} className="space-y-4">
                  <div>
                    <label className="block text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Exam Title</label>
                    <input
                      type="text"
                      required
                      value={examForm.title}
                      onChange={(e) => setExamForm({ ...examForm, title: e.target.value })}
                      placeholder="e.g. Mid Term Mathematics 2026"
                      className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#1e293b]/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl font-bold text-sm focus:ring-2 focus:ring-primary-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Duration (Minutes)</label>
                      <input
                        type="number"
                        required
                        value={examForm.duration_minutes}
                        onChange={(e) => setExamForm({ ...examForm, duration_minutes: parseInt(e.target.value) || 30 })}
                        className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#1e293b]/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl font-bold text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Full Marks</label>
                      <input
                        type="number"
                        required
                        value={examForm.full_marks}
                        onChange={(e) => setExamForm({ ...examForm, full_marks: parseInt(e.target.value) || 100 })}
                        className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#1e293b]/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl font-bold text-sm"
                      />
                    </div>
                  </div>

                  {/* Multi-Batch Selection & Shuffle Toggle */}
                  <div>
                    <label className="block text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2">
                      Assign Batches & Question Shuffle
                    </label>
                    <div className="space-y-2 max-h-48 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-2xl p-3 bg-slate-50 dark:bg-[#1e293b]/50">
                      {batchesList.map(batch => {
                        const isAssigned = examForm.assigned_batches.some(b => b.batch_name === batch.name);
                        const assignedObj = examForm.assigned_batches.find(b => b.batch_name === batch.name);
                        const shuffle = assignedObj ? assignedObj.shuffle_enabled : false;

                        return (
                          <div key={batch.batch_id} className="flex items-center justify-between p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800">
                            <label className="flex items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={isAssigned}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setExamForm({
                                      ...examForm,
                                      assigned_batches: [...examForm.assigned_batches, { batch_name: batch.name, shuffle_enabled: false }]
                                    });
                                  } else {
                                    setExamForm({
                                      ...examForm,
                                      assigned_batches: examForm.assigned_batches.filter(b => b.batch_name !== batch.name)
                                    });
                                  }
                                }}
                                className="rounded text-primary-600 focus:ring-primary-500"
                              />
                              {batch.name}
                            </label>

                            {isAssigned && (
                              <button
                                type="button"
                                onClick={() => {
                                  setExamForm({
                                    ...examForm,
                                    assigned_batches: examForm.assigned_batches.map(b => 
                                      b.batch_name === batch.name ? { ...b, shuffle_enabled: !b.shuffle_enabled } : b
                                    )
                                  });
                                }}
                                className={`px-2.5 py-1 rounded-lg text-xs font-black flex items-center gap-1 transition-all ${
                                  shuffle ? 'bg-primary-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                <Shuffle size={12} /> Shuffle: {shuffle ? 'ON' : 'OFF'}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex gap-3 pt-4">
                    <button type="button" onClick={() => setCreatingExam(false)} className="flex-1 px-4 py-2.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold rounded-xl transition-colors">Cancel</button>
                    <button type="submit" className="flex-1 px-4 py-2.5 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-xl shadow-md">Create & Build Set</button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Edit Exam Multi-Batch Modal */}
          {editingExamId && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
              <div className="bg-white dark:bg-[#111827] rounded-3xl p-8 max-w-lg w-full shadow-2xl border border-slate-200 dark:border-slate-800 animate-fadeIn">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-xl font-black text-slate-800 dark:text-white">Edit Examination Config</h3>
                  <button onClick={() => setEditingExamId(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"><X size={20}/></button>
                </div>
                <form onSubmit={handleSaveEditExam} className="space-y-4">
                  <div>
                    <label className="block text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Exam Title</label>
                    <input
                      type="text"
                      required
                      value={editExamForm.title}
                      onChange={(e) => setEditExamForm({ ...editExamForm, title: e.target.value })}
                      className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#1e293b]/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl font-bold text-sm focus:ring-2 focus:ring-primary-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Duration (Minutes)</label>
                      <input
                        type="number"
                        required
                        value={editExamForm.duration_minutes}
                        onChange={(e) => setEditExamForm({ ...editExamForm, duration_minutes: parseInt(e.target.value) || 30 })}
                        className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#1e293b]/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl font-bold text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Full Marks</label>
                      <input
                        type="number"
                        required
                        value={editExamForm.full_marks}
                        onChange={(e) => setEditExamForm({ ...editExamForm, full_marks: parseInt(e.target.value) || 100 })}
                        className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#1e293b]/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl font-bold text-sm"
                      />
                    </div>
                  </div>

                  {/* Multi-Batch Selection & Shuffle Toggle */}
                  <div>
                    <label className="block text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2">
                      Assigned Batches & Question Shuffle
                    </label>
                    <div className="space-y-2 max-h-48 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-2xl p-3 bg-slate-50 dark:bg-[#1e293b]/50">
                      {batchesList.map(batch => {
                        const isAssigned = editExamForm.assigned_batches.some(b => b.batch_name === batch.name);
                        const assignedObj = editExamForm.assigned_batches.find(b => b.batch_name === batch.name);
                        const shuffle = assignedObj ? assignedObj.shuffle_enabled : false;

                        return (
                          <div key={batch.batch_id} className="flex items-center justify-between p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800">
                            <label className="flex items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={isAssigned}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setEditExamForm({
                                      ...editExamForm,
                                      assigned_batches: [...editExamForm.assigned_batches, { batch_name: batch.name, shuffle_enabled: false }]
                                    });
                                  } else {
                                    setEditExamForm({
                                      ...editExamForm,
                                      assigned_batches: editExamForm.assigned_batches.filter(b => b.batch_name !== batch.name)
                                    });
                                  }
                                }}
                                className="rounded text-primary-600 focus:ring-primary-500"
                              />
                              {batch.name}
                            </label>

                            {isAssigned && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditExamForm({
                                    ...editExamForm,
                                    assigned_batches: editExamForm.assigned_batches.map(b => 
                                      b.batch_name === batch.name ? { ...b, shuffle_enabled: !b.shuffle_enabled } : b
                                    )
                                  });
                                }}
                                className={`px-2.5 py-1 rounded-lg text-xs font-black flex items-center gap-1 transition-all ${
                                  shuffle ? 'bg-primary-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                <Shuffle size={12} /> Shuffle: {shuffle ? 'ON' : 'OFF'}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex gap-3 pt-4">
                    <button type="button" onClick={() => setEditingExamId(null)} className="flex-1 px-4 py-2.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold rounded-xl transition-colors">Cancel</button>
                    <button type="submit" className="flex-1 px-4 py-2.5 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-xl shadow-md">Save Changes</button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Delete Exam Safe Confirmation Modal */}
          {confirmDeleteExam && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
              <div className="bg-white dark:bg-[#111827] rounded-3xl p-8 max-w-md w-full shadow-2xl border border-slate-200 dark:border-slate-800 text-center animate-scale-up">
                <div className="w-16 h-16 bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400 rounded-full flex items-center justify-center mx-auto mb-4 border border-red-200 dark:border-red-800">
                  <AlertTriangle size={32} />
                </div>
                <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-2">Delete Examination?</h3>
                <p className="text-slate-600 dark:text-slate-300 text-sm font-semibold mb-3">
                  Are you sure you want to delete <span className="font-bold text-slate-800 dark:text-white">&quot;{confirmDeleteExam.title}&quot;</span>?
                </p>
                
                <div className="bg-slate-50 dark:bg-[#1e293b]/70 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 text-xs text-slate-600 dark:text-slate-300 font-medium mb-6 text-left space-y-1.5">
                  <p className="flex items-center gap-2 text-slate-800 dark:text-white font-extrabold">
                    <span className="w-2 h-2 rounded-full bg-green-500"></span>
                    Previously recorded examination results will NOT be deleted.
                  </p>
                  <p className="text-slate-500 dark:text-slate-400 pl-4 leading-relaxed">
                    This will remove the examination from the active Examination Sets list. All student scores, attempt histories, and submitted answer sheets will remain safely preserved in the Results tab.
                  </p>
                </div>

                {deleteExamError && (
                  <div className="bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 rounded-xl p-3 text-xs font-bold mb-4">
                    {deleteExamError}
                  </div>
                )}

                <div className="flex gap-3">
                  <button 
                    onClick={() => { setConfirmDeleteExam(null); setDeleteExamError(''); }}
                    disabled={isDeletingExam}
                    className="flex-1 px-4 py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-xl text-sm transition-all"
                  >
                    Cancel
                  </button>
                  <button 
                    onClick={handleExecuteDeleteExam}
                    disabled={isDeletingExam}
                    className="flex-1 px-4 py-3 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-bold rounded-xl text-sm shadow-md transition-all flex items-center justify-center gap-2"
                  >
                    {isDeletingExam ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                      <Trash2 size={16} />
                    )}
                    {isDeletingExam ? 'Deleting...' : 'Delete Examination'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. RESULTS TAB (PAGINATED ATTEMPTS & HISTORICAL SEARCH) */}
      {/* ========================================================================= */}
      {activeTab === 'RESULTS' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-[#111827] p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-800 transition-colors">
            <div>
              <h3 className="text-xl font-black text-slate-800 dark:text-white">Examination Results & Retest History</h3>
              <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 mt-0.5">Paginated historical attempts (10 per page)</p>
            </div>
            
            <div className="flex items-center gap-3">
              {/* View Mode Toggle */}
              <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                <button
                  onClick={() => setRunsViewMode('list')}
                  title="List View"
                  className={`p-1.5 rounded-lg transition-all ${
                    runsViewMode === 'list' ? 'bg-white dark:bg-slate-700 text-primary-600 dark:text-primary-400 shadow-sm' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                  }`}
                >
                  <List size={18} />
                </button>
                <button
                  onClick={() => setRunsViewMode('card')}
                  title="Card View"
                  className={`p-1.5 rounded-lg transition-all ${
                    runsViewMode === 'card' ? 'bg-white dark:bg-slate-700 text-primary-600 dark:text-primary-400 shadow-sm' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                  }`}
                >
                  <LayoutGrid size={18} />
                </button>
              </div>

              {/* Server-side Search */}
              <div className="relative w-56 sm:w-72">
                <Search className="absolute left-3 top-2.5 text-slate-400 dark:text-slate-500" size={16} />
                <input
                  type="text"
                  placeholder="Search exam attempt name..."
                  value={examRunsSearch}
                  onChange={(e) => {
                    setExamRunsSearch(e.target.value);
                    fetchExamRuns(0, e.target.value);
                  }}
                  className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-[#1e293b]/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl text-sm font-medium focus:ring-2 focus:ring-primary-500"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Runs List (10 per request) */}
            <div className="lg:col-span-4 xl:col-span-3 bg-white dark:bg-[#111827] p-5 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-800 h-fit space-y-4 transition-colors">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <h4 className="text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">Latest 10 Runs</h4>
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Total: {examRunsTotal}</span>
              </div>

              {isRunsLoading ? (
                <div className="p-8 text-center text-slate-400 dark:text-slate-500 font-bold">Loading examination runs...</div>
              ) : examRuns.length === 0 ? (
                <div className="p-8 text-center text-slate-400 dark:text-slate-500 font-bold bg-slate-50 dark:bg-[#1e293b]/40 rounded-2xl">No examination runs found.</div>
              ) : (
                <div className={runsViewMode === 'card' ? 'grid grid-cols-1 gap-3' : 'space-y-2.5'}>
                  {examRuns.map(run => {
                    const isSelected = selectedRun?.run_id === run.run_id;
                    return (
                      <div
                        key={run.run_id}
                        onClick={() => openRunResults(run)}
                        className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                          isSelected
                            ? 'border-primary-500 bg-primary-50 dark:bg-[#172554] shadow-md ring-1 ring-primary-500/60'
                            : 'border-slate-100 dark:border-slate-800 hover:border-slate-200 dark:hover:border-slate-700 bg-white dark:bg-[#151f32] hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <h5 className={`font-extrabold text-sm leading-snug ${isSelected ? 'text-primary-950 dark:text-white' : 'text-slate-800 dark:text-white'}`}>
                            {run.exam_name}
                          </h5>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setRunToDelete(run);
                              setDeleteRunError('');
                            }}
                            title="Delete this historical run"
                            className="text-slate-300 dark:text-slate-500 hover:text-red-600 dark:hover:text-red-400 p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors shrink-0"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                        <p className={`text-xs font-semibold ${isSelected ? 'text-primary-700 dark:text-blue-300' : 'text-slate-500 dark:text-slate-400'}`}>
                          {run.exam_title}
                        </p>
                        <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-200/50 dark:border-slate-800 text-[11px] font-bold text-slate-400 dark:text-slate-500">
                          <span>{new Date(run.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                          <span className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold ${
                            isSelected
                              ? 'bg-primary-100 dark:bg-blue-900/60 text-primary-800 dark:text-blue-200 border-primary-300 dark:border-blue-700'
                              : 'text-blue-800 dark:text-cyan-300 bg-blue-100 dark:bg-cyan-950/70 border-blue-300 dark:border-cyan-800'
                          }`}>
                            {run.completed_students} / {run.total_students}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Pagination Controls */}
              <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  disabled={examRunsOffset === 0 || isRunsLoading}
                  onClick={() => {
                    const newOffset = Math.max(0, examRunsOffset - 10);
                    fetchExamRuns(newOffset, examRunsSearch);
                  }}
                  className="px-2.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-700 dark:text-slate-300 text-xs font-bold rounded-lg flex items-center gap-1 transition-colors"
                >
                  <ChevronLeft size={14} /> Prev
                </button>
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  {Math.floor(examRunsOffset / 10) + 1} / {Math.max(1, Math.ceil(examRunsTotal / 10))}
                </span>
                <button
                  disabled={examRunsOffset + 10 >= examRunsTotal || isRunsLoading}
                  onClick={() => {
                    const newOffset = examRunsOffset + 10;
                    fetchExamRuns(newOffset, examRunsSearch);
                  }}
                  className="px-2.5 py-1.5 bg-primary-600 hover:bg-primary-700 disabled:opacity-40 text-white text-xs font-bold rounded-lg flex items-center gap-1 shadow-sm transition-colors"
                >
                  Next <ChevronRight size={14} />
                </button>
              </div>
            </div>

            {/* Run Scorecard / Details View */}
            <div className="lg:col-span-8 xl:col-span-9 bg-white dark:bg-[#111827] p-5 sm:p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-800 transition-colors">
              {selectedRun ? (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/80 px-2.5 py-0.5 rounded-full border border-indigo-200 dark:border-indigo-800 flex items-center gap-1.5 w-fit shadow-xs">
                        <Award size={13} className="text-indigo-600 dark:text-indigo-400" /> Attempt Scorecard
                      </span>
                      <h3 className="text-lg sm:text-xl font-black text-slate-800 dark:text-white mt-1.5">{selectedRun.exam_name}</h3>
                      <p className="text-xs font-bold text-slate-400 dark:text-slate-500">
                        Exam: {selectedRun.exam_title} • Theory FM: {selectedRun.full_marks}
                        {includePractical && (
                          <span className="text-purple-600 dark:text-purple-400 font-extrabold">
                            {' '}• Practical FM: {practicalFullMarks} • Grand Total FM: {selectedRun.full_marks + practicalFullMarks}
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {/* Practical Included Toggle */}
                      <button
                        type="button"
                        onClick={handleToggleIncludePractical}
                        className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-all border ${
                          includePractical
                            ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                        title="Toggle Practical Marks inclusion"
                      >
                        {includePractical ? <CheckSquare size={14} /> : <Square size={14} />}
                        <span>Practical Included</span>
                      </button>

                      {includePractical && (
                        <div className="flex items-center gap-1.5 bg-purple-50 dark:bg-purple-950/50 px-2.5 py-1 rounded-xl border border-purple-200 dark:border-purple-800/80 animate-fadeIn">
                          <label className="text-[10px] font-black text-purple-800 dark:text-purple-300 whitespace-nowrap">Practical FM:</label>
                          <input
                            type="number"
                            min="1"
                            value={practicalFullMarks}
                            onChange={(e) => handleSetPracticalFullMarks(Math.max(1, parseInt(e.target.value) || 0))}
                            className="w-14 px-1.5 py-0.5 bg-white dark:bg-slate-900 border border-purple-300 dark:border-purple-700 rounded-lg text-xs font-black text-center text-purple-950 dark:text-white no-spinner [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          />
                        </div>
                      )}

                      <button
                        onClick={handleDownloadScorecardPdf}
                        disabled={isDownloadingScorecard || runResultsData.length === 0}
                        className="px-3.5 py-1.5 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-sm transition-all hover:scale-105"
                        title="Download complete attempt scorecard report with all student marks (PDF)"
                      >
                        {isDownloadingScorecard ? (
                          <>
                            <Loader2 size={14} className="animate-spin text-white" />
                            <span>Generating...</span>
                          </>
                        ) : (
                          <>
                            <Download size={14} />
                            <span>Scorecard (PDF)</span>
                          </>
                        )}
                      </button>

                      <button
                        onClick={handleExportScorecardCsv}
                        disabled={runResultsData.length === 0}
                        className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 transition-colors disabled:opacity-50"
                        title="Export as CSV Spreadsheet"
                      >
                        <FileText size={14} />
                        <span>Export CSV</span>
                      </button>
                    </div>
                  </div>

                  <div className="w-full overflow-hidden">
                    <table className="w-full text-left text-xs table-auto">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-[10.5px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                          <th className="py-2.5 px-2 w-12 text-center">Roll</th>
                          <th className="py-2.5 px-3 min-w-[140px]">Student / Batch</th>
                          <th className="py-2.5 px-2 text-center whitespace-nowrap">{includePractical ? 'Theory' : 'Score'}</th>
                          {includePractical && (
                            <>
                              <th className="py-2.5 px-2 text-center text-purple-700 dark:text-purple-400 whitespace-nowrap">
                                Practical <span className="text-[9px] text-purple-500">({practicalFullMarks})</span>
                              </th>
                              <th className="py-2.5 px-2 text-center whitespace-nowrap">Total</th>
                              <th className="py-2.5 px-1.5 text-center whitespace-nowrap">%</th>
                            </>
                          )}
                          <th className="py-2.5 px-2 text-center whitespace-nowrap">Status</th>
                          <th className="py-2.5 px-1.5 text-center whitespace-nowrap" title="Tab Switch Violations">Viol.</th>
                          <th className="py-2.5 px-2 text-right whitespace-nowrap">Sheet</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {runResultsData.map((res) => {
                          const theoryScore = Number(res.score) || 0;
                          const pracScore = includePractical ? (Number(practicalMarks[res.student_id]) || 0) : 0;
                          const grandTotal = theoryScore + pracScore;
                          const grandFM = (Number(selectedRun.full_marks) || 0) + (includePractical ? (Number(practicalFullMarks) || 0) : 0);
                          const percentage = grandFM > 0 ? ((grandTotal / grandFM) * 100).toFixed(1) : '0';

                          return (
                            <tr key={res.student_id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                              <td className="py-2.5 px-2 font-mono font-black text-slate-700 dark:text-slate-200 text-center text-xs">
                                {res.student_id}
                              </td>
                              <td className="py-2.5 px-3 min-w-[140px]">
                                <div className="font-bold text-slate-800 dark:text-slate-100 text-xs leading-tight">
                                  {res.name}
                                </div>
                                <div className="text-[10.5px] font-semibold text-slate-400 dark:text-slate-500 leading-tight mt-0.5">
                                  {res.batch || 'Standard'}
                                </div>
                              </td>
                              <td className="py-2.5 px-2 text-center font-extrabold text-primary-600 dark:text-primary-400 text-xs whitespace-nowrap">
                                {res.score} <span className="text-[10px] text-slate-400 font-normal">/ {res.full_marks}</span>
                              </td>

                              {includePractical && (
                                <>
                                  <td className="py-2.5 px-2 text-center">
                                    <div className="inline-flex items-center gap-1 justify-center">
                                      <input
                                        type="number"
                                        min="0"
                                        max={practicalFullMarks}
                                        value={practicalMarks[res.student_id] ?? ''}
                                        onChange={(e) => handleSetStudentPracticalMark(res.student_id, e.target.value)}
                                        placeholder="0"
                                        className="w-12 px-1 py-0.5 bg-purple-50/60 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 rounded-lg text-xs font-black text-center text-purple-950 dark:text-purple-200 focus:ring-2 focus:ring-purple-500 no-spinner [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                      />
                                      <span className="text-[10px] font-bold text-slate-400">/{practicalFullMarks}</span>
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-2 text-center font-black text-indigo-700 dark:text-indigo-400 text-xs whitespace-nowrap">
                                    {Number(grandTotal).toFixed(1)} <span className="text-[10px] text-slate-400 font-normal">/ {grandFM}</span>
                                  </td>
                                  <td className="py-2.5 px-1.5 text-center font-black text-xs whitespace-nowrap">
                                    <span className={parseFloat(percentage) >= 40 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500'}>
                                      {percentage}%
                                    </span>
                                  </td>
                                </>
                              )}

                              <td className="py-2.5 px-2 text-center whitespace-nowrap">
                                <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full border ${
                                  res.status === 'COMPLETED' 
                                    ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700' 
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                                }`}>
                                  {res.status}
                                </span>
                              </td>
                              <td className="py-2.5 px-1.5 text-center font-bold text-slate-600 dark:text-slate-400 text-xs">
                                {res.tab_violation_count || 0}
                              </td>
                              <td className="py-2.5 px-2 text-right whitespace-nowrap">
                                <button
                                  onClick={() => openAnswerSheet(res.student_id, selectedRun.exam_id)}
                                  className="px-2.5 py-1 bg-primary-50 dark:bg-slate-800 hover:bg-primary-100 dark:hover:bg-slate-700 text-primary-700 dark:text-primary-300 text-xs font-bold rounded-lg transition-all border border-primary-200 dark:border-slate-700 shadow-xs"
                                >
                                  View Sheet
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="p-16 text-center text-slate-400 dark:text-slate-500 font-bold">
                  Select an examination run from the left list to view student scorecards and answer sheets.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6. INITIALIZATION MODAL (EXAMINATION NAME PROMPT) */}
      {/* ========================================================================= */}
      {showInitModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#111827] rounded-3xl p-8 max-w-md w-full shadow-2xl border border-slate-200 dark:border-slate-800 animate-fadeIn">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-black text-slate-800 dark:text-white">Initialize Examination Run</h3>
              <button onClick={() => setShowInitModal(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"><X size={20}/></button>
            </div>
            
            <div className="bg-slate-50 dark:bg-[#1e293b]/70 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 mb-4 space-y-1 text-xs">
              <p className="text-slate-500 dark:text-slate-400 font-bold">
                Examination: <span className="text-slate-800 dark:text-white font-black">{selectedMonitorExam?.title}</span>
              </p>
              <p className="text-slate-500 dark:text-slate-400 font-bold">
                Target Batch: <span className="inline-block px-2 py-0.5 bg-primary-100 dark:bg-primary-950/60 text-primary-800 dark:text-primary-400 font-black rounded-md border border-primary-200 dark:border-primary-800">{selectedMonitorBatch}</span>
              </p>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mb-4">
              Enter an examination badge / attempt name for this batch run. This name will appear on the Results panel and will preserve past scores separately.
            </p>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Examination Attempt Name</label>
                <input
                  type="text"
                  required
                  value={initExamName}
                  onChange={(e) => setInitExamName(e.target.value)}
                  placeholder="e.g. DITA Half Yearly - Batch A (10:00 AM)"
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-[#1e293b]/70 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-slate-800 dark:text-white focus:ring-2 focus:ring-primary-500"
                />
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowInitModal(false)}
                  className="flex-1 px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-xl text-sm transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmInitialize}
                  className="flex-1 px-4 py-2.5 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-xl text-sm shadow-md"
                >
                  Initialize Exam
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 7. STUDENT ANSWER SHEET MODAL (SAFE WRAP & LONG CONTENT FIX) */}
      {/* ========================================================================= */}
      {selectedStudentForAnswers && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-3 sm:p-4">
          <div className="bg-white dark:bg-[#111827] rounded-3xl p-5 sm:p-6 max-w-4xl w-full shadow-2xl border border-slate-200 dark:border-slate-800 max-h-[88vh] flex flex-col overflow-hidden animate-fadeIn">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-3 flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary-50 dark:bg-primary-950/60 flex items-center justify-center text-primary-600 dark:text-primary-400 font-black border border-primary-100 dark:border-primary-900/60">
                  <FileText size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-800 dark:text-white">
                    {answerSheetData ? answerSheetData.student.name : 'Loading Answer Sheet...'}
                  </h3>
                  <p className="text-xs font-bold text-slate-400 dark:text-slate-500">
                    ID: {answerSheetData?.student?.student_id} • Score: {answerSheetData?.student?.score} / {answerSheetData?.student?.full_marks}
                  </p>
                </div>
              </div>
              <button onClick={closeAnswerSheet} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"><X size={20}/></button>
            </div>

            <div className="overflow-y-auto flex-1 space-y-4 pr-1.5 overscroll-contain">
              {isAnswerSheetLoading ? (
                <div className="p-12 text-center text-slate-400 dark:text-slate-500 font-bold">Loading submitted answer sheet...</div>
              ) : !answerSheetData ? (
                <div className="p-12 text-center text-slate-400 dark:text-slate-500 font-bold">No answers recorded for this session.</div>
              ) : (
                answerSheetData.answers.map((qa: any, idx: number) => {
                  const isCorrect = qa.is_correct;
                  const awarded = qa.awarded_marks !== null && qa.awarded_marks !== undefined ? Number(qa.awarded_marks) : (isCorrect ? Number(qa.marks) : 0);
                  const maxMarks = Number(qa.marks) || 0;
                  const isFull = isCorrect || (maxMarks > 0 && awarded >= maxMarks);
                  const isPartial = !isFull && awarded > 0;
                  return (
                    <div key={qa.question_id} className="p-4 rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-[#151f32] break-words">
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div className="flex-1 space-y-0.5">
                          <span className="font-extrabold text-slate-800 dark:text-white text-sm leading-relaxed block break-words">
                            {idx + 1}. {qa.question_text_en}
                          </span>
                          {qa.question_text_bn && (
                            <span className="font-bold text-slate-600 dark:text-slate-300 text-xs leading-relaxed block break-words">
                              {qa.question_text_bn}
                            </span>
                          )}
                        </div>
                        <span className={`text-xs font-black px-2.5 py-0.5 rounded-full flex-shrink-0 ${
                          isFull 
                            ? 'bg-green-100 dark:bg-green-950/60 text-green-700 dark:text-green-400 border border-green-200 dark:border-green-800' 
                            : isPartial 
                            ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800' 
                            : 'bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800'
                        }`}>
                          {isFull ? `+${awarded} Marks` : isPartial ? `+${awarded} / ${maxMarks} Marks (Partial)` : '0 Marks'}
                        </span>
                      </div>

                      <div className="space-y-2 text-xs pt-2 border-t border-slate-200/50 dark:border-slate-800">
                        <div>
                          <span className="font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-[10px] block mb-0.5">Student Submitted Answer:</span>
                          <div className="text-slate-800 dark:text-slate-200">
                            {renderAnswerContent(qa, qa.student_answer, isFull)}
                          </div>
                        </div>
                        <div>
                          <span className="font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider text-[10px] block mb-0.5">Correct Answer Key:</span>
                          <div className="text-emerald-900 dark:text-emerald-300">
                            {renderAnswerContent(qa, qa.correct_answer, true)}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800 flex-shrink-0">
              <button
                onClick={() => navigateAnswerSheet('prev')}
                className="px-3.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors border border-slate-200 dark:border-slate-700"
              >
                <ChevronLeft size={14} /> Prev Student
              </button>
              <button
                onClick={() => navigateAnswerSheet('next')}
                className="px-3.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors border border-slate-200 dark:border-slate-700"
              >
                Next Student <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 8. DELETE EXAMINATION RUN CONFIRMATION MODAL */}
      {/* ========================================================================= */}
      {runToDelete && (
        <div 
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-run-modal-title"
        >
          <div className="bg-white dark:bg-[#111827] rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-200 dark:border-slate-800 text-center animate-in fade-in zoom-in-95 duration-150 relative">
            <button
              onClick={() => {
                if (!isDeletingRun) {
                  setRunToDelete(null);
                  setDeleteRunError('');
                }
              }}
              disabled={isDeletingRun}
              className="absolute right-5 top-5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors"
              aria-label="Close dialog"
            >
              <X size={20} />
            </button>

            {/* Trash Can Icon */}
            <div className="w-16 h-16 rounded-3xl bg-red-50 dark:bg-red-950/60 border border-red-100 dark:border-red-900/60 flex items-center justify-center text-red-600 dark:text-red-400 mx-auto mb-4 shadow-sm">
              <Trash2 size={30} />
            </div>

            <h3 id="delete-run-modal-title" className="text-xl font-black text-slate-800 dark:text-white mb-1">
              Delete Examination Run?
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mb-5 leading-relaxed">
              You are about to permanently delete this examination run and its associated results.
            </p>

            {/* Run Details Box */}
            <div className="bg-slate-50 dark:bg-[#1e293b]/70 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-700 text-left space-y-2.5 mb-4 text-xs">
              <div>
                <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
                  Examination
                </span>
                <span className="font-extrabold text-slate-800 dark:text-white text-sm">
                  {runToDelete.exam_title || 'N/A'}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800">
                <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
                  Attempt / Badge
                </span>
                <span className="font-bold text-slate-700 dark:text-slate-200">
                  {runToDelete.exam_name || 'N/A'}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
                    Date & Time
                  </span>
                  <span className="font-bold text-slate-600 dark:text-slate-300">
                    {runToDelete.created_at
                      ? new Date(runToDelete.created_at).toLocaleDateString('en-GB', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : 'N/A'}
                  </span>
                </div>
                {runToDelete.total_students !== undefined && (
                  <span className="text-[11px] font-bold bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-700">
                    {runToDelete.completed_students || 0} / {runToDelete.total_students || 0} submitted
                  </span>
                )}
              </div>
            </div>

            {/* Warning Alert */}
            <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 py-2.5 px-3.5 rounded-xl border border-amber-200 dark:border-amber-800 mb-4">
              <AlertTriangle size={15} className="text-amber-600 dark:text-amber-400 flex-shrink-0" />
              <span>This action cannot be undone.</span>
            </div>

            {/* Error Message if any */}
            {deleteRunError && (
              <div className="text-xs font-bold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/60 p-3 rounded-xl border border-red-200 dark:border-red-800 mb-4 text-left">
                {deleteRunError}
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                disabled={isDeletingRun}
                onClick={() => {
                  setRunToDelete(null);
                  setDeleteRunError('');
                }}
                className="flex-1 px-4 py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-xl text-sm transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingRun}
                onClick={handleConfirmDeleteRun}
                className="flex-1 px-4 py-3 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl text-sm shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isDeletingRun ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 size={16} />
                    <span>Delete Run</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Single Student End Exam Confirmation Modal */}
      {studentToEnd && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#111827] rounded-3xl p-8 max-w-md w-full shadow-2xl border border-slate-200 dark:border-slate-800 text-center animate-fadeIn">
            <div className="w-16 h-16 bg-amber-100 dark:bg-amber-950/60 rounded-2xl flex items-center justify-center mx-auto mb-4 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
              <AlertTriangle size={32} />
            </div>
            <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-2">End Student Examination?</h3>
            
            <div className="bg-slate-50 dark:bg-[#1e293b]/70 p-4 rounded-2xl border border-slate-200/60 dark:border-slate-700 my-4 text-left text-sm space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-slate-400 dark:text-slate-500 font-bold text-xs uppercase">Student:</span>
                <span className="font-extrabold text-slate-800 dark:text-white">{studentToEnd.name}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400 dark:text-slate-500 font-bold text-xs uppercase">Student ID:</span>
                <span className="font-mono font-black text-slate-700 dark:text-slate-200">{studentToEnd.student_id}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400 dark:text-slate-500 font-bold text-xs uppercase">Batch:</span>
                <span className="font-bold text-primary-700 dark:text-primary-400">{studentToEnd.batch || selectedMonitorBatch}</span>
              </div>
            </div>

            <p className="text-slate-600 dark:text-slate-300 text-xs font-semibold mb-6 leading-relaxed">
              This will submit and finalize this student&apos;s current examination. Other students in this batch will continue their examinations uninterrupted.
            </p>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setStudentToEnd(null)}
                className="flex-1 px-4 py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-xl text-sm transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmEndStudentExam}
                className="flex-1 px-4 py-3 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl text-sm shadow-md transition-all flex items-center justify-center gap-2"
              >
                <Square size={16} /> End Examination
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Global End Examination Confirmation Modal */}
      {showGlobalEndConfirm && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#111827] rounded-3xl p-8 max-w-md w-full shadow-2xl border border-slate-200 dark:border-slate-800 text-center animate-fadeIn">
            <div className="w-16 h-16 bg-red-100 dark:bg-red-950/60 rounded-2xl flex items-center justify-center mx-auto mb-4 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800">
              <Square size={32} />
            </div>
            <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-2">End Examination?</h3>
            <p className="text-slate-600 dark:text-slate-300 text-sm font-semibold mb-4 leading-relaxed">
              This will finalize all currently active student examinations for <b className="text-slate-900 dark:text-white">{selectedMonitorBatch}</b> and calculate their results.
            </p>

            <div className="bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-xs font-bold p-3.5 rounded-xl border border-amber-200 dark:border-amber-800 mb-6 text-left space-y-1.5">
              <p>• Students who have already completed will not be submitted again.</p>
              <p>• This action cannot be undone.</p>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowGlobalEndConfirm(false)}
                className="flex-1 px-4 py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-xl text-sm transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmGlobalEndExam}
                className="flex-1 px-4 py-3 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl text-sm shadow-md transition-all flex items-center justify-center gap-2"
              >
                <Square size={16} /> End Examination
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Examination Run Initialization Modal (New Attempt / Retest) */}
      {showInitModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#111827] rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-200 dark:border-slate-800 text-left animate-fadeIn relative">
            <button
              onClick={() => setShowInitModal(false)}
              className="absolute right-5 top-5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Close"
            >
              <X size={20} />
            </button>

            <div className="w-14 h-14 rounded-2xl bg-primary-50 dark:bg-primary-950/60 border border-primary-100 dark:border-primary-900/60 flex items-center justify-center text-primary-600 dark:text-primary-400 mb-4 shadow-sm">
              <RotateCcw size={26} />
            </div>

            <h3 className="text-xl font-black text-slate-800 dark:text-white mb-1">
              {initTargetStudentId ? 'Initialize Student Session' : 'Initialize Examination Attempt'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mb-4 leading-relaxed">
              {initTargetStudentId
                ? `Initialize a clean examination session for student ID ${initTargetStudentId} in ${selectedMonitorBatch}.`
                : `Create a clean examination attempt for ${selectedMonitorBatch}. Previous attempts and answer sheets will remain safely preserved in Results.`}
            </p>

            <div className="space-y-3 mb-5">
              <div>
                <label className="block text-[11px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">
                  Examination Run Name / Attempt Badge
                </label>
                <input
                  type="text"
                  value={initExamName}
                  onChange={(e) => setInitExamName(e.target.value)}
                  placeholder="e.g. DITA with AI Half Yearly - Retest 1"
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#1e293b]/70 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-sm text-slate-800 dark:text-white focus:ring-2 focus:ring-primary-500"
                  autoFocus
                />
              </div>

              <div className="bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-xs font-semibold p-3 rounded-xl border border-amber-200 dark:border-amber-800 space-y-1">
                <p>• All student states (answers, score, timer, violations) will start completely fresh.</p>
                <p>• Unique question shuffle order will be generated per examinee.</p>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowInitModal(false)}
                className="flex-1 px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-xl text-sm transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isInitializingRun}
                onClick={handleConfirmInitialize}
                className="flex-1 px-4 py-2.5 bg-primary-600 hover:bg-primary-700 disabled:opacity-60 text-white font-bold rounded-xl text-sm shadow-md transition-all flex items-center justify-center gap-2"
              >
                {isInitializingRun ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Initializing Run...</span>
                  </>
                ) : (
                  <>
                    <RotateCcw size={15} />
                    <span>Initialize Run</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
