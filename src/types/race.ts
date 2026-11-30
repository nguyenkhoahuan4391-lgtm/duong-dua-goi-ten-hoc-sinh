export interface Student {
  id: string;
  fullName: string;
}

export interface SecretConfig {
  enabled: boolean;
  selectedIds: string[];
}

export interface ClassRoom {
  id: string;
  name: string;
  students: Student[];
  calledIds: string[];
  secretConfig: SecretConfig;
  updatedAt: number;
}

export type RaceDuration = 10 | 20 | 30;
export type MusicMode = 'cheerful' | 'off' | 'custom';

export interface RaceSettings {
  callCount: number;
  duration: RaceDuration;
  musicMode: MusicMode;
}

export interface AppStateData {
  version: 1;
  activeClassId: string;
  presentationMode?: boolean;
  settings: RaceSettings;
  classes: ClassRoom[];
}

export interface RankedRacerSnapshot {
  id: string;
  fullName: string;
  shortName: string;
  progress: number;
  rank: number;
  isDangerZone: boolean;
  isSlipping: boolean;
}
