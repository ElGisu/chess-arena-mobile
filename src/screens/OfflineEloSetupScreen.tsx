import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  ImageSourcePropType,
  LayoutChangeEvent,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  ArrowLeft,
  Coffee,
  Crown,
  Play,
  TrendingUp,
  Trophy,
  User,
} from 'lucide-react-native';
import Svg, { Circle } from 'react-native-svg';

import eloHeroImage from '../../menu/menu de elo/image.png';
import minusIcon from '../assets/elo/reference/minus.png';
import plusIcon from '../assets/elo/reference/plus.png';
import blackSideIcon from '../assets/elo/reference/side_black.png';
import randomSideIcon from '../assets/elo/reference/side_random.png';
import whiteSideIcon from '../assets/elo/reference/side_white.png';
import { warmUpStockfish } from '../chess/stockfishEngine';

export type SideChoice = 'white' | 'black' | 'random';
export type PlayerColor = 'w' | 'b';

export type OfflineGameConfig = {
  botElo: number;
  playerColor: PlayerColor;
  sideChoice: SideChoice;
};

const minBotElo = 400;
const maxBotElo = 3200;
const botEloStep = 100;
const eloRingSize = 178;
const eloRingStroke = 12;
const eloRingRadius = (eloRingSize - eloRingStroke) / 2;
const eloRingCircumference = 2 * Math.PI * eloRingRadius;
const eloRingArc = eloRingCircumference * 0.78;
const eloBands = [
  { elo: 400, label: 'Principiante', Icon: User },
  { elo: 1000, label: 'Casual', Icon: Coffee },
  { elo: 1600, label: 'Intermedio', Icon: TrendingUp },
  { elo: 2200, label: 'Avanzado', Icon: Trophy },
  { elo: 2800, label: 'Maestro', Icon: Crown },
];

function eloBandLabel(elo: number): string {
  if (elo >= 2800) {
    return 'Maestro';
  }

  if (elo >= 2200) {
    return 'Avanzado';
  }

  if (elo >= 1600) {
    return 'Intermedio';
  }

  if (elo >= 1000) {
    return 'Casual';
  }

  return 'Principiante';
}

function resolveSideChoice(sideChoice: SideChoice): PlayerColor {
  if (sideChoice === 'random') {
    return Math.random() > 0.5 ? 'w' : 'b';
  }

  return sideChoice === 'white' ? 'w' : 'b';
}

export function OfflineEloSetupScreen({
  onBack,
  onStartGame,
}: {
  onBack: () => void;
  onStartGame: (config: OfflineGameConfig) => void;
}): React.JSX.Element {
  const [selectedBotElo, setSelectedBotElo] = useState(800);
  const [sideChoice, setSideChoice] = useState<SideChoice>('white');
  const barTouchRef = useRef<View>(null);
  const barPageXRef = useRef(0);
  const startButtonSweep = useRef(new Animated.Value(0)).current;
  const [barWidth, setBarWidth] = useState(1);
  const [isDraggingElo, setIsDraggingElo] = useState(false);
  const eloProgress =
    ((selectedBotElo - minBotElo) / (maxBotElo - minBotElo)) * 100;
  const eloProgressRatio = eloProgress / 100;
  const eloRingOffset = eloRingArc * (1 - eloProgressRatio);
  const selectedBand = eloBandLabel(selectedBotElo);
  const sideCards: {
    icon: ImageSourcePropType;
    label: string;
    value: SideChoice;
  }[] = [
    { icon: whiteSideIcon, label: 'Blancas', value: 'white' as SideChoice },
    { icon: blackSideIcon, label: 'Negras', value: 'black' as SideChoice },
    { icon: randomSideIcon, label: 'Aleatorio', value: 'random' as SideChoice },
  ];
  useEffect(() => {
    warmUpStockfish();
  }, []);

  useEffect(() => {
    const sweepAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(startButtonSweep, {
          duration: 720,
          easing: Easing.out(Easing.cubic),
          toValue: 1,
          useNativeDriver: true,
        }),
        Animated.delay(850),
      ]),
      { resetBeforeIteration: true },
    );

    sweepAnimation.start();

    return () => sweepAnimation.stop();
  }, [startButtonSweep]);

  const startButtonSweepStyle = {
    transform: [
      {
        translateX: startButtonSweep.interpolate({
          inputRange: [0, 1],
          outputRange: [-140, 340],
        }),
      },
      { rotate: '12deg' },
    ],
  };

  const changeElo = (direction: -1 | 1) => {
    setSelectedBotElo(currentElo =>
      Math.max(
        minBotElo,
        Math.min(maxBotElo, currentElo + direction * botEloStep),
      ),
    );
  };
  const setEloFromPageX = (
    pageX: number,
    pageXStart = barPageXRef.current,
    width = barWidth,
  ) => {
    const progress = Math.max(0, Math.min(1, (pageX - pageXStart) / width));
    const rawElo = minBotElo + progress * (maxBotElo - minBotElo);
    const steppedElo = Math.round(rawElo / botEloStep) * botEloStep;

    setSelectedBotElo(Math.max(minBotElo, Math.min(maxBotElo, steppedElo)));
  };
  const updateBarWidth = (event: LayoutChangeEvent) => {
    setBarWidth(Math.max(1, event.nativeEvent.layout.width));
  };
  const eloPanResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: event => {
          setIsDraggingElo(true);
          barTouchRef.current?.measureInWindow((x, _y, width) => {
            const nextWidth = Math.max(1, width);
            barPageXRef.current = x;
            setBarWidth(nextWidth);
            setEloFromPageX(event.nativeEvent.pageX, x, nextWidth);
          });
        },
        onPanResponderMove: (_event, gestureState) => {
          setEloFromPageX(gestureState.moveX);
        },
        onPanResponderRelease: () => setIsDraggingElo(false),
        onPanResponderTerminate: () => setIsDraggingElo(false),
        onPanResponderTerminationRequest: () => false,
        onStartShouldSetPanResponder: () => true,
      }),
    [barWidth],
  );

  const startGame = () => {
    warmUpStockfish();
    onStartGame({
      botElo: selectedBotElo,
      playerColor: resolveSideChoice(sideChoice),
      sideChoice,
    });
  };

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      scrollEnabled={false}
      showsVerticalScrollIndicator={false}
      style={styles.screen}
    >
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Volver al menú de jugar"
          onPress={onBack}
          style={({ pressed }) => [
            styles.backButton,
            pressed && styles.backButtonPressed,
          ]}
        >
          <ArrowLeft color="#071B4A" size={27} strokeWidth={3} />
        </Pressable>
        <Text
          adjustsFontSizeToFit
          allowFontScaling={false}
          minimumFontScale={0.82}
          numberOfLines={1}
          style={styles.headerTitle}
        >
          Configuración de partida
        </Text>
      </View>

      <View style={styles.heroCard}>
        <Image
          resizeMode="stretch"
          source={eloHeroImage}
          style={styles.heroImage}
        />
        <View style={styles.heroTextBlock}>
          <Text allowFontScaling={false} style={styles.heroEyebrow}>
            Partida personalizada
          </Text>
          <Text allowFontScaling={false} style={styles.heroTitle}>
            Ajusta la dificultad
          </Text>
          <Text allowFontScaling={false} style={styles.heroBody}>
            Elige el nivel del bot antes de comenzar.
          </Text>
        </View>
      </View>

      <View style={styles.eloCard}>
        <View style={styles.cardHeaderRow}>
          <View>
            <Text allowFontScaling={false} style={styles.sectionTitle}>
              Nivel del bot
            </Text>
            <Text allowFontScaling={false} style={styles.range}>
              Mín 400 • Máx 3200
            </Text>
          </View>
        </View>

        <View style={styles.eloDialRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Bajar ELO del bot"
            onPress={() => changeElo(-1)}
            style={({ pressed }) => [
              styles.stepButton,
              pressed && styles.stepButtonPressed,
            ]}
          >
            <Image
              resizeMode="contain"
              source={minusIcon}
              style={styles.stepIcon}
            />
          </Pressable>

          <View style={styles.eloDial}>
            <Svg
              height={eloRingSize}
              width={eloRingSize}
              style={styles.eloRing}
            >
              <Circle
                cx={eloRingSize / 2}
                cy={eloRingSize / 2}
                fill="none"
                r={eloRingRadius}
                rotation={-220}
                origin={`${eloRingSize / 2}, ${eloRingSize / 2}`}
                stroke="#EEF3FA"
                strokeDasharray={`${eloRingArc} ${eloRingCircumference}`}
                strokeLinecap="round"
                strokeWidth={eloRingStroke}
              />
              <Circle
                cx={eloRingSize / 2}
                cy={eloRingSize / 2}
                fill="none"
                r={eloRingRadius}
                rotation={-220}
                origin={`${eloRingSize / 2}, ${eloRingSize / 2}`}
                stroke="#0B75FF"
                strokeDasharray={`${eloRingArc} ${eloRingCircumference}`}
                strokeDashoffset={eloRingOffset}
                strokeLinecap="round"
                strokeWidth={eloRingStroke}
              />
            </Svg>
            <View style={styles.eloDialCenter}>
              <Text allowFontScaling={false} style={styles.valueLabel}>
                ELO
              </Text>
              <Text allowFontScaling={false} style={styles.value}>
                {selectedBotElo}
              </Text>
              <Text allowFontScaling={false} style={styles.valueBand}>
                {selectedBand}
              </Text>
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Subir ELO del bot"
            onPress={() => changeElo(1)}
            style={({ pressed }) => [
              styles.stepButton,
              pressed && styles.stepButtonPressed,
            ]}
          >
            <Image
              resizeMode="contain"
              source={plusIcon}
              style={styles.stepIcon}
            />
          </Pressable>
        </View>

        <View
          ref={barTouchRef}
          {...eloPanResponder.panHandlers}
          onLayout={updateBarWidth}
          style={styles.barTouchArea}
        >
          <View style={styles.bar}>
            <View style={[styles.barFill, { width: `${eloProgress}%` }]} />
            <View
              style={[
                styles.barThumb,
                { left: `${Math.max(0, Math.min(100, eloProgress))}%` },
              ]}
            />
          </View>
        </View>

        <View style={styles.eloOptions}>
          {eloBands.map(({ elo, label, Icon }) => {
            const isSelected = selectedBand === label;

            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Elegir nivel ${label}`}
                key={label}
                onPress={() => setSelectedBotElo(elo)}
                style={({ pressed }) => [
                  styles.eloBand,
                  pressed && styles.eloBandPressed,
                ]}
              >
                <View
                  style={[
                    styles.eloBandIcon,
                    isSelected && styles.eloBandIconSelected,
                  ]}
                >
                  <Icon
                    color={isSelected ? '#0B75FF' : '#8B97A8'}
                    size={23}
                    strokeWidth={2.8}
                  />
                </View>
                <Text
                  allowFontScaling={false}
                  style={[
                    styles.eloBandText,
                    isSelected && styles.eloBandTextSelected,
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.sideCard}>
        <Text allowFontScaling={false} style={styles.sectionTitle}>
          Elige tu lado
        </Text>
        <View style={styles.sideOptions}>
          {sideCards.map(({ icon, label, value }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Jugar con ${label}`}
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
                allowFontScaling={false}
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
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Iniciar partida"
        onPress={startGame}
        style={({ pressed }) => [
          styles.startButton,
          pressed && styles.startButtonPressed,
        ]}
      >
        <Animated.View
          pointerEvents="none"
          style={[styles.startButtonSweep, startButtonSweepStyle]}
        />
        <Play color="#FFFFFF" fill="#FFFFFF" size={28} strokeWidth={2.6} />
        <Text allowFontScaling={false} style={styles.startButtonText}>
          Iniciar partida
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: '#F6FAFF',
    flex: 1,
  },
  content: {
    backgroundColor: '#F6FAFF',
    flexGrow: 1,
    paddingBottom: 14,
    paddingHorizontal: 18,
    paddingTop: 8,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    marginBottom: 10,
  },
  backButton: {
    alignItems: 'center',
    borderRadius: 23,
    height: 46,
    justifyContent: 'center',
    width: 46,
  },
  backButtonPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.96 }],
  },
  backIcon: {
    height: 46,
    width: 46,
  },
  headerTitle: {
    color: '#151821',
    flex: 1,
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 0,
    lineHeight: 24,
  },
  heroCard: {
    backgroundColor: '#EEF6FF',
    borderColor: '#DBE8F7',
    borderRadius: 18,
    borderWidth: 1,
    elevation: 3,
    height: 164,
    justifyContent: 'center',
    marginBottom: 16,
    overflow: 'hidden',
    shadowColor: '#0B62D0',
    shadowOffset: { height: 5, width: 0 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
  },
  heroImage: {
    height: '145%',
    position: 'absolute',
    right: -2,
    top: '-20%',
    width: '100%',
  },
  heroTextBlock: {
    maxWidth: '60%',
    paddingLeft: 18,
  },
  heroEyebrow: {
    color: '#0B75FF',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0,
  },
  heroTitle: {
    color: '#171923',
    fontSize: 21,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 25,
    marginTop: 7,
  },
  heroBody: {
    color: '#5F6C80',
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0,
    lineHeight: 18,
    marginTop: 7,
  },
  eloCard: {
    backgroundColor: '#FFFFFF',
    borderColor: '#DFE9F5',
    borderRadius: 18,
    borderWidth: 1,
    elevation: 4,
    padding: 13,
    shadowColor: '#0B62D0',
    shadowOffset: { height: 7, width: 0 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
  },
  cardHeaderRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    color: '#171923',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 22,
  },
  range: {
    color: '#61708A',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0,
    marginTop: 5,
  },
  infoBubble: {
    alignItems: 'center',
    backgroundColor: '#D8EAFF',
    borderRadius: 18,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  infoIcon: {
    borderRadius: 18,
    height: 38,
    overflow: 'hidden',
    width: 38,
  },
  eloDialRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  stepButton: {
    alignItems: 'center',
    borderRadius: 15,
    height: 58,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 58,
  },
  stepButtonPressed: {
    transform: [{ scale: 0.94 }],
  },
  stepIcon: {
    height: 58,
    width: 58,
  },
  eloDial: {
    alignItems: 'center',
    height: eloRingSize,
    justifyContent: 'center',
    width: eloRingSize,
  },
  eloRing: {
    position: 'absolute',
  },
  eloDialCenter: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#EEF3FA',
    borderRadius: 67,
    borderWidth: 1,
    elevation: 2,
    height: 134,
    justifyContent: 'center',
    shadowColor: '#0B62D0',
    shadowOffset: { height: 5, width: 0 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    width: 134,
  },
  valueLabel: {
    color: '#62718B',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0,
  },
  value: {
    color: '#0B75FF',
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: -0.8,
    lineHeight: 38,
    textAlign: 'center',
  },
  valueBand: {
    color: '#0B75FF',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0,
  },
  barTouchArea: {
    height: 34,
    justifyContent: 'center',
    marginTop: 8,
  },
  bar: {
    backgroundColor: '#E8EEF7',
    borderRadius: 8,
    height: 10,
  },
  barFill: {
    backgroundColor: '#0B75FF',
    borderRadius: 8,
    height: '100%',
  },
  barThumb: {
    backgroundColor: '#FFFFFF',
    borderColor: '#0B75FF',
    borderRadius: 9,
    borderWidth: 4,
    height: 18,
    marginLeft: -9,
    position: 'absolute',
    top: -4,
    width: 18,
  },
  eloOptions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 5,
  },
  eloBand: {
    alignItems: 'center',
    flex: 1,
  },
  eloBandPressed: {
    opacity: 0.74,
  },
  eloBandIcon: {
    alignItems: 'center',
    backgroundColor: '#F0F3F8',
    borderRadius: 17,
    height: 34,
    justifyContent: 'center',
    marginBottom: 5,
    width: 34,
  },
  eloBandIconSelected: {
    backgroundColor: '#E4F1FF',
  },
  eloBandText: {
    color: '#62718B',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0,
    textAlign: 'center',
  },
  eloBandTextSelected: {
    color: '#0B75FF',
    fontWeight: '900',
  },
  sideCard: {
    backgroundColor: '#FFFFFF',
    borderColor: '#DFE9F5',
    borderRadius: 18,
    borderWidth: 1,
    elevation: 3,
    marginTop: 14,
    padding: 13,
    shadowColor: '#0B62D0',
    shadowOffset: { height: 6, width: 0 },
    shadowOpacity: 0.07,
    shadowRadius: 12,
  },
  sideOptions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 9,
  },
  sideChip: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#DFE8F4',
    borderRadius: 13,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    minHeight: 84,
    paddingHorizontal: 6,
    paddingVertical: 8,
  },
  sideChipSelected: {
    backgroundColor: '#F8FBFF',
    borderColor: '#0B75FF',
    borderWidth: 1.5,
  },
  sideChipPressed: {
    transform: [{ scale: 0.96 }],
  },
  sideIcon: {
    borderRadius: 14,
    height: 46,
    marginBottom: 6,
    overflow: 'hidden',
    width: 46,
  },
  sideChipText: {
    color: '#171923',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0,
  },
  sideChipTextSelected: {
    color: '#0B75FF',
  },
  startButton: {
    alignItems: 'center',
    backgroundColor: '#086DEB',
    borderRadius: 16,
    elevation: 5,
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'center',
    marginTop: 24,
    minHeight: 62,
    overflow: 'hidden',
    shadowColor: '#0B62D0',
    shadowOffset: { height: 8, width: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 14,
  },
  startButtonPressed: {
    backgroundColor: '#045AC4',
    transform: [{ scale: 0.98 }],
  },
  startButtonSweep: {
    backgroundColor: '#FFFFFF',
    bottom: -18,
    opacity: 0.22,
    position: 'absolute',
    top: -18,
    width: 58,
  },
  startButtonText: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: 0,
  },
});
