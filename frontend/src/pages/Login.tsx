import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { socket } from '../App';
import { UserCircle, KeyRound, ArrowRight, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import Breadcrumbs from '../components/Breadcrumbs';
import { InlineAlert, useToast } from '../components/ToastProvider';

export default function Login() {
  const [studentId, setStudentId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [examId] = useState('00000000-0000-0000-0000-000000000000');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const { showToast } = useToast();

  useEffect(() => {
    document.title = 'Student Portal - ICST Examination';

    const handleSuccess = (data: { session_id: string; exam_title?: string }) => {
      setIsLoading(false);
      showToast({
        variant: 'success',
        title: 'Session verified',
        message: data.exam_title ? `Entering ${data.exam_title}` : 'Entering examination workspace'
      });
      navigate(`/exam/${data.session_id}`);
    };

    const handleError = (data: { message: string }) => {
      setIsLoading(false);
      const msg = data.message || 'Unable to sign in. Please verify your roll ID and password.';
      setError(msg);
      showToast({ variant: 'error', title: 'Sign-in failed', message: msg });
    };

    socket.on('login_success', handleSuccess);
    socket.on('login_error', handleError);

    return () => {
      socket.off('login_success', handleSuccess);
      socket.off('login_error', handleError);
    };
  }, [navigate, showToast]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedId = studentId.trim();
    if (!trimmedId) {
      setError('Please enter your Student Roll ID.');
      return;
    }
    setError('');
    setIsLoading(true);
    socket.emit('student_login', { student_id: trimmedId, password_provided: password, exam_id: examId });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Breadcrumbs
        items={[
          { label: 'ICST Portal' },
          { label: 'Student Sign In' }
        ]}
      />

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch pt-2">
        {/* Examination Hall Info Panel */}
        <div className="md:col-span-5 bg-white dark:bg-[#19191b] rounded-2xl border border-neutral-200 dark:border-white/[0.08] p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-neutral-100 dark:bg-[#232325] text-neutral-700 dark:text-[#a1a1a6] text-xs font-medium border border-neutral-200 dark:border-white/[0.08] mb-5">
              <ShieldCheck size={14} strokeWidth={1.5} className="text-blue-600 dark:text-blue-400" />
              <span>Supervised LAN Examination</span>
            </div>

            <h2 className="text-2xl font-semibold text-neutral-900 dark:text-[#ededed] tracking-tight mb-2">
              Student Examination Portal
            </h2>
            <p className="text-sm text-neutral-600 dark:text-[#a1a1a6] leading-relaxed">
              Sign in with your assigned roll number and examination password to open your batch waiting room and question paper.
            </p>
          </div>

          <div className="mt-8 pt-5 border-t border-neutral-200 dark:border-white/[0.08] space-y-2.5 text-[13px] text-neutral-600 dark:text-[#a1a1a6]">
            <p className="font-medium text-neutral-900 dark:text-[#ededed]">Before you start</p>
            <p>• Switch between English and Bengali anytime during the exam.</p>
            <p>• Answers save automatically as you work through questions.</p>
            <p>• Avoid switching browser tabs while the exam is running.</p>
          </div>
        </div>

        {/* Sign In Card */}
        <div className="md:col-span-7 bg-white dark:bg-[#19191b] rounded-2xl border border-neutral-200 dark:border-white/[0.08] p-6 sm:p-8">
          <div className="mb-6">
            <h3 className="text-lg font-semibold text-neutral-900 dark:text-[#ededed]">
              Sign in to your workspace
            </h3>
            <p className="text-[13px] text-neutral-500 dark:text-[#85858b] mt-0.5">
              Enter the credentials provided by your instructor
            </p>
          </div>

          {error && (
            <InlineAlert
              variant="error"
              title="Cannot open examination session"
              message={error}
              onClose={() => setError('')}
              className="mb-5"
            />
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-[13px] font-medium text-neutral-700 dark:text-[#a1a1a6] mb-1.5">
                Student ID (Roll number)
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-400 dark:text-[#85858b]">
                  <UserCircle size={17} strokeWidth={1.5} />
                </div>
                <input
                  type="text"
                  required
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  className="block w-full pl-10 pr-3.5 py-2.5 bg-neutral-50 dark:bg-[#232325] border border-neutral-200 dark:border-white/[0.08] text-neutral-900 dark:text-[#ededed] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 transition-colors text-sm font-medium tabular-nums"
                  placeholder="e.g. 104"
                />
              </div>
            </div>

            <div>
              <label className="block text-[13px] font-medium text-neutral-700 dark:text-[#a1a1a6] mb-1.5">
                Examination password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-400 dark:text-[#85858b]">
                  <KeyRound size={17} strokeWidth={1.5} />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full pl-10 pr-10 py-2.5 bg-neutral-50 dark:bg-[#232325] border border-neutral-200 dark:border-white/[0.08] text-neutral-900 dark:text-[#ededed] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 transition-colors text-sm font-medium"
                  placeholder="e.g. SOUVICK@104"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(prev => !prev)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-neutral-400 hover:text-neutral-700 dark:text-[#85858b] dark:hover:text-[#ededed] focus:outline-none transition-colors"
                  title={showPassword ? 'Hide password' : 'Show password'}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={17} strokeWidth={1.5} /> : <Eye size={17} strokeWidth={1.5} />}
                </button>
              </div>
            </div>

            <input type="hidden" value={examId} />

            <button
              type="submit"
              disabled={isLoading}
              className="w-full mt-2 bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-medium py-2.5 px-4 rounded-lg flex items-center justify-center gap-2 transition-[background-color,transform] duration-150 disabled:opacity-60 disabled:cursor-not-allowed text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/40"
            >
              <span>{isLoading ? 'Verifying session...' : 'Enter Examination Workspace'}</span>
              {!isLoading && <ArrowRight size={16} strokeWidth={1.75} />}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
