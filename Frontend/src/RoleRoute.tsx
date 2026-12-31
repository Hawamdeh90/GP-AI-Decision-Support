// src/RoleRoute.tsx
import { Navigate } from "react-router-dom";
import { useAuth } from "./AuthContext";

interface RoleRouteProps {
  allowed: string[];          // e.g. ["admin", "supervisor"]
  children: JSX.Element;
}

export default function RoleRoute({ allowed, children }: RoleRouteProps) {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="p-6 text-sm text-gray-600">Checking permissions…</div>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!allowed.includes(user.role)) {
    // You can also show a friendly "403" page instead of redirect.
    return (
      <div className="p-6 text-sm text-red-600">
        You do not have permission to access this section.
      </div>
    );
  }

  return children;
}
