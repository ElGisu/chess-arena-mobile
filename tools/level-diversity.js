const transforms = [
  {
    id: 'identity',
    label: 'misma orientacion',
    point: ({ x, y }) => ({ x, y }),
  },
  {
    id: 'rotate90',
    label: 'rotada 90 grados',
    point: ({ x, y }, width, height) => ({ x: height - 1 - y, y: x }),
  },
  {
    id: 'rotate180',
    label: 'rotada 180 grados',
    point: ({ x, y }, width, height) => ({ x: width - 1 - x, y: height - 1 - y }),
  },
  {
    id: 'rotate270',
    label: 'rotada 270 grados',
    point: ({ x, y }, width) => ({ x: y, y: width - 1 - x }),
  },
  {
    id: 'mirrorX',
    label: 'espejo horizontal',
    point: ({ x, y }, width) => ({ x: width - 1 - x, y }),
  },
  {
    id: 'mirrorY',
    label: 'espejo vertical',
    point: ({ x, y }, width, height) => ({ x, y: height - 1 - y }),
  },
  {
    id: 'diagonal',
    label: 'diagonal principal',
    point: ({ x, y }) => ({ x: y, y: x }),
  },
  {
    id: 'antiDiagonal',
    label: 'diagonal inversa',
    point: ({ x, y }, width, height) => ({ x: width - 1 - y, y: height - 1 - x }),
  },
];

function normalizeSide(side) {
  return side === 'black' || side === 'negras' ? 'black' : 'white';
}

function otherSide(side) {
  return side === 'white' ? 'black' : 'white';
}

function sideToMove(level) {
  return normalizeSide(level.rules?.side_to_move);
}

function playerMoveLimit(level) {
  const side = sideToMove(level);
  const value =
    level.rules?.max_player_moves ??
    (side === 'black' ? level.rules?.max_black_moves : level.rules?.max_white_moves);

  return Number.isFinite(Number(value)) ? Number(value) : null;
}

function pointFromPiece(piece) {
  return piece.position ?? { x: piece.x, y: piece.y };
}

function initialPieces(level) {
  return ['white', 'black'].flatMap(side =>
    (level.initial_position?.[side] ?? []).map(piece => {
      const point = pointFromPiece(piece);

      return {
        id: piece.id,
        piece: piece.piece,
        side,
        x: point.x,
        y: point.y,
      };
    }),
  );
}

function sameSquare(piece, point) {
  return piece.x === point?.x && piece.y === point?.y;
}

function applyMove(pieces, move) {
  if (!move?.to) {
    return pieces.map(piece => ({ ...piece }));
  }

  const movingIndex = pieces.findIndex(
    piece =>
      piece.id === move.piece_id ||
      (piece.side === normalizeSide(move.side) &&
        piece.piece === move.piece &&
        sameSquare(piece, move.from)),
  );

  if (movingIndex < 0) {
    return pieces.map(piece => ({ ...piece }));
  }

  const movingPiece = pieces[movingIndex];
  const movedPiece = {
    ...movingPiece,
    piece: move.promote_to ?? movingPiece.piece,
    x: move.to.x,
    y: move.to.y,
  };

  const withoutMovingOrCaptured = pieces.filter((piece, index) => {
    if (index === movingIndex) {
      return false;
    }

    if (move.capture && piece.id === move.capture) {
      return false;
    }

    return !(piece.x === move.to.x && piece.y === move.to.y);
  });

  const withMovedPiece = [...withoutMovingOrCaptured, movedPiece];

  if (move.rook_id && move.rook_to) {
    return withMovedPiece.map(piece =>
      piece.id === move.rook_id
        ? {
            ...piece,
            x: move.rook_to.x,
            y: move.rook_to.y,
          }
        : piece,
    );
  }

  return withMovedPiece;
}

function applyLine(pieces, moves) {
  return (moves ?? []).reduce((current, move) => applyMove(current, move), pieces);
}

function playerMoves(level) {
  const playerSide = sideToMove(level);
  return (level.main_line ?? []).filter(move => normalizeSide(move.side) === playerSide);
}

function lastPlayerMove(level) {
  const moves = playerMoves(level);
  return moves[moves.length - 1] ?? null;
}

function transformsFor(level) {
  const width = level.board_size?.width;
  const height = level.board_size?.height;

  if (width === height) {
    return transforms;
  }

  return transforms.filter(transform =>
    ['identity', 'rotate180', 'mirrorX', 'mirrorY'].includes(transform.id),
  );
}

function pointKey(point) {
  return `${point.x},${point.y}`;
}

function roleFor(piece, playerSide) {
  return piece.side === playerSide ? 'player' : 'defender';
}

function transformPoint(point, level, transform) {
  return transform.point(point, level.board_size.width, level.board_size.height);
}

function pieceTokens(pieces, level, transform) {
  const playerSide = sideToMove(level);

  return pieces
    .map(piece => {
      const point = transformPoint(piece, level, transform);
      return `piece:${roleFor(piece, playerSide)}:${piece.piece}:${pointKey(point)}`;
    })
    .sort();
}

function materialTokens(pieces, level) {
  const playerSide = sideToMove(level);

  return pieces
    .map(piece => `material:${roleFor(piece, playerSide)}:${piece.piece}`)
    .sort();
}

function movePiece(level, move) {
  if (!move) {
    return null;
  }

  return (
    move.piece ??
    initialPieces(level).find(piece => piece.id === move.piece_id)?.piece ??
    null
  );
}

function moveTokens(level, transform) {
  const move = lastPlayerMove(level);

  if (!move?.from || !move?.to) {
    return [];
  }

  const piece = movePiece(level, move) ?? 'unknown';
  const from = transformPoint(move.from, level, transform);
  const to = transformPoint(move.to, level, transform);
  const dx = to.x - from.x;
  const dy = to.y - from.y;

  return [
    `move:piece:${piece}`,
    `move:from:${pointKey(from)}`,
    `move:to:${pointKey(to)}`,
    `move:line:${pointKey(from)}>${pointKey(to)}`,
    `move:vector:${dx},${dy}`,
    `move:capture:${move.capture ? 'yes' : 'no'}`,
  ];
}

function prepareLevelForSimilarity(level, catalogIndex = 0) {
  const initial = initialPieces(level);
  const final = applyLine(initial, level.main_line);

  return {
    boardKey: `${level.board_size?.width}x${level.board_size?.height}`,
    defenderSide: otherSide(sideToMove(level)),
    difficulty: level.difficulty ?? 'sin dificultad',
    final,
    initial,
    level: {
      ...level,
      catalogIndex: level.catalogIndex ?? catalogIndex,
    },
    material: materialTokens(initial, level),
    moveLimit: playerMoveLimit(level),
    playerMoveCount: playerMoves(level).length,
    pieceCount: initial.length,
  };
}

function dice(firstTokens, secondTokens) {
  if (firstTokens.length === 0 && secondTokens.length === 0) {
    return 1;
  }

  if (firstTokens.length === 0 || secondTokens.length === 0) {
    return 0;
  }

  const counts = new Map();

  for (const token of firstTokens) {
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }

  let matches = 0;

  for (const token of secondTokens) {
    const count = counts.get(token) ?? 0;

    if (count > 0) {
      matches += 1;
      counts.set(token, count - 1);
    }
  }

  return (2 * matches) / (firstTokens.length + secondTokens.length);
}

function compareWithTransform(first, second, transform) {
  const initialScore = dice(
    pieceTokens(first.initial, first.level, transforms[0]),
    pieceTokens(second.initial, second.level, transform),
  );
  const finalScore = dice(
    pieceTokens(first.final, first.level, transforms[0]),
    pieceTokens(second.final, second.level, transform),
  );
  const moveScore = dice(
    moveTokens(first.level, transforms[0]),
    moveTokens(second.level, transform),
  );
  const materialScore = dice(first.material, second.material);
  const moveLimitScore = first.moveLimit === second.moveLimit ? 1 : 0;

  const score =
    initialScore * 0.3 +
    finalScore * 0.3 +
    moveScore * 0.25 +
    materialScore * 0.1 +
    moveLimitScore * 0.05;

  return {
    components: {
      final: Math.round(finalScore * 100),
      initial: Math.round(initialScore * 100),
      material: Math.round(materialScore * 100),
      move: Math.round(moveScore * 100),
      moveLimit: Math.round(moveLimitScore * 100),
    },
    percent: Math.round(score * 100),
    score,
    transform: transform.label,
  };
}

function comparePreparedLevels(first, second) {
  if (first.boardKey !== second.boardKey) {
    return null;
  }

  return transformsFor(second.level)
    .map(transform => compareWithTransform(first, second, transform))
    .sort((a, b) => b.score - a.score)[0];
}

function mostSimilarPreparedLevel(candidate, preparedLevels) {
  let best = null;

  for (const preparedLevel of preparedLevels) {
    const result = comparePreparedLevels(preparedLevel, candidate);

    if (!result) {
      continue;
    }

    if (!best || result.percent > best.percent) {
      best = {
        ...result,
        level: preparedLevel.level,
      };
    }
  }

  return best;
}

module.exports = {
  comparePreparedLevels,
  mostSimilarPreparedLevel,
  prepareLevelForSimilarity,
};
