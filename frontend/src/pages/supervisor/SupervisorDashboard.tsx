import React, { useEffect, useState } from 'react';
import { useAuthStore } from '../../store/authStore';
import { apiRequest } from '../../lib/api';
import { Users, Shield, CheckCircle2, Loader2, AlertCircle } from 'lucide-react';

interface TeamMember {
  id: string;
  user_id: string;
  user?: {
    full_name: string;
    email: string;
    phone_number: string | null;
  };
}

interface Team {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  members: TeamMember[];
}

export const SupervisorDashboard: React.FC = () => {
  const { user } = useAuthStore();
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchTeams = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await apiRequest<Team[]>('/teams');
        setTeams(data);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to fetch supervised teams');
      } finally {
        setLoading(false);
      }
    };

    fetchTeams();
  }, []);

  const totalWorkers = teams.reduce((acc, t) => acc + (t.members?.length || 0), 0);

  return (
    <div className="space-y-6">
      {/* 1. Supervisor Welcome Banner */}
      <div className="terrain-card rounded-2xl p-6 border border-[#2C3E34]/60">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-xs font-mono font-medium bg-[#5BA4A8]/20 text-[#5BA4A8] border border-[#5BA4A8]/40 mb-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#5BA4A8]" />
              <span>Supervisor Coordination Console</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-serif font-bold text-[#F4F1EA] tracking-tight">
              Welcome back, {user?.full_name}
            </h1>
            <p className="text-xs font-mono text-[#A7B5AB] mt-1">
              Field Team Leadership &bull; Authorized Teams & Personnel
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-[#A7B5AB] bg-[#14201C]/80 border border-[#2C3E34] px-3.5 py-2 rounded-xl">
            <span>Role:</span>
            <span className="font-bold text-[#5BA4A8]">SUPERVISOR</span>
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
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="terrain-card p-5 rounded-xl flex items-center space-x-4 border border-[#2C3E34]/60">
          <div className="p-3 bg-[#14201C] text-[#5BA4A8] rounded-xl border border-[#2C3E34]">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#A7B5AB]">Authorized Units</div>
            <div className="text-2xl font-bold font-mono text-[#F4F1EA] mt-0.5">
              {loading ? <Loader2 className="w-5 h-5 animate-spin text-[#A7B5AB]" /> : teams.length}
            </div>
          </div>
        </div>

        <div className="terrain-card p-5 rounded-xl flex items-center space-x-4 border border-[#2C3E34]/60">
          <div className="p-3 bg-[#14201C] text-[#BCE378] rounded-xl border border-[#2C3E34]">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#A7B5AB]">Assigned Personnel</div>
            <div className="text-2xl font-bold font-mono text-[#BCE378] mt-0.5">
              {loading ? <Loader2 className="w-5 h-5 animate-spin text-[#A7B5AB]" /> : totalWorkers}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Teams List */}
      <div className="terrain-card rounded-2xl border border-[#2C3E34]/60 p-6 shadow-xl">
        <div className="mb-5">
          <h2 className="text-sm font-bold font-mono text-[#F4F1EA]">Supervised Field Units</h2>
          <p className="text-xs font-mono text-[#A7B5AB] mt-0.5">
            Scoped access to your authorized teams and field personnel.
          </p>
        </div>

        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center text-[#A7B5AB] text-xs font-mono">
            <Loader2 className="w-6 h-6 animate-spin text-[#5BA4A8] mb-2" />
            Loading assigned teams...
          </div>
        ) : teams.length === 0 ? (
          <div className="py-8 text-center text-[#A7B5AB] text-xs font-mono bg-[#14201C]/60 rounded-xl border border-dashed border-[#2C3E34]">
            No active teams assigned to your supervisor profile yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {teams.map((team) => (
              <div key={team.id} className="border border-[#2C3E34]/60 rounded-xl p-5 bg-[#14201C]/70 flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="font-bold text-sm font-mono text-[#F4F1EA]">{team.name}</h3>
                    <span className="inline-flex items-center text-[10px] font-mono font-semibold text-[#3EB870] bg-[#3EB870]/20 border border-[#3EB870]/30 px-2 py-0.5 rounded-full">
                      <CheckCircle2 className="w-3 h-3 mr-1" />
                      Active
                    </span>
                  </div>
                  <p className="text-xs font-mono text-[#A7B5AB] mb-4">{team.description || 'No operational notes provided.'}</p>
                </div>

                <div className="border-t border-[#2C3E34]/60 pt-3">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[#A7B5AB] mb-2">
                    Team Members ({team.members?.length || 0})
                  </div>
                  {team.members && team.members.length > 0 ? (
                    <ul className="space-y-1.5">
                      {team.members.map((m) => (
                        <li key={m.id} className="text-xs font-mono text-[#F4F1EA] flex justify-between items-center bg-[#101916] p-2.5 rounded-lg border border-[#2C3E34]/60">
                          <span className="font-medium">{m.user?.full_name || 'Worker'}</span>
                          <span className="text-[#6F8276] text-[10px]">{m.user?.email}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[11px] font-mono text-[#6F8276] italic">No workers assigned to this team yet.</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
