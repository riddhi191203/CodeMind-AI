import {
  BrowserRouter,
  Routes,
  Route,
} from "react-router-dom";

import {
  AnimatePresence,
} from "framer-motion";

import { lazy, Suspense } from "react";

import LandingPage from "./pages/LandingPage";
import ProtectedRoute from "./routes/ProtectedRoute";
import { PROJECTS_ENABLED } from "./features";

const NotFound = lazy(() => import("./pages/NotFound"));
const Translator = lazy(() => import("./pages/Translator"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Reviewer = lazy(() => import("./pages/Reviewer"));
const History = lazy(() => import("./pages/History"));
const Report = lazy(() => import("./pages/Report"));
const SharedReport = lazy(() => import("./pages/SharedReport"));
const Register = lazy(() => import("./pages/Register"));
const Login = lazy(() => import("./pages/Login"));
const Chat = lazy(() => import("./pages/Chat"));
const Profile = lazy(() => import("./pages/Profile"));
const Snippets = lazy(() => import("./pages/Snippets"));
const Activity = lazy(() => import("./pages/Activity"));
const VerifyEmail = lazy(() => import("./pages/VerifyEmail"));
const Projects = lazy(() => import("./pages/Projects"));
const GitHubCallback = lazy(() => import("./pages/GitHubCallback"));
const Project = lazy(() => import("./pages/Project"));

const fromModule = (load, name) => lazy(() => load().then((module) => ({ default: module[name] })));
const passwordPages = () => import("./pages/PasswordReset");
const toolPages = () => import("./pages/ToolPages");

const ForgotPassword = fromModule(passwordPages, "ForgotPassword");
const ResetPassword = fromModule(passwordPages, "ResetPassword");
const CodeEditor = fromModule(toolPages, "CodeEditor");
const Complexity = fromModule(toolPages, "Complexity");
const ErrorSolver = fromModule(toolPages, "ErrorSolver");
const Refactor = fromModule(toolPages, "Refactor");

function App() {
  return (
    <BrowserRouter>

      <AnimatePresence
        mode="wait"
      >

        <Suspense fallback={<div className="min-h-screen bg-[#050716]" />}>
        <Routes>

          {/* Public Routes */}
          <Route
            path="/"
            element={
              <LandingPage />
            }
          />

          <Route
            path="/register"
            element={
              <Register />
            }
          />

          <Route
            path="/login"
            element={
              <Login />
            }
          />

          <Route
            path="/forgot-password"
            element={
              <ForgotPassword />
            }
          />

          <Route
            path="/reset-password/:token"
            element={
              <ResetPassword />
            }
          />

          <Route path="/share/:shareId" element={<SharedReport />} />
          <Route path="/verify-email/:token" element={<VerifyEmail />} />

          {/* Protected Routes */}
          <Route
            path="/report/:id"
            element={
              <ProtectedRoute>
                <Report />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/reviewer"
            element={
              <ProtectedRoute>
                <Reviewer />
              </ProtectedRoute>
            }
          />

          <Route
            path="/history"
            element={
              <ProtectedRoute>
                <History />
              </ProtectedRoute>
            }
          />

          <Route
            path="/error-solver"
            element={
              <ProtectedRoute>
                <ErrorSolver />
              </ProtectedRoute>
            }
          />

          <Route
            path="/refactor"
            element={
              <ProtectedRoute>
                <Refactor />
              </ProtectedRoute>
            }
          />

          <Route
            path="/complexity"
            element={
              <ProtectedRoute>
                <Complexity />
              </ProtectedRoute>
            }
          />

          <Route
            path="/editor"
            element={
              <ProtectedRoute>
                <CodeEditor />
              </ProtectedRoute>
            }
          />

          <Route
            path="/chat"
            element={
              <ProtectedRoute>
                <Chat />
              </ProtectedRoute>
            }
          />

          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />

          <Route
            path="/translate"
            element={
              <ProtectedRoute>
                <Translator />
              </ProtectedRoute>
            }
          />

          <Route path="/snippets" element={<ProtectedRoute><Snippets /></ProtectedRoute>} />
          <Route path="/activity" element={<ProtectedRoute><Activity /></ProtectedRoute>} />

          {PROJECTS_ENABLED && (
            <>
              <Route path="/projects" element={<ProtectedRoute><Projects /></ProtectedRoute>} />
              <Route path="/projects/:id" element={<ProtectedRoute><Project /></ProtectedRoute>} />
              <Route path="/github/callback" element={<ProtectedRoute><GitHubCallback /></ProtectedRoute>} />
            </>
          )}

          {/* Unknown Routes */}
          <Route
            path="*"
            element={
              <NotFound />
            }
          />

        </Routes>
        </Suspense>

      </AnimatePresence>

    </BrowserRouter>
  );
}

export default App;
