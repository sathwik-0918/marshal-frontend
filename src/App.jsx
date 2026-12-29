import { Navigate, Routes, Route } from 'react-router-dom';
import SchedulesPage from './pages/SchedulesPage';
import LandingPage from './pages/LandingPage';
import SignInPage from './pages/SignInPage';
import SignUpPage from './pages/SignUpPage';
import DashboardPage from './pages/DashboardPage';
import EventPage from './pages/EventPage';
import ProtectedRoute from './components/auth/ProtectedRoute';
import CreateSchedulePage from './pages/CreateSchedulePage';

export default function App() {
  return (
    <Routes>
      {/* Public — EventPage decides access internally, based on the
          schedule's own visibility and the viewer's membership, not
          on whether this route is "protected". */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/sign-in/*" element={<SignInPage />} />
      <Route path="/sign-up/*" element={<SignUpPage />} />
      <Route path="/events/:eventId" element={<EventPage />} />

      {/* Genuinely auth-only: no logged-out version makes sense here. */}
      <Route element={<ProtectedRoute />}>
        <Route path="/app" element={<DashboardPage />} />
        <Route path="/schedules" element={<SchedulesPage />} />
        <Route path="/schedules/new" element={<CreateSchedulePage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}