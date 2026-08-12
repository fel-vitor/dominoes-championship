import type { TablesInterface } from '@core/interfaces/champion';

export const PLAYERS_TABLE_DEFAULT_QUANT = 4;
export const PLAYERS_MAX = 48;
export const STAGES_MAX = 8;
export const INIT_STEP = 0;
export const MAX_CONCURRENT_UPLOADS = 30;

export const FIRST_PHASE_TABLES_QUANT = 12;
export const SECOND_PHASE_TABLES_QUANT = 9;
export const THIRD_PHASE_TABLES_QUANT = 7;
export const FOURTH_PHASE_TABLES_QUANT = 5;
export const FIFTH_PHASE_TABLES_QUANT = 4;
export const SIXTH_PHASE_TABLES_QUANT = 3;
export const SEVENTH_PHASE_TABLES_QUANT = 2;
export const EIGHTH_PHASE_TABLES_QUANT = 1;
export const NINTH_PHASE_TABLES_QUANT = 1;

const INITIAL_PHASE_ELIMINATED_PER_TABLE = 1;
const FINAL_PHASE_ELIMINATED_PER_TABLE = 2;

function getEliminatedPlayersQuant(data: TablesInterface): number {
  return data.tables.reduce(
    (total, table) =>
      total + table.filter((player) => player.status === 'ELIMINATED').length,
    0,
  );
}

function isPhaseValid(
  data: TablesInterface,
  expectedTablesQuant: number,
  eliminatedPerTable: number,
): boolean {
  const hasExpectedTablesQuant = data.tables.length === expectedTablesQuant;

  const expectedEliminatedQuant = expectedTablesQuant * eliminatedPerTable;

  const eliminatedPlayersQuant = getEliminatedPlayersQuant(data);

  return (
    hasExpectedTablesQuant && eliminatedPlayersQuant === expectedEliminatedQuant
  );
}

export function isFirstPhaseValid(data: TablesInterface): boolean {
  return isPhaseValid(
    data,
    FIRST_PHASE_TABLES_QUANT,
    INITIAL_PHASE_ELIMINATED_PER_TABLE,
  );
}

export function isSecondPhaseValid(data: TablesInterface): boolean {
  return isPhaseValid(
    data,
    SECOND_PHASE_TABLES_QUANT,
    INITIAL_PHASE_ELIMINATED_PER_TABLE,
  );
}

export function isThirdPhaseValid(data: TablesInterface): boolean {
  return isPhaseValid(
    data,
    THIRD_PHASE_TABLES_QUANT,
    INITIAL_PHASE_ELIMINATED_PER_TABLE,
  );
}

export function isFourthPhaseValid(data: TablesInterface): boolean {
  return isPhaseValid(
    data,
    FOURTH_PHASE_TABLES_QUANT,
    INITIAL_PHASE_ELIMINATED_PER_TABLE,
  );
}

export function isFifthPhaseValid(data: TablesInterface): boolean {
  return isPhaseValid(
    data,
    FIFTH_PHASE_TABLES_QUANT,
    INITIAL_PHASE_ELIMINATED_PER_TABLE,
  );
}

export function isSixthPhaseValid(data: TablesInterface): boolean {
  return isPhaseValid(
    data,
    SIXTH_PHASE_TABLES_QUANT,
    INITIAL_PHASE_ELIMINATED_PER_TABLE,
  );
}

export function isSeventhPhaseValid(data: TablesInterface): boolean {
  return isPhaseValid(
    data,
    SEVENTH_PHASE_TABLES_QUANT,
    FINAL_PHASE_ELIMINATED_PER_TABLE,
  );
}

export function isEighthPhaseValid(data: TablesInterface): boolean {
  return isPhaseValid(
    data,
    EIGHTH_PHASE_TABLES_QUANT,
    FINAL_PHASE_ELIMINATED_PER_TABLE,
  );
}

export function isNinthPhaseValid(data: TablesInterface): boolean {
  return isPhaseValid(
    data,
    NINTH_PHASE_TABLES_QUANT,
    INITIAL_PHASE_ELIMINATED_PER_TABLE,
  );
}
