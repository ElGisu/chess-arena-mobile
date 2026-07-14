export type LevelSide = 'black' | 'white';

export type LevelPieceName =
  | 'bishop'
  | 'king'
  | 'knight'
  | 'pawn'
  | 'queen'
  | 'rook';

export type LevelPoint = {
  x: number;
  y: number;
};

export type LevelPieceInput = {
  id: string;
  name?: string;
  piece: LevelPieceName;
  position: LevelPoint;
  symbol?: string;
};

export type LevelMove = {
  capture?: null | string;
  check?: boolean;
  checkmate?: boolean;
  description?: string;
  forced_mate_distance?: null | number;
  from: LevelPoint;
  generated_at?: string;
  hint?: string;
  mode?: string;
  notation?: string;
  player_move?: number;
  player_still_forces_mate?: boolean;
  piece?: LevelPieceName | null;
  piece_id: string;
  position_key?: string;
  promote_to?: LevelPieceName;
  reason?: string;
  rook_from?: LevelPoint;
  rook_id?: string;
  rook_to?: LevelPoint;
  score?: number;
  searched_legal_responses?: number;
  side?: LevelSide | string;
  special?: 'castle' | 'promotion' | string;
  threats_after_move?: Record<string, unknown>;
  to: LevelPoint;
  white_move?: number;
};

export type PocketLevel = {
  ai_generated_responses?: LevelMove[];
  board_size: {
    height: number;
    width: number;
  };
  coordinate_system?: {
    orientation?: string;
    x_values?: number[];
    y_values?: number[];
  };
  difficulty: string;
  hint_route?: LevelMove[];
  initial_position: {
    black: LevelPieceInput[];
    white: LevelPieceInput[];
  };
  level_id: string;
  main_line: LevelMove[];
  rules: {
    max_black_moves?: number;
    max_player_moves?: number;
    max_white_moves?: number;
    objective?: string;
    castling?: boolean;
    promotion?: boolean;
    side_to_move?: LevelSide | string;
  };
  title: string;
  winning_moves_only?: LevelMove[];
  wrong_first_move_punishments?: {
    black_punishment: LevelMove;
    example_player_move: LevelMove;
  }[];
};

export type RuntimePiece = {
  id: string;
  name?: string;
  piece: LevelPieceName;
  side: LevelSide;
  symbol: string;
  x: number;
  y: number;
};

export type EnemyResponse = {
  move: LevelMove;
  score: number;
  source: 'engine' | 'generated' | 'scripted';
};

const maxSearchPlayerBranches = 28;
const maxSearchDefenderBranches = 36;

const pieceSymbols: Record<LevelSide, Record<LevelPieceName, string>> = {
  black: {
    bishop: '♝',
    king: '♚',
    knight: '♞',
    pawn: '♟',
    queen: '♛',
    rook: '♜',
  },
  white: {
    bishop: '♗',
    king: '♔',
    knight: '♘',
    pawn: '♙',
    queen: '♕',
    rook: '♖',
  },
};

const pieceValue: Record<LevelPieceName, number> = {
  bishop: 330,
  king: 0,
  knight: 320,
  pawn: 100,
  queen: 900,
  rook: 500,
};

export function normalizeSide(side?: string): LevelSide {
  return side === 'black' || side === 'negras' ? 'black' : 'white';
}

export function otherSide(side: LevelSide): LevelSide {
  return side === 'white' ? 'black' : 'white';
}

export function playerSideOf(level: PocketLevel): LevelSide {
  return normalizeSide(level.rules?.side_to_move);
}

export function playerMoveLimit(level: PocketLevel): number {
  const playerSide = playerSideOf(level);
  return Number(
    level.rules?.max_player_moves ??
      (playerSide === 'white'
        ? level.rules?.max_white_moves
        : level.rules?.max_black_moves) ??
      1,
  );
}

export function initialPieces(level: PocketLevel): RuntimePiece[] {
  const pieces: RuntimePiece[] = [];

  for (const side of ['white', 'black'] as const) {
    for (const item of level.initial_position?.[side] ?? []) {
      pieces.push({
        id: item.id,
        name: item.name,
        piece: item.piece,
        side,
        symbol: item.symbol ?? pieceSymbols[side][item.piece],
        x: item.position.x,
        y: item.position.y,
      });
    }
  }

  return pieces;
}

export function pieceAt(
  pieces: RuntimePiece[],
  x: number,
  y: number,
): RuntimePiece | undefined {
  return pieces.find(piece => piece.x === x && piece.y === y);
}

export function inBoard(level: PocketLevel, x: number, y: number): boolean {
  return (
    x >= 0 &&
    y >= 0 &&
    x < Number(level.board_size.width) &&
    y < Number(level.board_size.height)
  );
}

function pathClear(
  piece: RuntimePiece,
  to: LevelPoint,
  pieces: RuntimePiece[],
): boolean {
  const dx = Math.sign(to.x - piece.x);
  const dy = Math.sign(to.y - piece.y);
  let x = piece.x + dx;
  let y = piece.y + dy;

  while (x !== to.x || y !== to.y) {
    if (pieceAt(pieces, x, y)) {
      return false;
    }

    x += dx;
    y += dy;
  }

  return true;
}

export function attacks(
  piece: RuntimePiece,
  to: LevelPoint,
  pieces: RuntimePiece[],
): boolean {
  if (piece.x === to.x && piece.y === to.y) {
    return false;
  }

  const dx = Math.abs(to.x - piece.x);
  const dy = Math.abs(to.y - piece.y);

  if (piece.piece === 'king') {
    return dx <= 1 && dy <= 1;
  }

  if (piece.piece === 'queen') {
    return (dx === dy || dx === 0 || dy === 0) && pathClear(piece, to, pieces);
  }

  if (piece.piece === 'rook') {
    return (dx === 0 || dy === 0) && pathClear(piece, to, pieces);
  }

  if (piece.piece === 'bishop') {
    return dx === dy && pathClear(piece, to, pieces);
  }

  if (piece.piece === 'knight') {
    return (dx === 1 && dy === 2) || (dx === 2 && dy === 1);
  }

  if (piece.piece === 'pawn') {
    const direction = piece.side === 'white' ? 1 : -1;
    return to.y === piece.y + direction && dx === 1;
  }

  return false;
}

function canMoveRaw(
  level: PocketLevel,
  piece: RuntimePiece,
  to: LevelPoint,
  pieces: RuntimePiece[],
): boolean {
  if (!inBoard(level, to.x, to.y)) {
    return false;
  }

  const target = pieceAt(pieces, to.x, to.y);

  if (target?.side === piece.side || target?.piece === 'king') {
    return false;
  }

  if (piece.piece === 'pawn') {
    const direction = piece.side === 'white' ? 1 : -1;

    if (to.x === piece.x && to.y === piece.y + direction) {
      return !target;
    }

    return attacks(piece, to, pieces) && Boolean(target);
  }

  return attacks(piece, to, pieces);
}

function isPromotionSquare(level: PocketLevel, piece: RuntimePiece, y: number) {
  if (piece.piece !== 'pawn' || level.rules?.promotion === false) {
    return false;
  }

  return piece.side === 'white' ? y === level.board_size.height - 1 : y === 0;
}

export function applyMove(
  pieces: RuntimePiece[],
  move: LevelMove,
): RuntimePiece[] {
  const moving = pieces.find(piece => piece.id === move.piece_id);

  if (!moving) {
    return pieces;
  }

  const promotedPiece = move.promote_to ?? moving.piece;

  return pieces
    .filter(
      piece =>
        piece.id === moving.id ||
        piece.x !== move.to.x ||
        piece.y !== move.to.y,
    )
    .map(piece => {
      if (piece.id === moving.id) {
        return {
          ...piece,
          piece: promotedPiece,
          symbol: pieceSymbols[piece.side][promotedPiece],
          x: move.to.x,
          y: move.to.y,
        };
      }

      if (move.special === 'castle' && piece.id === move.rook_id && move.rook_to) {
        return {
          ...piece,
          x: move.rook_to.x,
          y: move.rook_to.y,
        };
      }

      return piece;
    });
}

export function isInCheck(
  level: PocketLevel,
  pieces: RuntimePiece[],
  side: LevelSide,
): boolean {
  const king = pieces.find(piece => piece.side === side && piece.piece === 'king');

  if (!king) {
    return false;
  }

  return pieces.some(
    piece =>
      piece.side !== side && attacks(piece, { x: king.x, y: king.y }, pieces),
  );
}

function castleMovesForKing(
  level: PocketLevel,
  king: RuntimePiece,
  pieces: RuntimePiece[],
): LevelMove[] {
  if (king.piece !== 'king' || !level.rules?.castling || isInCheck(level, pieces, king.side)) {
    return [];
  }

  return pieces
    .filter(piece => piece.side === king.side && piece.piece === 'rook' && piece.y === king.y)
    .flatMap(rook => {
      const direction = Math.sign(rook.x - king.x);
      const kingTo = { x: king.x + direction * 2, y: king.y };
      const rookTo = { x: king.x + direction, y: king.y };

      if (!direction || !inBoard(level, kingTo.x, kingTo.y)) {
        return [];
      }

      if (pieceAt(pieces, kingTo.x, kingTo.y) || pieceAt(pieces, rookTo.x, rookTo.y)) {
        return [];
      }

      for (let x = king.x + direction; x !== rook.x; x += direction) {
        if (pieceAt(pieces, x, king.y)) {
          return [];
        }
      }

      const oneStep: LevelMove = {
        from: { x: king.x, y: king.y },
        piece: king.piece,
        piece_id: king.id,
        side: king.side,
        to: rookTo,
      };
      const castleMove: LevelMove = {
        from: { x: king.x, y: king.y },
        piece: king.piece,
        piece_id: king.id,
        rook_from: { x: rook.x, y: rook.y },
        rook_id: rook.id,
        rook_to: rookTo,
        side: king.side,
        special: 'castle',
        to: kingTo,
      };

      if (
        isInCheck(level, applyMove(pieces, oneStep), king.side) ||
        isInCheck(level, applyMove(pieces, castleMove), king.side)
      ) {
        return [];
      }

      return [castleMove];
    });
}

export function legalMovesForPiece(
  level: PocketLevel,
  piece: RuntimePiece,
  pieces: RuntimePiece[],
): LevelMove[] {
  const moves: LevelMove[] = [];

  for (let y = 0; y < level.board_size.height; y += 1) {
    for (let x = 0; x < level.board_size.width; x += 1) {
      const move: LevelMove = {
        from: { x: piece.x, y: piece.y },
        piece: piece.piece,
        piece_id: piece.id,
        promote_to: isPromotionSquare(level, piece, y) ? 'queen' : undefined,
        side: piece.side,
        special: isPromotionSquare(level, piece, y) ? 'promotion' : undefined,
        to: { x, y },
      };

      if (!canMoveRaw(level, piece, move.to, pieces)) {
        continue;
      }

      if (isInCheck(level, applyMove(pieces, move), piece.side)) {
        continue;
      }

      moves.push(move);
    }
  }

  return piece.piece === 'king' ? [...moves, ...castleMovesForKing(level, piece, pieces)] : moves;
}

export function legalMovesForSide(
  level: PocketLevel,
  pieces: RuntimePiece[],
  side: LevelSide,
): LevelMove[] {
  return pieces
    .filter(piece => piece.side === side)
    .flatMap(piece => legalMovesForPiece(level, piece, pieces));
}

export function isCheckmate(
  level: PocketLevel,
  pieces: RuntimePiece[],
  side: LevelSide,
): boolean {
  return isInCheck(level, pieces, side) && legalMovesForSide(level, pieces, side).length === 0;
}

export function sameMove(first?: LevelMove | null, second?: LevelMove | null) {
  return Boolean(
    first &&
      second &&
      first.from?.x === second.from?.x &&
      first.from?.y === second.from?.y &&
      first.to?.x === second.to?.x &&
      first.to?.y === second.to?.y,
  );
}

export function sameFullMove(
  first?: LevelMove | null,
  second?: LevelMove | null,
) {
  return Boolean(first?.piece_id === second?.piece_id && sameMove(first, second));
}

export function positionKey(pieces: RuntimePiece[]): string {
  return pieces
    .map(piece => `${piece.id}:${piece.side}:${piece.piece}@${piece.x},${piece.y}`)
    .sort()
    .join('|');
}

export function moveWithCapture(
  move: LevelMove,
  piecesBefore: RuntimePiece[],
): LevelMove {
  const moving = piecesBefore.find(piece => piece.id === move.piece_id);
  const target = pieceAt(piecesBefore, move.to.x, move.to.y);

  return {
    capture: target?.side !== moving?.side ? target?.id ?? null : null,
    from: { ...move.from },
    piece: moving?.piece ?? move.piece ?? null,
    piece_id: move.piece_id,
    promote_to: move.promote_to,
    rook_from: move.rook_from,
    rook_id: move.rook_id,
    rook_to: move.rook_to,
    side: moving?.side ?? move.side,
    special: move.special,
    to: { ...move.to },
  };
}

export function expectedPlayerMove(
  level: PocketLevel,
  moveNumber: number,
): LevelMove | null {
  const playerSide = playerSideOf(level);
  const hintedRoute =
    level.hint_route?.filter(move => normalizeSide(move.side) === playerSide) ??
    [];

  return (
    hintedRoute[moveNumber - 1] ??
    level.main_line.filter(move => normalizeSide(move.side) === playerSide)[
      moveNumber - 1
    ] ??
    null
  );
}

export function expectedScriptedEnemyMove(
  level: PocketLevel,
  plyIndex: number,
): LevelMove | null {
  const move = level.main_line[plyIndex] ?? null;
  const playerSide = playerSideOf(level);

  if (!move || normalizeSide(move.side) === playerSide) {
    return null;
  }

  return move;
}

export function objectiveKind(level: PocketLevel): 'check' | 'checkmate' {
  const finalPlayerMove = [...level.main_line]
    .reverse()
    .find(move => normalizeSide(move.side) === playerSideOf(level));

  if (finalPlayerMove?.checkmate) {
    return 'checkmate';
  }

  const objective =
    level.rules?.objective
      ?.normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase() ?? '';
  return /(^|[^a-z])(?:jaque\s+mate|checkmate|mate)(?=$|[^a-z])/.test(
    objective,
  )
    ? 'checkmate'
    : 'check';
}

function countThreats(
  level: PocketLevel,
  pieces: RuntimePiece[],
  side: LevelSide,
  mateOnly: boolean,
): number {
  return legalMovesForSide(level, pieces, side).filter(move => {
    const after = applyMove(pieces, move);
    const enemy = otherSide(side);
    return mateOnly ? isCheckmate(level, after, enemy) : isInCheck(level, after, enemy);
  }).length;
}

function materialBalance(pieces: RuntimePiece[], side: LevelSide): number {
  return pieces.reduce((total, piece) => {
    const value = pieceValue[piece.piece] ?? 0;
    return total + (piece.side === side ? value : -value);
  }, 0);
}

function moveSortValue(
  level: PocketLevel,
  pieces: RuntimePiece[],
  move: LevelMove,
  attackingSide: LevelSide,
): number {
  const target = pieceAt(pieces, move.to.x, move.to.y);
  const after = applyMove(pieces, move);
  const moving = pieces.find(piece => piece.id === move.piece_id);

  return (
    Number(isCheckmate(level, after, otherSide(attackingSide))) * 1000000 +
    Number(isInCheck(level, after, otherSide(attackingSide))) * 100000 +
    (target?.side === otherSide(attackingSide) ? pieceValue[target.piece] ?? 0 : 0) *
      100 +
    (moving ? pieceValue[moving.piece] : 0)
  );
}

function forcedMateDistance(
  level: PocketLevel,
  pieces: RuntimePiece[],
  playerSide: LevelSide,
  playerMovesLeft: number,
  cache = new Map<string, number>(),
): number {
  const defenderSide = otherSide(playerSide);

  if (isCheckmate(level, pieces, defenderSide)) {
    return 0;
  }

  if (playerMovesLeft <= 0) {
    return Infinity;
  }

  const key = `${playerSide}:${playerMovesLeft}:${positionKey(pieces)}`;

  if (cache.has(key)) {
    return cache.get(key) ?? Infinity;
  }

  let bestDistance = Infinity;
  const playerMoves = legalMovesForSide(level, pieces, playerSide).sort(
    (first, second) =>
      moveSortValue(level, pieces, second, playerSide) -
      moveSortValue(level, pieces, first, playerSide),
  ).slice(0, maxSearchPlayerBranches);

  for (const playerMove of playerMoves) {
    const afterPlayer = applyMove(pieces, playerMove);

    if (isCheckmate(level, afterPlayer, defenderSide)) {
      bestDistance = Math.min(bestDistance, 1);
      continue;
    }

    if (playerMovesLeft <= 1) {
      continue;
    }

    const defenderMoves = legalMovesForSide(level, afterPlayer, defenderSide)
      .sort(
        (first, second) =>
          moveSortValue(level, afterPlayer, second, defenderSide) -
          moveSortValue(level, afterPlayer, first, defenderSide),
      )
      .slice(0, maxSearchDefenderBranches);

    if (!defenderMoves.length) {
      continue;
    }

    const distances = defenderMoves.map(defenderMove =>
      forcedMateDistance(
        level,
        applyMove(afterPlayer, defenderMove),
        playerSide,
        playerMovesLeft - 1,
        cache,
      ),
    );

    if (distances.every(Number.isFinite)) {
      bestDistance = Math.min(bestDistance, 1 + Math.max(...distances));
    }
  }

  cache.set(key, bestDistance);
  return bestDistance;
}

function scoreEnemyMove(
  level: PocketLevel,
  pieces: RuntimePiece[],
  move: LevelMove,
  playerSide: LevelSide,
  playerMovesLeft: number,
): number {
  const defenderSide = otherSide(playerSide);
  const target = pieceAt(pieces, move.to.x, move.to.y);
  const after = applyMove(pieces, move);
  const mateDistance = forcedMateDistance(level, after, playerSide, playerMovesLeft);
  const playerStillForcesMate = Number.isFinite(mateDistance);

  return (
    (playerStillForcesMate ? -1000000 + mateDistance * 80000 : 1000000) +
    (target?.side === playerSide ? pieceValue[target.piece] ?? 0 : 0) * 35 -
    countThreats(level, after, playerSide, true) * 45000 -
    countThreats(level, after, playerSide, false) * 4000 +
    countThreats(level, after, defenderSide, false) * 900 +
    materialBalance(after, defenderSide) * 2
  );
}

export function findGeneratedEnemyResponse(
  level: PocketLevel,
  pieces: RuntimePiece[],
): EnemyResponse | null {
  const key = positionKey(pieces);
  const generated = level.ai_generated_responses?.find(
    response => response.position_key === key,
  );

  if (!generated) {
    return null;
  }

  const piece = pieces.find(item => item.id === generated.piece_id);

  if (
    !piece ||
    !legalMovesForPiece(level, piece, pieces).some(move => sameMove(move, generated))
  ) {
    return null;
  }

  return {
    move: generated,
    score: 0,
    source: 'generated',
  };
}

export function chooseEnemyResponse(
  level: PocketLevel,
  pieces: RuntimePiece[],
  playerMovesLeft: number,
): EnemyResponse | null {
  const generated = findGeneratedEnemyResponse(level, pieces);

  if (generated) {
    return generated;
  }

  const playerSide = playerSideOf(level);
  const defenderSide = otherSide(playerSide);
  const moves = legalMovesForSide(level, pieces, defenderSide);

  if (!moves.length) {
    return null;
  }

  const [best] = moves
    .map(move => ({
      move: moveWithCapture(move, pieces),
      score: scoreEnemyMove(level, pieces, move, playerSide, playerMovesLeft),
      source: 'engine' as const,
    }))
    .sort((first, second) => second.score - first.score);

  return best ?? null;
}
