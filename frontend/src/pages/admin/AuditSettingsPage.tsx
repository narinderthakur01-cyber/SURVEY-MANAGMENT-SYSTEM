import React, { useEffect, useState } from 'react';
import api from '../../lib/api';
import { User } from '../../types/auth';
import { ShieldCheck, Sliders, History, Save, Loader2 } from 'lucide-react';

interface AuditEntry {
  id: string;
  actor_email?: string | null;
  action: string;
  resource_type: string;
  resource_id?: string | null;
  metadata_json?: Record<string, any> | null;
  created_at: string;
}

export const AuditSettingsPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [supervisors, setSupervisors] = useState<User[]>([]);
  const [thresholds, setThresholds] = useState({
    min_completion_seconds: 5,
    max_submissions_per_10min: 5,
    gps_mismatch_km: 5.0,
    repeated_answer_threshold: 4,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [logRes, userRes, setRes] = await Promise.all([
        api.get<AuditEntry[]>('/audit-logs'),
        api.get<User[]>('/users?role_name=SUPERVISOR'),
        api.get<Record<string, any>>('/settings'),
      ]);
      setLogs(logRes.data);
      setSupervisors(userRes.data);
      if (setRes.data.quality_thresholds) {
        setThresholds((prev) => ({ ...prev, ...setRes.data.quality_thresholds }));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const toggleSupervisorPerm = async (sup: User, field: 'can_create_surveys' | 'can_publish_surveys') => {
    await api.patch(`/users/${sup.id}`, { [field]: !sup[field] });
    await loadData();
  };

  const saveThresholds = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      await api.put('/settings/quality_thresholds', { value_json: thresholds });
      setSavedMsg('Quality intelligence thresholds updated.');
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 font-mono">
      <div className="terrain-card rounded-2xl p-6 border border-[#2C3E34]/60">
        <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-xs bg-[#BCE378]/20 text-[#BCE378] border border-[#BCE378]/40 mb-2">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Governance, Permissions & Audit Trail</span>
        </div>
        <h1 className="text-xl sm:text-2xl font-serif font-bold text-[#F4F1EA]">
          Audit Logs & System Settings
        </h1>
      </div>

      {loading ? (
        <div className="terrain-card rounded-2xl p-12 text-center text-xs text-[#A7B5AB]">
          <Loader2 className="w-6 h-6 animate-spin text-[#BCE378] mx-auto mb-2" />
          Loading governance data...
        </div>
      ) : (
        <>
          {/* Supervisor Survey Permissions */}
          <div className="terrain-card rounded-2xl p-5 border border-[#2C3E34]/60 space-y-3">
            <h2 className="text-xs font-bold uppercase text-[#F4F1EA]">
              Supervisor Survey Authoring Permissions
            </h2>
            <div className="space-y-2">
              {supervisors.map((sup) => (
                <div key={sup.id} className="p-3 rounded-xl bg-[#101916] border border-[#2C3E34]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-semibold text-[#F4F1EA]">{sup.full_name}</div>
                    <div className="text-[11px] text-[#A7B5AB]">{sup.email}</div>
                  </div>
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2 cursor-pointer text-[#A7B5AB]">
                      <input
                        type="checkbox"
                        checked={Boolean(sup.can_create_surveys)}
                        onChange={() => toggleSupervisorPerm(sup, 'can_create_surveys')}
                      />
                      <span>Create / Edit Drafts</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer text-[#A7B5AB]">
                      <input
                        type="checkbox"
                        checked={Boolean(sup.can_publish_surveys)}
                        onChange={() => toggleSupervisorPerm(sup, 'can_publish_surveys')}
                      />
                      <span>Publish Surveys</span>
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Quality Threshold Settings */}
          <form onSubmit={saveThresholds} className="terrain-card rounded-2xl p-5 border border-[#2C3E34]/60 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase text-[#F4F1EA] flex items-center gap-2">
                <Sliders className="w-4 h-4 text-[#5BA4A8]" /> Quality Intelligence Thresholds
              </h2>
              <button type="submit" disabled={saving} className="terrain-btn-primary px-4 py-1.5 rounded-xl text-xs inline-flex items-center gap-1.5">
                <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
            {savedMsg && <div className="text-xs text-[#3EB870]">{savedMsg}</div>}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block text-[#A7B5AB] mb-1">Min Completion (sec)</label>
                <input
                  type="number"
                  value={thresholds.min_completion_seconds}
                  onChange={(e) => setThresholds({ ...thresholds, min_completion_seconds: Number(e.target.value) })}
                  className="w-full terrain-input rounded-xl px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[#A7B5AB] mb-1">Max Submissions / 10m</label>
                <input
                  type="number"
                  value={thresholds.max_submissions_per_10min}
                  onChange={(e) => setThresholds({ ...thresholds, max_submissions_per_10min: Number(e.target.value) })}
                  className="w-full terrain-input rounded-xl px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[#A7B5AB] mb-1">GPS Mismatch (km)</label>
                <input
                  type="number"
                  step="0.5"
                  value={thresholds.gps_mismatch_km}
                  onChange={(e) => setThresholds({ ...thresholds, gps_mismatch_km: Number(e.target.value) })}
                  className="w-full terrain-input rounded-xl px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[#A7B5AB] mb-1">Repeated Answer Count</label>
                <input
                  type="number"
                  value={thresholds.repeated_answer_threshold}
                  onChange={(e) => setThresholds({ ...thresholds, repeated_answer_threshold: Number(e.target.value) })}
                  className="w-full terrain-input rounded-xl px-3 py-2 text-xs"
                />
              </div>
            </div>
          </form>

          {/* Audit Logs */}
          <div className="terrain-card rounded-2xl border border-[#2C3E34]/60 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#2C3E34]/60 flex items-center gap-2 text-xs font-bold text-[#F4F1EA]">
              <History className="w-4 h-4 text-[#BCE378]" /> Recent Audit Trail
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-xs divide-y divide-[#2C3E34]/60">
                <thead className="bg-[#14201C]/80 text-[#A7B5AB]">
                  <tr>
                    <th className="px-4 py-2.5">Actor</th>
                    <th className="px-4 py-2.5">Action</th>
                    <th className="px-4 py-2.5">Resource</th>
                    <th className="px-4 py-2.5">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2C3E34]/40">
                  {logs.map((l) => (
                    <tr key={l.id}>
                      <td className="px-4 py-2.5 text-[#F4F1EA]">{l.actor_email || 'System'}</td>
                      <td className="px-4 py-2.5 text-[#BCE378]">{l.action}</td>
                      <td className="px-4 py-2.5 text-[#A7B5AB]">{l.resource_type} {l.resource_id ? `(${l.resource_id.slice(0, 8)})` : ''}</td>
                      <td className="px-4 py-2.5 text-[#6F8276]">{new Date(l.created_at).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
