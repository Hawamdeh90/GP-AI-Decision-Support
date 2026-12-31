// src/Layout.tsx
import type React from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "./AuthContext";

// ---------------------------------------------------------
// Small inline SVG icon set (no external libs needed)
// ---------------------------------------------------------
function Icon({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <span className={`sb-icon ${className}`}>{children}</span>;
}

const IHome = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 3l9 8h-3v10h-5v-6H11v6H6V11H3l9-8z" />
  </svg>
);

const IClipboard = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M9 2h6a2 2 0 012 2v2h2a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h2V4a2 2 0 012-2zm2 4h2a1 1 0 001-1V4h-4v1a1 1 0 001 1zm-4 4h10v2H7V10zm0 4h10v2H7v-2z" />
  </svg>
);

const IUsers = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M16 11a4 4 0 10-8 0 4 4 0 008 0zm-4 6c-4.4 0-8 2-8 4v1h16v-1c0-2-3.6-4-8-4z" />
  </svg>
);

const IGraduation = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 3L1 9l11 6 9-4.9V17h2V9L12 3zm0 14L4 13v4c0 2.2 3.6 4 8 4s8-1.8 8-4v-4l-8 4z" />
  </svg>
);

const IMap = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M15 5l-6 2-6-2v16l6 2 6-2 6 2V7l-6-2zm-6 16l-4-1.3V7l4 1.3V21zm2 0V8.3L13 7.6V20l-2 .7zm8-1.3l-4-1.3V5l4 1.3v13.4z" />
  </svg>
);

const IChart = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4 19h16v2H2V3h2v16zm3-2V9h3v8H7zm5 0V5h3v12h-3zm5 0v-6h3v6h-3z" />
  </svg>
);

const IBrain = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M9 2a4 4 0 00-4 4v1a3 3 0 00-2 3v2a3 3 0 002 3v3a4 4 0 004 4h2v-2H9a2 2 0 01-2-2v-3H6a1 1 0 01-1-1v-2a1 1 0 011-1h1V6a2 2 0 012-2h2V2H9zm6 0h-2v2h2a2 2 0 012 2v2h1a1 1 0 011 1v2a1 1 0 01-1 1h-1v3a2 2 0 01-2 2h-2v2h2a4 4 0 004-4v-3a3 3 0 002-3v-2a3 3 0 00-2-3V6a4 4 0 00-4-4z" />
  </svg>
);

const ITeacher = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 12a4 4 0 10-4-4 4 4 0 004 4zm0 2c-4.4 0-8 2-8 4v2h16v-2c0-2-3.6-4-8-4zm9-9h-6V3h6v2zm0 4h-6V7h6v2z" />
  </svg>
);

const ITrophy = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M18 2H6v3H3v3a5 5 0 005 5h.1A6 6 0 0011 16v2H8v2h8v-2h-3v-2a6 6 0 002.9-3H16a5 5 0 005-5V5h-3V2zm1 6a3 3 0 01-3 3V7h3v1zM8 11a3 3 0 01-3-3V7h3v4z" />
  </svg>
);

const IInbox = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M19 3H4.99A2 2 0 003 5v14a2 2 0 002 2h14a2 2 0 002-2V5a2 2 0 00-2-2zm0 12h-4l-2 3h-2l-2-3H5V5h14v10z" />
  </svg>
);

const ITasks = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M9 11H3V9h6v2zm0 6H3v-2h6v2zm12-8l-8 8-4-4 1.4-1.4 2.6 2.6 6.6-6.6L21 9z" />
  </svg>
);

const IAdmin = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 1l3 4 5 1-3 4 1 5-6-2-6 2 1-5-3-4 5-1 3-4zm0 14a3 3 0 100 6 3 3 0 000-6z" />
  </svg>
);

const ISettings = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M19.4 13a7.8 7.8 0 000-2l2.1-1.6-2-3.4-2.5 1a7.6 7.6 0 00-1.7-1L15 2H9l-.3 2.9a7.6 7.6 0 00-1.7 1l-2.5-1-2 3.4L4.6 11a7.8 7.8 0 000 2L2.5 14.6l2 3.4 2.5-1a7.6 7.6 0 001.7 1L9 22h6l.3-2.9a7.6 7.6 0 001.7-1l2.5 1 2-3.4L19.4 13zM12 15a3 3 0 110-6 3 3 0 010 6z" />
  </svg>
);

const IChevron = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M9 6l6 6-6 6-1.4-1.4L12.2 12 7.6 7.4 9 6z" />
  </svg>
);

// ---------------------------------------------------------
// Layout
// ---------------------------------------------------------
export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const onLogout = async () => {
    await logout();
    navigate("/login");
  };

  const isStudent = user?.role === "student";
  const isSupervisor = user?.role === "supervisor";
  const isGP = user?.role === "gp";
  const isAdmin = user?.role === "admin";

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `sb-link ${isActive ? "sb-link-active" : ""}`;

  return (
    <div className="appShell">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sb-top">
          <div className="sb-brandRow">
            <div className="sb-logo" aria-hidden="true" />
            <div className="sb-brandText">GP AI Lab</div>
          </div>

          {user && (
            <div className="sb-user">
              <div className="sb-userEmail">{user.email}</div>
              <div className="sb-userRole">({user.role.toUpperCase()})</div>
            </div>
          )}
        </div>

        <nav className="sb-nav">
          {/* General */}
          <div className="sb-section">
            <div className="sb-sectionTitle">
              <Icon>
                <IClipboard />
              </Icon>
              <span>General</span>
            </div>
            <NavLink to={isStudent ? "/student/performance" : "/overview"} className={navLinkClass}>
              <Icon className="sb-leafIcon">
                <IHome />
              </Icon>
              <span>Overview</span>
            </NavLink>
          </div>

          {/* Patient Services (not for students) */}
          {!isStudent && (
            <div className="sb-section">
              <div className="sb-sectionTitle">
                <Icon>
                  <IUsers />
                </Icon>
                <span>Patient Services</span>
                <span className="sb-chev" aria-hidden="true">
                  <IChevron />
                </span>
              </div>

              <NavLink to="/patients" className={navLinkClass}>
                <Icon className="sb-leafIcon">
                  <IUsers />
                </Icon>
                <span>Patients</span>
              </NavLink>

              <NavLink to="/training" className={navLinkClass}>
                <Icon className="sb-leafIcon">
                  <IGraduation />
                </Icon>
                <span>Training Mode</span>
              </NavLink>
            </div>
          )}

          {/* Student Learning */}
          {isStudent && (
            <div className="sb-section">
              <div className="sb-sectionTitle">
                <Icon>
                  <IGraduation />
                </Icon>
                <span>My learning</span>
              </div>

              <NavLink to="/training" className={navLinkClass}>
                <Icon className="sb-leafIcon">
                  <IGraduation />
                </Icon>
                <span>Training Mode</span>
              </NavLink>

              <NavLink to="/student/performance" className={navLinkClass}>
                <Icon className="sb-leafIcon">
                  <IChart />
                </Icon>
                <span>My performance</span>
              </NavLink>
            </div>
          )}

          {/* Visualisations */}
          <div className="sb-section">
            <div className="sb-sectionTitle">
              <Icon>
                <IChart />
              </Icon>
              <span>Visualisations</span>
              <span className="sb-chev" aria-hidden="true">
                <IChevron />
              </span>
            </div>

            {!isStudent && <NavLink to="/map" className={navLinkClass}>
              <Icon className="sb-leafIcon">
                <IMap />
              </Icon>
              <span>Illustrative case map</span>
            </NavLink>}

            <NavLink to="/analytics" className={navLinkClass}>
              <Icon className="sb-leafIcon">
                <IChart />
              </Icon>
              <span>Analytics</span>
            </NavLink>

            {(isGP || isSupervisor || isAdmin) && (
              <NavLink to="/models" className={navLinkClass}>
                <Icon className="sb-leafIcon">
                  <IBrain />
                </Icon>
                <span>Models &amp; Explainability</span>
              </NavLink>
            )}
          </div>

          {/* Supervisor mode */}
          {(isSupervisor || isAdmin) && (
            <div className="sb-section">
              <div className="sb-sectionTitle">
                <Icon>
                  <ITeacher />
                </Icon>
                <span>Supervisor mode</span>
                <span className="sb-chev" aria-hidden="true">
                  <IChevron />
                </span>
              </div>

              <NavLink to="/supervisor/performance" className={navLinkClass}>
                <Icon className="sb-leafIcon">
                  <ITeacher />
                </Icon>
                <span>Student performance</span>
              </NavLink>

              <NavLink to="/supervisor/leaderboard" className={navLinkClass}>
                <Icon className="sb-leafIcon">
                  <ITrophy />
                </Icon>
                <span>Leaderboard</span>
              </NavLink>

              <NavLink to="/supervisor/review-queue" className={navLinkClass}>
                <Icon className="sb-leafIcon">
                  <IInbox />
                </Icon>
                <span>Case review queue</span>
              </NavLink>

              <NavLink to="/supervisor/tasks" className={navLinkClass}>
                <Icon className="sb-leafIcon">
                  <ITasks />
                </Icon>
                <span>Training tasks</span>
              </NavLink>
            </div>
          )}

          {/* Administration */}
          {isAdmin && (
            <div className="sb-section">
              <div className="sb-sectionTitle">
                <Icon>
                  <IAdmin />
                </Icon>
                <span>Administration</span>
                <span className="sb-chev" aria-hidden="true">
                  <IChevron />
                </span>
              </div>

              <NavLink to="/admin/users" className={navLinkClass}>
                <Icon className="sb-leafIcon">
                  <IUsers />
                </Icon>
                <span>Users &amp; Roles</span>
              </NavLink>

              <NavLink to="/admin/settings" className={navLinkClass}>
                <Icon className="sb-leafIcon">
                  <ISettings />
                </Icon>
                <span>System Settings</span>
              </NavLink>
            </div>
          )}
        </nav>

        <div className="sb-footer">
          <button className="sb-logout" onClick={onLogout}>
            Logout
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="main">
        <div className="demo-notice"><strong>EDUCATIONAL SANDBOX</strong> · Fictional cases only · Not for clinical use</div><Outlet />
      </main>

      {/* Inline CSS (same file) */}
      <style>{`
        /* Shell */
        .appShell{
          min-height: 100vh;
          display: flex;
          background: #eef2f7;
        }
        .main{
          flex: 1;
          min-width: 0;
          padding: 24px;
        }

        /* Sidebar */
        .sidebar{
          width: 280px;
          display:flex;
          flex-direction:column;
          color:#eaf2ff;
          background: linear-gradient(180deg, #132a4d 0%, #0f2240 100%);
          border-right: 1px solid rgba(255,255,255,0.08);
        }

        .sb-top{
          padding: 18px 18px 14px 18px;
          border-bottom: 1px solid rgba(255,255,255,0.10);
        }
        .sb-brandRow{
          display:flex;
          align-items:center;
          gap:10px;
        }
        .sb-logo{
          width: 28px;
          height: 28px;
          border-radius: 8px;
          background: rgba(255,255,255,0.12);
          box-shadow: inset 0 0 0 1px rgba(255,255,255,0.12);
        }
        .sb-brandText{
          font-weight: 800;
          font-size: 16px;
          letter-spacing: 0.2px;
        }

        .sb-user{
          margin-top: 10px;
          font-size: 12.5px;
          line-height: 1.3;
          color: rgba(234,242,255,0.9);
        }
        .sb-userEmail{ font-weight: 650; }
        .sb-userRole{ opacity: 0.85; }

        .sb-nav{
          flex:1;
          padding: 14px 12px;
          overflow-y:auto;
        }

        .sb-section{
          margin-bottom: 14px;
        }

        .sb-sectionTitle{
          display:flex;
          align-items:center;
          gap:10px;
          padding: 10px 10px;
          border-radius: 10px;
          color: rgba(234,242,255,0.92);
          font-weight: 700;
          font-size: 13.5px;
          background: rgba(255,255,255,0.06);
          border: 1px solid rgba(255,255,255,0.08);
        }

        .sb-chev{
          margin-left:auto;
          width:18px;
          height:18px;
          opacity: 0.85;
          display:flex;
          align-items:center;
          justify-content:center;
        }
        .sb-chev svg{ width:18px; height:18px; fill: rgba(234,242,255,0.85); }

        /* Icons */
        .sb-icon{
          width:18px;
          height:18px;
          display:inline-flex;
          align-items:center;
          justify-content:center;
          flex: 0 0 18px;
        }
        .sb-icon svg{
          width:18px;
          height:18px;
          fill: rgba(234,242,255,0.9);
        }
        .sb-leafIcon{
          margin-left: 10px; /* indent leaf items under header like the reference */
        }

        /* Links */
        .sb-link{
          margin-top: 8px;
          display:flex;
          align-items:center;
          gap:10px;
          padding: 10px 10px;
          border-radius: 10px;
          color: rgba(234,242,255,0.92);
          text-decoration:none;
          font-size: 13.5px;
          font-weight: 600;
          position: relative;
          border: 1px solid transparent;
        }
        .sb-link:hover{
          background: rgba(255,255,255,0.08);
          border-color: rgba(255,255,255,0.10);
        }
        .sb-link-active{
          background: rgba(255,255,255,0.12);
          border-color: rgba(255,255,255,0.14);
        }
        .sb-link-active::before{
          content:"";
          position:absolute;
          left: -12px;
          top: 8px;
          bottom: 8px;
          width: 4px;
          border-radius: 10px;
          background: #ffffff;
          opacity: 0.95;
        }

        /* Footer */
        .sb-footer{
          padding: 14px 16px;
          border-top: 1px solid rgba(255,255,255,0.10);
        }
        .sb-logout{
          width: 100%;
          padding: 10px 12px;
          border: 1px solid rgba(255,255,255,0.12);
          border-radius: 12px;
          background: rgba(0,0,0,0.28);
          color: #ffffff;
          font-weight: 700;
          cursor: pointer;
        }
        .sb-logout:hover{
          background: rgba(0,0,0,0.38);
        }

        /* Scrollbar (optional nice touch) */
        .sb-nav::-webkit-scrollbar{ width: 8px; }
        .sb-nav::-webkit-scrollbar-thumb{
          background: rgba(255,255,255,0.18);
          border-radius: 10px;
        }
        .sb-nav::-webkit-scrollbar-track{
          background: rgba(255,255,255,0.06);
        }
      `}</style>
    </div>
  );
}
