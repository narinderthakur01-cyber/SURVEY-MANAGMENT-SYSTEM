import React from 'react';
import {
  CheckCircle2,
  Clock,
  CircleDashed,
  UserCheck,
  Home,
  ShieldCheck,
  FileText,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { useSimulationStore } from '../../../store/simulationStore';

export const Scene3Overlay: React.FC = () => {
  const {
    surveyQuestions,
    surveyProgress,
    surveyStatus,
    updateSurveyQuestion,
    completeAllSurveyQuestions,
    resetSimulation,
  } = useSimulationStore();

  const handleCompleteQuestion = (id: string) => {
    updateSurveyQuestion(id, 'completed');
  };

  const handleSimulateFullSurvey = () => {
    completeAllSurveyQuestions();
  };

  return (
    <div className="w-full h-full flex flex-col justify-between p-6 sm:p-12 md:p-16 pointer-events-none">
      {/* Top Scene Marker */}
      <div className="pt-20 sm:pt-24 flex items-center justify-between">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#17241F]/85 border border-[#34443A] text-xs font-mono text-[#A8BF79] backdrop-blur-md">
          <UserCheck className="w-3.5 h-3.5 text-[#C7E58A]" />
          <span>SCENE 03 // THE HUMAN INTERACTION (FIELD AUDIT)</span>
        </div>
        <div className="hidden sm:flex items-center gap-2 text-xs font-mono text-[#C7E58A] bg-[#17241F]/80 px-3 py-1 rounded-full border border-[#34443A]">
          <span className="w-2 h-2 rounded-full bg-[#4EBA6F] animate-pulse" />
          <span>Audio-Visual Telemetry Synchronized</span>
        </div>
      </div>

      {/* Main Household Survey Interaction Panel (Positioned on the Right Side) */}
      <div className="max-w-[400px] ml-auto mr-0 sm:mr-4 my-auto pointer-events-auto w-full">
        <div className="terrain-panel rounded-2xl p-5 sm:p-6 border border-[#34443A] shadow-2xl relative overflow-hidden terrain-hud-border">
          {/* Header */}
          <div className="flex items-start justify-between border-b border-[#34443A] pb-4 mb-4">
            <div>
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#C7E58A]" />
                <h3 className="text-sm font-mono font-bold tracking-wider text-[#F3F0E7] uppercase">
                  Household Survey Instrument
                </h3>
              </div>
              <p className="text-xs text-[#A9B3A7] font-mono mt-1">
                Field Worker: Marcus Vance (FW-702)
              </p>
            </div>

            {/* Dynamic Status Pill */}
            {surveyStatus === 'completed' ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-[#4EBA6F]/20 text-[#4EBA6F] border border-[#4EBA6F]/50 shadow-sm animate-pulse">
                <ShieldCheck className="w-3.5 h-3.5" />
                VERIFIED & LOGGED
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-semibold bg-[#F59E0B]/20 text-[#F59E0B] border border-[#F59E0B]/40">
                <Clock className="w-3.5 h-3.5 animate-spin" />
                AUDIT IN PROGRESS
              </span>
            )}
          </div>

          {/* Respondent Metadata Box */}
          <div className="bg-[#17241F]/80 rounded-xl p-3.5 border border-[#34443A]/80 mb-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#496B4C]/30 border border-[#A8BF79]/40 flex items-center justify-center text-[#F3F0E7]">
                <Home className="w-5 h-5 text-[#C7E58A]" />
              </div>
              <div>
                <div className="text-xs font-semibold text-[#F3F0E7]">
                  Elena Rostov <span className="text-[#A8BF79] font-mono">(Resident 004)</span>
                </div>
                <div className="text-[11px] font-mono text-[#A9B3A7]">
                  Cottage 04, River Commons Way • Household Size: 4
                </div>
              </div>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#34443A]/60 text-[#F3F0E7]">
              Sector 7B
            </span>
          </div>

          {/* Interactive Question Items */}
          <div className="space-y-2.5">
            {surveyQuestions.map((q) => {
              const isCompleted = q.status === 'completed';
              const isInProgress = q.status === 'in_progress';

              return (
                <div
                  key={q.id}
                  onClick={() => !isCompleted && handleCompleteQuestion(q.id)}
                  className={`flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer ${
                    isCompleted
                      ? 'bg-[#4EBA6F]/10 border-[#4EBA6F]/40 text-[#F3F0E7]'
                      : isInProgress
                      ? 'bg-[#F59E0B]/10 border-[#F59E0B]/50 text-[#F3F0E7] shadow-sm'
                      : 'bg-[#17241F]/50 border-[#34443A] text-[#A9B3A7] hover:border-[#496B4C]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {isCompleted ? (
                      <CheckCircle2 className="w-4 h-4 text-[#4EBA6F] shrink-0" />
                    ) : isInProgress ? (
                      <CircleDashed className="w-4 h-4 text-[#F59E0B] animate-spin shrink-0" />
                    ) : (
                      <div className="w-4 h-4 rounded-full border border-[#A9B3A7]/40 shrink-0" />
                    )}
                    <div>
                      <div className="text-xs font-medium">{q.title}</div>
                      <div className="text-[10px] font-mono text-[#A9B3A7]">{q.category}</div>
                    </div>
                  </div>

                  <span
                    className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded ${
                      isCompleted
                        ? 'bg-[#4EBA6F]/20 text-[#4EBA6F]'
                        : isInProgress
                        ? 'bg-[#F59E0B]/20 text-[#F59E0B]'
                        : 'bg-[#34443A]/40 text-[#A9B3A7]'
                    }`}
                  >
                    {q.status}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Progress Bar & Actions */}
          <div className="mt-5 pt-4 border-t border-[#34443A]/80">
            <div className="flex items-center justify-between text-xs font-mono text-[#A9B3A7] mb-2">
              <span>Instrument Verification</span>
              <span className="text-[#C7E58A] font-bold">{surveyProgress}% Recorded</span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#17241F] overflow-hidden border border-[#34443A]">
              <div
                className="h-full bg-gradient-to-r from-[#4EBA6F] via-[#A8BF79] to-[#C7E58A] transition-all duration-500"
                style={{ width: `${surveyProgress}%` }}
              />
            </div>

            {/* Quick Interactive Controls */}
            <div className="mt-4 flex items-center justify-between gap-2">
              {surveyStatus !== 'completed' ? (
                <button
                  onClick={handleSimulateFullSurvey}
                  className="w-full py-2 px-3 rounded-xl bg-[#496B4C] hover:bg-[#496B4C]/80 text-[#F3F0E7] text-xs font-mono flex items-center justify-center gap-1.5 transition-colors border border-[#A8BF79]/40"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#C7E58A]" />
                  <span>Simulate Survey Completion</span>
                </button>
              ) : (
                <div className="w-full flex items-center justify-between gap-2">
                  <div className="text-[11px] font-mono text-[#4EBA6F] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Geotag & SHA-256 Signed</span>
                  </div>
                  <button
                    onClick={resetSimulation}
                    className="p-1.5 rounded-lg bg-[#17241F] hover:bg-[#34443A] text-[#A9B3A7] hover:text-[#F3F0E7] border border-[#34443A] transition-colors"
                    title="Reset simulation"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Audio-Visual Caption */}
      <div className="pb-8 flex items-center justify-between text-xs font-mono text-[#A7B5AB]">
        <span className="px-3 py-1 rounded-full bg-[#0C1311]/85 backdrop-blur-md border border-[#2C3E34]/60 shadow-lg">
          Conversational Kinematics: Active
        </span>
        <span className="px-3 py-1 rounded-full bg-[#0C1311]/85 backdrop-blur-md border border-[#2C3E34]/60 shadow-lg">
          Geofence Radius: 15m (Within Tolerance)
        </span>
      </div>
    </div>
  );
};
