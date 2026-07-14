import { Chess, Color, Move, PieceSymbol } from 'chess.js';

const mateScore = 100000;
const files = 'abcdefgh';

const pieceValue: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 335,
  r: 500,
  q: 930,
  k: 0,
};

const pieceSquareTables: Record<PieceSymbol, number[]> = {
  p: [
    0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 55, 55, 50, 50, 50, 12, 12, 22, 34, 34,
    22, 12, 12, 6, 6, 14, 28, 28, 14, 6, 6, 2, 2, 8, 22, 22, 8, 2, 2, 4, -4,
    -12, 0, 0, -12, -4, 4, 4, 10, 10, -20, -20, 10, 10, 4, 0, 0, 0, 0, 0, 0, 0,
    0,
  ],
  n: [
    -50, -34, -28, -28, -28, -28, -34, -50, -34, -18, 0, 8, 8, 0, -18, -34, -28,
    8, 18, 24, 24, 18, 8, -28, -28, 0, 24, 32, 32, 24, 0, -28, -28, 8, 24, 32,
    32, 24, 8, -28, -28, 0, 18, 24, 24, 18, 0, -28, -34, -18, 0, 0, 0, 0, -18,
    -34, -50, -34, -28, -28, -28, -28, -34, -50,
  ],
  b: [
    -20, -10, -10, -10, -10, -10, -10, -20, -10, 8, 0, 0, 0, 0, 8, -10, -10, 12,
    12, 16, 16, 12, 12, -10, -10, 0, 16, 20, 20, 16, 0, -10, -10, 8, 16, 20, 20,
    16, 8, -10, -10, 0, 12, 16, 16, 12, 0, -10, -10, 0, 0, 0, 0, 0, 0, -10, -20,
    -10, -10, -10, -10, -10, -10, -20,
  ],
  r: [
    0, 0, 0, 8, 8, 0, 0, 0, 8, 12, 12, 14, 14, 12, 12, 8, -4, 0, 0, 0, 0, 0, 0,
    -4, -4, 0, 0, 0, 0, 0, 0, -4, -4, 0, 0, 0, 0, 0, 0, -4, -4, 0, 0, 0, 0, 0,
    0, -4, -4, 0, 0, 0, 0, 0, 0, -4, 0, 0, 0, 8, 8, 0, 0, 0,
  ],
  q: [
    -20, -10, -10, -4, -4, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 6,
    8, 8, 6, 0, -10, -4, 0, 8, 10, 10, 8, 0, -4, 0, 0, 8, 10, 10, 8, 0, -4, -10,
    6, 6, 8, 8, 6, 0, -10, -10, 0, 6, 0, 0, 0, 0, -10, -20, -10, -10, -4, -4,
    -10, -10, -20,
  ],
  k: [
    -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40,
    -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40,
    -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20,
    -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20,
  ],
};

type SearchProfile = {
  depth: number;
  mistakeMaxRank: number;
  mistakeRate: number;
  noise: number;
  timeMs: number;
};

function moveToUci(move: Move): string {
  return `${move.from}${move.to}${move.promotion ?? ''}`;
}

function getSearchProfile(botElo: number): SearchProfile {
  if (botElo < 600) {
    return {
      depth: 1,
      mistakeMaxRank: 6,
      mistakeRate: 0.44,
      noise: 140,
      timeMs: 30,
    };
  }

  if (botElo < 900) {
    return {
      depth: 1,
      mistakeMaxRank: 5,
      mistakeRate: 0.32,
      noise: 95,
      timeMs: 45,
    };
  }

  if (botElo < 1200) {
    return {
      depth: 2,
      mistakeMaxRank: 4,
      mistakeRate: 0.2,
      noise: 50,
      timeMs: 80,
    };
  }

  if (botElo < 1600) {
    return {
      depth: 2,
      mistakeMaxRank: 3,
      mistakeRate: 0.12,
      noise: 30,
      timeMs: 110,
    };
  }

  if (botElo < 2000) {
    return {
      depth: 2,
      mistakeMaxRank: 3,
      mistakeRate: 0.07,
      noise: 18,
      timeMs: 150,
    };
  }

  if (botElo < 2400) {
    return {
      depth: 3,
      mistakeMaxRank: 2,
      mistakeRate: 0.04,
      noise: 10,
      timeMs: 220,
    };
  }

  if (botElo < 2800) {
    return {
      depth: 3,
      mistakeMaxRank: 2,
      mistakeRate: 0.02,
      noise: 5,
      timeMs: 300,
    };
  }

  if (botElo < 3200) {
    return {
      depth: 4,
      mistakeMaxRank: 1,
      mistakeRate: 0.008,
      noise: 2,
      timeMs: 430,
    };
  }

  return {
    depth: 4,
    mistakeMaxRank: 1,
    mistakeRate: 0,
    noise: 0,
    timeMs: 650,
  };
}

function squareIndex(square: string, color: Color): number {
  const fileIndex = files.indexOf(square[0]);
  const rank = Number(square[1]);
  const whiteIndex = (8 - rank) * 8 + fileIndex;

  return color === 'w' ? whiteIndex : 63 - whiteIndex;
}

function evaluateForBot(game: Chess, botColor: Color): number {
  if (game.isCheckmate()) {
    return game.turn() === botColor ? -mateScore : mateScore;
  }

  if (game.isDraw()) {
    return 0;
  }

  let score = 0;

  for (const row of game.board()) {
    for (const piece of row) {
      if (!piece) {
        continue;
      }

      const tableScore =
        pieceSquareTables[piece.type][squareIndex(piece.square, piece.color)];
      const pieceScore = pieceValue[piece.type] + tableScore;
      score += piece.color === botColor ? pieceScore : -pieceScore;
    }
  }

  const sideToMove = game.turn();
  const mobility = game.moves().length * 2;
  score += sideToMove === botColor ? mobility : -mobility;

  if (game.isCheck()) {
    score += sideToMove === botColor ? -28 : 28;
  }

  return score;
}

function moveOrderScore(move: Move): number {
  let score = 0;

  if (move.captured) {
    score += pieceValue[move.captured] * 10 - pieceValue[move.piece];
  }

  if (move.promotion) {
    score += pieceValue[move.promotion] + 600;
  }

  if (move.san.includes('+')) {
    score += 90;
  }

  if (move.san.includes('#')) {
    score += mateScore;
  }

  if (move.flags.includes('k') || move.flags.includes('q')) {
    score += 18;
  }

  return score;
}

function getOrderedMoves(game: Chess): Move[] {
  return game
    .moves({ verbose: true })
    .sort((a, b) => moveOrderScore(b) - moveOrderScore(a));
}

function search(
  game: Chess,
  depth: number,
  alpha: number,
  beta: number,
  botColor: Color,
  deadline: number,
): number {
  if (Date.now() > deadline || depth === 0 || game.isGameOver()) {
    return evaluateForBot(game, botColor);
  }

  const maximizing = game.turn() === botColor;
  const moves = getOrderedMoves(game);

  if (!moves.length) {
    return evaluateForBot(game, botColor);
  }

  if (maximizing) {
    let best = -Infinity;

    for (const move of moves) {
      game.move(move);
      best = Math.max(
        best,
        search(game, depth - 1, alpha, beta, botColor, deadline),
      );
      game.undo();
      alpha = Math.max(alpha, best);

      if (alpha >= beta) {
        break;
      }
    }

    return best;
  }

  let best = Infinity;

  for (const move of moves) {
    game.move(move);
    best = Math.min(
      best,
      search(game, depth - 1, alpha, beta, botColor, deadline),
    );
    game.undo();
    beta = Math.min(beta, best);

    if (alpha >= beta) {
      break;
    }
  }

  return best;
}

function chooseMoveWithProfile(
  fen: string,
  profile: SearchProfile,
  allowMistake: boolean,
): string | null {
  const game = new Chess(fen);
  const moves = getOrderedMoves(game);

  if (!moves.length) {
    return null;
  }

  const botColor = game.turn();
  const deadline = Date.now() + profile.timeMs;
  const scoredMoves = moves.map(move => {
    game.move(move);
    const score = search(
      game,
      profile.depth - 1,
      -Infinity,
      Infinity,
      botColor,
      deadline,
    );
    game.undo();

    return {
      move,
      score: score + Math.random() * profile.noise,
    };
  });

  scoredMoves.sort((a, b) => b.score - a.score);

  if (
    allowMistake &&
    Math.random() < profile.mistakeRate &&
    scoredMoves.length > 1
  ) {
    const fallbackIndex = Math.min(
      scoredMoves.length - 1,
      1 +
        Math.floor(
          Math.random() *
            Math.min(profile.mistakeMaxRank, scoredMoves.length - 1),
        ),
    );

    return moveToUci(scoredMoves[fallbackIndex].move);
  }

  return moveToUci(scoredMoves[0].move);
}

function chooseImmediateMate(game: Chess): string | null {
  for (const move of getOrderedMoves(game)) {
    game.move(move);
    const isMate = game.isCheckmate();
    game.undo();

    if (isMate) {
      return moveToUci(move);
    }
  }

  return null;
}

function getBestOpponentCaptureValue(game: Chess): number {
  return game
    .moves({ verbose: true })
    .reduce(
      (bestValue, move) =>
        move.captured
          ? Math.max(
              bestValue,
              pieceValue[move.captured] - pieceValue[move.piece] * 0.12,
            )
          : bestValue,
      0,
    );
}

function chooseStrongFallbackMove(fen: string): string | null {
  const game = new Chess(fen);
  const immediateMate = chooseImmediateMate(game);

  if (immediateMate) {
    return immediateMate;
  }

  const moves = getOrderedMoves(game);

  if (!moves.length) {
    return null;
  }

  const botColor = game.turn();
  const deadline = Date.now() + 180;
  const scoredMoves = moves.map(move => {
    game.move(move);

    if (game.isCheckmate()) {
      game.undo();
      return { move, score: mateScore };
    }

    const score =
      search(game, 2, -Infinity, Infinity, botColor, deadline) -
      getBestOpponentCaptureValue(game) * 0.75;

    game.undo();
    return { move, score };
  });

  scoredMoves.sort((a, b) => b.score - a.score);
  return moveToUci(scoredMoves[0].move);
}

export function chooseFallbackMove(fen: string, botElo = 1200): string | null {
  return chooseMoveWithProfile(fen, getSearchProfile(botElo), true);
}

export function chooseBestMove(fen: string): string | null {
  return chooseStrongFallbackMove(fen);
}
