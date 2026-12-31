// src/pages/AdminUsersPage.tsx
import { useEffect, useMemo, useState } from "react";
import { api, AdminUserDto } from "../api";

type StatusFilter = "all" | "active" | "disabled";
type RoleFilter = "all" | "gp" | "student" | "supervisor" | "admin";

const PAGE_SIZE = 6;

function roleLabel(role: string) {
  if (role === "gp") return "GP";
  if (role === "admin") return "Admin";
  if (role === "supervisor") return "Supervisor";
  if (role === "student") return "Student";
  return role;
}

function roleChipClass(role: string) {
  switch (role) {
    case "admin":
      return "bg-slate-100 text-slate-800 border-slate-200";
    case "supervisor":
      return "bg-blue-100 text-blue-900 border-blue-200";
    case "gp":
      return "bg-emerald-100 text-emerald-900 border-emerald-200";
    case "student":
      return "bg-amber-100 text-amber-900 border-amber-200";
    default:
      return "bg-gray-100 text-gray-800 border-gray-200";
  }
}

function initials(nameOrEmail: string) {
  const s = (nameOrEmail || "").trim();
  if (!s) return "?";
  const parts = s.split(/[.\s@_-]+/).filter(Boolean);
  const a = parts[0]?.[0]?.toUpperCase() ?? "?";
  const b = parts[1]?.[0]?.toUpperCase() ?? "";
  return `${a}${b}`;
}

function FunnelIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M3 4h14l-5.5 6v4l-3 2v-6L3 4z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 2l8 4v6c0 5-3.4 9.4-8 10-4.6-.6-8-5-8-10V6l8-4z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M12 7v6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M9.5 10.5H14.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUserDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("active");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");
  const [q, setQ] = useState("");

  const [inviteMenuOpen, setInviteMenuOpen] = useState(false);
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);

  const [page, setPage] = useState(1);

  const loadUsers = () => {
    setLoading(true);
    setError(null);

    api
      .getAdminUsers()
      .then((res) => setUsers(Array.isArray(res.users) ? res.users : []))
      .catch((err: any) => {
        setUsers([]);
        setError(err?.message || "Failed to load users");
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter === "active" && !u.is_active) return false;
      if (statusFilter === "disabled" && u.is_active) return false;
      if (roleFilter !== "all" && u.role !== roleFilter) return false;

      if (query) {
        const hay = `${u.name ?? ""} ${u.email ?? ""} ${u.role ?? ""}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [users, statusFilter, roleFilter, q]);

  useEffect(() => {
    setPage(1);
  }, [statusFilter, roleFilter, q]);

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const pageItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage]);

  const rangeText = useMemo(() => {
    if (total === 0) return "0–0 of 0";
    const start = (safePage - 1) * PAGE_SIZE + 1;
    const end = Math.min(safePage * PAGE_SIZE, total);
    return `${start}–${end} of ${total}`;
  }, [safePage, total]);

  const updateUser = (id: number, body: { role?: string; is_active?: boolean }) => {
    setSavingId(id);
    setError(null);

    api
      .updateAdminUser(id, body)
      .then(() => loadUsers())
      .catch((err: any) => setError(err?.message || "Failed to update user"))
      .finally(() => setSavingId(null));
  };

  if (loading) {
    return <div className="p-6 text-sm text-gray-600">Loading users &amp; roles…</div>;
  }

  return (
    <div className="ur-page">
      <div className="ur-wrap">
        <div className="space-y-6">
          {/* Header */}
          <div>
            <div className="text-sm text-slate-600">Administration</div>
            <h1 className="ur-title">Users &amp; Roles</h1>
            <p className="ur-subtitle">
              Manage access to the system. Supervisors and admins can change roles or temporarily disable accounts,
              ensuring students cannot modify real patient records.
            </p>
          </div>

          {/* INFO CARD (improved banner) */}
          <div className="ur-infoCard">
            <div className="ur-infoIcon">
              <ShieldIcon />
            </div>
            <div className="ur-infoBody">
              <div className="ur-infoTitle">Access control note</div>
              <div className="ur-infoText">
                Supervisors cannot manage their own administrator access. Use caution editing accounts with patient
                record permissions.
              </div>
            </div>

            <div className="ur-infoActions">
              <div className="relative">
                <button
                  type="button"
                  className="ur-btn ur-btn-primary"
                  onClick={() => alert("Invite User is UI placeholder. Add backend endpoint later.")}
                >
                  <span className="text-lg leading-none">＋</span>
                  Invite User
                </button>

                <button
                  type="button"
                  className="ur-iconBtn"
                  onClick={() => setInviteMenuOpen((v) => !v)}
                  aria-label="Invite menu"
                >
                  ▾
                </button>

                {inviteMenuOpen && (
                  <div className="ur-menu">
                    <button
                      className="ur-menuItem"
                      onClick={() => {
                        setInviteMenuOpen(false);
                        alert("Placeholder: Create user modal (future).");
                      }}
                    >
                      Create user (future)
                    </button>
                    <button
                      className="ur-menuItem"
                      onClick={() => {
                        setInviteMenuOpen(false);
                        alert("Placeholder: Bulk import (future).");
                      }}
                    >
                      Bulk import (future)
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* MAIN CARD */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm ur-card">
            {/* Toolbar */}
            <div className="px-4 sm:px-5 py-4 flex items-center justify-between gap-3 flex-wrap ur-toolbar">
              <div className="ur-metaRow">
                <span className="ur-meta">{rangeText}</span>
                <span className="ur-sep">•</span>
                <button className="ur-linkBtn" onClick={loadUsers} title="Refresh">
                  ↻ refresh
                </button>
              </div>

              <div className="flex items-center gap-2 relative">
                <input
                  className="hidden sm:block w-64 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-200"
                  placeholder="Search users…"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />

                <button type="button" className="ur-filterBtn" onClick={() => setFilterMenuOpen((v) => !v)}>
                  <FunnelIcon />
                  <span className="font-semibold">Filter:</span>
                  <span>
                    {statusFilter === "all"
                      ? "All users"
                      : statusFilter === "active"
                      ? "Active users"
                      : "Disabled users"}
                  </span>
                  <span className="ur-caret">▾</span>
                </button>

                {filterMenuOpen && (
                  <div className="ur-menu ur-menuWide">
                    <div className="ur-menuHeader">Filters</div>

                    <div className="ur-menuBody">
                      <div>
                        <div className="ur-menuLabel">Status</div>
                        <div className="ur-grid3">
                          {(["all", "active", "disabled"] as StatusFilter[]).map((v) => (
                            <button
                              key={v}
                              className={`ur-chipBtn ${statusFilter === v ? "is-on" : ""}`}
                              onClick={() => setStatusFilter(v)}
                            >
                              {v === "all" ? "All" : v === "active" ? "Active" : "Disabled"}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="ur-menuLabel">Role</div>
                        <select
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                          value={roleFilter}
                          onChange={(e) => setRoleFilter(e.target.value as RoleFilter)}
                        >
                          <option value="all">All roles</option>
                          <option value="student">Student</option>
                          <option value="gp">GP</option>
                          <option value="supervisor">Supervisor</option>
                          <option value="admin">Admin</option>
                        </select>
                      </div>

                      <div className="ur-menuActions">
                        <button
                          className="ur-linkBtn"
                          onClick={() => {
                            setStatusFilter("active");
                            setRoleFilter("all");
                            setQ("");
                          }}
                        >
                          Reset
                        </button>
                        <button className="ur-btn ur-btn-dark" onClick={() => setFilterMenuOpen(false)}>
                          Done
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {error && (
              <div className="px-4 sm:px-5 pb-4">
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </div>
              </div>
            )}

            {/* Table */}
            <div className="px-4 sm:px-5 pb-5">
              <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white ur-tableCard">
                <div className="ur-tableWrap">
                  <table className="min-w-full text-sm ur-table">
                    <thead>
                      <tr className="text-left text-slate-600">
                        <th className="px-5 py-4 font-semibold">User</th>
                        <th className="px-5 py-4 font-semibold">Role</th>
                        <th className="px-5 py-4 font-semibold">Status</th>
                        <th className="px-5 py-4 font-semibold">Actions</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100">
                      {pageItems.map((u) => {
                        const isSaving = savingId === u.id;

                        return (
                          <tr key={u.id} className="ur-row">
                            {/* User (Name + Email stacked) */}
                            <td className="px-5 py-4">
                              <div className="flex items-center gap-3">
                                <div className="ur-avatar">{initials(u.name || u.email)}</div>
                                <div className="leading-tight">
                                  <div className="font-semibold text-slate-900">{u.name || "—"}</div>
                                  <div className="text-xs text-slate-500">{u.email}</div>
                                </div>
                              </div>
                            </td>

                            {/* Role */}
                            <td className="px-5 py-4">
                              <span
                                className={`inline-flex items-center rounded-lg border px-3 py-1 text-xs font-semibold ${roleChipClass(
                                  u.role
                                )}`}
                              >
                                {roleLabel(u.role)}
                              </span>

                              <div className="mt-2">
                                <select
                                  className="ur-select"
                                  value={u.role}
                                  disabled={isSaving}
                                  onChange={(e) => updateUser(u.id, { role: e.target.value })}
                                >
                                  <option value="gp">GP</option>
                                  <option value="student">Student</option>
                                  <option value="supervisor">Supervisor</option>
                                  <option value="admin">Admin</option>
                                </select>
                              </div>
                            </td>

                            {/* Status */}
                            <td className="px-5 py-4">
                              <span className={`ur-status ${u.is_active ? "is-active" : "is-disabled"}`}>
                                <span className="ur-dot" />
                                {u.is_active ? "Active" : "Disabled"}
                              </span>
                            </td>

                            {/* Actions (Edit removed) */}
                            <td className="px-5 py-4">
                              <div className="ur-actions">
                                <button
                                  className={`ur-action ${
                                    u.is_active ? "ur-action-danger" : "ur-action-ok"
                                  }`}
                                  disabled={isSaving}
                                  onClick={() => updateUser(u.id, { is_active: !u.is_active })}
                                >
                                  ⏻ <span>{u.is_active ? "Deactivate" : "Activate"}</span>
                                </button>

                                {isSaving && <span className="ur-saving">Saving…</span>}
                              </div>
                            </td>
                          </tr>
                        );
                      })}

                      {pageItems.length === 0 && (
                        <tr>
                          <td colSpan={4} className="px-5 py-10 text-center text-sm text-slate-500">
                            No users match the current filters.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination footer */}
                <div className="ur-footer">
                  <div className="ur-meta">{rangeText}</div>

                  <div className="ur-pages">
                    <button
                      className="ur-pageBtn"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      aria-label="Previous page"
                    >
                      ‹
                    </button>

                    {Array.from({ length: totalPages }).slice(0, 5).map((_, i) => {
                      const p = i + 1;
                      const active = p === safePage;
                      return (
                        <button
                          key={p}
                          className={`ur-pageBtn ${active ? "is-active" : ""}`}
                          onClick={() => setPage(p)}
                        >
                          {p}
                        </button>
                      );
                    })}

                    <button
                      className="ur-pageBtn"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      aria-label="Next page"
                    >
                      ›
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-3 text-xs text-slate-500">
                Tip: If you still see many students, deactivate the extra accounts (they are currently marked as active
                in the database).
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* CSS embedded on same page */}
      <style>{`
        .ur-page{
          padding: 18px;
          background: #eef2f6;
          min-height: calc(100vh - 40px);
        }

        .ur-wrap{
          max-width: 1080px;
          margin: 0 auto;
        }

        .ur-title{
          margin: 8px 0 0 0;
          font-size: 34px;
          font-weight: 800;
          color: #0f172a;
          letter-spacing: -0.02em;
          line-height: 1.05;
        }

        .ur-subtitle{
          margin: 12px 0 0 0;
          font-size: 14px;
          color: #64748b;
          line-height: 1.5;
          max-width: 820px;
        }

        /* Improved info banner card */
        .ur-infoCard{
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
          padding: 14px 14px;
          border-radius: 16px;
          border: 1px solid #e2e8f0;
          background: linear-gradient(180deg, #ffffff 0%, #fbfdff 100%);
          box-shadow: 0 10px 26px rgba(15,23,42,0.08);
        }

        .ur-infoIcon{
          height: 46px;
          width: 46px;
          border-radius: 16px;
          background: #eff6ff;
          border: 1px solid #dbeafe;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #1d4ed8;
          flex: 0 0 auto;
        }

        .ur-infoBody{
          flex: 1 1 auto;
          min-width: 240px;
        }

        .ur-infoTitle{
          font-size: 13px;
          font-weight: 900;
          color: #0f172a;
          margin-bottom: 2px;
        }

        .ur-infoText{
          font-size: 12.5px;
          color: #475569;
          line-height: 1.35;
        }

        .ur-infoActions{
          flex: 0 0 auto;
        }

        .ur-card{
          border-radius: 16px !important;
          box-shadow: 0 10px 26px rgba(15,23,42,0.08) !important;
          overflow: hidden;
        }

        .ur-toolbar{
          background: #ffffff;
          border-bottom: 1px solid #eef2f7;
        }

        .ur-metaRow{
          display: inline-flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
        }

        .ur-meta{
          font-size: 12px;
          color: #64748b;
          font-weight: 800;
        }

        .ur-sep{
          color: #cbd5e1;
          font-weight: 900;
        }

        .ur-linkBtn{
          border: none;
          background: transparent;
          font-size: 12px;
          font-weight: 900;
          color: #334155;
          cursor: pointer;
          padding: 0;
        }
        .ur-linkBtn:hover{
          color: #0f172a;
          text-decoration: underline;
        }

        .ur-btn{
          border: 1px solid #e2e8f0;
          background: #f8fafc;
          color: #0f172a;
          font-weight: 900;
          font-size: 13px;
          padding: 9px 12px;
          border-radius: 12px;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 8px;
        }
        .ur-btn:hover{
          background: #eef2f7;
        }

        .ur-btn-primary{
          border-color: #2563eb;
          background: #2563eb;
          color: #ffffff;
          box-shadow: 0 6px 18px rgba(37,99,235,0.18);
        }
        .ur-btn-primary:hover{
          background: #1d4ed8;
        }

        .ur-btn-dark{
          border-color: #0f172a;
          background: #0f172a;
          color: #ffffff;
        }
        .ur-btn-dark:hover{
          background: #111827;
        }

        .ur-iconBtn{
          width: 42px;
          height: 42px;
          border-radius: 12px;
          border: 1px solid #e2e8f0;
          background: #ffffff;
          box-shadow: 0 6px 18px rgba(15,23,42,0.06);
          cursor: pointer;
          margin-left: 8px;
        }
        .ur-iconBtn:hover{
          background: #f8fafc;
        }

        .ur-filterBtn{
          display: inline-flex;
          align-items: center;
          gap: 8px;
          border-radius: 12px;
          border: 1px solid #e2e8f0;
          background: #ffffff;
          padding: 9px 12px;
          font-size: 13px;
          font-weight: 800;
          color: #0f172a;
          box-shadow: 0 6px 18px rgba(15,23,42,0.05);
          cursor: pointer;
        }
        .ur-filterBtn:hover{
          background: #f8fafc;
        }
        .ur-caret{
          color: #94a3b8;
          font-weight: 900;
        }

        .ur-menu{
          position: absolute;
          right: 0;
          top: 52px;
          width: 240px;
          border-radius: 14px;
          border: 1px solid #e2e8f0;
          background: #ffffff;
          box-shadow: 0 16px 40px rgba(15,23,42,0.18);
          overflow: hidden;
          z-index: 20;
        }
        .ur-menuWide{
          width: 300px;
        }
        .ur-menuItem{
          width: 100%;
          text-align: left;
          padding: 12px 14px;
          font-size: 13px;
          font-weight: 800;
          color: #0f172a;
          background: #ffffff;
          border: 0;
          cursor: pointer;
        }
        .ur-menuItem:hover{
          background: #f8fafc;
        }

        .ur-menuHeader{
          padding: 10px 14px;
          font-size: 11px;
          letter-spacing: .08em;
          text-transform: uppercase;
          font-weight: 900;
          color: #64748b;
          background: #f8fafc;
          border-bottom: 1px solid #eef2f7;
        }

        .ur-menuBody{
          padding: 14px;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .ur-menuLabel{
          font-size: 12px;
          font-weight: 900;
          color: #334155;
          margin-bottom: 6px;
        }

        .ur-grid3{
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 8px;
        }

        .ur-chipBtn{
          border-radius: 12px;
          border: 1px solid #e2e8f0;
          background: #ffffff;
          padding: 10px 10px;
          font-size: 12px;
          font-weight: 900;
          color: #0f172a;
          cursor: pointer;
        }
        .ur-chipBtn:hover{
          background: #f8fafc;
        }
        .ur-chipBtn.is-on{
          background: #2563eb;
          border-color: #2563eb;
          color: #ffffff;
          box-shadow: 0 10px 22px rgba(37,99,235,0.16);
        }

        .ur-menuActions{
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding-top: 2px;
        }

        .ur-tableCard{
          border-radius: 16px;
        }

        .ur-tableWrap{
          overflow-x: auto;
        }

        .ur-table{
          border-collapse: separate;
          border-spacing: 0;
          width: 100%;
        }

        .ur-table thead th{
          position: sticky;
          top: 0;
          z-index: 1;
          background: #f6f9ff;
          border-bottom: 1px solid #e6edf7;
          color: #334155;
          font-weight: 900;
        }

        .ur-row td{
          border-bottom: 1px solid #eef2f7;
        }

        .ur-row:nth-child(even) td{
          background: #fbfdff;
        }

        .ur-row:hover td{
          background: #f1f5ff;
        }

        .ur-avatar{
          height: 40px;
          width: 40px;
          border-radius: 999px;
          border: 1px solid #e2e8f0;
          background: #f1f5f9;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-weight: 900;
          color: #334155;
        }

        .ur-select{
          width: 100%;
          max-width: 220px;
          border-radius: 12px;
          border: 1px solid #d7dee8;
          background: #ffffff;
          padding: 9px 10px;
          font-size: 13px;
          font-weight: 800;
          color: #0f172a;
          outline: none;
        }
        .ur-select:focus{
          box-shadow: 0 0 0 3px rgba(37,99,235,0.12);
          border-color: #86b7ff;
        }

        .ur-status{
          display: inline-flex;
          align-items: center;
          gap: 8px;
          border-radius: 999px;
          padding: 6px 10px;
          font-size: 12px;
          font-weight: 900;
          border: 1px solid;
        }
        .ur-status .ur-dot{
          width: 8px;
          height: 8px;
          border-radius: 999px;
          background: currentColor;
          opacity: .7;
        }
        .ur-status.is-active{
          background: #ecfdf5;
          border-color: #a7f3d0;
          color: #166534;
        }
        .ur-status.is-disabled{
          background: #f1f5f9;
          border-color: #e2e8f0;
          color: #334155;
        }

        .ur-actions{
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
        }

        .ur-action{
          border-radius: 12px;
          border: 1px solid #e2e8f0;
          background: #ffffff;
          padding: 9px 12px;
          font-size: 12px;
          font-weight: 900;
          color: #0f172a;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 8px;
        }
        .ur-action:disabled{
          opacity: .55;
          cursor: not-allowed;
        }
        .ur-action:hover{
          background: #f8fafc;
        }

        /* Activate/Deactivate button states */
        .ur-action-danger{
          border-color: #fecdd3;
          background: #fff1f2;
          color: #be123c;
        }
        .ur-action-danger:hover{
          background: #ffe4e6;
        }

        .ur-action-ok{
          border-color: #a7f3d0;
          background: #ecfdf5;
          color: #166534;
        }
        .ur-action-ok:hover{
          background: #d1fae5;
        }

        .ur-saving{
          font-size: 12px;
          font-weight: 900;
          color: #94a3b8;
          margin-left: 4px;
        }

        .ur-footer{
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 12px 14px;
          background: #ffffff;
          border-top: 1px solid #eef2f7;
        }

        .ur-pages{
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .ur-pageBtn{
          width: 36px;
          height: 36px;
          border-radius: 12px;
          border: 1px solid #e2e8f0;
          background: #f8fafc;
          font-weight: 900;
          color: #0f172a;
          cursor: pointer;
        }
        .ur-pageBtn:hover{
          background: #eef2f7;
        }
        .ur-pageBtn:disabled{
          opacity: .55;
          cursor: not-allowed;
        }
        .ur-pageBtn.is-active{
          background: #2563eb;
          border-color: #2563eb;
          color: #ffffff;
          box-shadow: 0 10px 22px rgba(37,99,235,0.16);
        }

        @media (max-width: 980px){
          .ur-page{ padding: 14px; }
          .ur-title{ font-size: 28px; }
          .ur-subtitle{ font-size: 13px; }
          .ur-infoCard{ flex-direction: column; align-items: stretch; }
          .ur-infoActions{ width: 100%; display: flex; justify-content: flex-end; }
        }
      `}</style>
    </div>
  );
}
