import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import AppLayout from './components/layout/AppLayout.jsx';
import LoadingState from './components/common/States.jsx';

import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Schedule from './pages/Schedule.jsx';
import Journey from './pages/Journey.jsx';
import Subjects from './pages/Subjects.jsx';
import Assignments from './pages/Assignments.jsx';
import Groups from './pages/Groups.jsx';
import Projects from './pages/Projects.jsx';
import Enrollment from './pages/Enrollment.jsx';
import Planner from './pages/Planner.jsx';
import Notes from './pages/Notes.jsx';
import Reports from './pages/Reports.jsx';
import Profile from './pages/Profile.jsx';

function RequireAuth({ children }) {
  const { authenticated, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoadingState label="កំពុងផ្ទុក University Hub…" />
      </div>
    );
  }
  if (!authenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return children;
}

export default function App() {
  const { authenticated, loading } = useAuth();

  return (
    <Routes>
      <Route
        path="/login"
        element={loading ? <LoadingState label="កំពុងពិនិត្យសម័យប្រជុំ…" /> : authenticated ? <Navigate to="/" replace /> : <Login />}
      />
      <Route
        element={
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        }
      >
        <Route path="/" element={<Dashboard />} />
        <Route path="/schedule" element={<Schedule />} />
        <Route path="/journey" element={<Journey />} />
        <Route path="/subjects" element={<Subjects />} />
        <Route path="/assignments" element={<Assignments />} />
        <Route path="/groups" element={<Groups />} />
        <Route path="/projects" element={<Projects />} />
        <Route path="/enrollment" element={<Enrollment />} />
        <Route path="/planner" element={<Planner />} />
        <Route path="/notes" element={<Notes />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/profile" element={<Profile />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}