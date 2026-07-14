import {
  applyMove,
  initialPieces,
  isCheckmate,
  moveWithCapture,
  normalizeSide,
  objectiveKind,
  otherSide,
  playerSideOf,
} from '../src/chess/pocketLevelEngine';
import type { PocketLevel, RuntimePiece } from '../src/chess/pocketLevelEngine';
import {
  getPocketLevelByIndex,
  pocketLevelCatalog,
} from '../src/levels/pocketLevels';

test('does not confuse exactamente with mate', () => {
  const checkOnlyLevel: PocketLevel = {
    board_size: { height: 3, width: 3 },
    difficulty: 'facil',
    initial_position: {
      black: [{ id: 'BK', piece: 'king', position: { x: 2, y: 2 } }],
      white: [
        { id: 'WK', piece: 'king', position: { x: 0, y: 0 } },
        { id: 'WR', piece: 'rook', position: { x: 1, y: 0 } },
      ],
    },
    level_id: 'synthetic_check_only',
    main_line: [
      {
        check: true,
        checkmate: false,
        from: { x: 1, y: 0 },
        piece: 'rook',
        piece_id: 'WR',
        side: 'white',
        to: { x: 2, y: 0 },
      },
    ],
    rules: {
      max_white_moves: 1,
      objective: 'Dar jaque en exactamente 1 movimiento.',
      side_to_move: 'white',
    },
    title: 'Jaque sintetico',
  };

  expect(objectiveKind(checkOnlyLevel)).toBe('check');
});

test('catalog solution lines are all real mates', () => {
  const invalidLevels: string[] = [];

  pocketLevelCatalog.forEach((catalogItem, levelIndex) => {
    const level = getPocketLevelByIndex(levelIndex);

    if (!level) {
      invalidLevels.push(`${catalogItem.level_id}: no se pudo cargar`);
      return;
    }

    const playerSide = playerSideOf(level);
    const defenderSide = otherSide(playerSide);
    let pieces = initialPieces(level);
    let piecesAfterLastPlayerMove: RuntimePiece[] | null = null;

    for (const move of level.main_line) {
      pieces = applyMove(pieces, moveWithCapture(move, pieces));

      if (normalizeSide(move.side) === playerSide) {
        piecesAfterLastPlayerMove = pieces;
      }
    }

    if (!piecesAfterLastPlayerMove) {
      invalidLevels.push(`${level.level_id}: no hay jugada del jugador`);
      return;
    }

    if (objectiveKind(level) !== 'checkmate') {
      invalidLevels.push(`${level.level_id}: sigue siendo jaque, no mate`);
      return;
    }

    if (!isCheckmate(level, piecesAfterLastPlayerMove, defenderSide)) {
      invalidLevels.push(`${level.level_id}: dice mate, pero no es mate`);
    }
  });

  expect(invalidLevels).toEqual([]);
});
