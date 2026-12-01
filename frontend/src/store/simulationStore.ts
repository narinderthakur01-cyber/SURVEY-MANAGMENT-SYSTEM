import { create } from 'zustand';

export interface SurveyQuestionState {
  id: string;
  title: string;
  category: string;
  status: 'pending' | 'in_progress' | 'completed';
}

export interface MarkerPoint {
  id: string;
  label: string;
  position: [number, number, number];
  status: 'completed' | 'in_progress' | 'pending';
  targetRespondent?: string;
  sector: string;
}

interface SimulationState {
  activeScene: number;
  scrollProgress: number;
  isReducedMotion: boolean;
  soundEnabled: boolean;
  surveyProgress: number; // 0 to 100
  surveyStatus: 'pending' | 'in_progress' | 'completed';
  surveyQuestions: SurveyQuestionState[];
  markers: MarkerPoint[];
  surveyorAction: 'idle' | 'walking' | 'surveying';
  
  // Actions
  setActiveScene: (scene: number) => void;
  setScrollProgress: (progress: number) => void;
  toggleReducedMotion: () => void;
  toggleSound: () => void;
  updateSurveyorAction: (action: 'idle' | 'walking' | 'surveying') => void;
  updateSurveyQuestion: (id: string, status: 'pending' | 'in_progress' | 'completed') => void;
  completeAllSurveyQuestions: () => void;
  resetSimulation: () => void;
}

const initialQuestions: SurveyQuestionState[] = [
  { id: 'q1', title: 'Household Demographics', category: 'Census Profile', status: 'completed' },
  { id: 'q2', title: 'Employment & Livelihood', category: 'Socioeconomic', status: 'completed' },
  { id: 'q3', title: 'Infrastructure & Clean Water Access', category: 'Municipal Audit', status: 'in_progress' },
  { id: 'q4', title: 'Community Services Feedback', category: 'Public Health', status: 'pending' },
];

const initialMarkers: MarkerPoint[] = [
  { id: 'loc-01', label: 'Sector 7A - River Orchard', position: [-6, 0.4, -4], status: 'completed', sector: 'Sector 7A' },
  { id: 'loc-02', label: 'Sector 7A - Mill Bridge', position: [-3, 0.4, -1], status: 'completed', sector: 'Sector 7A' },
  { id: 'loc-03', label: 'Sector 7B - North Cottage', position: [1, 0.4, -3], status: 'completed', sector: 'Sector 7B' },
  { id: 'loc-04', label: 'Sector 7B - Resident 004', position: [-0.6, 0.4, 1.25], status: 'in_progress', targetRespondent: 'Resident 004', sector: 'Sector 7B' },
  { id: 'loc-05', label: 'Sector 8A - Hillside Villa', position: [7, 0.8, -5], status: 'pending', sector: 'Sector 8A' },
  { id: 'loc-06', label: 'Sector 8B - Valley Farmstead', position: [-8, 0.5, 4], status: 'pending', sector: 'Sector 8B' },
  { id: 'loc-07', label: 'Sector 9A - South Crossing', position: [-1, 0.4, 6], status: 'pending', sector: 'Sector 9A' },
];

export const useSimulationStore = create<SimulationState>((set) => ({
  activeScene: 1,
  scrollProgress: 0,
  isReducedMotion: typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false,
  soundEnabled: false,
  surveyProgress: 65,
  surveyStatus: 'in_progress',
  surveyQuestions: initialQuestions,
  markers: initialMarkers,
  surveyorAction: 'idle',

  setActiveScene: (scene) => set({ activeScene: scene }),
  setScrollProgress: (progress) => set({ scrollProgress: progress }),
  toggleReducedMotion: () => set((state) => ({ isReducedMotion: !state.isReducedMotion })),
  toggleSound: () => set((state) => ({ soundEnabled: !state.soundEnabled })),
  updateSurveyorAction: (action) => set({ surveyorAction: action }),
  
  updateSurveyQuestion: (id, status) => set((state) => {
    const updated = state.surveyQuestions.map((q) => q.id === id ? { ...q, status } : q);
    const completedCount = updated.filter((q) => q.status === 'completed').length;
    const progress = Math.round((completedCount / updated.length) * 100);
    const surveyStatus = progress === 100 ? 'completed' : 'in_progress';
    
    // Also update loc-04 marker status if completed
    const updatedMarkers = state.markers.map((m) => {
      if (m.id === 'loc-04' && surveyStatus === 'completed') {
        return { ...m, status: 'completed' as const };
      }
      return m;
    });

    return {
      surveyQuestions: updated,
      surveyProgress: progress,
      surveyStatus,
      markers: updatedMarkers,
    };
  }),

  completeAllSurveyQuestions: () => set((state) => {
    const updated = state.surveyQuestions.map((q) => ({ ...q, status: 'completed' as const }));
    const updatedMarkers = state.markers.map((m) => {
      if (m.id === 'loc-04') {
        return { ...m, status: 'completed' as const };
      }
      return m;
    });
    return {
      surveyQuestions: updated,
      surveyProgress: 100,
      surveyStatus: 'completed',
      markers: updatedMarkers,
    };
  }),

  resetSimulation: () => set({
    activeScene: 1,
    scrollProgress: 0,
    surveyProgress: 65,
    surveyStatus: 'in_progress',
    surveyQuestions: initialQuestions,
    markers: initialMarkers,
    surveyorAction: 'idle',
  }),
}));
