import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import type { ImageSourcePropType } from 'react-native';
import { FlashList, useMappingHelper } from '@shopify/flash-list';
import { ArrowLeft, Target } from 'lucide-react-native';

import blackKing from '../assets/skin1/black_king.png';
import blackBishop from '../assets/skin1/black_bishop.png';
import blackKnight from '../assets/skin1/black_knight.png';
import blackPawn from '../assets/skin1/black_pawn.png';
import blackQueen from '../assets/skin1/black_queen.png';
import blackRook from '../assets/skin1/black_rook.png';
import whiteBishop from '../assets/skin1/white_bishop.png';
import whiteKing from '../assets/skin1/white_king.png';
import whiteKnight from '../assets/skin1/white_knight.png';
import whitePawn from '../assets/skin1/white_pawn.png';
import whiteQueen from '../assets/skin1/white_queen.png';
import whiteRook from '../assets/skin1/white_rook.png';
import problemCoinIcon from '../assets/problems/icon_coin.png';
import problemHintIcon from '../assets/problems/icon_hint.png';
import problemLevelsIcon from '../assets/problems/icon_levels.png';
import problemMovesIcon from '../assets/problems/icon_moves.png';
import problemUndoIcon from '../assets/problems/icon_undo.png';
import { useChessSounds } from '../audio/useChessSounds';
import {
  applyMove,
  chooseEnemyResponse,
  expectedPlayerMove,
  expectedScriptedEnemyMove,
  initialPieces,
  isCheckmate,
  isInCheck,
  legalMovesForPiece,
  moveWithCapture,
  normalizeSide,
  objectiveKind,
  otherSide,
  playerMoveLimit,
  playerSideOf,
  sameFullMove,
  sameMove,
} from '../chess/pocketLevelEngine';
import type {
  EnemyResponse,
  LevelMove,
  LevelPieceName,
  PocketLevel,
  RuntimePiece,
} from '../chess/pocketLevelEngine';
import {
  getPocketLevelByIndex,
  pocketLevelCatalog,
  pocketLevelCount,
} from '../levels/pocketLevels';

type LevelStatKey = 'attempts' | 'hints' | 'mistakes' | 'wins';
type LevelStats = Record<LevelStatKey, number>;
type PieceGlyph = 'b' | 'k' | 'n' | 'p' | 'q' | 'r';
type PlayStatus = 'failed' | 'playing' | 'responding' | 'success' | 'warning';
type PuzzleHistorySnapshot = {
  hintedMove: LevelMove | null;
  lastMove: LevelMove | null;
  pieces: RuntimePiece[];
  playerMovesUsed: number;
  plyIndex: number;
  selectedPieceId: string | null;
  status: PlayStatus;
  statusMessage: string;
};

const levelGridColumns = 5;
const levelGridColumnIndexes = Array.from(
  { length: levelGridColumns },
  (_, columnIndex) => columnIndex,
);
const initialVisibleLevelRows = 9;
const levelMapTransitionDuration = 220;
const problemGoldCoinBalance = 320;
const visibleLevelRowsBatch = 5;
const victoryAutoAdvanceDelay = 3000;
const victoryAnimationDuration = 2800;
const victoryConfetti = [
  { color: '#F8D56B', left: 5, drift: -26, delay: 0, rotate: '-38deg', size: 10 },
  { color: '#48C78E', left: 9, drift: 18, delay: 0.08, rotate: '52deg', size: 7 },
  { color: '#0B63F6', left: 14, drift: -14, delay: 0.04, rotate: '76deg', size: 9 },
  { color: '#FF7A70', left: 18, drift: 28, delay: 0.14, rotate: '-64deg', size: 8 },
  { color: '#FFFFFF', left: 22, drift: -22, delay: 0.02, rotate: '36deg', size: 6 },
  { color: '#F8D56B', left: 27, drift: 24, delay: 0.18, rotate: '-88deg', size: 11 },
  { color: '#48C78E', left: 31, drift: -30, delay: 0.1, rotate: '68deg', size: 8 },
  { color: '#0B63F6', left: 35, drift: 16, delay: 0.22, rotate: '-42deg', size: 7 },
  { color: '#FF7A70', left: 40, drift: -20, delay: 0.06, rotate: '58deg', size: 10 },
  { color: '#FFFFFF', left: 44, drift: 26, delay: 0.16, rotate: '-24deg', size: 7 },
  { color: '#F8D56B', left: 49, drift: -18, delay: 0.26, rotate: '92deg', size: 9 },
  { color: '#48C78E', left: 53, drift: 32, delay: 0.12, rotate: '-76deg', size: 11 },
  { color: '#0B63F6', left: 57, drift: -24, delay: 0.2, rotate: '46deg', size: 8 },
  { color: '#FF7A70', left: 62, drift: 14, delay: 0.05, rotate: '-58deg', size: 7 },
  { color: '#FFFFFF', left: 66, drift: -28, delay: 0.24, rotate: '32deg', size: 9 },
  { color: '#F8D56B', left: 70, drift: 22, delay: 0.1, rotate: '-96deg', size: 8 },
  { color: '#48C78E', left: 75, drift: -18, delay: 0.3, rotate: '62deg', size: 10 },
  { color: '#0B63F6', left: 79, drift: 26, delay: 0.18, rotate: '-44deg', size: 6 },
  { color: '#FF7A70', left: 83, drift: -32, delay: 0.08, rotate: '84deg', size: 9 },
  { color: '#FFFFFF', left: 88, drift: 18, delay: 0.28, rotate: '-34deg', size: 7 },
  { color: '#F8D56B', left: 92, drift: -24, delay: 0.15, rotate: '74deg', size: 11 },
  { color: '#48C78E', left: 96, drift: 12, delay: 0.34, rotate: '-68deg', size: 8 },
  { color: '#0B63F6', left: 12, drift: 36, delay: 0.38, rotate: '116deg', size: 6 },
  { color: '#FF7A70', left: 24, drift: -36, delay: 0.42, rotate: '-108deg', size: 7 },
  { color: '#FFFFFF', left: 37, drift: 30, delay: 0.36, rotate: '96deg', size: 6 },
  { color: '#F8D56B', left: 59, drift: -34, delay: 0.44, rotate: '-118deg', size: 7 },
  { color: '#48C78E', left: 72, drift: 34, delay: 0.4, rotate: '104deg', size: 6 },
  { color: '#0B63F6', left: 86, drift: -30, delay: 0.46, rotate: '-92deg', size: 8 },
];

const pieceTypeMap: Record<LevelPieceName, PieceGlyph> = {
  bishop: 'b',
  king: 'k',
  knight: 'n',
  pawn: 'p',
  queen: 'q',
  rook: 'r',
};

const pieceImages: Record<
  'b' | 'w',
  Record<PieceGlyph, ImageSourcePropType>
> = {
  b: {
    b: blackBishop,
    k: blackKing,
    n: blackKnight,
    p: blackPawn,
    q: blackQueen,
    r: blackRook,
  },
  w: {
    b: whiteBishop,
    k: whiteKing,
    n: whiteKnight,
    p: whitePawn,
    q: whiteQueen,
    r: whiteRook,
  },
};

function objectiveMet(level: PocketLevel, pieces: RuntimePiece[]): boolean {
  const defenderSide = otherSide(playerSideOf(level));
  return objectiveKind(level) === 'checkmate'
    ? isCheckmate(level, pieces, defenderSide)
    : isInCheck(level, pieces, defenderSide);
}

function isTopRankZero(level: PocketLevel): boolean {
  return /y\s*=\s*0\s+arriba/i.test(
    level.coordinate_system?.orientation ?? '',
  );
}

function responseSourceLabel(source: EnemyResponse['source']): string {
  if (source === 'generated') {
    return 'Defensa blindada';
  }

  if (source === 'scripted') {
    return 'Linea rival';
  }

  return 'Motor defensivo';
}

function cloneRuntimePieces(pieces: RuntimePiece[]): RuntimePiece[] {
  return pieces.map(piece => ({ ...piece }));
}

const emptyStats: LevelStats = {
  attempts: 0,
  hints: 0,
  mistakes: 0,
  wins: 0,
};

const difficultyLegend = ['facil', 'medio', 'dificil'];

function difficultyLabel(difficulty: string): string {
  const normalized = difficulty.toLowerCase();

  if (normalized.includes('facil')) {
    return 'Fácil';
  }

  if (normalized.includes('medio')) {
    return 'Medio';
  }

  return 'Difícil';
}

function difficultyColor(difficulty: string): string {
  const normalized = difficulty.toLowerCase();

  if (normalized.includes('facil')) {
    return '#48C78E';
  }

  if (normalized.includes('medio')) {
    return '#F8D56B';
  }

  return '#FF7A70';
}

function difficultySoftColor(difficulty: string): string {
  const normalized = difficulty.toLowerCase();

  if (normalized.includes('facil')) {
    return 'rgba(72, 199, 142, 0.13)';
  }

  if (normalized.includes('medio')) {
    return 'rgba(248, 213, 107, 0.18)';
  }

  return 'rgba(255, 122, 112, 0.14)';
}

export function ProblemsScreen({
  onBack,
}: {
  onBack: () => void;
}): React.JSX.Element {
  const { height, width } = useWindowDimensions();
  const { playCaptureSound, playCheckSound, playMoveSound } = useChessSounds();
  const { getMappingKey } = useMappingHelper();
  const moveHistory = useRef<PuzzleHistorySnapshot[]>([]);
  const responseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoAdvanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const levelMapTransition = useRef(new Animated.Value(1)).current;
  const victoryProgress = useRef(new Animated.Value(0)).current;
  const levels = pocketLevelCatalog;
  const [activeLevelIndex, setActiveLevelIndex] = useState(0);
  const [activeLevel, setActiveLevel] = useState<PocketLevel | null>(
    () => getPocketLevelByIndex(0) ?? null,
  );
  const [pieces, setPieces] = useState<RuntimePiece[]>(
    activeLevel ? initialPieces(activeLevel) : [],
  );
  const [selectedPieceId, setSelectedPieceId] = useState<string | null>(null);
  const [hintedMove, setHintedMove] = useState<LevelMove | null>(null);
  const [lastMove, setLastMove] = useState<LevelMove | null>(null);
  const [playerMovesUsed, setPlayerMovesUsed] = useState(0);
  const [plyIndex, setPlyIndex] = useState(0);
  const [unlockedLevel, setUnlockedLevel] = useState(1);
  const [status, setStatus] = useState<PlayStatus>('playing');
  const [statusMessage, setStatusMessage] = useState(
    'Encuentra la jugada clave.',
  );
  const [levelStats, setLevelStats] = useState<Record<string, LevelStats>>({});
  const [levelMapOpen, setLevelMapOpen] = useState(false);
  const [visibleLevelRowCount, setVisibleLevelRowCount] = useState(
    initialVisibleLevelRows,
  );

  const playerSide = activeLevel ? playerSideOf(activeLevel) : 'white';
  const selectedPiece = useMemo(
    () => pieces.find(piece => piece.id === selectedPieceId),
    [pieces, selectedPieceId],
  );
  const legalTargets = useMemo(
    () =>
      activeLevel && selectedPiece?.side === playerSide
        ? legalMovesForPiece(activeLevel, selectedPiece, pieces)
        : [],
    [activeLevel, pieces, playerSide, selectedPiece],
  );
  const maxPlayerMoves = activeLevel ? playerMoveLimit(activeLevel) : 1;
  const moveTarget = Math.max(1, maxPlayerMoves);
  const boardSizePx = Math.min(width - 16, 540, Math.max(320, height * 0.54));
  const cellSize = activeLevel
    ? boardSizePx /
      Math.max(activeLevel.board_size.width, activeLevel.board_size.height)
    : 78;
  const boardWidth = activeLevel ? activeLevel.board_size.width * cellSize : 0;
  const boardHeight = activeLevel
    ? activeLevel.board_size.height * cellSize
    : 0;
  const checkedDefender =
    activeLevel && isInCheck(activeLevel, pieces, otherSide(playerSide));
  const activeLevelNumber = activeLevelIndex + 1;
  const topRankZero = activeLevel ? isTopRankZero(activeLevel) : false;
  const topSideLabel = topRankZero ? 'Blancas' : 'Negras';
  const bottomSideLabel = topRankZero ? 'Negras' : 'Blancas';
  const sideToMoveLabel = playerSide === 'white' ? 'Blancas' : 'Negras';
  const canUndoMove = moveHistory.current.length > 0;
  const completedLevelCount = Math.max(
    0,
    Math.min(pocketLevelCount, unlockedLevel - 1),
  );
  const availableLevelCount = Math.min(pocketLevelCount, unlockedLevel);
  const totalLevelRows = Math.ceil(levels.length / levelGridColumns);
  const visibleLevelTotal = Math.min(
    levels.length,
    visibleLevelRowCount * levelGridColumns,
  );
  const levelRowIndexes = useMemo(
    () =>
      Array.from(
        { length: Math.min(visibleLevelRowCount, totalLevelRows) },
        (_, rowIndex) => rowIndex,
      ),
    [totalLevelRows, visibleLevelRowCount],
  );
  const levelMapAnimatedStyle = {
    opacity: levelMapTransition.interpolate({
      inputRange: [0, 1],
      outputRange: [1, 0.96],
    }),
    transform: [
      {
        translateX: levelMapTransition.interpolate({
          inputRange: [0, 1],
          outputRange: [0, Math.min(92, width * 0.24)],
        }),
      },
    ],
  };
  const piecesBySquare = useMemo(() => {
    const nextPiecesBySquare = new Map<string, RuntimePiece>();

    for (const piece of pieces) {
      nextPiecesBySquare.set(`${piece.x}-${piece.y}`, piece);
    }

    return nextPiecesBySquare;
  }, [pieces]);
  const legalTargetSquares = useMemo(
    () => new Set(legalTargets.map(move => `${move.to.x}-${move.to.y}`)),
    [legalTargets],
  );
  const difficultyPillStyle = {
    backgroundColor: difficultySoftColor(activeLevel?.difficulty ?? 'facil'),
    borderColor: difficultyColor(activeLevel?.difficulty ?? 'facil'),
  };
  const difficultyTextStyle = {
    color: difficultyColor(activeLevel?.difficulty ?? 'facil'),
  };

  const bumpLevelStat = (levelId: string, key: LevelStatKey) => {
    setLevelStats(current => {
      const stats = current[levelId] ?? emptyStats;

      return {
        ...current,
        [levelId]: {
          ...stats,
          [key]: stats[key] + 1,
        },
      };
    });
  };

  const clearResponseTimer = () => {
    if (responseTimer.current) {
      clearTimeout(responseTimer.current);
      responseTimer.current = null;
    }
  };

  const clearAutoAdvanceTimer = () => {
    if (autoAdvanceTimer.current) {
      clearTimeout(autoAdvanceTimer.current);
      autoAdvanceTimer.current = null;
    }
  };

  const capturePuzzleSnapshot = (): PuzzleHistorySnapshot => ({
    hintedMove,
    lastMove,
    pieces: cloneRuntimePieces(pieces),
    playerMovesUsed,
    plyIndex,
    selectedPieceId,
    status,
    statusMessage,
  });

  const resetLevel = (level = activeLevel, levelIndex = activeLevelIndex) => {
    clearResponseTimer();
    clearAutoAdvanceTimer();
    victoryProgress.stopAnimation();
    victoryProgress.setValue(0);
    moveHistory.current = [];

    if (!level) {
      return;
    }

    setActiveLevel(level);
    setActiveLevelIndex(levelIndex);
    setPieces(initialPieces(level));
    setSelectedPieceId(null);
    setHintedMove(null);
    setLastMove(null);
    setPlayerMovesUsed(0);
    setPlyIndex(0);
    setStatus('playing');
    setStatusMessage('Encuentra la jugada clave.');
    bumpLevelStat(level.level_id, 'attempts');
  };

  useEffect(
    () => () => {
      clearResponseTimer();
      clearAutoAdvanceTimer();
    },
    [],
  );

  const continueToNextLevel = () => {
    clearAutoAdvanceTimer();
    victoryProgress.stopAnimation();
    victoryProgress.setValue(0);

    const nextLevelIndex = activeLevelIndex + 1;
    const nextLevel = getPocketLevelByIndex(nextLevelIndex);

    if (nextLevel) {
      resetLevel(nextLevel, nextLevelIndex);
      return;
    }

    onBack();
  };

  const completeLevel = () => {
    if (!activeLevel) {
      return;
    }

    clearResponseTimer();
    clearAutoAdvanceTimer();
    playCheckSound();
    setStatus('success');
    setStatusMessage(
      objectiveKind(activeLevel) === 'checkmate'
        ? 'Mate confirmado.'
        : 'Jaque confirmado.',
    );
    setUnlockedLevel(current =>
      Math.max(
        current,
        Math.min(pocketLevelCount, activeLevelIndex + 2),
      ),
    );
    bumpLevelStat(activeLevel.level_id, 'wins');

    victoryProgress.stopAnimation();
    victoryProgress.setValue(0);
    Animated.timing(victoryProgress, {
      duration: victoryAnimationDuration,
      easing: Easing.out(Easing.cubic),
      toValue: 1,
      useNativeDriver: true,
    }).start();

    autoAdvanceTimer.current = setTimeout(() => {
      autoAdvanceTimer.current = null;
      continueToNextLevel();
    }, victoryAutoAdvanceDelay);
  };

  const exitPuzzle = () => {
    clearResponseTimer();
    clearAutoAdvanceTimer();
    onBack();
  };

  const undoPuzzleMove = () => {
    const snapshot = moveHistory.current.pop();

    if (!snapshot) {
      return;
    }

    clearResponseTimer();
    clearAutoAdvanceTimer();
    victoryProgress.stopAnimation();
    victoryProgress.setValue(0);
    setPieces(cloneRuntimePieces(snapshot.pieces));
    setSelectedPieceId(snapshot.selectedPieceId);
    setHintedMove(snapshot.hintedMove);
    setLastMove(snapshot.lastMove);
    setPlayerMovesUsed(snapshot.playerMovesUsed);
    setPlyIndex(snapshot.plyIndex);
    setStatus(snapshot.status);
    setStatusMessage(snapshot.statusMessage);
  };

  const selectMapLevel = (levelIndex: number) => {
    if (levelIndex + 1 > unlockedLevel) {
      return;
    }

    const level = getPocketLevelByIndex(levelIndex);

    if (level) {
      closeLevelMap();
      resetLevel(level, levelIndex);
    }
  };

  const applyEnemyMove = (
    enemyMove: LevelMove,
    piecesBeforeEnemy: RuntimePiece[],
    nextPlyIndex: number,
    shouldFailAfterResponse: boolean,
    responseSource: EnemyResponse['source'],
    movesLeftAfterResponse: number,
    wasExpected: boolean,
  ) => {
    if (!activeLevel) {
      return;
    }

    const level = activeLevel;
    setStatus('responding');
    setStatusMessage(
      `${responseSourceLabel(responseSource)}: ${enemyMove.piece_id} responde.`,
    );
    clearResponseTimer();

    responseTimer.current = setTimeout(() => {
      const move = moveWithCapture(enemyMove, piecesBeforeEnemy);
      const afterEnemy = applyMove(piecesBeforeEnemy, move);
      const enemyGaveCheck = isInCheck(level, afterEnemy, playerSide);

      setPieces(afterEnemy);
      setLastMove(move);
      setPlyIndex(nextPlyIndex);
      setStatus(
        shouldFailAfterResponse ? 'failed' : wasExpected ? 'playing' : 'warning',
      );
      setStatusMessage(
        shouldFailAfterResponse
          ? 'Se acabaron los movimientos. Intenta otra ruta.'
          : !wasExpected
          ? `La posicion cambio. Te queda${
              movesLeftAfterResponse === 1 ? '' : 'n'
            } ${movesLeftAfterResponse} movimiento${
              movesLeftAfterResponse === 1 ? '' : 's'
            }.`
          : enemyGaveCheck
          ? `${responseSourceLabel(responseSource)} tambien amenaza.`
          : `${responseSourceLabel(responseSource)} jugada. Te toca continuar.`,
      );
      responseTimer.current = null;

      if (move.capture) {
        playCaptureSound();
      } else {
        playMoveSound();
      }
    }, 460);
  };

  const runEnemyResponse = (
    piecesAfterPlayer: RuntimePiece[],
    nextPlayerMovesUsed: number,
    nextPlyIndex: number,
    wasExpected: boolean,
  ) => {
    if (!activeLevel) {
      return;
    }

    const level = activeLevel;
    const movesLeftAfterPlayer = Math.max(
      0,
      maxPlayerMoves - nextPlayerMovesUsed,
    );
    const scripted = wasExpected
      ? expectedScriptedEnemyMove(level, nextPlyIndex)
      : null;
    const legalScriptedPiece = scripted
      ? piecesAfterPlayer.find(piece => piece.id === scripted.piece_id)
      : null;
    const scriptedIsLegal =
      scripted &&
      legalScriptedPiece &&
      legalMovesForPiece(
        level,
        legalScriptedPiece,
        piecesAfterPlayer,
      ).some(move => sameMove(move, scripted));
    const response =
      scripted && scriptedIsLegal
        ? { move: scripted, score: 0, source: 'scripted' as const }
        : chooseEnemyResponse(
            level,
            piecesAfterPlayer,
            Math.max(0, maxPlayerMoves - nextPlayerMovesUsed),
          );

    if (!response) {
      if (movesLeftAfterPlayer <= 0) {
        setStatus('failed');
        setStatusMessage(
          'El rival no tiene jugada util, pero el objetivo no se completo.',
        );
        return;
      }

      setStatus(wasExpected ? 'playing' : 'warning');
      setStatusMessage(
        wasExpected
          ? 'Sigue la red. Todavia tienes movimientos.'
          : 'No era la linea exacta, pero todavia puedes buscar el mate.',
      );
      return;
    }

    applyEnemyMove(
      response.move,
      piecesAfterPlayer,
      scripted && scriptedIsLegal ? nextPlyIndex + 1 : nextPlyIndex,
      nextPlayerMovesUsed >= maxPlayerMoves,
      response.source,
      movesLeftAfterPlayer,
      wasExpected,
    );
  };

  const selectPlayerPiece = (piece: RuntimePiece) => {
    setSelectedPieceId(current => (current === piece.id ? current : piece.id));
    setHintedMove(current =>
      current?.piece_id === piece.id ? current : null,
    );
  };

  const previewSelectCell = (x: number, y: number) => {
    if (
      !activeLevel ||
      status === 'responding' ||
      status === 'failed' ||
      status === 'success'
    ) {
      return;
    }

    const tappedPiece = piecesBySquare.get(`${x}-${y}`);

    if (tappedPiece?.side === playerSide) {
      selectPlayerPiece(tappedPiece);
    }
  };

  const playCell = (x: number, y: number) => {
    if (
      !activeLevel ||
      status === 'responding' ||
      status === 'failed' ||
      status === 'success'
    ) {
      return;
    }

    const tappedPiece = piecesBySquare.get(`${x}-${y}`);

    if (tappedPiece?.side === playerSide) {
      selectPlayerPiece(tappedPiece);
      return;
    }

    const legalMove = legalTargets.find(
      move => move.to.x === x && move.to.y === y,
    );

    if (!selectedPiece || !legalMove) {
      setSelectedPieceId(null);
      return;
    }

    const expectedMove = expectedPlayerMove(activeLevel, playerMovesUsed + 1);
    const fullMove = moveWithCapture(legalMove, pieces);
    const afterPlayer = applyMove(pieces, fullMove);
    const nextPlayerMovesUsed = playerMovesUsed + 1;
    const wasExpected = sameFullMove(expectedMove, fullMove);
    const nextPlyIndex = wasExpected ? plyIndex + 1 : plyIndex;
    const solved = objectiveMet(activeLevel, afterPlayer);

    moveHistory.current.push(capturePuzzleSnapshot());
    setPieces(afterPlayer);
    setPlayerMovesUsed(nextPlayerMovesUsed);
    setSelectedPieceId(null);
    setHintedMove(null);
    setLastMove(fullMove);

    if (solved && nextPlayerMovesUsed <= maxPlayerMoves) {
      completeLevel();
      return;
    }

    if (fullMove.capture) {
      playCaptureSound();
    } else {
      playMoveSound();
    }

    setStatus(wasExpected ? 'playing' : 'warning');

    if (!wasExpected) {
      bumpLevelStat(activeLevel.level_id, 'mistakes');
    }

    setStatusMessage(
      wasExpected
        ? 'Buena jugada. El rival contesta.'
        : 'Jugada legal, pero no era la linea fuerte.',
    );
    runEnemyResponse(
      afterPlayer,
      nextPlayerMovesUsed,
      nextPlyIndex,
      wasExpected,
    );
  };

  const showHint = () => {
    if (!activeLevel || status === 'failed' || status === 'success') {
      return;
    }

    const move = expectedPlayerMove(activeLevel, playerMovesUsed + 1);

    if (!move) {
      return;
    }

    setHintedMove(move);
    setSelectedPieceId(move.piece_id);
    bumpLevelStat(activeLevel.level_id, 'hints');
    setStatusMessage(move.hint ?? move.description ?? 'Pista marcada.');
  };

  const openLevelMap = () => {
    levelMapTransition.stopAnimation();
    levelMapTransition.setValue(1);
    setVisibleLevelRowCount(initialVisibleLevelRows);
    setLevelMapOpen(true);
    Animated.timing(levelMapTransition, {
      duration: levelMapTransitionDuration,
      easing: Easing.out(Easing.cubic),
      toValue: 0,
      useNativeDriver: true,
    }).start();
  };

  const loadMoreLevelRows = () => {
    setVisibleLevelRowCount(current =>
      Math.min(totalLevelRows, current + visibleLevelRowsBatch),
    );
  };

  function closeLevelMap() {
    levelMapTransition.stopAnimation();
    Animated.timing(levelMapTransition, {
      duration: levelMapTransitionDuration,
      easing: Easing.out(Easing.cubic),
      toValue: 1,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) {
        setVisibleLevelRowCount(initialVisibleLevelRows);
        setLevelMapOpen(false);
      }
    });
  }

  const renderSquare = (x: number, y: number) => {
    const key = `${x}-${y}`;
    const piece = piecesBySquare.get(key);
    const legal = legalTargetSquares.has(key);
    const isSelected = piece?.id === selectedPieceId;
    const isHintPiece = hintedMove?.piece_id === piece?.id;
    const isHintTarget = hintedMove?.to.x === x && hintedMove?.to.y === y;
    const isLastFrom = lastMove?.from.x === x && lastMove?.from.y === y;
    const isLastTo = lastMove?.to.x === x && lastMove?.to.y === y;
    const isCheckedKing =
      checkedDefender &&
      piece?.side === otherSide(playerSide) &&
      piece.piece === 'king';

    return (
      <Pressable
        accessibilityLabel={`${x},${y}`}
        accessibilityRole="button"
        key={key}
        onPress={() => playCell(x, y)}
        onPressIn={() => previewSelectCell(x, y)}
        style={({ pressed }) => [
          styles.boardSquare,
          { height: cellSize, width: cellSize },
          (x + y) % 2 === 0 ? styles.lightSquare : styles.darkSquare,
          isSelected && styles.selectedSquare,
          legal && styles.legalSquare,
          isHintPiece && styles.hintPieceSquare,
          isHintTarget && styles.hintTargetSquare,
          isLastFrom && styles.lastFromSquare,
          isLastTo && styles.lastToSquare,
          isCheckedKing && styles.checkedKingSquare,
          pressed && styles.boardSquarePressed,
        ]}
      >
        {piece ? (
          <Image
            fadeDuration={0}
            resizeMode="contain"
            source={
              pieceImages[piece.side === 'white' ? 'w' : 'b'][
                pieceTypeMap[piece.piece]
              ]
            }
            style={[
              styles.problemPiece,
              {
                height: cellSize * 0.82,
                width: cellSize * 0.82,
              },
            ]}
          />
        ) : null}
        {legal ? <View style={styles.legalDot} /> : null}
      </Pressable>
    );
  };

  if (!activeLevel) {
    return (
      <View style={styles.emptyScreen}>
        <Text allowFontScaling={false} style={styles.title}>
          Sin niveles
        </Text>
      </View>
    );
  }

  return (
    <>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        style={styles.screen}
      >
        <View style={styles.topBar}>
          <Pressable
            accessibilityLabel="Volver"
            accessibilityRole="button"
            onPress={exitPuzzle}
            style={({ pressed }) => [
              styles.topBackButton,
              pressed && styles.buttonPressed,
            ]}
          >
            <ArrowLeft color="#0B63F6" size={28} strokeWidth={3.2} />
          </Pressable>
          <View style={styles.topBarRight}>
            <View style={styles.coinTopPill}>
              <Image
                resizeMode="contain"
                source={problemCoinIcon}
                style={styles.coinTopIcon}
              />
              <Text allowFontScaling={false} style={styles.coinTopText}>
                {problemGoldCoinBalance}
              </Text>
              <Text allowFontScaling={false} style={styles.coinTopPlus}>
                +
              </Text>
            </View>
            <Pressable
              accessibilityLabel="Abrir mapa de niveles"
              accessibilityRole="button"
              android_ripple={{ color: 'rgba(11, 99, 246, 0.1)' }}
              onPress={openLevelMap}
              style={({ pressed }) => [
                styles.levelsTopButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <Image
                resizeMode="contain"
                source={problemLevelsIcon}
                style={styles.levelsTopIcon}
              />
              <Text allowFontScaling={false} style={styles.levelsTopText}>
                Niveles
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.heroCopy}>
          <Text allowFontScaling={false} style={styles.mateTitle}>
            {objectiveKind(activeLevel) === 'checkmate' ? 'Mate' : 'Jaque'} en{' '}
            {maxPlayerMoves}
          </Text>
          <Text allowFontScaling={false} style={styles.problemSubtitle}>
            Encuentra la jugada ganadora.
          </Text>
        </View>

        <View style={[styles.levelMetaRow, { width: boardWidth }]}>
          <View style={styles.levelMetaLeft}>
            <Text allowFontScaling={false} style={styles.levelNumberTitle}>
              Nivel {activeLevelNumber}
            </Text>
            <View style={[styles.difficultyPill, difficultyPillStyle]}>
              <Text
                allowFontScaling={false}
                style={[styles.difficultyPillText, difficultyTextStyle]}
              >
                {difficultyLabel(activeLevel.difficulty)}
              </Text>
            </View>
          </View>
          <View style={styles.turnPill}>
            <View
              style={[
                styles.turnPillDot,
                playerSide === 'white'
                  ? styles.turnPillDotWhite
                  : styles.turnPillDotBlack,
              ]}
            />
            <Text
              adjustsFontSizeToFit
              allowFontScaling={false}
              minimumFontScale={0.78}
              numberOfLines={1}
              style={styles.turnPillText}
            >
              Tu turno • {sideToMoveLabel}
            </Text>
          </View>
        </View>

        <View style={styles.boardStage}>
          <View
            style={[
              styles.board,
              {
                height: boardHeight,
                width: boardWidth,
              },
            ]}
          >
            <View
              pointerEvents="none"
              style={[styles.sideCuePill, styles.sideCueTopRight]}
            >
              <View
                style={[
                  styles.sideCueDot,
                  topRankZero ? styles.sideCueDotWhite : styles.sideCueDotBlack,
                ]}
              />
              <Text allowFontScaling={false} style={styles.sideCueText}>
                {topSideLabel} arriba
              </Text>
            </View>

            <View
              pointerEvents="none"
              style={[styles.sideCuePill, styles.sideCueBottomLeft]}
            >
              <View
                style={[
                  styles.sideCueDot,
                  topRankZero ? styles.sideCueDotBlack : styles.sideCueDotWhite,
                ]}
              />
              <Text allowFontScaling={false} style={styles.sideCueText}>
                {bottomSideLabel} abajo
              </Text>
            </View>

            {Array.from({ length: activeLevel.board_size.height }).map(
              (_, rowIndex) => {
                const y = topRankZero
                  ? rowIndex
                  : activeLevel.board_size.height - 1 - rowIndex;

                return (
                  <View key={y} style={styles.boardRow}>
                    {Array.from({ length: activeLevel.board_size.width }).map(
                      (__, x) => renderSquare(x, y),
                    )}
                  </View>
                );
              },
            )}
          </View>

          <View style={[styles.puzzleFooter, { width: boardWidth }]}>
            <View style={styles.moveProgressPill}>
              <Image
                resizeMode="contain"
                source={problemMovesIcon}
                style={styles.moveProgressIcon}
              />
              <Text allowFontScaling={false} style={styles.moveProgressText}>
                Movimiento {playerMovesUsed}/{moveTarget}
              </Text>
            </View>

            <View style={styles.actionRow}>
            <Pressable
              accessibilityLabel="Deshacer movimiento"
              accessibilityRole="button"
              disabled={!canUndoMove}
              onPress={undoPuzzleMove}
              style={({ pressed }) => [
                styles.actionButton,
                styles.actionBackButton,
                !canUndoMove && styles.secondaryButtonDisabled,
                pressed && canUndoMove && styles.buttonPressed,
              ]}
            >
              <Image
                resizeMode="contain"
                source={problemUndoIcon}
                style={styles.actionButtonIcon}
              />
              <Text allowFontScaling={false} style={styles.actionButtonText}>
                Atrás
              </Text>
            </Pressable>
            <Pressable
              accessibilityLabel="Mostrar pista"
              accessibilityRole="button"
              disabled={
                status === 'responding' ||
                status === 'failed' ||
                status === 'success'
              }
              onPress={showHint}
              style={({ pressed }) => [
                styles.actionButton,
                (status === 'responding' ||
                  status === 'failed' ||
                  status === 'success') &&
                  styles.secondaryButtonDisabled,
                pressed &&
                  status !== 'responding' &&
                  status !== 'failed' &&
                  status !== 'success' &&
                  styles.buttonPressed,
              ]}
            >
              <Image
                resizeMode="contain"
                source={problemHintIcon}
                style={styles.actionButtonIcon}
              />
              <Text allowFontScaling={false} style={styles.actionButtonText}>
                Pista
              </Text>
            </Pressable>
            </View>
          </View>
        </View>
      </ScrollView>

      <Modal
        animationType="fade"
        onRequestClose={() => resetLevel()}
        transparent
        visible={status === 'failed'}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.resultModal}>
            <Text allowFontScaling={false} style={styles.modalTitle}>
              Se escapó el rey
            </Text>
            <Text allowFontScaling={false} style={styles.modalMessage}>
              Ya no quedan movimientos. Reinicia y encuentra el mate correcto.
            </Text>
            <View style={styles.modalActions}>
              <Pressable
                accessibilityLabel="Reiniciar"
                accessibilityRole="button"
                onPress={() => resetLevel()}
                style={({ pressed }) => [
                  styles.modalPrimaryButton,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text
                  allowFontScaling={false}
                  style={styles.modalPrimaryButtonText}
                >
                  Reiniciar
                </Text>
              </Pressable>
              <Pressable
                accessibilityLabel="Salir"
                accessibilityRole="button"
                onPress={exitPuzzle}
                style={({ pressed }) => [
                  styles.modalSecondaryButton,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text
                  allowFontScaling={false}
                  style={styles.modalSecondaryButtonText}
                >
                  Salir
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {status === 'success' ? (
        <View pointerEvents="none" style={styles.victoryOverlay}>
          {victoryConfetti.map((piece, index) => (
            <Animated.View
              key={`${piece.left}-${index}`}
              style={[
                styles.confettiPiece,
                {
                  backgroundColor: piece.color,
                  height: piece.size * 1.9,
                  left: `${piece.left}%`,
                  opacity: victoryProgress.interpolate({
                    inputRange: [
                      0,
                      piece.delay,
                      Math.min(1, piece.delay + 0.18),
                      0.82,
                      1,
                    ],
                    outputRange: [0, 0, 1, 1, 0],
                  }),
                  transform: [
                    {
                      translateY: victoryProgress.interpolate({
                        inputRange: [0, 1],
                        outputRange: [-80, height * 0.86 + index * 3],
                      }),
                    },
                    {
                      translateX: victoryProgress.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, piece.drift],
                      }),
                    },
                    {
                      rotate: victoryProgress.interpolate({
                        inputRange: [0, 1],
                        outputRange: ['0deg', piece.rotate],
                      }),
                    },
                  ],
                  width: piece.size,
                },
              ]}
            />
          ))}
          <Animated.View
            style={[
              styles.victoryGlow,
              {
                opacity: victoryProgress.interpolate({
                  inputRange: [0, 0.16, 0.72, 1],
                  outputRange: [0, 0.72, 0.48, 0],
                }),
                transform: [
                  {
                    scale: victoryProgress.interpolate({
                      inputRange: [0, 0.28, 1],
                      outputRange: [0.72, 1.08, 1.22],
                    }),
                  },
                ],
              },
            ]}
          />
          <View style={styles.victoryCard}>
            <Text allowFontScaling={false} style={styles.victoryTitle}>
              Ganaste
            </Text>
            <Text allowFontScaling={false} style={styles.victoryMessage}>
              Buen mate! Cambiando a siguiente nivel.
            </Text>
          </View>
        </View>
      ) : null}

      <View
        pointerEvents={levelMapOpen ? 'auto' : 'none'}
        style={[
          styles.levelMapModalFrame,
          !levelMapOpen && styles.levelMapHidden,
        ]}
      >
        <Animated.View style={[styles.levelMapScreen, levelMapAnimatedStyle]}>
            <View style={styles.levelMapHeader}>
              <Pressable
                accessibilityLabel="Cerrar mapa"
                accessibilityRole="button"
                onPress={closeLevelMap}
                style={({ pressed }) => [
                  styles.backButton,
                  styles.levelMapCloseButton,
                  pressed && styles.buttonPressed,
                ]}
              >
                <ArrowLeft color="#FFFFFF" size={24} strokeWidth={2.8} />
              </Pressable>
              <View style={styles.levelMapHeaderCopy}>
                <Text allowFontScaling={false} style={styles.levelMapEyebrow}>
                  Progreso
                </Text>
                <Text allowFontScaling={false} style={styles.levelMapTitle}>
                  Niveles
                </Text>
              </View>
            </View>

            <View style={styles.levelMapProgressCard}>
              <View style={styles.levelMapProgressHeader}>
                <View style={styles.levelMapProgressTitleRow}>
                  <Target color="#F8D56B" size={20} strokeWidth={2.7} />
                  <Text
                    allowFontScaling={false}
                    style={styles.levelMapProgressText}
                  >
                    Nivel {activeLevelNumber} de {pocketLevelCount}
                  </Text>
                </View>
                <Text
                  allowFontScaling={false}
                  style={styles.levelMapProgressMeta}
                >
                  {completedLevelCount} completados · {availableLevelCount}{' '}
                  disponibles
                </Text>
              </View>
              <View style={styles.levelMapProgressTrack}>
                <View
                  style={[
                    styles.levelMapProgressFill,
                    {
                      width: `${Math.min(
                        100,
                        Math.max(
                          1,
                          (unlockedLevel / Math.max(1, pocketLevelCount)) *
                            100,
                        ),
                      )}%`,
                    },
                  ]}
                />
              </View>
            </View>

            <View style={styles.levelGridStage}>
              <FlashList
                contentContainerStyle={styles.levelGridContent}
                data={levelRowIndexes}
                drawDistance={Math.max(520, height * 1.35)}
                keyExtractor={rowIndex => `level-row-${rowIndex}`}
                maintainVisibleContentPosition={{
                  autoscrollToTopThreshold: undefined,
                  disabled: false,
                }}
                onEndReached={loadMoreLevelRows}
                onEndReachedThreshold={0.55}
                renderItem={({ item: rowIndex }) => (
                  <View style={styles.levelGridRow}>
                    {levelGridColumnIndexes.map(columnIndex => {
                      const levelIndex =
                        rowIndex * levelGridColumns + columnIndex;
                      const level = levels[levelIndex];
                      const columnKey = getMappingKey(
                        level?.level_id ?? `empty-${rowIndex}-${columnIndex}`,
                        columnIndex,
                      );

                      if (!level || levelIndex >= visibleLevelTotal) {
                        return (
                          <View
                            key={columnKey}
                            style={[styles.levelCell, styles.levelCellEmpty]}
                          />
                        );
                      }

                      const levelNumber = levelIndex + 1;
                      const isLocked = levelNumber > unlockedLevel;
                      const isCompleted = levelNumber < unlockedLevel;
                      const isActive = levelIndex === activeLevelIndex;
                      const stats = levelStats[level.level_id] ?? emptyStats;
                      const difficulty = difficultyLabel(level.difficulty);

                      return (
                        <Pressable
                          accessibilityLabel={`Nivel ${levelNumber}`}
                          accessibilityRole="button"
                          disabled={isLocked}
                          key={columnKey}
                          onPress={() => selectMapLevel(levelIndex)}
                          style={({ pressed }) => [
                            styles.levelCell,
                            isCompleted && styles.levelCellCompleted,
                            isActive && styles.levelCellActive,
                            isLocked && styles.levelCellLocked,
                            pressed && !isLocked && styles.buttonPressed,
                          ]}
                        >
                          <View
                            style={[
                              styles.levelDifficultyBar,
                              {
                                backgroundColor: difficultyColor(
                                  level.difficulty,
                                ),
                              },
                              isLocked && styles.levelDifficultyBarLocked,
                            ]}
                          />
                          <Text
                            allowFontScaling={false}
                            style={[
                              styles.levelCellNumber,
                              isCompleted && styles.levelCellNumberCompleted,
                              isLocked && styles.levelCellNumberLocked,
                            ]}
                          >
                            {levelNumber}
                          </Text>
                          <Text
                            allowFontScaling={false}
                            style={[
                              styles.levelDifficultyText,
                              {
                                backgroundColor: difficultySoftColor(
                                  level.difficulty,
                                ),
                                color: difficultyColor(level.difficulty),
                              },
                              isLocked && styles.levelDifficultyTextLocked,
                            ]}
                          >
                            {difficulty}
                          </Text>
                          <View style={styles.levelCellStatus}>
                            {isCompleted ? (
                              <Text
                                allowFontScaling={false}
                                style={styles.levelCellStatusText}
                              >
                                ✓
                              </Text>
                            ) : isLocked ? (
                              <Text
                                allowFontScaling={false}
                                style={[
                                  styles.levelCellStatusText,
                                  styles.levelCellStatusLockedText,
                                ]}
                              >
                                -
                              </Text>
                            ) : (
                              <Text
                                allowFontScaling={false}
                                style={styles.levelCellAttempts}
                              >
                                {stats.attempts}
                              </Text>
                            )}
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>
                )}
                showsVerticalScrollIndicator={false}
                style={styles.levelGridList}
                ListFooterComponent={
                  visibleLevelRowCount < totalLevelRows ? (
                    <Text
                      allowFontScaling={false}
                      style={styles.levelGridLoading}
                    >
                      Cargando niveles...
                    </Text>
                  ) : null
                }
                ListHeaderComponent={
                  <View style={styles.difficultyLegend}>
                    {difficultyLegend.map(difficulty => (
                      <View
                        key={difficulty}
                        style={styles.difficultyLegendItem}
                      >
                        <View
                          style={[
                            styles.difficultyLegendDot,
                            { backgroundColor: difficultyColor(difficulty) },
                          ]}
                        />
                        <Text
                          allowFontScaling={false}
                          style={styles.difficultyLegendText}
                        >
                          {difficultyLabel(difficulty)}
                        </Text>
                      </View>
                    ))}
                  </View>
                }
              />
            </View>
        </Animated.View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: '#F5F8FE',
    flex: 1,
  },
  emptyScreen: {
    alignItems: 'center',
    backgroundColor: '#F5F8FE',
    flex: 1,
    justifyContent: 'center',
  },
  content: {
    flexGrow: 1,
    paddingBottom: 28,
    paddingHorizontal: 8,
    paddingTop: 14,
  },
  topBar: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  topBarRight: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
  },
  topBackButton: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    elevation: 10,
    height: 56,
    justifyContent: 'center',
    shadowColor: '#B5C2D6',
    shadowOffset: { height: 8, width: 0 },
    shadowOpacity: 0.26,
    shadowRadius: 16,
    width: 56,
  },
  backButton: {
    alignItems: 'center',
    backgroundColor: 'rgba(33, 69, 59, 0.45)',
    borderRadius: 24,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  buttonPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.96 }],
  },
  title: {
    color: '#0B1733',
    fontSize: 27,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 33,
  },
  heroCopy: {
    alignItems: 'center',
    marginTop: 28,
  },
  levelNumberTitle: {
    color: '#0B63F6',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 20,
  },
  mateTitle: {
    color: '#0B1733',
    fontSize: 46,
    fontWeight: '900',
    letterSpacing: -0.5,
    lineHeight: 56,
    marginTop: 1,
    textAlign: 'center',
  },
  problemSubtitle: {
    color: '#677389',
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: 0,
    lineHeight: 23,
    marginTop: 8,
    textAlign: 'center',
  },
  coinTopPill: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    elevation: 8,
    flexDirection: 'row',
    gap: 8,
    minHeight: 52,
    paddingLeft: 13,
    paddingRight: 15,
    shadowColor: '#B5C2D6',
    shadowOffset: { height: 7, width: 0 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
  },
  coinTopIcon: {
    height: 27,
    width: 27,
  },
  coinTopText: {
    color: '#0B1733',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 22,
  },
  coinTopPlus: {
    color: '#0B1733',
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: 0,
    lineHeight: 28,
    marginLeft: 4,
  },
  levelsTopButton: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    elevation: 8,
    flexDirection: 'row',
    gap: 9,
    minHeight: 52,
    paddingHorizontal: 14,
    shadowColor: '#B5C2D6',
    shadowOffset: { height: 7, width: 0 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
  },
  levelsTopIcon: {
    height: 25,
    width: 25,
  },
  levelsTopText: {
    color: '#0B1733',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 20,
  },
  levelMetaRow: {
    alignItems: 'center',
    alignSelf: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 52,
  },
  levelMetaLeft: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  difficultyPill: {
    alignItems: 'center',
    backgroundColor: '#DDF8E6',
    borderColor: 'rgba(46, 139, 87, 0.12)',
    borderRadius: 18,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 36,
    paddingHorizontal: 13,
  },
  difficultyPillText: {
    color: '#1D8D4E',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 18,
  },
  turnPill: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: 'rgba(180, 196, 222, 0.54)',
    borderRadius: 18,
    borderWidth: 1,
    elevation: 5,
    flexDirection: 'row',
    gap: 7,
    maxWidth: 176,
    minHeight: 40,
    minWidth: 0,
    paddingHorizontal: 11,
    shadowColor: '#B5C2D6',
    shadowOffset: { height: 5, width: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
  },
  turnPillDot: {
    borderColor: '#B6C9F0',
    borderRadius: 7,
    borderWidth: 2,
    height: 14,
    width: 14,
  },
  turnPillDotWhite: {
    backgroundColor: '#FFFFFF',
  },
  turnPillDotBlack: {
    backgroundColor: '#0B1733',
    borderColor: '#0B1733',
  },
  turnPillText: {
    color: '#1C2947',
    flexShrink: 1,
    fontSize: 12.5,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 18,
    textAlign: 'center',
  },
  movesPill: {
    alignItems: 'center',
    backgroundColor: 'rgba(33, 69, 59, 0.38)',
    borderRadius: 24,
    flexDirection: 'row',
    gap: 7,
    minHeight: 48,
    paddingHorizontal: 15,
  },
  mapTopButton: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderColor: 'rgba(255, 255, 255, 0.28)',
    borderRadius: 12,
    borderWidth: 1,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  mapTopIcon: {
    alignItems: 'flex-start',
    height: 28,
    justifyContent: 'space-between',
    transform: [{ rotate: '-18deg' }],
    width: 30,
  },
  mapTopDot: {
    backgroundColor: '#F8D56B',
    borderColor: '#FFFFFF',
    borderRadius: 5,
    borderWidth: 2,
    height: 10,
    width: 10,
  },
  mapTopDotMiddle: {
    alignSelf: 'flex-end',
  },
  movesPillText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 0,
  },
  boardStage: {
    alignItems: 'center',
    marginTop: 22,
  },
  sideCuePill: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.82)',
    borderColor: 'rgba(220, 230, 245, 0.95)',
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 3,
    position: 'absolute',
    zIndex: 5,
  },
  sideCueTopRight: {
    right: 8,
    top: 8,
  },
  sideCueBottomLeft: {
    bottom: 8,
    left: 8,
  },
  sideCueDot: {
    borderRadius: 4,
    borderWidth: 1.5,
    height: 8,
    width: 8,
  },
  sideCueDotWhite: {
    backgroundColor: '#FFFFFF',
    borderColor: '#9AAAC4',
  },
  sideCueDotBlack: {
    backgroundColor: '#111827',
    borderColor: '#111827',
  },
  sideCueText: {
    color: '#5D6B83',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0,
  },
  board: {
    alignSelf: 'center',
    backgroundColor: '#D0B66A',
    borderRadius: 10,
    elevation: 12,
    overflow: 'hidden',
    shadowColor: '#B4C2D5',
    shadowOffset: { height: 14, width: 0 },
    shadowOpacity: 0.38,
    shadowRadius: 18,
  },
  boardRow: {
    flexDirection: 'row',
  },
  boardSquare: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  boardSquarePressed: {
    opacity: 0.92,
  },
  lightSquare: {
    backgroundColor: '#F2D98E',
  },
  darkSquare: {
    backgroundColor: '#CFB566',
  },
  selectedSquare: {
    backgroundColor: '#F4D46D',
  },
  legalSquare: {
    backgroundColor: '#D8CA82',
  },
  hintPieceSquare: {
    borderColor: '#FFFFFF',
    borderWidth: 3,
  },
  hintTargetSquare: {
    backgroundColor: '#89DAA2',
    borderColor: '#FFFFFF',
    borderWidth: 3,
  },
  lastFromSquare: {
    borderColor: 'rgba(35, 54, 47, 0.58)',
    borderWidth: 3,
  },
  lastToSquare: {
    backgroundColor: '#E5CF80',
  },
  checkedKingSquare: {
    backgroundColor: '#FF7777',
  },
  problemPiece: {
    shadowColor: '#000000',
    shadowOffset: { height: 6, width: 0 },
    shadowOpacity: 0.34,
    shadowRadius: 5,
  },
  legalDot: {
    backgroundColor: 'rgba(15, 43, 70, 0.36)',
    borderRadius: 7,
    height: 14,
    position: 'absolute',
    width: 14,
  },
  statusChip: {
    backgroundColor: '#FFFFFF',
    borderColor: 'rgba(180, 196, 222, 0.54)',
    borderWidth: 1,
    borderRadius: 18,
    marginTop: 18,
    maxWidth: 360,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  statusChipText: {
    color: '#1C2947',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0,
    lineHeight: 18,
    textAlign: 'center',
  },
  puzzleFooter: {
    gap: 34,
    marginTop: 12,
  },
  moveProgressPill: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    elevation: 8,
    flexDirection: 'row',
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 14,
    shadowColor: '#B5C2D6',
    shadowOffset: { height: 7, width: 0 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
  },
  moveProgressIcon: {
    height: 28,
    width: 28,
  },
  moveProgressText: {
    color: '#0B1733',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 18,
  },
  actionRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 14,
    justifyContent: 'flex-end',
  },
  secondaryButtonDisabled: {
    opacity: 0.46,
  },
  hintMiniButton: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    elevation: 8,
    flexDirection: 'row',
    gap: 7,
    minHeight: 48,
    paddingHorizontal: 12,
    shadowColor: '#173D33',
    shadowOffset: { height: 6, width: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 9,
  },
  actionButton: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    elevation: 8,
    flexDirection: 'row',
    gap: 9,
    justifyContent: 'center',
    minHeight: 54,
    minWidth: 92,
    paddingHorizontal: 14,
    shadowColor: '#B5C2D6',
    shadowOffset: { height: 7, width: 0 },
    shadowOpacity: 0.24,
    shadowRadius: 14,
  },
  actionButtonIcon: {
    height: 28,
    width: 28,
  },
  actionButtonText: {
    color: '#0B63F6',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 20,
  },
  actionBackButton: {
    backgroundColor: '#FFFFFF',
  },
  hintMiniText: {
    color: '#22362F',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0,
  },
  levelMapModalFrame: {
    backgroundColor: '#3F806F',
    bottom: 0,
    left: 0,
    opacity: 1,
    position: 'absolute',
    right: 0,
    top: 0,
    zIndex: 20,
  },
  levelMapHidden: {
    opacity: 0,
    zIndex: -1,
  },
  levelMapScreen: {
    backgroundColor: '#3F806F',
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 26,
  },
  levelMapHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 14,
  },
  levelMapCloseButton: {
    backgroundColor: 'rgba(33, 69, 59, 0.52)',
  },
  levelMapHeaderCopy: {
    flex: 1,
  },
  levelMapEyebrow: {
    color: 'rgba(17, 58, 49, 0.62)',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0.2,
  },
  levelMapTitle: {
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: -0.6,
    lineHeight: 40,
  },
  levelMapProgressCard: {
    backgroundColor: 'rgba(33, 69, 59, 0.38)',
    borderRadius: 18,
    marginTop: 20,
    padding: 14,
  },
  levelMapProgressHeader: {
    gap: 5,
  },
  levelMapProgressTitleRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  levelMapProgressText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0,
  },
  levelMapProgressMeta: {
    color: 'rgba(255, 255, 255, 0.72)',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0,
    lineHeight: 15,
  },
  levelMapProgressTrack: {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    borderRadius: 8,
    height: 10,
    marginTop: 10,
    overflow: 'hidden',
  },
  levelMapProgressFill: {
    backgroundColor: '#F8D56B',
    borderRadius: 8,
    height: '100%',
  },
  levelGridList: {
    flex: 1,
  },
  levelGridStage: {
    backgroundColor: '#3F806F',
    flex: 1,
  },
  levelGridContent: {
    paddingBottom: 40,
    paddingTop: 22,
  },
  difficultyLegend: {
    alignItems: 'center',
    backgroundColor: 'rgba(33, 69, 59, 0.28)',
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 13,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'center',
    marginBottom: 14,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  difficultyLegendItem: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 5,
  },
  difficultyLegendDot: {
    borderRadius: 4,
    height: 8,
    width: 8,
  },
  difficultyLegendText: {
    color: 'rgba(255, 255, 255, 0.72)',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 14,
  },
  levelGridRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
    width: '100%',
  },
  levelCell: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: 'rgba(28, 63, 53, 0.16)',
    borderRadius: 8,
    borderWidth: 1,
    elevation: 0,
    flex: 1,
    height: 72,
    justifyContent: 'space-between',
    overflow: 'hidden',
    paddingHorizontal: 3,
    paddingVertical: 6,
    shadowColor: '#173D33',
    shadowOffset: { height: 0, width: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
  },
  levelCellCompleted: {
    backgroundColor: '#F8D56B',
    borderColor: 'rgba(255, 243, 181, 0.9)',
  },
  levelCellActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#2CE38B',
    borderWidth: 2,
    transform: [{ translateY: -2 }],
  },
  levelCellLocked: {
    backgroundColor: 'rgba(212, 221, 216, 0.62)',
    borderColor: 'rgba(255, 255, 255, 0.22)',
    elevation: 0,
    shadowOpacity: 0,
  },
  levelCellEmpty: {
    backgroundColor: 'transparent',
    borderWidth: 0,
    elevation: 0,
    shadowOpacity: 0,
  },
  levelDifficultyBar: {
    borderRadius: 3,
    height: 4,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  levelDifficultyBarLocked: {
    opacity: 0.25,
  },
  levelCellNumber: {
    color: '#22362F',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 19,
    marginTop: 4,
  },
  levelCellNumberCompleted: {
    color: '#7A5512',
  },
  levelCellNumberLocked: {
    color: 'rgba(34, 54, 47, 0.38)',
  },
  levelDifficultyText: {
    borderRadius: 6,
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 10,
    overflow: 'hidden',
    paddingHorizontal: 4,
    paddingVertical: 2,
    textAlign: 'center',
  },
  levelDifficultyTextLocked: {
    backgroundColor: 'rgba(34, 54, 47, 0.08)',
    color: 'rgba(34, 54, 47, 0.36)',
  },
  levelCellStatus: {
    alignItems: 'center',
    backgroundColor: 'rgba(34, 54, 47, 0.08)',
    borderRadius: 8,
    height: 17,
    justifyContent: 'center',
    minWidth: 18,
    paddingHorizontal: 4,
  },
  levelCellStatusText: {
    color: '#7A5512',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 13,
  },
  levelCellStatusLockedText: {
    color: 'rgba(34, 54, 47, 0.34)',
  },
  levelCellAttempts: {
    color: '#3E5B52',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 12,
  },
  levelGridLoading: {
    color: 'rgba(255, 255, 255, 0.62)',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 16,
    paddingTop: 8,
    textAlign: 'center',
  },
  victoryOverlay: {
    alignItems: 'center',
    bottom: 0,
    justifyContent: 'center',
    left: 0,
    overflow: 'hidden',
    position: 'absolute',
    right: 0,
    top: 0,
    zIndex: 30,
  },
  confettiPiece: {
    borderRadius: 4,
    height: 16,
    position: 'absolute',
    top: 0,
    width: 9,
  },
  victoryGlow: {
    backgroundColor: 'rgba(248, 213, 107, 0.44)',
    borderRadius: 140,
    height: 280,
    position: 'absolute',
    width: 280,
  },
  victoryCard: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: 'rgba(248, 213, 107, 0.86)',
    borderRadius: 16,
    borderWidth: 2,
    elevation: 14,
    paddingHorizontal: 30,
    paddingVertical: 20,
    shadowColor: '#0B1733',
    shadowOffset: { height: 12, width: 0 },
    shadowOpacity: 0.22,
    shadowRadius: 20,
  },
  victoryTitle: {
    color: '#0B63F6',
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 40,
    textAlign: 'center',
  },
  victoryMessage: {
    color: '#42516A',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0,
    lineHeight: 18,
    marginTop: 6,
    textAlign: 'center',
  },
  modalBackdrop: {
    alignItems: 'center',
    backgroundColor: 'rgba(7, 18, 30, 0.58)',
    flex: 1,
    justifyContent: 'center',
    padding: 22,
  },
  resultModal: {
    backgroundColor: '#FFFFFF',
    borderColor: '#D9E5EF',
    borderRadius: 14,
    borderWidth: 1,
    maxWidth: 420,
    padding: 20,
    width: '100%',
  },
  modalTitle: {
    color: '#0F2B46',
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 34,
    textAlign: 'center',
  },
  modalMessage: {
    color: '#5F7485',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0,
    lineHeight: 21,
    marginTop: 8,
    textAlign: 'center',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  modalPrimaryButton: {
    alignItems: 'center',
    backgroundColor: '#2E8B57',
    borderRadius: 8,
    flex: 1,
    justifyContent: 'center',
    minHeight: 50,
  },
  modalPrimaryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0,
  },
  modalSecondaryButton: {
    alignItems: 'center',
    backgroundColor: '#EAF3F8',
    borderRadius: 8,
    flex: 1,
    justifyContent: 'center',
    minHeight: 50,
  },
  modalSecondaryButtonText: {
    color: '#0F2B46',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0,
  },
});
