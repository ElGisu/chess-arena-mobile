import React, { useMemo, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { ArrowLeft, Footprints, RotateCcw, Shield } from 'lucide-react-native';

import barrierBoardImage from '../../menu/ajaedres con barras/image.png';
import blackPawn from '../assets/skin1/black_pawn.png';
import whitePawn from '../assets/skin1/white_pawn.png';
import { useChessSounds } from '../audio/useChessSounds';

type PlayerId = 'blue' | 'gold';
type ActionMode = 'horizontal' | 'move' | 'vertical';
type BarrierOrientation = 'horizontal' | 'vertical';

type BoardPoint = {
  col: number;
  row: number;
};

type Barrier = {
  col: number;
  id: string;
  orientation: BarrierOrientation;
  owner: PlayerId;
  row: number;
};

const boardCells = 9;
const startingBarriers = 10;

const initialPositions: Record<PlayerId, BoardPoint> = {
  blue: { col: 4, row: 8 },
  gold: { col: 4, row: 0 },
};

const playerMeta: Record<
  PlayerId,
  {
    goal: string;
    label: string;
    shortLabel: string;
  }
> = {
  blue: {
    goal: 'Llega arriba',
    label: 'Jugador azul',
    shortLabel: 'Azul',
  },
  gold: {
    goal: 'Llega abajo',
    label: 'Jugador dorado',
    shortLabel: 'Dorado',
  },
};

function otherPlayer(player: PlayerId): PlayerId {
  return player === 'blue' ? 'gold' : 'blue';
}

function pointKey(point: BoardPoint): string {
  return `${point.row}-${point.col}`;
}

function barrierKey(
  orientation: BarrierOrientation,
  row: number,
  col: number,
): string {
  return `${orientation}-${row}-${col}`;
}

function isBlockedByBarrier(
  barriers: Barrier[],
  from: BoardPoint,
  to: BoardPoint,
): boolean {
  const rowDelta = to.row - from.row;
  const colDelta = to.col - from.col;

  if (Math.abs(rowDelta) + Math.abs(colDelta) !== 1) {
    return true;
  }

  return barriers.some(barrier => {
    if (rowDelta !== 0 && barrier.orientation === 'horizontal') {
      const crossedRow = Math.min(from.row, to.row);

      return (
        barrier.row === crossedRow &&
        from.col >= barrier.col &&
        from.col <= barrier.col + 1
      );
    }

    if (colDelta !== 0 && barrier.orientation === 'vertical') {
      const crossedCol = Math.min(from.col, to.col);

      return (
        barrier.col === crossedCol &&
        from.row >= barrier.row &&
        from.row <= barrier.row + 1
      );
    }

    return false;
  });
}

function hasWon(player: PlayerId, position: BoardPoint): boolean {
  return player === 'blue' ? position.row === 0 : position.row === 8;
}

export function BarrierChessScreen({
  onBack,
}: {
  onBack: () => void;
}): React.JSX.Element {
  const { height, width } = useWindowDimensions();
  const { playMoveSound } = useChessSounds();
  const [actionMode, setActionMode] = useState<ActionMode>('move');
  const [activePlayer, setActivePlayer] = useState<PlayerId>('blue');
  const [barriers, setBarriers] = useState<Barrier[]>([]);
  const [positions, setPositions] =
    useState<Record<PlayerId, BoardPoint>>(initialPositions);
  const [winner, setWinner] = useState<PlayerId | null>(null);
  const boardSize = Math.min(width - 24, 520, height * 0.53);
  const boardInset = boardSize * 0.043;
  const gridSize = boardSize - boardInset * 2;
  const cellSize = gridSize / boardCells;
  const activePosition = positions[activePlayer];
  const occupiedSquare = pointKey(positions[otherPlayer(activePlayer)]);
  const remainingBarriers = {
    blue:
      startingBarriers -
      barriers.filter(barrier => barrier.owner === 'blue').length,
    gold:
      startingBarriers -
      barriers.filter(barrier => barrier.owner === 'gold').length,
  };

  const legalTargets = useMemo(() => {
    const candidates: BoardPoint[] = [
      { col: activePosition.col, row: activePosition.row - 1 },
      { col: activePosition.col + 1, row: activePosition.row },
      { col: activePosition.col, row: activePosition.row + 1 },
      { col: activePosition.col - 1, row: activePosition.row },
    ];

    return candidates.filter(target => {
      if (
        target.col < 0 ||
        target.col >= boardCells ||
        target.row < 0 ||
        target.row >= boardCells
      ) {
        return false;
      }

      if (pointKey(target) === occupiedSquare) {
        return false;
      }

      return !isBlockedByBarrier(barriers, activePosition, target);
    });
  }, [activePosition, barriers, occupiedSquare]);

  const switchTurn = () => {
    setActionMode('move');
    setActivePlayer(current => otherPlayer(current));
  };

  const resetMatch = () => {
    setActionMode('move');
    setActivePlayer('blue');
    setBarriers([]);
    setPositions(initialPositions);
    setWinner(null);
  };

  const movePawn = (target: BoardPoint) => {
    if (winner || actionMode !== 'move') {
      return;
    }

    const isLegal = legalTargets.some(
      legalTarget =>
        legalTarget.row === target.row && legalTarget.col === target.col,
    );

    if (!isLegal) {
      return;
    }

    playMoveSound();
    setPositions(current => ({
      ...current,
      [activePlayer]: target,
    }));

    if (hasWon(activePlayer, target)) {
      setWinner(activePlayer);
      return;
    }

    switchTurn();
  };

  const placeBarrier = (
    orientation: BarrierOrientation,
    row: number,
    col: number,
  ) => {
    if (
      winner ||
      actionMode === 'move' ||
      actionMode !== orientation ||
      remainingBarriers[activePlayer] <= 0
    ) {
      return;
    }

    const id = barrierKey(orientation, row, col);
    const alreadyUsed = barriers.some(barrier => barrier.id === id);

    if (alreadyUsed) {
      return;
    }

    playMoveSound();
    setBarriers(current => [
      ...current,
      {
        col,
        id,
        orientation,
        owner: activePlayer,
        row,
      },
    ]);
    switchTurn();
  };

  const renderPlayerPanel = (player: PlayerId) => {
    const isActive = activePlayer === player && !winner;

    return (
      <View
        style={[
          styles.playerPanel,
          player === 'blue' ? styles.bluePanel : styles.goldPanel,
          isActive && styles.activePlayerPanel,
        ]}
      >
        <View
          style={[
            styles.playerToken,
            player === 'blue' ? styles.blueToken : styles.goldToken,
          ]}
        >
          <Image
            resizeMode="contain"
            source={player === 'blue' ? whitePawn : blackPawn}
            style={styles.panelPawn}
          />
        </View>
        <View style={styles.playerCopy}>
          <Text allowFontScaling={false} style={styles.playerName}>
            {playerMeta[player].label}
          </Text>
          <Text allowFontScaling={false} style={styles.playerGoal}>
            {playerMeta[player].goal}
          </Text>
        </View>
        <View style={styles.barrierCounter}>
          <Shield color="#8A5A21" size={16} strokeWidth={2.8} />
          <Text allowFontScaling={false} style={styles.barrierCounterText}>
            {remainingBarriers[player]}
          </Text>
        </View>
      </View>
    );
  };

  const renderPawn = (player: PlayerId) => {
    const position = positions[player];
    const pawnSize = cellSize * 0.78;

    return (
      <Pressable
        accessibilityLabel={`Peón ${playerMeta[player].shortLabel}`}
        accessibilityRole="button"
        key={player}
        onPress={() => setActionMode('move')}
        style={({ pressed }) => [
          styles.boardPawn,
          {
            height: pawnSize,
            left: boardInset + position.col * cellSize + (cellSize - pawnSize) / 2,
            top: boardInset + position.row * cellSize + (cellSize - pawnSize) / 2,
            width: pawnSize,
          },
          player === 'blue' ? styles.bluePawnRing : styles.goldPawnRing,
          activePlayer === player && !winner && styles.activePawnRing,
          pressed && styles.pressedBoardElement,
        ]}
      >
        <Image
          resizeMode="contain"
          source={player === 'blue' ? whitePawn : blackPawn}
          style={styles.boardPawnImage}
        />
      </Pressable>
    );
  };

  const renderLegalTargets = () =>
    actionMode === 'move'
      ? legalTargets.map(target => {
          const targetSize = Math.max(18, cellSize * 0.26);

          return (
            <Pressable
              accessibilityLabel={`Mover a fila ${target.row + 1}, columna ${
                target.col + 1
              }`}
              accessibilityRole="button"
              key={pointKey(target)}
              onPress={() => movePawn(target)}
              style={({ pressed }) => [
                styles.legalMoveTarget,
                {
                  borderRadius: targetSize / 2,
                  height: targetSize,
                  left:
                    boardInset +
                    target.col * cellSize +
                    (cellSize - targetSize) / 2,
                  top:
                    boardInset +
                    target.row * cellSize +
                    (cellSize - targetSize) / 2,
                  width: targetSize,
                },
                pressed && styles.pressedBoardElement,
              ]}
            />
          );
        })
      : null;

  const barrierFrameFor = (
    orientation: BarrierOrientation,
    row: number,
    col: number,
  ) => {
    const thickness = Math.max(8, cellSize * 0.13);
    const length = cellSize * 1.76;

    if (orientation === 'horizontal') {
      return {
        height: thickness,
        left: boardInset + col * cellSize + cellSize * 0.12,
        top: boardInset + (row + 1) * cellSize - thickness / 2,
        width: length,
      };
    }

    return {
      height: length,
      left: boardInset + (col + 1) * cellSize - thickness / 2,
      top: boardInset + row * cellSize + cellSize * 0.12,
      width: thickness,
    };
  };

  const renderPlacedBarriers = () =>
    barriers.map(barrier => (
      <View
        key={barrier.id}
        pointerEvents="none"
        style={[
          styles.placedBarrier,
          barrier.owner === 'blue'
            ? styles.bluePlacedBarrier
            : styles.goldPlacedBarrier,
          barrierFrameFor(barrier.orientation, barrier.row, barrier.col),
        ]}
      />
    ));

  const renderBarrierSlots = (orientation: BarrierOrientation) => {
    if (actionMode !== orientation) {
      return null;
    }

    return Array.from({ length: 8 }).flatMap((_, row) =>
      Array.from({ length: 8 }).map((__, col) => {
        const frame = barrierFrameFor(orientation, row, col);
        const isUsed = barriers.some(
          barrier => barrier.id === barrierKey(orientation, row, col),
        );

        return (
          <Pressable
            accessibilityLabel={`Colocar barrera ${
              orientation === 'horizontal' ? 'horizontal' : 'vertical'
            }`}
            accessibilityRole="button"
            disabled={isUsed || remainingBarriers[activePlayer] <= 0}
            key={barrierKey(orientation, row, col)}
            onPress={() => placeBarrier(orientation, row, col)}
            style={({ pressed }) => [
              styles.barrierSlot,
              frame,
              isUsed && styles.usedBarrierSlot,
              pressed && !isUsed && styles.pressedBoardElement,
            ]}
          />
        );
      }),
    );
  };

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { minHeight: height }]}
      showsVerticalScrollIndicator={false}
      style={styles.screen}
    >
      <View style={styles.topBar}>
        <Pressable
          accessibilityLabel="Volver a minijuegos"
          accessibilityRole="button"
          onPress={onBack}
          style={({ pressed }) => [
            styles.iconButton,
            pressed && styles.buttonPressed,
          ]}
        >
          <ArrowLeft color="#071B4A" size={27} strokeWidth={3} />
        </Pressable>

        <View style={styles.titleBlock}>
          <Text allowFontScaling={false} style={styles.screenTitle}>
            Ajedrez con barreras
          </Text>
          <Text allowFontScaling={false} style={styles.screenSubtitle}>
            Plantilla local por turnos
          </Text>
        </View>

        <Pressable
          accessibilityLabel="Reiniciar minijuego"
          accessibilityRole="button"
          onPress={resetMatch}
          style={({ pressed }) => [
            styles.iconButton,
            styles.resetButton,
            pressed && styles.buttonPressed,
          ]}
        >
          <RotateCcw color="#0B75FF" size={27} strokeWidth={2.8} />
        </Pressable>
      </View>

      {renderPlayerPanel('gold')}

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
          source={barrierBoardImage}
          style={[
            styles.boardImage,
            {
              height: boardSize,
              width: boardSize,
            },
          ]}
        />

        {renderLegalTargets()}
        {renderBarrierSlots('horizontal')}
        {renderBarrierSlots('vertical')}
        {renderPlacedBarriers()}
        {renderPawn('gold')}
        {renderPawn('blue')}
      </View>

      {renderPlayerPanel('blue')}

      <View style={styles.controlsCard}>
        <View style={styles.turnHeader}>
          <View
            style={[
              styles.turnDot,
              activePlayer === 'blue' ? styles.blueDot : styles.goldDot,
            ]}
          />
          <Text allowFontScaling={false} style={styles.turnText}>
            Turno: {playerMeta[activePlayer].shortLabel}
          </Text>
        </View>

        <View style={styles.modeRow}>
          <Pressable
            accessibilityLabel="Modo mover"
            accessibilityRole="button"
            onPress={() => setActionMode('move')}
            style={({ pressed }) => [
              styles.modeButton,
              actionMode === 'move' && styles.modeButtonActive,
              pressed && styles.buttonPressed,
            ]}
          >
            <Footprints
              color={actionMode === 'move' ? '#FFFFFF' : '#0B62D0'}
              size={19}
              strokeWidth={2.8}
            />
            <Text
              allowFontScaling={false}
              style={[
                styles.modeButtonText,
                actionMode === 'move' && styles.modeButtonTextActive,
              ]}
            >
              Mover
            </Text>
          </Pressable>

          <Pressable
            accessibilityLabel="Modo barrera horizontal"
            accessibilityRole="button"
            onPress={() => setActionMode('horizontal')}
            style={({ pressed }) => [
              styles.modeButton,
              actionMode === 'horizontal' && styles.modeButtonActive,
              pressed && styles.buttonPressed,
            ]}
          >
            <View
              style={[
                styles.modeBarrierIcon,
                actionMode === 'horizontal' && styles.modeBarrierIconActive,
              ]}
            />
            <Text
              allowFontScaling={false}
              style={[
                styles.modeButtonText,
                actionMode === 'horizontal' && styles.modeButtonTextActive,
              ]}
            >
              Barrera H
            </Text>
          </Pressable>

          <Pressable
            accessibilityLabel="Modo barrera vertical"
            accessibilityRole="button"
            onPress={() => setActionMode('vertical')}
            style={({ pressed }) => [
              styles.modeButton,
              actionMode === 'vertical' && styles.modeButtonActive,
              pressed && styles.buttonPressed,
            ]}
          >
            <View
              style={[
                styles.modeBarrierIcon,
                styles.modeBarrierIconVertical,
                actionMode === 'vertical' && styles.modeBarrierIconActive,
              ]}
            />
            <Text
              allowFontScaling={false}
              style={[
                styles.modeButtonText,
                actionMode === 'vertical' && styles.modeButtonTextActive,
              ]}
            >
              Barrera V
            </Text>
          </Pressable>
        </View>

        <Text allowFontScaling={false} style={styles.helperText}>
          Mueve el peón o coloca una barrera. Después pasa al otro jugador.
        </Text>
      </View>

      <Modal
        animationType="fade"
        onRequestClose={() => setWinner(null)}
        transparent
        visible={Boolean(winner)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.resultSheet}>
            <Text allowFontScaling={false} style={styles.resultEyebrow}>
              Meta alcanzada
            </Text>
            <Text allowFontScaling={false} style={styles.resultTitle}>
              Gana {winner ? playerMeta[winner].shortLabel : ''}
            </Text>
            <Text allowFontScaling={false} style={styles.resultMessage}>
              La plantilla ya alterna turnos, mueve peones y coloca barreras.
            </Text>

            <View style={styles.resultActions}>
              <Pressable
                accessibilityLabel="Cerrar resultado"
                accessibilityRole="button"
                onPress={() => setWinner(null)}
                style={({ pressed }) => [
                  styles.resultSecondaryButton,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text
                  allowFontScaling={false}
                  style={styles.resultSecondaryText}
                >
                  Ver tablero
                </Text>
              </Pressable>

              <Pressable
                accessibilityLabel="Nueva prueba"
                accessibilityRole="button"
                onPress={resetMatch}
                style={({ pressed }) => [
                  styles.resultPrimaryButton,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text allowFontScaling={false} style={styles.resultPrimaryText}>
                  Otra prueba
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: '#F6FAFF',
    flex: 1,
  },
  content: {
    paddingBottom: 22,
    paddingHorizontal: 12,
    paddingTop: 8,
  },
  topBar: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  iconButton: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#DDE6F4',
    borderRadius: 18,
    borderWidth: 1,
    elevation: 4,
    height: 46,
    justifyContent: 'center',
    shadowColor: '#14223A',
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    width: 46,
  },
  resetButton: {
    backgroundColor: '#FDFEFF',
  },
  buttonPressed: {
    opacity: 0.84,
    transform: [{ scale: 0.985 }],
  },
  titleBlock: {
    flex: 1,
  },
  screenTitle: {
    color: '#0B1733',
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 26,
  },
  screenSubtitle: {
    color: '#62718A',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0,
    lineHeight: 16,
    marginTop: 1,
  },
  playerPanel: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E1E9F5',
    borderRadius: 14,
    borderWidth: 1,
    elevation: 3,
    flexDirection: 'row',
    marginBottom: 10,
    minHeight: 70,
    paddingHorizontal: 12,
    paddingVertical: 10,
    shadowColor: '#14223A',
    shadowOffset: { height: 5, width: 0 },
    shadowOpacity: 0.07,
    shadowRadius: 14,
  },
  bluePanel: {
    marginBottom: 12,
    marginTop: 10,
  },
  goldPanel: {
    marginTop: 0,
  },
  activePlayerPanel: {
    borderColor: '#0B75FF',
    borderWidth: 2,
  },
  playerToken: {
    alignItems: 'center',
    borderRadius: 14,
    height: 48,
    justifyContent: 'center',
    marginRight: 11,
    width: 48,
  },
  blueToken: {
    backgroundColor: '#EAF3FF',
    borderColor: '#9CC7FF',
    borderWidth: 1,
  },
  goldToken: {
    backgroundColor: '#FFF3D7',
    borderColor: '#F1C66F',
    borderWidth: 1,
  },
  panelPawn: {
    height: 40,
    width: 40,
  },
  playerCopy: {
    flex: 1,
  },
  playerName: {
    color: '#0B1733',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 20,
  },
  playerGoal: {
    color: '#647287',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0,
    lineHeight: 16,
    marginTop: 2,
  },
  barrierCounter: {
    alignItems: 'center',
    backgroundColor: '#FFF8EA',
    borderColor: '#F0D59C',
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 5,
    minWidth: 54,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  barrierCounterText: {
    color: '#7A4D18',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0,
  },
  boardFrame: {
    alignSelf: 'center',
    backgroundColor: '#F9F2DA',
    borderRadius: 16,
    elevation: 10,
    overflow: 'hidden',
    shadowColor: '#8E7036',
    shadowOffset: { height: 12, width: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 18,
  },
  boardImage: {
    left: 0,
    position: 'absolute',
    top: 0,
  },
  boardPawn: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.7)',
    borderRadius: 999,
    borderWidth: 3,
    elevation: 6,
    justifyContent: 'center',
    position: 'absolute',
    shadowColor: '#10203A',
    shadowOffset: { height: 6, width: 0 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    zIndex: 10,
  },
  activePawnRing: {
    borderColor: '#0B75FF',
  },
  bluePawnRing: {
    borderColor: '#9AC8FF',
  },
  goldPawnRing: {
    borderColor: '#F7C85B',
  },
  boardPawnImage: {
    height: '95%',
    width: '95%',
  },
  legalMoveTarget: {
    backgroundColor: 'rgba(11, 117, 255, 0.44)',
    borderColor: 'rgba(255, 255, 255, 0.86)',
    borderWidth: 3,
    elevation: 4,
    position: 'absolute',
    zIndex: 6,
  },
  pressedBoardElement: {
    opacity: 0.7,
    transform: [{ scale: 0.96 }],
  },
  placedBarrier: {
    borderColor: 'rgba(255, 245, 218, 0.92)',
    borderRadius: 999,
    borderWidth: 2,
    elevation: 7,
    position: 'absolute',
    shadowColor: '#4E2E10',
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 7,
    zIndex: 8,
  },
  bluePlacedBarrier: {
    backgroundColor: '#9B6A32',
  },
  goldPlacedBarrier: {
    backgroundColor: '#C48A39',
  },
  barrierSlot: {
    backgroundColor: 'rgba(11, 117, 255, 0.2)',
    borderColor: 'rgba(255, 255, 255, 0.75)',
    borderRadius: 999,
    borderWidth: 1,
    position: 'absolute',
    zIndex: 7,
  },
  usedBarrierSlot: {
    opacity: 0,
  },
  controlsCard: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E1E9F5',
    borderRadius: 14,
    borderWidth: 1,
    elevation: 3,
    padding: 12,
    shadowColor: '#14223A',
    shadowOffset: { height: 5, width: 0 },
    shadowOpacity: 0.07,
    shadowRadius: 14,
  },
  turnHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  turnDot: {
    borderRadius: 6,
    height: 12,
    width: 12,
  },
  blueDot: {
    backgroundColor: '#0B75FF',
  },
  goldDot: {
    backgroundColor: '#E2A52D',
  },
  turnText: {
    color: '#0B1733',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  modeButton: {
    alignItems: 'center',
    backgroundColor: '#F4F8FF',
    borderColor: '#DCE7F7',
    borderRadius: 12,
    borderWidth: 1,
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 8,
  },
  modeButtonActive: {
    backgroundColor: '#0B75FF',
    borderColor: '#0B75FF',
  },
  modeButtonText: {
    color: '#0B62D0',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0,
  },
  modeButtonTextActive: {
    color: '#FFFFFF',
  },
  modeBarrierIcon: {
    backgroundColor: '#9B6A32',
    borderRadius: 999,
    height: 6,
    width: 24,
  },
  modeBarrierIconVertical: {
    transform: [{ rotate: '90deg' }],
  },
  modeBarrierIconActive: {
    backgroundColor: '#FFFFFF',
  },
  helperText: {
    color: '#68778E',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0,
    lineHeight: 17,
    marginTop: 10,
  },
  modalBackdrop: {
    alignItems: 'center',
    backgroundColor: 'rgba(7, 17, 35, 0.45)',
    flex: 1,
    justifyContent: 'center',
    padding: 22,
  },
  resultSheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    maxWidth: 360,
    padding: 18,
    width: '100%',
  },
  resultEyebrow: {
    color: '#0B75FF',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  resultTitle: {
    color: '#0B1733',
    fontSize: 25,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 30,
    marginTop: 5,
  },
  resultMessage: {
    color: '#5E6D84',
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
    marginTop: 8,
  },
  resultActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  resultSecondaryButton: {
    alignItems: 'center',
    borderColor: '#D7E2F2',
    borderRadius: 12,
    borderWidth: 1,
    flex: 1,
    minHeight: 44,
    justifyContent: 'center',
  },
  resultPrimaryButton: {
    alignItems: 'center',
    backgroundColor: '#0B75FF',
    borderRadius: 12,
    flex: 1,
    minHeight: 44,
    justifyContent: 'center',
  },
  resultSecondaryText: {
    color: '#0B1733',
    fontSize: 14,
    fontWeight: '900',
  },
  resultPrimaryText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },
});
