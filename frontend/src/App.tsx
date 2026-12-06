import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import Login from './pages/Login';
import ExamWorkspace from './pages/ExamWorkspace';
import TeacherDashboard from './pages/TeacherDashboard';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { ToastProvider } from './components/ToastProvider';
import { Sun, Moon } from 'lucide-react';
import { io } from 'socket.io-client';

// Connect to the backend (dynamically use current hostname to support LAN devices)
export const API_BASE = import.meta.env.VITE_BACKEND_URL || `http://${window.location.hostname}:3001`;
export const socket = io(API_BASE);

function HeaderThemeToggle() {
  const { theme, setTheme } = useTheme();

  return (
    <div className="flex items-center p-1 bg-neutral-100 dark:bg-[#232325] rounded-lg border border-neutral-200 dark:border-white/[0.08]">
      <button
        type="button"
        onClick={() => setTheme('light')}
        title="Light appearance"
        className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors duration-150 ${
          theme === 'light'
            ? 'bg-white text-neutral-900 shadow-xs border border-neutral-200/80'
            : 'text-neutral-500 hover:text-neutral-900 dark:text-[#a1a1a6] dark:hover:text-[#ededed]'
        }`}
        aria-label="Switch to Light Theme"
      >
        <Sun size={14} strokeWidth={1.5} />
        <span>Light</span>
      </button>

      <button
        type="button"
        onClick={() => setTheme('dark')}
        title="Dark appearance"
        className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors duration-150 ${
          theme === 'dark'
            ? 'bg-[#19191b] text-[#ededed] border border-white/[0.08]'
            : 'text-neutral-500 hover:text-neutral-900 dark:text-[#a1a1a6] dark:hover:text-[#ededed]'
        }`}
        aria-label="Switch to Dark Theme"
      >
        <Moon size={14} strokeWidth={1.5} />
        <span>Dark</span>
      </button>
    </div>
  );
}

function AppContent() {
  const location = useLocation();
  const isTeacherRoute = location.pathname.startsWith('/teacher');
  const isExamRoute = location.pathname.startsWith('/exam/');

  return (
    <div className="min-h-screen flex flex-col bg-[#fafafa] dark:bg-[#141415] text-[#171717] dark:text-[#ededed] font-sans selection:bg-blue-600 selection:text-white transition-colors duration-150">
      {/* Universal Header */}
      <header className="bg-white/95 dark:bg-[#0f0f10]/95 border-b border-neutral-200 dark:border-white/[0.08] sticky top-0 z-50">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3 group min-w-0">
            <img
              src="/logo.jpg"
              alt="ICST Logo"
              className="w-9 h-9 object-contain rounded-lg border border-neutral-200 dark:border-white/[0.08] shrink-0"
            />
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-semibold text-neutral-900 dark:text-[#ededed] leading-tight truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors duration-150">
                Institute of Computer Science &amp; Technology
              </h1>
              <p className="text-xs text-neutral-500 dark:text-[#85858b] leading-tight truncate">
                Chowberia • Bilingual Examination Portal
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-3 shrink-0">
            {!isExamRoute && (
              <Link
                to={isTeacherRoute ? '/' : '/teacher'}
                className="text-xs font-medium text-neutral-600 dark:text-[#a1a1a6] hover:text-neutral-900 dark:hover:text-[#ededed] px-2.5 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-[#232325] transition-colors duration-150"
              >
                {isTeacherRoute ? 'Student Portal' : 'Teacher Panel'}
              </Link>
            )}
            <HeaderThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Content Route */}
      <main className="flex-1 max-w-[1600px] mx-auto w-full px-4 sm:px-6 lg:px-8 py-6">
        <Routes>
          <Route path="/" element={<Login />} />
          <Route path="/exam/:session_id" element={<ExamWorkspace />} />
          <Route path="/teacher" element={<TeacherDashboard />} />
        </Routes>
      </main>

      {/* Universal Footer */}
      <footer className="bg-white dark:bg-[#0f0f10] border-t border-neutral-200 dark:border-white/[0.08] py-3.5 mt-auto">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between text-xs text-neutral-500 dark:text-[#85858b] gap-2">
          <span>ICST Chowberia Examination Portal</span>
          <span>Bilingual Evaluation &amp; Live Invigilation</span>
        </div>
      </footer>
    </div>
  );
}

function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <Router>
          <AppContent />
        </Router>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
