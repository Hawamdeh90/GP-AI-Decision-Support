// src/App.tsx
import { Routes, Route, Navigate } from "react-router-dom";
import ProtectedRoute from "./ProtectedRoute";
import RoleRoute from "./RoleRoute";
import Layout from "./Layout";
import {useAuth} from "./AuthContext";

import LoginPage from "./pages/LoginPage";
import OverviewPage from "./pages/OverviewPage";
import PatientsPage from "./pages/PatientsPage";
import TrainingPage from "./pages/TrainingPage";
import MapPage from "./pages/MapPage";
import AnalyticsPage from "./pages/AnalyticsPage";

import StudentPerformancePage from "./pages/StudentPerformancePage";
import SupervisorPerformancePage from "./pages/SupervisorPerformancePage";
import SupervisorLeaderboardPage from "./pages/SupervisorLeaderboardPage";
import SupervisorReviewQueuePage from "./pages/SupervisorReviewQueuePage";
import SupervisorTasksPage from "./pages/SupervisorTasksPage";
import ModelsPage from "./pages/ModelsPage";

import AdminUsersPage from "./pages/AdminUsersPage";
import SystemSettingsPage from "./pages/SystemSettingsPage";

export default function App() {
  const {user} = useAuth();
  return (
    <Routes>
      {/* Public */}
      <Route path="/login" element={<LoginPage />} />

      {/* Protected layout */}
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to={user?.role === "student" ? "/student/performance" : "/overview"} replace />} />

        {/* Core pages */}
        <Route path="overview" element={user?.role === "student" ? <Navigate to="/student/performance" replace /> : <OverviewPage />} />
        <Route path="training" element={<TrainingPage />} />
        <Route path="map" element={<RoleRoute allowed={["gp","supervisor","admin"]}><MapPage /></RoleRoute>} />
        <Route path="analytics" element={<AnalyticsPage />} />

        {/* Patients – GP/Supervisor/Admin */}
        <Route
          path="patients"
          element={
            <RoleRoute allowed={["gp", "supervisor", "admin"]}>
              <PatientsPage />
            </RoleRoute>
          }
        />

        {/* Models – GP/Supervisor/Admin */}
        <Route
          path="models"
          element={
            <RoleRoute allowed={["gp", "supervisor", "admin"]}>
              <ModelsPage />
            </RoleRoute>
          }
        />

        {/* Student tools */}
        <Route
          path="student/performance"
          element={
            <RoleRoute allowed={["student"]}>
              <StudentPerformancePage />
            </RoleRoute>
          }
        />

        {/* Supervisor mode */}
        <Route
          path="supervisor/performance"
          element={
            <RoleRoute allowed={["supervisor", "admin"]}>
              <SupervisorPerformancePage />
            </RoleRoute>
          }
        />
        <Route
          path="supervisor/leaderboard"
          element={
            <RoleRoute allowed={["supervisor", "admin"]}>
              <SupervisorLeaderboardPage />
            </RoleRoute>
          }
        />
        <Route
          path="supervisor/review-queue"
          element={
            <RoleRoute allowed={["supervisor", "admin"]}>
              <SupervisorReviewQueuePage />
            </RoleRoute>
          }
        />
        <Route
          path="supervisor/tasks"
          element={
            <RoleRoute allowed={["supervisor", "admin"]}>
              <SupervisorTasksPage />
            </RoleRoute>
          }
        />

        {/* Admin */}
        <Route
          path="admin/users"
          element={
            <RoleRoute allowed={["admin"]}>
              <AdminUsersPage />
            </RoleRoute>
          }
        />
        <Route
          path="admin/settings"
          element={
            <RoleRoute allowed={["admin"]}>
              <SystemSettingsPage />
            </RoleRoute>
          }
        />
      </Route>

      {/* Catch-all */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
