import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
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
import type { PieceSymbol } from 'chess.js';
import {
  ArrowLeft,
  Bot,
  Lightbulb,
  RotateCcw,
  Undo2,
  Zap,
} from 'lucide-react-native';

import gameHeaderIcon from '../assets/home/icon_play.png';
import blackSideIcon from '../assets/elo/icon_black.png';
import randomSideIcon from '../assets/elo/icon_random.png';
import whiteSideIcon from '../assets/elo/icon_white.png';
import blackBishop from '../assets/skin1/black_bishop.png';
import blackKing from '../assets/skin1/black_king.png';
import blackKnight from '../assets/skin1/black_knight.png';
import blackPawn from '../assets/skin1/black_pawn.png';
import blackQueen from '../assets/skin1/black_queen.png';
import blackRook from '../assets/skin1/black_rook.png';
import boardAlignmentData from '../assets/skin1/boardAlignment.json';
import boardSkin from '../assets/skin1/board.png';
import whiteBishop from '../assets/skin1/white_bishop.png';
import whiteKing from '../assets/skin1/white_king.png';
import whiteKnight from '../assets/skin1/white_knight.png';
import whitePawn from '../assets/skin1/white_pawn.png';
import whiteQueen from '../assets/skin1/white_queen.png';
import whiteRook from '../assets/skin1/white_rook.png';
import { useChessSounds } from '../audio/useChessSounds';
import {
  BoardSquare,
  PendingPromotion,
  PlayerColor,
  PromotionChoice,
  SuggestedMove,
  useOfflineClassicGame,
} from '../chess/useOfflineClassicGame';

type SideChoice = 'white' | 'black' | 'random';

const minBotElo = 400;
const maxBotElo = 3200;
const botEloStep = 100;
const botEloMarks = [400, 800, 1200, 1600, 2000, 2400, 2800, 3200];
const boardSourceSize = 1254;
const boardFrameInset = 5;
const files = 'abcdefgh';
const sideOptions: { label: string; value: SideChoice }[] = [
  { label: 'White', value: 'white' },
  { label: 'Black', value: 'black' },
  { label: 'Random', value: 'random' },
];
const promotionChoices: PromotionChoice[] = ['q', 'r', 'b', 'n'];

type PieceImageMap = Record<
  'b' | 'w',
  Record<'b' | 'k' | 'n' | 'p' | 'q' | 'r', ImageSourcePropType>
>;

type BoardCell = {
  height: number;
  width: number;
  x: number;
  y: number;
};

type PieceGroup = 'blackBack' | 'blackPawn' | 'whiteBack' | 'whitePawn';

type PieceTuning = {
  offsetX: number;
  offsetY: number;
  scale: number;
  scaleX?: number;
  scaleY?: number;
};

type BoardAlignment = {
  boardImage: {
    offsetX: number;
    offsetY: number;
    scaleX: number;
    scaleY: number;
  };
  cells: Record<string, BoardCell>;
  markers: {
    dotSize: number;
    highlightOpacity: number;
    selectionBorderOpacity: number;
    selectionBorderWidth: number;
    selectionFillOpacity: number;
  };
  pieceOverrides: Record<string, PieceTuning>;
  pieces: Record<PieceGroup, PieceTuning>;
};

const boardAlignment = boardAlignmentData as BoardAlignment;
const defaultPieceTuning: PieceTuning = {
  offsetX: 0,
  offsetY: 0,
  scale: 1,
  scaleX: 1,
  scaleY: 1,
};
const pieceNameByType = {
  b: 'bishop',
  k: 'king',
  n: 'knight',
  p: 'pawn',
  q: 'queen',
  r: 'rook',
} as const;

const pieceImages: PieceImageMap = {
  w: {
    b: whiteBishop,
    k: whiteKing,
    n: whiteKnight,
    p: whitePawn,
    q: whiteQueen,
    r: whiteRook,
  },
  b: {
    b: blackBishop,
    k: blackKing,
    n: blackKnight,
    p: blackPawn,
    q: blackQueen,
    r: blackRook,
  },
};

function getPlayerColorLabel(playerColor: PlayerColor): string {
  return playerColor === 'w' ? 'White' : 'Black';
}

function getPieceSymbol(piece: PieceSymbol): string {
  const symbols: Record<PieceSymbol, string> = {
    b: '♝',
    k: '♚',
    n: '♞',
    p: '♟',
    q: '♛',
    r: '♜',
  };

  return symbols[piece];
}

function renderCapturedPieces(pieces: PieceSymbol[]) {
  if (!pieces.length) {
    return <Text style={styles.emptyCapturedText}>sin capturas</Text>;
  }

  return pieces.map((piece, index) => (
    <Text key={`${piece}-${index}`} style={styles.capturedPiece}>
      {getPieceSymbol(piece)}
    </Text>
  ));
}

function resolveSideChoice(sideChoice: SideChoice): PlayerColor {
  if (sideChoice === 'random') {
    return Math.random() > 0.5 ? 'w' : 'b';
  }

  return sideChoice === 'white' ? 'w' : 'b';
}

function getDisplayCell(row: number, col: number): BoardCell {
  const square = `${files[col]}${8 - row}`;

  return (
    boardAlignment.cells[square] ?? {
      height: 149,
      width: 149,
      x: 30 + col * 149,
      y: 30 + row * 149,
    }
  );
}

function getPieceGroup(item: BoardSquare): PieceGroup | null {
  if (!item.piece) {
    return null;
  }

  if (item.piece.color === 'w') {
    return item.piece.type === 'p' ? 'whitePawn' : 'whiteBack';
  }

  return item.piece.type === 'p' ? 'blackPawn' : 'blackBack';
}

function getPieceOverride(item: BoardSquare): PieceTuning {
  if (!item.piece) {
    return defaultPieceTuning;
  }

  const colorName = item.piece.color === 'w' ? 'white' : 'black';
  const pieceName = pieceNameByType[item.piece.type];
  const exactKey = `${colorName}_${pieceName}_${item.square}`;
  const exactOverride = boardAlignment.pieceOverrides[exactKey];

  if (exactOverride) {
    return exactOverride;
  }

  const tunedOverrides = Object.entries(boardAlignment.pieceOverrides)
    .filter(
      ([key, value]) =>
        key.startsWith(`${colorName}_${pieceName}_`) &&
        (value.scale !== 1 ||
          (value.scaleX ?? 1) !== 1 ||
          (value.scaleY ?? 1) !== 1 ||
          value.offsetX !== 0 ||
          value.offsetY !== 0),
    )
    .map(([, value]) => value);

  return tunedOverrides.length === 1 ? tunedOverrides[0] : defaultPieceTuning;
}

function markerColor(opacity: number): string {
  return `rgba(245, 214, 90, ${opacity})`;
}

function ChessSquare({
  cell,
  hintKind,
  item,
  isLastMove,
  isLegalTarget,
  isSelected,
  onPress,
  sourceScale,
}: {
  cell: BoardCell;
  hintKind: 'from' | 'to' | null;
  item: BoardSquare;
  isLastMove: boolean;
  isLegalTarget: boolean;
  isSelected: boolean;
  onPress: () => void;
  sourceScale: number;
}): React.JSX.Element {
  const pieceSource = item.piece
    ? pieceImages[item.piece.color][item.piece.type]
    : null;
  const pieceGroup = getPieceGroup(item);
  const pieceTuning = pieceGroup
    ? boardAlignment.pieces[pieceGroup]
    : defaultPieceTuning;
  const pieceOverride = getPieceOverride(item);
  const cellHeight = cell.height * sourceScale;
  const cellWidth = cell.width * sourceScale;
  const pieceHeight =
    cellHeight *
    pieceTuning.scale *
    (pieceTuning.scaleY ?? 1) *
    pieceOverride.scale *
    (pieceOverride.scaleY ?? 1);
  const pieceWidth =
    cellWidth *
    pieceTuning.scale *
    (pieceTuning.scaleX ?? 1) *
    pieceOverride.scale *
    (pieceOverride.scaleX ?? 1);
  const pieceOffsetX =
    (pieceTuning.offsetX + pieceOverride.offsetX) * sourceScale;
  const pieceOffsetY =
    (pieceTuning.offsetY + pieceOverride.offsetY) * sourceScale;
  const legalDotSize = boardAlignment.markers.dotSize * sourceScale;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Square ${item.square}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.square,
        {
          height: cellHeight,
          left: cell.x * sourceScale,
          top: cell.y * sourceScale,
          width: cellWidth,
        },
        isLastMove && {
          backgroundColor: markerColor(boardAlignment.markers.highlightOpacity),
        },
        isSelected && {
          backgroundColor: markerColor(
            boardAlignment.markers.selectionFillOpacity,
          ),
          borderColor: markerColor(
            boardAlignment.markers.selectionBorderOpacity,
          ),
          borderWidth: boardAlignment.markers.selectionBorderWidth,
        },
        hintKind === 'from' && styles.hintFromSquare,
        hintKind === 'to' && styles.hintToSquare,
        pressed && styles.pressedSquare,
      ]}
    >
      {pieceSource ? (
        <View
          pointerEvents="none"
          style={[
            styles.pieceStack,
            {
              height: pieceHeight,
              transform: [
                { translateX: pieceOffsetX },
                { translateY: pieceOffsetY },
              ],
              width: pieceWidth,
            },
          ]}
        >
          <Image
            resizeMode="contain"
            source={pieceSource}
            style={[styles.pieceImage, styles.pieceImageShadow]}
          />
          <Image
            resizeMode="contain"
            source={pieceSource}
            style={styles.pieceImage}
          />
        </View>
      ) : null}
      {isLegalTarget ? (
        <View
          style={[
            styles.legalDot,
            {
              borderRadius: legalDotSize / 2,
              height: legalDotSize,
              width: legalDotSize,
            },
          ]}
        />
      ) : null}
    </Pressable>
  );
}

function PromotionPicker({
  board,
  boardSize,
  onSelect,
  pendingPromotion,
  sourceScale,
}: {
  board: BoardSquare[];
  boardSize: number;
  onSelect: (piece: PromotionChoice) => void;
  pendingPromotion: PendingPromotion | null;
  sourceScale: number;
}): React.JSX.Element | null {
  if (!pendingPromotion) {
    return null;
  }

  const squareIndex = board.findIndex(
    item => item.square === pendingPromotion.to,
  );
  const row = squareIndex >= 0 ? Math.floor(squareIndex / 8) : 0;
  const col = squareIndex >= 0 ? squareIndex % 8 : 3;
  const cell = getDisplayCell(row, col);
  const cellHeight = cell.height * sourceScale;
  const cellWidth = cell.width * sourceScale;
  const pickerWidth = 252;
  const pickerTop =
    pendingPromotion.color === 'w'
      ? Math.min(cell.y * sourceScale + cellHeight + 8, boardSize - 72)
      : Math.max(cell.y * sourceScale - 72, 8);
  const pickerLeft = Math.max(
    8,
    Math.min(
      boardSize - pickerWidth - 8,
      cell.x * sourceScale + cellWidth / 2 - pickerWidth / 2,
    ),
  );

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.promotionPicker,
        {
          left: pickerLeft,
          top: pickerTop,
          width: pickerWidth,
        },
      ]}
    >
      {promotionChoices.map(piece => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Coronar a ${piece}`}
          key={piece}
          onPress={() => onSelect(piece)}
          style={({ pressed }) => [
            styles.promotionPieceButton,
            pressed && styles.promotionPieceButtonPressed,
          ]}
        >
          <Image
            resizeMode="contain"
            source={pieceImages[pendingPromotion.color][piece]}
            style={styles.promotionPieceImage}
          />
        </Pressable>
      ))}
    </View>
  );
}

export function OfflineClassicScreen({
  onBack,
}: {
  onBack: () => void;
}): React.JSX.Element {
  const [selectedBotElo, setSelectedBotElo] = useState(800);
  const [sideChoice, setSideChoice] = useState<SideChoice>('white');
  const [gameConfig, setGameConfig] = useState<{
    botElo: number;
    playerColor: PlayerColor;
    sideChoice: SideChoice;
  } | null>(null);

  if (!gameConfig) {
    return (
      <EloSetupScreen
        onBack={onBack}
        selectedBotElo={selectedBotElo}
        setSelectedBotElo={setSelectedBotElo}
        sideChoice={sideChoice}
        setSideChoice={setSideChoice}
        startGame={() =>
          setGameConfig({
            botElo: selectedBotElo,
            playerColor: resolveSideChoice(sideChoice),
            sideChoice,
          })
        }
      />
    );
  }

  return (
    <OfflineClassicGameScreen
      botElo={gameConfig.botElo}
      onBack={onBack}
      onSetup={() => setGameConfig(null)}
      playerColor={gameConfig.playerColor}
      sideChoice={gameConfig.sideChoice}
    />
  );
}

export function OfflineClassicGameScreen({
  botElo,
  onBack,
  onSetup,
  playerColor,
  sideChoice,
}: {
  botElo: number;
  onBack: () => void;
  onSetup: () => void;
  playerColor: PlayerColor;
  sideChoice: SideChoice;
}): React.JSX.Element {
  const [isResultDismissed, setIsResultDismissed] = useState(false);
  const [isRestartConfirmOpen, setIsRestartConfirmOpen] = useState(false);
  const [hintMove, setHintMove] = useState<SuggestedMove | null>(null);
  const [checkAdviceUntilMove, setCheckAdviceUntilMove] = useState<
    number | null
  >(null);
  const lastSoundEventId = useRef<number | null>(null);
  const moveHistoryScrollRef = useRef<ScrollView>(null);
  const wasPlayerInCheck = useRef(false);
  const {
    board,
    canRequestHint,
    canUndoMove,
    capturedByBot,
    capturedByPlayer,
    completePromotion,
    gameResult,
    getSuggestedMove,
    history,
    isBotThinking,
    isHintThinking,
    isPlayerInCheck,
    lastMove,
    lastMoveEvent,
    legalTargets,
    pendingPromotion,
    playHumanMove,
    requestSuggestedMove,
    resetGame,
    selectedSquare,
    suggestedMove,
    openingName,
    materialAdvantage,
    undoLastMove,
  } = useOfflineClassicGame(botElo, playerColor);
  const { playCaptureSound, playCheckSound, playMoveSound } = useChessSounds();
  const { height, width } = useWindowDimensions();
  const boardSize = Math.min(width - 36, 520);
  const sourceScale = boardSize / boardSourceSize;
  const resultEyebrow =
    gameResult?.outcome === 'draw'
      ? 'Tablas'
      : gameResult?.outcome === 'loss'
      ? 'Partida terminada'
      : 'Jaque mate';
  const shouldShowCheckAdvice =
    checkAdviceUntilMove !== null && history.length <= checkAdviceUntilMove;
  const openSetup = () => {
    setIsRestartConfirmOpen(false);
    setHintMove(null);
    resetGame();
    onSetup();
  };
  const showHint = async () => {
    const move =
      getSuggestedMove() ?? suggestedMove ?? (await requestSuggestedMove());

    setCheckAdviceUntilMove(null);

    if (!move) {
      setHintMove(null);
      return;
    }

    setHintMove(move);
  };

  useEffect(() => {
    if (!gameResult) {
      setIsResultDismissed(false);
    }
  }, [gameResult]);

  useEffect(() => {
    if (!lastMoveEvent || lastSoundEventId.current === lastMoveEvent.id) {
      return;
    }

    lastSoundEventId.current = lastMoveEvent.id;

    if (lastMoveEvent.kind === 'check' || lastMoveEvent.kind === 'checkmate') {
      playCheckSound();
      return;
    }

    if (lastMoveEvent.kind === 'capture') {
      playCaptureSound();
      return;
    }

    playMoveSound();
  }, [lastMoveEvent, playCaptureSound, playCheckSound, playMoveSound]);

  useEffect(() => {
    setHintMove(null);
  }, [history.length]);

  useEffect(() => {
    if (history.length === 0) {
      setCheckAdviceUntilMove(null);
      wasPlayerInCheck.current = false;
      return;
    }

    setCheckAdviceUntilMove(currentMoveLimit => {
      if (isPlayerInCheck && !wasPlayerInCheck.current) {
        return history.length + 2;
      }

      if (
        !isPlayerInCheck &&
        currentMoveLimit !== null &&
        history.length > currentMoveLimit
      ) {
        return null;
      }

      return currentMoveLimit;
    });

    wasPlayerInCheck.current = isPlayerInCheck;
  }, [history.length, isPlayerInCheck]);

  useEffect(() => {
    if (!history.length) {
      return;
    }

    requestAnimationFrame(() => {
      moveHistoryScrollRef.current?.scrollToEnd({ animated: true });
    });
  }, [history.length]);

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { minHeight: height }]}
      scrollEnabled={false}
      showsVerticalScrollIndicator={false}
      style={styles.gameScreen}
    >
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to main menu"
          onPress={onBack}
          style={({ pressed }) => [
            styles.iconButton,
            pressed && styles.iconButtonPressed,
          ]}
        >
          <ArrowLeft color="#071B4A" size={27} strokeWidth={3} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Reiniciar partida"
          onPress={() => setIsRestartConfirmOpen(true)}
          style={({ pressed }) => [
            styles.roundControlButton,
            pressed && styles.roundControlButtonPressed,
          ]}
        >
          <RotateCcw color="#0B75FF" size={29} strokeWidth={2.9} />
        </Pressable>
      </View>

      <View style={styles.gameTitleCard}>
        <Image
          resizeMode="contain"
          source={gameHeaderIcon}
          style={styles.gameTitleIcon}
        />
        {history.length ? (
          <ScrollView
            ref={moveHistoryScrollRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.moveHistoryStrip}
          >
            {history.slice(-8).map((move, index, visibleHistory) => {
              const absoluteIndex =
                history.length - visibleHistory.length + index;
              const isWhiteMove = absoluteIndex % 2 === 0;

              return (
                <View
                  key={`${move}-${absoluteIndex}`}
                  style={[
                    styles.moveChip,
                    isWhiteMove ? styles.whiteMoveChip : styles.blackMoveChip,
                  ]}
                >
                  <Text
                    allowFontScaling={false}
                    style={[
                      styles.moveChipSide,
                      isWhiteMove
                        ? styles.whiteMoveChipSide
                        : styles.blackMoveChipSide,
                    ]}
                  >
                    {isWhiteMove ? 'Blancas' : 'Negras'}
                  </Text>
                  <Text
                    allowFontScaling={false}
                    style={[
                      styles.moveChipText,
                      isWhiteMove
                        ? styles.whiteMoveChipText
                        : styles.blackMoveChipText,
                    ]}
                  >
                    {move}
                  </Text>
                </View>
              );
            })}
          </ScrollView>
        ) : (
          <Text allowFontScaling={false} style={styles.gameTitleText}>
            Nueva partida
          </Text>
        )}
      </View>

      <Text allowFontScaling={false} style={styles.openingText}>
        Inicio: {openingName}
      </Text>

      <View style={styles.playerBannerTop}>
        <View style={styles.botAvatar}>
          <Bot color="#155E8F" size={38} strokeWidth={2.8} />
        </View>
        <View style={styles.playerBannerCopy}>
          <Text allowFontScaling={false} style={styles.playerName}>
            Computadora ({botElo})
          </Text>
          <View style={styles.capturedRow}>
            {renderCapturedPieces(capturedByBot)}
          </View>
        </View>
        <View
          style={[
            styles.thinkingBadge,
            isBotThinking && styles.thinkingBadgeActive,
          ]}
        >
          {isBotThinking ? (
            <Zap color="#0B75FF" size={17} strokeWidth={2.8} />
          ) : (
            <Bot color="#0B75FF" size={17} strokeWidth={2.8} />
          )}
          <Text allowFontScaling={false} style={styles.thinkingBadgeText}>
            {isBotThinking ? 'Pensando' : 'Listo'}
          </Text>
        </View>
      </View>

      <View
        style={[
          styles.boardFrame,
          {
            height: boardSize,
            width: boardSize,
          },
        ]}
      >
        <Image
          resizeMode="stretch"
          source={boardSkin}
          style={[
            styles.boardImage,
            {
              height: boardSize * boardAlignment.boardImage.scaleY,
              left: boardAlignment.boardImage.offsetX * sourceScale,
              top: boardAlignment.boardImage.offsetY * sourceScale,
              width: boardSize * boardAlignment.boardImage.scaleX,
            },
            playerColor === 'b' && styles.rotatedBoardImage,
          ]}
        />
        <View
          style={[
            styles.board,
            {
              height: boardSize,
              width: boardSize,
            },
          ]}
        >
          {board.map((item, index) => {
            const row = Math.floor(index / 8);
            const col = index % 8;

            return (
              <ChessSquare
                cell={getDisplayCell(row, col)}
                hintKind={
                  hintMove?.from === item.square
                    ? 'from'
                    : hintMove?.to === item.square
                    ? 'to'
                    : null
                }
                isLastMove={
                  lastMove?.from === item.square || lastMove?.to === item.square
                }
                isLegalTarget={legalTargets.includes(item.square)}
                isSelected={selectedSquare === item.square}
                item={item}
                key={item.square}
                onPress={() => playHumanMove(item.square)}
                sourceScale={sourceScale}
              />
            );
          })}
        </View>
        <PromotionPicker
          board={board}
          boardSize={boardSize}
          onSelect={completePromotion}
          pendingPromotion={pendingPromotion}
          sourceScale={sourceScale}
        />
      </View>

      <View style={styles.playerBannerBottom}>
        <View style={styles.userAvatar}>
          <Text allowFontScaling={false} style={styles.userAvatarText}>
            G
          </Text>
        </View>
        <View style={styles.playerBannerCopy}>
          <Text allowFontScaling={false} style={styles.playerName}>
            Jugador local (1432)
          </Text>
          <View style={styles.capturedRow}>
            {renderCapturedPieces(capturedByPlayer)}
            {materialAdvantage > 0 ? (
              <Text allowFontScaling={false} style={styles.materialAdvantage}>
                +{materialAdvantage}
              </Text>
            ) : null}
          </View>
        </View>
        <View style={styles.sideBadge}>
          <Text allowFontScaling={false} style={styles.sideBadgeText}>
            {sideChoice === 'random'
              ? getPlayerColorLabel(playerColor)
              : sideChoice === 'white'
              ? 'Blancas'
              : 'Negras'}
          </Text>
        </View>
      </View>

      <View style={styles.bottomActions}>
        {shouldShowCheckAdvice ? (
          <View style={styles.checkHintPrompt}>
            <Text allowFontScaling={false} style={styles.checkHintTitle}>
              Jaque
            </Text>
            <Text allowFontScaling={false} style={styles.checkHintText}>
              Usa Pista para defenderte
            </Text>
          </View>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ver pista"
          disabled={!canRequestHint || isHintThinking}
          onPress={showHint}
          style={({ pressed }) => [
            styles.actionButton,
            (!canRequestHint || isHintThinking) && styles.actionButtonDisabled,
            pressed &&
              canRequestHint &&
              !isHintThinking &&
              styles.actionButtonPressed,
          ]}
        >
          <Lightbulb
            color={canRequestHint && !isHintThinking ? '#0F3850' : '#5D7483'}
            size={28}
            strokeWidth={2.7}
          />
          <Text
            allowFontScaling={false}
            style={[styles.actionButtonText, styles.hintActionButtonText]}
          >
            {isHintThinking
              ? 'Calculando'
              : suggestedMove
              ? 'Disponible'
              : 'Pista'}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Deshacer movimiento"
          disabled={!canUndoMove}
          onPress={undoLastMove}
          style={({ pressed }) => [
            styles.actionButton,
            !canUndoMove && styles.actionButtonDisabled,
            pressed && canUndoMove && styles.actionButtonPressed,
          ]}
        >
          <Undo2 color="#0F3850" size={29} strokeWidth={2.7} />
          <Text allowFontScaling={false} style={styles.actionButtonText}>
            Atrás
          </Text>
        </Pressable>
      </View>

      <Modal
        animationType="fade"
        onRequestClose={() => undefined}
        transparent
        visible={isHintThinking}
      >
        <View style={styles.hintLoadingBackdrop}>
          <View style={styles.hintLoadingSheet}>
            <View style={styles.hintLoadingIconRing}>
              <Lightbulb color="#0F3850" size={38} strokeWidth={2.8} />
            </View>
            <ActivityIndicator color="#9FD0FF" size="large" />
            <Text allowFontScaling={false} style={styles.hintLoadingTitle}>
              Calculando pista
            </Text>
            <Text allowFontScaling={false} style={styles.hintLoadingMessage}>
              Buscando la mejor jugada posible.
            </Text>
          </View>
        </View>
      </Modal>

      <Modal
        animationType="fade"
        onRequestClose={() => setIsResultDismissed(true)}
        transparent
        visible={Boolean(gameResult) && !isResultDismissed}
      >
        <View style={styles.modalRoot}>
          <View style={styles.resultSheet}>
            <Text style={styles.resultEyebrow}>{resultEyebrow}</Text>
            <Text style={styles.resultTitle}>{gameResult?.title}</Text>
            <Text style={styles.resultMessage}>{gameResult?.message}</Text>

            <View style={styles.resultActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close victory modal"
                onPress={() => setIsResultDismissed(true)}
                style={({ pressed }) => [
                  styles.resultSecondaryButton,
                  pressed && styles.resultButtonPressed,
                ]}
              >
                <Text style={styles.resultSecondaryText}>Cerrar</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Start a new game"
                onPress={openSetup}
                style={({ pressed }) => [
                  styles.resultPrimaryButton,
                  pressed && styles.resultButtonPressed,
                ]}
              >
                <Text style={styles.resultPrimaryText}>Nueva partida</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        animationType="fade"
        onRequestClose={() => setIsRestartConfirmOpen(false)}
        transparent
        visible={isRestartConfirmOpen}
      >
        <View style={styles.modalRoot}>
          <View style={styles.resultSheet}>
            <Text style={styles.resultEyebrow}>Reiniciar</Text>
            <Text style={styles.resultTitle}>¿Nueva partida?</Text>
            <Text style={styles.resultMessage}>
              Se borrará el progreso actual y volverás al menú de ELO.
            </Text>

            <View style={styles.resultActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancelar reinicio"
                onPress={() => setIsRestartConfirmOpen(false)}
                style={({ pressed }) => [
                  styles.resultSecondaryButton,
                  pressed && styles.resultButtonPressed,
                ]}
              >
                <Text style={styles.resultSecondaryText}>Cancelar</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Confirmar reinicio"
                onPress={openSetup}
                style={({ pressed }) => [
                  styles.resultPrimaryButton,
                  pressed && styles.resultButtonPressed,
                ]}
              >
                <Text style={styles.resultPrimaryText}>Reiniciar</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

function EloSetupScreen({
  onBack,
  selectedBotElo,
  setSelectedBotElo,
  setSideChoice,
  sideChoice,
  startGame,
}: {
  onBack: () => void;
  selectedBotElo: number;
  setSelectedBotElo: (elo: number) => void;
  setSideChoice: (sideChoice: SideChoice) => void;
  sideChoice: SideChoice;
  startGame: () => void;
}): React.JSX.Element {
  const eloProgress =
    ((selectedBotElo - minBotElo) / (maxBotElo - minBotElo)) * 100;
  const changeElo = (direction: -1 | 1) => {
    const nextElo = Math.max(
      minBotElo,
      Math.min(maxBotElo, selectedBotElo + direction * botEloStep),
    );

    setSelectedBotElo(nextElo);
  };
  const sideCards = [
    {
      icon: whiteSideIcon,
      label: 'Blancas',
      value: 'white' as SideChoice,
    },
    {
      icon: blackSideIcon,
      label: 'Negras',
      value: 'black' as SideChoice,
    },
    {
      icon: randomSideIcon,
      label: 'Aleatorio',
      value: 'random' as SideChoice,
    },
  ];

  return (
    <ScrollView
      contentContainerStyle={styles.eloSetupContent}
      showsVerticalScrollIndicator={false}
      style={styles.eloSetupScreen}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back to play menu"
        onPress={onBack}
        style={({ pressed }) => [
          styles.eloBackButton,
          pressed && styles.eloBackButtonPressed,
        ]}
      >
        <ArrowLeft color="#0C2D6F" size={22} strokeWidth={2.7} />
      </Pressable>

      <View style={styles.eloSheet}>
        <Text style={styles.eloEyebrow}>Dificultad del bot</Text>
        <Text style={styles.eloTitle}>Elegir ELO del bot</Text>
        <Text style={styles.eloRange}>Mín 400 • Máx 3200</Text>

        <View style={styles.eloStepper}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Lower bot ELO"
            onPress={() => changeElo(-1)}
            style={({ pressed }) => [
              styles.eloStepButton,
              pressed && styles.eloStepButtonPressed,
            ]}
          >
            <Text style={styles.eloStepText}>−</Text>
          </Pressable>

          <View style={styles.eloValueCard}>
            <Text style={styles.eloValueLabel}>ELO</Text>
            <Text style={styles.eloValue}>{selectedBotElo}</Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Raise bot ELO"
            onPress={() => changeElo(1)}
            style={({ pressed }) => [
              styles.eloStepButton,
              pressed && styles.eloStepButtonPressed,
            ]}
          >
            <Text style={styles.eloStepText}>+</Text>
          </Pressable>
        </View>

        <View style={styles.eloBar}>
          <View style={[styles.eloBarFill, { width: `${eloProgress}%` }]} />
          <View
            style={[
              styles.eloBarThumb,
              { left: `${Math.max(0, Math.min(100, eloProgress))}%` },
            ]}
          />
        </View>

        <View style={styles.eloOptions}>
          {botEloMarks.map(elo => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Set bot ELO ${elo}`}
              key={elo}
              onPress={() => setSelectedBotElo(elo)}
              style={({ pressed }) => [
                styles.eloTick,
                selectedBotElo === elo && styles.eloTickSelected,
                pressed && styles.eloTickPressed,
              ]}
            >
              <View
                style={[
                  styles.eloTickDot,
                  selectedBotElo === elo && styles.eloTickDotSelected,
                ]}
              />
              <Text
                style={[
                  styles.eloTickText,
                  selectedBotElo === elo && styles.eloTickTextSelected,
                ]}
              >
                {elo}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.sideLabel}>Elige tu lado</Text>
        <View style={styles.sideOptions}>
          {sideCards.map(({ icon, label, value }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Play as ${label}`}
              key={value}
              onPress={() => setSideChoice(value)}
              style={({ pressed }) => [
                styles.sideChip,
                sideChoice === value && styles.sideChipSelected,
                pressed && styles.sideChipPressed,
              ]}
            >
              <Image
                resizeMode="contain"
                source={icon}
                style={styles.sideIcon}
              />
              <Text
                style={[
                  styles.sideChipText,
                  sideChoice === value && styles.sideChipTextSelected,
                ]}
              >
                {label}
              </Text>
            </Pressable>
          ))}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Start offline game"
          onPress={startGame}
          style={({ pressed }) => [
            styles.startButton,
            pressed && styles.startButtonPressed,
          ]}
        >
          <Text style={styles.startButtonIcon}>▶</Text>
          <Text style={styles.startButtonText}>Iniciar partida</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  eloSetupScreen: {
    backgroundColor: '#F6FAFF',
    flex: 1,
  },
  eloSetupContent: {
    backgroundColor: '#F6FAFF',
    flexGrow: 1,
    justifyContent: 'center',
    paddingBottom: 28,
    paddingHorizontal: 18,
    paddingTop: 22,
  },
  eloBackButton: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#D8E8FF',
    borderRadius: 18,
    borderWidth: 1,
    height: 36,
    justifyContent: 'center',
    marginBottom: 16,
    width: 36,
  },
  eloBackButtonPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.96 }],
  },
  content: {
    alignItems: 'center',
    backgroundColor: '#F6FAFF',
    flexGrow: 1,
    paddingBottom: 26,
    paddingHorizontal: 12,
    paddingTop: 10,
  },
  gameScreen: {
    backgroundColor: '#F6FAFF',
  },
  topBar: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 82,
    width: '100%',
  },
  iconButton: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#DCEAFF',
    borderRadius: 23,
    borderWidth: 1,
    elevation: 3,
    height: 50,
    justifyContent: 'center',
    shadowColor: '#0B62D0',
    shadowOffset: { height: 5, width: 0 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    width: 50,
  },
  iconButtonPressed: {
    opacity: 0.72,
    transform: [{ scale: 0.96 }],
  },
  gameTitleCard: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#DCEAFF',
    borderRadius: 16,
    borderWidth: 1,
    elevation: 3,
    flexDirection: 'row',
    alignSelf: 'flex-start',
    marginTop: -18,
    minHeight: 58,
    paddingHorizontal: 9,
    shadowColor: '#0B62D0',
    shadowOffset: { height: 5, width: 0 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    width: '100%',
  },
  gameTitleIcon: {
    borderRadius: 12,
    height: 42,
    marginRight: 12,
    width: 42,
  },
  gameTitleText: {
    color: '#171923',
    flex: 1,
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 23,
  },
  moveHistoryStrip: {
    flex: 1,
  },
  moveChip: {
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    marginRight: 8,
    minHeight: 36,
    paddingHorizontal: 10,
  },
  whiteMoveChip: {
    backgroundColor: '#FFFFFF',
    borderColor: '#DCEAFF',
  },
  blackMoveChip: {
    backgroundColor: '#1D2633',
    borderColor: '#1D2633',
  },
  moveChipSide: {
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0,
    marginRight: 6,
  },
  whiteMoveChipSide: {
    color: '#0B75FF',
  },
  blackMoveChipSide: {
    color: '#D9EAFF',
  },
  moveChipText: {
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0,
  },
  whiteMoveChipText: {
    color: '#171923',
  },
  blackMoveChipText: {
    color: '#FFFFFF',
  },
  roundControlButton: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#DCEAFF',
    borderRadius: 28,
    borderWidth: 1,
    elevation: 3,
    height: 50,
    justifyContent: 'center',
    shadowColor: '#0B62D0',
    shadowOffset: { height: 5, width: 0 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    width: 50,
  },
  roundControlButtonPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.96 }],
  },
  openingText: {
    alignSelf: 'flex-start',
    color: '#61708A',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0,
    lineHeight: 20,
    marginTop: 16,
    paddingHorizontal: 4,
  },
  playerBannerTop: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#DCEAFF',
    borderRadius: 16,
    borderWidth: 1,
    elevation: 3,
    flexDirection: 'row',
    marginTop: 24,
    minHeight: 80,
    paddingHorizontal: 14,
    shadowColor: '#0B62D0',
    shadowOffset: { height: 5, width: 0 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    width: '100%',
  },
  playerBannerBottom: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#DCEAFF',
    borderRadius: 16,
    borderWidth: 1,
    elevation: 3,
    flexDirection: 'row',
    marginTop: 10,
    minHeight: 78,
    paddingHorizontal: 14,
    shadowColor: '#0B62D0',
    shadowOffset: { height: 5, width: 0 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    width: '100%',
  },
  botAvatar: {
    alignItems: 'center',
    backgroundColor: '#D9EAFF',
    borderRadius: 31,
    height: 58,
    justifyContent: 'center',
    marginRight: 16,
    width: 58,
  },
  userAvatar: {
    alignItems: 'center',
    backgroundColor: '#D9EAFF',
    borderColor: '#EAF4FF',
    borderRadius: 32,
    borderWidth: 3,
    height: 62,
    justifyContent: 'center',
    marginRight: 16,
    width: 62,
  },
  userAvatarText: {
    color: '#0B75FF',
    fontSize: 30,
    fontWeight: '900',
    lineHeight: 34,
  },
  playerBannerCopy: {
    flex: 1,
  },
  playerName: {
    color: '#171923',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 24,
  },
  capturedRow: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 3,
    minHeight: 22,
    marginTop: 4,
  },
  capturedPiece: {
    color: '#61708A',
    fontSize: 20,
    fontWeight: '900',
    lineHeight: 22,
  },
  emptyCapturedText: {
    color: '#8B98AB',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0,
    lineHeight: 18,
  },
  materialAdvantage: {
    color: '#18B21F',
    fontSize: 19,
    fontWeight: '900',
    lineHeight: 22,
    marginLeft: 4,
  },
  thinkingBadge: {
    alignItems: 'center',
    backgroundColor: '#EAF4FF',
    borderRadius: 21,
    flexDirection: 'row',
    gap: 5,
    height: 42,
    justifyContent: 'center',
    minWidth: 92,
    paddingHorizontal: 10,
  },
  thinkingBadgeActive: {
    backgroundColor: '#D9EAFF',
  },
  thinkingBadgeText: {
    color: '#0B75FF',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 14,
  },
  sideBadge: {
    backgroundColor: '#EAF4FF',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  sideBadgeText: {
    color: '#0B75FF',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0,
  },
  bottomActions: {
    alignItems: 'center',
    alignSelf: 'flex-end',
    flexDirection: 'row',
    gap: 12,
    marginTop: 'auto',
    marginBottom: 54,
    paddingRight: 12,
  },
  checkHintPrompt: {
    backgroundColor: '#FFF6D8',
    borderColor: '#FFD56A',
    borderRadius: 14,
    borderWidth: 1,
    elevation: 3,
    maxWidth: 176,
    paddingHorizontal: 11,
    paddingVertical: 9,
    shadowColor: '#C07A00',
    shadowOffset: { height: 5, width: 0 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  checkHintTitle: {
    color: '#8A5700',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 15,
  },
  checkHintText: {
    color: '#6F5A27',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0,
    lineHeight: 14,
    marginTop: 2,
  },
  actionButton: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#DCEAFF',
    borderRadius: 16,
    borderWidth: 1,
    elevation: 4,
    height: 72,
    justifyContent: 'center',
    shadowColor: '#0B62D0',
    shadowOffset: { height: 6, width: 0 },
    shadowOpacity: 0.1,
    shadowRadius: 14,
    width: 72,
  },
  actionButtonPressed: {
    opacity: 0.86,
    transform: [{ scale: 0.96 }],
  },
  actionButtonDisabled: {
    backgroundColor: '#EEF3FA',
    opacity: 0.72,
  },
  actionButtonText: {
    color: '#0B75FF',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0,
    marginTop: 2,
  },
  hintActionButtonText: {
    fontSize: 10,
  },
  hintLoadingBackdrop: {
    alignItems: 'center',
    backgroundColor: 'rgba(6, 16, 24, 0.78)',
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  hintLoadingSheet: {
    alignItems: 'center',
    backgroundColor: '#102638',
    borderColor: 'rgba(159, 208, 255, 0.72)',
    borderRadius: 18,
    borderWidth: 1.5,
    elevation: 12,
    paddingHorizontal: 22,
    paddingVertical: 24,
    shadowColor: '#000000',
    shadowOffset: { height: 14, width: 0 },
    shadowOpacity: 0.34,
    shadowRadius: 20,
    width: '84%',
  },
  hintLoadingIconRing: {
    alignItems: 'center',
    backgroundColor: '#9FD0FF',
    borderColor: 'rgba(217, 236, 255, 0.72)',
    borderRadius: 36,
    borderWidth: 2,
    height: 72,
    justifyContent: 'center',
    marginBottom: 16,
    width: 72,
  },
  hintLoadingTitle: {
    color: '#F7F7F2',
    fontSize: 21,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 27,
    marginTop: 16,
    textAlign: 'center',
  },
  hintLoadingMessage: {
    color: '#C9DDEB',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0,
    lineHeight: 19,
    marginTop: 6,
    textAlign: 'center',
  },
  boardFrame: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#DCEAFF',
    borderRadius: 0,
    borderWidth: 1,
    elevation: 4,
    justifyContent: 'center',
    marginTop: 10,
    overflow: 'visible',
    shadowColor: '#0B62D0',
    shadowOffset: { height: 7, width: 0 },
    shadowOpacity: 0.1,
    shadowRadius: 14,
  },
  boardImage: {
    height: '100%',
    position: 'absolute',
    width: '100%',
  },
  rotatedBoardImage: {
    transform: [{ rotate: '180deg' }],
  },
  board: {
    left: 0,
    position: 'absolute',
    top: 0,
  },
  promotionPicker: {
    alignItems: 'center',
    backgroundColor: 'rgba(8, 18, 26, 0.82)',
    borderColor: 'rgba(217, 236, 255, 0.28)',
    borderRadius: 14,
    borderWidth: 1,
    elevation: 8,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    paddingHorizontal: 9,
    paddingVertical: 8,
    position: 'absolute',
    shadowColor: '#000000',
    shadowOffset: { height: 8, width: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    zIndex: 20,
  },
  promotionPieceButton: {
    alignItems: 'center',
    backgroundColor: 'rgba(159, 208, 255, 0.18)',
    borderColor: 'rgba(217, 236, 255, 0.32)',
    borderRadius: 10,
    borderWidth: 1,
    height: 50,
    justifyContent: 'center',
    width: 50,
  },
  promotionPieceButtonPressed: {
    backgroundColor: 'rgba(159, 208, 255, 0.36)',
    transform: [{ scale: 0.95 }],
  },
  promotionPieceImage: {
    height: 42,
    width: 42,
  },
  square: {
    alignItems: 'center',
    backgroundColor: 'transparent',
    justifyContent: 'center',
    position: 'absolute',
  },
  lastMoveSquare: {
    backgroundColor: 'rgba(250, 226, 87, 0.42)',
  },
  selectedSquare: {
    borderColor: '#F7D65A',
    borderWidth: 2,
  },
  hintFromSquare: {
    backgroundColor: 'rgba(255, 52, 52, 0.42)',
    borderColor: 'rgba(255, 40, 40, 0.9)',
    borderWidth: 3,
  },
  hintToSquare: {
    backgroundColor: 'rgba(255, 52, 52, 0.3)',
    borderColor: 'rgba(255, 40, 40, 0.86)',
    borderWidth: 3,
  },
  pressedSquare: {
    opacity: 0.82,
  },
  pieceStack: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pieceImage: {
    height: '100%',
    position: 'absolute',
    width: '100%',
  },
  pieceImageShadow: {
    opacity: 0.26,
    tintColor: '#000000',
    transform: [{ translateY: 2 }, { scale: 0.94 }],
  },
  legalDot: {
    backgroundColor: 'rgba(20, 20, 18, 0.28)',
    borderColor: 'rgba(247, 247, 242, 0.3)',
    borderRadius: 11,
    borderWidth: 2,
    height: 22,
    position: 'absolute',
    width: 22,
  },
  infoRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
    width: '100%',
  },
  infoCard: {
    backgroundColor: '#274629',
    borderColor: '#45683E',
    borderRadius: 8,
    borderWidth: 1,
    flex: 1,
    minHeight: 62,
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  infoLabel: {
    color: '#A6C87A',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0,
    textTransform: 'uppercase',
  },
  infoValue: {
    color: '#F7F7F2',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0,
    marginTop: 4,
  },
  movesPanel: {
    backgroundColor: '#262522',
    borderColor: '#45433E',
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 12,
    minHeight: 72,
    padding: 12,
    width: '100%',
  },
  movesLabel: {
    color: '#A6C87A',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0,
    textTransform: 'uppercase',
  },
  movesScroller: {
    marginTop: 10,
  },
  moveCard: {
    alignItems: 'center',
    backgroundColor: '#1F3324',
    borderColor: '#45683E',
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    marginRight: 8,
    minHeight: 58,
    minWidth: 164,
    paddingHorizontal: 9,
    paddingVertical: 8,
  },
  moveNumber: {
    color: '#A6C87A',
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: 0,
    marginRight: 9,
  },
  moveSide: {
    flex: 1,
  },
  moveSideLabel: {
    color: '#A6C87A',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0,
    textTransform: 'uppercase',
  },
  moveSideText: {
    color: '#F7F7F2',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0,
  },
  moveDivider: {
    backgroundColor: '#45683E',
    height: 34,
    marginHorizontal: 8,
    width: 1,
  },
  emptyMovesText: {
    color: '#F7F7F2',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0,
    lineHeight: 21,
    marginTop: 6,
  },
  modalRoot: {
    alignItems: 'center',
    backgroundColor: 'rgba(18, 18, 16, 0.76)',
    flex: 1,
    justifyContent: 'center',
    padding: 18,
  },
  eloSheet: {
    backgroundColor: '#FFFFFF',
    borderColor: '#8FD0FF',
    borderRadius: 16,
    borderWidth: 1.5,
    elevation: 8,
    paddingHorizontal: 18,
    paddingVertical: 22,
    shadowColor: '#0B62D0',
    shadowOffset: { height: 12, width: 0 },
    shadowOpacity: 0.12,
    shadowRadius: 22,
    width: '100%',
  },
  resultSheet: {
    backgroundColor: '#262522',
    borderColor: '#81B64C',
    borderRadius: 8,
    borderWidth: 2,
    padding: 18,
    width: '100%',
  },
  resultEyebrow: {
    color: '#A6C87A',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0,
    textTransform: 'uppercase',
  },
  resultTitle: {
    color: '#FFFFFF',
    fontSize: 42,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 48,
    marginTop: 6,
  },
  resultMessage: {
    color: '#D7DACB',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0,
    lineHeight: 23,
    marginTop: 8,
  },
  resultActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  resultPrimaryButton: {
    alignItems: 'center',
    backgroundColor: '#81B64C',
    borderRadius: 8,
    flex: 1,
    justifyContent: 'center',
    minHeight: 52,
  },
  resultSecondaryButton: {
    alignItems: 'center',
    backgroundColor: '#33312D',
    borderColor: '#45433E',
    borderRadius: 8,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    minHeight: 52,
  },
  resultButtonPressed: {
    transform: [{ scale: 0.97 }],
  },
  resultPrimaryText: {
    color: '#1F1E1B',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0,
  },
  resultSecondaryText: {
    color: '#F7F7F2',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0,
  },
  eloEyebrow: {
    color: '#1477E8',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0,
  },
  eloTitle: {
    color: '#0A2A68',
    fontSize: 31,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 36,
    marginTop: 10,
  },
  eloRange: {
    color: '#50617A',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0,
    marginTop: 18,
  },
  eloStepper: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    marginTop: 28,
  },
  eloStepButton: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#DDEBFF',
    borderRadius: 13,
    borderWidth: 1,
    elevation: 3,
    height: 66,
    justifyContent: 'center',
    shadowColor: '#0B62D0',
    shadowOffset: { height: 5, width: 0 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    width: 66,
  },
  eloStepButtonPressed: {
    transform: [{ scale: 0.94 }],
  },
  eloStepText: {
    color: '#0B6FF0',
    fontSize: 36,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 40,
  },
  eloValueCard: {
    alignItems: 'center',
    backgroundColor: '#F8FBFF',
    borderColor: '#BFDFFF',
    borderRadius: 13,
    borderWidth: 1,
    flex: 1,
    minHeight: 92,
    justifyContent: 'center',
  },
  eloValueLabel: {
    color: '#0B6FF0',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0,
  },
  eloValue: {
    color: '#126EEA',
    fontSize: 47,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 54,
    textAlign: 'center',
  },
  eloBar: {
    backgroundColor: '#EAF0F8',
    borderRadius: 9,
    height: 10,
    marginHorizontal: 4,
    marginTop: 26,
  },
  eloBarFill: {
    backgroundColor: '#1988FF',
    borderRadius: 9,
    height: '100%',
  },
  eloBarThumb: {
    backgroundColor: '#FFFFFF',
    borderColor: '#1684FF',
    borderRadius: 13,
    borderWidth: 6,
    height: 26,
    marginLeft: -13,
    position: 'absolute',
    top: -8,
    width: 26,
  },
  eloOptions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
  },
  eloTick: {
    alignItems: 'center',
    flex: 1,
  },
  eloTickSelected: {
    transform: [{ translateY: -2 }],
  },
  eloTickPressed: {
    opacity: 0.7,
  },
  eloTickDot: {
    backgroundColor: '#CBD3DF',
    borderRadius: 7,
    height: 14,
    marginBottom: 5,
    width: 14,
  },
  eloTickDotSelected: {
    backgroundColor: '#6AA9FF',
  },
  eloTickText: {
    color: '#53627A',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0,
  },
  eloTickTextSelected: {
    color: '#0C2D6F',
    fontWeight: '900',
  },
  sideLabel: {
    color: '#1477E8',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0,
    marginTop: 26,
  },
  sideOptions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  sideChip: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E1E8F2',
    borderRadius: 13,
    borderWidth: 1,
    flex: 1,
    minHeight: 82,
    justifyContent: 'center',
    paddingHorizontal: 6,
    paddingVertical: 8,
  },
  sideChipSelected: {
    backgroundColor: '#F3F9FF',
    borderColor: '#0B75FF',
  },
  sideChipPressed: {
    transform: [{ scale: 0.96 }],
  },
  sideIcon: {
    height: 30,
    marginBottom: 6,
    width: 34,
  },
  sideChipText: {
    color: '#526078',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0,
  },
  sideChipTextSelected: {
    color: '#0B6FF0',
  },
  startButton: {
    alignItems: 'center',
    backgroundColor: '#0B75FF',
    borderRadius: 11,
    flexDirection: 'row',
    gap: 12,
    minHeight: 58,
    justifyContent: 'center',
    marginTop: 24,
  },
  startButtonPressed: {
    transform: [{ scale: 0.98 }],
  },
  startButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: 0,
  },
  startButtonIcon: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '900',
    lineHeight: 24,
  },
});
