import { Chess, Square } from 'chess.js';

export type OpeningMatch = {
  eco: string;
  name: string;
  ply: number;
};

type OpeningLine = {
  eco: string;
  name: string;
  moves: readonly string[];
};

const openingLines: readonly OpeningLine[] = [
  { eco: 'B20', name: 'Sicilian Defense', moves: ['e4', 'c5'] },
  { eco: 'C20', name: "King's Pawn Game", moves: ['e4', 'e5'] },
  { eco: 'B10', name: 'Caro-Kann Defense', moves: ['e4', 'c6'] },
  { eco: 'C00', name: 'French Defense', moves: ['e4', 'e6'] },
  { eco: 'B01', name: 'Scandinavian Defense', moves: ['e4', 'd5'] },
  { eco: 'B02', name: 'Alekhine Defense', moves: ['e4', 'Nf6'] },
  { eco: 'D00', name: "Queen's Pawn Game", moves: ['d4', 'd5'] },
  { eco: 'A45', name: 'Indian Defense', moves: ['d4', 'Nf6'] },
  { eco: 'A40', name: 'English Defense', moves: ['d4', 'b6'] },
  { eco: 'A80', name: 'Dutch Defense', moves: ['d4', 'f5'] },
  { eco: 'A10', name: 'English Opening', moves: ['c4', 'e5'] },
  { eco: 'A30', name: 'English Opening: Symmetrical', moves: ['c4', 'c5'] },
  { eco: 'A15', name: 'English Opening: Anglo-Indian', moves: ['c4', 'Nf6'] },
  { eco: 'A04', name: 'Zukertort Opening', moves: ['Nf3', 'd5'] },
  { eco: 'A05', name: 'Zukertort Opening', moves: ['Nf3', 'Nf6'] },
  { eco: 'A01', name: 'Nimzo-Larsen Attack', moves: ['b3', 'd5'] },
  { eco: 'A02', name: 'Bird Opening', moves: ['f4', 'd5'] },
  { eco: 'B00', name: "King's Pawn Game", moves: ['e4'] },
  { eco: 'A40', name: "Queen's Pawn Game", moves: ['d4'] },
  { eco: 'A10', name: 'English Opening', moves: ['c4'] },
  { eco: 'A04', name: 'Zukertort Opening', moves: ['Nf3'] },
];

const preferredFirstMoves = ['e4', 'd4', 'Nf3', 'c4'];

function cleanSan(move: string): string {
  return move.replace(/[!?]+$/g, '');
}

function isPrefix(
  history: readonly string[],
  line: readonly string[],
): boolean {
  if (history.length > line.length) {
    return false;
  }

  return history.every((move, index) => cleanSan(move) === line[index]);
}

function moveSanToUci(fen: string, san: string): string | null {
  const game = new Chess(fen);

  try {
    const move = game.move(san);

    return `${move.from}${move.to}${move.promotion ?? ''}`;
  } catch {
    return null;
  }
}

export function identifyOpening(
  history: readonly string[],
): OpeningMatch | null {
  let bestMatch: OpeningMatch | null = null;

  for (const line of openingLines) {
    if (line.moves.length > history.length || !isPrefix(line.moves, history)) {
      continue;
    }

    if (!bestMatch || line.moves.length > bestMatch.ply) {
      bestMatch = {
        eco: line.eco,
        name: line.name,
        ply: line.moves.length,
      };
    }
  }

  return bestMatch;
}

export function chooseOpeningMove(
  fen: string,
  history: readonly string[],
): string | null {
  if (history.length >= 2) {
    return null;
  }

  const candidates =
    history.length === 0
      ? preferredFirstMoves
      : openingLines
          .filter(line => isPrefix(history, line.moves))
          .map(line => line.moves[history.length])
          .filter((move): move is string => Boolean(move));

  const uniqueCandidates = Array.from(new Set(candidates));

  while (uniqueCandidates.length) {
    const index = Math.floor(Math.random() * uniqueCandidates.length);
    const san = uniqueCandidates.splice(index, 1)[0];
    const uciMove = moveSanToUci(fen, san);

    if (uciMove) {
      return uciMove;
    }
  }

  return null;
}

export function splitUciMove(uciMove: string) {
  return {
    from: uciMove.slice(0, 2) as Square,
    to: uciMove.slice(2, 4) as Square,
  };
}
