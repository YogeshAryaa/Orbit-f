import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from '../components/ProtectedRoute.jsx';
import OrbitCanvas from '../components/OrbitCanvas.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import ChatPage from '../pages/ChatPage.jsx';
import SettingsPage from '../pages/SettingsPage.jsx';
import { LoginPage, RegisterPage, ForgotPasswordPage, ResetPasswordPage, VerifyEmailPage } from '../pages/AuthPages.jsx';

export default function App() {
  const { token } = useAuth();
  return (
    <>
      <OrbitCanvas />
      <div className="relative z-10">
        <Routes>
          <Route path="/" element={<Navigate to={token ? '/chat' : '/login'} replace />} />
          <Route path="/login" element={token ? <Navigate to="/chat" replace /> : <LoginPage />} />
          <Route path="/register" element={token ? <Navigate to="/chat" replace /> : <RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/chat" element={<ChatPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </>
  );
}
