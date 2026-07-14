import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, Color, PieceSymbol, Square } from 'chess.js';

import { chooseBestMove, chooseFallbackMove } from './fallbackBot';
import { identifyOpening, splitUciMove } from './openings';
import { useStockfishEngine } from './stockfishEngine';

type LastMove = {
  from: Square;
  to: Square;
};

export type SuggestedMove = LastMove;

export type PromotionChoice = 'b' | 'n' | 'q' | 'r';

export type PendingPromotion = LastMove & {
  color: PlayerColor;
};

export type LastMoveEvent = {
  id: number;
  kind: 'capture' | 'check' | 'checkmate' | 'move';
};

export type PlayerColor = 'w' | 'b';

export type BoardSquare = {
  square: Square;
  isLight: boolean;
  piece: {
    color: Color;
    type: PieceSymbol;
  } | null;
};

export type GameResult = {
  outcome: 'win' | 'loss' | 'draw';
  title: string;
  message: string;
} | null;

type MoveRecord = {
  captured?: {
    color: Color;
    type: PieceSymbol;
  };
  san: string;
};

const pieceValue: Record<PieceSymbol, number> = {
  b: 3,
  k: 0,
  n: 3,
  p: 1,
  q: 9,
  r: 5,
};

function buildBoard(game: Chess, playerColor: PlayerColor): BoardSquare[] {
  const squares = game.board().flatMap((rank, rankIndex) =>
    rank.map((piece, fileIndex) => {
      const file = 'abcdefgh'[fileIndex];
      const rankNumber = 8 - rankIndex;

      return {
        square: `${file}${rankNumber}` as Square,
        isLight: (rankIndex + fileIndex) % 2 === 0,
        piece,
      };
    }),
  );

  return playerColor === 'b' ? squares.reverse() : squares;
}

function getGameStatus(
  game: Chess,
  isBotThinking: boolean,
  playerColor: PlayerColor,
): string {
  if (game.isCheckmate()) {
    return game.turn() === playerColor
      ? 'Jaque mate. Gana el bot.'
      : 'Jaque mate. Ganaste.';
  }

  if (game.isDraw()) {
    return 'Tablas. Reinicia e intenta otra línea.';
  }

  if (game.isCheck()) {
    return game.turn() === playerColor
      ? 'Tu rey está en jaque.'
      : 'Bot en jaque.';
  }

  if (isBotThinking) {
    return 'Bot pensando...';
  }

  return game.turn() === playerColor ? 'Tu turno.' : 'Turno del bot.';
}

function getGameResult(game: Chess, playerColor: PlayerColor): GameResult {
  if (game.isCheckmate()) {
    const didPlayerWin = game.turn() !== playerColor;

    return didPlayerWin
      ? {
          outcome: 'win',
          title: 'Ganaste',
          message: 'Buen mate. La partida es tuya.',
        }
      : {
          outcome: 'loss',
          title: 'Perdiste',
          message: 'El bot encontró mate. Dale otra.',
        };
  }

  if (game.isDraw()) {
    return {
      outcome: 'draw',
      title: 'Tablas',
      message: 'La partida terminó en empate.',
    };
  }

  return null;
}

function playUciMove(game: Chess, uciMove: string) {
  const from = uciMove.slice(0, 2) as Square;
  const to = uciMove.slice(2, 4) as Square;
  const promotion = uciMove[4] as PieceSymbol | undefined;

  return game.move({
    from,
    to,
    promotion,
  });
}

function isPromotionMove(game: Chess, from: Square, to: Square): boolean {
  const piece = game.get(from);

  if (piece?.type !== 'p') {
    return false;
  }

  return game
    .moves({
      square: from,
      verbose: true,
    })
    .some(move => move.to === to && Boolean(move.promotion));
}

function createMoveRecord(move: {
  captured?: PieceSymbol;
  color: Color;
  san: string;
}): MoveRecord {
  return {
    captured: move.captured
      ? {
          color: move.color === 'w' ? 'b' : 'w',
          type: move.captured,
        }
      : undefined,
    san: move.san,
  };
}

const initialFen = new Chess().fen();
const botMoveDelayMs = 2000;
const botMoveDelayAfterCheckMs = 2200;
const hintSearchTimeMs = 900;

function wait(ms: number): Promise<void> {
  return new Promise(resolve => {
    setTimeout(resolve, ms);
  });
}

export function useOfflineClassicGame(
  botElo: number,
  playerColor: PlayerColor,
) {
  const [fen, setFen] = useState(initialFen);
  const [fenHistory, setFenHistory] = useState<string[]>([initialFen]);
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [lastMove, setLastMove] = useState<LastMove | null>(null);
  const [lastMoveEvent, setLastMoveEvent] = useState<LastMoveEvent | null>(
    null,
  );
  const [moveHistory, setMoveHistory] = useState<MoveRecord[]>([]);
  const [isBotThinking, setIsBotThinking] = useState(false);
  const [isHintThinking, setIsHintThinking] = useState(false);
  const [suggestedMove, setSuggestedMove] = useState<SuggestedMove | null>(
    null,
  );
  const [pendingPromotion, setPendingPromotion] =
    useState<PendingPromotion | null>(null);
  const hintRequestId = useRef(0);
  const { requestBestMove } = useStockfishEngine();
  const botColor: PlayerColor = playerColor === 'w' ? 'b' : 'w';

  const game = useMemo(() => new Chess(fen), [fen]);
  const sanHistory = useMemo(
    () => moveHistory.map(record => record.san),
    [moveHistory],
  );
  const opening = useMemo(() => identifyOpening(sanHistory), [sanHistory]);
  const board = useMemo(
    () => buildBoard(game, playerColor),
    [game, playerColor],
  );
  const legalTargets = useMemo(() => {
    if (!selectedSquare) {
      return [];
    }

    return game
      .moves({ square: selectedSquare, verbose: true })
      .map(move => move.to);
  }, [game, selectedSquare]);

  const resetGame = useCallback(() => {
    hintRequestId.current += 1;
    setFen(initialFen);
    setFenHistory([initialFen]);
    setSelectedSquare(null);
    setLastMove(null);
    setLastMoveEvent(null);
    setMoveHistory([]);
    setIsBotThinking(false);
    setIsHintThinking(false);
    setSuggestedMove(null);
    setPendingPromotion(null);
  }, []);

  const registerMoveSound = useCallback(
    (nextGame: Chess, move: { captured?: PieceSymbol }) => {
      setLastMoveEvent(currentEvent => ({
        id: (currentEvent?.id ?? 0) + 1,
        kind: nextGame.isCheckmate()
          ? 'checkmate'
          : nextGame.isCheck()
          ? 'check'
          : move.captured
          ? 'capture'
          : 'move',
      }));
    },
    [],
  );

  const undoLastMove = useCallback(() => {
    if (isBotThinking || fenHistory.length <= 1) {
      return;
    }

    const currentGame = new Chess(fenHistory[fenHistory.length - 1]);
    const shouldUndoPlayerTurn =
      currentGame.turn() === playerColor && fenHistory.length > 2;
    const stepsBack = shouldUndoPlayerTurn ? 2 : 1;
    const targetIndex = Math.max(0, fenHistory.length - 1 - stepsBack);
    const nextFenHistory = fenHistory.slice(0, targetIndex + 1);
    const nextFen = nextFenHistory[nextFenHistory.length - 1] ?? initialFen;

    hintRequestId.current += 1;
    setFen(nextFen);
    setFenHistory(nextFenHistory);
    setSelectedSquare(null);
    setLastMove(null);
    setLastMoveEvent(null);
    setSuggestedMove(null);
    setIsHintThinking(false);
    setPendingPromotion(null);
    setMoveHistory(currentHistory =>
      currentHistory.slice(0, Math.max(0, nextFenHistory.length - 1)),
    );
    setIsBotThinking(false);
  }, [fenHistory, isBotThinking, playerColor]);

  const getSuggestedMove = useCallback(() => suggestedMove, [suggestedMove]);

  const canRequestHint =
    game.turn() === playerColor &&
    !game.isGameOver() &&
    !isBotThinking &&
    !pendingPromotion;

  const requestSuggestedMove = useCallback(async () => {
    if (suggestedMove) {
      return suggestedMove;
    }

    const currentGame = new Chess(fen);

    if (
      currentGame.turn() !== playerColor ||
      currentGame.isGameOver() ||
      isBotThinking ||
      pendingPromotion ||
      isHintThinking
    ) {
      return null;
    }

    const requestId = hintRequestId.current + 1;
    hintRequestId.current = requestId;

    setIsHintThinking(true);

    try {
      const stockfishMove = await requestBestMove(fen, {
        botElo: 3200,
        maxStrength: true,
        moveTimeMs: hintSearchTimeMs,
        priority: 'hint',
      });
      const move = stockfishMove ?? chooseBestMove(fen);

      if (hintRequestId.current !== requestId || !move) {
        return null;
      }

      const nextSuggestedMove = splitUciMove(move);
      setSuggestedMove(nextSuggestedMove);
      return nextSuggestedMove;
    } finally {
      if (hintRequestId.current === requestId) {
        setIsHintThinking(false);
      }
    }
  }, [
    fen,
    isBotThinking,
    isHintThinking,
    pendingPromotion,
    playerColor,
    requestBestMove,
    suggestedMove,
  ]);

  const playHumanMove = useCallback(
    (square: Square) => {
      if (
        pendingPromotion ||
        game.turn() !== playerColor ||
        game.isGameOver() ||
        isBotThinking
      ) {
        return;
      }

      const tappedPiece = game.get(square);

      if (!selectedSquare) {
        if (tappedPiece?.color === playerColor) {
          setSelectedSquare(square);
        }

        return;
      }

      if (selectedSquare === square) {
        setSelectedSquare(null);
        return;
      }

      if (tappedPiece?.color === playerColor) {
        setSelectedSquare(square);
        return;
      }

      const nextGame = new Chess(fen);

      if (isPromotionMove(nextGame, selectedSquare, square)) {
        setPendingPromotion({
          color: playerColor,
          from: selectedSquare,
          to: square,
        });
        setSelectedSquare(null);
        return;
      }

      try {
        const move = nextGame.move({
          from: selectedSquare,
          to: square,
        });
        const nextFen = nextGame.fen();

        hintRequestId.current += 1;
        setFen(nextFen);
        setFenHistory(currentHistory => [...currentHistory, nextFen]);
        setLastMove({ from: move.from, to: move.to });
        registerMoveSound(nextGame, move);
        setSuggestedMove(null);
        setIsHintThinking(false);
        setMoveHistory(currentHistory => [
          ...currentHistory,
          createMoveRecord(move),
        ]);
        setSelectedSquare(null);
      } catch {
        setSelectedSquare(null);
      }
    },
    [
      fen,
      game,
      isBotThinking,
      pendingPromotion,
      playerColor,
      registerMoveSound,
      selectedSquare,
    ],
  );

  const completePromotion = useCallback(
    (promotion: PromotionChoice) => {
      if (!pendingPromotion || game.turn() !== playerColor || isBotThinking) {
        return;
      }

      const nextGame = new Chess(fen);

      try {
        const move = nextGame.move({
          from: pendingPromotion.from,
          to: pendingPromotion.to,
          promotion,
        });
        const nextFen = nextGame.fen();

        hintRequestId.current += 1;
        setFen(nextFen);
        setFenHistory(currentHistory => [...currentHistory, nextFen]);
        setLastMove({ from: move.from, to: move.to });
        registerMoveSound(nextGame, move);
        setSuggestedMove(null);
        setIsHintThinking(false);
        setPendingPromotion(null);
        setMoveHistory(currentHistory => [
          ...currentHistory,
          createMoveRecord(move),
        ]);
        setSelectedSquare(null);
      } catch {
        setPendingPromotion(null);
        setSelectedSquare(null);
      }
    },
    [
      fen,
      game,
      isBotThinking,
      pendingPromotion,
      playerColor,
      registerMoveSound,
    ],
  );

  useEffect(() => {
    const currentGame = new Chess(fen);

    if (currentGame.turn() !== botColor || currentGame.isGameOver()) {
      return;
    }

    let isCancelled = false;
    setIsBotThinking(true);
    const nextBotMoveDelay = currentGame.isCheck()
      ? botMoveDelayAfterCheckMs
      : botMoveDelayMs;
    const botMove = (async () => {
      const move = chooseFallbackMove(fen, botElo);

      await wait(nextBotMoveDelay);

      if (isCancelled) {
        return;
      }

      setIsBotThinking(false);

      if (!move) {
        return;
      }

      const nextGame = new Chess(fen);

      try {
        const playedMove = playUciMove(nextGame, move);
        const nextFen = nextGame.fen();

        hintRequestId.current += 1;
        setFen(nextFen);
        setFenHistory(currentHistory => [...currentHistory, nextFen]);
        setLastMove({ from: playedMove.from, to: playedMove.to });
        registerMoveSound(nextGame, playedMove);
        setMoveHistory(currentHistory => [
          ...currentHistory,
          createMoveRecord(playedMove),
        ]);
      } catch {
        const fallbackMove = chooseFallbackMove(fen, botElo);

        if (!fallbackMove) {
          return;
        }

        const fallbackGame = new Chess(fen);
        const playedMove = playUciMove(fallbackGame, fallbackMove);
        const nextFen = fallbackGame.fen();

        hintRequestId.current += 1;
        setFen(nextFen);
        setFenHistory(currentHistory => [...currentHistory, nextFen]);
        setLastMove({ from: playedMove.from, to: playedMove.to });
        registerMoveSound(fallbackGame, playedMove);
        setMoveHistory(currentHistory => [
          ...currentHistory,
          createMoveRecord(playedMove),
        ]);
      }
    })();

    return () => {
      isCancelled = true;
      void botMove;
      setIsBotThinking(false);
    };
  }, [botColor, botElo, fen, registerMoveSound]);

  return {
    activeTurn: game.turn(),
    board,
    canUndoMove: fenHistory.length > 1 && !isBotThinking,
    canRequestHint,
    capturedByBot: moveHistory
      .filter(record => record.captured?.color === playerColor)
      .map(record => record.captured?.type)
      .filter((piece): piece is PieceSymbol => Boolean(piece)),
    capturedByPlayer: moveHistory
      .filter(record => record.captured?.color === botColor)
      .map(record => record.captured?.type)
      .filter((piece): piece is PieceSymbol => Boolean(piece)),
    engineName: 'Arena Bot',
    gameResult: getGameResult(game, playerColor),
    getSuggestedMove,
    materialAdvantage: moveHistory.reduce((score, record) => {
      if (!record.captured) {
        return score;
      }

      const value = pieceValue[record.captured.type];
      return score + (record.captured.color === botColor ? value : -value);
    }, 0),
    history: sanHistory,
    isBotInCheck: game.isCheck() && game.turn() === botColor,
    isBotThinking,
    isHintThinking,
    isPlayerInCheck: game.isCheck() && game.turn() === playerColor,
    lastMove,
    lastMoveEvent,
    legalTargets,
    completePromotion,
    pendingPromotion,
    playHumanMove,
    requestSuggestedMove,
    resetGame,
    selectedSquare,
    suggestedMove,
    openingName: opening ? opening.name : 'Por definir',
    status: getGameStatus(game, isBotThinking, playerColor),
    undoLastMove,
  };
}
