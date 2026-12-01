import React, { useEffect, useState } from 'react';
import { useAuthStore } from '../../store/authStore';
import api, { apiRequest } from '../../lib/api';
import { User, Role, Team } from '../../types/auth';
import {
  Users,
  Shield,
  CheckCircle2,
  UserX,
  Loader2,
  AlertCircle,
  Plus,
  X,
  UserPlus,
  Briefcase,
  UserCheck,
} from 'lucide-react';

export const AdminDashboard: React.FC = () => {
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState<'USERS' | 'TEAMS'>('USERS');

  const [usersList, setUsersList] = useState<User[]>([]);
  const [rolesList, setRolesList] = useState<Role[]>([]);
  const [teamsList, setTeamsList] = useState<Team[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // User Modal State
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [newFullName, setNewFullName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRoleId, setNewRoleId] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [isSubmittingUser, setIsSubmittingUser] = useState(false);
  const [userModalError, setUserModalError] = useState<string | null>(null);

  // Team Modal State
  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamDescription, setNewTeamDescription] = useState('');
  const [newTeamSupervisorId, setNewTeamSupervisorId] = useState('');
  const [isSubmittingTeam, setIsSubmittingTeam] = useState(false);
  const [teamModalError, setTeamModalError] = useState<string | null>(null);

  // Add Member State per team
  const [selectedWorkerPerTeam, setSelectedWorkerPerTeam] = useState<{ [teamId: string]: string }>({});
  const [addingMemberTeamId, setAddingMemberTeamId] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [usersData, rolesData, teamsData] = await Promise.all([
        apiRequest<User[]>('/users'),
        apiRequest<Role[]>('/roles'),
        apiRequest<Team[]>('/teams'),
      ]);
      setUsersList(usersData);
      setRolesList(rolesData);
      setTeamsList(teamsData);
      if (rolesData.length > 0 && !newRoleId) {
        const workerRole = rolesData.find((r) => r.name === 'WORKER') || rolesData[0];
        setNewRoleId(workerRole.id);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load administrative data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserModalError(null);
    try {
      setIsSubmittingUser(true);
      await api.post('/users', {
        email: newEmail,
        password: newPassword,
        full_name: newFullName,
        role_id: newRoleId,
        phone_number: newPhone.trim() || undefined,
      });
      setIsUserModalOpen(false);
      setNewFullName('');
      setNewEmail('');
      setNewPassword('');
      setNewPhone('');
      await fetchData();
    } catch (err: any) {
      setUserModalError(err.response?.data?.detail || 'Failed to create user account');
    } finally {
      setIsSubmittingUser(false);
    }
  };

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    setTeamModalError(null);
    try {
      setIsSubmittingTeam(true);
      await api.post('/teams', {
        name: newTeamName,
        description: newTeamDescription.trim() || undefined,
        supervisor_id: newTeamSupervisorId || undefined,
      });
      setIsTeamModalOpen(false);
      setNewTeamName('');
      setNewTeamDescription('');
      setNewTeamSupervisorId('');
      await fetchData();
    } catch (err: any) {
      setTeamModalError(err.response?.data?.detail || 'Failed to create team');
    } finally {
      setIsSubmittingTeam(false);
    }
  };

  const handleAddMemberToTeam = async (teamId: string) => {
    const workerId = selectedWorkerPerTeam[teamId];
    if (!workerId) return;

    try {
      setAddingMemberTeamId(teamId);
      await api.post(`/teams/${teamId}/members`, { user_id: workerId });
      setSelectedWorkerPerTeam((prev) => ({ ...prev, [teamId]: '' }));
      await fetchData();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to add member to team');
    } finally {
      setAddingMemberTeamId(null);
    }
  };

  const sortedUsers = [...usersList].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
  const activeCount = usersList.filter((u) => u.is_active).length;
  const supervisorsList = sortedUsers.filter(
    (u) => u.role?.name === 'SUPERVISOR' || u.role?.name === 'ADMIN'
  );
  const workersList = sortedUsers.filter((u) => u.role?.name === 'WORKER');
  const sortedTeams = [...teamsList].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  return (
    <div className="space-y-6">
      {/* 1. Welcome & Status Banner */}
      <div className="terrain-card rounded-2xl p-6 border border-[#2C3E34]/60">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-xs font-mono font-medium bg-[#4E7A59]/20 text-[#BCE378] border border-[#4E7A59]/40 mb-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#3EB870]" />
              <span>Operations Command Center</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-serif font-bold text-[#F4F1EA] tracking-tight">
              Welcome back, {user?.full_name}
            </h1>
            <p className="text-xs font-mono text-[#A7B5AB] mt-1">
              Field Workforce Administration &bull; Full Organization Access
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-[#A7B5AB] bg-[#14201C]/80 border border-[#2C3E34] px-3.5 py-2 rounded-xl">
            <span>Access Role:</span>
            <span className="font-bold text-[#BCE378]">ADMINISTRATOR</span>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-950/40 border border-rose-800/60 p-4 text-xs font-mono text-rose-300 flex items-center space-x-2.5 backdrop-blur-sm">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 2. Key Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="terrain-card p-5 rounded-xl flex items-center space-x-4 border border-[#2C3E34]/60">
          <div className="p-3 bg-[#14201C] text-[#BCE378] rounded-xl border border-[#2C3E34]">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#A7B5AB]">Total Staff</div>
            <div className="text-2xl font-bold font-mono text-[#F4F1EA] mt-0.5">
              {loading ? <Loader2 className="w-5 h-5 animate-spin text-[#A7B5AB]" /> : usersList.length}
            </div>
          </div>
        </div>

        <div className="terrain-card p-5 rounded-xl flex items-center space-x-4 border border-[#2C3E34]/60">
          <div className="p-3 bg-[#14201C] text-[#3EB870] rounded-xl border border-[#2C3E34]">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#A7B5AB]">Active Staff</div>
            <div className="text-2xl font-bold font-mono text-[#3EB870] mt-0.5">
              {loading ? <Loader2 className="w-5 h-5 animate-spin text-[#A7B5AB]" /> : activeCount}
            </div>
          </div>
        </div>

        <div className="terrain-card p-5 rounded-xl flex items-center space-x-4 border border-[#2C3E34]/60">
          <div className="p-3 bg-[#14201C] text-[#5BA4A8] rounded-xl border border-[#2C3E34]">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#A7B5AB]">Field Teams</div>
            <div className="text-2xl font-bold font-mono text-[#F4F1EA] mt-0.5">
              {loading ? <Loader2 className="w-5 h-5 animate-spin text-[#A7B5AB]" /> : teamsList.length}
            </div>
          </div>
        </div>

        <div className="terrain-card p-5 rounded-xl flex items-center space-x-4 border border-[#2C3E34]/60">
          <div className="p-3 bg-[#14201C] text-[#D4B483] rounded-xl border border-[#2C3E34]">
            <Briefcase className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#A7B5AB]">Field Workers</div>
            <div className="text-2xl font-bold font-mono text-[#F4F1EA] mt-0.5">
              {loading ? <Loader2 className="w-5 h-5 animate-spin text-[#A7B5AB]" /> : workersList.length}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Navigation Tabs & Primary Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#2C3E34]/60 pb-3">
        <div className="flex space-x-2">
          <button
            type="button"
            onClick={() => setActiveTab('USERS')}
            className={`px-4 py-2 rounded-xl text-xs font-mono font-semibold transition-all flex items-center space-x-2 ${
              activeTab === 'USERS'
                ? 'bg-[#BCE378] text-[#0C1311] shadow-md font-bold'
                : 'terrain-btn-secondary'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Staff Directory ({usersList.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('TEAMS')}
            className={`px-4 py-2 rounded-xl text-xs font-mono font-semibold transition-all flex items-center space-x-2 ${
              activeTab === 'TEAMS'
                ? 'bg-[#BCE378] text-[#0C1311] shadow-md font-bold'
                : 'terrain-btn-secondary'
            }`}
          >
            <Shield className="w-4 h-4" />
            <span>Field Teams ({teamsList.length})</span>
          </button>
        </div>

        <div>
          {activeTab === 'USERS' ? (
            <button
              type="button"
              onClick={() => setIsUserModalOpen(true)}
              className="terrain-btn-primary inline-flex items-center px-4 py-2 text-xs rounded-xl shadow-md"
            >
              <UserPlus className="w-4 h-4 mr-1.5" />
              <span>Add Staff User</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIsTeamModalOpen(true)}
              className="terrain-btn-primary inline-flex items-center px-4 py-2 text-xs rounded-xl shadow-md"
            >
              <Plus className="w-4 h-4 mr-1.5" />
              <span>Create Team</span>
            </button>
          )}
        </div>
      </div>

      {/* Tab 1: Staff Directory Table */}
      {activeTab === 'USERS' && (
        <div className="terrain-card rounded-2xl border border-[#2C3E34]/60 overflow-hidden shadow-xl">
          <div className="px-6 py-4 border-b border-[#2C3E34]/60 flex justify-between items-center bg-[#14201C]/50">
            <div>
              <h2 className="text-sm font-bold font-mono text-[#F4F1EA]">Registered Staff Directory</h2>
              <p className="text-xs font-mono text-[#A7B5AB]">Verified system credentials</p>
            </div>
            <span className="text-xs font-mono text-[#A7B5AB]">
              {usersList.filter((u) => !u.is_active).length > 0
                ? `${usersList.filter((u) => !u.is_active).length} inactive`
                : 'All accounts active'}
            </span>
          </div>

          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center text-[#A7B5AB] text-xs font-mono">
              <Loader2 className="w-6 h-6 animate-spin text-[#BCE378] mb-2" />
              Loading live records...
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-[#2C3E34]/60 text-left text-xs font-mono">
                <thead className="bg-[#14201C]/80 text-[#A7B5AB] font-medium">
                  <tr>
                    <th className="px-6 py-3">Full Name</th>
                    <th className="px-6 py-3">Email Address</th>
                    <th className="px-6 py-3">Role</th>
                    <th className="px-6 py-3">Phone</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2C3E34]/40">
                  {sortedUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-[#14201C]/60 transition-colors">
                      <td className="px-6 py-3.5 font-semibold text-[#F4F1EA]">{u.full_name}</td>
                      <td className="px-6 py-3.5 text-[#A7B5AB]">{u.email}</td>
                      <td className="px-6 py-3.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                            u.role?.name === 'ADMIN'
                              ? 'bg-[#4E7A59]/30 text-[#BCE378] border border-[#4E7A59]/50'
                              : u.role?.name === 'SUPERVISOR'
                              ? 'bg-[#5BA4A8]/20 text-[#5BA4A8] border border-[#5BA4A8]/40'
                              : 'bg-[#D4B483]/20 text-[#D4B483] border border-[#D4B483]/40'
                          }`}
                        >
                          {u.role?.name || 'UNKNOWN'}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-[#A7B5AB]">{u.phone_number || '—'}</td>
                      <td className="px-6 py-3.5">
                        {u.is_active ? (
                          <span className="inline-flex items-center text-[#3EB870] font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-[#3EB870]" />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center text-rose-400 font-medium">
                            <UserX className="w-3.5 h-3.5 mr-1 text-rose-400" />
                            Inactive
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-[#6F8276]">
                        {new Date(u.created_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Field Teams & Members Management */}
      {activeTab === 'TEAMS' && (
        <div className="space-y-4">
          {loading ? (
            <div className="py-12 terrain-card rounded-2xl flex flex-col items-center justify-center text-[#A7B5AB] text-xs font-mono">
              <Loader2 className="w-6 h-6 animate-spin text-[#BCE378] mb-2" />
              Loading teams...
            </div>
          ) : teamsList.length === 0 ? (
            <div className="terrain-card rounded-2xl p-8 text-center text-xs font-mono text-[#A7B5AB]">
              <Shield className="w-8 h-8 text-[#A7B5AB]/40 mx-auto mb-2" />
              No teams created yet. Click "Create Team" to set up your first field unit.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {sortedTeams.map((t) => (
                <div key={t.id} className="terrain-card rounded-2xl p-5 space-y-4 border border-[#2C3E34]/60">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="text-base font-bold font-mono text-[#F4F1EA]">{t.name}</h3>
                      {t.description && <p className="text-xs font-mono text-[#A7B5AB] mt-0.5">{t.description}</p>}
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-[#3EB870]/20 text-[#3EB870] border border-[#3EB870]/40">
                      Active Unit
                    </span>
                  </div>

                  <div className="bg-[#101916]/80 p-3.5 rounded-xl border border-[#2C3E34]/60 space-y-2 text-xs font-mono">
                    <div className="flex items-center justify-between">
                      <span className="text-[#A7B5AB]">Lead Supervisor:</span>
                      <span className="font-semibold text-[#F4F1EA] flex items-center">
                        <UserCheck className="w-3.5 h-3.5 mr-1.5 text-[#5BA4A8]" />
                        {t.supervisor?.full_name || 'Unassigned'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#A7B5AB]">Enrolled Workers:</span>
                      <span className="font-bold text-[#BCE378]">{t.members?.length || 0}</span>
                    </div>
                  </div>

                  {/* Members List */}
                  <div className="space-y-2">
                    <div className="text-[11px] font-bold font-mono uppercase tracking-wider text-[#A7B5AB]">
                      Assigned Personnel ({t.members?.length || 0})
                    </div>
                    {t.members && t.members.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                        {t.members.map((m) => (
                          <span
                            key={m.id}
                            className="inline-flex items-center px-2.5 py-1 bg-[#14201C] text-[#F4F1EA] border border-[#2C3E34] rounded-lg text-xs font-mono"
                          >
                            <Users className="w-3 h-3 mr-1.5 text-[#A7B5AB]" />
                            {m.user?.full_name || 'Field Worker'}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs font-mono text-[#6F8276] italic">No workers assigned to this team yet.</p>
                    )}
                  </div>

                  {/* Add Worker Inline Control */}
                  <div className="pt-2 border-t border-[#2C3E34]/60 flex items-center space-x-2">
                    <select
                      value={selectedWorkerPerTeam[t.id] || ''}
                      onChange={(e) =>
                        setSelectedWorkerPerTeam((prev) => ({ ...prev, [t.id]: e.target.value }))
                      }
                      className="flex-1 text-xs terrain-input rounded-xl px-2.5 py-1.5 font-mono"
                    >
                      <option value="">Select worker to enroll...</option>
                      {workersList
                        .filter((w) => !t.members?.some((m) => m.user_id === w.id))
                        .map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.full_name} ({w.email})
                          </option>
                        ))}
                    </select>
                    <button
                      type="button"
                      disabled={!selectedWorkerPerTeam[t.id] || addingMemberTeamId === t.id}
                      onClick={() => handleAddMemberToTeam(t.id)}
                      className="terrain-btn-secondary px-3 py-1.5 rounded-xl text-xs font-semibold disabled:opacity-50 transition-colors flex items-center"
                    >
                      {addingMemberTeamId === t.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        'Enroll'
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modal: Create Staff User */}
      {isUserModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="terrain-card-elevated rounded-2xl max-w-md w-full p-6 space-y-4 animate-fadeInUp">
            <div className="flex items-center justify-between pb-3 border-b border-[#2C3E34]/60">
              <div className="flex items-center space-x-2">
                <div className="p-2 bg-[#14201C] text-[#BCE378] border border-[#2C3E34] rounded-xl">
                  <UserPlus className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold font-mono text-[#F4F1EA]">Create Staff User</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsUserModalOpen(false)}
                className="text-[#A7B5AB] hover:text-[#F4F1EA]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {userModalError && (
              <div className="p-3 bg-rose-950/40 border border-rose-800 text-rose-300 text-xs font-mono rounded-xl">
                {userModalError}
              </div>
            )}

            <form onSubmit={handleCreateUser} className="space-y-3.5 font-mono">
              <div>
                <label className="block text-xs text-[#A7B5AB] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  placeholder="e.g. John Doe"
                  className="w-full text-xs px-3 py-2 terrain-input rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs text-[#A7B5AB] mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="user@survey.org"
                  className="w-full text-xs px-3 py-2 terrain-input rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs text-[#A7B5AB] mb-1">Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full text-xs px-3 py-2 terrain-input rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs text-[#A7B5AB] mb-1">Role</label>
                <select
                  required
                  value={newRoleId}
                  onChange={(e) => setNewRoleId(e.target.value)}
                  className="w-full text-xs px-3 py-2 terrain-input rounded-xl"
                >
                  {rolesList.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-[#A7B5AB] mb-1">Phone Number (Optional)</label>
                <input
                  type="text"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="+1-555-0199"
                  className="w-full text-xs px-3 py-2 terrain-input rounded-xl"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-[#2C3E34]/60">
                <button
                  type="button"
                  onClick={() => setIsUserModalOpen(false)}
                  className="terrain-btn-secondary px-4 py-2 rounded-xl text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingUser}
                  className="terrain-btn-primary px-4 py-2 rounded-xl text-xs font-semibold disabled:opacity-50 flex items-center"
                >
                  {isSubmittingUser ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : null}
                  Create Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Create Team */}
      {isTeamModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="terrain-card-elevated rounded-2xl max-w-md w-full p-6 space-y-4 animate-fadeInUp">
            <div className="flex items-center justify-between pb-3 border-b border-[#2C3E34]/60">
              <div className="flex items-center space-x-2">
                <div className="p-2 bg-[#14201C] text-[#5BA4A8] border border-[#2C3E34] rounded-xl">
                  <Shield className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold font-mono text-[#F4F1EA]">Create Field Team</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsTeamModalOpen(false)}
                className="text-[#A7B5AB] hover:text-[#F4F1EA]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {teamModalError && (
              <div className="p-3 bg-rose-950/40 border border-rose-800 text-rose-300 text-xs font-mono rounded-xl">
                {teamModalError}
              </div>
            )}

            <form onSubmit={handleCreateTeam} className="space-y-3.5 font-mono">
              <div>
                <label className="block text-xs text-[#A7B5AB] mb-1">Team Name</label>
                <input
                  type="text"
                  required
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  placeholder="e.g. North Sector Field Unit"
                  className="w-full text-xs px-3 py-2 terrain-input rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs text-[#A7B5AB] mb-1">Description (Optional)</label>
                <textarea
                  rows={2}
                  value={newTeamDescription}
                  onChange={(e) => setNewTeamDescription(e.target.value)}
                  placeholder="Operational area or sector coverage..."
                  className="w-full text-xs px-3 py-2 terrain-input rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs text-[#A7B5AB] mb-1">Designated Supervisor</label>
                <select
                  value={newTeamSupervisorId}
                  onChange={(e) => setNewTeamSupervisorId(e.target.value)}
                  className="w-full text-xs px-3 py-2 terrain-input rounded-xl"
                >
                  <option value="">Select Supervisor...</option>
                  {supervisorsList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} ({s.email})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-[#2C3E34]/60">
                <button
                  type="button"
                  onClick={() => setIsTeamModalOpen(false)}
                  className="terrain-btn-secondary px-4 py-2 rounded-xl text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingTeam}
                  className="terrain-btn-primary px-4 py-2 rounded-xl text-xs font-semibold disabled:opacity-50 flex items-center"
                >
                  {isSubmittingTeam ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : null}
                  Create Team
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
