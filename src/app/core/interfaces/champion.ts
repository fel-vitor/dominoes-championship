import { FileInterface } from './file';
import type { UserInterface } from './user';

export interface ChampionInterface {
  uuid: string;
  title: string;
  description?: string;
  tournamentPhase: TournamentPhaseDto;
  players: PlayerInterface[];
  stages: StagesInterface;
  stage: number;
  sponsors?: FileInterface[];
}

export type PlayerInterface = UserInterface & {
  uuid: string;
  status: 'ELIMINATED' | 'IN_PROGRESS' | 'CLASSIFIED';
};

export type TournamentPhaseDto =
  | 'FIRST_PHASE'
  | 'SECOND_PHASE'
  | 'THIRD_PHASE'
  | 'FOURTH_PHASE'
  | 'FIFTH_PHASE'
  | 'SIXTH_PHASE'
  | 'SEVENTH_PHASE'
  | 'EIGHTH_PHASE'
  | 'NINTH_PHASE';

export interface StagesInterface {
  firstPhase: TablesInterface;
  secondPhase: TablesInterface;
  thirdPhase: TablesInterface;
  fourthPhase: TablesInterface;
  fifthPhase: TablesInterface;
  sixthPhase: TablesInterface;
  seventhPhase: TablesInterface;
  eighthPhase: TablesInterface;
  ninthPhase: TablesInterface;
}

export type TablesInterface = {
  tables: Array<PlayerInterface[]>;
  status: TablesStatusInterface;
  skipStepClassified?: PlayerInterface[];
};

export type TablesStatusInterface = 'START' | 'IN_PROGRESS' | 'FINALIZED';
