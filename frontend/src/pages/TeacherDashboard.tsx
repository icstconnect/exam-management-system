import { useState, useEffect, useRef, useMemo } from 'react';
import { socket, API_BASE } from '../App';
import { Users, Play, Unlock, UserPlus, BookOpen, Plus, AlertTriangle, ArrowLeft, Trash2, Square, CheckSquare, Award, Download, Lock, Edit, Eye, EyeOff, X, ChevronLeft, ChevronRight, RotateCcw, Search, Shuffle, Layers, ArrowRightLeft, FileText, List, LayoutGrid, Maximize2, Loader2, Send, CheckCircle2, Menu, Code2 } from 'lucide-react';
import { downloadTeacherQuestionPaperPdf, downloadExamScorecardPdf } from '../utils/pdfGenerator';
import Breadcrumbs, { type BreadcrumbItem } from '../components/Breadcrumbs';
import { InlineAlert, useToast } from '../components/ToastProvider';
import ConfirmModal from '../components/ConfirmModal';
import QuestionTextRenderer, { OptionTextRenderer } from '../components/QuestionTextRenderer';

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
  attended_count?: number;
  total_questions?: number;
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
  const { showToast } = useToast();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authPassword, setAuthPassword] = useState('');
  const [showAuthPassword, setShowAuthPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [socketConnected, setSocketConnected] = useState(socket.connected);
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    variant: 'danger' | 'warning' | 'primary';
    onConfirm: () => void;
  } | null>(null);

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
  const [showAddSectionForm, setShowAddSectionForm] = useState(false);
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
  const [confirmDeleteQuestion, setConfirmDeleteQuestion] = useState<{ question: any; qIndex: number } | null>(null);
  const [isDeletingQuestion, setIsDeletingQuestion] = useState(false);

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
    snippet_lang: 'none' as 'none' | 'html' | 'python',
    snippet_code: '',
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
  const [monitorExamTotalQuestions, setMonitorExamTotalQuestions] = useState<number>(0);
  const [examStartConflict, setExamStartConflict] = useState<{
    action: 'start' | 'resume';
    exam_id: string;
    exam_title: string;
    batch_name: string;
    conflicts: Array<{
      run_id: string;
      exam_id: string;
      exam_title: string;
      exam_name: string;
      batch_name: string;
      status: string;
      started_at: string | null;
      seconds_left: number | null;
    }>;
  } | null>(null);
  const [isResolvingStartConflict, setIsResolvingStartConflict] = useState(false);
  const [isEndingAllExams, setIsEndingAllExams] = useState(false);
  const [endAllFeedback, setEndAllFeedback] = useState<string>('');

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
  const [isRunResultsLoading, setIsRunResultsLoading] = useState(false);
  const [runStudentSearch, setRunStudentSearch] = useState('');
  const [runStatusFilter, setRunStatusFilter] = useState<'ALL' | 'COMPLETED' | 'OTHER'>('ALL');
  const [runSortBy, setRunSortBy] = useState<'roll' | 'score_desc' | 'score_asc' | 'violations_desc'>('roll');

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

  const fetchExamRuns = async (offset = 0, search = '', autoSelectFirst = false) => {
    setIsRunsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/exam-runs?limit=10&offset=${offset}&search=${encodeURIComponent(search)}`);
      if (res.ok) {
        const data = await res.json();
        const runs: ExamRun[] = data.runs || [];
        setExamRuns(runs);
        setExamRunsTotal(data.total_count || 0);
        setExamRunsOffset(data.offset || 0);
        if (autoSelectFirst && runs.length > 0 && (!selectedRun || !runs.some(r => r.run_id === selectedRun.run_id))) {
          openRunResults(runs[0]);
        }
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
    setRunStudentSearch('');
    setRunStatusFilter('ALL');
    setIsRunResultsLoading(true);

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
    } finally {
      setIsRunResultsLoading(false);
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
        fetchExamRuns(examRunsOffset, examRunsSearch, true);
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

  const openAnswerSheet = async (student_id: string, exam_id?: string, session_id?: string) => {
    setSelectedStudentForAnswers(student_id);
    setAnswerSheetData(null);
    setIsAnswerSheetLoading(true);
    try {
      const targetExamId = exam_id || selectedRun?.exam_id || selectedMonitorExamId;
      const params = new URLSearchParams();
      if (session_id) params.set('session_id', session_id);
      else if (selectedRun?.run_id) params.set('run_id', selectedRun.run_id);
      const qs = params.toString();
      const res = await fetch(`${API_BASE}/api/exams/${targetExamId}/results/${student_id}/answers${qs ? `?${qs}` : ''}`);
      if (res.ok) {
        setAnswerSheetData(await res.json());
      } else {
        showToast({ variant: 'error', title: 'Answer sheet unavailable', message: 'Could not load answers for this session.' });
      }
    } catch (e) {
      console.error(e);
      showToast({ variant: 'error', title: 'Network error', message: 'Failed to load student answer sheet.' });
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
      const nextRow = runResultsData[newIndex];
      openAnswerSheet(nextRow.student_id, selectedRun?.exam_id, nextRow.session_id);
    }
  };

  const handleDownloadTeacherQuestionPaper = async (exam_id: string, exam_title: string) => {
    if (downloadingExamId) return;
    setDownloadingExamId(exam_id);
    try {
      const res = await fetch(`${API_BASE}/api/exams/${exam_id}/teacher-question-paper`);
      if (!res.ok) throw new Error('Failed to fetch question paper data');
      const data = await res.json();
      await downloadTeacherQuestionPaperPdf(data);
      showToast({ variant: 'success', title: 'Question paper downloaded', message: `Saved PDF for ${exam_title}` });
    } catch (e) {
      console.error('Error downloading question paper:', e);
      showToast({ variant: 'error', title: 'Download failed', message: 'Failed to generate Teacher Question Paper PDF.' });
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
      showToast({ variant: 'success', title: 'Scorecard downloaded', message: `Saved PDF scorecard for ${selectedRun.exam_name}` });
    } catch (e) {
      console.error('Error downloading scorecard report PDF:', e);
      showToast({ variant: 'error', title: 'Download failed', message: 'Failed to generate Scorecard Report PDF.' });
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
    showToast({ variant: 'success', title: 'CSV exported', message: `Exported scorecard for ${selectedRun.exam_name}` });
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
    fetchExamRuns(0, '');
    checkRecovery();

    const handleConnect = () => {
      setSocketConnected(true);
      socket.emit('join_teacher_dashboard');
    };
    const handleDisconnect = () => {
      setSocketConnected(false);
    };
    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    
    socket.on('dashboard_update', (data: { exam_id?: string, target_batch?: string | null, students: StudentSession[], status: any, global_seconds_left?: number, assigned_batches?: string[], fullscreen_enforced?: boolean, total_questions?: number }) => {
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
      if (data.total_questions !== undefined) {
        setMonitorExamTotalQuestions(data.total_questions);
      }
    });

    socket.on('fullscreen_policy_updated', (data: { exam_id?: string, batch_name?: string, fullscreen_enforced: boolean }) => {
      if (data.exam_id && data.exam_id !== selectedMonitorExamIdRef.current) return;
      if (data.batch_name && selectedMonitorBatchRef.current && data.batch_name !== selectedMonitorBatchRef.current) return;
      setFullscreenEnforced(data.fullscreen_enforced);
    });

    socket.on('student_status_update', (data: { exam_id?: string, student_id: string, status: any, tab_violation_count?: number }) => {
      if (data.exam_id && data.exam_id !== selectedMonitorExamIdRef.current) return;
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

    socket.on('student_attended_update', (data: { exam_id?: string, session_id?: string, student_id: string, attended_count: number, total_questions?: number }) => {
      if (data.exam_id && data.exam_id !== selectedMonitorExamIdRef.current) return;
      setStudentsSession(prev => prev.map(s => {
        if (String(s.student_id) === String(data.student_id)) {
          return {
            ...s,
            attended_count: data.attended_count,
            total_questions: data.total_questions !== undefined ? data.total_questions : s.total_questions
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

    socket.on('exam_start_conflict', (data: {
      action: 'start' | 'resume';
      exam_id: string;
      exam_title: string;
      batch_name: string;
      conflicts: Array<{
        run_id: string;
        exam_id: string;
        exam_title: string;
        exam_name: string;
        batch_name: string;
        status: string;
        started_at: string | null;
        seconds_left: number | null;
      }>;
    }) => {
      setIsResolvingStartConflict(false);
      setExamStartConflict(data);
    });

    socket.on('end_all_exams_result', (data: { ended_count: number; message?: string; error?: string }) => {
      setIsEndingAllExams(false);
      const msg = data.error || data.message || 'Done.';
      setEndAllFeedback(msg);
      showToast({
        variant: data.error ? 'error' : data.ended_count > 0 ? 'success' : 'info',
        title: data.error ? 'End all failed' : 'Global examination control',
        message: msg
      });
      setTimeout(() => setEndAllFeedback(''), 5000);
    });

    socket.on('time_tick', (data: { exam_id?: string, batch_name?: string, seconds_left: number }) => {
      if (data.exam_id && data.exam_id !== selectedMonitorExamIdRef.current) return;
      if (data.batch_name && selectedMonitorBatchRef.current && data.batch_name !== selectedMonitorBatchRef.current) return;
      setExamSecondsLeft(data.seconds_left);
    });

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('dashboard_update');
      socket.off('fullscreen_policy_updated');
      socket.off('student_status_update');
      socket.off('student_attended_update');
      socket.off('exam_status_update');
      socket.off('exam_start_conflict');
      socket.off('end_all_exams_result');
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
      fetchExamRuns(0, examRunsSearch, true);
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
      const wasEditing = isEditingStudent;
      const savedName = newStudent.name;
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
        showToast({
          variant: 'success',
          title: wasEditing ? 'Student updated' : 'Student registered',
          message: `${savedName} saved successfully.`
        });
      } else {
        const data = await res.json().catch(() => ({}));
        showToast({ variant: 'error', title: 'Save failed', message: data.error || 'Could not save student.' });
      }
    } catch (e) {
      console.error(e);
      showToast({ variant: 'error', title: 'Network error', message: 'Could not reach server while saving student.' });
    }
  };

  const handleDeleteStudent = (id: string) => {
    setConfirmDialog({
      title: 'Delete student record',
      description: `Remove student ${id} from the roster? Past completed exam runs will still retain historical records.`,
      confirmLabel: 'Delete Student',
      variant: 'danger',
      onConfirm: async () => {
        setConfirmDialog(null);
        try {
          const res = await fetch(`${API_BASE}/api/students/${id}`, { method: 'DELETE' });
          if (res.ok) {
            fetchData();
            fetchBatches();
            showToast({ variant: 'success', title: 'Student removed', message: `Student ${id} deleted.` });
          } else {
            const data = await res.json().catch(() => ({}));
            showToast({ variant: 'error', title: 'Delete failed', message: data.error || 'Could not delete student.' });
          }
        } catch (e) {
          console.error(e);
          showToast({ variant: 'error', title: 'Network error', message: 'Failed to delete student.' });
        }
      }
    });
  };

  // Batch Management Handlers
  const handleCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const batchName = newBatchForm.name;
      const res = await fetch(`${API_BASE}/api/batches`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newBatchForm)
      });
      if (res.ok) {
        fetchBatches();
        setCreatingBatch(false);
        setNewBatchForm({ name: '', course_class: 'Class 5', session: '2026', description: '', status: 'ACTIVE' });
        showToast({ variant: 'success', title: 'Batch created', message: `Batch "${batchName}" is now active.` });
      } else {
        const data = await res.json();
        showToast({ variant: 'error', title: 'Create batch failed', message: data.error || 'Failed to create batch.' });
      }
    } catch (e) {
      console.error(e);
      showToast({ variant: 'error', title: 'Network error', message: 'Failed to create batch.' });
    }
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
        showToast({ variant: 'success', title: 'Batch updated', message: `Batch "${editingBatch.name}" saved.` });
        setEditingBatch(null);
      } else {
        const data = await res.json();
        showToast({ variant: 'error', title: 'Update batch failed', message: data.error || 'Failed to update batch.' });
      }
    } catch (e) {
      console.error(e);
      showToast({ variant: 'error', title: 'Network error', message: 'Failed to update batch.' });
    }
  };

  const handleDeleteBatch = (id: string) => {
    setConfirmDialog({
      title: 'Delete batch',
      description: 'Are you sure you want to remove this batch? Students in this batch should be moved first if needed.',
      confirmLabel: 'Delete Batch',
      variant: 'danger',
      onConfirm: async () => {
        setConfirmDialog(null);
        try {
          const res = await fetch(`${API_BASE}/api/batches/${id}`, { method: 'DELETE' });
          if (res.ok) {
            fetchBatches();
            showToast({ variant: 'success', title: 'Batch deleted', message: 'Batch removed successfully.' });
          } else {
            const data = await res.json();
            showToast({ variant: 'error', title: 'Delete failed', message: data.error || 'Failed to delete batch.' });
          }
        } catch (e) {
          console.error(e);
          showToast({ variant: 'error', title: 'Network error', message: 'Failed to delete batch.' });
        }
      }
    });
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
      const movedCount = selectedStudentsToMove.length;
      const res = await fetch(`${API_BASE}/api/batches/move-students`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_ids: selectedStudentsToMove,
          target_batch: targetMoveBatch
        })
      });
      if (res.ok) {
        showToast({ variant: 'success', title: 'Students moved', message: `Moved ${movedCount} student(s) to ${targetMoveBatch}.` });
        if (viewingBatchStudents) {
          openViewBatchStudents(viewingBatchStudents);
        }
        fetchBatches();
        fetchData();
        setSelectedStudentsToMove([]);
      } else {
        showToast({ variant: 'error', title: 'Move failed', message: 'Could not move selected students.' });
      }
    } catch (e) {
      console.error(e);
      showToast({ variant: 'error', title: 'Network error', message: 'Failed to move students.' });
    }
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
        showToast({ variant: 'success', title: 'Examination created', message: `"${examForm.title}" created. Add sections and questions now.` });
      } else {
        const data = await res.json().catch(() => ({}));
        showToast({ variant: 'error', title: 'Create exam failed', message: data.error || 'Could not create examination.' });
      }
    } catch (e) {
      console.error(e);
      showToast({ variant: 'error', title: 'Network error', message: 'Failed to create examination.' });
    }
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
        showToast({ variant: 'success', title: 'Examination updated', message: `Saved configuration for "${editExamForm.title}".` });
        setEditingExamId(null);
      } else {
        const data = await res.json().catch(() => ({}));
        showToast({ variant: 'error', title: 'Update failed', message: data.error || 'Failed to update examination.' });
      }
    } catch (e) {
      console.error(e);
      showToast({ variant: 'error', title: 'Network error', message: 'Failed to update examination.' });
    }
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
        const raw = await res.json();
        const data = [...(Array.isArray(raw) ? raw : [])].sort((a: Section, b: Section) =>
          (a.title || '').localeCompare(b.title || '', undefined, { numeric: true })
        );
        setBuilderSections(data);
        if (data.length > 0) {
          setActiveSectionId(prev => (prev && data.some((s: Section) => s.section_id === prev) ? prev : data[0].section_id));
        } else {
          setActiveSectionId('');
        }
      }
    } catch (e) { console.error(e); }
  };

  useEffect(() => {
    if (selectedExamIdBuilder) {
      setShowAddSectionForm(false);
      fetchSections(selectedExamIdBuilder);
    } else {
      setActiveSectionId('');
      setEditingQuestionId(null);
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
        setShowAddSectionForm(false);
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
        setShowAddSectionForm(false);
        fetchSections(selectedExamIdBuilder);
        fetchData();
        showToast({ variant: 'success', title: 'Section updated', message: `Updated section "${editSectionForm.title}".` });
      } else {
        showToast({ variant: 'error', title: 'Update failed', message: 'Failed to update section details.' });
      }
    } catch(e) {
      console.error('Error updating section:', e);
      showToast({ variant: 'error', title: 'Network error', message: 'Error updating section.' });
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
        showToast({ variant: 'success', title: 'Section deleted', message: 'Section and its questions were removed.' });
      } else {
        showToast({ variant: 'error', title: 'Delete failed', message: 'Failed to delete section.' });
      }
    } catch(e) {
      console.error('Error deleting section:', e);
      showToast({ variant: 'error', title: 'Network error', message: 'Error deleting section.' });
    }
  };

  const handleDeleteQuestion = async (question_id: string) => {
    if (!selectedExamIdBuilder) return;
    setIsDeletingQuestion(true);
    try {
      const res = await fetch(`${API_BASE}/api/questions/${question_id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setConfirmDeleteQuestion(null);
        if (editingQuestionId === question_id) {
          setEditingQuestionId(null);
          setQuestionForm({
            text_en: '',
            text_bn: '',
            snippet_lang: 'none',
            snippet_code: '',
            options: ['', '', '', ''],
            correct_answer: '',
            marks: 1,
            fitb_blanks: [''],
            fitb_extras: [],
            match_pairs: [{ left: '', right: '' }, { left: '', right: '' }]
          });
        }
        await fetchSections(selectedExamIdBuilder);
        setBuilderStatus('Question deleted');
        showToast({ variant: 'success', title: 'Question deleted', message: 'Question removed from section.' });
        setTimeout(() => setBuilderStatus(''), 3000);
      } else {
        const errData = await res.json().catch(() => ({}));
        showToast({ variant: 'error', title: 'Delete failed', message: errData.error || 'Failed to delete question.' });
      }
    } catch (e) {
      console.error('Error deleting question:', e);
      showToast({ variant: 'error', title: 'Network error', message: 'Error deleting question.' });
    } finally {
      setIsDeletingQuestion(false);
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
        showToast({ variant: 'error', title: 'Publish failed', message: data.error || 'Failed to publish exam.' });
      } else {
        setBuilderStatus('Examination published and ready for students');
        showToast({ variant: 'success', title: 'Examination published', message: 'This examination is now ready for batch monitoring.' });
        setTimeout(() => setBuilderStatus(''), 5000);
        await fetchData();
      }
    } catch (err) {
      console.error(err);
      showToast({ variant: 'error', title: 'Network error', message: 'Network error while publishing exam.' });
    } finally {
      setIsPublishing(false);
    }
  };

  const handleUnpublishExam = (examId: string) => {
    setConfirmDialog({
      title: 'Revert exam to draft',
      description: 'Revert this exam to DRAFT status? This allows you to edit sections and questions again.',
      confirmLabel: 'Revert to Draft',
      variant: 'warning',
      onConfirm: async () => {
        setConfirmDialog(null);
        setIsPublishing(true);
        try {
          const res = await fetch(`${API_BASE}/api/exams/${examId}/unpublish`, {
            method: 'POST'
          });
          const data = await res.json();
          if (!res.ok) {
            showToast({ variant: 'error', title: 'Revert failed', message: data.error || 'Failed to revert exam to draft.' });
          } else {
            setBuilderStatus('Exam reverted to draft');
            showToast({ variant: 'info', title: 'Reverted to draft', message: 'You can now modify sections and questions.' });
            setTimeout(() => setBuilderStatus(''), 4000);
            await fetchData();
          }
        } catch (err) {
          console.error(err);
          showToast({ variant: 'error', title: 'Network error', message: 'Network error while reverting exam.' });
        } finally {
          setIsPublishing(false);
        }
      }
    });
  };

  const extractCodeSnippet = (rawText: string) => {
    const text = rawText || '';
    const match = text.match(/```(html|python|py)\s*\r?\n([\s\S]*?)```/i);
    if (!match) {
      return { cleanText: text, snippetLang: 'none' as const, snippetCode: '' };
    }
    const rawLang = match[1].toLowerCase();
    const snippetLang = (rawLang === 'py' ? 'python' : rawLang) as 'html' | 'python';
    const snippetCode = (match[2] || '').replace(/^\r?\n|\r?\n$/g, '');
    const cleanText = text.replace(match[0], '').trim();
    return { cleanText, snippetLang, snippetCode };
  };

  const combineTextAndSnippet = (baseText: string, lang: 'none' | 'html' | 'python', code: string) => {
    const trimmedBase = (baseText || '').trimEnd();
    const cleanCode = (code || '').replace(/^\r?\n|\r?\n$/g, '');
    if (lang === 'none' || !cleanCode.trim()) return trimmedBase;
    return trimmedBase ? `${trimmedBase}\n\`\`\`${lang}\n${cleanCode}\n\`\`\`` : `\`\`\`${lang}\n${cleanCode}\n\`\`\``;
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
        showToast({ variant: 'warning', title: 'Missing blank answer', message: 'Please provide at least one correct answer for the blank(s).' });
        return;
      }
      const allExtras = questionForm.fitb_extras.filter(b => b.trim() !== '');
      payloadOptions = [...allBlanks, ...allExtras];
      payloadAnswer = JSON.stringify(allBlanks);
    } else if (currentSection.section_type === 'MATCH') {
      const validPairs = questionForm.match_pairs.filter(p => p.left.trim() !== '' && p.right.trim() !== '');
      if (validPairs.length < 2) {
        showToast({ variant: 'warning', title: 'Incomplete pairs', message: 'Please provide at least two matching pairs.' });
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

    const finalTextEn = combineTextAndSnippet(questionForm.text_en, questionForm.snippet_lang, questionForm.snippet_code);
    const finalTextBn = questionForm.text_bn.trim()
      ? combineTextAndSnippet(questionForm.text_bn, questionForm.snippet_lang, questionForm.snippet_code)
      : '';

    try {
      let res;
      if (editingQuestionId) {
        res = await fetch(`${API_BASE}/api/questions/${editingQuestionId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            question_text_en: finalTextEn,
            question_text_bn: finalTextBn,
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
            question_text_en: finalTextEn,
            question_text_bn: finalTextBn,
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
          snippet_lang: 'none',
          snippet_code: '',
          options: ['', '', '', ''],
          correct_answer: '',
          marks: 1,
          fitb_blanks: [''],
          fitb_extras: [],
          match_pairs: [{ left: '', right: '' }, { left: '', right: '' }]
        });
        setBuilderStatus('Question saved');
        showToast({ variant: 'success', title: 'Question saved', message: 'Question added to section.' });
        setTimeout(() => setBuilderStatus(''), 3000);
      } else {
        showToast({ variant: 'error', title: 'Save failed', message: 'Could not save question.' });
      }
    } catch (e) {
      console.error(e);
      showToast({ variant: 'error', title: 'Network error', message: 'Failed to save question.' });
    }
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

    const extractedEn = extractCodeSnippet(q.question_text_en || '');
    const extractedBn = extractCodeSnippet(q.question_text_bn || '');
    const detectedLang = extractedEn.snippetLang !== 'none' ? extractedEn.snippetLang : extractedBn.snippetLang;
    const detectedCode = extractedEn.snippetLang !== 'none' ? extractedEn.snippetCode : extractedBn.snippetCode;

    setQuestionForm({
      text_en: extractedEn.cleanText,
      text_bn: extractedBn.cleanText,
      snippet_lang: detectedLang,
      snippet_code: detectedCode,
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
      showToast({ variant: 'warning', title: 'Target batch required', message: 'Please select a Target Batch first.' });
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
      showToast({ variant: 'warning', title: 'Target batch required', message: 'Please select a Target Batch first.' });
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
      showToast({ variant: 'warning', title: 'Target batch required', message: 'Please select a Target Batch first.' });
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
      showToast({ variant: 'warning', title: 'Target batch required', message: 'Please select a Target Batch first.' });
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
    showToast({ variant: 'info', title: 'Initializing session', message: `Preparing attempt for ${selectedMonitorBatch}.` });
  };

  const handleStartExam = () => {
    if (!selectedMonitorBatch) {
      showToast({ variant: 'warning', title: 'Target batch required', message: 'Please select a Target Batch before starting the exam.' });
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

  const handleResolveExamStartConflict = (resolution: 'stop_conflicting' | 'force_start') => {
    if (!examStartConflict) return;
    setIsResolvingStartConflict(true);
    const eventName = examStartConflict.action === 'resume' ? 'teacher_resume_exam' : 'teacher_start_exam';
    socket.emit(eventName, {
      exam_id: examStartConflict.exam_id,
      batch_name: examStartConflict.batch_name,
      resolution
    });
    setExamStartConflict(null);
    setIsResolvingStartConflict(false);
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

  const handleEndAllExams = () => {
    if (isEndingAllExams) return;
    setIsEndingAllExams(true);
    setEndAllFeedback('');
    socket.emit('teacher_end_all_exams', {
      selected_exam_id: selectedMonitorExamId || undefined,
      selected_batch_name: selectedMonitorBatch || undefined
    });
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

  const handlePauseStudent = (session_id: string) => {
    socket.emit('teacher_pause_student', { session_id });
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
                      <span className="text-slate-400 font-semibold">➔</span>
                      <span className="font-extrabold text-purple-900 dark:text-purple-300 break-words">{rText}</span>
                    </div>
                    {!isCorrectVal && (
                      <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md flex-shrink-0 flex items-center gap-0.5 ${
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

    return <span className="font-semibold break-words whitespace-pre-wrap"><OptionTextRenderer text={String(rawVal)} /></span>;
  };

  const runScorecardStats = useMemo(() => {
    if (!selectedRun) {
      return { total: 0, completed: 0, avgScore: 0, avgPct: 0, passRate: 0, topScore: 0, topStudent: '', grandFM: 0 };
    }
    const grandFM = (Number(selectedRun.full_marks) || 0) + (includePractical ? (Number(practicalFullMarks) || 0) : 0);
    const total = runResultsData.length;
    const completed = runResultsData.filter(r => r.status === 'COMPLETED').length;
    if (total === 0) {
      return { total: 0, completed: 0, avgScore: 0, avgPct: 0, passRate: 0, topScore: 0, topStudent: '', grandFM };
    }
    let sum = 0;
    let passed = 0;
    let topScore = -1;
    let topStudent = '';
    for (const r of runResultsData) {
      const t = (Number(r.score) || 0) + (includePractical ? (Number(practicalMarks[r.student_id]) || 0) : 0);
      sum += t;
      if (grandFM > 0 && (t / grandFM) * 100 >= 40) passed++;
      if (t > topScore) {
        topScore = t;
        topStudent = r.name;
      }
    }
    const avgScore = sum / total;
    const avgPct = grandFM > 0 ? (avgScore / grandFM) * 100 : 0;
    const passRate = Math.round((passed / total) * 100);
    return { total, completed, avgScore, avgPct, passRate, topScore: Math.max(0, topScore), topStudent, grandFM };
  }, [selectedRun, runResultsData, includePractical, practicalFullMarks, practicalMarks]);

  const filteredRunResults = useMemo(() => {
    const q = runStudentSearch.trim().toLowerCase();
    const list = runResultsData.filter(r => {
      if (runStatusFilter === 'COMPLETED' && r.status !== 'COMPLETED') return false;
      if (runStatusFilter === 'OTHER' && r.status === 'COMPLETED') return false;
      if (!q) return true;
      return (
        String(r.student_id).toLowerCase().includes(q) ||
        (r.name || '').toLowerCase().includes(q) ||
        (r.batch || '').toLowerCase().includes(q)
      );
    });
    const getTotal = (r: ResultData) => (Number(r.score) || 0) + (includePractical ? (Number(practicalMarks[r.student_id]) || 0) : 0);
    return [...list].sort((a, b) => {
      if (runSortBy === 'score_desc') return getTotal(b) - getTotal(a) || String(a.student_id).localeCompare(String(b.student_id));
      if (runSortBy === 'score_asc') return getTotal(a) - getTotal(b) || String(a.student_id).localeCompare(String(b.student_id));
      if (runSortBy === 'violations_desc') return (b.tab_violation_count || 0) - (a.tab_violation_count || 0) || String(a.student_id).localeCompare(String(b.student_id));
      return String(a.student_id).localeCompare(String(b.student_id), undefined, { numeric: true });
    });
  }, [runResultsData, runStudentSearch, runStatusFilter, runSortBy, includePractical, practicalMarks]);

  if (!isAuthenticated) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <Breadcrumbs
          items={[
            { label: 'ICST Portal', to: '/' },
            { label: 'Teacher Panel Sign In' }
          ]}
        />

        <div className="flex flex-col items-center justify-center min-h-[60vh] px-4">
          <div className="w-full max-w-md bg-white dark:bg-[#19191b] rounded-2xl border border-neutral-200 dark:border-white/[0.08] p-7">
            <div className="text-center mb-6">
              <div className="w-12 h-12 bg-neutral-100 dark:bg-[#232325] rounded-xl flex items-center justify-center mx-auto mb-3.5 text-blue-600 dark:text-blue-400 border border-neutral-200 dark:border-white/[0.08]">
                <Lock size={22} strokeWidth={1.75} />
              </div>
              <h2 className="text-xl font-semibold text-neutral-900 dark:text-[#ededed]">Teacher Control Console</h2>
              <p className="text-neutral-500 dark:text-[#a1a1a6] text-sm mt-1">Enter the instructor master password to manage examinations</p>
            </div>

            {authError && (
              <InlineAlert
                variant="error"
                title="Authentication failed"
                message={authError}
                onClose={() => setAuthError('')}
                className="mb-5"
              />
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-[13px] font-medium text-neutral-700 dark:text-[#a1a1a6] mb-1.5">Master password</label>
                <div className="relative">
                  <input
                    type={showAuthPassword ? "text" : "password"}
                    required
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder="Enter master password"
                    className="block w-full pl-3.5 pr-10 py-2.5 bg-neutral-50 dark:bg-[#232325] border border-neutral-200 dark:border-white/[0.08] text-neutral-900 dark:text-[#ededed] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 text-sm font-medium"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAuthPassword(prev => !prev)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-neutral-400 hover:text-neutral-700 dark:text-[#85858b] dark:hover:text-[#ededed] focus:outline-none transition-colors"
                    title={showAuthPassword ? "Hide password" : "Show password"}
                    aria-label={showAuthPassword ? "Hide password" : "Show password"}
                  >
                    {showAuthPassword ? <EyeOff size={17} strokeWidth={1.5} /> : <Eye size={17} strokeWidth={1.5} />}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2.5 px-4 rounded-lg transition-colors duration-150 text-sm"
              >
                Access Teacher Dashboard
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const selectedMonitorExam = examsList.find(e => e.exam_id === selectedMonitorExamId);
  const activeBuilderSection = builderSections.find(s => s.section_id === activeSectionId);
  const publishedExamsCount = examsList.filter(e => e.status !== 'DRAFT').length;
  const activeExamineesCount = studentsSession.filter(s => s.status === 'EXAMINEE' || s.status === 'LOGGED_IN').length;

  const breadcrumbs: BreadcrumbItem[] = [
    { label: 'ICST Portal', to: '/' },
    {
      label: 'Teacher Panel',
      onClick: () => {
        setActiveTab('MONITOR');
        setSelectedExamIdBuilder(null);
      }
    }
  ];

  if (activeTab === 'MONITOR') {
    breadcrumbs.push({ label: 'Live Monitor' });
    if (selectedMonitorExam) breadcrumbs.push({ label: selectedMonitorExam.title });
    if (selectedMonitorBatch) breadcrumbs.push({ label: selectedMonitorBatch });
  } else if (activeTab === 'REGISTRATION') {
    breadcrumbs.push({
      label: 'Students',
      onClick: isEditingStudent
        ? () => {
            setIsEditingStudent(false);
            setNewStudent({ student_id: '', name: '', phone_no: '', student_class: 'Class 5', batch: batchesList[0]?.name || DEFAULT_BATCHES[0] });
          }
        : undefined
    });
    if (isEditingStudent && newStudent.student_id) {
      breadcrumbs.push({ label: `Edit Roll #${newStudent.student_id}` });
    }
  } else if (activeTab === 'BATCHES') {
    breadcrumbs.push({
      label: 'Batches',
      onClick: viewingBatchStudents ? () => setViewingBatchStudents(null) : undefined
    });
    if (viewingBatchStudents) breadcrumbs.push({ label: viewingBatchStudents.name });
  } else if (activeTab === 'EXAMS') {
    breadcrumbs.push({
      label: 'Examinations',
      onClick: selectedExamIdBuilder ? () => setSelectedExamIdBuilder(null) : undefined
    });
    if (selectedExamIdBuilder && currentBuilderExam) {
      breadcrumbs.push({
        label: currentBuilderExam.title,
        onClick: activeBuilderSection ? () => setActiveSectionId(activeBuilderSection.section_id) : undefined
      });
      if (activeBuilderSection) {
        breadcrumbs.push({ label: activeBuilderSection.title });
      }
    }
  } else if (activeTab === 'RESULTS') {
    breadcrumbs.push({
      label: 'Results',
      onClick: selectedRun ? () => setSelectedRun(null) : undefined
    });
    if (selectedRun) {
      breadcrumbs.push({
        label: selectedRun.exam_name,
        onClick: selectedStudentForAnswers ? () => closeAnswerSheet() : undefined
      });
    }
    if (selectedStudentForAnswers) {
      breadcrumbs.push({
        label: answerSheetData?.student?.name ? `Answer Sheet: ${answerSheetData.student.name}` : `Answer Sheet #${selectedStudentForAnswers}`
      });
    }
  }

  const navItems: Array<{
    id: 'MONITOR' | 'REGISTRATION' | 'BATCHES' | 'EXAMS' | 'RESULTS';
    label: string;
    Icon: React.FC<{ size?: number; strokeWidth?: number; className?: string }>;
    count?: number;
  }> = [
    { id: 'MONITOR', label: 'Live Monitor', Icon: Play },
    { id: 'REGISTRATION', label: 'Students', Icon: UserPlus, count: students.length },
    { id: 'BATCHES', label: 'Batches', Icon: Layers, count: batchesList.length },
    { id: 'EXAMS', label: 'Examinations', Icon: BookOpen, count: examsList.length },
    { id: 'RESULTS', label: 'Results', Icon: Award, count: examRunsTotal || examRuns.length }
  ];

  return (
    <div className="flex flex-col lg:flex-row gap-6 items-start pb-0">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar Shell (240px on Desktop, Drawer on Mobile) */}
      <aside
        className={`${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } fixed lg:sticky top-0 lg:top-20 left-0 z-50 lg:z-30 w-64 lg:w-60 h-screen lg:h-[calc(100vh-10.75rem)] bg-white dark:bg-[#0f0f10] border-r lg:border border-neutral-200 dark:border-white/[0.08] lg:rounded-2xl p-4 flex flex-col justify-between transition-transform duration-200 shrink-0`}
      >
        <div className="space-y-5">
          <div className="flex items-center justify-between px-2 pt-1">
            <div>
              <p className="text-sm font-semibold text-neutral-900 dark:text-[#ededed]">Teacher Console</p>
              <p className="text-xs text-neutral-500 dark:text-[#85858b]">Exam &amp; batch control</p>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:text-[#85858b] dark:hover:text-[#ededed]"
              aria-label="Close navigation menu"
            >
              <X size={18} strokeWidth={1.5} />
            </button>
          </div>

          <nav aria-label="Teacher Console Sections" className="space-y-1">
            {navItems.map(({ id, label, Icon, count }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setActiveTab(id);
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] font-medium transition-colors duration-150 ${
                    isActive
                      ? 'bg-neutral-100 dark:bg-[#232325] text-neutral-900 dark:text-[#ededed] border border-neutral-200/80 dark:border-white/[0.08]'
                      : 'text-neutral-600 dark:text-[#a1a1a6] hover:bg-neutral-100/70 dark:hover:bg-[#19191b] hover:text-neutral-900 dark:hover:text-[#ededed] border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="w-4 flex items-center justify-center shrink-0">
                      <Icon
                        size={16}
                        strokeWidth={1.5}
                        className={isActive ? 'text-blue-600 dark:text-blue-400' : 'text-neutral-400 dark:text-[#85858b]'}
                      />
                    </span>
                    <span className="truncate">{label}</span>
                  </span>
                  {count !== undefined && (
                    <span className="text-[11px] font-mono text-neutral-500 dark:text-[#85858b] tabular-nums">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-neutral-200 dark:border-white/[0.08] space-y-2.5">
          <div className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-neutral-50 dark:bg-[#19191b] border border-neutral-200 dark:border-white/[0.06] text-xs">
            <span className="flex items-center gap-2 text-neutral-600 dark:text-[#a1a1a6]">
              <span className={`w-2 h-2 rounded-full ${socketConnected ? 'bg-emerald-500' : 'bg-red-500'}`}></span>
              <span>{socketConnected ? 'LAN connected' : 'Disconnected'}</span>
            </span>
            <span className="font-mono text-[11px] text-neutral-400 dark:text-[#85858b]">Socket</span>
          </div>

          <button
            type="button"
            onClick={() => setIsAuthenticated(false)}
            className="w-full flex items-center justify-center gap-2 text-xs font-medium text-neutral-600 dark:text-[#a1a1a6] hover:text-red-600 dark:hover:text-[#e5484d] px-3 py-2 rounded-lg border border-neutral-200 dark:border-white/[0.08] hover:bg-red-50/70 dark:hover:bg-red-950/30 transition-colors duration-150"
          >
            <Lock size={14} strokeWidth={1.5} />
            <span>Lock Teacher Panel</span>
          </button>
        </div>
      </aside>

      {/* Main Fluid Content Area */}
      <div className="flex-1 min-w-0 w-full space-y-3">
        {/* Top Breadcrumb & Mobile Menu Header */}
        <div className="bg-white dark:bg-[#19191b] px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 rounded-lg bg-neutral-100 dark:bg-[#232325] text-neutral-700 dark:text-[#ededed] border border-neutral-200 dark:border-white/[0.08]"
              aria-label="Open navigation menu"
            >
              <Menu size={18} strokeWidth={1.5} />
            </button>
            <Breadcrumbs items={breadcrumbs} />
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs text-neutral-500 dark:text-[#85858b] tabular-nums">
            <span>{students.length} students</span>
            <span>•</span>
            <span>{batchesList.length} batches</span>
            <span>•</span>
            <span>{examsList.length} exams</span>
          </div>
        </div>

      {/* ========================================================================= */}
      {/* 1. MONITOR TAB */}
      {/* ========================================================================= */}
      {activeTab === 'MONITOR' && (
        <div className="lg:h-[calc(100vh-13.25rem)] lg:overflow-hidden grid grid-cols-1 lg:grid-cols-12 gap-3">
          {/* Left Pane: Examination Monitor (Controls, Metrics & Global Stop) — non-scrollable on desktop */}
          <div className="lg:col-span-4 xl:col-span-3 bg-white dark:bg-[#19191b] rounded-xl border border-neutral-200 dark:border-white/[0.08] flex flex-col lg:h-full min-h-0 lg:overflow-hidden p-2.5 justify-between gap-1.5 transition-colors">
            <div className="space-y-1.5">
              {/* Header + Live Run Status */}
              <div className="flex items-center justify-between gap-2 pb-1 border-b border-neutral-200 dark:border-white/[0.08]">
                <div>
                  <h3 className="text-sm font-semibold text-neutral-900 dark:text-[#ededed] leading-tight">Examination Monitor</h3>
                  <p className="hidden 2xl:block text-[11px] text-neutral-500 dark:text-[#85858b]">Exam &amp; batch control</p>
                </div>
                <span className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full border ${
                  monitorBatchStatus === 'STARTED'
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                    : monitorBatchStatus === 'PAUSED'
                      ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                      : 'bg-neutral-100 dark:bg-[#232325] text-neutral-700 dark:text-[#a1a1a6] border-neutral-200 dark:border-white/[0.08]'
                }`}>
                  {monitorBatchStatus}
                </span>
              </div>

              {/* Compact 2x2 Metrics Grid */}
              <div className="grid grid-cols-2 gap-1 text-[11px] tabular-nums">
                <div className="px-2 py-0.5 rounded-md bg-blue-50/70 dark:bg-blue-950/35 border border-blue-200/80 dark:border-blue-900/60 flex items-center justify-between gap-1">
                  <span className="text-neutral-500 dark:text-[#a1a1a6]">Active</span>
                  <span className="font-semibold text-blue-600 dark:text-blue-400">{activeExamineesCount}/{studentsSession.length}</span>
                </div>
                <div className="px-2 py-0.5 rounded-md bg-neutral-50 dark:bg-[#232325] border border-neutral-200 dark:border-white/[0.08] flex items-center justify-between gap-1">
                  <span className="text-neutral-500 dark:text-[#85858b]">Published</span>
                  <span className="font-semibold text-neutral-900 dark:text-[#ededed]">{publishedExamsCount}/{examsList.length}</span>
                </div>
                <div className="px-2 py-0.5 rounded-md bg-neutral-50 dark:bg-[#232325] border border-neutral-200 dark:border-white/[0.08] flex items-center justify-between gap-1">
                  <span className="text-neutral-500 dark:text-[#85858b]">Students</span>
                  <span className="font-semibold text-neutral-900 dark:text-[#ededed]">{students.length}</span>
                </div>
                <div className="px-2 py-0.5 rounded-md bg-neutral-50 dark:bg-[#232325] border border-neutral-200 dark:border-white/[0.08] flex items-center justify-between gap-1">
                  <span className="text-neutral-500 dark:text-[#85858b]">Runs</span>
                  <span className="font-semibold text-neutral-900 dark:text-[#ededed]">{examRunsTotal || examRuns.length}</span>
                </div>
              </div>

              {!socketConnected && (
                <div role="alert" className="px-2 py-1 rounded-md bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/70 text-amber-800 dark:text-amber-200 text-[11px] flex items-center gap-1.5">
                  <AlertTriangle size={12} className="shrink-0 text-amber-600 dark:text-amber-400" />
                  <span className="truncate font-medium">Socket disconnected — reconnecting...</span>
                </div>
              )}

              {/* Examination & Target Batch Selectors */}
              <div className="space-y-1">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-500 dark:text-[#85858b] mb-0.5">
                    Examination to monitor
                  </label>
                  <select
                    value={selectedMonitorExamId}
                    onChange={(e) => handleSelectMonitorExam(e.target.value)}
                    className="w-full px-2 py-1 bg-neutral-50 dark:bg-[#232325] border border-neutral-200 dark:border-white/[0.08] rounded-lg font-medium text-neutral-900 dark:text-[#ededed] text-xs focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                  >
                    {examsList.map(e => (
                      <option key={e.exam_id} value={e.exam_id} className="dark:bg-[#19191b]">
                        {e.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-neutral-500 dark:text-[#85858b] mb-0.5">
                    Target batch <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={selectedMonitorBatch}
                    onChange={(e) => handleSelectMonitorBatch(e.target.value)}
                    className={`w-full px-2 py-1 bg-neutral-50 dark:bg-[#232325] border rounded-lg font-medium text-xs focus:outline-none focus:ring-2 focus:ring-blue-600/30 ${
                      !selectedMonitorBatch
                        ? 'border-amber-400 dark:border-amber-700 text-amber-800 dark:text-amber-300'
                        : 'border-neutral-200 dark:border-white/[0.08] text-neutral-900 dark:text-[#ededed]'
                    }`}
                  >
                    {currentExamAssignedBatches.length > 1 && (
                      <option value="" className="dark:bg-[#19191b]">-- Select Target Batch --</option>
                    )}
                    {currentExamAssignedBatches.map(b => (
                      <option key={b} value={b} className="dark:bg-[#19191b]">
                        {b}
                      </option>
                    ))}
                    {currentExamAssignedBatches.length === 0 && (
                      <option value="" className="dark:bg-[#19191b]">No batches assigned</option>
                    )}
                  </select>
                </div>
              </div>

              {/* Timer + Fullscreen Policy + Action Controls */}
              {selectedMonitorExam && (
                <div className="space-y-1.5 pt-0.5">
                  <div className="grid grid-cols-2 gap-1.5">
                    <div className="bg-neutral-50 dark:bg-[#232325] px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-white/[0.08] flex items-center justify-between gap-1">
                      <span className="text-[11px] text-neutral-500 dark:text-[#85858b]">Time</span>
                      <span className="text-xs font-semibold text-neutral-900 dark:text-[#ededed] tabular-nums">
                        {!selectedMonitorBatch ? '--:--' : formatTimer(examSecondsLeft, monitorBatchStatus)}
                      </span>
                    </div>

                    {selectedMonitorBatch ? (
                      <button
                        type="button"
                        onClick={handleToggleFullscreenPolicy}
                        title={fullscreenEnforced ? 'Disable fullscreen enforcement for this batch' : 'Enable fullscreen enforcement for this batch'}
                        className={`px-2 py-1.5 rounded-lg font-medium text-[11px] flex items-center justify-center gap-1 transition-colors border whitespace-nowrap ${
                          fullscreenEnforced
                            ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50'
                            : 'bg-neutral-100 dark:bg-[#232325] border-neutral-200 dark:border-white/[0.08] text-neutral-600 dark:text-[#a1a1a6] hover:bg-neutral-200 dark:hover:bg-[#2c2c2f]'
                        }`}
                      >
                        <Maximize2 size={12} className="shrink-0" />
                        <span>FS:</span>
                        <span className={`px-1 rounded text-[10px] font-semibold ${
                          fullscreenEnforced ? 'bg-blue-600 text-white' : 'bg-neutral-300 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-200'
                        }`}>
                          {fullscreenEnforced ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    ) : (
                      <div />
                    )}
                  </div>

                  {monitorBatchStatus === 'DRAFT' && (
                    <div className="px-2 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 text-[11px] font-medium text-center">
                      Draft exam — publish before starting
                    </div>
                  )}

                  {monitorBatchStatus === 'CREATED' && (
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        onClick={triggerInitializeExam}
                        disabled={isInitializingRun}
                        className="bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-medium px-2 py-1.5 rounded-lg text-[11px] flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
                      >
                        {isInitializingRun ? <Loader2 size={12} className="animate-spin shrink-0" /> : <RotateCcw size={12} className="shrink-0" />}
                        <span>{isInitializingRun ? 'Init...' : 'Initialize Exam'}</span>
                      </button>
                      <button
                        onClick={handleStartExam}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium px-2 py-1.5 rounded-lg text-[11px] flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
                      >
                        <Play size={12} strokeWidth={1.75} className="shrink-0" /> Start Exam
                      </button>
                    </div>
                  )}

                  {monitorBatchStatus === 'STARTED' && (
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        onClick={handlePauseExam}
                        className="bg-amber-500 hover:bg-amber-600 text-white font-medium px-2 py-1.5 rounded-lg text-[11px] flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
                      >
                        <Lock size={12} className="shrink-0" /> Pause Exam
                      </button>
                      <button
                        onClick={handleStopExam}
                        className="bg-red-600 hover:bg-red-700 text-white font-medium px-2 py-1.5 rounded-lg text-[11px] flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
                      >
                        <Square size={12} className="shrink-0" /> Stop Exam
                      </button>
                    </div>
                  )}

                  {monitorBatchStatus === 'PAUSED' && (
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        onClick={handleResumeExam}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium px-2 py-1.5 rounded-lg text-[11px] flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
                      >
                        <Play size={12} className="shrink-0" /> Resume Exam
                      </button>
                      <button
                        onClick={handleStopExam}
                        className="bg-red-600 hover:bg-red-700 text-white font-medium px-2 py-1.5 rounded-lg text-[11px] flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
                      >
                        <Square size={12} className="shrink-0" /> Stop Exam
                      </button>
                    </div>
                  )}

                  {monitorBatchStatus === 'ENDED' && (
                    <button
                      onClick={triggerNewAttempt}
                      disabled={isInitializingRun}
                      className="w-full bg-neutral-800 dark:bg-[#232325] hover:bg-neutral-900 dark:hover:bg-[#2c2c2f] border border-neutral-700 dark:border-white/[0.12] disabled:opacity-60 text-white font-medium px-2.5 py-1.5 rounded-lg text-[11px] flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      {isInitializingRun ? <Loader2 size={12} className="animate-spin text-blue-400 shrink-0" /> : <RotateCcw size={12} className="shrink-0" />}
                      <span>{isInitializingRun ? 'Preparing...' : 'New Attempt / Retest'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Pinned Global Emergency Stop Control */}
            <div className="bg-red-50/70 dark:bg-red-950/20 p-2 rounded-lg border border-red-200/80 dark:border-red-900/60 space-y-1 shrink-0">
              <div className="flex items-center gap-1.5">
                <AlertTriangle size={12} className="text-red-600 dark:text-red-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-red-900 dark:text-red-300 leading-tight">Global Emergency Control</p>
                  <p className="hidden 2xl:block text-[10px] text-red-700/90 dark:text-red-400/90 leading-snug">
                    Stop &amp; submit all active exams across batches.
                  </p>
                </div>
              </div>
              {endAllFeedback && (
                <div className="text-[10px] font-medium px-2 py-0.5 rounded bg-white dark:bg-[#19191b] text-neutral-700 dark:text-[#ededed] border border-red-200 dark:border-red-800/70 truncate">
                  {endAllFeedback}
                </div>
              )}
              <button
                type="button"
                onClick={handleEndAllExams}
                disabled={isEndingAllExams}
                className="w-full bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-medium px-2.5 py-1.5 rounded-lg text-[11px] flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                {isEndingAllExams ? <Loader2 size={12} className="animate-spin shrink-0" /> : <Square size={12} className="shrink-0" />}
                <span>{isEndingAllExams ? 'Ending All...' : 'End All Examinations'}</span>
              </button>
            </div>
          </div>

          {/* Right Pane: Full-Height Student Live Monitor */}
          <div className="lg:col-span-8 xl:col-span-9 bg-white dark:bg-[#19191b] rounded-xl border border-neutral-200 dark:border-white/[0.08] relative flex flex-col lg:h-full min-h-0 overflow-hidden transition-colors">
            {isInitializingRun && (
              <div className="absolute inset-0 bg-white/85 dark:bg-[#19191b]/90 z-30 flex flex-col items-center justify-center gap-3">
                <Loader2 size={38} className="animate-spin text-blue-600 dark:text-blue-400" />
                <div className="text-center">
                  <h4 className="text-sm font-semibold text-neutral-900 dark:text-[#ededed]">Preparing Fresh Attempt...</h4>
                  <p className="text-xs text-neutral-500 dark:text-[#a1a1a6] mt-0.5">Generating student sessions &amp; shuffled question sets for {selectedMonitorBatch}</p>
                </div>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b border-neutral-200 dark:border-white/[0.08] shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-neutral-900 dark:text-[#ededed]">Student Live Monitor</h3>
                  <span className="text-[11px] text-neutral-500 dark:text-[#85858b] truncate hidden sm:inline">
                    • {selectedMonitorExam ? selectedMonitorExam.title : 'No exam'} • <span className="text-blue-600 dark:text-blue-400 font-medium">{selectedMonitorBatch || 'None'}</span> • <span className="font-medium text-neutral-700 dark:text-[#ededed]">{monitorBatchStatus}</span>
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {/* Status Legend */}
                <div className="hidden sm:flex items-center gap-2.5 text-[11px] font-medium">
                  <span className="flex items-center gap-1.5 text-neutral-500 dark:text-[#a1a1a6]"><span className="w-2 h-2 rounded-full bg-neutral-400"></span> Ready</span>
                  <span className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400"><span className="w-2 h-2 rounded-full bg-blue-500"></span> Logged In</span>
                  <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400"><span className="w-2 h-2 rounded-full bg-emerald-500"></span> Examinee</span>
                  <span className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400"><span className="w-2 h-2 rounded-full bg-amber-500"></span> Paused</span>
                  <span className="flex items-center gap-1.5 text-neutral-700 dark:text-[#ededed]"><span className="w-2 h-2 rounded-full bg-emerald-700"></span> Completed</span>
                </div>

                {/* View Toggle */}
                <div className="flex items-center bg-neutral-100 dark:bg-[#232325] p-0.5 rounded-lg border border-neutral-200 dark:border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => handleSetMonitorViewMode('card')}
                    title="Card View"
                    aria-label="Card View"
                    className={`p-1.5 rounded-md transition-colors ${
                      monitorViewMode === 'card'
                        ? 'bg-white dark:bg-[#19191b] text-blue-600 dark:text-blue-400'
                        : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-[#ededed]'
                    }`}
                  >
                    <LayoutGrid size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetMonitorViewMode('list')}
                    title="List View"
                    aria-label="List View"
                    className={`p-1.5 rounded-md transition-colors ${
                      monitorViewMode === 'list'
                        ? 'bg-white dark:bg-[#19191b] text-blue-600 dark:text-blue-400'
                        : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-[#ededed]'
                    }`}
                  >
                    <List size={15} />
                  </button>
                </div>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-3 max-h-[520px] lg:max-h-none">
            {!selectedMonitorBatch ? (
              <div className="p-10 text-center text-amber-800 dark:text-amber-300 bg-amber-50/60 dark:bg-amber-950/30 rounded-xl border border-dashed border-amber-200 dark:border-amber-800 text-sm font-medium">
                Please select a <span className="underline">Target Batch</span> from the dropdown above to view and control examinees.
              </div>
            ) : studentsSession.length === 0 ? (
              <div className="p-10 text-center text-neutral-500 dark:text-[#85858b] text-sm bg-neutral-50 dark:bg-[#232325]/40 rounded-xl border border-dashed border-neutral-200 dark:border-white/[0.08]">
                No examinees initialized for {selectedMonitorBatch} yet. Click &quot;Initialize Exam&quot; to assign passwords and prepare sessions.
              </div>
            ) : monitorViewMode === 'list' ? (
              /* ================= LIST VIEW ================= */
              <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-white/[0.08]">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 z-10 bg-neutral-50 dark:bg-[#141415] border-b border-neutral-200 dark:border-white/[0.08]">
                    <tr className="text-[11px] font-medium text-neutral-500 dark:text-[#85858b]">
                      <th className="py-3.5 px-4">Student ID</th>
                      <th className="py-3.5 px-4">Student Name</th>
                      <th className="py-3.5 px-4">Batch</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4 text-center">Attended Qs</th>
                      <th className="py-3.5 px-4 text-center">Violations</th>
                      <th className="py-3.5 px-4">Password</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 bg-white dark:bg-[#19191b] font-medium">
                    {studentsSession.map((st) => {
                      let statusBadge = 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-300 border-slate-300 dark:border-white/[0.08]';
                      if (st.status === 'LOGGED_IN') {
                        statusBadge = 'bg-blue-100 dark:bg-blue-950/80 text-blue-800 dark:text-blue-300 border-blue-300 dark:border-blue-700';
                      } else if (st.status === 'EXAMINEE') {
                        statusBadge = 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700';
                      } else if (st.status === 'PAUSED') {
                        statusBadge = 'bg-amber-100 dark:bg-amber-950/80 text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-700';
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
                            <span className="text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2.5 py-1 rounded-full border border-slate-200 dark:border-white/[0.08]">
                              {st.batch || selectedMonitorBatch || '-'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className={`text-[11px] font-semibold uppercase px-2.5 py-1 rounded-full border ${statusBadge}`}>
                              {st.status || 'READY'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <div className="inline-flex flex-col items-center">
                              <span className="font-extrabold text-xs text-slate-700 dark:text-slate-200">
                                <b className="text-primary-600 dark:text-primary-400 font-semibold">{st.attended_count || 0}</b>
                                <span className="text-slate-400 dark:text-slate-500 font-bold"> / {st.total_questions || monitorExamTotalQuestions || 0}</span>
                              </span>
                              <div className="w-16 bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden mt-1">
                                <div 
                                  className={`h-full rounded-full transition-all duration-300 ${
                                    st.status === 'COMPLETED' ? 'bg-purple-600' : (st.attended_count || 0) === (st.total_questions || monitorExamTotalQuestions || 0) && (st.total_questions || monitorExamTotalQuestions || 0) > 0 ? 'bg-emerald-500' : 'bg-primary-600'
                                  }`}
                                  style={{ width: `${Math.min(100, Math.round(((st.attended_count || 0) / (st.total_questions || monitorExamTotalQuestions || 1)) * 100))}%` }}
                                />
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <span className={`font-extrabold text-xs px-2 py-0.5 rounded-md ${
                              (st.tab_violation_count || 0) > 0 ? 'bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 font-semibold' : 'text-slate-400 dark:text-slate-500'
                            }`}>
                              {st.tab_violation_count || 0}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            {st.password_provided ? (
                              <span className="font-mono font-semibold text-slate-700 dark:text-slate-200 text-xs bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-200/60 dark:border-white/[0.08]">
                                {st.password_provided}
                              </span>
                            ) : (
                              <span className="text-slate-400 dark:text-slate-500 text-xs italic">Not generated</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* Pause Exam button for active student */}
                              {st.session_id && st.status === 'EXAMINEE' && (
                                <button
                                  onClick={() => handlePauseStudent(st.session_id)}
                                  title="Pause this student's examination"
                                  className="px-2.5 py-1 bg-amber-500 hover:bg-amber-600 text-white font-bold text-[11px] rounded-lg flex items-center gap-1 shadow-sm transition-colors"
                                >
                                  <Lock size={12} /> Pause Exam
                                </button>
                              )}

                              {/* Resume Exam / Unlock button when paused */}
                              {st.session_id && st.status === 'PAUSED' && (
                                <button
                                  onClick={() => handleUnpauseStudent(st.session_id)}
                                  title="Unlock & resume student examination workspace"
                                  className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-[11px] rounded-lg flex items-center gap-1 transition-colors"
                                >
                                  <Unlock size={12} /> Resume Exam
                                </button>
                              )}

                              {st.session_id && (st.status === 'EXAMINEE' || st.status === 'LOGGED_IN' || st.status === 'PAUSED') && (
                                <button
                                  onClick={() => setStudentToEnd(st)}
                                  title="End this student's examination"
                                  className="px-2.5 py-1 bg-red-50 dark:bg-red-950/50 hover:bg-red-100 dark:hover:bg-red-900/60 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800 font-medium text-[11px] rounded-lg flex items-center gap-1 transition-colors"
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
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-3">
                {studentsSession.map((st) => {
                  let statusBg = 'bg-neutral-50/70 dark:bg-[#232325]/50 border-neutral-200 dark:border-white/[0.08]';
                  let statusBadge = 'bg-neutral-100 dark:bg-[#19191b] text-neutral-700 dark:text-[#a1a1a6] border border-neutral-200 dark:border-white/[0.08]';

                  if (st.status === 'LOGGED_IN') {
                    statusBg = 'bg-blue-50/50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800/70';
                    statusBadge = 'bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-700';
                  } else if (st.status === 'EXAMINEE') {
                    statusBg = 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/70';
                    statusBadge = 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700';
                  } else if (st.status === 'PAUSED') {
                    statusBg = 'bg-amber-50/50 dark:bg-amber-950/25 border-amber-300 dark:border-amber-700/70';
                    statusBadge = 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700';
                  } else if (st.status === 'COMPLETED') {
                    statusBg = 'bg-emerald-50/40 dark:bg-emerald-950/15 border-emerald-200/80 dark:border-emerald-800/60';
                    statusBadge = 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700';
                  }

                  return (
                    <div key={st.session_id ? `${st.student_id}-${st.session_id}` : st.student_id} className={`p-3 rounded-xl border transition-colors ${statusBg}`}>
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-[11px] text-neutral-500 dark:text-[#85858b] tabular-nums">
                            <span className="font-mono">ID: {st.student_id}</span>
                            {st.batch && <span className="truncate text-[10px] px-1.5 py-0.2 rounded bg-neutral-200/70 dark:bg-[#19191b] text-neutral-600 dark:text-[#a1a1a6]">{st.batch}</span>}
                          </div>
                          <h4 className="font-semibold text-neutral-900 dark:text-[#ededed] text-sm leading-snug truncate mt-0.5">{st.name}</h4>
                        </div>
                        <span className={`text-[10px] font-medium uppercase px-2 py-0.5 rounded-full shrink-0 ${statusBadge}`}>
                          {st.status || 'READY'}
                        </span>
                      </div>

                      {st.password_provided && (
                        <div className="bg-white/80 dark:bg-[#19191b] px-2.5 py-1 rounded-lg border border-neutral-200/70 dark:border-white/[0.08] my-1.5 text-[11px] flex items-center justify-between gap-2">
                          <span className="text-neutral-500 dark:text-[#85858b]">Password</span>
                          <span className="font-mono font-medium text-neutral-800 dark:text-[#ededed] select-all">{st.password_provided}</span>
                        </div>
                      )}

                      {/* Compact Attended Progress */}
                      <div className="bg-white/80 dark:bg-[#19191b] p-2 rounded-lg border border-neutral-200/70 dark:border-white/[0.08] my-1.5 text-[11px]">
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-medium text-neutral-500 dark:text-[#85858b] flex items-center gap-1">
                            <CheckCircle2 size={11} className={(st.attended_count || 0) > 0 ? 'text-blue-600 dark:text-blue-400' : 'text-neutral-400'} />
                            Attended
                          </span>
                          <span className="font-semibold text-neutral-800 dark:text-[#ededed] tabular-nums">
                            <b className="text-blue-600 dark:text-blue-400 font-semibold">{st.attended_count || 0}</b>
                            <span className="text-neutral-400 dark:text-[#85858b] font-normal"> / {st.total_questions || monitorExamTotalQuestions || 0}</span>
                          </span>
                        </div>
                        <div className="w-full bg-neutral-200 dark:bg-neutral-700 h-1 rounded-full overflow-hidden">
                          <div 
                            className={`h-full rounded-full transition-all duration-300 ${
                              st.status === 'COMPLETED' ? 'bg-emerald-600' : (st.attended_count || 0) === (st.total_questions || monitorExamTotalQuestions || 0) && (st.total_questions || monitorExamTotalQuestions || 0) > 0 ? 'bg-emerald-500' : 'bg-blue-600'
                            }`}
                            style={{ width: `${Math.min(100, Math.round(((st.attended_count || 0) / (st.total_questions || monitorExamTotalQuestions || 1)) * 100))}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-neutral-200/60 dark:border-white/[0.06] text-[11px]">
                        <span className="font-medium text-neutral-500 dark:text-[#85858b] tabular-nums">Violations: <b className={(st.tab_violation_count || 0) > 0 ? 'text-red-500' : 'text-neutral-600 dark:text-[#a1a1a6]'}>{st.tab_violation_count || 0}</b></span>
                        
                        <div className="flex items-center gap-1">
                          {st.session_id && st.status === 'EXAMINEE' && (
                            <button
                              onClick={() => handlePauseStudent(st.session_id)}
                              title="Pause this student's examination"
                              className="px-2 py-0.5 bg-amber-500 hover:bg-amber-600 text-white font-medium text-[11px] rounded flex items-center gap-1 transition-colors"
                            >
                              <Lock size={11} /> Pause
                            </button>
                          )}

                          {st.session_id && st.status === 'PAUSED' && (
                            <button
                              onClick={() => handleUnpauseStudent(st.session_id)}
                              title="Unlock & resume student examination workspace"
                              className="px-2 py-0.5 bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-[11px] rounded flex items-center gap-1 transition-colors"
                            >
                              <Unlock size={11} /> Resume
                            </button>
                          )}

                          {st.session_id && (st.status === 'EXAMINEE' || st.status === 'LOGGED_IN' || st.status === 'PAUSED') && (
                            <button
                              onClick={() => setStudentToEnd(st)}
                              title="End this student's examination"
                              className="px-2 py-0.5 bg-red-50 dark:bg-red-950/50 hover:bg-red-100 dark:hover:bg-red-900/60 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800 font-medium text-[11px] rounded flex items-center gap-1 transition-colors"
                            >
                              <Square size={11} /> End
                            </button>
                          )}
                          {!st.session_id && (
                            <button
                              onClick={() => triggerInitializeStudent(st.student_id)}
                              className="px-2.5 py-0.5 bg-blue-600 hover:bg-blue-700 text-white font-medium text-[11px] rounded transition-colors"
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
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. REGISTRATION TAB */}
      {/* ========================================================================= */}
      {activeTab === 'REGISTRATION' && (
        <div className="lg:h-[calc(100vh-15.25rem)] lg:overflow-hidden grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Add / Edit Student Form (Scrollable inside Pane) */}
          <div className="lg:col-span-4 bg-white dark:bg-[#19191b] p-5 rounded-xl border border-neutral-200 dark:border-white/[0.08] lg:h-full overflow-y-auto transition-colors">
            <h3 className="text-base font-semibold text-neutral-900 dark:text-[#ededed] mb-4 flex items-center gap-2">
              <UserPlus className="text-blue-600 dark:text-blue-400" size={18} />
              {isEditingStudent ? 'Edit Student Details' : 'Register New Student'}
            </h3>

            <form onSubmit={handleCreateStudent} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-neutral-600 dark:text-[#a1a1a6] mb-1">Student ID (3-Digit)</label>
                <input
                  type="text"
                  required
                  value={newStudent.student_id}
                  onChange={(e) => setNewStudent({ ...newStudent, student_id: e.target.value })}
                  placeholder="e.g. 001, 067"
                  className="w-full px-3.5 py-2 bg-neutral-50 dark:bg-[#232325] border border-neutral-200 dark:border-white/[0.08] text-neutral-900 dark:text-[#ededed] rounded-lg font-medium text-sm focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-600 dark:text-[#a1a1a6] mb-1">Student Full Name</label>
                <input
                  type="text"
                  required
                  value={newStudent.name}
                  onChange={(e) => setNewStudent({ ...newStudent, name: e.target.value })}
                  placeholder="e.g. Rahul Sharma"
                  className="w-full px-3.5 py-2 bg-neutral-50 dark:bg-[#232325] border border-neutral-200 dark:border-white/[0.08] text-neutral-900 dark:text-[#ededed] rounded-lg font-medium text-sm focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-600 dark:text-[#a1a1a6] mb-1">Phone Number</label>
                <input
                  type="text"
                  required
                  value={newStudent.phone_no}
                  onChange={(e) => setNewStudent({ ...newStudent, phone_no: e.target.value })}
                  placeholder="e.g. 9876543210"
                  className="w-full px-3.5 py-2 bg-neutral-50 dark:bg-[#232325] border border-neutral-200 dark:border-white/[0.08] text-neutral-900 dark:text-[#ededed] rounded-lg font-medium text-sm focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-600 dark:text-[#a1a1a6] mb-1">Class / Standard</label>
                <select
                  value={newStudent.student_class}
                  onChange={(e) => setNewStudent({ ...newStudent, student_class: e.target.value })}
                  className="w-full px-3.5 py-2 bg-neutral-50 dark:bg-[#232325] border border-neutral-200 dark:border-white/[0.08] text-neutral-900 dark:text-[#ededed] rounded-lg font-medium text-sm focus:ring-2 focus:ring-blue-500"
                >
                  {CLASSES.map(c => <option key={c} value={c} className="dark:bg-[#19191b]">{c}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-600 dark:text-[#a1a1a6] mb-1">Assigned Batch</label>
                <select
                  value={newStudent.batch}
                  onChange={(e) => setNewStudent({ ...newStudent, batch: e.target.value })}
                  className="w-full px-3.5 py-2 bg-neutral-50 dark:bg-[#232325] border border-neutral-200 dark:border-white/[0.08] text-neutral-900 dark:text-[#ededed] rounded-lg font-medium text-sm focus:ring-2 focus:ring-blue-500"
                >
                  {batchesList.map(b => <option key={b.batch_id} value={b.name} className="dark:bg-[#19191b]">{b.name}</option>)}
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
                    className="flex-1 px-4 py-2 bg-neutral-100 dark:bg-[#232325] hover:bg-neutral-200 dark:hover:bg-[#2c2c2f] text-neutral-700 dark:text-[#ededed] font-medium rounded-lg text-sm transition-colors border border-neutral-200 dark:border-white/[0.08]"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg text-sm transition-colors"
                >
                  {isEditingStudent ? 'Update Student' : 'Save Student'}
                </button>
              </div>
            </form>
          </div>

          {/* Student List (Internally Scrollable Pane) */}
          <div className="lg:col-span-8 bg-white dark:bg-[#19191b] rounded-xl border border-neutral-200 dark:border-white/[0.08] flex flex-col lg:h-full min-h-0 overflow-hidden transition-colors">
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-neutral-200 dark:border-white/[0.08] shrink-0">
              <div>
                <h3 className="text-base font-semibold text-neutral-900 dark:text-[#ededed]">All Registered Students</h3>
                <p className="text-xs text-neutral-500 dark:text-[#85858b] tabular-nums">Total: {students.length} students</p>
              </div>
              <div className="flex items-center gap-2.5">
                {/* View Mode Toggle */}
                <div className="flex items-center bg-neutral-100 dark:bg-[#232325] p-0.5 rounded-lg border border-neutral-200 dark:border-white/[0.08]">
                  <button
                    onClick={() => setStudentsViewMode('list')}
                    title="List View"
                    className={`p-1.5 rounded-md transition-colors ${
                      studentsViewMode === 'list' ? 'bg-white dark:bg-[#19191b] text-blue-600 dark:text-blue-400' : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-[#ededed]'
                    }`}
                  >
                    <List size={15} />
                  </button>
                  <button
                    onClick={() => setStudentsViewMode('card')}
                    title="Card View"
                    className={`p-1.5 rounded-md transition-colors ${
                      studentsViewMode === 'card' ? 'bg-white dark:bg-[#19191b] text-blue-600 dark:text-blue-400' : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-[#ededed]'
                    }`}
                  >
                    <LayoutGrid size={15} />
                  </button>
                </div>

                <div className="relative w-52 sm:w-64">
                  <Search className="absolute left-3 top-2 text-neutral-400 dark:text-[#85858b]" size={15} />
                  <input
                    type="text"
                    placeholder="Search name, ID or batch..."
                    value={searchStudentQuery}
                    onChange={(e) => setSearchStudentQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 bg-neutral-50 dark:bg-[#232325] border border-neutral-200 dark:border-white/[0.08] text-neutral-900 dark:text-[#ededed] rounded-lg text-xs focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto max-h-[540px] lg:max-h-none">
            {studentsViewMode === 'list' ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm border-collapse">
                  <thead className="sticky top-0 z-10 bg-neutral-50 dark:bg-[#141415] border-b border-neutral-200 dark:border-white/[0.08]">
                    <tr className="text-[11px] font-medium text-neutral-500 dark:text-[#85858b]">
                      <th className="py-2.5 px-4">Roll ID</th>
                      <th className="py-2.5 px-3">Name</th>
                      <th className="py-2.5 px-3">Batch</th>
                      <th className="py-2.5 px-3">Class</th>
                      <th className="py-2.5 px-3">Phone</th>
                      <th className="py-2.5 px-4 text-right">Actions</th>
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
                          <td className="py-3 px-3 font-mono font-semibold text-slate-800 dark:text-slate-100">{s.student_id}</td>
                          <td className="py-3 px-3 font-bold text-slate-800 dark:text-slate-100">{s.name}</td>
                          <td className="py-3 px-3">
                            <span className="px-2.5 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold rounded-md border border-slate-200 dark:border-white/[0.08]">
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 p-4">
                {students
                  .filter(s => 
                    s.name.toLowerCase().includes(searchStudentQuery.toLowerCase()) ||
                    s.student_id.includes(searchStudentQuery) ||
                    (s.batch && s.batch.toLowerCase().includes(searchStudentQuery.toLowerCase()))
                  )
                  .map(s => (
                    <div key={s.student_id} className="p-4 rounded-2xl border border-slate-100 dark:border-white/[0.08] bg-slate-50/60 dark:bg-[#232325] hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-all flex flex-col justify-between">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div>
                          <span className="font-mono text-[11px] font-semibold bg-primary-50 dark:bg-primary-950/60 text-primary-700 dark:text-primary-400 px-2 py-0.5 rounded-md border border-primary-100 dark:border-primary-900/60 inline-block mb-1">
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
                      <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 dark:border-white/[0.08] text-xs font-bold mt-1">
                        <span className="text-slate-500 dark:text-slate-400">{s.class}</span>
                        <span className="bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2.5 py-0.5 rounded-full text-[10px] font-semibold border border-slate-200 dark:border-white/[0.08]">
                          {s.batch}
                        </span>
                      </div>
                    </div>
                  ))}
              </div>
            )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. BATCHES MANAGEMENT TAB */}
      {/* ========================================================================= */}
      {activeTab === 'BATCHES' && (
        <div className="lg:h-[calc(100vh-15.25rem)] lg:overflow-hidden flex flex-col">
          <div className="bg-white dark:bg-[#19191b] rounded-xl border border-neutral-200 dark:border-white/[0.08] flex flex-col flex-1 min-h-0 overflow-hidden transition-colors">
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-neutral-200 dark:border-white/[0.08] shrink-0">
              <div>
                <h3 className="text-base font-semibold text-neutral-900 dark:text-[#ededed]">Batch Management</h3>
                <p className="text-xs text-neutral-500 dark:text-[#85858b] mt-0.5">Create, edit, rename batches and organize students</p>
              </div>
              <div className="flex items-center gap-2.5">
                {/* View Mode Toggle */}
                <div className="flex items-center bg-neutral-100 dark:bg-[#232325] p-0.5 rounded-lg border border-neutral-200 dark:border-white/[0.08]">
                  <button
                    onClick={() => setBatchesViewMode('list')}
                    title="List View"
                    className={`p-1.5 rounded-md transition-colors ${
                      batchesViewMode === 'list' ? 'bg-white dark:bg-[#19191b] text-blue-600 dark:text-blue-400' : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-[#ededed]'
                    }`}
                  >
                    <List size={15} />
                  </button>
                  <button
                    onClick={() => setBatchesViewMode('card')}
                    title="Card View"
                    className={`p-1.5 rounded-md transition-colors ${
                      batchesViewMode === 'card' ? 'bg-white dark:bg-[#19191b] text-blue-600 dark:text-blue-400' : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-[#ededed]'
                    }`}
                  >
                    <LayoutGrid size={15} />
                  </button>
                </div>

                <div className="relative w-48 sm:w-60">
                  <Search className="absolute left-3 top-2 text-neutral-400 dark:text-[#85858b]" size={15} />
                  <input
                    type="text"
                    placeholder="Search batch..."
                    value={batchSearchQuery}
                    onChange={(e) => setBatchSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 bg-neutral-50 dark:bg-[#232325] border border-neutral-200 dark:border-white/[0.08] text-neutral-900 dark:text-[#ededed] rounded-lg text-xs focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <button
                  onClick={() => setCreatingBatch(true)}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-medium px-3.5 py-1.5 rounded-lg text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Plus size={15} /> New Batch
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto max-h-[580px] lg:max-h-none">
            {batchesViewMode === 'card' ? (
              /* Batches Grid View */
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-4">
              {batchesList
                .filter(b => b.name.toLowerCase().includes(batchSearchQuery.toLowerCase()))
                .map(batch => (
                  <div key={batch.batch_id} className="bg-white dark:bg-[#19191b] p-6 rounded-2xl shadow-sm border border-neutral-200 dark:border-white/[0.08] flex flex-col justify-between hover:shadow-md transition-all">
                    <div>
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <h4 className="text-lg font-semibold text-slate-800 dark:text-white">{batch.name}</h4>
                          <span className="text-xs font-bold text-slate-400 dark:text-slate-500">{batch.course_class || 'Class Standard'} • Session {batch.session || '2026'}</span>
                        </div>
                        <span className={`text-[10px] font-semibold uppercase px-2.5 py-1 rounded-full ${
                          batch.status === 'ACTIVE' ? 'bg-green-100 dark:bg-green-950/60 text-green-700 dark:text-green-400 border border-green-200 dark:border-green-800' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-white/[0.08]'
                        }`}>
                          {batch.status}
                        </span>
                      </div>

                      {batch.description && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium line-clamp-2 mb-4">{batch.description}</p>
                      )}

                      <div className="flex items-center gap-2 bg-slate-50 dark:bg-[#232325] p-3 rounded-2xl mb-4 border border-slate-100 dark:border-white/[0.08]">
                        <Users size={18} className="text-primary-600 dark:text-primary-400" />
                        <span className="text-sm font-extrabold text-slate-700 dark:text-slate-200">{batch.student_count || 0} Students Assigned</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-white/[0.08]">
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
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm border-collapse">
                  <thead className="sticky top-0 z-10 bg-neutral-50 dark:bg-[#141415] border-b border-neutral-200 dark:border-white/[0.08]">
                    <tr className="text-[11px] font-medium text-neutral-500 dark:text-[#85858b]">
                      <th className="py-2.5 px-4">Batch Name</th>
                      <th className="py-2.5 px-3">Class / Course</th>
                      <th className="py-2.5 px-3">Session</th>
                      <th className="py-2.5 px-3">Students</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-4 text-right">Actions</th>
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
                          <span className="px-2.5 py-0.5 bg-primary-50 dark:bg-primary-950/60 text-primary-700 dark:text-primary-400 text-xs font-semibold rounded-md border border-primary-100 dark:border-primary-900/60">
                            {batch.student_count || 0} students
                          </span>
                        </td>
                        <td className="py-3.5 px-3">
                          <span className={`text-[10px] font-semibold uppercase px-2.5 py-0.5 rounded-full ${
                            batch.status === 'ACTIVE' ? 'bg-green-100 dark:bg-green-950/60 text-green-700 dark:text-green-400 border border-green-200 dark:border-green-800' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-white/[0.08]'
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
            </div>
          </div>

          {/* Create Batch Modal */}
          {creatingBatch && (
            <div className="fixed inset-0 bg-slate-900/60  flex items-center justify-center z-50 p-4">
              <div className="bg-white dark:bg-[#19191b] rounded-2xl p-8 max-w-md w-full shadow-2xl border border-slate-200 dark:border-white/[0.08] ">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-xl font-semibold text-slate-800 dark:text-white">Create New Batch</h3>
                  <button onClick={() => setCreatingBatch(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"><X size={20}/></button>
                </div>
                <form onSubmit={handleCreateBatch} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Batch Name</label>
                    <input
                      type="text"
                      required
                      value={newBatchForm.name}
                      onChange={(e) => setNewBatchForm({ ...newBatchForm, name: e.target.value })}
                      placeholder="e.g. IX,X Batch 3"
                      className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#232325] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white rounded-xl font-bold text-sm focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Class / Course</label>
                    <input
                      type="text"
                      value={newBatchForm.course_class}
                      onChange={(e) => setNewBatchForm({ ...newBatchForm, course_class: e.target.value })}
                      placeholder="e.g. Class 9, 10"
                      className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#232325] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white rounded-xl font-bold text-sm focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Academic Session</label>
                    <input
                      type="text"
                      value={newBatchForm.session}
                      onChange={(e) => setNewBatchForm({ ...newBatchForm, session: e.target.value })}
                      placeholder="e.g. 2026-2027"
                      className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#232325] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white rounded-xl font-bold text-sm focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Description</label>
                    <textarea
                      value={newBatchForm.description}
                      onChange={(e) => setNewBatchForm({ ...newBatchForm, description: e.target.value })}
                      rows={2}
                      placeholder="Optional notes or schedule..."
                      className="w-full px-4 py-2 bg-slate-50 dark:bg-[#232325] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white rounded-xl font-medium text-sm focus:ring-2 focus:ring-primary-500"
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
            <div className="fixed inset-0 bg-slate-900/60  flex items-center justify-center z-50 p-4">
              <div className="bg-white dark:bg-[#19191b] rounded-2xl p-8 max-w-md w-full shadow-2xl border border-slate-200 dark:border-white/[0.08] ">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-xl font-semibold text-slate-800 dark:text-white">Edit / Rename Batch</h3>
                  <button onClick={() => setEditingBatch(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"><X size={20}/></button>
                </div>
                <form onSubmit={handleUpdateBatch} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Batch Name (Rename)</label>
                    <input
                      type="text"
                      required
                      value={editingBatch.name}
                      onChange={(e) => setEditingBatch({ ...editingBatch, name: e.target.value })}
                      className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#232325] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white rounded-xl font-bold text-sm focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Class / Course</label>
                    <input
                      type="text"
                      value={editingBatch.course_class || ''}
                      onChange={(e) => setEditingBatch({ ...editingBatch, course_class: e.target.value })}
                      className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#232325] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white rounded-xl font-bold text-sm focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Status</label>
                    <select
                      value={editingBatch.status}
                      onChange={(e) => setEditingBatch({ ...editingBatch, status: e.target.value })}
                      className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#232325] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white rounded-xl font-bold text-sm focus:ring-2 focus:ring-primary-500"
                    >
                      <option value="ACTIVE" className="dark:bg-[#19191b]">ACTIVE</option>
                      <option value="INACTIVE" className="dark:bg-[#19191b]">INACTIVE</option>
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
            <div className="fixed inset-0 bg-slate-900/60  flex items-center justify-center z-50 p-4">
              <div className="bg-white dark:bg-[#19191b] rounded-2xl p-8 max-w-3xl w-full shadow-2xl border border-slate-200 dark:border-white/[0.08] max-h-[85vh] flex flex-col ">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-xl font-semibold text-slate-800 dark:text-white">Students in {viewingBatchStudents.name}</h3>
                    <p className="text-xs font-bold text-slate-400 dark:text-slate-500">{batchStudents.length} total enrolled student(s)</p>
                  </div>
                  <button onClick={() => setViewingBatchStudents(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"><X size={20}/></button>
                </div>

                {/* Transfer Bar */}
                <div className="bg-slate-50 dark:bg-[#232325] p-4 rounded-2xl mb-4 border border-slate-200 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                    Selected: <b className="text-primary-600 dark:text-primary-400 font-semibold">{selectedStudentsToMove.length}</b> student(s)
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={targetMoveBatch}
                      onChange={(e) => setTargetMoveBatch(e.target.value)}
                      className="px-3 py-1.5 border border-slate-200 dark:border-white/[0.08] rounded-xl text-xs font-bold bg-white dark:bg-[#19191b] text-slate-800 dark:text-white"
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
                <div className="overflow-y-auto flex-1 border border-slate-100 dark:border-white/[0.08] rounded-2xl">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 dark:bg-[#232325] sticky top-0">
                      <tr className="border-b border-slate-200 dark:border-white/[0.08] text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                        <th className="p-3 w-10">
                          <input
                            type="checkbox"
                            checked={selectedStudentsToMove.length === batchStudents.length && batchStudents.length > 0}
                            onChange={(e) => {
                              if (e.target.checked) setSelectedStudentsToMove(batchStudents.map(s => s.student_id));
                              else setSelectedStudentsToMove([]);
                            }}
                            className="rounded border-slate-300 dark:border-white/[0.08] text-primary-600 focus:ring-primary-500"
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
                                  className="rounded border-slate-300 dark:border-white/[0.08] text-primary-600 focus:ring-primary-500"
                                />
                              </td>
                              <td className="p-3 font-mono font-semibold text-slate-800 dark:text-slate-100">{s.student_id}</td>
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
        <div className="lg:h-[calc(100vh-15.25rem)] lg:overflow-hidden flex flex-col">
          {!selectedExamIdBuilder ? (
            <div className="bg-white dark:bg-[#19191b] rounded-xl border border-neutral-200 dark:border-white/[0.08] flex flex-col flex-1 min-h-0 overflow-hidden transition-colors">
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-neutral-200 dark:border-white/[0.08] shrink-0">
                <div>
                  <h3 className="text-base font-semibold text-neutral-900 dark:text-[#ededed]">Examination Sets</h3>
                  <p className="text-xs text-neutral-500 dark:text-[#85858b] mt-0.5">Manage question sets and multi-batch assignments</p>
                </div>
                <div className="flex items-center gap-2.5">
                  {/* View Mode Toggle */}
                  <div className="flex items-center bg-neutral-100 dark:bg-[#232325] p-0.5 rounded-lg border border-neutral-200 dark:border-white/[0.08]">
                    <button
                      onClick={() => setExamsViewMode('list')}
                      title="List View"
                      className={`p-1.5 rounded-md transition-colors ${
                        examsViewMode === 'list' ? 'bg-white dark:bg-[#19191b] text-blue-600 dark:text-blue-400' : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-[#ededed]'
                      }`}
                    >
                      <List size={15} />
                    </button>
                    <button
                      onClick={() => setExamsViewMode('card')}
                      title="Card View"
                      className={`p-1.5 rounded-md transition-colors ${
                        examsViewMode === 'card' ? 'bg-white dark:bg-[#19191b] text-blue-600 dark:text-blue-400' : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-[#ededed]'
                      }`}
                    >
                      <LayoutGrid size={15} />
                    </button>
                  </div>

                  <button
                    onClick={() => setCreatingExam(true)}
                    className="bg-blue-600 hover:bg-blue-700 text-white font-medium px-3.5 py-1.5 rounded-lg text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <Plus size={15} /> Create Examination
                  </button>
                </div>
              </div>

              {deleteSuccessToast && (
                <div className="mx-4 mt-3 p-3 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 rounded-lg text-xs font-medium flex items-center justify-between shrink-0">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                    <span>{deleteSuccessToast}</span>
                  </div>
                  <button onClick={() => setDeleteSuccessToast('')} className="text-emerald-600 hover:text-emerald-800 font-semibold"><X size={14}/></button>
                </div>
              )}

              <div className="flex-1 min-h-0 overflow-y-auto max-h-[580px] lg:max-h-none">
              {examsViewMode === 'list' ? (
                /* Exams Table View */
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm border-collapse">
                    <thead className="sticky top-0 z-10 bg-neutral-50 dark:bg-[#141415] border-b border-neutral-200 dark:border-white/[0.08]">
                      <tr className="text-[11px] font-medium text-neutral-500 dark:text-[#85858b]">
                        <th className="py-2.5 px-4">Title</th>
                        <th className="py-2.5 px-3">Assigned Batches</th>
                        <th className="py-2.5 px-3">Duration</th>
                        <th className="py-2.5 px-3">Full Marks</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-4 text-right">Actions</th>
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
                                  <span key={b.batch_name} className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold rounded flex items-center gap-1 border border-slate-200 dark:border-white/[0.08]">
                                    {b.batch_name}
                                    {b.shuffle_enabled && <Shuffle size={10} className="text-primary-600 dark:text-primary-400" />}
                                  </span>
                                ))
                              ) : (
                                <span className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold rounded border border-slate-200 dark:border-white/[0.08]">
                                  {e.target_batch}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-3 text-slate-600 dark:text-slate-400 font-medium">{e.duration_minutes} Mins</td>
                          <td className="py-3.5 px-3 font-bold text-slate-700 dark:text-slate-200">{e.full_marks}</td>
                          <td className="py-3.5 px-3">
                            <span className={`px-2.5 py-0.5 text-xs font-semibold rounded-full uppercase border ${
                              e.status === 'CREATED'
                                ? 'bg-blue-100 dark:bg-blue-950/80 text-blue-800 dark:text-blue-300 border-blue-300 dark:border-blue-700'
                                : e.status === 'STARTED'
                                  ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
                                  : 'bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-300 border-slate-300 dark:border-white/[0.08]'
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
                                className="px-3 py-1.5 bg-neutral-100 dark:bg-[#232325] hover:bg-neutral-200 dark:hover:bg-[#2c2c2f] text-neutral-700 dark:text-[#ededed] text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors border border-neutral-200 dark:border-white/[0.08] disabled:opacity-60 whitespace-nowrap"
                              >
                                {downloadingExamId === e.exam_id ? (
                                  <>
                                    <Loader2 size={14} className="animate-spin text-blue-600 dark:text-blue-400" />
                                    <span>Generating PDF...</span>
                                  </>
                                ) : (
                                  <>
                                    <Download size={14} strokeWidth={1.5} />
                                    <span>Download Set</span>
                                  </>
                                )}
                              </button>
                              <button
                                onClick={() => setSelectedExamIdBuilder(e.exam_id)}
                                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg transition-colors duration-150 whitespace-nowrap"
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
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-4">
                  {examsList.map(e => (
                    <div key={e.exam_id} className="p-6 rounded-2xl border border-slate-100 dark:border-white/[0.08] bg-slate-50/60 dark:bg-[#232325] hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:shadow-md transition-all flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-3">
                          <h4 className="font-semibold text-slate-800 dark:text-white text-base leading-snug">{e.title}</h4>
                          <span className={`px-2.5 py-0.5 text-[10px] font-semibold rounded-full uppercase border ${
                            e.status === 'CREATED'
                              ? 'bg-blue-100 dark:bg-blue-950/80 text-blue-800 dark:text-blue-300 border-blue-300 dark:border-blue-700'
                              : e.status === 'STARTED'
                                ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-300 border-slate-300 dark:border-white/[0.08]'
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
                          <div className="pt-2 border-t border-slate-200/60 dark:border-white/[0.08]">
                            <span className="text-[10px] uppercase text-slate-400 dark:text-slate-500 tracking-wider block mb-1">Batches:</span>
                            <div className="flex flex-wrap gap-1">
                              {e.assigned_batches && e.assigned_batches.length > 0 ? (
                                e.assigned_batches.map(b => (
                                  <span key={b.batch_name} className="px-2 py-0.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-bold rounded-md border border-slate-200 dark:border-white/[0.08] flex items-center gap-1">
                                    {b.batch_name}
                                    {b.shuffle_enabled && <Shuffle size={10} className="text-primary-600 dark:text-primary-400" />}
                                  </span>
                                ))
                              ) : (
                                <span className="px-2 py-0.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-bold rounded-md border border-slate-200 dark:border-white/[0.08]">
                                  {e.target_batch}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="pt-4 border-t border-slate-200/60 dark:border-white/[0.08] flex items-center justify-between gap-2">
                        <button
                          onClick={() => handleDownloadTeacherQuestionPaper(e.exam_id, e.title)}
                          title="Download Full Question Set (PDF)"
                          disabled={downloadingExamId !== null}
                          className="px-2.5 py-1.5 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-lg flex items-center gap-1 border border-slate-200 dark:border-white/[0.08] transition-colors disabled:opacity-60"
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
            </div>
          ) : (
            /* Question & Section Builder Screen (Viewport-Locked Split Editor) */
            <div className="flex flex-col flex-1 min-h-0 gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2.5 bg-white dark:bg-[#19191b] px-4 py-2 rounded-xl border border-neutral-200 dark:border-white/[0.08] shrink-0 transition-colors">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    onClick={() => setSelectedExamIdBuilder(null)}
                    className="flex items-center gap-1.5 text-neutral-600 dark:text-[#a1a1a6] hover:text-neutral-900 dark:hover:text-[#ededed] font-medium text-xs sm:text-sm shrink-0"
                  >
                    <ArrowLeft size={16} /> Back to Exam Sets
                  </button>
                  <span className="text-neutral-300 dark:text-neutral-700 hidden sm:inline">|</span>
                  <div className="hidden sm:flex items-center gap-1.5 text-xs tabular-nums">
                    <span className="px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-[#232325] text-neutral-700 dark:text-[#ededed] border border-neutral-200 dark:border-white/[0.08] font-medium">
                      {totalAssignedSectionMarks} / {examFullMarks} M
                    </span>
                    <span className={`px-2 py-0.5 rounded-md border font-medium ${
                      examMarksLeftToAssign === 0
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                        : examMarksLeftToAssign > 0
                          ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800'
                          : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800'
                    }`}>
                      {examMarksLeftToAssign === 0 ? 'Fully Assigned' : examMarksLeftToAssign > 0 ? `${examMarksLeftToAssign} M Left` : `${Math.abs(examMarksLeftToAssign)} M Over`}
                    </span>
                  </div>
                </div>
                
                {builderStatus && (
                  <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1 rounded-full border border-emerald-200 dark:border-emerald-800">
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
                    className="bg-neutral-100 hover:bg-neutral-200 dark:bg-[#232325] dark:hover:bg-[#2c2c2f] disabled:opacity-60 text-neutral-700 dark:text-[#ededed] font-medium px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5 border border-neutral-200 dark:border-white/[0.08] transition-colors"
                  >
                    {downloadingExamId === selectedExamIdBuilder ? (
                      <>
                        <Loader2 size={13} className="animate-spin text-blue-600 dark:text-blue-400" />
                        <span>Generating PDF...</span>
                      </>
                    ) : (
                      <>
                        <Download size={13} />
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
                        className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-medium px-3.5 py-1.5 rounded-lg text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                        title="All marks and questions are assigned! Click to publish."
                      >
                        {isPublishing ? (
                          <>
                            <Loader2 size={13} className="animate-spin text-white" />
                            <span>Publishing...</span>
                          </>
                        ) : (
                          <>
                            <Send size={13} />
                            <span>Publish Exam</span>
                          </>
                        )}
                      </button>
                    ) : (
                      <div className="relative group">
                        <button
                          disabled
                          className="bg-neutral-100 dark:bg-[#232325] text-neutral-400 dark:text-[#5c5c63] font-medium px-3.5 py-1.5 rounded-lg text-xs flex items-center gap-1.5 cursor-not-allowed border border-neutral-200 dark:border-white/[0.08]"
                        >
                          <Send size={13} />
                          <span>Publish Exam</span>
                        </button>
                        <div className="absolute right-0 top-full mt-2 hidden group-hover:block z-40 w-72 p-3 bg-[#19191b] text-white text-xs rounded-xl shadow-xl border border-white/[0.12]">
                          <p className="font-semibold text-amber-400 flex items-center gap-1.5 mb-1">
                            <AlertTriangle size={14} /> Cannot Publish Yet
                          </p>
                          <p className="text-[11px] text-neutral-300 leading-snug">
                            {publishBlockReason}
                          </p>
                        </div>
                      </div>
                    )
                  ) : currentBuilderExam?.status === 'CREATED' ? (
                    <div className="flex items-center gap-2">
                      <span className="bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-medium px-2.5 py-1 rounded-lg flex items-center gap-1.5">
                        <CheckCircle2 size={13} className="text-emerald-600 dark:text-emerald-400" />
                        Published (Ready)
                      </span>
                      <button
                        onClick={() => handleUnpublishExam(selectedExamIdBuilder!)}
                        disabled={isPublishing}
                        className="text-xs font-medium text-neutral-500 hover:text-rose-600 dark:hover:text-rose-400 hover:underline px-1.5 py-1"
                        title="Revert back to draft if you need to modify sections/questions"
                      >
                        Revert to Draft
                      </button>
                    </div>
                  ) : (
                    <span className="bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-medium px-2.5 py-1 rounded-lg flex items-center gap-1.5">
                      Status: {currentBuilderExam?.status}
                    </span>
                  )}
                </div>
              </div>

              {/* Compact Sections Toolbar */}
              <div className="bg-white dark:bg-[#19191b] px-3.5 py-2 rounded-xl border border-neutral-200 dark:border-white/[0.08] shrink-0 transition-colors space-y-2">
                {isFullyAssigned && currentBuilderExam?.status === 'DRAFT' && (
                  <div className="px-3 py-2 bg-emerald-50 dark:bg-emerald-950/30 rounded-lg border border-emerald-200 dark:border-emerald-900/60 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs text-emerald-900 dark:text-emerald-200">
                      <CheckCircle2 size={15} className="text-emerald-600 dark:text-[#4cc38a] shrink-0" />
                      <span>All {examFullMarks} marks and question sets are complete. Ready to publish for students.</span>
                    </div>
                    <button
                      onClick={() => handlePublishExam(selectedExamIdBuilder!)}
                      disabled={isPublishing}
                      className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-medium px-3 py-1 rounded-md text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Send size={12} />
                      <span>{isPublishing ? 'Publishing...' : 'Publish Exam Now'}</span>
                    </button>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-1 min-w-0 overflow-x-auto pb-0.5">
                    <span className="text-[11px] font-semibold text-neutral-500 dark:text-[#85858b] uppercase tracking-wider shrink-0">Sections:</span>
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
                          className={`px-3 py-1.5 rounded-lg font-medium text-xs transition-colors flex items-center gap-2 cursor-pointer select-none shrink-0 border ${
                            isActive
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'bg-neutral-100 dark:bg-[#232325] text-neutral-700 dark:text-[#ededed] border-neutral-200 dark:border-white/[0.08] hover:bg-neutral-200 dark:hover:bg-[#2c2c2f]'
                          }`}
                        >
                          <span className="truncate max-w-[190px]">{sec.title}</span>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded tabular-nums ${isActive ? 'bg-white/20 text-white' : 'bg-white dark:bg-[#19191b] text-neutral-600 dark:text-[#a1a1a6]'}`}>
                            {sec.questions ? sec.questions.length : 0}/{totalQ}
                          </span>
                          <span className={`text-[10px] font-mono ${isActive ? 'text-blue-100' : 'text-neutral-500 dark:text-[#85858b]'}`}>
                            {sec.section_type} • {sec.section_marks}M{secMarksLeft > 0 ? ` (${secMarksLeft} left)` : ''} • {perQ}/Q
                          </span>

                          <button
                            type="button"
                            onClick={(e) => handleOpenEditSection(sec, e)}
                            title="Change Section Details & Marks Distribution"
                            className={`p-0.5 rounded transition-colors ${
                              isActive ? 'hover:bg-white/20 text-white' : 'hover:bg-neutral-300 dark:hover:bg-neutral-700 text-neutral-500 dark:text-[#a1a1a6]'
                            }`}
                          >
                            <Edit size={12} />
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmDeleteSection(sec);
                            }}
                            title="Delete Section"
                            className={`p-0.5 rounded transition-colors ${
                              isActive ? 'hover:bg-red-500 hover:text-white text-white/80' : 'hover:bg-red-100 dark:hover:bg-red-950/60 hover:text-red-600 text-neutral-400'
                            }`}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowAddSectionForm(prev => !prev)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 shrink-0 border transition-colors ${
                      showAddSectionForm
                        ? 'bg-neutral-200 dark:bg-[#2c2c2f] text-neutral-900 dark:text-[#ededed] border-neutral-300 dark:border-white/[0.15]'
                        : 'bg-neutral-100 dark:bg-[#232325] hover:bg-neutral-200 dark:hover:bg-[#2c2c2f] text-blue-600 dark:text-blue-400 border-neutral-200 dark:border-white/[0.08]'
                    }`}
                  >
                    <Plus size={13} />
                    <span>{showAddSectionForm ? 'Hide' : 'Add Section'}</span>
                  </button>
                </div>

                {/* Edit Section Details Modal */}
                {editingSection && (
                  <div className="fixed inset-0 bg-slate-900/60  flex items-center justify-center z-50 p-4">
                    <div className="bg-white dark:bg-[#19191b] rounded-2xl p-6 max-w-lg w-full shadow-2xl border border-slate-200 dark:border-white/[0.08] ">
                      <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-white/[0.08] mb-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-10 h-10 rounded-xl bg-primary-50 dark:bg-primary-950/60 text-primary-600 dark:text-primary-400 flex items-center justify-center">
                            <Edit size={20} />
                          </div>
                          <div>
                            <h3 className="text-lg font-semibold text-slate-800 dark:text-white">Change Section Details</h3>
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
                          <label className="block text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1.5">
                            Section Title <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            value={editSectionForm.title}
                            onChange={(e) => setEditSectionForm({ ...editSectionForm, title: e.target.value })}
                            placeholder="e.g. Section 1: Multiple Choice Questions"
                            className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#232325] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white rounded-xl text-sm font-bold focus:ring-2 focus:ring-primary-500"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1.5">
                            Question Type
                          </label>
                          <select
                            value={editSectionForm.section_type}
                            onChange={(e) => setEditSectionForm({ ...editSectionForm, section_type: e.target.value })}
                            className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-white/[0.08] rounded-xl text-sm font-bold bg-white dark:bg-[#232325] text-slate-900 dark:text-white focus:ring-2 focus:ring-primary-500"
                          >
                            <option value="MCQ" className="dark:bg-[#19191b]">Multiple Choice (MCQ)</option>
                            <option value="FITB" className="dark:bg-[#19191b]">Fill in the Blanks (FITB)</option>
                            <option value="TF" className="dark:bg-[#19191b]">True / False</option>
                            <option value="MATCH" className="dark:bg-[#19191b]">Match the Following</option>
                          </select>
                        </div>

                        <div className="grid grid-cols-3 gap-3 bg-slate-50 dark:bg-[#232325] p-4 rounded-2xl border border-slate-200 dark:border-white/[0.08]">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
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
                              className="w-full px-3 py-2 border border-slate-200 dark:border-white/[0.08] rounded-xl text-sm font-bold bg-white dark:bg-[#19191b] text-slate-900 dark:text-white focus:ring-2 focus:ring-primary-500"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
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
                              className="w-full px-3 py-2 border border-slate-200 dark:border-white/[0.08] rounded-xl text-sm font-bold bg-white dark:bg-[#19191b] text-slate-900 dark:text-white focus:ring-2 focus:ring-primary-500"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-primary-700 dark:text-primary-400 uppercase tracking-wider mb-1">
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
                            <div className="flex items-center justify-between px-3 py-2 bg-slate-50 dark:bg-[#232325]/60 rounded-xl border border-slate-200 dark:border-white/[0.08] text-xs">
                              <span className="font-bold text-slate-600 dark:text-slate-400">Exam Marks Left to Assign:</span>
                              <span className={`font-semibold ${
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

                        <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100 dark:border-white/[0.08]">
                          <button
                            type="button"
                            onClick={() => setEditingSection(null)}
                            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] font-bold text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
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
                  <div className="fixed inset-0 bg-slate-900/60  flex items-center justify-center z-50 p-4">
                    <div className="bg-white dark:bg-[#19191b] rounded-2xl p-6 max-w-md w-full shadow-2xl border border-slate-200 dark:border-white/[0.08] text-center ">
                      <div className="w-14 h-14 bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 rounded-2xl flex items-center justify-center mx-auto mb-3 border border-red-200 dark:border-red-800">
                        <Trash2 size={28} />
                      </div>
                      <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-1">Delete Section?</h3>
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

                {/* Confirm Delete Question Modal */}
                {confirmDeleteQuestion && (
                  <div className="fixed inset-0 bg-slate-900/60  flex items-center justify-center z-50 p-4">
                    <div className="bg-white dark:bg-[#19191b] rounded-2xl p-6 max-w-md w-full shadow-2xl border border-slate-200 dark:border-white/[0.08] text-center ">
                      <div className="w-14 h-14 bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 rounded-2xl flex items-center justify-center mx-auto mb-3 border border-rose-200 dark:border-rose-800">
                        <Trash2 size={28} />
                      </div>
                      <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-1">Delete Question?</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mb-4 leading-relaxed">
                        Are you sure you want to delete <b className="text-slate-800 dark:text-white">Q{confirmDeleteQuestion.qIndex + 1}: "{confirmDeleteQuestion.question.question_text_en?.slice(0, 80)}{confirmDeleteQuestion.question.question_text_en?.length > 80 ? '...' : ''}"</b>? This question will be permanently removed from this section.
                      </p>
                      <div className="flex gap-2.5">
                        <button
                          type="button"
                          disabled={isDeletingQuestion}
                          onClick={() => setConfirmDeleteQuestion(null)}
                          className="flex-1 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-xl text-xs transition-colors"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={isDeletingQuestion}
                          onClick={() => handleDeleteQuestion(confirmDeleteQuestion.question.question_id)}
                          className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-xs shadow-md disabled:opacity-50 flex items-center justify-center gap-1.5"
                        >
                          {isDeletingQuestion ? (
                            <>
                              <Loader2 size={14} className="animate-spin" />
                              <span>Deleting...</span>
                            </>
                          ) : (
                            'Yes, Delete Question'
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Add Section Form (Collapsed by default when sections exist to save vertical editor space) */}
                {(showAddSectionForm || builderSections.length === 0) && (
                <form onSubmit={handleAddSection} className="flex flex-wrap items-center gap-2 pt-2 border-t border-neutral-200 dark:border-white/[0.08]">
                  <input
                    type="text"
                    required
                    placeholder="New Section Title (e.g. Section A - Multiple Choice)"
                    value={newSectionForm.title}
                    onChange={(e) => setNewSectionForm({ ...newSectionForm, title: e.target.value })}
                    className="flex-1 min-w-[200px] px-3.5 py-2 bg-slate-50 dark:bg-[#232325] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white rounded-xl text-sm font-medium focus:ring-2 focus:ring-primary-500"
                  />
                  <select
                    value={newSectionForm.section_type}
                    onChange={(e) => setNewSectionForm({ ...newSectionForm, section_type: e.target.value })}
                    className="px-3.5 py-2 border border-slate-200 dark:border-white/[0.08] rounded-xl text-sm font-bold bg-white dark:bg-[#232325] text-slate-900 dark:text-white"
                  >
                    <option value="MCQ" className="dark:bg-[#19191b]">Multiple Choice (MCQ)</option>
                    <option value="FITB" className="dark:bg-[#19191b]">Fill in the Blanks (FITB)</option>
                    <option value="TF" className="dark:bg-[#19191b]">True / False</option>
                    <option value="MATCH" className="dark:bg-[#19191b]">Match the Following</option>
                  </select>

                  <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-[#232325] px-2.5 py-1 rounded-xl border border-slate-200 dark:border-white/[0.08]">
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
                      className="w-16 px-2 py-1 border border-slate-200 dark:border-white/[0.08] rounded-lg text-xs font-bold bg-white dark:bg-[#19191b] text-slate-900 dark:text-white text-center"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-[#232325] px-2.5 py-1 rounded-xl border border-slate-200 dark:border-white/[0.08]">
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
                      className="w-16 px-2 py-1 border border-slate-200 dark:border-white/[0.08] rounded-lg text-xs font-bold bg-white dark:bg-[#19191b] text-slate-900 dark:text-white text-center"
                    />
                  </div>

                  <span className="text-xs font-semibold text-primary-700 dark:text-primary-300 bg-primary-50 dark:bg-primary-950/60 px-2.5 py-1.5 rounded-lg border border-primary-200 dark:border-primary-800">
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
                    className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs rounded-lg transition-colors"
                  >
                    Add Section
                  </button>
                </form>
                )}
              </div>

              {/* Question Editor (Independently Scrollable Left Form & Right List with Pinned Headers) */}
              {activeSectionId && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 flex-1 min-h-0">
                  {/* Create / Edit Question Form */}
                  <div className="bg-white dark:bg-[#19191b] p-4 rounded-xl border border-neutral-200 dark:border-white/[0.08] flex flex-col lg:h-full min-h-0 overflow-hidden transition-colors">
                    <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-neutral-200 dark:border-white/[0.08] shrink-0">
                      <h4 className="text-sm sm:text-base font-semibold text-neutral-900 dark:text-[#ededed]">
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
                          <div className="flex items-center gap-1.5 flex-wrap justify-end">
                            <span className="text-[11px] font-medium bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 px-2.5 py-0.5 rounded-md border border-blue-200 dark:border-blue-900/60 tabular-nums">
                              {autoPerQ} M/Q
                            </span>
                            <span className={`text-[11px] font-medium px-2.5 py-0.5 rounded-md border tabular-nums ${
                              secMarksLeft === 0 
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800' 
                                : secMarksLeft > 0 
                                  ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800' 
                                  : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800'
                            }`}>
                              {secMarksLeft > 0 ? `${secMarksLeft} M Left` : secMarksLeft === 0 ? 'Section Full' : `${Math.abs(secMarksLeft)} M Over!`}
                            </span>
                          </div>
                        );
                      })()}
                    </div>

                    <div className="flex-1 min-h-0 overflow-y-auto pr-1">
                    <form onSubmit={handleSaveQuestion} className="space-y-3.5">
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                          <label className="block text-xs font-semibold text-neutral-500 dark:text-[#a1a1a6] uppercase tracking-wider">Question Text (English)</label>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() =>
                                setQuestionForm(prev => ({
                                  ...prev,
                                  snippet_lang: prev.snippet_lang === 'html' ? 'none' : 'html'
                                }))
                              }
                              className={`px-2 py-0.5 rounded border text-[11px] font-medium transition-colors ${
                                questionForm.snippet_lang === 'html'
                                  ? 'bg-blue-600 text-white border-blue-600'
                                  : 'bg-neutral-100 dark:bg-[#232325] hover:bg-neutral-200 dark:hover:bg-[#2c2c2f] border-neutral-200 dark:border-white/[0.08] text-blue-600 dark:text-blue-400'
                              }`}
                              title="Toggle inner HTML code snippet input box"
                            >
                              {questionForm.snippet_lang === 'html' ? 'HTML Snippet On' : '+ HTML Snippet'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setQuestionForm(prev => ({
                                  ...prev,
                                  snippet_lang: prev.snippet_lang === 'python' ? 'none' : 'python'
                                }))
                              }
                              className={`px-2 py-0.5 rounded border text-[11px] font-medium transition-colors ${
                                questionForm.snippet_lang === 'python'
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-neutral-100 dark:bg-[#232325] hover:bg-neutral-200 dark:hover:bg-[#2c2c2f] border-neutral-200 dark:border-white/[0.08] text-emerald-600 dark:text-emerald-400'
                              }`}
                              title="Toggle inner Python code snippet input box"
                            >
                              {questionForm.snippet_lang === 'python' ? 'Python Snippet On' : '+ Python Snippet'}
                            </button>
                            {builderSections.find(s => s.section_id === activeSectionId)?.section_type === 'FITB' && (
                              <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 ml-1">
                                Use <code className="bg-blue-50 dark:bg-blue-950/60 px-1 py-0.5 rounded font-mono">____</code> for blanks
                              </span>
                            )}
                          </div>
                        </div>
                        <textarea
                          required
                          rows={2}
                          value={questionForm.text_en}
                          onChange={(e) => setQuestionForm({ ...questionForm, text_en: e.target.value })}
                          placeholder={
                            builderSections.find(s => s.section_id === activeSectionId)?.section_type === 'FITB'
                              ? "e.g. Complete the blank in the sentence or code below using ____."
                              : "e.g. Which tag makes the heading appear largest?"
                          }
                          className="w-full px-3.5 py-2 bg-slate-50 dark:bg-[#232325] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white rounded-xl text-sm font-medium focus:ring-2 focus:ring-primary-500"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Question Text (Bengali Optional)</label>
                        <textarea
                          rows={2}
                          value={questionForm.text_bn}
                          onChange={(e) => setQuestionForm({ ...questionForm, text_bn: e.target.value })}
                          placeholder={
                            builderSections.find(s => s.section_id === activeSectionId)?.section_type === 'FITB'
                              ? "বাংলা প্রশ্ন লিখুন, শূন্যস্থানের জন্য ____ ব্যবহার করুন (ঐচ্ছিক)..."
                              : "বাংলা প্রশ্ন লিখুন (ঐচ্ছিক)..."
                          }
                          className="w-full px-3.5 py-2 bg-slate-50 dark:bg-[#232325] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white rounded-xl text-sm font-medium focus:ring-2 focus:ring-primary-500"
                        />
                      </div>

                      {/* Optional Inner Code Snippet Input Box (Works for MCQ, FITB, TF, MATCH) */}
                      {questionForm.snippet_lang !== 'none' && (
                        <div className="rounded-xl overflow-hidden border border-neutral-700 bg-[#1e1e1e]">
                          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-[#252526] border-b border-white/[0.08]">
                            <div className="flex items-center gap-2">
                              <div className="flex gap-1.5">
                                <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f56]" />
                                <span className="w-2.5 h-2.5 rounded-full bg-[#ffbd2e]" />
                                <span className="w-2.5 h-2.5 rounded-full bg-[#27c93f]" />
                              </div>
                              <span className="text-[11px] font-semibold text-[#cccccc] uppercase tracking-wider">
                                {questionForm.snippet_lang} Snippet
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {builderSections.find(s => s.section_id === activeSectionId)?.section_type === 'FITB' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setQuestionForm(prev => ({
                                      ...prev,
                                      snippet_code: `${prev.snippet_code}____`
                                    }))
                                  }
                                  className="px-2 py-0.5 rounded bg-[#2d2d30] hover:bg-[#3e3e42] text-[#9cdcfe] border border-white/[0.08] text-[11px] font-mono"
                                  title="Insert a ____ blank inside code snippet"
                                >
                                  + Insert ____
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setQuestionForm(prev => ({ ...prev, snippet_lang: 'none', snippet_code: '' }))}
                                className="px-2 py-0.5 rounded bg-[#2d2d30] hover:bg-red-900/50 text-[#a1a1a6] hover:text-red-300 border border-white/[0.08] text-[11px]"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                          <textarea
                            rows={4}
                            value={questionForm.snippet_code}
                            onChange={(e) => setQuestionForm(prev => ({ ...prev, snippet_code: e.target.value }))}
                            placeholder={
                              questionForm.snippet_lang === 'html'
                                ? builderSections.find(s => s.section_id === activeSectionId)?.section_type === 'FITB'
                                  ? '<h1 style="____: lightpink;">Hello</h1>'
                                  : '<p style="color: blue;">Hello World</p>'
                                : builderSections.find(s => s.section_id === activeSectionId)?.section_type === 'FITB'
                                  ? 'if num % 2 == ____:\n    print("Even")'
                                  : 'x = 10\nprint(x)'
                            }
                            className="w-full px-3.5 py-2.5 bg-[#1e1e1e] text-[#d4d4d4] placeholder:text-[#6b7280] font-mono text-xs sm:text-sm leading-relaxed focus:outline-none resize-y"
                            style={{ fontFamily: "'JetBrains Mono', 'Fira Code', Consolas, Menlo, monospace" }}
                          />
                        </div>
                      )}

                      {/* Options rendering by section type */}
                      {(() => {
                        const sec = builderSections.find(s => s.section_id === activeSectionId);
                        if (sec?.section_type === 'MCQ') {
                          return (
                            <div className="space-y-2">
                              <label className="block text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Options & Correct Answer</label>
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
                                    className="flex-1 px-3 py-1.5 bg-slate-50 dark:bg-[#232325] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white rounded-xl text-sm font-medium"
                                  />
                                </div>
                              ))}
                            </div>
                          );
                        } else if (sec?.section_type === 'TF') {
                          return (
                            <div>
                              <label className="block text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2">Select Correct Answer</label>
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
                            <div className="space-y-4 bg-slate-50/70 dark:bg-[#232325] p-4 rounded-2xl border border-slate-200 dark:border-white/[0.08]">
                              <div>
                                <div className="flex items-center justify-between mb-1">
                                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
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
                                        className="flex-1 px-3 py-1.5 bg-white dark:bg-[#19191b] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white rounded-xl text-sm font-medium focus:ring-2 focus:ring-primary-500"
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

                              <div className="pt-3 border-t border-slate-200 dark:border-white/[0.08]">
                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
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
                                        className="flex-1 px-3 py-1.5 bg-white dark:bg-[#19191b] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white rounded-xl text-sm font-medium focus:ring-2 focus:ring-primary-500"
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
                            <div className="space-y-3 bg-slate-50/70 dark:bg-[#232325] p-4 rounded-2xl border border-slate-200 dark:border-white/[0.08]">
                              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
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
                                      className="flex-1 px-3 py-1.5 bg-white dark:bg-[#19191b] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white rounded-xl text-sm font-medium focus:ring-2 focus:ring-primary-500"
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
                                      className="flex-1 px-3 py-1.5 bg-white dark:bg-[#19191b] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white rounded-xl text-sm font-medium focus:ring-2 focus:ring-primary-500"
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
                          <div className="bg-slate-50 dark:bg-[#232325] p-3.5 rounded-2xl border border-slate-200 dark:border-white/[0.08] space-y-2.5">
                            <div className="flex items-center justify-between">
                              <div>
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">Question Marks</span>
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
                                  className="w-20 px-2.5 py-1 border border-slate-200 dark:border-white/[0.08] rounded-xl text-sm font-extrabold text-primary-700 dark:text-primary-400 bg-white dark:bg-[#19191b] text-center"
                                />
                                <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Marks</span>
                              </div>
                            </div>

                            <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 dark:border-white/[0.08]/60 text-xs">
                              <span className="font-bold text-slate-600 dark:text-slate-400">
                                Marks Left to Assign in Section:
                              </span>
                              <div className="flex items-center gap-2">
                                <span className={`font-semibold px-2 py-0.5 rounded-lg ${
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
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                const curSec = builderSections.find(s => s.section_id === activeSectionId);
                                const qIdx = curSec?.questions?.findIndex(q => q.question_id === editingQuestionId) ?? 0;
                                const qObj = curSec?.questions?.find(q => q.question_id === editingQuestionId);
                                if (qObj) {
                                  setConfirmDeleteQuestion({ question: qObj, qIndex: qIdx >= 0 ? qIdx : 0 });
                                }
                              }}
                              className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/50 text-rose-600 dark:text-rose-400 font-bold rounded-xl text-sm transition-colors flex items-center justify-center gap-1.5"
                              title="Delete this question"
                            >
                              <Trash2 size={14} />
                              <span>Delete</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingQuestionId(null);
                                setQuestionForm({
                                  text_en: '', text_bn: '', snippet_lang: 'none', snippet_code: '', options: ['', '', '', ''], correct_answer: '', marks: 1, fitb_blanks: [''], fitb_extras: [], match_pairs: [{ left: '', right: '' }, { left: '', right: '' }]
                                });
                              }}
                              className="flex-1 px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-xl text-sm transition-colors"
                            >
                              Cancel
                            </button>
                          </>
                        )}
                        <button
                          type="submit"
                          className="flex-1 px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-xl text-sm shadow-md"
                        >
                          {editingQuestionId ? 'Update Question' : 'Save Question'}
                        </button>
                      </div>
                    </form>

                    {/* Exam Creation Only: HTML & Python Code Snippet Instructions with Examples */}
                    <div className="mt-5 pt-4 border-t border-neutral-200 dark:border-white/[0.08] space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-neutral-800 dark:text-[#ededed]">
                          <Code2 size={15} className="text-blue-600 dark:text-blue-400" />
                          <span>Code Snippet Instructions (HTML &amp; Python)</span>
                        </div>
                        <span className="text-[11px] text-neutral-500 dark:text-[#85858b]">
                          VS Code Dark+ highlighting
                        </span>
                      </div>

                      <p className="text-xs text-neutral-600 dark:text-[#a1a1a6] leading-relaxed">
                        Click <strong className="font-medium text-neutral-900 dark:text-[#ededed]">+ HTML Snippet</strong> or <strong className="font-medium text-neutral-900 dark:text-[#ededed]">+ Python Snippet</strong> above to open an inner VS Code Dark+ snippet editor for any question type (including <strong className="font-medium text-neutral-900 dark:text-[#ededed]">FITB</strong> with <code className="font-mono text-[11px] bg-neutral-100 dark:bg-[#232325] px-1 py-0.5 rounded border border-neutral-200 dark:border-white/[0.08]">____</code> blanks inside code or prose). Wrap inline tags like <code className="font-mono text-[11px] bg-neutral-100 dark:bg-[#232325] px-1.5 py-0.5 rounded border border-neutral-200 dark:border-white/[0.08]">`&lt;p&gt;`</code> or <code className="font-mono text-[11px] bg-neutral-100 dark:bg-[#232325] px-1.5 py-0.5 rounded border border-neutral-200 dark:border-white/[0.08]">`print()`</code> in single backticks, and keep answers out of question stems.
                      </p>

                      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                        {/* HTML Snippet Example */}
                        <div className="p-3 rounded-lg bg-neutral-50 dark:bg-[#141415] border border-neutral-200 dark:border-white/[0.08] space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400">HTML Example (Code Block + Option Tag)</span>
                          </div>
                          <pre className="p-2.5 rounded-md bg-[#1e1e1e] text-[#d4d4d4] font-mono text-[11px] leading-relaxed overflow-x-auto border border-white/[0.08]">
{`What change appears on screen?
\`\`\`html
<p style="color: blue;">Hello!</p>
\`\`\``}
                          </pre>
                          <p className="text-[11px] text-neutral-500 dark:text-[#85858b]">
                            Pure HTML options like <code className="font-mono bg-[#1e1e1e] text-[#9cdcfe] px-1.5 py-0.5 rounded">&lt;h1 style="background-color: lightpink;"&gt;Hi&lt;/h1&gt;</code> also auto-highlight in VS Code colors.
                          </p>
                        </div>

                        {/* Python Snippet Example */}
                        <div className="p-3 rounded-lg bg-neutral-50 dark:bg-[#141415] border border-neutral-200 dark:border-white/[0.08] space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">Python Example (Code Block + Inline)</span>
                          </div>
                          <pre className="p-2.5 rounded-md bg-[#1e1e1e] text-[#d4d4d4] font-mono text-[11px] leading-relaxed overflow-x-auto border border-white/[0.08]">
{`What is the output?
\`\`\`python
n = 5
if n > 0:
    print("Positive")
\`\`\``}
                          </pre>
                          <p className="text-[11px] text-neutral-500 dark:text-[#85858b]">
                            Use the same <code className="font-mono bg-neutral-200/70 dark:bg-[#232325] px-1 rounded">```python</code> block in Bengali text if translating instructions around code.
                          </p>
                        </div>
                      </div>
                    </div>
                    </div>
                  </div>

                  {/* Section Questions List */}
                  <div className="bg-white dark:bg-[#19191b] p-4 sm:p-5 rounded-xl border border-neutral-200 dark:border-white/[0.08] flex flex-col lg:h-full min-h-0 overflow-hidden transition-colors">
                    <div className="flex items-center justify-between mb-3 shrink-0">
                      <h4 className="text-base font-semibold text-neutral-900 dark:text-[#ededed]">Questions in Section</h4>
                      <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-neutral-100 dark:bg-[#232325] text-neutral-600 dark:text-[#a1a1a6] tabular-nums">
                        {builderSections.find(s => s.section_id === activeSectionId)?.questions?.length || 0} Total
                      </span>
                    </div>
                    <div className="space-y-3 flex-1 min-h-0 max-h-[540px] lg:max-h-none overflow-y-auto pr-1">
                      {builderSections
                        .find(s => s.section_id === activeSectionId)
                        ?.questions?.map((q, qIdx) => (
                          <div key={q.question_id} className="p-4 rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-slate-50/60 dark:bg-[#232325] hover:border-primary-300 dark:hover:border-slate-700 transition-all">
                            <div className="flex items-start justify-between gap-2 mb-2">
                              <div className="flex-1 min-w-0">
                                <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">Q{qIdx + 1}.</span>
                                <QuestionTextRenderer text={q.question_text_en} textSize="text-sm" compact />
                              </div>
                              <div className="flex items-center gap-1 flex-shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleEditQuestion(q)}
                                  title="Edit Question"
                                  className="p-1.5 text-slate-400 hover:text-primary-600 dark:hover:text-primary-400 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                >
                                  <Edit size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteQuestion({ question: q, qIndex: qIdx })}
                                  title="Delete Question"
                                  className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </div>
                            {q.question_text_bn && (
                              <QuestionTextRenderer text={q.question_text_bn} textSize="text-xs" compact className="opacity-85 mb-2" />
                            )}
                            <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-200/60 dark:border-white/[0.06] text-xs">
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

                      {(!builderSections.find(s => s.section_id === activeSectionId)?.questions || 
                        builderSections.find(s => s.section_id === activeSectionId)!.questions.length === 0) && (
                        <div className="text-center py-10 px-4 border border-dashed border-slate-200 dark:border-white/[0.08] rounded-2xl text-slate-400 text-xs">
                          No questions added to this section yet. Use the form on the left to add your first question.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Create Exam Modal with Multi-Batch Checkboxes & Per-Batch Shuffle */}
          {creatingExam && (
            <div className="fixed inset-0 bg-slate-900/60  flex items-center justify-center z-50 p-4">
              <div className="bg-white dark:bg-[#19191b] rounded-2xl p-8 max-w-lg w-full shadow-2xl border border-slate-200 dark:border-white/[0.08] ">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-xl font-semibold text-slate-800 dark:text-white">Create Examination</h3>
                  <button onClick={() => setCreatingExam(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"><X size={20}/></button>
                </div>
                <form onSubmit={handleCreateExam} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Exam Title</label>
                    <input
                      type="text"
                      required
                      value={examForm.title}
                      onChange={(e) => setExamForm({ ...examForm, title: e.target.value })}
                      placeholder="e.g. Mid Term Mathematics 2026"
                      className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#232325] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white rounded-xl font-bold text-sm focus:ring-2 focus:ring-primary-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Duration (Minutes)</label>
                      <input
                        type="number"
                        required
                        value={examForm.duration_minutes}
                        onChange={(e) => setExamForm({ ...examForm, duration_minutes: parseInt(e.target.value) || 30 })}
                        className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#232325] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white rounded-xl font-bold text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Full Marks</label>
                      <input
                        type="number"
                        required
                        value={examForm.full_marks}
                        onChange={(e) => setExamForm({ ...examForm, full_marks: parseInt(e.target.value) || 100 })}
                        className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#232325] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white rounded-xl font-bold text-sm"
                      />
                    </div>
                  </div>

                  {/* Multi-Batch Selection & Shuffle Toggle */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2">
                      Assign Batches & Question Shuffle
                    </label>
                    <div className="space-y-2 max-h-48 overflow-y-auto border border-slate-200 dark:border-white/[0.08] rounded-2xl p-3 bg-slate-50 dark:bg-[#232325]">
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
                                className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all ${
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
            <div className="fixed inset-0 bg-slate-900/60  flex items-center justify-center z-50 p-4">
              <div className="bg-white dark:bg-[#19191b] rounded-2xl p-8 max-w-lg w-full shadow-2xl border border-slate-200 dark:border-white/[0.08] ">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-xl font-semibold text-slate-800 dark:text-white">Edit Examination Config</h3>
                  <button onClick={() => setEditingExamId(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"><X size={20}/></button>
                </div>
                <form onSubmit={handleSaveEditExam} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Exam Title</label>
                    <input
                      type="text"
                      required
                      value={editExamForm.title}
                      onChange={(e) => setEditExamForm({ ...editExamForm, title: e.target.value })}
                      className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#232325] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white rounded-xl font-bold text-sm focus:ring-2 focus:ring-primary-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Duration (Minutes)</label>
                      <input
                        type="number"
                        required
                        value={editExamForm.duration_minutes}
                        onChange={(e) => setEditExamForm({ ...editExamForm, duration_minutes: parseInt(e.target.value) || 30 })}
                        className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#232325] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white rounded-xl font-bold text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Full Marks</label>
                      <input
                        type="number"
                        required
                        value={editExamForm.full_marks}
                        onChange={(e) => setEditExamForm({ ...editExamForm, full_marks: parseInt(e.target.value) || 100 })}
                        className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#232325] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white rounded-xl font-bold text-sm"
                      />
                    </div>
                  </div>

                  {/* Multi-Batch Selection & Shuffle Toggle */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2">
                      Assigned Batches & Question Shuffle
                    </label>
                    <div className="space-y-2 max-h-48 overflow-y-auto border border-slate-200 dark:border-white/[0.08] rounded-2xl p-3 bg-slate-50 dark:bg-[#232325]">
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
                                className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all ${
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
            <div className="fixed inset-0 bg-slate-900/60  flex items-center justify-center z-50 p-4">
              <div className="bg-white dark:bg-[#19191b] rounded-2xl p-8 max-w-md w-full shadow-2xl border border-slate-200 dark:border-white/[0.08] text-center animate-scale-up">
                <div className="w-16 h-16 bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400 rounded-full flex items-center justify-center mx-auto mb-4 border border-red-200 dark:border-red-800">
                  <AlertTriangle size={32} />
                </div>
                <h3 className="text-2xl font-semibold text-slate-800 dark:text-white mb-2">Delete Examination?</h3>
                <p className="text-slate-600 dark:text-slate-300 text-sm font-semibold mb-3">
                  Are you sure you want to delete <span className="font-bold text-slate-800 dark:text-white">&quot;{confirmDeleteExam.title}&quot;</span>?
                </p>
                
                <div className="bg-slate-50 dark:bg-[#232325] border border-slate-200 dark:border-white/[0.08] rounded-2xl p-4 text-xs text-slate-600 dark:text-slate-300 font-medium mb-6 text-left space-y-1.5">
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
      {/* ========================================================================= */}
      {/* 5. RESULTS & HISTORICAL SCORECARDS TAB (VIEWPORT-LOCKED SPLIT PANE)       */}
      {/* ========================================================================= */}
      {activeTab === 'RESULTS' && (
        <div className="lg:h-[calc(100vh-15.25rem)] lg:overflow-hidden flex flex-col">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-1 min-h-0">
            {/* Left Pane: Paginated Historical Runs (Internally Scrollable) */}
            <div className="lg:col-span-4 xl:col-span-3 bg-white dark:bg-[#19191b] rounded-xl border border-neutral-200 dark:border-white/[0.08] flex flex-col lg:h-full min-h-0 overflow-hidden">
              {/* Pinned Left Pane Header + Search */}
              <div className="p-3.5 border-b border-neutral-200 dark:border-white/[0.08] space-y-2.5 shrink-0">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-neutral-900 dark:text-[#ededed]">Exam Runs</h3>
                    <p className="text-[11px] text-neutral-500 dark:text-[#85858b] tabular-nums">{examRunsTotal} recorded attempts</p>
                  </div>

                  {/* Compact Density Toggle */}
                  <div className="flex items-center bg-neutral-100 dark:bg-[#232325] p-0.5 rounded-lg border border-neutral-200 dark:border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => setRunsViewMode('list')}
                      title="Compact list"
                      className={`p-1.5 rounded-md transition-colors ${
                        runsViewMode === 'list' ? 'bg-white dark:bg-[#19191b] text-blue-600 dark:text-blue-400' : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-[#ededed]'
                      }`}
                    >
                      <List size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setRunsViewMode('card')}
                      title="Detailed cards"
                      className={`p-1.5 rounded-md transition-colors ${
                        runsViewMode === 'card' ? 'bg-white dark:bg-[#19191b] text-blue-600 dark:text-blue-400' : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-[#ededed]'
                      }`}
                    >
                      <LayoutGrid size={14} />
                    </button>
                  </div>
                </div>

                <div className="relative">
                  <Search className="absolute left-3 top-2.5 text-neutral-400 dark:text-[#85858b]" size={14} />
                  <input
                    type="text"
                    placeholder="Search attempt or batch..."
                    value={examRunsSearch}
                    onChange={(e) => {
                      setExamRunsSearch(e.target.value);
                      fetchExamRuns(0, e.target.value);
                    }}
                    className="w-full pl-8 pr-3 py-1.5 bg-neutral-50 dark:bg-[#232325] border border-neutral-200 dark:border-white/[0.08] text-neutral-900 dark:text-[#ededed] rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>

              {/* Scrollable Runs List */}
              <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-2 max-h-[380px] lg:max-h-none">
                {isRunsLoading ? (
                  <div className="p-8 text-center text-xs text-neutral-500 dark:text-[#85858b]">Loading examination runs...</div>
                ) : examRuns.length === 0 ? (
                  <div className="p-8 text-center text-xs text-neutral-500 dark:text-[#85858b] bg-neutral-50 dark:bg-[#232325]/50 rounded-lg border border-neutral-200 dark:border-white/[0.06]">
                    No historical runs match your filter.
                  </div>
                ) : (
                  examRuns.map(run => {
                    const isSelected = selectedRun?.run_id === run.run_id;
                    return (
                      <div
                        key={run.run_id}
                        onClick={() => openRunResults(run)}
                        className={`rounded-lg border transition-colors cursor-pointer ${
                          runsViewMode === 'list' ? 'px-3 py-2.5' : 'p-3'
                        } ${
                          isSelected
                            ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/35 ring-1 ring-blue-500/40'
                            : 'border-neutral-200 dark:border-white/[0.07] hover:border-neutral-300 dark:hover:border-white/[0.14] bg-white dark:bg-[#232325]/70 hover:bg-neutral-50 dark:hover:bg-[#232325]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h5 className={`font-medium text-xs leading-snug line-clamp-2 ${isSelected ? 'text-blue-950 dark:text-[#ededed]' : 'text-neutral-900 dark:text-[#ededed]'}`}>
                            {run.exam_name}
                          </h5>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setRunToDelete(run);
                              setDeleteRunError('');
                            }}
                            title="Delete this historical run"
                            className="text-neutral-400 hover:text-red-600 dark:hover:text-[#e5484d] p-1 rounded hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors shrink-0"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>

                        {runsViewMode === 'card' && (
                          <p className={`text-[11px] mt-1 truncate ${isSelected ? 'text-blue-700 dark:text-blue-300' : 'text-neutral-500 dark:text-[#a1a1a6]'}`}>
                            {run.exam_title}
                          </p>
                        )}

                        <div className="flex items-center justify-between mt-1.5 pt-1.5 border-t border-neutral-100 dark:border-white/[0.06] text-[11px] text-neutral-500 dark:text-[#85858b] tabular-nums">
                          <span>{new Date(run.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                          <span className={`px-1.5 py-0.5 rounded border text-[10px] font-medium ${
                            isSelected
                              ? 'bg-blue-100 dark:bg-blue-900/50 text-blue-800 dark:text-blue-200 border-blue-200 dark:border-blue-700'
                              : 'bg-neutral-100 dark:bg-[#19191b] text-neutral-700 dark:text-[#a1a1a6] border-neutral-200 dark:border-white/[0.08]'
                          }`}>
                            {run.completed_students}/{run.total_students}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Pinned Left Pane Pagination */}
              <div className="px-3.5 py-2.5 border-t border-neutral-200 dark:border-white/[0.08] flex items-center justify-between shrink-0 bg-neutral-50/70 dark:bg-[#141415]/60">
                <button
                  type="button"
                  disabled={examRunsOffset === 0 || isRunsLoading}
                  onClick={() => fetchExamRuns(Math.max(0, examRunsOffset - 10), examRunsSearch)}
                  className="px-2.5 py-1 bg-white dark:bg-[#232325] hover:bg-neutral-100 dark:hover:bg-[#2c2c2f] disabled:opacity-40 text-neutral-700 dark:text-[#ededed] text-xs font-medium rounded-md border border-neutral-200 dark:border-white/[0.08] flex items-center gap-1 transition-colors"
                >
                  <ChevronLeft size={13} /> Prev
                </button>
                <span className="text-xs font-medium text-neutral-500 dark:text-[#a1a1a6] tabular-nums">
                  {Math.floor(examRunsOffset / 10) + 1} / {Math.max(1, Math.ceil(examRunsTotal / 10))}
                </span>
                <button
                  type="button"
                  disabled={examRunsOffset + 10 >= examRunsTotal || isRunsLoading}
                  onClick={() => fetchExamRuns(examRunsOffset + 10, examRunsSearch)}
                  className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-medium rounded-md flex items-center gap-1 transition-colors"
                >
                  Next <ChevronRight size={13} />
                </button>
              </div>
            </div>

            {/* Right Pane: Attempt KPI Summary + Filter Bar + Sticky Scorecard Table */}
            <div className="lg:col-span-8 xl:col-span-9 bg-white dark:bg-[#19191b] rounded-xl border border-neutral-200 dark:border-white/[0.08] flex flex-col lg:h-full min-h-0 overflow-hidden">
              {selectedRun ? (
                <>
                  {/* Pinned Right Header + KPIs + Student Filter Bar */}
                  <div className="p-4 border-b border-neutral-200 dark:border-white/[0.08] space-y-3 shrink-0">
                    <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 text-[11px] font-medium text-blue-600 dark:text-blue-400">
                          <Award size={13} className="shrink-0" />
                          <span className="shrink-0">Attempt Scorecard</span>
                          <span className="text-neutral-300 dark:text-neutral-700">•</span>
                          <span className="text-neutral-500 dark:text-[#85858b] truncate">{selectedRun.exam_title}</span>
                        </div>
                        <h3 className="text-base font-semibold text-neutral-900 dark:text-[#ededed] mt-0.5 truncate" title={selectedRun.exam_name}>
                          {selectedRun.exam_name}
                        </h3>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={handleToggleIncludePractical}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors border ${
                            includePractical
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'bg-neutral-100 dark:bg-[#232325] text-neutral-700 dark:text-[#ededed] border-neutral-200 dark:border-white/[0.08] hover:bg-neutral-200 dark:hover:bg-[#2c2c2f]'
                          }`}
                          title="Include practical assessment marks"
                        >
                          {includePractical ? <CheckSquare size={14} /> : <Square size={14} />}
                          <span>Practical</span>
                        </button>

                        {includePractical && (
                          <div className="flex items-center gap-1.5 bg-neutral-100 dark:bg-[#232325] px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-white/[0.08]">
                            <label className="text-[11px] font-medium text-neutral-600 dark:text-[#a1a1a6] whitespace-nowrap">Prac FM:</label>
                            <input
                              type="number"
                              min="1"
                              value={practicalFullMarks}
                              onChange={(e) => handleSetPracticalFullMarks(Math.max(1, parseInt(e.target.value) || 0))}
                              className="w-14 px-1.5 py-0.5 bg-white dark:bg-[#141415] border border-neutral-300 dark:border-white/[0.12] rounded text-xs font-medium text-center text-neutral-900 dark:text-[#ededed] tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            />
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={handleDownloadScorecardPdf}
                          disabled={isDownloadingScorecard || runResultsData.length === 0}
                          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors"
                          title="Download scorecard report (PDF)"
                        >
                          {isDownloadingScorecard ? (
                            <>
                              <Loader2 size={14} className="animate-spin text-white" />
                              <span>Generating...</span>
                            </>
                          ) : (
                            <>
                              <Download size={14} />
                              <span>Scorecard PDF</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={handleExportScorecardCsv}
                          disabled={runResultsData.length === 0}
                          className="px-3 py-1.5 bg-neutral-100 dark:bg-[#232325] hover:bg-neutral-200 dark:hover:bg-[#2c2c2f] text-neutral-700 dark:text-[#ededed] text-xs font-medium rounded-lg flex items-center gap-1.5 border border-neutral-200 dark:border-white/[0.08] transition-colors disabled:opacity-50"
                          title="Export CSV spreadsheet"
                        >
                          <FileText size={14} />
                          <span>Export CSV</span>
                        </button>
                      </div>
                    </div>

                    {/* 4 Slim KPI Cards */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div className="px-3 py-2 rounded-lg bg-neutral-50 dark:bg-[#232325]/60 border border-neutral-200/80 dark:border-white/[0.06]">
                        <p className="text-[11px] text-neutral-500 dark:text-[#85858b]">Completed</p>
                        <p className="text-sm sm:text-base font-semibold text-neutral-900 dark:text-[#ededed] tabular-nums mt-0.5">
                          {runScorecardStats.completed} <span className="text-xs font-normal text-neutral-500 dark:text-[#85858b]">/ {runScorecardStats.total}</span>
                        </p>
                      </div>
                      <div className="px-3 py-2 rounded-lg bg-neutral-50 dark:bg-[#232325]/60 border border-neutral-200/80 dark:border-white/[0.06]">
                        <p className="text-[11px] text-neutral-500 dark:text-[#85858b]">Class Average</p>
                        <p className="text-sm sm:text-base font-semibold text-blue-600 dark:text-blue-400 tabular-nums mt-0.5">
                          {runScorecardStats.avgScore.toFixed(1)} <span className="text-xs font-normal text-neutral-500 dark:text-[#85858b]">/ {runScorecardStats.grandFM} ({runScorecardStats.avgPct.toFixed(0)}%)</span>
                        </p>
                      </div>
                      <div className="px-3 py-2 rounded-lg bg-neutral-50 dark:bg-[#232325]/60 border border-neutral-200/80 dark:border-white/[0.06]">
                        <p className="text-[11px] text-neutral-500 dark:text-[#85858b]">Pass Rate (&ge;40%)</p>
                        <p className="text-sm sm:text-base font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                          {runScorecardStats.passRate}%
                        </p>
                      </div>
                      <div className="px-3 py-2 rounded-lg bg-neutral-50 dark:bg-[#232325]/60 border border-neutral-200/80 dark:border-white/[0.06]">
                        <p className="text-[11px] text-neutral-500 dark:text-[#85858b]">Top Score</p>
                        <p className="text-sm sm:text-base font-semibold text-neutral-900 dark:text-[#ededed] tabular-nums mt-0.5 truncate" title={runScorecardStats.topStudent}>
                          {runScorecardStats.topScore} <span className="text-xs font-normal text-neutral-500 dark:text-[#85858b]">/ {runScorecardStats.grandFM}{runScorecardStats.topStudent ? ` • ${runScorecardStats.topStudent.split(' ')[0]}` : ''}</span>
                        </p>
                      </div>
                    </div>

                    {/* In-Run Search, Status Filter & Sort Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <div className="relative flex-1 min-w-[200px] max-w-xs">
                        <Search className="absolute left-3 top-2 text-neutral-400 dark:text-[#85858b]" size={14} />
                        <input
                          type="text"
                          placeholder="Filter student name, roll ID..."
                          value={runStudentSearch}
                          onChange={(e) => setRunStudentSearch(e.target.value)}
                          className="w-full pl-8 pr-3 py-1.5 bg-neutral-50 dark:bg-[#232325] border border-neutral-200 dark:border-white/[0.08] text-neutral-900 dark:text-[#ededed] rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center bg-neutral-100 dark:bg-[#232325] p-0.5 rounded-lg border border-neutral-200 dark:border-white/[0.08] text-xs">
                          {(['ALL', 'COMPLETED', 'OTHER'] as const).map(statusKey => (
                            <button
                              key={statusKey}
                              type="button"
                              onClick={() => setRunStatusFilter(statusKey)}
                              className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                                runStatusFilter === statusKey
                                  ? 'bg-white dark:bg-[#19191b] text-neutral-900 dark:text-[#ededed] shadow-xs'
                                  : 'text-neutral-500 dark:text-[#a1a1a6] hover:text-neutral-900 dark:hover:text-[#ededed]'
                              }`}
                            >
                              {statusKey === 'ALL' ? 'All' : statusKey === 'COMPLETED' ? 'Completed' : 'Other'}
                            </button>
                          ))}
                        </div>

                        <select
                          value={runSortBy}
                          onChange={(e) => setRunSortBy(e.target.value as any)}
                          className="px-2.5 py-1.5 bg-neutral-50 dark:bg-[#232325] border border-neutral-200 dark:border-white/[0.08] rounded-lg text-xs font-medium text-neutral-700 dark:text-[#ededed]"
                          aria-label="Sort examinees"
                        >
                          <option value="roll">Sort: Roll Order</option>
                          <option value="score_desc">Sort: Highest Score</option>
                          <option value="score_asc">Sort: Lowest Score</option>
                          <option value="violations_desc">Sort: Most Violations</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Scrollable Scorecard Table with Sticky Header */}
                  <div className="flex-1 min-h-0 overflow-y-auto overflow-x-auto max-h-[520px] lg:max-h-none">
                    {isRunResultsLoading ? (
                      <div className="p-12 text-center text-xs text-neutral-500 dark:text-[#85858b]">
                        Loading student scorecards...
                      </div>
                    ) : filteredRunResults.length === 0 ? (
                      <div className="p-12 text-center text-xs text-neutral-500 dark:text-[#85858b]">
                        No examinee records match your current filter.
                      </div>
                    ) : (
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="sticky top-0 z-10 bg-neutral-50 dark:bg-[#141415] border-b border-neutral-200 dark:border-white/[0.08]">
                          <tr className="text-[11px] font-medium text-neutral-500 dark:text-[#85858b]">
                            <th className="py-2.5 px-3 w-14 text-center">Roll</th>
                            <th className="py-2.5 px-3 min-w-[160px]">Student / Batch</th>
                            <th className="py-2.5 px-3 text-center whitespace-nowrap">{includePractical ? 'Theory' : 'Score'}</th>
                            {includePractical && (
                              <>
                                <th className="py-2.5 px-2 text-center text-blue-600 dark:text-blue-400 whitespace-nowrap">
                                  Practical ({practicalFullMarks})
                                </th>
                                <th className="py-2.5 px-2 text-center whitespace-nowrap">Total</th>
                              </>
                            )}
                            <th className="py-2.5 px-2 text-center whitespace-nowrap">%</th>
                            <th className="py-2.5 px-2 text-center whitespace-nowrap">Status</th>
                            <th className="py-2.5 px-2 text-center whitespace-nowrap" title="Tab Switch Violations">Viol.</th>
                            <th className="py-2.5 px-4 text-right whitespace-nowrap">Answer Sheet</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-100 dark:divide-white/[0.06]">
                          {filteredRunResults.map((res) => {
                            const theoryScore = Number(res.score) || 0;
                            const pracScore = includePractical ? (Number(practicalMarks[res.student_id]) || 0) : 0;
                            const grandTotal = theoryScore + pracScore;
                            const grandFM = (Number(selectedRun.full_marks) || 0) + (includePractical ? (Number(practicalFullMarks) || 0) : 0);
                            const percentage = grandFM > 0 ? ((grandTotal / grandFM) * 100).toFixed(1) : '0.0';

                            return (
                              <tr key={res.student_id} className="hover:bg-neutral-50 dark:hover:bg-[#232325]/60 transition-colors">
                                <td className="py-2.5 px-3 font-mono font-medium text-neutral-700 dark:text-[#ededed] text-center tabular-nums">
                                  {res.student_id}
                                </td>
                                <td className="py-2.5 px-3 min-w-[160px]">
                                  <div className="font-medium text-neutral-900 dark:text-[#ededed] leading-tight">
                                    {res.name}
                                  </div>
                                  <div className="text-[11px] text-neutral-500 dark:text-[#85858b] leading-tight mt-0.5">
                                    {res.batch || 'Standard'}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 text-center font-semibold text-blue-600 dark:text-blue-400 tabular-nums whitespace-nowrap">
                                  {res.score} <span className="text-[11px] text-neutral-400 font-normal">/ {res.full_marks}</span>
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
                                          className="w-12 px-1 py-0.5 bg-white dark:bg-[#141415] border border-neutral-300 dark:border-white/[0.12] rounded text-xs font-medium text-center text-neutral-900 dark:text-[#ededed] tabular-nums focus:ring-2 focus:ring-blue-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                        />
                                        <span className="text-[10px] text-neutral-400 tabular-nums">/{practicalFullMarks}</span>
                                      </div>
                                    </td>
                                    <td className="py-2.5 px-2 text-center font-semibold text-neutral-900 dark:text-[#ededed] tabular-nums whitespace-nowrap">
                                      {Number(grandTotal).toFixed(1)} <span className="text-[11px] text-neutral-400 font-normal">/ {grandFM}</span>
                                    </td>
                                  </>
                                )}

                                <td className="py-2.5 px-2 text-center font-medium tabular-nums whitespace-nowrap">
                                  <span className={parseFloat(percentage) >= 40 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-[#e5484d]'}>
                                    {percentage}%
                                  </span>
                                </td>

                                <td className="py-2.5 px-2 text-center whitespace-nowrap">
                                  <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${
                                    res.status === 'COMPLETED'
                                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/70'
                                      : 'bg-neutral-100 dark:bg-[#232325] text-neutral-600 dark:text-[#a1a1a6] border-neutral-200 dark:border-white/[0.08]'
                                  }`}>
                                    {res.status}
                                  </span>
                                </td>
                                <td className="py-2.5 px-2 text-center font-medium text-neutral-600 dark:text-[#a1a1a6] tabular-nums">
                                  {res.tab_violation_count || 0}
                                </td>
                                <td className="py-2.5 px-4 text-right whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() => openAnswerSheet(res.student_id, selectedRun.exam_id, res.session_id)}
                                    className="px-2.5 py-1 bg-neutral-100 dark:bg-[#232325] hover:bg-neutral-200 dark:hover:bg-[#2c2c2f] text-blue-600 dark:text-blue-400 text-xs font-medium rounded-md transition-colors border border-neutral-200 dark:border-white/[0.08]"
                                  >
                                    View Sheet
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center p-12 text-center text-sm text-neutral-500 dark:text-[#85858b]">
                  {isRunsLoading
                    ? 'Loading examination attempts...'
                    : 'Select an examination run from the left panel to inspect student scorecards and answer sheets.'}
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
        <div className="fixed inset-0 bg-slate-900/60  flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#19191b] rounded-2xl p-8 max-w-md w-full shadow-2xl border border-slate-200 dark:border-white/[0.08] ">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-semibold text-slate-800 dark:text-white">Initialize Examination Run</h3>
              <button onClick={() => setShowInitModal(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"><X size={20}/></button>
            </div>
            
            <div className="bg-slate-50 dark:bg-[#232325] p-3.5 rounded-xl border border-slate-200 dark:border-white/[0.08] mb-4 space-y-1 text-xs">
              <p className="text-slate-500 dark:text-slate-400 font-bold">
                Examination: <span className="text-slate-800 dark:text-white font-semibold">{selectedMonitorExam?.title}</span>
              </p>
              <p className="text-slate-500 dark:text-slate-400 font-bold">
                Target Batch: <span className="inline-block px-2 py-0.5 bg-primary-100 dark:bg-primary-950/60 text-primary-800 dark:text-primary-400 font-semibold rounded-md border border-primary-200 dark:border-primary-800">{selectedMonitorBatch}</span>
              </p>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mb-4">
              Enter an examination badge / attempt name for this batch run. This name will appear on the Results panel and will preserve past scores separately.
            </p>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Examination Attempt Name</label>
                <input
                  type="text"
                  required
                  value={initExamName}
                  onChange={(e) => setInitExamName(e.target.value)}
                  placeholder="e.g. DITA Half Yearly - Batch A (10:00 AM)"
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-[#232325] border border-slate-200 dark:border-white/[0.08] rounded-xl font-bold text-slate-800 dark:text-white focus:ring-2 focus:ring-primary-500"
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
        <div className="fixed inset-0 bg-slate-900/60  flex items-center justify-center z-50 p-3 sm:p-4">
          <div className="bg-white dark:bg-[#19191b] rounded-2xl p-5 sm:p-6 max-w-4xl w-full shadow-2xl border border-slate-200 dark:border-white/[0.08] max-h-[88vh] flex flex-col overflow-hidden ">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/[0.08] pb-3 mb-3 flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary-50 dark:bg-primary-950/60 flex items-center justify-center text-primary-600 dark:text-primary-400 font-semibold border border-primary-100 dark:border-primary-900/60">
                  <FileText size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-slate-800 dark:text-white">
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
                    <div key={qa.question_id} className="p-4 rounded-2xl border border-slate-100 dark:border-white/[0.08] bg-slate-50/60 dark:bg-[#232325] break-words">
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div className="flex-1 space-y-1 min-w-0">
                          <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">Question {idx + 1}</span>
                          <QuestionTextRenderer text={qa.question_text_en} textSize="text-sm" compact />
                          {qa.question_text_bn && (
                            <QuestionTextRenderer text={qa.question_text_bn} textSize="text-xs" compact className="opacity-85" />
                          )}
                        </div>
                        <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full flex-shrink-0 ${
                          isFull 
                            ? 'bg-green-100 dark:bg-green-950/60 text-green-700 dark:text-green-400 border border-green-200 dark:border-green-800' 
                            : isPartial 
                            ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800' 
                            : 'bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800'
                        }`}>
                          {isFull ? `+${awarded} Marks` : isPartial ? `+${awarded} / ${maxMarks} Marks (Partial)` : '0 Marks'}
                        </span>
                      </div>

                      <div className="space-y-2 text-xs pt-2 border-t border-slate-200/50 dark:border-white/[0.08]">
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

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-white/[0.08] flex-shrink-0">
              <button
                onClick={() => navigateAnswerSheet('prev')}
                className="px-3.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors border border-slate-200 dark:border-white/[0.08]"
              >
                <ChevronLeft size={14} /> Prev Student
              </button>
              <button
                onClick={() => navigateAnswerSheet('next')}
                className="px-3.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors border border-slate-200 dark:border-white/[0.08]"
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
          className="fixed inset-0 bg-slate-900/60  flex items-center justify-center z-50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-run-modal-title"
        >
          <div className="bg-white dark:bg-[#19191b] rounded-2xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-200 dark:border-white/[0.08] text-center animate-in fade-in zoom-in-95 duration-150 relative">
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
            <div className="w-16 h-16 rounded-2xl bg-red-50 dark:bg-red-950/60 border border-red-100 dark:border-red-900/60 flex items-center justify-center text-red-600 dark:text-red-400 mx-auto mb-4 shadow-sm">
              <Trash2 size={30} />
            </div>

            <h3 id="delete-run-modal-title" className="text-xl font-semibold text-slate-800 dark:text-white mb-1">
              Delete Examination Run?
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mb-5 leading-relaxed">
              You are about to permanently delete this examination run and its associated results.
            </p>

            {/* Run Details Box */}
            <div className="bg-slate-50 dark:bg-[#232325] rounded-2xl p-4 border border-neutral-200 dark:border-white/[0.08] text-left space-y-2.5 mb-4 text-xs">
              <div>
                <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
                  Examination
                </span>
                <span className="font-extrabold text-slate-800 dark:text-white text-sm">
                  {runToDelete.exam_title || 'N/A'}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-200/60 dark:border-white/[0.08]">
                <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
                  Attempt / Badge
                </span>
                <span className="font-bold text-slate-700 dark:text-slate-200">
                  {runToDelete.exam_name || 'N/A'}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-200/60 dark:border-white/[0.08] flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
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
                  <span className="text-[11px] font-bold bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2.5 py-1 rounded-full border border-slate-200 dark:border-white/[0.08]">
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
        <div className="fixed inset-0 bg-slate-900/60  flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#19191b] rounded-2xl p-8 max-w-md w-full shadow-2xl border border-slate-200 dark:border-white/[0.08] text-center ">
            <div className="w-16 h-16 bg-amber-100 dark:bg-amber-950/60 rounded-2xl flex items-center justify-center mx-auto mb-4 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
              <AlertTriangle size={32} />
            </div>
            <h3 className="text-2xl font-semibold text-slate-800 dark:text-white mb-2">End Student Examination?</h3>
            
            <div className="bg-slate-50 dark:bg-[#232325] p-4 rounded-2xl border border-slate-200/60 dark:border-white/[0.08] my-4 text-left text-sm space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-slate-400 dark:text-slate-500 font-bold text-xs uppercase">Student:</span>
                <span className="font-extrabold text-slate-800 dark:text-white">{studentToEnd.name}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400 dark:text-slate-500 font-bold text-xs uppercase">Student ID:</span>
                <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">{studentToEnd.student_id}</span>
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
        <div className="fixed inset-0 bg-slate-900/60  flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#19191b] rounded-2xl p-8 max-w-md w-full shadow-2xl border border-slate-200 dark:border-white/[0.08] text-center ">
            <div className="w-16 h-16 bg-red-100 dark:bg-red-950/60 rounded-2xl flex items-center justify-center mx-auto mb-4 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800">
              <Square size={32} />
            </div>
            <h3 className="text-2xl font-semibold text-slate-800 dark:text-white mb-2">End Examination?</h3>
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
        <div className="fixed inset-0 bg-slate-900/60  flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#19191b] rounded-2xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-200 dark:border-white/[0.08] text-left  relative">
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

            <h3 className="text-xl font-semibold text-slate-800 dark:text-white mb-1">
              {initTargetStudentId ? 'Initialize Student Session' : 'Initialize Examination Attempt'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mb-4 leading-relaxed">
              {initTargetStudentId
                ? `Initialize a clean examination session for student ID ${initTargetStudentId} in ${selectedMonitorBatch}.`
                : `Create a clean examination attempt for ${selectedMonitorBatch}. Previous attempts and answer sheets will remain safely preserved in Results.`}
            </p>

            <div className="space-y-3 mb-5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">
                  Examination Run Name / Attempt Badge
                </label>
                <input
                  type="text"
                  value={initExamName}
                  onChange={(e) => setInitExamName(e.target.value)}
                  placeholder="e.g. DITA with AI Half Yearly - Retest 1"
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-[#232325] border border-slate-200 dark:border-white/[0.08] rounded-xl font-bold text-sm text-slate-800 dark:text-white focus:ring-2 focus:ring-primary-500"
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

      {/* Batch Simultaneous Examination Start Conflict Prompt Modal */}
      {examStartConflict && (
        <div className="fixed inset-0 bg-slate-900/65  flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#19191b] rounded-2xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-amber-200 dark:border-amber-800/70 text-left  relative">
            <button
              type="button"
              onClick={() => setExamStartConflict(null)}
              className="absolute right-5 top-5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Close"
            >
              <X size={20} />
            </button>

            <div className="w-14 h-14 rounded-2xl bg-amber-100 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 flex items-center justify-center text-amber-600 dark:text-amber-400 mb-4 shadow-sm">
              <AlertTriangle size={28} />
            </div>

            <h3 className="text-xl font-semibold text-slate-800 dark:text-white mb-1.5">
              Another Examination Is Already Active for This Batch
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-medium mb-4 leading-relaxed">
              Batch <span className="font-semibold text-slate-900 dark:text-white">{examStartConflict.batch_name}</span> already has {examStartConflict.conflicts.length === 1 ? 'an active examination' : `${examStartConflict.conflicts.length} active examinations`} running or paused while you are trying to {examStartConflict.action}{' '}
              <span className="font-semibold text-primary-700 dark:text-primary-400">{examStartConflict.exam_title}</span>.
            </p>

            <div className="space-y-2.5 mb-4 max-h-48 overflow-y-auto">
              {examStartConflict.conflicts.map(conflict => {
                const mins = typeof conflict.seconds_left === 'number' ? Math.floor(conflict.seconds_left / 60).toString().padStart(2, '0') : '--';
                const secs = typeof conflict.seconds_left === 'number' ? (conflict.seconds_left % 60).toString().padStart(2, '0') : '--';
                return (
                  <div
                    key={conflict.run_id}
                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#232325] border border-slate-200 dark:border-white/[0.08] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-slate-800 dark:text-white truncate">{conflict.exam_title}</p>
                      <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                        Batch: {conflict.batch_name} • Remaining: {mins}:{secs}
                      </p>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider shrink-0 border ${
                      conflict.status === 'STARTED'
                        ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
                        : 'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700'
                    }`}>
                      {conflict.status}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 text-xs font-semibold p-3.5 rounded-xl border border-amber-200 dark:border-amber-800/70 mb-6 space-y-1">
              <p>• <b>Stop Active &amp; {examStartConflict.action === 'resume' ? 'Resume' : 'Start'}:</b> Ends the running exam(s) above for <b>{examStartConflict.batch_name}</b> (auto-submitting active students) and starts this exam cleanly.</p>
              <p>• <b>{examStartConflict.action === 'resume' ? 'Resume' : 'Start'} Anyway:</b> Keeps both running concurrently. New student logins for this batch will enter the newly started exam.</p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                disabled={isResolvingStartConflict}
                onClick={() => setExamStartConflict(null)}
                className="px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-xl text-sm transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isResolvingStartConflict}
                onClick={() => handleResolveExamStartConflict('force_start')}
                className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-xl text-sm shadow-sm transition-colors"
              >
                {examStartConflict.action === 'resume' ? 'Resume Anyway' : 'Start Anyway'}
              </button>
              <button
                type="button"
                disabled={isResolvingStartConflict}
                onClick={() => handleResolveExamStartConflict('stop_conflicting')}
                className="flex-1 px-4 py-2.5 bg-green-600 hover:bg-green-700 text-white font-medium rounded-lg text-sm transition-colors flex items-center justify-center gap-2"
              >
                <Play size={15} />
                <span>Stop Active &amp; {examStartConflict.action === 'resume' ? 'Resume' : 'Start'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Global Confirmation Dialog (replaces window.confirm) */}
      <ConfirmModal
        open={confirmDialog !== null}
        title={confirmDialog?.title || ''}
        description={confirmDialog?.description || ''}
        confirmLabel={confirmDialog?.confirmLabel || 'Confirm'}
        variant={confirmDialog?.variant || 'danger'}
        onConfirm={() => confirmDialog?.onConfirm()}
        onCancel={() => setConfirmDialog(null)}
      />
      </div>
    </div>
  );
}
