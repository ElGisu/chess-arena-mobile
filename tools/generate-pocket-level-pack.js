#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const {
  mostSimilarPreparedLevel,
  prepareLevelForSimilarity,
} = require('./level-diversity');

const root = path.resolve(__dirname, '..');
const levelsDir = path.resolve(root, process.env.LEVELS_OUTPUT_DIR ?? 'niveles');
const diversityBaseDir = path.resolve(
  root,
  process.env.DIVERSITY_BASE_DIR ?? 'niveles',
);
const starterLevelsFile = path.join(root, 'src', 'levels', 'pocketLevels.ts');

const pieceValue = {
  bishop: 330,
  king: 0,
  knight: 320,
  pawn: 100,
  queen: 900,
  rook: 500,
};

const pieceNames = {
  black: {
    bishop: 'Alfil negro',
    king: 'Rey negro',
    knight: 'Caballo negro',
    pawn: 'Peon negro',
    queen: 'Dama negra',
    rook: 'Torre negra',
  },
  white: {
    bishop: 'Alfil blanco',
    king: 'Rey blanco',
    knight: 'Caballo blanco',
    pawn: 'Peon blanco',
    queen: 'Dama blanca',
    rook: 'Torre blanca',
  },
};

const pieceLetter = {
  bishop: 'B',
  king: 'K',
  knight: 'N',
  pawn: 'P',
  queen: 'Q',
  rook: 'R',
};

const titles = {
  facil: [
    'Columna abierta',
    'Rincon sin aire',
    'Salto claro',
    'Dama al candado',
    'Torre de cierre',
  ],
  medio: [
    'Puerta falsa',
    'Red corta',
    'Segundo golpe',
    'Camino estrecho',
    'Corte de escape',
  ],
  dificil: [
    'Red de paciencia',
    'Esquina venenosa',
    'Defensa rota',
    'Puente oculto',
    'Caceria lateral',
    'Linea fria',
    'Anillo cerrado',
    'Sombra en quinta',
    'Candado doble',
    'Ruta invisible',
    'Pieza clavada',
    'Centro incomodo',
    'Borde sin regreso',
    'Ultima casilla',
    'Trampa limpia',
    'Muro activo',
    'Ataque callado',
    'Doble amenaza',
    'Escape contado',
    'Mate con calma',
  ],
};

function mulberry32(seed) {
  return function random() {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function choice(random, items) {
  return items[Math.floor(random() * items.length)];
}

function shuffle(random, items) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

function otherSide(side) {
  return side === 'white' ? 'black' : 'white';
}

function pointKey(point) {
  return `${point.x},${point.y}`;
}

function inBoard(level, x, y) {
  return x >= 0 && y >= 0 && x < level.board_size.width && y < level.board_size.height;
}

function pieceAt(pieces, x, y) {
  return pieces.find(piece => piece.x === x && piece.y === y);
}

function pathClear(piece, to, pieces) {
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

function attacks(piece, to, pieces) {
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

function canMoveRaw(level, piece, to, pieces) {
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

function isPromotionSquare(level, piece, y) {
  if (piece.piece !== 'pawn' || level.rules?.promotion === false) {
    return false;
  }

  return piece.side === 'white' ? y === level.board_size.height - 1 : y === 0;
}

function applyMove(pieces, move) {
  const moving = pieces.find(piece => piece.id === move.piece_id);

  if (!moving) {
    return pieces;
  }

  const promotedPiece = move.promote_to ?? moving.piece;

  return pieces
    .filter(piece => piece.id === moving.id || piece.x !== move.to.x || piece.y !== move.to.y)
    .map(piece => {
      if (piece.id === moving.id) {
        return { ...piece, piece: promotedPiece, x: move.to.x, y: move.to.y };
      }

      if (move.special === 'castle' && piece.id === move.rook_id && move.rook_to) {
        return { ...piece, x: move.rook_to.x, y: move.rook_to.y };
      }

      return piece;
    });
}

function isInCheck(level, pieces, side) {
  const king = pieces.find(piece => piece.side === side && piece.piece === 'king');

  if (!king) {
    return false;
  }

  return pieces.some(piece => piece.side !== side && attacks(piece, { x: king.x, y: king.y }, pieces));
}

function castleMovesForKing(level, king, pieces) {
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

      const oneStep = {
        from: { x: king.x, y: king.y },
        piece: king.piece,
        piece_id: king.id,
        side: king.side,
        to: rookTo,
      };
      const castleMove = {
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

function legalMovesForPiece(level, piece, pieces) {
  const moves = [];

  for (let y = 0; y < level.board_size.height; y += 1) {
    for (let x = 0; x < level.board_size.width; x += 1) {
      const move = {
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

function legalMovesForSide(level, pieces, side) {
  return pieces
    .filter(piece => piece.side === side)
    .flatMap(piece => legalMovesForPiece(level, piece, pieces));
}

function isCheckmate(level, pieces, side) {
  return isInCheck(level, pieces, side) && legalMovesForSide(level, pieces, side).length === 0;
}

function positionKey(pieces) {
  return pieces
    .map(piece => `${piece.id}:${piece.side}:${piece.piece}@${piece.x},${piece.y}`)
    .sort()
    .join('|');
}

function parsePositionKey(key) {
  if (!key) {
    return [];
  }

  return key.split('|').map(item => {
    const match = item.match(/^([^:]+):(white|black):([a-z]+)@(-?\d+),(-?\d+)$/);

    if (!match) {
      throw new Error(`position_key invalido: ${key}`);
    }

    return {
      id: match[1],
      piece: match[3],
      side: match[2],
      x: Number(match[4]),
      y: Number(match[5]),
    };
  });
}

function sameMove(first, second) {
  return Boolean(
    first &&
      second &&
      first.from?.x === second.from?.x &&
      first.from?.y === second.from?.y &&
      first.to?.x === second.to?.x &&
      first.to?.y === second.to?.y,
  );
}

function sameFullMove(first, second) {
  return Boolean(first?.piece_id === second?.piece_id && sameMove(first, second));
}

function moveWithCapture(move, piecesBefore, extra = {}) {
  const moving = piecesBefore.find(piece => piece.id === move.piece_id);
  const target = pieceAt(piecesBefore, move.to.x, move.to.y);
  const after = applyMove(piecesBefore, move);
  const defenderSide = moving ? otherSide(moving.side) : null;

  return {
    capture: target?.side !== moving?.side ? target?.id ?? null : null,
    check: defenderSide ? isInCheck(extra.level, after, defenderSide) : false,
    checkmate: defenderSide ? isCheckmate(extra.level, after, defenderSide) : false,
    description: extra.description,
    forced_mate_distance: extra.forced_mate_distance,
    from: { ...move.from },
    generated_at: extra.generated_at,
    hint: extra.hint,
    mode: extra.mode,
    notation: extra.notation,
    player_move: extra.player_move,
    player_still_forces_mate: extra.player_still_forces_mate,
    piece: moving?.piece ?? move.piece ?? null,
    piece_id: move.piece_id,
    position_key: extra.position_key,
    promote_to: move.promote_to,
    reason: extra.reason,
    rook_from: move.rook_from,
    rook_id: move.rook_id,
    rook_to: move.rook_to,
    score: extra.score,
    searched_legal_responses: extra.searched_legal_responses,
    side: moving?.side ?? move.side,
    special: move.special,
    threats_after_move: extra.threats_after_move,
    to: { ...move.to },
  };
}

function countThreats(level, pieces, side, mateOnly) {
  return legalMovesForSide(level, pieces, side).filter(move => {
    const after = applyMove(pieces, move);
    const enemy = otherSide(side);
    return mateOnly ? isCheckmate(level, after, enemy) : isInCheck(level, after, enemy);
  }).length;
}

function materialBalance(pieces, side) {
  return pieces.reduce((total, piece) => {
    const value = pieceValue[piece.piece] ?? 0;
    return total + (piece.side === side ? value : -value);
  }, 0);
}

function moveSortValue(level, pieces, move, attackingSide) {
  const target = pieceAt(pieces, move.to.x, move.to.y);
  const after = applyMove(pieces, move);
  const moving = pieces.find(piece => piece.id === move.piece_id);

  return (
    Number(isCheckmate(level, after, otherSide(attackingSide))) * 1000000 +
    Number(isInCheck(level, after, otherSide(attackingSide))) * 100000 +
    (target?.side === otherSide(attackingSide) ? pieceValue[target.piece] ?? 0 : 0) * 100 +
    (moving ? pieceValue[moving.piece] : 0)
  );
}

function forcedMateDistance(level, pieces, playerSide, playerMovesLeft, cache = new Map()) {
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
      moveSortValue(level, pieces, second, playerSide) - moveSortValue(level, pieces, first, playerSide),
  );

  for (const playerMove of playerMoves) {
    const afterPlayer = applyMove(pieces, playerMove);

    if (isCheckmate(level, afterPlayer, defenderSide)) {
      bestDistance = Math.min(bestDistance, 1);
      continue;
    }

    if (playerMovesLeft <= 1) {
      continue;
    }

    const defenderMoves = legalMovesForSide(level, afterPlayer, defenderSide);

    if (!defenderMoves.length) {
      continue;
    }

    const distances = defenderMoves.map(defenderMove =>
      forcedMateDistance(level, applyMove(afterPlayer, defenderMove), playerSide, playerMovesLeft - 1, cache),
    );

    if (distances.every(Number.isFinite)) {
      bestDistance = Math.min(bestDistance, 1 + Math.max(...distances));
    }
  }

  cache.set(key, bestDistance);
  return bestDistance;
}

function playerMoveDistance(level, pieces, playerMove, playerSide, playerMovesLeft, cache = new Map()) {
  const defenderSide = otherSide(playerSide);
  const afterPlayer = applyMove(pieces, playerMove);

  if (isCheckmate(level, afterPlayer, defenderSide)) {
    return 1;
  }

  if (playerMovesLeft <= 1) {
    return Infinity;
  }

  const defenderMoves = legalMovesForSide(level, afterPlayer, defenderSide);

  if (!defenderMoves.length) {
    return Infinity;
  }

  const distances = defenderMoves.map(defenderMove =>
    forcedMateDistance(level, applyMove(afterPlayer, defenderMove), playerSide, playerMovesLeft - 1, cache),
  );

  return distances.every(Number.isFinite) ? 1 + Math.max(...distances) : Infinity;
}

function evaluateDefenderMove(level, pieces, move, playerSide, playerMovesLeft, cache = new Map()) {
  const defenderSide = otherSide(playerSide);
  const target = pieceAt(pieces, move.to.x, move.to.y);
  const after = applyMove(pieces, move);
  const mateDistance = forcedMateDistance(level, after, playerSide, playerMovesLeft, cache);
  const playerStillForcesMate = Number.isFinite(mateDistance);
  const defenderKing = after.find(piece => piece.side === defenderSide && piece.piece === 'king');
  const mobility = defenderKing ? legalMovesForPiece(level, defenderKing, after).length : 0;
  const score =
    (playerStillForcesMate ? -1000000 + mateDistance * 80000 : 1000000) +
    (target?.side === playerSide ? pieceValue[target.piece] ?? 0 : 0) * 35 -
    countThreats(level, after, playerSide, true) * 45000 -
    countThreats(level, after, playerSide, false) * 4000 +
    countThreats(level, after, defenderSide, false) * 900 +
    (isInCheck(level, after, defenderSide) ? -70000 : 0) +
    materialBalance(after, defenderSide) * 2 +
    mobility * 120;

  return {
    forced_mate_distance: mateDistance,
    move,
    player_still_forces_mate: playerStillForcesMate,
    score,
    threats_after_move: {
      player_checks: countThreats(level, after, playerSide, false),
      player_mates: countThreats(level, after, playerSide, true),
    },
  };
}

function chooseDefenderMove(level, pieces, playerSide, playerMovesLeft) {
  const defenderSide = otherSide(playerSide);
  const moves = legalMovesForSide(level, pieces, defenderSide);

  if (!moves.length) {
    return null;
  }

  const cache = new Map();
  const evaluated = moves
    .map(move => evaluateDefenderMove(level, pieces, move, playerSide, playerMovesLeft, cache))
    .sort((first, second) => second.score - first.score);

  return {
    ...evaluated[0],
    searched_legal_responses: moves.length,
  };
}

function runtimePiecesFromLevel(level) {
  return ['white', 'black'].flatMap(side =>
    (level.initial_position[side] ?? []).map(piece => ({
      id: piece.id,
      name: piece.name,
      piece: piece.piece,
      side,
      x: piece.position.x,
      y: piece.position.y,
    })),
  );
}

function positionPiecesFromRuntime(pieces) {
  return {
    black: pieces
      .filter(piece => piece.side === 'black')
      .map(piece => ({
        id: piece.id,
        name: piece.name ?? pieceNames.black[piece.piece],
        piece: piece.piece,
        position: { x: piece.x, y: piece.y },
      })),
    white: pieces
      .filter(piece => piece.side === 'white')
      .map(piece => ({
        id: piece.id,
        name: piece.name ?? pieceNames.white[piece.piece],
        piece: piece.piece,
        position: { x: piece.x, y: piece.y },
      })),
  };
}

function moveLabel(move) {
  return `${move.piece_id} ${move.from.x},${move.from.y} -> ${move.to.x},${move.to.y}`;
}

function makeMoveDescription(move, playerMove, finalMove) {
  if (finalMove) {
    return `${moveLabel(move)} remata el mate despues de cerrar las casillas de escape.`;
  }

  if (playerMove) {
    return `${moveLabel(move)} mantiene la red y obliga al rival a defender con precision.`;
  }

  return `${moveLabel(move)} es la defensa mas fuerte encontrada por el motor.`;
}

function makeHint(move, moveNumber, finalMove) {
  if (finalMove) {
    return `Movimiento ${moveNumber}: ${moveLabel(move)} da el mate exacto.`;
  }

  return `Movimiento ${moveNumber}: ${moveLabel(move)} es la mejor ruta porque conserva el mate forzado.`;
}

function buildMainLine(level, pieces, playerSide, targetMoves, difficulty, forcedFirstMove = null) {
  const defenderSide = otherSide(playerSide);
  const mainLine = [];
  const winningMoves = [];
  const hintRoute = [];
  const generatedResponses = [];
  let current = pieces.map(piece => ({ ...piece }));
  let remaining = targetMoves;
  let playerMoveNumber = 1;

  while (remaining > 0) {
    const cache = new Map();
    const legalPlayerMoves = legalMovesForSide(level, current, playerSide);
    const candidates = legalPlayerMoves
      .map(move => {
        const after = applyMove(current, move);
        const distance = playerMoveDistance(level, current, move, playerSide, remaining, cache);
        const target = pieceAt(current, move.to.x, move.to.y);
        return {
          distance,
          givesCheck: isInCheck(level, after, defenderSide),
          isCapture: Boolean(target && target.side !== playerSide),
          isMate: isCheckmate(level, after, defenderSide),
          move,
          score:
            distance * 100000 +
            Number(!isInCheck(level, after, defenderSide) && difficulty === 'dificil') * 25000 +
            Number(!target) * 4000 -
            (target ? pieceValue[target.piece] ?? 0 : 0) +
            legalMovesForSide(level, after, defenderSide).length * 100,
        };
      })
      .filter(item => item.distance === remaining)
      .filter(item => playerMoveNumber !== 1 || !forcedFirstMove || sameFullMove(item.move, forcedFirstMove))
      .sort((first, second) => second.score - first.score);

    if (!candidates.length) {
      throw new Error('No se pudo construir linea principal exacta.');
    }

    const chosen = candidates[0].move;
    const afterPlayer = applyMove(current, chosen);
    const finalMove = isCheckmate(level, afterPlayer, defenderSide);
    const playerRecord = moveWithCapture(chosen, current, {
      description: makeMoveDescription(chosen, true, finalMove),
      hint: makeHint(chosen, playerMoveNumber, finalMove),
      level,
      notation: `${playerMoveNumber}. ${moveLabel(chosen)}`,
      player_move: playerMoveNumber,
    });

    mainLine.push(playerRecord);
    winningMoves.push({
      ...playerRecord,
      description: undefined,
      hint: undefined,
      notation: undefined,
    });
    hintRoute.push(playerRecord);

    if (finalMove) {
      current = afterPlayer;
      remaining = 0;
      break;
    }

    const defenderChoice = chooseDefenderMove(level, afterPlayer, playerSide, remaining - 1);

    if (!defenderChoice) {
      throw new Error('No hay defensa legal para la linea principal.');
    }

    const defenderRecord = moveWithCapture(defenderChoice.move, afterPlayer, {
      description: makeMoveDescription(defenderChoice.move, false, false),
      forced_mate_distance: Number.isFinite(defenderChoice.forced_mate_distance)
        ? defenderChoice.forced_mate_distance
        : null,
      generated_at: new Date().toISOString(),
      level,
      mode: 'max_power_minimax',
      notation: `... ${moveLabel(defenderChoice.move)}`,
      player_still_forces_mate: defenderChoice.player_still_forces_mate,
      position_key: positionKey(afterPlayer),
      reason: defenderChoice.player_still_forces_mate
        ? 'Defensa que alarga mas el mate forzado.'
        : 'Defensa que rompe la amenaza.',
      score: Math.round(defenderChoice.score),
      searched_legal_responses: defenderChoice.searched_legal_responses,
      threats_after_move: defenderChoice.threats_after_move,
    });

    mainLine.push(defenderRecord);
    generatedResponses.push(defenderRecord);
    current = applyMove(afterPlayer, defenderChoice.move);
    remaining -= 1;
    playerMoveNumber += 1;
  }

  return {
    ai_generated_responses: generatedResponses,
    finalPieces: current,
    hint_route: hintRoute,
    main_line: mainLine,
    winning_moves_only: winningMoves,
  };
}

function fillGeneratedResponses(level, playerSide, targetMoves) {
  const generated = new Map();
  const addResponse = (pieces, movesLeft) => {
    if (movesLeft <= 0 || isCheckmate(level, pieces, otherSide(playerSide))) {
      return;
    }

    const key = positionKey(pieces);

    if (generated.has(key)) {
      return;
    }

    const choice = chooseDefenderMove(level, pieces, playerSide, movesLeft);

    if (!choice) {
      return;
    }

    const record = moveWithCapture(choice.move, pieces, {
      description: makeMoveDescription(choice.move, false, false),
      forced_mate_distance: Number.isFinite(choice.forced_mate_distance)
        ? choice.forced_mate_distance
        : null,
      generated_at: new Date().toISOString(),
      level,
      mode: 'max_power_minimax',
      notation: `... ${moveLabel(choice.move)}`,
      player_still_forces_mate: choice.player_still_forces_mate,
      position_key: key,
      reason: choice.player_still_forces_mate
        ? 'Defensa que alarga mas el mate forzado.'
        : 'Defensa que castiga la jugada del jugador.',
      score: Math.round(choice.score),
      searched_legal_responses: choice.searched_legal_responses,
      threats_after_move: choice.threats_after_move,
    });

    generated.set(key, record);
  };

  const start = runtimePiecesFromLevel(level);
  let current = start;
  let playerMovesUsed = 0;

  for (const move of level.main_line) {
    if (move.side === playerSide) {
      playerMovesUsed += 1;
      for (const playerMove of legalMovesForSide(level, current, playerSide)) {
        const afterPlayer = applyMove(current, playerMove);
        addResponse(afterPlayer, Math.max(0, targetMoves - playerMovesUsed));
      }
    }

    current = applyMove(current, move);
  }

  for (const response of level.ai_generated_responses ?? []) {
    generated.set(response.position_key, response);
  }

  return [...generated.values()].sort((first, second) =>
    String(first.position_key).localeCompare(String(second.position_key)),
  );
}

function responseLimit(level) {
  if (level.difficulty === 'facil') {
    return 0;
  }

  if (level.difficulty === 'medio') {
    return 14;
  }

  return 24;
}

function compactGeneratedResponses(level) {
  const limit = responseLimit(level);
  const responses = level.ai_generated_responses ?? [];

  if (!limit || responses.length <= limit) {
    level.ai_generated_responses = limit ? responses : [];
    return level;
  }

  const mainLineKeys = new Set(
    (level.main_line ?? [])
      .filter(move => move.position_key)
      .map(move => move.position_key),
  );
  const bestByKey = new Map();

  for (const response of responses) {
    if (!response.position_key) {
      continue;
    }

    const current = bestByKey.get(response.position_key);
    if (!current || Number(response.score ?? 0) > Number(current.score ?? 0)) {
      bestByKey.set(response.position_key, response);
    }
  }

  const scored = [...bestByKey.values()]
    .map(response => {
      const priority =
        Number(mainLineKeys.has(response.position_key)) * 100000000 +
        Number(response.player_still_forces_mate === false) * 20000000 +
        Number(response.threats_after_move?.player_mates ?? 0) * 1000000 +
        Number(response.searched_legal_responses ?? 0) * 10000 +
        Math.abs(Number(response.score ?? 0));

      return { priority, response };
    })
    .sort((first, second) => second.priority - first.priority)
    .slice(0, limit)
    .map(item => item.response)
    .sort((first, second) => String(first.position_key).localeCompare(String(second.position_key)));

  level.ai_generated_responses = scored;
  return level;
}

function makeSpecs() {
  const specs = [];
  const easyObjectives = ['check', 'checkmate', 'checkmate', 'check', 'checkmate'];
  for (let index = 0; index < 5; index += 1) {
    specs.push({
      board: index === 4 ? 4 : 3,
      defenderExtra: index < 2 ? 0 : 1,
      difficulty: 'facil',
      maxAttempts: 20000,
      minPlayerMoves: 2,
      objectiveKind: easyObjectives[index],
      order: index + 1,
      playerExtra: easyObjectives[index] === 'check' ? 1 : 2,
      side: index % 2 === 0 ? 'white' : 'black',
      targetMoves: 1,
    });
  }

  for (let index = 0; index < 5; index += 1) {
    specs.push({
      board: 4,
      defenderExtra: 1 + (index % 2),
      difficulty: 'medio',
      maxAttempts: 60000,
      minPlayerMoves: 5,
      objectiveKind: 'checkmate',
      order: index + 6,
      playerExtra: 2 + (index % 2),
      side: index % 2 === 0 ? 'white' : 'black',
      targetMoves: 2,
    });
  }

  for (let index = 0; index < 20; index += 1) {
    specs.push({
      board: 5,
      defenderExtra: 2 + (index % 3),
      difficulty: 'dificil',
      maxAttempts: index >= 15 ? 180000 : 120000,
      minDefenderRepliesAfterFirst: 2,
      minPlayerMoves: 8,
      objectiveKind: 'checkmate',
      order: index + 11,
      playerExtra: 3 + (index % 2),
      side: index % 3 === 1 ? 'black' : 'white',
      targetMoves: index >= 16 ? 4 : 3,
    });
  }

  return specs;
}

function makeAdditionalDifficultSpecs(startOrder, count) {
  return Array.from({ length: count }, (_, index) => {
    const order = startOrder + index;
    return {
      board: 5,
      defenderExtra: 3 + (index % 2),
      difficulty: 'dificil',
      maxAttempts: 140000,
      minDefenderRepliesAfterFirst: 2,
      minPlayerMoves: 9,
      objectiveKind: 'checkmate',
      order,
      playerExtra: 4 + (index % 2),
      side: index % 3 === 1 ? 'black' : 'white',
      targetMoves: 3,
      title: `Desafio dificil ${String(order).padStart(3, '0')}`,
    };
  });
}

function makeAdditionalEasySpecs(startOrder, count) {
  const names = [
    'Primer corte',
    'Jaque limpio',
    'Esquina abierta',
    'Caballo claro',
    'Dama despierta',
    'Torre simple',
    'Rey ayuda',
    'Diagonal corta',
    'Paso seguro',
    'Mate inicial',
  ];

  return Array.from({ length: count }, (_, index) => {
    const order = startOrder + index;
    const mate = index % 3 !== 1;
    return {
      board: index >= 7 ? 4 : 3,
      defenderExtra: index >= 4 ? 1 : 0,
      difficulty: 'facil',
      maxAttempts: 30000,
      minPlayerMoves: index >= 7 ? 4 : 2,
      objectiveKind: mate ? 'checkmate' : 'check',
      order,
      playerExtra: mate ? 2 : 1,
      side: index % 2 === 0 ? 'white' : 'black',
      targetMoves: 1,
      title: `${names[index % names.length]} ${String(order).padStart(3, '0')}`,
    };
  });
}

function makeLongDifficultSpecs(startOrder, count) {
  return Array.from({ length: count }, (_, index) => {
    const order = startOrder + index;
    const crafted = index < 20;
    return {
      board: crafted ? 6 : index % 3 === 0 ? 6 : 5,
      defenderExtra: crafted ? 5 : 4 + (index % 2),
      difficulty: 'dificil',
      maxAttempts: crafted ? 90000 : 70000,
      minPlayerMoves: crafted ? 12 : 10,
      objectiveKind: 'checkmate',
      order,
      playerExtra: crafted ? 6 : 5,
      scriptedLong: true,
      side: index % 2 === 0 ? 'white' : 'black',
      targetMoves: 5,
      title: `${crafted ? 'Plan profundo' : 'Reto largo'} ${String(order).padStart(3, '0')}`,
    };
  });
}

function makeDiverseMateSpecs(startOrder, count) {
  const pattern = [
    {
      board: 3,
      defenderExtra: 1,
      difficulty: 'facil',
      maxAttempts: 70000,
      minPlayerMoves: 2,
      playerExtra: 2,
      targetMoves: 1,
    },
    {
      board: 4,
      defenderExtra: 1,
      difficulty: 'facil',
      maxAttempts: 80000,
      minPlayerMoves: 4,
      playerExtra: 2,
      targetMoves: 1,
    },
    {
      board: 4,
      defenderExtra: 2,
      difficulty: 'medio',
      maxAttempts: 110000,
      minDefenderRepliesAfterFirst: 1,
      minPlayerMoves: 5,
      playerExtra: 3,
      targetMoves: 2,
    },
    {
      board: 5,
      defenderExtra: 2,
      difficulty: 'medio',
      maxAttempts: 130000,
      minDefenderRepliesAfterFirst: 1,
      minPlayerMoves: 7,
      playerExtra: 3,
      targetMoves: 2,
    },
    {
      board: 5,
      defenderExtra: 3,
      difficulty: 'dificil',
      maxAttempts: 120000,
      minDefenderRepliesAfterFirst: 1,
      minPlayerMoves: 9,
      playerExtra: 4,
      targetMoves: 2,
    },
    {
      board: 6,
      defenderExtra: 4,
      difficulty: 'dificil',
      maxAttempts: 140000,
      minDefenderRepliesAfterFirst: 1,
      minPlayerMoves: 10,
      playerExtra: 5,
      targetMoves: 2,
    },
  ];
  const minBoard = envNumber('DIVERSE_MATE_MIN_BOARD', 0);
  const allowedPattern = pattern.filter(item => item.board >= minBoard);

  if (allowedPattern.length === 0) {
    throw new Error(`No diverse mate pattern supports board >= ${minBoard}`);
  }

  return Array.from({ length: count }, (_, index) => {
    const order = startOrder + index;
    const base = allowedPattern[index % allowedPattern.length];

    return {
      ...base,
      objectiveKind: 'checkmate',
      order,
      side: index % 2 === 0 ? 'white' : 'black',
      title: `Mate variado ${String(order).padStart(3, '0')}`,
    };
  });
}

function makeThemedDifficultSpecs(startOrder, count) {
  const themed = [
    {
      allowPromotion: true,
      board: 5,
      defenderExtra: 4,
      difficulty: 'dificil',
      maxAttempts: 220000,
      minPlayerMoves: 10,
      objectiveKind: 'checkmate',
      playerExtra: 4,
      side: 'white',
      specialMove: 'promotion',
      targetMoves: 1,
      title: 'Promocion venenosa',
    },
    {
      allowPromotion: true,
      board: 5,
      defenderExtra: 4,
      difficulty: 'dificil',
      maxAttempts: 220000,
      minPlayerMoves: 10,
      objectiveKind: 'checkmate',
      playerExtra: 4,
      side: 'black',
      specialMove: 'promotion',
      targetMoves: 1,
      title: 'Coronacion oscura',
    },
    {
      allowCastling: true,
      board: 5,
      defenderExtra: 4,
      difficulty: 'dificil',
      maxAttempts: 260000,
      minPlayerMoves: 8,
      objectiveKind: 'checkmate',
      playerExtra: 4,
      side: 'white',
      specialMove: 'castle',
      targetMoves: 1,
      title: 'Enroque letal',
    },
    {
      allowCastling: true,
      board: 5,
      defenderExtra: 4,
      difficulty: 'dificil',
      maxAttempts: 260000,
      minPlayerMoves: 8,
      objectiveKind: 'checkmate',
      playerExtra: 4,
      side: 'black',
      specialMove: 'castle',
      targetMoves: 1,
      title: 'Enroque de sombra',
    },
    {
      board: 4,
      defenderExtra: 3,
      difficulty: 'dificil',
      maxAttempts: 130000,
      minDefenderRepliesAfterFirst: 2,
      minPlayerMoves: 8,
      objectiveKind: 'checkmate',
      playerExtra: 4,
      side: 'white',
      targetMoves: 2,
      title: 'Patron Legal mini',
    },
    {
      board: 4,
      defenderExtra: 3,
      difficulty: 'dificil',
      maxAttempts: 130000,
      minDefenderRepliesAfterFirst: 2,
      minPlayerMoves: 8,
      objectiveKind: 'checkmate',
      playerExtra: 4,
      side: 'black',
      targetMoves: 2,
      title: 'Patron Blackburne mini',
    },
    {
      board: 5,
      defenderExtra: 4,
      difficulty: 'dificil',
      maxAttempts: 160000,
      minDefenderRepliesAfterFirst: 2,
      minPlayerMoves: 12,
      objectiveKind: 'checkmate',
      playerExtra: 5,
      side: 'white',
      targetMoves: 3,
      title: 'Inicio comprimido',
    },
    {
      board: 5,
      defenderExtra: 4,
      difficulty: 'dificil',
      maxAttempts: 160000,
      minDefenderRepliesAfterFirst: 2,
      minPlayerMoves: 12,
      objectiveKind: 'checkmate',
      playerExtra: 5,
      side: 'black',
      targetMoves: 3,
      title: 'Gambito miniatura',
    },
  ];

  return Array.from({ length: count }, (_, index) => {
    const order = startOrder + index;
    const base =
      themed[index] ??
      {
        board: index % 4 === 0 ? 4 : 5,
        defenderExtra: index % 4 === 0 ? 3 : 3 + (index % 2),
        difficulty: 'dificil',
        maxAttempts: index % 4 === 0 ? 130000 : 160000,
        minDefenderRepliesAfterFirst: 2,
        minPlayerMoves: index % 4 === 0 ? 8 : 10,
        objectiveKind: 'checkmate',
        playerExtra: index % 4 === 0 ? 4 : 4 + (index % 2),
        side: index % 2 === 0 ? 'white' : 'black',
        targetMoves: index % 4 === 0 ? 2 : 3,
        title: `Dificil mixto ${String(order).padStart(3, '0')}`,
      };

    const paddedOrder = String(order).padStart(3, '0');

    return {
      ...base,
      order,
      title:
        base.title && order >= 87 && !base.title.includes(paddedOrder)
          ? `${base.title} ${paddedOrder}`
          : base.title,
    };
  });
}

function sidePrefix(side) {
  return side === 'white' ? 'W' : 'B';
}

function makePieceId(side, piece, counts) {
  const prefix = sidePrefix(side);
  const letter = pieceLetter[piece];
  counts[`${prefix}${letter}`] = (counts[`${prefix}${letter}`] ?? 0) + 1;
  const suffix = counts[`${prefix}${letter}`] > 1 ? String(counts[`${prefix}${letter}`]) : '';
  return `${prefix}${letter}${suffix}`;
}

function makeLevelShell(spec, pieces, title) {
  const playerLabel = spec.side === 'white' ? 'blancas' : 'negras';
  const objective =
    spec.objectiveKind === 'check'
      ? `Dar jaque en exactamente ${spec.targetMoves} movimiento del jugador.`
      : `Dar jaque mate en exactamente ${spec.targetMoves} movimiento${spec.targetMoves === 1 ? '' : 's'} de ${playerLabel}.`;

  return {
    board_size: {
      height: spec.board,
      width: spec.board,
    },
    coordinate_system: {
      orientation: `y=${spec.board - 1} arriba, y=0 abajo`,
      x_values: Array.from({ length: spec.board }, (_, index) => index),
      y_values: Array.from({ length: spec.board }, (_, index) => index),
    },
    difficulty: spec.difficulty,
    initial_position: positionPiecesFromRuntime(pieces),
    level_id: `nivel_${String(spec.order).padStart(3, '0')}_${spec.difficulty}_${spec.board}x${spec.board}_${title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')}`,
    rules: {
      castling: Boolean(spec.allowCastling),
      continue_after_wrong_move: true,
      en_passant: false,
      lose_condition: 'Si el jugador no cumple el objetivo exacto dentro del limite, pierde.',
      max_black_moves: spec.side === 'black' ? spec.targetMoves : undefined,
      max_player_moves: spec.targetMoves,
      max_white_moves: spec.side === 'white' ? spec.targetMoves : undefined,
      objective,
      promotion: Boolean(spec.allowPromotion),
      side_to_move: spec.side,
      wrong_move_behavior: 'El rival responde con defensa maxima usando respuestas blindadas o motor defensivo.',
    },
    title,
  };
}

function titleForSpec(spec) {
  if (spec.title) {
    return spec.title;
  }

  if (spec.difficulty === 'facil') {
    return titles.facil[spec.order - 1] ?? `Nivel facil ${String(spec.order).padStart(3, '0')}`;
  }

  if (spec.difficulty === 'medio') {
    return titles.medio[spec.order - 6] ?? `Nivel medio ${String(spec.order).padStart(3, '0')}`;
  }

  return titles.dificil[spec.order - 11] ?? `Desafio dificil ${String(spec.order).padStart(3, '0')}`;
}

function randomPiecesForSpec(spec, random) {
  const sideCounts = {};
  const pieces = [];
  const occupied = new Set();
  const squares = [];
  for (let y = 0; y < spec.board; y += 1) {
    for (let x = 0; x < spec.board; x += 1) {
      squares.push({ x, y });
    }
  }

  const takeSquare = (preferEdge = false) => {
    const available = squares.filter(square => !occupied.has(pointKey(square)));
    const pool = preferEdge
      ? available.filter(square => square.x === 0 || square.y === 0 || square.x === spec.board - 1 || square.y === spec.board - 1)
      : available;
    const square = choice(random, pool.length ? pool : available);
    occupied.add(pointKey(square));
    return square;
  };

  const defenderSide = otherSide(spec.side);
  const defenderKingSquare = takeSquare(true);
  const playerKingPool = squares.filter(square => {
    if (occupied.has(pointKey(square))) {
      return false;
    }

    return Math.max(Math.abs(square.x - defenderKingSquare.x), Math.abs(square.y - defenderKingSquare.y)) > 1;
  });
  const playerKingSquare = choice(random, playerKingPool.length ? playerKingPool : squares.filter(square => !occupied.has(pointKey(square))));
  occupied.add(pointKey(playerKingSquare));

  const addPiece = (side, piece, square) => {
    pieces.push({
      id: makePieceId(side, piece, sideCounts),
      name: pieceNames[side][piece],
      piece,
      side,
      x: square.x,
      y: square.y,
    });
  };

  addPiece(defenderSide, 'king', defenderKingSquare);
  addPiece(spec.side, 'king', playerKingSquare);

  const playerPools = {
    facil: ['queen', 'rook', 'bishop', 'knight'],
    medio: ['queen', 'rook', 'bishop', 'knight', 'pawn'],
    dificil: ['queen', 'rook', 'rook', 'bishop', 'bishop', 'knight', 'knight', 'pawn'],
  };
  const defenderPools = {
    facil: ['pawn', 'bishop', 'knight'],
    medio: ['rook', 'bishop', 'knight', 'pawn'],
    dificil: ['rook', 'bishop', 'knight', 'knight', 'pawn', 'pawn'],
  };

  for (let index = 0; index < spec.playerExtra; index += 1) {
    addPiece(spec.side, choice(random, playerPools[spec.difficulty]), takeSquare(false));
  }

  for (let index = 0; index < spec.defenderExtra; index += 1) {
    addPiece(defenderSide, choice(random, defenderPools[spec.difficulty]), takeSquare(false));
  }

  return pieces;
}

function randomSpecialPiecesForSpec(spec, random) {
  const sideCounts = {};
  const pieces = [];
  const occupied = new Set();
  const reserved = new Set();
  const squares = [];

  for (let y = 0; y < spec.board; y += 1) {
    for (let x = 0; x < spec.board; x += 1) {
      squares.push({ x, y });
    }
  }

  const reserve = square => reserved.add(pointKey(square));
  const occupy = square => occupied.add(pointKey(square));
  const availableSquares = predicate =>
    squares.filter(square => !occupied.has(pointKey(square)) && !reserved.has(pointKey(square)) && (!predicate || predicate(square)));
  const takeSquare = predicate => {
    const available = availableSquares(predicate);
    if (!available.length) {
      throw new Error('No hay casillas libres para tema especial.');
    }
    const square = choice(random, available);
    occupy(square);
    return square;
  };
  const addPiece = (side, piece, square) => {
    occupy(square);
    pieces.push({
      id: makePieceId(side, piece, sideCounts),
      name: pieceNames[side][piece],
      piece,
      side,
      x: square.x,
      y: square.y,
    });
  };
  const defenderSide = otherSide(spec.side);

  if (spec.specialMove === 'castle') {
    const row = spec.side === 'white' ? 0 : spec.board - 1;
    const kingSquare = { x: 0, y: row };
    const rookSquare = { x: spec.board - 1, y: row };
    for (let x = 1; x < spec.board - 1; x += 1) {
      reserve({ x, y: row });
    }

    addPiece(spec.side, 'king', kingSquare);
    addPiece(spec.side, 'rook', rookSquare);
  } else {
    const pawnY = spec.side === 'white' ? spec.board - 2 : 1;
    const pawnSquare = { x: Math.floor(random() * spec.board), y: pawnY };
    addPiece(spec.side, 'pawn', pawnSquare);
    reserve({ x: pawnSquare.x, y: spec.side === 'white' ? spec.board - 1 : 0 });
  }

  const playerKingExists = pieces.some(piece => piece.side === spec.side && piece.piece === 'king');
  if (!playerKingExists) {
    const farFromPawn = square => {
      const pawn = pieces.find(piece => piece.side === spec.side && piece.piece === 'pawn');
      return !pawn || Math.max(Math.abs(square.x - pawn.x), Math.abs(square.y - pawn.y)) > 1;
    };
    addPiece(spec.side, 'king', takeSquare(farFromPawn));
  }

  const playerKing = pieces.find(piece => piece.side === spec.side && piece.piece === 'king');
  const defenderKingSquare = takeSquare(square => {
    const edge =
      square.x === 0 ||
      square.y === 0 ||
      square.x === spec.board - 1 ||
      square.y === spec.board - 1;
    return (
      edge &&
      playerKing &&
      Math.max(Math.abs(square.x - playerKing.x), Math.abs(square.y - playerKing.y)) > 1
    );
  });
  addPiece(defenderSide, 'king', defenderKingSquare);

  const playerPools = ['queen', 'rook', 'bishop', 'bishop', 'knight', 'knight'];
  const defenderPools = ['rook', 'bishop', 'knight', 'knight', 'pawn', 'pawn'];
  const alreadyPlayerExtras = pieces.filter(piece => piece.side === spec.side && piece.piece !== 'king').length;
  const playerExtraTarget = Math.max(spec.playerExtra, alreadyPlayerExtras);

  for (let index = alreadyPlayerExtras; index < playerExtraTarget; index += 1) {
    addPiece(spec.side, choice(random, playerPools), takeSquare());
  }

  for (let index = 0; index < spec.defenderExtra; index += 1) {
    addPiece(defenderSide, choice(random, defenderPools), takeSquare());
  }

  return pieces;
}

function buildCheckLevel(spec, level, pieces, random) {
  const defenderSide = otherSide(spec.side);
  const checkMoves = legalMovesForSide(level, pieces, spec.side)
    .map(move => {
      const after = applyMove(pieces, move);
      return {
        after,
        move,
        score:
          Number(isCheckmate(level, after, defenderSide)) * -100000 +
          Number(isInCheck(level, after, defenderSide)) * 10000 +
          legalMovesForSide(level, after, defenderSide).length * 100 +
          random(),
      };
    })
    .filter(item => isInCheck(level, item.after, defenderSide) && !isCheckmate(level, item.after, defenderSide))
    .sort((first, second) => second.score - first.score);

  if (!checkMoves.length) {
    return null;
  }

  const chosen = checkMoves[0].move;
  const record = moveWithCapture(chosen, pieces, {
    description: `${moveLabel(chosen)} da jaque directo sin rematar todavia.`,
    hint: `Mueve ${moveLabel(chosen)} para abrir el jaque inmediato.`,
    level,
    notation: `1. ${moveLabel(chosen)}`,
    player_move: 1,
  });

  return {
    ...level,
    ai_generated_responses: [],
    hint_route: [record],
    main_line: [record],
    winning_moves_only: [
      {
        ...record,
        description: undefined,
        hint: undefined,
        notation: undefined,
      },
    ],
  };
}

function candidateQuality(spec, level, pieces) {
  const defenderSide = otherSide(spec.side);

  if (pieces.filter(piece => piece.piece === 'king' && piece.side === 'white').length !== 1) {
    return false;
  }

  if (pieces.filter(piece => piece.piece === 'king' && piece.side === 'black').length !== 1) {
    return false;
  }

  if (isInCheck(level, pieces, 'white') || isInCheck(level, pieces, 'black')) {
    return false;
  }

  const playerLegalMoves = legalMovesForSide(level, pieces, spec.side);
  const defenderLegalMoves = legalMovesForSide(level, pieces, defenderSide);

  if (playerLegalMoves.length < spec.minPlayerMoves || defenderLegalMoves.length < 1) {
    return false;
  }

  if (spec.difficulty === 'dificil') {
    const totalPieces = pieces.length;
    if (totalPieces < 7 || playerLegalMoves.length < 8) {
      return false;
    }
  }

  return true;
}

function generateSpecialLevel(spec, random) {
  const title = titleForSpec(spec);

  for (let attempt = 1; attempt <= spec.maxAttempts; attempt += 1) {
    const pieces = randomSpecialPiecesForSpec(spec, random);
    const shell = makeLevelShell(spec, pieces, title);

    if (!candidateQuality(spec, shell, pieces)) {
      continue;
    }

    try {
      const legalSpecialMoves = legalMovesForSide(shell, pieces, spec.side).filter(
        move => move.special === spec.specialMove,
      );
      const candidates = legalSpecialMoves
        .map(move => ({
          distance: playerMoveDistance(shell, pieces, move, spec.side, spec.targetMoves),
          move,
        }))
        .filter(item => item.distance === spec.targetMoves);

      if (!candidates.length) {
        continue;
      }

      const line = buildMainLine(
        shell,
        pieces,
        spec.side,
        spec.targetMoves,
        spec.difficulty,
        candidates[0].move,
      );

      if (!isCheckmate(shell, line.finalPieces, otherSide(spec.side))) {
        continue;
      }

      const level = {
        ...shell,
        ...line,
      };

      level.ai_generated_responses = fillGeneratedResponses(level, spec.side, spec.targetMoves);
      compactGeneratedResponses(level);
      level.theme = spec.specialMove === 'promotion' ? 'promocion' : 'enroque';

      return level;
    } catch (_error) {
      continue;
    }
  }

  throw new Error(
    `No se pudo generar nivel especial ${spec.order} ${spec.specialMove} en ${spec.maxAttempts} intentos.`,
  );
}

function scriptedMoveValue(level, pieces, move, side, random) {
  const enemy = otherSide(side);
  const target = pieceAt(pieces, move.to.x, move.to.y);
  const after = applyMove(pieces, move);
  const center = (level.board_size.width - 1) / 2 + (level.board_size.height - 1) / 2;
  const centerDistance = Math.abs(move.to.x - (level.board_size.width - 1) / 2) +
    Math.abs(move.to.y - (level.board_size.height - 1) / 2);

  return (
    Number(isCheckmate(level, after, enemy)) * 2000000 +
    Number(isInCheck(level, after, enemy)) * 180000 +
    countThreats(level, after, side, true) * 90000 +
    countThreats(level, after, side, false) * 12000 +
    (target?.side === enemy ? pieceValue[target.piece] ?? 0 : 0) * 90 +
    (center - centerDistance) * 700 +
    random() * 250
  );
}

function scriptedDefenderValue(level, pieces, move, defenderSide, playerSide, random) {
  const target = pieceAt(pieces, move.to.x, move.to.y);
  const after = applyMove(pieces, move);

  return (
    Number(isInCheck(level, after, playerSide)) * 120000 +
    (target?.side === playerSide ? pieceValue[target.piece] ?? 0 : 0) * 100 +
    countThreats(level, after, defenderSide, false) * 9000 -
    countThreats(level, after, playerSide, true) * 20000 -
    countThreats(level, after, playerSide, false) * 5000 +
    materialBalance(after, defenderSide) * 3 +
    random() * 250
  );
}

function buildScriptedLongLine(level, pieces, playerSide, targetMoves, random) {
  const defenderSide = otherSide(playerSide);
  const maxNodes = 26000;
  let nodes = 0;

  function search(current, playerMoveNumber, path) {
    nodes += 1;

    if (nodes > maxNodes) {
      return null;
    }

    const playerMoves = legalMovesForSide(level, current, playerSide)
      .sort(
        (first, second) =>
          scriptedMoveValue(level, current, second, playerSide, random) -
          scriptedMoveValue(level, current, first, playerSide, random),
      )
      .slice(0, playerMoveNumber === targetMoves ? 48 : 22);

    if (playerMoveNumber === targetMoves) {
      for (const playerMove of playerMoves) {
        const afterPlayer = applyMove(current, playerMove);

        if (isCheckmate(level, afterPlayer, defenderSide)) {
          return [...path, { piecesBefore: current, move: playerMove, side: playerSide }];
        }
      }

      return null;
    }

    for (const playerMove of playerMoves) {
      const afterPlayer = applyMove(current, playerMove);

      if (isCheckmate(level, afterPlayer, defenderSide)) {
        continue;
      }

      const defenderMoves = legalMovesForSide(level, afterPlayer, defenderSide)
        .filter(defenderMove => !isCheckmate(level, applyMove(afterPlayer, defenderMove), playerSide))
        .sort(
          (first, second) =>
            scriptedDefenderValue(level, afterPlayer, second, defenderSide, playerSide, random) -
            scriptedDefenderValue(level, afterPlayer, first, defenderSide, playerSide, random),
        )
        .slice(0, 12);

      for (const defenderMove of defenderMoves) {
        const afterDefender = applyMove(afterPlayer, defenderMove);
        const result = search(
          afterDefender,
          playerMoveNumber + 1,
          [
            ...path,
            { piecesBefore: current, move: playerMove, side: playerSide },
            { piecesBefore: afterPlayer, move: defenderMove, side: defenderSide },
          ],
        );

        if (result) {
          return result;
        }
      }
    }

    return null;
  }

  const path = search(pieces, 1, []);

  if (!path) {
    return null;
  }

  const mainLine = [];
  const winningMoves = [];
  const hintRoute = [];
  const generatedResponses = [];
  let playerMoveNumber = 0;

  for (const item of path) {
    const after = applyMove(item.piecesBefore, item.move);
    const isPlayer = item.side === playerSide;

    if (isPlayer) {
      playerMoveNumber += 1;
    }

    const record = moveWithCapture(item.move, item.piecesBefore, {
      description: isPlayer
        ? playerMoveNumber === targetMoves
          ? 'El ultimo paso remata la red de mate larga.'
          : 'Paso largo: mejora la red y prepara la siguiente restriccion.'
        : 'El rival responde y obliga a continuar la secuencia exacta.',
      forced_mate_distance: isPlayer ? undefined : null,
      generated_at: isPlayer ? undefined : new Date().toISOString(),
      hint: isPlayer
        ? playerMoveNumber === targetMoves
          ? 'Remata ahora: la red ya esta cerrada.'
          : `Paso ${playerMoveNumber}: no busques mate todavia, prepara la red.`
        : undefined,
      level,
      mode: isPlayer ? undefined : 'scripted_long_plan',
      notation: isPlayer
        ? `${playerMoveNumber}. ${moveLabel(item.move)}`
        : `... ${moveLabel(item.move)}`,
      player_move: isPlayer ? playerMoveNumber : undefined,
      player_still_forces_mate: isPlayer ? undefined : true,
      position_key: isPlayer ? undefined : positionKey(item.piecesBefore),
      reason: isPlayer ? undefined : 'Respuesta de la linea larga del rival.',
      score: isPlayer ? undefined : Math.round(scriptedDefenderValue(level, item.piecesBefore, item.move, defenderSide, playerSide, random)),
      searched_legal_responses: isPlayer ? undefined : legalMovesForSide(level, item.piecesBefore, defenderSide).length,
      threats_after_move: isPlayer
        ? undefined
        : {
            player_checks: countThreats(level, after, playerSide, false),
            player_mates: countThreats(level, after, playerSide, true),
          },
    });

    mainLine.push(record);

    if (isPlayer) {
      winningMoves.push({
        ...record,
        description: undefined,
        hint: undefined,
        notation: undefined,
      });
      hintRoute.push(record);
    } else {
      generatedResponses.push(record);
    }
  }

  return {
    ai_generated_responses: generatedResponses,
    finalPieces: applyMove(path[path.length - 1].piecesBefore, path[path.length - 1].move),
    hint_route: hintRoute,
    main_line: mainLine,
    winning_moves_only: winningMoves,
  };
}

function generateScriptedLongLevel(spec, random) {
  const title = titleForSpec(spec);

  for (let attempt = 1; attempt <= spec.maxAttempts; attempt += 1) {
    const pieces = randomPiecesForSpec(spec, random);
    const shell = makeLevelShell(spec, pieces, title);
    shell.rules.validation_mode = 'scripted_long_plan';

    if (!candidateQuality(spec, shell, pieces)) {
      continue;
    }

    const line = buildScriptedLongLine(shell, pieces, spec.side, spec.targetMoves, random);

    if (!line || !isCheckmate(shell, line.finalPieces, otherSide(spec.side))) {
      continue;
    }

    const level = {
      ...shell,
      ...line,
      theme: 'plan_largo',
    };

    compactGeneratedResponses(level);
    return level;
  }

  throw new Error(
    `No se pudo generar nivel largo ${spec.order} en ${spec.maxAttempts} intentos.`,
  );
}

function generateLevel(spec, random) {
  if (spec.scriptedLong) {
    return generateScriptedLongLevel(spec, random);
  }

  if (spec.specialMove) {
    return generateSpecialLevel(spec, random);
  }

  const title = titleForSpec(spec);

  for (let attempt = 1; attempt <= spec.maxAttempts; attempt += 1) {
    const pieces = randomPiecesForSpec(spec, random);
    const shell = makeLevelShell(spec, pieces, title);

    if (!candidateQuality(spec, shell, pieces)) {
      continue;
    }

    try {
      if (spec.objectiveKind === 'check') {
        const checkLevel = buildCheckLevel(spec, shell, pieces, random);
        if (!checkLevel) {
          continue;
        }

        return checkLevel;
      }

      const distance = forcedMateDistance(shell, pieces, spec.side, spec.targetMoves);

      if (distance !== spec.targetMoves) {
        continue;
      }

      const line = buildMainLine(shell, pieces, spec.side, spec.targetMoves, spec.difficulty);

      if (!isCheckmate(shell, line.finalPieces, otherSide(spec.side))) {
        continue;
      }

      const firstPlayerMove = line.main_line[0];
      const firstAfter = applyMove(pieces, firstPlayerMove);
      const firstDefenderReplies = legalMovesForSide(shell, firstAfter, otherSide(spec.side)).length;

      if (
        spec.minDefenderRepliesAfterFirst &&
        firstDefenderReplies < spec.minDefenderRepliesAfterFirst
      ) {
        continue;
      }

      const level = {
        ...shell,
        ...line,
      };

      level.ai_generated_responses = fillGeneratedResponses(level, spec.side, spec.targetMoves);
      compactGeneratedResponses(level);

      return level;
    } catch (_error) {
      continue;
    }
  }

  throw new Error(
    `No se pudo generar nivel ${spec.order} ${spec.difficulty} en ${spec.maxAttempts} intentos.`,
  );
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function validateLevel(level, expectedSpec) {
  const pieces = runtimePiecesFromLevel(level);
  const playerSide = level.rules.side_to_move;
  const defenderSide = otherSide(playerSide);
  const targetMoves = Number(
    level.rules.max_player_moves ??
      (playerSide === 'white' ? level.rules.max_white_moves : level.rules.max_black_moves) ??
      level.main_line.filter(move => move.side === playerSide).length,
  );
  const playerMoves = level.main_line.filter(move => move.side === playerSide);

  assert(level.board_size.width === expectedSpec.board, 'Tamano de tablero incorrecto.');
  assert(level.board_size.height === expectedSpec.board, 'Tamano de tablero incorrecto.');
  assert(level.difficulty === expectedSpec.difficulty, 'Dificultad incorrecta.');
  assert(targetMoves === expectedSpec.targetMoves, 'Limite de movimientos incorrecto.');
  assert(playerMoves.length === targetMoves, 'main_line no tiene la cantidad exacta de jugadas del jugador.');
  assert((level.hint_route ?? []).length === targetMoves, 'hint_route no tiene una pista por movimiento.');
  assert((level.winning_moves_only ?? []).length === targetMoves, 'winning_moves_only no coincide.');
  assert(!isInCheck(level, pieces, playerSide), 'El jugador empieza en jaque.');
  assert(!isInCheck(level, pieces, defenderSide), 'El rival empieza en jaque.');

  const occupied = new Set();
  for (const piece of pieces) {
    assert(inBoard(level, piece.x, piece.y), `${piece.id} fuera del tablero.`);
    assert(!occupied.has(`${piece.x},${piece.y}`), `Casilla duplicada ${piece.x},${piece.y}.`);
    occupied.add(`${piece.x},${piece.y}`);
  }

  let current = pieces;
  let expectedSide = playerSide;
  let playerMoveCount = 0;

  for (const [index, move] of level.main_line.entries()) {
    assert(move.side === expectedSide, `Turno incorrecto en main_line ${index + 1}.`);
    const piece = current.find(item => item.id === move.piece_id);
    assert(piece, `No existe pieza ${move.piece_id}.`);
    assert(piece.side === move.side, `La pieza ${move.piece_id} no es del bando declarado.`);
    const legal = legalMovesForPiece(level, piece, current).find(candidate => sameMove(candidate, move));
    assert(legal, `Jugada ilegal: ${moveLabel(move)}.`);

    const before = current;
    const after = applyMove(current, move);
    const target = pieceAt(before, move.to.x, move.to.y);
    const expectedCapture = target?.side !== piece.side ? target?.id ?? null : null;
    assert((move.capture ?? null) === expectedCapture, `Captura incorrecta en ${moveLabel(move)}.`);
    assert(Boolean(move.check) === isInCheck(level, after, otherSide(move.side)), `check incorrecto en ${moveLabel(move)}.`);
    assert(
      Boolean(move.checkmate) === isCheckmate(level, after, otherSide(move.side)),
      `checkmate incorrecto en ${moveLabel(move)}.`,
    );

    if (move.side === playerSide) {
      playerMoveCount += 1;
      assert(
        sameFullMove(move, level.hint_route[playerMoveCount - 1]),
        `hint_route no coincide en movimiento ${playerMoveCount}.`,
      );
      assert(
        sameFullMove(move, level.winning_moves_only[playerMoveCount - 1]),
        `winning_moves_only no coincide en movimiento ${playerMoveCount}.`,
      );

      if (playerMoveCount < targetMoves) {
        assert(!isCheckmate(level, after, defenderSide), 'El nivel se resuelve antes de tiempo.');
      }
    }

    current = after;
    expectedSide = otherSide(expectedSide);
  }

  if (expectedSpec.objectiveKind === 'check') {
    assert(isInCheck(level, current, defenderSide), 'No termina en jaque.');
    assert(!isCheckmate(level, current, defenderSide), 'Era jaque, pero termino en mate.');
  } else {
    assert(isCheckmate(level, current, defenderSide), 'No termina en mate.');
    if (!expectedSpec.scriptedLong) {
      const distance = forcedMateDistance(level, pieces, playerSide, targetMoves);
      assert(distance === targetMoves, `No es mate exacto: distancia ${distance}.`);
    }
  }

  for (const response of level.ai_generated_responses ?? []) {
    const responsePieces = parsePositionKey(response.position_key);
    const piece = responsePieces.find(item => item.id === response.piece_id);
    assert(piece, `Respuesta blindada sin pieza ${response.piece_id}.`);
    const legal = legalMovesForPiece(level, piece, responsePieces).find(candidate =>
      sameMove(candidate, response),
    );
    assert(legal, `Respuesta blindada ilegal: ${moveLabel(response)}.`);
  }

  return {
    blindadas: level.ai_generated_responses?.length ?? 0,
    piezas: pieces.length,
    playerMoves: legalMovesForSide(level, pieces, playerSide).length,
  };
}

function removePreviousPack() {
  if (!fs.existsSync(levelsDir)) {
    return;
  }

  for (const file of fs.readdirSync(levelsDir)) {
    if (/^nivel_(00[1-9]|0[12][0-9]|030)_/.test(file)) {
      fs.unlinkSync(path.join(levelsDir, file));
    }
  }
}

function removeLevelRange(startOrder, count) {
  if (!fs.existsSync(levelsDir)) {
    return;
  }

  const orders = new Set(
    Array.from({ length: count }, (_, index) => String(startOrder + index).padStart(3, '0')),
  );

  for (const file of fs.readdirSync(levelsDir)) {
    const match = file.match(/^nivel_(\d{3})_/);
    if (match && orders.has(match[1])) {
      fs.unlinkSync(path.join(levelsDir, file));
    }
  }
}

function saveLevel(level, order) {
  fs.mkdirSync(levelsDir, { recursive: true });
  level.export_metadata = {
    catalog_order: order,
    generated_by: 'tools/generate-pocket-level-pack.js',
    generated_pack: 'pack_30_curva_inicial',
    saved_at: new Date().toISOString(),
    verified: true,
  };
  const file = path.join(levelsDir, `${level.level_id}.json`);
  fs.writeFileSync(file, `${JSON.stringify(level, null, 2)}\n`, 'utf8');
  return file;
}

function specFromLevel(level) {
  const playerSide = level.rules?.side_to_move ?? 'white';
  const playerMoves = (level.main_line ?? []).filter(move => move.side === playerSide);
  const targetMoves = Number(
    level.rules?.max_player_moves ??
      (playerSide === 'white' ? level.rules?.max_white_moves : level.rules?.max_black_moves) ??
      playerMoves.length,
  );
  const finalPlayerMove = [...playerMoves].pop();

  return {
    board: Number(level.board_size?.width),
    difficulty: level.difficulty,
    objectiveKind: finalPlayerMove?.checkmate ? 'checkmate' : 'check',
    scriptedLong: level.rules?.validation_mode === 'scripted_long_plan',
    targetMoves,
  };
}

function numberedLevelFiles(sourceDir = levelsDir) {
  if (!fs.existsSync(sourceDir)) {
    return [];
  }

  return fs
    .readdirSync(sourceDir)
    .filter(file => /^nivel_\d{3}_.*\.json$/.test(file))
    .sort()
    .map(file => path.join(sourceDir, file));
}

function managedLevelFiles(sourceDir = levelsDir) {
  if (!fs.existsSync(sourceDir)) {
    return [];
  }

  return fs
    .readdirSync(sourceDir)
    .filter(file => file.endsWith('.json'))
    .sort((first, second) => {
      const firstMatch = first.match(/^nivel_(\d{3})_/);
      const secondMatch = second.match(/^nivel_(\d{3})_/);
      const firstOrder = firstMatch ? Number(firstMatch[1]) : 100000;
      const secondOrder = secondMatch ? Number(secondMatch[1]) : 100000;

      if (firstOrder !== secondOrder) {
        return firstOrder - secondOrder;
      }

      return first.localeCompare(second);
    })
    .map(file => path.join(sourceDir, file));
}

function envNumber(name, fallback = null) {
  if (process.env[name] === undefined) {
    return fallback;
  }

  const value = Number(process.env[name]);

  if (!Number.isFinite(value)) {
    throw new Error(`${name} debe ser numerico.`);
  }

  return value;
}

function extractStarterArray(source) {
  const anchor = source.indexOf('const starterPocketLevels');

  if (anchor < 0) {
    return '[]';
  }

  const assignment = source.indexOf('=', anchor);

  if (assignment < 0) {
    return '[]';
  }

  const start = source.indexOf('[', assignment);

  if (start < 0) {
    return '[]';
  }

  let depth = 0;
  let quote = null;
  let escaped = false;

  for (let index = start; index < source.length; index += 1) {
    const char = source[index];

    if (quote) {
      if (escaped) {
        escaped = false;
      } else if (char === '\\') {
        escaped = true;
      } else if (char === quote) {
        quote = null;
      }
      continue;
    }

    if (char === '"' || char === "'" || char === '`') {
      quote = char;
      continue;
    }

    if (char === '[') {
      depth += 1;
      continue;
    }

    if (char === ']') {
      depth -= 1;

      if (depth === 0) {
        return source.slice(start, index + 1);
      }
    }
  }

  return '[]';
}

function readStarterLevels(generatedIds) {
  if (!fs.existsSync(starterLevelsFile)) {
    return [];
  }

  const source = fs.readFileSync(starterLevelsFile, 'utf8');
  const sandbox = {};

  vm.runInNewContext(
    `starterPocketLevels = ${extractStarterArray(source)};`,
    sandbox,
    { filename: starterLevelsFile },
  );

  return (sandbox.starterPocketLevels ?? []).filter(
    level => level?.level_id && !generatedIds.has(level.level_id),
  );
}

function preparedExistingLevelsForDiversity() {
  const jsonLevels = managedLevelFiles(diversityBaseDir).map(file => ({
    ...JSON.parse(fs.readFileSync(file, 'utf8')),
    source_file: path.relative(root, file),
  }));
  const generatedIds = new Set(jsonLevels.map(level => level.level_id));
  const starterLevels =
    path.basename(diversityBaseDir) === 'niveles'
      ? readStarterLevels(generatedIds).map(level => ({
          ...level,
          source_file: path.relative(root, starterLevelsFile),
        }))
      : [];

  return [...jsonLevels, ...starterLevels].map((level, index) =>
    prepareLevelForSimilarity(level, index + 1),
  );
}

function compactExistingLevels() {
  const files = managedLevelFiles();

  for (const file of files) {
    const level = JSON.parse(fs.readFileSync(file, 'utf8'));
    const before = level.ai_generated_responses?.length ?? 0;
    compactGeneratedResponses(level);
    const after = level.ai_generated_responses?.length ?? 0;
    level.export_metadata = {
      ...(level.export_metadata ?? {}),
      compacted_at: new Date().toISOString(),
      response_limit: responseLimit(level),
    };
    validateLevel(level, specFromLevel(level));
    fs.writeFileSync(file, `${JSON.stringify(level, null, 2)}\n`, 'utf8');
    console.log(`COMPACT ${path.basename(file)} ${before} -> ${after}`);
  }
}

function verifyExistingLevels() {
  const files = managedLevelFiles();
  let count = 0;

  for (const file of files) {
    const level = JSON.parse(fs.readFileSync(file, 'utf8'));
    const report = validateLevel(level, specFromLevel(level));
    count += 1;
    console.log(
      `OK ${String(count).padStart(2, '0')} ${path.basename(file)} | ${level.difficulty} | piezas ${report.piezas} | jugadas ${report.playerMoves} | blindadas ${report.blindadas}`,
    );
  }

  console.log(`Verificados 1x1: ${count} niveles numerados.`);
}

function main() {
  if (process.env.COMPACT_ONLY === '1') {
    compactExistingLevels();
    return;
  }

  if (process.env.VERIFY_ONLY === '1') {
    verifyExistingLevels();
    return;
  }

  const startOrder = Number(process.env.START_ORDER ?? 1);
  const count = Number(process.env.COUNT ?? 30);
  const appendDifficult = process.env.APPEND_DIFFICULT === '1';
  const appendEasy = process.env.APPEND_EASY === '1';
  const appendLongDifficult = process.env.APPEND_LONG_DIFFICULT === '1';
  const appendThemedDifficult = process.env.APPEND_THEMED_DIFFICULT === '1';
  const diverseMatePack = process.env.DIVERSE_MATE_PACK === '1';
  const diversityMaxSimilarity = envNumber('DIVERSITY_MAX_SIMILARITY');
  const diversityAttempts = envNumber('DIVERSITY_ATTEMPTS', 20);
  const random = mulberry32(Number(process.env.SEED ?? 20260602) + startOrder * 17 + count);
  const specs = appendEasy
    ? makeAdditionalEasySpecs(startOrder, count)
    : diverseMatePack
    ? makeDiverseMateSpecs(startOrder, count)
    : appendLongDifficult
    ? makeLongDifficultSpecs(startOrder, count)
    : appendThemedDifficult
    ? makeThemedDifficultSpecs(startOrder, count)
    : appendDifficult
    ? makeAdditionalDifficultSpecs(startOrder, count)
    : makeSpecs();
  const levels = [];
  const reports = [];

  if (
    appendDifficult ||
    appendEasy ||
    appendLongDifficult ||
    appendThemedDifficult ||
    diverseMatePack
  ) {
    removeLevelRange(startOrder, count);
  } else {
    removePreviousPack();
  }

  const preparedDiversityLevels =
    diversityMaxSimilarity === null ? [] : preparedExistingLevelsForDiversity();

  if (diversityMaxSimilarity !== null) {
    console.log(
      `Diversidad activa: max ${diversityMaxSimilarity}% contra ${preparedDiversityLevels.length} nivel(es) existentes; ${diversityAttempts} intento(s) por spec.`,
    );
  }

  console.log(`Salida de niveles: ${path.relative(root, levelsDir) || '.'}/`);

  for (const spec of specs) {
    let accepted = null;
    let strongestRejected = null;

    for (
      let diversityAttempt = 1;
      diversityAttempt <= (diversityMaxSimilarity === null ? 1 : diversityAttempts);
      diversityAttempt += 1
    ) {
      const candidateLevel = generateLevel(spec, random);
      const candidateReport = validateLevel(candidateLevel, spec);
      const preparedCandidate = prepareLevelForSimilarity(candidateLevel, spec.order);
      const nearest =
        diversityMaxSimilarity === null
          ? null
          : mostSimilarPreparedLevel(preparedCandidate, preparedDiversityLevels);

      if (
        diversityMaxSimilarity === null ||
        !nearest ||
        nearest.percent <= diversityMaxSimilarity
      ) {
        accepted = {
          attempt: diversityAttempt,
          level: candidateLevel,
          nearest,
          prepared: preparedCandidate,
          report: candidateReport,
        };
        break;
      }

      if (!strongestRejected || nearest.percent > strongestRejected.percent) {
        strongestRejected = nearest;
      }
    }

    if (!accepted) {
      const rejectedLabel = strongestRejected
        ? `${strongestRejected.percent}% con ${strongestRejected.level.level_id}`
        : 'sin comparacion disponible';

      throw new Error(
        `No se pudo generar nivel diverso ${spec.order}: todos los candidatos superaron ${diversityMaxSimilarity}% (${rejectedLabel}).`,
      );
    }

    const { attempt, level, nearest, prepared, report } = accepted;
    const file = saveLevel(level, spec.order);

    if (diversityMaxSimilarity !== null) {
      preparedDiversityLevels.push(prepared);
    }

    levels.push(level);
    reports.push({ file, level, report, spec });
    const diversityLabel =
      diversityMaxSimilarity === null
        ? ''
        : ` | diversidad ${nearest ? `${nearest.percent}% vs ${nearest.level.level_id}` : 'sin pares'} | intento ${attempt}`;
    console.log(
      `OK ${String(spec.order).padStart(2, '0')} ${spec.difficulty} ${spec.board}x${spec.board} ${spec.objectiveKind} en ${spec.targetMoves} | piezas ${report.piezas} | jugadas ${report.playerMoves} | blindadas ${report.blindadas}${diversityLabel}`,
    );
  }

  console.log('');
  console.log(`Generados y verificados ${levels.length} niveles en ${path.relative(root, levelsDir)}/`);
}

main();
