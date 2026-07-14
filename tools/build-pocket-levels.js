#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const levelsDir = path.join(root, 'niveles');
const outputFile = path.join(root, 'src', 'levels', 'generatedPocketLevels.ts');
const outputRelativeDir = path.relative(path.dirname(outputFile), levelsDir);

function keepMove(move) {
  return {
    capture: move.capture ?? null,
    check: Boolean(move.check),
    checkmate: Boolean(move.checkmate),
    description: move.description ?? undefined,
    forced_mate_distance: move.forced_mate_distance ?? undefined,
    from: move.from,
    generated_at: move.generated_at ?? undefined,
    hint: move.hint ?? undefined,
    mode: move.mode ?? undefined,
    notation: move.notation ?? undefined,
    player_move: move.player_move ?? move.white_move ?? undefined,
    player_still_forces_mate: move.player_still_forces_mate ?? undefined,
    piece: move.piece ?? null,
    piece_id: move.piece_id,
    position_key: move.position_key ?? undefined,
    promote_to: move.promote_to ?? undefined,
    reason: move.reason ?? undefined,
    rook_from: move.rook_from ?? undefined,
    rook_id: move.rook_id ?? undefined,
    rook_to: move.rook_to ?? undefined,
    score: move.score ?? undefined,
    searched_legal_responses: move.searched_legal_responses ?? undefined,
    side: move.side,
    special: move.special ?? undefined,
    threats_after_move: move.threats_after_move ?? undefined,
    to: move.to,
    white_move: move.white_move ?? undefined,
  };
}

function keepPositionPiece(piece) {
  return {
    id: piece.id,
    name: piece.name,
    piece: piece.piece,
    position: piece.position,
    symbol: piece.symbol,
  };
}

function sanitizeLevel(level) {
  return {
    level_id: level.level_id,
    title: level.title,
    difficulty: level.difficulty,
    board_size: level.board_size,
    coordinate_system: level.coordinate_system
      ? {
          orientation: level.coordinate_system.orientation,
          x_values: level.coordinate_system.x_values,
          y_values: level.coordinate_system.y_values,
        }
      : undefined,
    rules: {
      max_black_moves: level.rules?.max_black_moves,
      max_player_moves: level.rules?.max_player_moves,
      max_white_moves: level.rules?.max_white_moves,
      objective: level.rules?.objective,
      castling: level.rules?.castling,
      promotion: level.rules?.promotion,
      side_to_move: level.rules?.side_to_move ?? 'white',
    },
    initial_position: {
      white: (level.initial_position?.white ?? []).map(keepPositionPiece),
      black: (level.initial_position?.black ?? []).map(keepPositionPiece),
    },
    ai_generated_responses: (level.ai_generated_responses ?? []).map(keepMove),
    main_line: (level.main_line ?? []).map(keepMove),
    winning_moves_only: (level.winning_moves_only ?? []).map(keepMove),
    hint_route: (level.hint_route ?? []).map(keepMove),
  };
}

function catalogOrder(level, fallbackIndex) {
  const metadata = level.export_metadata ?? {};
  const order = Number(metadata.catalog_order ?? level.catalog_order);
  return Number.isFinite(order) ? order : 100000 + fallbackIndex;
}

function readLevels() {
  if (!fs.existsSync(levelsDir)) {
    return [];
  }

  return fs
    .readdirSync(levelsDir)
    .filter(file => file.endsWith('.json'))
    .sort()
    .map(file => {
      const fullPath = path.join(levelsDir, file);
      const raw = fs.readFileSync(fullPath, 'utf8');
      return {
        file,
        level: JSON.parse(raw),
      };
    })
    .sort((first, second) => {
      const firstOrder = catalogOrder(first.level, 0);
      const secondOrder = catalogOrder(second.level, 0);

      if (firstOrder !== secondOrder) {
        return firstOrder - secondOrder;
      }

      return first.file.localeCompare(second.file);
    })
    .map(item => ({
      file: item.file,
      level: sanitizeLevel(item.level),
    }))
    .filter(
      item =>
        item.level.level_id &&
        item.level.board_size &&
        item.level.initial_position,
    );
}

const levels = readLevels();
const entries = levels
  .map(({ file, level }) => {
    const requirePath = path
      .join(outputRelativeDir, file)
      .split(path.sep)
      .join(path.posix.sep);

    return `  {
    difficulty: ${JSON.stringify(level.difficulty)},
    level_id: ${JSON.stringify(level.level_id)},
    title: ${JSON.stringify(level.title)},
    load: () => require(${JSON.stringify(requirePath)}) as PocketLevel,
  },`;
  })
  .join('\n');
const source = `import type { PocketLevel } from '../chess/pocketLevelEngine';

export type PocketLevelCatalogItem = {
  difficulty: string;
  level_id: string;
  title: string;
};

type PocketLevelEntry = PocketLevelCatalogItem & {
  load: () => PocketLevel;
};

const generatedPocketLevelEntries: PocketLevelEntry[] = [
${entries}
];

const generatedPocketLevelById = new Map<string, PocketLevelEntry>(
  generatedPocketLevelEntries.map(entry => [entry.level_id, entry]),
);

export const generatedPocketLevelCatalog: PocketLevelCatalogItem[] =
  generatedPocketLevelEntries.map(({ difficulty, level_id, title }) => ({
    difficulty,
    level_id,
    title,
  }));

export function getGeneratedPocketLevelByIndex(
  index: number,
): PocketLevel | undefined {
  return generatedPocketLevelEntries[index]?.load();
}

export function getGeneratedPocketLevelById(
  levelId: string,
): PocketLevel | undefined {
  return generatedPocketLevelById.get(levelId)?.load();
}

export function hasGeneratedPocketLevel(levelId: string): boolean {
  return generatedPocketLevelById.has(levelId);
}
`;

fs.mkdirSync(path.dirname(outputFile), { recursive: true });
fs.writeFileSync(outputFile, `${source}\n`, 'utf8');
console.log(
  `Generated ${levels.length} pocket level loader(s) -> ${path.relative(
    root,
    outputFile,
  )}`,
);
