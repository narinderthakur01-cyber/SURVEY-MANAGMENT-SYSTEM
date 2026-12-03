import React, { useEffect, useState, useRef } from 'react';
import api from '../../lib/api';
import { LiveWorkerLocation, WorkerLocationPoint } from '../../types/tracking';
import { useAuthStore } from '../../store/authStore';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  RefreshCw,
  MapPin,
  Clock,
  Radio,
  Layers,
  History,
  X,
  Compass,
} from 'lucide-react';

export const LiveTrackingPage: React.FC = () => {
  const { user } = useAuthStore();
  const isAdmin = user?.role?.name === 'ADMIN';

  const [workers, setWorkers] = useState<LiveWorkerLocation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedWorkerId, setSelectedWorkerId] = useState<string | null>(null);
  const [historyTrail, setHistoryTrail] = useState<WorkerLocationPoint[]>([]);
  const [isViewingTrail, setIsViewingTrail] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [selectedTeamFilter, setSelectedTeamFilter] = useState<string>('ALL');

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersRef = useRef<{ [workerId: string]: L.Marker }>({});
  const polylineRef = useRef<L.Polyline | null>(null);
  const hasInitialFitRef = useRef<boolean>(false);

  const fetchLiveLocations = async (showLoading = false) => {
    try {
      if (showLoading) setIsLoading(true);
      const res = await api.get<LiveWorkerLocation[]>('/tracking/live');
      setWorkers(res.data);
    } catch (err: any) {
      console.error('Failed to fetch live worker locations', err);
    } finally {
      if (showLoading) setIsLoading(false);
    }
  };

  // Initial fetch and auto-refresh loop (every 10s)
  useEffect(() => {
    fetchLiveLocations(true);

    const interval = setInterval(() => {
      if (autoRefresh) {
        fetchLiveLocations(false);
      }
    }, 10000);

    return () => clearInterval(interval);
  }, [autoRefresh]);

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [28.6139, 77.2090], // Default center
      zoom: 12,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Update Map Markers when workers update
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    // Filter workers if team filter is set
    const displayedWorkers = workers.filter((w) => {
      if (selectedTeamFilter === 'ALL') return true;
      return w.team_id === selectedTeamFilter;
    });

    // Remove obsolete markers
    const currentWorkerIds = new Set(displayedWorkers.map((w) => w.worker_id));
    Object.keys(markersRef.current).forEach((wId) => {
      if (!currentWorkerIds.has(wId)) {
        markersRef.current[wId].remove();
        delete markersRef.current[wId];
      }
    });

    const latLngBounds: L.LatLngExpression[] = [];

    // Add or update worker markers
    displayedWorkers.forEach((w) => {
      const pos: L.LatLngExpression = [w.latitude, w.longitude];
      latLngBounds.push(pos);

      const isStale = w.is_stale;
      const markerColor = isStale ? '#f59e0b' : '#10b981'; // Amber if stale, Emerald if live
      const pulseHtml = isStale
        ? `<div style="background-color: ${markerColor}; width: 18px; height: 18px; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 8px rgba(0,0,0,0.3);"></div>`
        : `<div style="position: relative;">
            <div style="background-color: ${markerColor}; width: 18px; height: 18px; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 10px rgba(16,185,129,0.5);"></div>
            <div style="position: absolute; top: -6px; left: -6px; width: 30px; height: 30px; border-radius: 50%; background-color: rgba(16,185,129,0.3); animation: ping 2s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>
          </div>`;

      const customIcon = L.divIcon({
        html: pulseHtml,
        className: 'custom-worker-marker',
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });

      const popupContent = `
        <div style="font-family: sans-serif; font-size: 12px; min-width: 200px; padding: 2px;">
          <div style="font-weight: bold; font-size: 14px; color: #0f172a; margin-bottom: 2px;">
            ${w.worker_name}
          </div>
          <div style="color: #64748b; font-size: 11px; margin-bottom: 6px;">${w.worker_email}</div>
          <div style="background: #f8fafc; border-radius: 6px; padding: 6px; margin-bottom: 6px;">
            <div style="font-weight: 600; color: #1e293b;">📋 ${w.task_title}</div>
            <div style="color: #64748b; font-size: 11px;">Team: ${w.team_name || 'No Team'}</div>
          </div>
          <div style="display: flex; justify-content: space-between; font-size: 11px; color: #475569; margin-bottom: 4px;">
            <span>Accuracy: <strong>±${Math.round(w.accuracy)}m</strong></span>
            <span>Speed: <strong>${w.speed ? w.speed.toFixed(1) + ' m/s' : '0 m/s'}</strong></span>
          </div>
          <div style="font-size: 11px; color: ${isStale ? '#b45309' : '#059669'}; font-weight: 600;">
            ${isStale ? '⚠️ Broadcast Stale (>5m ago)' : '● Live Broadcast Active'}
          </div>
          <div style="margin-top: 8px;">
            <button id="trail-btn-${w.worker_id}" style="background: #0284c7; color: white; border: none; border-radius: 4px; padding: 4px 8px; font-size: 11px; cursor: pointer; width: 100%;">
              View Location Trail
            </button>
          </div>
        </div>
      `;

      if (markersRef.current[w.worker_id]) {
        // Update existing marker
        markersRef.current[w.worker_id].setLatLng(pos);
        markersRef.current[w.worker_id].setIcon(customIcon);
        markersRef.current[w.worker_id].getPopup()?.setContent(popupContent);
      } else {
        // Create new marker
        const marker = L.marker(pos, { icon: customIcon }).addTo(map);
        marker.bindPopup(popupContent);

        // Bind popup open event to attach button listener
        marker.on('popupopen', () => {
          const btn = document.getElementById(`trail-btn-${w.worker_id}`);
          if (btn) {
            btn.onclick = () => handleLoadWorkerTrail(w.worker_id);
          }
        });

        markersRef.current[w.worker_id] = marker;
      }
    });

    // Auto-fit bounds only on initial load so polling preserves user zoom/pan
    if (latLngBounds.length > 0 && !selectedWorkerId && !hasInitialFitRef.current) {
      map.fitBounds(L.latLngBounds(latLngBounds), { padding: [50, 50], maxZoom: 15 });
      hasInitialFitRef.current = true;
    }
  }, [workers, selectedTeamFilter]);

  // Load and draw breadcrumbs trail for a worker
  const handleLoadWorkerTrail = async (workerId: string) => {
    try {
      setSelectedWorkerId(workerId);
      const res = await api.get<WorkerLocationPoint[]>(`/tracking/workers/${workerId}/history?limit=150`);
      setHistoryTrail(res.data);
      setIsViewingTrail(true);

      const map = mapInstanceRef.current;
      if (!map) return;

      // Remove existing polyline if any
      if (polylineRef.current) {
        polylineRef.current.remove();
        polylineRef.current = null;
      }

      if (res.data.length > 0) {
        const trailPoints: L.LatLngExpression[] = res.data.map((p) => [p.latitude, p.longitude]);
        const polyline = L.polyline(trailPoints, {
          color: '#0284c7',
          weight: 4,
          opacity: 0.8,
          dashArray: '4, 8',
        }).addTo(map);

        polylineRef.current = polyline;
        map.fitBounds(polyline.getBounds(), { padding: [40, 40] });
      }
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to load location trail');
    }
  };

  const handleClearTrail = () => {
    if (polylineRef.current) {
      polylineRef.current.remove();
      polylineRef.current = null;
    }
    setHistoryTrail([]);
    setIsViewingTrail(false);
  };

  const handleFocusWorker = (w: LiveWorkerLocation) => {
    const map = mapInstanceRef.current;
    if (!map) return;

    setSelectedWorkerId(w.worker_id);
    map.setView([w.latitude, w.longitude], 16, { animate: true });

    const marker = markersRef.current[w.worker_id];
    if (marker) {
      marker.openPopup();
    }
  };

  // Metrics
  const activeCount = workers.filter((w) => !w.is_stale).length;
  const staleCount = workers.filter((w) => w.is_stale).length;
  const uniqueTeams = Array.from(new Set(workers.map((w) => w.team_name).filter(Boolean)));

  return (
    <div className="space-y-6 font-mono">
      {/* Header and Controls */}
      <div className="terrain-card rounded-2xl p-6 border border-[#2C3E34]/60">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-xs font-mono font-medium bg-[#5BA4A8]/20 text-[#5BA4A8] border border-[#5BA4A8]/40 mb-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#3EB870]" />
              <span>Real-Time Geospatial Telemetry</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-serif font-bold text-[#F4F1EA] tracking-tight">
              Live Field Workforce Tracking
            </h1>
            <p className="text-xs text-[#A7B5AB] mt-1">
              Active GPS position telemetry &bull;{' '}
              <span className="font-semibold text-[#BCE378]">
                {isAdmin ? 'Organization-Wide Telemetry' : 'Team-Scoped Scope'}
              </span>
            </p>
          </div>

          <div className="flex min-w-0 flex-wrap items-center gap-3 text-xs">
            <select
              aria-label="Filter by field unit"
              value={selectedTeamFilter}
              onChange={(e) => setSelectedTeamFilter(e.target.value)}
              className="terrain-input max-w-full rounded-xl px-3 py-2 text-xs"
            >
              <option value="ALL">All Field Units</option>
              {Array.from(new Set(workers.map((w) => JSON.stringify({ id: w.team_id, name: w.team_name }))))
                .map((str) => {
                  const t = JSON.parse(str);
                  if (!t.id) return null;
                  return <option key={t.id} value={t.id}>{t.name || 'Unnamed Unit'}</option>;
                })}
            </select>

            <label className="flex items-center space-x-2 text-xs text-[#A7B5AB] bg-[#14201C] px-3 py-2 border border-[#2C3E34] rounded-xl cursor-pointer">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                className="w-4 h-4 rounded border-[#2C3E34] text-[#BCE378] focus:ring-[#BCE378]"
              />
              <span>Auto-Sync</span>
            </label>

            <button
              type="button"
              onClick={() => fetchLiveLocations(true)}
              disabled={isLoading}
              className="terrain-btn-primary inline-flex items-center px-3.5 py-2 text-xs rounded-xl shadow-md disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="terrain-card p-4 rounded-2xl border border-[#2C3E34]/60 flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-[#A7B5AB]">Active in Field</p>
            <p className="text-2xl font-bold text-[#3EB870] mt-1">{activeCount}</p>
          </div>
          <div className="p-3 bg-[#14201C] text-[#3EB870] rounded-xl border border-[#2C3E34]">
            <Radio className="w-5 h-5 animate-pulse" />
          </div>
        </div>

        <div className="terrain-card p-4 rounded-2xl border border-[#2C3E34]/60 flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-[#A7B5AB]">Delayed / Stale</p>
            <p className="text-2xl font-bold text-[#E59F3B] mt-1">{staleCount}</p>
          </div>
          <div className="p-3 bg-[#14201C] text-[#E59F3B] rounded-xl border border-[#2C3E34]">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="terrain-card p-4 rounded-2xl border border-[#2C3E34]/60 flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-[#A7B5AB]">Active Units</p>
            <p className="text-2xl font-bold text-[#5BA4A8] mt-1">{uniqueTeams.length}</p>
          </div>
          <div className="p-3 bg-[#14201C] text-[#5BA4A8] rounded-xl border border-[#2C3E34]">
            <Layers className="w-5 h-5" />
          </div>
        </div>

        <div className="terrain-card p-4 rounded-2xl border border-[#2C3E34]/60 flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-[#A7B5AB]">Total Transmissions</p>
            <p className="text-2xl font-bold text-[#F4F1EA] mt-1">{workers.length}</p>
          </div>
          <div className="p-3 bg-[#14201C] text-[#BCE378] rounded-xl border border-[#2C3E34]">
            <Compass className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Main Map Workspace (Grid with Sidebar) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Active Workers Roster (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="terrain-card rounded-2xl border border-[#2C3E34]/60 p-4 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#2C3E34]/60">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#F4F1EA] flex items-center">
                <MapPin className="w-4 h-4 mr-1.5 text-[#BCE378]" />
                Field Roster ({workers.length})
              </h3>
            </div>

            {workers.length === 0 ? (
              <div className="p-6 text-center">
                <Compass className="w-8 h-8 text-[#6F8276] mx-auto mb-2" />
                <p className="text-xs text-[#A7B5AB] font-medium">No workers currently transmitting GPS coordinates.</p>
                <p className="text-[11px] text-[#6F8276] mt-1">
                  Workers must accept an assigned task and consent to location telemetry.
                </p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
                {workers.map((w) => {
                  const isSelected = selectedWorkerId === w.worker_id;
                  const isStale = w.is_stale;

                  return (
                    <div
                      key={w.worker_id}
                      onClick={() => handleFocusWorker(w)}
                      className={`p-3 rounded-xl border text-xs cursor-pointer transition-all space-y-2 ${
                        isSelected
                          ? 'border-[#BCE378] bg-[#BCE378]/10 shadow-sm'
                          : 'border-[#2C3E34]/60 hover:border-[#2C3E34] bg-[#14201C]/60 hover:bg-[#14201C]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#F4F1EA]">{w.worker_name}</span>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            isStale
                              ? 'bg-[#E59F3B]/20 text-[#E59F3B] border border-[#E59F3B]/30'
                              : 'bg-[#3EB870]/20 text-[#3EB870] border border-[#3EB870]/30'
                          }`}
                        >
                          {isStale ? '⚠️ Stale' : '● Live'}
                        </span>
                      </div>

                      <div className="text-[#A7B5AB] text-[11px]">
                        <div className="font-medium truncate">📋 {w.task_title}</div>
                        {w.team_name && <div className="text-[#6F8276]">Team: {w.team_name}</div>}
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-[#6F8276] pt-1 border-t border-[#2C3E34]/40">
                        <span>Accuracy: ±{Math.round(w.accuracy)}m</span>
                        <span>{new Date(w.last_updated).toLocaleTimeString()}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Breadcrumbs Trail Details (if active) */}
          {isViewingTrail && (
            <div className="terrain-card border border-[#5BA4A8]/40 bg-[#5BA4A8]/10 rounded-2xl p-4 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#F4F1EA] flex items-center">
                  <History className="w-3.5 h-3.5 mr-1.5 text-[#5BA4A8]" />
                  Trail History Active
                </span>
                <button
                  type="button"
                  onClick={handleClearTrail}
                  className="text-[#A7B5AB] hover:text-[#F4F1EA]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[11px] text-[#A7B5AB]">
                Displaying <strong>{historyTrail.length} recorded breadcrumb points</strong> for this
                worker's tracking session.
              </p>
            </div>
          )}
        </div>

        {/* Right Column: Interactive Leaflet Map (8 cols) */}
        <div className="lg:col-span-8">
          <div className="terrain-card rounded-2xl border border-[#2C3E34]/60 shadow-xl overflow-hidden h-[600px] relative">
            <div ref={mapContainerRef} className="w-full h-full z-0" />
          </div>
        </div>
      </div>
    </div>
  );
};
