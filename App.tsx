import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  Image,
  ImageStyle,
  PanResponder,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import {
  OfflineEloSetupScreen,
  OfflineGameConfig,
} from './src/screens/OfflineEloSetupScreen';
import { BarrierChessScreen } from './src/screens/BarrierChessScreen';
import { ProblemsScreen } from './src/screens/ProblemsScreen';
import heroImage from './menu/ChatGPT Image 21 may 2026, 15_47_29.png';
import premiumHeroImage from './menu/ChatGPT Image 22 may 2026, 13_10_03.png';
import inviteHeroImage from './menu/ChatGPT Image 22 may 2026, 11_57_14.png';
import storeHeroImage from './menu/image.png';
import playHeroImage from './menu/menu jugar/image.png';
import bellIcon from './src/assets/home/icon_bell.png';
import dailyIcon from './src/assets/home/icon_daily.png';
import playIcon from './src/assets/home/icon_play.png';
import puzzlesIcon from './src/assets/home/icon_puzzles.png';
import rewardsIcon from './src/assets/home/icon_rewards.png';
import statsIcon from './src/assets/home/icon_stats.png';
import userIcon from './src/assets/home/icon_user.png';
import offlinePlayIcon from './src/assets/play/icon_offline.png';
import onlinePlayIcon from './src/assets/play/icon_online.png';
import minigamesPlayIcon from './src/assets/play/icon_minigames.png';
import quickPlayIcon from './src/assets/play/icon_quick.png';
import blackBishopPiece from './src/assets/skin1/black_bishop.png';
import blackKingPiece from './src/assets/skin1/black_king.png';
import blackKnightPiece from './src/assets/skin1/black_knight.png';
import blackPawnPiece from './src/assets/skin1/black_pawn.png';
import blackQueenPiece from './src/assets/skin1/black_queen.png';
import blackRookPiece from './src/assets/skin1/black_rook.png';
import whiteBishopPiece from './src/assets/skin1/white_bishop.png';
import whiteKingPiece from './src/assets/skin1/white_king.png';
import whitePawnPiece from './src/assets/skin1/white_pawn.png';

const BACKGROUND_COLOR = '#F8F9FB';
const HERO_SLIDE_COUNT = 4;
const SCREEN_TRANSITION_DURATION = 220;
const SCREEN_WIDTH = Dimensions.get('window').width;
const SCREEN_HEIGHT = Dimensions.get('window').height;
const SCREEN_SLIDE_DISTANCE = SCREEN_WIDTH;
const AUTH_TAB_THUMB_WIDTH = (SCREEN_WIDTH - 46) / 2;
const USER_NAME = 'INVITADO';

type OfflineGameScreenProps = OfflineGameConfig & {
  onBack: () => void;
  onSetup: () => void;
};

type OfflineGameModule = {
  OfflineClassicGameScreen: React.ComponentType<OfflineGameScreenProps>;
};

function App(): React.JSX.Element {
  const autoHeroTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const authBurstProgress = useRef(new Animated.Value(0)).current;
  const authDecorProgress = useRef(new Animated.Value(0)).current;
  const authSheetProgress = useRef(new Animated.Value(0)).current;
  const authTabProgress = useRef(new Animated.Value(0)).current;
  const heroCarouselProgress = useRef(new Animated.Value(0)).current;
  const currentHeroIndex = useRef(0);
  const pendingScreenTransition = useRef<
    | 'closeMinigames'
    | 'closePlay'
    | 'closeProblems'
    | 'minigames'
    | 'play'
    | 'problems'
    | null
  >(null);
  const transitionProgress = useRef(new Animated.Value(0)).current;
  const problemsTransitionProgress = useRef(new Animated.Value(0)).current;
  const minigamesTransitionProgress = useRef(new Animated.Value(0)).current;
  const [transitionRequestCount, setTransitionRequestCount] = useState(0);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [isAuthSheetVisible, setIsAuthSheetVisible] = useState(false);
  const [activeScreen, setActiveScreen] = useState<
    | 'home'
    | 'barrierGame'
    | 'minigames'
    | 'play'
    | 'offlineSetup'
    | 'offlineGame'
    | 'problems'
  >('home');
  const [offlineGameConfig, setOfflineGameConfig] =
    useState<OfflineGameConfig | null>(null);
  const [problemsBackTarget, setProblemsBackTarget] = useState<'home' | 'play'>(
    'home',
  );
  const OfflineGameScreen =
    activeScreen === 'offlineGame'
      ? (require('./src/screens/OfflineClassicScreen') as OfflineGameModule)
          .OfflineClassicGameScreen
      : null;

  const clearAutoHeroTimer = () => {
    if (autoHeroTimer.current) {
      clearTimeout(autoHeroTimer.current);
      autoHeroTimer.current = null;
    }
  };

  const scheduleAutoHeroAdvance = () => {
    clearAutoHeroTimer();
    const timer = setTimeout(() => {
      const nextHero = (currentHeroIndex.current + 1) % HERO_SLIDE_COUNT;
      animateHeroTo(nextHero, false);
    }, 7200);
    autoHeroTimer.current = timer;
    (timer as unknown as { unref?: () => void }).unref?.();
  };

  const animateHeroTo = (target: number, resetTimer = true) => {
    const nextTarget = Math.max(0, Math.min(HERO_SLIDE_COUNT - 1, target));
    if (resetTimer) {
      clearAutoHeroTimer();
    }

    heroCarouselProgress.stopAnimation();
    currentHeroIndex.current = nextTarget;
    Animated.timing(heroCarouselProgress, {
      duration: 360,
      easing: Easing.out(Easing.quad),
      isInteraction: false,
      toValue: nextTarget,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) {
        scheduleAutoHeroAdvance();
      }
    });
  };

  useEffect(() => {
    scheduleAutoHeroAdvance();

    return () => {
      clearAutoHeroTimer();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!isAuthSheetVisible) {
      authDecorProgress.stopAnimation();
      authDecorProgress.setValue(0);
      return;
    }

    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(authDecorProgress, {
          duration: 3600,
          easing: Easing.inOut(Easing.quad),
          isInteraction: false,
          toValue: 1,
          useNativeDriver: true,
        }),
        Animated.timing(authDecorProgress, {
          duration: 3600,
          easing: Easing.inOut(Easing.quad),
          isInteraction: false,
          toValue: 0,
          useNativeDriver: true,
        }),
      ]),
    );

    animation.start();

    return () => {
      animation.stop();
    };
  }, [authDecorProgress, isAuthSheetVisible]);

  useEffect(() => {
    if (activeScreen === 'play' && pendingScreenTransition.current === 'play') {
      pendingScreenTransition.current = null;
      Animated.timing(transitionProgress, {
        duration: SCREEN_TRANSITION_DURATION,
        easing: Easing.out(Easing.cubic),
        isInteraction: false,
        toValue: 1,
        useNativeDriver: true,
      }).start();
      return;
    }

    if (
      activeScreen === 'problems' &&
      pendingScreenTransition.current === 'problems'
    ) {
      pendingScreenTransition.current = null;
      Animated.timing(problemsTransitionProgress, {
        duration: SCREEN_TRANSITION_DURATION,
        easing: Easing.out(Easing.cubic),
        isInteraction: false,
        toValue: 1,
        useNativeDriver: true,
      }).start();
      return;
    }

    if (
      activeScreen === 'minigames' &&
      pendingScreenTransition.current === 'minigames'
    ) {
      pendingScreenTransition.current = null;
      Animated.timing(minigamesTransitionProgress, {
        duration: SCREEN_TRANSITION_DURATION,
        easing: Easing.out(Easing.cubic),
        isInteraction: false,
        toValue: 1,
        useNativeDriver: true,
      }).start();
      return;
    }

    if (
      activeScreen === 'play' &&
      pendingScreenTransition.current === 'closePlay'
    ) {
      pendingScreenTransition.current = null;
      Animated.timing(transitionProgress, {
        duration: SCREEN_TRANSITION_DURATION,
        easing: Easing.out(Easing.cubic),
        isInteraction: false,
        toValue: 0,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) {
          setOfflineGameConfig(null);
          setActiveScreen('home');
        }
      });
      return;
    }

    if (
      activeScreen === 'minigames' &&
      pendingScreenTransition.current === 'closeMinigames'
    ) {
      pendingScreenTransition.current = null;
      Animated.timing(minigamesTransitionProgress, {
        duration: SCREEN_TRANSITION_DURATION,
        easing: Easing.out(Easing.cubic),
        isInteraction: false,
        toValue: 0,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) {
          setActiveScreen('home');
        }
      });
      return;
    }

    if (
      activeScreen === 'problems' &&
      pendingScreenTransition.current === 'closeProblems'
    ) {
      pendingScreenTransition.current = null;
      Animated.timing(problemsTransitionProgress, {
        duration: SCREEN_TRANSITION_DURATION,
        easing: Easing.out(Easing.cubic),
        isInteraction: false,
        toValue: 0,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) {
          setActiveScreen(problemsBackTarget);
        }
      });
    }
  }, [
    activeScreen,
    minigamesTransitionProgress,
    problemsBackTarget,
    problemsTransitionProgress,
    transitionProgress,
    transitionRequestCount,
  ]);

  const renderHeroSlide = (
    slideIndex: number,
    image: typeof heroImage,
    title: string,
    subtitle: string,
    imageStyle: ImageStyle = heroImageStyle,
  ) => (
    <Animated.View
      key={title}
      style={[
        styles.heroSlide,
        {
          opacity: heroCarouselProgress.interpolate({
            extrapolate: 'clamp',
            inputRange: [slideIndex - 1, slideIndex, slideIndex + 1],
            outputRange: [0, 1, 0],
          }),
          transform: [
            {
              translateX: heroCarouselProgress.interpolate({
                extrapolate: 'clamp',
                inputRange: [slideIndex - 1, slideIndex, slideIndex + 1],
                outputRange: [24, 0, -24],
              }),
            },
          ],
        },
      ]}
    >
      <Image resizeMode="stretch" source={image} style={imageStyle} />
      <View style={styles.heroTextBlock}>
        <Text allowFontScaling={false} style={styles.heroTitle}>
          {title}
        </Text>
        <Text allowFontScaling={false} style={styles.heroSubtitle}>
          {subtitle}
        </Text>
      </View>
    </Animated.View>
  );

  const renderHeroDot = (dotIndex: number) => (
    <Animated.View
      key={dotIndex}
      style={[
        styles.heroDot,
        {
          opacity: heroCarouselProgress.interpolate({
            extrapolate: 'clamp',
            inputRange: [dotIndex - 1, dotIndex, dotIndex + 1],
            outputRange: [0.45, 1, 0.45],
          }),
        },
      ]}
    />
  );

  const renderPlayOption = (
    title: string,
    subtitle: string,
    icon: typeof onlinePlayIcon,
    accessibilityLabel: string,
    onPress?: () => void,
  ) => (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.playOptionCard,
        pressed && styles.cardPressed,
      ]}
    >
      <Image resizeMode="contain" source={icon} style={styles.playOptionIcon} />
      <View style={styles.playOptionCopy}>
        <Text allowFontScaling={false} style={styles.playOptionTitle}>
          {title}
        </Text>
        <Text allowFontScaling={false} style={styles.playOptionSubtitle}>
          {subtitle}
        </Text>
      </View>
      <Text allowFontScaling={false} style={styles.playOptionChevron}>
        ›
      </Text>
    </Pressable>
  );

  const renderMinigameOption = (
    title: string,
    subtitle: string,
    badge: string,
    variant: 'barriers' | 'explosive',
    accessibilityLabel: string,
    onPress?: () => void,
  ) => (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.minigameCard,
        pressed && styles.cardPressed,
      ]}
    >
      <View style={styles.minigamePreview}>
        <View style={styles.miniBoard}>
          {Array.from({ length: 9 }).map((_, squareIndex) => {
            const row = Math.floor(squareIndex / 3);
            const column = squareIndex % 3;

            return (
              <View
                key={squareIndex}
                style={[
                  styles.miniBoardSquare,
                  (row + column) % 2 === 0
                    ? styles.miniBoardSquareLight
                    : styles.miniBoardSquareDark,
                ]}
              />
            );
          })}
          {variant === 'explosive' ? (
            <>
              <View style={[styles.blastDot, styles.blastDotLarge]} />
              <View style={[styles.blastDot, styles.blastDotSmall]} />
              <Text allowFontScaling={false} style={styles.blastMark}>
                !
              </Text>
            </>
          ) : (
            <>
              <View style={[styles.barrierBlock, styles.barrierBlockLeft]} />
              <View style={[styles.barrierBlock, styles.barrierBlockRight]} />
            </>
          )}
        </View>
      </View>
      <View style={styles.minigameCopy}>
        <View style={styles.minigameTitleRow}>
          <Text allowFontScaling={false} style={styles.minigameTitle}>
            {title}
          </Text>
          <View
            style={[
              styles.minigameBadge,
              variant === 'explosive'
                ? styles.explosiveBadge
                : styles.barrierBadge,
            ]}
          >
            <Text
              allowFontScaling={false}
              style={[
                styles.minigameBadgeText,
                variant === 'explosive'
                  ? styles.explosiveBadgeText
                  : styles.barrierBadgeText,
              ]}
            >
              {badge}
            </Text>
          </View>
        </View>
        <Text allowFontScaling={false} style={styles.minigameSubtitle}>
          {subtitle}
        </Text>
      </View>
      <Text allowFontScaling={false} style={styles.playOptionChevron}>
        ›
      </Text>
    </Pressable>
  );

  const openPlayScreen = () => {
    setOfflineGameConfig(null);
    transitionProgress.stopAnimation();
    transitionProgress.setValue(0);
    pendingScreenTransition.current = 'play';
    setActiveScreen('play');
  };

  const openMinigamesScreen = () => {
    minigamesTransitionProgress.stopAnimation();
    minigamesTransitionProgress.setValue(0);
    pendingScreenTransition.current = 'minigames';
    setActiveScreen('minigames');
  };

  const closePlayScreen = () => {
    transitionProgress.stopAnimation();
    pendingScreenTransition.current = 'closePlay';
    setTransitionRequestCount(current => current + 1);
  };

  const closeMinigamesScreen = () => {
    minigamesTransitionProgress.stopAnimation();
    pendingScreenTransition.current = 'closeMinigames';
    setTransitionRequestCount(current => current + 1);
  };

  const openProblemsScreen = (backTarget: 'home' | 'play') => {
    setProblemsBackTarget(backTarget);
    problemsTransitionProgress.stopAnimation();
    problemsTransitionProgress.setValue(0);
    pendingScreenTransition.current = 'problems';
    setActiveScreen('problems');
  };

  const closeProblemsScreen = () => {
    problemsTransitionProgress.stopAnimation();
    pendingScreenTransition.current = 'closeProblems';
    setTransitionRequestCount(current => current + 1);
  };

  const stirAuthPieces = () => {
    authBurstProgress.stopAnimation();
    authBurstProgress.setValue(1);
    Animated.spring(authBurstProgress, {
      bounciness: 11,
      isInteraction: false,
      speed: 9,
      toValue: 0,
      useNativeDriver: true,
    }).start();
  };

  const selectAuthMode = (mode: 'login' | 'register') => {
    setAuthMode(mode);
    authTabProgress.stopAnimation();
    Animated.timing(authTabProgress, {
      duration: 340,
      easing: Easing.out(Easing.cubic),
      isInteraction: true,
      toValue: mode === 'register' ? 0 : 1,
      useNativeDriver: true,
    }).start();
  };

  const openAuthSheet = () => {
    setAuthMode('register');
    setTermsAccepted(false);
    setIsAuthSheetVisible(true);
    authTabProgress.stopAnimation();
    authTabProgress.setValue(0);
    stirAuthPieces();
    authSheetProgress.stopAnimation();
    Animated.timing(authSheetProgress, {
      duration: 260,
      easing: Easing.out(Easing.cubic),
      isInteraction: true,
      toValue: 1,
      useNativeDriver: true,
    }).start();
  };

  const closeAuthSheet = () => {
    stirAuthPieces();
    authSheetProgress.stopAnimation();
    Animated.timing(authSheetProgress, {
      duration: 190,
      easing: Easing.in(Easing.cubic),
      isInteraction: true,
      toValue: 0,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) {
        setIsAuthSheetVisible(false);
      }
    });
  };

  const toggleAuthSheet = () => {
    if (isAuthSheetVisible) {
      closeAuthSheet();
      return;
    }

    openAuthSheet();
  };

  const playAnimatedStyle = {
    transform: [
      {
        translateX: transitionProgress.interpolate({
          inputRange: [0, 1],
          outputRange: [SCREEN_SLIDE_DISTANCE, 0],
        }),
      },
    ],
  };
  const problemsAnimatedStyle = {
    transform: [
      {
        translateX: problemsTransitionProgress.interpolate({
          inputRange: [0, 1],
          outputRange: [SCREEN_SLIDE_DISTANCE, 0],
        }),
      },
    ],
  };
  const minigamesAnimatedStyle = {
    transform: [
      {
        translateX: minigamesTransitionProgress.interpolate({
          inputRange: [0, 1],
          outputRange: [SCREEN_SLIDE_DISTANCE, 0],
        }),
      },
    ],
  };
  const authSheetAnimatedStyle = {
    opacity: authSheetProgress.interpolate({
      inputRange: [0, 0.2, 1],
      outputRange: [0, 1, 1],
    }),
    transform: [
      {
        translateY: authSheetProgress.interpolate({
          inputRange: [0, 1],
          outputRange: [SCREEN_HEIGHT, 0],
        }),
      },
    ],
  };
  const authDecorShift = authDecorProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [-34, 34],
  });
  const authDecorShiftReverse = authDecorProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [28, -28],
  });
  const authDecorFloat = authDecorProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -10],
  });
  const authBurstLeft = authBurstProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -46],
  });
  const authBurstRight = authBurstProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 46],
  });
  const authBurstUp = authBurstProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -36],
  });
  const authBurstDown = authBurstProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 36],
  });
  const authBurstScale = authBurstProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.18],
  });
  const authTabIndicatorStyle = {
    transform: [
      {
        translateX: authTabProgress.interpolate({
          inputRange: [0, 1],
          outputRange: [0, AUTH_TAB_THUMB_WIDTH],
        }),
      },
    ],
  };

  const heroPanResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_event, gestureState) =>
        Math.abs(gestureState.dx) > 12 &&
        Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.25,
      onPanResponderGrant: () => {
        clearAutoHeroTimer();
        heroCarouselProgress.stopAnimation();
      },
      onPanResponderRelease: (_event, gestureState) => {
        if (gestureState.vx < -0.35 || gestureState.dx < -52) {
          animateHeroTo((currentHeroIndex.current + 1) % HERO_SLIDE_COUNT);
          return;
        }

        if (gestureState.vx > 0.35 || gestureState.dx > 52) {
          animateHeroTo(
            (currentHeroIndex.current - 1 + HERO_SLIDE_COUNT) %
              HERO_SLIDE_COUNT,
          );
          return;
        }

        animateHeroTo(currentHeroIndex.current);
      },
      onPanResponderTerminate: () => {
        animateHeroTo(currentHeroIndex.current);
      },
    }),
  ).current;

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" backgroundColor={BACKGROUND_COLOR} />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.appFrame}>
          <Animated.View
            pointerEvents={activeScreen === 'home' ? 'auto' : 'none'}
            style={styles.animatedScreen}
          >
            <ScrollView
              contentContainerStyle={styles.content}
              showsVerticalScrollIndicator={false}
              style={styles.screen}
            >
              <View style={styles.topHeader}>
                <Pressable
                  accessibilityLabel="Perfil de usuario"
                  accessibilityRole="button"
                  onPress={toggleAuthSheet}
                  style={({ pressed }) => [
                    styles.profileButton,
                    pressed && styles.cardPressed,
                  ]}
                >
                  <View style={styles.profileCircle}>
                    <Image
                      resizeMode="contain"
                      source={userIcon}
                      style={styles.userIcon}
                    />
                  </View>
                  <Text allowFontScaling={false} style={styles.profileName}>
                    {USER_NAME}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityLabel="Notificaciones"
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.notificationButton,
                    pressed && styles.cardPressed,
                  ]}
                >
                  <Image
                    resizeMode="contain"
                    source={bellIcon}
                    style={styles.notificationIcon}
                  />
                </Pressable>
              </View>

              <View style={styles.heroBanner} {...heroPanResponder.panHandlers}>
                {renderHeroSlide(
                  0,
                  heroImage,
                  'Bienvenido',
                  'Mejora tu juego, desafia tu mente\ny disfruta del ajedrez.',
                )}
                {renderHeroSlide(
                  1,
                  storeHeroImage,
                  'Tienda',
                  'Gana monedas y visita la tienda\npara mejorar tus piezas.',
                )}
                {renderHeroSlide(
                  2,
                  inviteHeroImage,
                  'Invita',
                  'Invita a alguien y gana\nrecompensas especiales.',
                  inviteHeroImageStyle,
                )}
                {renderHeroSlide(
                  3,
                  premiumHeroImage,
                  'Premium',
                  'Desbloquea ventajas y gana\nmás recompensas.',
                )}
              </View>
              <View style={styles.heroDots}>
                {[0, 1, 2, 3].map(renderHeroDot)}
              </View>

              <View style={styles.featureRow}>
                <Pressable
                  accessibilityLabel="Jugar ahora"
                  accessibilityRole="button"
                  onPress={openPlayScreen}
                  style={({ pressed }) => [
                    styles.featureCard,
                    pressed && styles.cardPressed,
                  ]}
                >
                  <Image
                    resizeMode="contain"
                    source={playIcon}
                    style={styles.cardIcon}
                  />
                  <Text allowFontScaling={false} style={styles.cardTitle}>
                    Jugar
                  </Text>
                  <Text allowFontScaling={false} style={styles.cardSubtitle}>
                    Juega contra la IA, localmente{'\n'}o con amigos en línea.
                  </Text>
                  <View style={styles.primaryButton}>
                    <Text
                      allowFontScaling={false}
                      style={styles.primaryButtonText}
                    >
                      Jugar ahora
                    </Text>
                  </View>
                </Pressable>

                <Pressable
                  accessibilityLabel="Resolver problemas"
                  accessibilityRole="button"
                  onPress={() => openProblemsScreen('home')}
                  style={({ pressed }) => [
                    styles.featureCard,
                    pressed && styles.cardPressed,
                  ]}
                >
                  <Image
                    resizeMode="contain"
                    source={puzzlesIcon}
                    style={styles.cardIcon}
                  />
                  <Text allowFontScaling={false} style={styles.cardTitle}>
                    Problemas
                  </Text>
                  <Text allowFontScaling={false} style={styles.cardSubtitle}>
                    Resuelve acertijos y mejora{'\n'}tu táctica.
                  </Text>
                  <View style={styles.outlineButton}>
                    <Text
                      allowFontScaling={false}
                      style={styles.outlineButtonText}
                    >
                      Resolver problemas
                    </Text>
                  </View>
                </Pressable>
              </View>

              <View style={styles.featureRow}>
                <Pressable
                  accessibilityLabel="Abrir minijuegos"
                  accessibilityRole="button"
                  onPress={openMinigamesScreen}
                  style={({ pressed }) => [
                    styles.featureCard,
                    pressed && styles.cardPressed,
                  ]}
                >
                  <Image
                    resizeMode="contain"
                    source={minigamesPlayIcon}
                    style={styles.cardIcon}
                  />
                  <Text allowFontScaling={false} style={styles.cardTitle}>
                    Minijuegos
                  </Text>
                  <Text allowFontScaling={false} style={styles.cardSubtitle}>
                    Modos rápidos y reglas locas{'\n'}para cambiar el ritmo.
                  </Text>
                  <View style={styles.purpleOutlineButton}>
                    <Text
                      allowFontScaling={false}
                      style={styles.purpleButtonText}
                    >
                      Jugar minijuegos
                    </Text>
                  </View>
                </Pressable>

                <Pressable
                  accessibilityLabel="Ver estadísticas"
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.featureCard,
                    pressed && styles.cardPressed,
                  ]}
                >
                  <Image
                    resizeMode="contain"
                    source={statsIcon}
                    style={styles.cardIcon}
                  />
                  <Text allowFontScaling={false} style={styles.cardTitle}>
                    Estadísticas
                  </Text>
                  <Text allowFontScaling={false} style={styles.cardSubtitle}>
                    Consulta tu progreso{'\n'}y rendimiento.
                  </Text>
                  <View style={styles.orangeOutlineButton}>
                    <Text
                      allowFontScaling={false}
                      style={styles.orangeButtonText}
                    >
                      Ver estadísticas
                    </Text>
                  </View>
                </Pressable>
              </View>

              <View style={styles.listStack}>
                <Pressable
                  accessibilityLabel="Recompensas"
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.listCard,
                    pressed && styles.cardPressed,
                  ]}
                >
                  <Image
                    resizeMode="contain"
                    source={rewardsIcon}
                    style={styles.listIcon}
                  />
                  <View style={styles.listCopy}>
                    <Text allowFontScaling={false} style={styles.listTitle}>
                      Recompensas
                    </Text>
                    <Text allowFontScaling={false} style={styles.listSubtitle}>
                      Reclama premios y revisa tus recompensas.
                    </Text>
                  </View>
                  <Text allowFontScaling={false} style={styles.chevron}>
                    ›
                  </Text>
                </Pressable>

                <Pressable
                  accessibilityLabel="Desafíos diarios"
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.listCard,
                    pressed && styles.cardPressed,
                  ]}
                >
                  <Image
                    resizeMode="contain"
                    source={dailyIcon}
                    style={styles.listIcon}
                  />
                  <View style={styles.listCopy}>
                    <Text allowFontScaling={false} style={styles.listTitle}>
                      Desafíos diarios
                    </Text>
                    <Text allowFontScaling={false} style={styles.listSubtitle}>
                      Completa desafíos cada día y gana recompensas.
                    </Text>
                  </View>
                  <Text allowFontScaling={false} style={styles.chevron}>
                    ›
                  </Text>
                </Pressable>
              </View>
            </ScrollView>
          </Animated.View>

          <Animated.View
            pointerEvents={activeScreen === 'play' ? 'auto' : 'none'}
            style={[
              styles.animatedScreen,
              playAnimatedStyle,
              activeScreen !== 'play' &&
                !(
                  activeScreen === 'problems' && problemsBackTarget === 'play'
                ) &&
                styles.hiddenScreen,
            ]}
          >
            <ScrollView
              contentContainerStyle={styles.playContent}
              showsVerticalScrollIndicator={false}
              style={styles.playScreen}
            >
              <View style={styles.playHeader}>
                <Pressable
                  accessibilityLabel="Volver al menú"
                  accessibilityRole="button"
                  onPress={closePlayScreen}
                  style={({ pressed }) => [
                    styles.backButton,
                    pressed && styles.cardPressed,
                  ]}
                >
                  <Text allowFontScaling={false} style={styles.backButtonText}>
                    ‹
                  </Text>
                </Pressable>
                <View style={styles.playTitleBlock}>
                  <Text allowFontScaling={false} style={styles.playTitle}>
                    Ajedrez
                  </Text>
                </View>
                <Pressable
                  accessibilityLabel="Notificaciones"
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.playBellButton,
                    pressed && styles.cardPressed,
                  ]}
                >
                  <Image
                    resizeMode="contain"
                    source={bellIcon}
                    style={styles.playBellIcon}
                  />
                </Pressable>
              </View>

              <View style={styles.playHeroCard}>
                <Image
                  resizeMode="stretch"
                  source={playHeroImage}
                  style={playHeroImageStyle}
                />
                <View style={styles.playHeroTextBlock}>
                  <Text allowFontScaling={false} style={styles.playHeroTitle}>
                    Jugar
                  </Text>
                  <Text
                    allowFontScaling={false}
                    style={styles.playHeroSubtitle}
                  >
                    Elige cómo quieres comenzar tu partida.
                  </Text>
                </View>
              </View>

              <View style={styles.playModeStack}>
                {renderPlayOption(
                  'Online',
                  'Juega contra otros jugadores en tiempo real.',
                  onlinePlayIcon,
                  'Jugar online',
                )}
                {renderPlayOption(
                  'Offline',
                  'Juega contra la IA o en el mismo dispositivo.',
                  offlinePlayIcon,
                  'Jugar offline',
                  () => setActiveScreen('offlineSetup'),
                )}
                {renderPlayOption(
                  'Partida rápida',
                  'Empieza una partida directa sin configurar.',
                  quickPlayIcon,
                  'Iniciar partida rápida random',
                )}
              </View>
            </ScrollView>
          </Animated.View>

          <Animated.View
            pointerEvents={activeScreen === 'minigames' ? 'auto' : 'none'}
            style={[
              styles.animatedScreen,
              minigamesAnimatedStyle,
              activeScreen !== 'minigames' && styles.hiddenScreen,
            ]}
          >
            <ScrollView
              contentContainerStyle={styles.playContent}
              showsVerticalScrollIndicator={false}
              style={styles.playScreen}
            >
              <View style={styles.playHeader}>
                <Pressable
                  accessibilityLabel="Volver al menú"
                  accessibilityRole="button"
                  onPress={closeMinigamesScreen}
                  style={({ pressed }) => [
                    styles.backButton,
                    pressed && styles.cardPressed,
                  ]}
                >
                  <Text allowFontScaling={false} style={styles.backButtonText}>
                    ‹
                  </Text>
                </Pressable>
                <View style={styles.playTitleBlock}>
                  <Text allowFontScaling={false} style={styles.playTitle}>
                    Minijuegos
                  </Text>
                </View>
                <Pressable
                  accessibilityLabel="Notificaciones"
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.playBellButton,
                    pressed && styles.cardPressed,
                  ]}
                >
                  <Image
                    resizeMode="contain"
                    source={bellIcon}
                    style={styles.playBellIcon}
                  />
                </Pressable>
              </View>

              <View style={styles.minigamesHeroCard}>
                <Image
                  resizeMode="stretch"
                  source={playHeroImage}
                  style={playHeroImageStyle}
                />
                <View style={styles.playHeroTextBlock}>
                  <Text allowFontScaling={false} style={styles.playHeroTitle}>
                    Modos especiales
                  </Text>
                  <Text
                    allowFontScaling={false}
                    style={styles.playHeroSubtitle}
                  >
                    Partidas con reglas raras, rápidas y divertidas.
                  </Text>
                </View>
              </View>

              <View style={styles.minigamesStack}>
                {renderMinigameOption(
                  'Ajedrez explosivo',
                  'Capturas con impacto: cada jugada puede abrir el tablero.',
                  'Caos',
                  'explosive',
                  'Abrir ajedrez explosivo',
                )}
                {renderMinigameOption(
                  'Ajedrez con barreras',
                  'Muros en el tablero para bloquear caminos y crear trampas.',
                  'Estrategia',
                  'barriers',
                  'Abrir ajedrez con barreras',
                  () => setActiveScreen('barrierGame'),
                )}
              </View>
            </ScrollView>
          </Animated.View>

          <Animated.View
            pointerEvents={activeScreen === 'barrierGame' ? 'auto' : 'none'}
            style={[
              styles.animatedScreen,
              activeScreen !== 'barrierGame' && styles.hiddenScreen,
            ]}
          >
            <BarrierChessScreen onBack={() => setActiveScreen('minigames')} />
          </Animated.View>

          <Animated.View
            pointerEvents={activeScreen === 'offlineSetup' ? 'auto' : 'none'}
            style={[
              styles.animatedScreen,
              styles.offlineSetupScreen,
              activeScreen !== 'offlineSetup' && styles.hiddenScreen,
            ]}
          >
            <OfflineEloSetupScreen
              onBack={() => setActiveScreen('play')}
              onStartGame={config => {
                setOfflineGameConfig(config);
                setActiveScreen('offlineGame');
              }}
            />
          </Animated.View>

          <Animated.View
            pointerEvents={activeScreen === 'offlineGame' ? 'auto' : 'none'}
            style={[
              styles.animatedScreen,
              styles.offlineGameScreen,
              activeScreen !== 'offlineGame' && styles.hiddenScreen,
            ]}
          >
            {OfflineGameScreen && offlineGameConfig ? (
              <OfflineGameScreen
                {...offlineGameConfig}
                onBack={() => setActiveScreen('play')}
                onSetup={() => setActiveScreen('offlineSetup')}
              />
            ) : null}
          </Animated.View>

          <Animated.View
            pointerEvents={activeScreen === 'problems' ? 'auto' : 'none'}
            style={[
              styles.animatedScreen,
              problemsAnimatedStyle,
              activeScreen !== 'problems' && styles.hiddenScreen,
            ]}
          >
            <ProblemsScreen onBack={closeProblemsScreen} />
          </Animated.View>

          {activeScreen === 'home' && isAuthSheetVisible ? (
            <View style={styles.authOverlay}>
              <Pressable
                accessibilityLabel="Cerrar acceso de cuenta"
                accessibilityRole="button"
                onPress={closeAuthSheet}
                style={styles.authScrim}
              />
              <Animated.View style={[styles.authSheet, authSheetAnimatedStyle]}>
                <View pointerEvents="none" style={styles.authMovingBackground}>
                  <Animated.Image
                    resizeMode="contain"
                    source={whiteKingPiece}
                    style={[
                      styles.authPiece,
                      styles.authPiecePurple,
                      styles.authPieceOne,
                      {
                        transform: [
                          { translateX: authDecorShift },
                          { translateY: authBurstUp },
                          { translateX: authBurstLeft },
                          { scale: authBurstScale },
                          { rotate: '-10deg' },
                        ],
                      },
                    ]}
                  />
                  <Animated.Image
                    resizeMode="contain"
                    source={blackKnightPiece}
                    style={[
                      styles.authPiece,
                      styles.authPieceInk,
                      styles.authPieceTwo,
                      {
                        transform: [
                          { translateX: authDecorShiftReverse },
                          { translateY: authBurstDown },
                          { translateX: authBurstRight },
                          { scale: authBurstScale },
                          { rotate: '14deg' },
                        ],
                      },
                    ]}
                  />
                  <Animated.Image
                    resizeMode="contain"
                    source={whiteBishopPiece}
                    style={[
                      styles.authPiece,
                      styles.authPieceGreen,
                      styles.authPieceThree,
                      {
                        transform: [
                          { translateY: authDecorFloat },
                          { translateX: authBurstLeft },
                          { translateY: authBurstDown },
                          { scale: authBurstScale },
                          { rotate: '-18deg' },
                        ],
                      },
                    ]}
                  />
                  <Animated.Image
                    resizeMode="contain"
                    source={blackQueenPiece}
                    style={[
                      styles.authPiece,
                      styles.authPieceInk,
                      styles.authPieceFour,
                      {
                        transform: [
                          { translateY: authDecorShiftReverse },
                          { translateX: authBurstRight },
                          { translateY: authBurstUp },
                          { scale: authBurstScale },
                          { rotate: '12deg' },
                        ],
                      },
                    ]}
                  />
                  <Animated.Image
                    resizeMode="contain"
                    source={whitePawnPiece}
                    style={[
                      styles.authPiece,
                      styles.authPiecePurple,
                      styles.authPieceFive,
                      {
                        transform: [
                          { translateX: authDecorFloat },
                          { translateY: authBurstUp },
                          { translateX: authBurstRight },
                          { scale: authBurstScale },
                          { rotate: '8deg' },
                        ],
                      },
                    ]}
                  />
                  <Animated.Image
                    resizeMode="contain"
                    source={blackRookPiece}
                    style={[
                      styles.authPiece,
                      styles.authPieceInk,
                      styles.authPieceSix,
                      {
                        transform: [
                          { translateX: authDecorShiftReverse },
                          { translateY: authBurstDown },
                          { translateX: authBurstLeft },
                          { scale: authBurstScale },
                          { rotate: '-8deg' },
                        ],
                      },
                    ]}
                  />
                  <Animated.Image
                    resizeMode="contain"
                    source={blackKingPiece}
                    style={[
                      styles.authPiece,
                      styles.authPieceInk,
                      styles.authPieceSeven,
                      {
                        transform: [
                          { translateX: authDecorFloat },
                          { translateY: authBurstUp },
                          { translateX: authBurstRight },
                          { scale: authBurstScale },
                          { rotate: '-22deg' },
                        ],
                      },
                    ]}
                  />
                  <Animated.Image
                    resizeMode="contain"
                    source={blackBishopPiece}
                    style={[
                      styles.authPiece,
                      styles.authPieceInk,
                      styles.authPieceEight,
                      {
                        transform: [
                          { translateY: authDecorShift },
                          { translateX: authBurstLeft },
                          { translateY: authBurstDown },
                          { scale: authBurstScale },
                          { rotate: '17deg' },
                        ],
                      },
                    ]}
                  />
                  <Animated.Image
                    resizeMode="contain"
                    source={blackPawnPiece}
                    style={[
                      styles.authPiece,
                      styles.authPieceInk,
                      styles.authPieceNine,
                      {
                        transform: [
                          { translateX: authDecorShiftReverse },
                          { translateY: authBurstUp },
                          { translateX: authBurstRight },
                          { scale: authBurstScale },
                          { rotate: '6deg' },
                        ],
                      },
                    ]}
                  />
                </View>
                <ScrollView
                  style={styles.authContentLayer}
                  contentContainerStyle={styles.authSheetContent}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                >
                  <View style={styles.authGrip} />
                  <View style={styles.authHeader}>
                    <View style={styles.authTitleBlock}>
                      <Text allowFontScaling={false} style={styles.authTitle}>
                        {authMode === 'login' ? 'Iniciar sesión' : 'Registro'}
                      </Text>
                      <Text allowFontScaling={false} style={styles.authSubtitle}>
                        Guarda tu progreso y vuelve a tu tablero.
                      </Text>
                    </View>
                    <Pressable
                      accessibilityLabel="Cerrar"
                      accessibilityRole="button"
                      onPress={closeAuthSheet}
                      style={({ pressed }) => [
                        styles.authCloseButton,
                        pressed && styles.cardPressed,
                      ]}
                    >
                      <Text
                        allowFontScaling={false}
                        style={styles.authCloseText}
                      >
                        X
                      </Text>
                    </Pressable>
                  </View>

                  <View style={styles.authTabs}>
                    <Animated.View
                      pointerEvents="none"
                      style={[styles.authTabIndicator, authTabIndicatorStyle]}
                    />
                    <Pressable
                      accessibilityLabel="Mostrar registro"
                      accessibilityRole="button"
                      onPress={() => selectAuthMode('register')}
                      style={styles.authTab}
                    >
                      <Text
                        allowFontScaling={false}
                        style={[
                          styles.authTabText,
                          authMode === 'register' && styles.authTabTextActive,
                        ]}
                      >
                        Registro
                      </Text>
                    </Pressable>
                    <Pressable
                      accessibilityLabel="Mostrar inicio de sesión"
                      accessibilityRole="button"
                      onPress={() => selectAuthMode('login')}
                      style={styles.authTab}
                    >
                      <Text
                        allowFontScaling={false}
                        style={[
                          styles.authTabText,
                          authMode === 'login' && styles.authTabTextActive,
                        ]}
                      >
                        Iniciar sesión
                      </Text>
                    </Pressable>
                  </View>

                  <Pressable
                    accessibilityLabel="Continuar con Google"
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.googleButton,
                      pressed && styles.cardPressed,
                    ]}
                  >
                    <View style={styles.googleIcon}>
                      <Text allowFontScaling={false} style={styles.googleIconText}>
                        G
                      </Text>
                    </View>
                    <Text allowFontScaling={false} style={styles.googleButtonText}>
                      Continuar con Google
                    </Text>
                  </Pressable>

                  <View style={styles.authDividerRow}>
                    <View style={styles.authDividerLine} />
                    <Text allowFontScaling={false} style={styles.authDividerText}>
                      o entra con correo
                    </Text>
                    <View style={styles.authDividerLine} />
                  </View>

                  <View style={styles.authBodyCard}>
                    <View style={styles.authForm}>
                      <Text allowFontScaling={false} style={styles.authLabel}>
                        Correo
                      </Text>
                      <TextInput
                        allowFontScaling={false}
                        autoCapitalize="none"
                        keyboardType="email-address"
                        placeholder="tu-correo@ejemplo.com"
                        placeholderTextColor="#8B94A3"
                        style={styles.authInput}
                      />
                      <Text allowFontScaling={false} style={styles.authLabel}>
                        Contraseña
                      </Text>
                      <TextInput
                        allowFontScaling={false}
                        placeholder="Contraseña"
                        placeholderTextColor="#8B94A3"
                        secureTextEntry
                        style={styles.authInput}
                      />
                      {authMode === 'register' ? (
                        <>
                          <Text
                            allowFontScaling={false}
                            style={styles.authLabel}
                          >
                            Repetir contraseña
                          </Text>
                          <TextInput
                            allowFontScaling={false}
                            placeholder="Repetir contraseña"
                            placeholderTextColor="#8B94A3"
                            secureTextEntry
                            style={styles.authInput}
                          />
                        </>
                      ) : null}
                    </View>
                  </View>

                  <View style={styles.authFooter}>
                    <Pressable
                      accessibilityLabel="Acepto términos y condiciones"
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: termsAccepted }}
                      onPress={() => setTermsAccepted(current => !current)}
                      style={({ pressed }) => [
                        styles.termsRow,
                        pressed && styles.cardPressed,
                      ]}
                    >
                      <View
                        style={[
                          styles.termsBox,
                          termsAccepted && styles.termsBoxActive,
                        ]}
                      >
                        {termsAccepted ? (
                          <Text
                            allowFontScaling={false}
                            style={styles.termsMark}
                          >
                            ✓
                          </Text>
                        ) : null}
                      </View>
                      <Text allowFontScaling={false} style={styles.termsText}>
                        Acepto términos y condiciones
                      </Text>
                    </Pressable>

                    <Pressable
                      accessibilityLabel={
                        authMode === 'login' ? 'Iniciar sesión' : 'Registrarse'
                      }
                      accessibilityRole="button"
                      accessibilityState={{ disabled: !termsAccepted }}
                      disabled={!termsAccepted}
                      style={({ pressed }) => [
                        styles.authPrimaryButton,
                        !termsAccepted && styles.authPrimaryButtonDisabled,
                        pressed && termsAccepted && styles.cardPressed,
                      ]}
                    >
                      <Text
                        allowFontScaling={false}
                        style={styles.authPrimaryText}
                      >
                        {authMode === 'login'
                          ? 'Iniciar sesión'
                          : 'Registrarme'}
                      </Text>
                    </Pressable>
                  </View>
                </ScrollView>
              </Animated.View>
            </View>
          ) : null}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: BACKGROUND_COLOR,
    flex: 1,
  },
  appFrame: {
    backgroundColor: BACKGROUND_COLOR,
    flex: 1,
    overflow: 'hidden',
  },
  animatedScreen: {
    backgroundColor: BACKGROUND_COLOR,
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  hiddenScreen: {
    opacity: 0,
  },
  authOverlay: {
    bottom: 0,
    justifyContent: 'flex-end',
    left: 0,
    paddingTop: 58,
    position: 'absolute',
    right: 0,
    top: 0,
    zIndex: 20,
  },
  authScrim: {
    backgroundColor: 'rgba(18, 27, 42, 0.28)',
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  authSheet: {
    backgroundColor: '#F8FAFF',
    borderColor: '#DDE8F8',
    borderBottomWidth: 0,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    elevation: 10,
    flex: 1,
    overflow: 'hidden',
    shadowColor: '#14223A',
    shadowOffset: { height: -6, width: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
  },
  authMovingBackground: {
    bottom: 0,
    left: 0,
    overflow: 'hidden',
    position: 'absolute',
    right: 0,
    top: 0,
  },
  authPiece: {
    position: 'absolute',
  },
  authPieceGreen: {
    tintColor: '#47B99A',
  },
  authPieceInk: {
    tintColor: '#172033',
  },
  authPiecePurple: {
    tintColor: '#7A5CFF',
  },
  authPieceOne: {
    height: 112,
    left: -24,
    opacity: 0.14,
    top: 86,
    width: 112,
  },
  authPieceTwo: {
    height: 104,
    opacity: 0.15,
    right: -18,
    top: 154,
    width: 104,
  },
  authPieceThree: {
    bottom: 292,
    height: 118,
    left: -22,
    opacity: 0.13,
    width: 118,
  },
  authPieceFour: {
    bottom: 158,
    height: 128,
    opacity: 0.14,
    right: -20,
    width: 128,
  },
  authPieceFive: {
    height: 72,
    left: 42,
    opacity: 0.13,
    top: 360,
    width: 72,
  },
  authPieceSix: {
    bottom: 42,
    height: 88,
    opacity: 0.13,
    right: 78,
    width: 88,
  },
  authPieceSeven: {
    height: 86,
    left: 106,
    opacity: 0.12,
    top: 214,
    width: 86,
  },
  authPieceEight: {
    bottom: 88,
    height: 96,
    left: 18,
    opacity: 0.12,
    width: 96,
  },
  authPieceNine: {
    height: 62,
    opacity: 0.14,
    right: 118,
    top: 418,
    width: 62,
  },
  authContentLayer: {
    zIndex: 1,
  },
  authSheetContent: {
    flexGrow: 1,
    paddingBottom: 22,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  authGrip: {
    alignSelf: 'center',
    backgroundColor: '#D4DBE6',
    borderRadius: 2,
    height: 4,
    marginBottom: 18,
    width: 46,
  },
  authHeader: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  authTitleBlock: {
    flex: 1,
  },
  authEyebrow: {
    color: '#6A7483',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0,
    lineHeight: 13,
    textTransform: 'uppercase',
  },
  authTitle: {
    color: '#151820',
    fontSize: 31,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 36,
  },
  authSubtitle: {
    color: '#596576',
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0,
    lineHeight: 18,
    marginTop: 8,
    maxWidth: 230,
  },
  authCloseButton: {
    alignItems: 'center',
    backgroundColor: '#EEF2F7',
    borderColor: '#DCE2EA',
    borderRadius: 18,
    borderWidth: 1,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  authCloseText: {
    color: '#4D5867',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 16,
  },
  authTabs: {
    backgroundColor: '#EEF4FF',
    borderRadius: 10,
    flexDirection: 'row',
    marginTop: 18,
    overflow: 'hidden',
    padding: 5,
    position: 'relative',
  },
  authTabIndicator: {
    backgroundColor: '#065CD9',
    borderRadius: 8,
    bottom: 5,
    left: 5,
    position: 'absolute',
    top: 5,
    width: AUTH_TAB_THUMB_WIDTH,
  },
  authTab: {
    alignItems: 'center',
    borderRadius: 8,
    flex: 1,
    height: 42,
    justifyContent: 'center',
    zIndex: 1,
  },
  authTabText: {
    color: '#4F5E73',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0,
  },
  authTabTextActive: {
    color: '#FFFFFF',
  },
  googleButton: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#DDE4EE',
    borderRadius: 10,
    borderWidth: 1,
    elevation: 2,
    flexDirection: 'row',
    height: 48,
    justifyContent: 'center',
    marginTop: 16,
    shadowColor: '#14223A',
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
  },
  googleIcon: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E1E7F0',
    borderRadius: 13,
    borderWidth: 1,
    height: 26,
    justifyContent: 'center',
    marginRight: 10,
    width: 26,
  },
  googleIconText: {
    color: '#4285F4',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 18,
  },
  googleButtonText: {
    color: '#273142',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0,
  },
  authDividerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  authDividerLine: {
    backgroundColor: '#DCE4F0',
    flex: 1,
    height: 1,
  },
  authDividerText: {
    color: '#707A8A',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0,
  },
  authForm: {
    gap: 7,
  },
  authBodyCard: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E1E8F3',
    borderRadius: 12,
    borderWidth: 1,
    elevation: 2,
    marginTop: 18,
    padding: 14,
    shadowColor: '#14223A',
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
  },
  authLabel: {
    color: '#273142',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0,
    marginTop: 5,
  },
  authInput: {
    backgroundColor: '#F8FAFD',
    borderColor: '#DDE4EE',
    borderRadius: 10,
    borderWidth: 1,
    color: '#151820',
    fontSize: 14,
    fontWeight: '600',
    height: 48,
    letterSpacing: 0,
    paddingHorizontal: 14,
  },
  authFooter: {
    marginTop: 'auto',
    paddingTop: 18,
  },
  termsRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    marginTop: 22,
    minHeight: 36,
  },
  termsBox: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#B9C3D2',
    borderRadius: 6,
    borderWidth: 1,
    height: 24,
    justifyContent: 'center',
    width: 24,
  },
  termsBoxActive: {
    backgroundColor: '#065CD9',
    borderColor: '#065CD9',
  },
  termsMark: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
    lineHeight: 19,
  },
  termsText: {
    color: '#3E4652',
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0,
    lineHeight: 17,
  },
  authPrimaryButton: {
    alignItems: 'center',
    backgroundColor: '#065CD9',
    borderRadius: 10,
    height: 48,
    justifyContent: 'center',
    marginTop: 18,
  },
  authPrimaryButtonDisabled: {
    opacity: 0.48,
  },
  authPrimaryText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0,
  },
  offlineSetupScreen: {
    backgroundColor: '#F6FAFF',
  },
  offlineGameScreen: {
    backgroundColor: '#302E2B',
  },
  screen: {
    backgroundColor: BACKGROUND_COLOR,
    flex: 1,
  },
  content: {
    paddingBottom: 22,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  topHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  profileButton: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 9,
  },
  profileCircle: {
    alignItems: 'center',
    backgroundColor: '#E7E9EE',
    borderColor: '#D6DAE2',
    borderRadius: 18,
    borderWidth: 1,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  userIcon: {
    height: 21,
    width: 21,
  },
  profileName: {
    color: '#3E4652',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0,
  },
  notificationButton: {
    alignItems: 'center',
    height: 32,
    justifyContent: 'center',
    width: 32,
  },
  notificationIcon: {
    height: 25,
    width: 25,
  },
  heroBanner: {
    borderColor: '#D7E7FF',
    borderRadius: 16,
    borderWidth: 1,
    height: 202,
    justifyContent: 'center',
    overflow: 'hidden',
    width: '100%',
  },
  heroSlide: {
    bottom: 0,
    justifyContent: 'center',
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  heroTextBlock: {
    paddingLeft: 20,
    width: '56%',
  },
  heroTitle: {
    color: '#151820',
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: 0,
    lineHeight: 34,
  },
  heroSubtitle: {
    color: '#4F5661',
    fontSize: 12,
    fontWeight: '400',
    letterSpacing: 0,
    lineHeight: 17,
    marginTop: 24,
  },
  heroDots: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    marginTop: 8,
  },
  heroDot: {
    backgroundColor: '#0B62D0',
    borderRadius: 4,
    height: 8,
    width: 8,
  },
  featureRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
  },
  featureCard: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E5E9F0',
    borderRadius: 8,
    borderWidth: 1,
    elevation: 2,
    flex: 1,
    minHeight: 138,
    paddingBottom: 10,
    paddingHorizontal: 12,
    paddingTop: 12,
    shadowColor: '#14223A',
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
  },
  cardPressed: {
    opacity: 0.86,
    transform: [{ scale: 0.985 }],
  },
  cardIcon: {
    height: 34,
    width: 34,
  },
  cardTitle: {
    color: '#151820',
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 0,
    lineHeight: 21,
    marginTop: 9,
  },
  cardSubtitle: {
    color: '#565D69',
    fontSize: 10,
    fontWeight: '400',
    letterSpacing: 0,
    lineHeight: 14,
    marginTop: 6,
  },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: '#065CD9',
    borderRadius: 6,
    height: 29,
    justifyContent: 'center',
    marginTop: 12,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0,
  },
  outlineButton: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#CDD2DA',
    borderRadius: 6,
    borderWidth: 1,
    height: 29,
    justifyContent: 'center',
    marginTop: 12,
  },
  outlineButtonText: {
    color: '#0F6A25',
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0,
  },
  purpleOutlineButton: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#CFC4EA',
    borderRadius: 6,
    borderWidth: 1,
    height: 29,
    justifyContent: 'center',
    marginTop: 12,
  },
  purpleButtonText: {
    color: '#673EC5',
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0,
  },
  orangeOutlineButton: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#F0C99C',
    borderRadius: 6,
    borderWidth: 1,
    height: 29,
    justifyContent: 'center',
    marginTop: 12,
  },
  orangeButtonText: {
    color: '#DF6500',
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0,
  },
  listStack: {
    gap: 8,
    marginTop: 14,
  },
  listCard: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E5E9F0',
    borderRadius: 8,
    borderWidth: 1,
    elevation: 2,
    flexDirection: 'row',
    minHeight: 72,
    paddingHorizontal: 12,
    shadowColor: '#14223A',
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
  },
  listIcon: {
    height: 46,
    marginRight: 12,
    width: 46,
  },
  listCopy: {
    flex: 1,
  },
  listTitle: {
    color: '#151820',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0,
    lineHeight: 20,
  },
  listSubtitle: {
    color: '#565D69',
    fontSize: 11,
    fontWeight: '400',
    letterSpacing: 0,
    lineHeight: 15,
    marginTop: 2,
  },
  chevron: {
    color: '#151820',
    fontSize: 28,
    fontWeight: '300',
    lineHeight: 30,
    marginLeft: 8,
  },
  playScreen: {
    backgroundColor: BACKGROUND_COLOR,
    flex: 1,
  },
  playContent: {
    paddingBottom: 22,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  playHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  backButton: {
    alignItems: 'center',
    backgroundColor: '#E7E9EE',
    borderColor: '#D6DAE2',
    borderRadius: 18,
    borderWidth: 1,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  backButtonText: {
    color: '#151820',
    fontSize: 31,
    fontWeight: '300',
    lineHeight: 33,
  },
  playTitleBlock: {
    flex: 1,
  },
  playTitle: {
    color: '#151820',
    fontSize: 21,
    fontWeight: '800',
    letterSpacing: 0,
    lineHeight: 25,
  },
  playBellButton: {
    alignItems: 'center',
    height: 34,
    justifyContent: 'center',
    width: 34,
  },
  playBellIcon: {
    height: 25,
    width: 25,
  },
  playHeroCard: {
    backgroundColor: '#FFFFFF',
    borderColor: '#DDE8F8',
    borderRadius: 16,
    borderWidth: 1,
    elevation: 2,
    height: 172,
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: '#14223A',
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
  },
  minigamesHeroCard: {
    backgroundColor: '#FFFFFF',
    borderColor: '#DDE8F8',
    borderRadius: 16,
    borderWidth: 1,
    elevation: 2,
    height: 172,
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: '#14223A',
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
  },
  playHeroTextBlock: {
    paddingLeft: 19,
    width: '55%',
  },
  playHeroTitle: {
    color: '#151820',
    fontSize: 31,
    fontWeight: '800',
    letterSpacing: 0,
    lineHeight: 36,
  },
  playHeroSubtitle: {
    color: '#4F5661',
    fontSize: 13,
    fontWeight: '400',
    lineHeight: 18,
    marginTop: 10,
  },
  playModeStack: {
    gap: 12,
    marginTop: 14,
  },
  minigamesStack: {
    gap: 12,
    marginTop: 14,
  },
  minigameCard: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E5E9F0',
    borderRadius: 8,
    borderWidth: 1,
    elevation: 2,
    flexDirection: 'row',
    minHeight: 124,
    paddingHorizontal: 12,
    paddingVertical: 12,
    shadowColor: '#14223A',
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
  },
  minigamePreview: {
    alignItems: 'center',
    backgroundColor: '#F4F8FF',
    borderColor: '#DDE8F8',
    borderRadius: 8,
    borderWidth: 1,
    height: 82,
    justifyContent: 'center',
    marginRight: 13,
    width: 82,
  },
  miniBoard: {
    borderRadius: 6,
    flexDirection: 'row',
    flexWrap: 'wrap',
    height: 60,
    overflow: 'hidden',
    position: 'relative',
    width: 60,
  },
  miniBoardSquare: {
    height: 20,
    width: 20,
  },
  miniBoardSquareLight: {
    backgroundColor: '#F3DC96',
  },
  miniBoardSquareDark: {
    backgroundColor: '#CDB360',
  },
  blastDot: {
    backgroundColor: '#FFB12E',
    borderColor: '#FFFFFF',
    borderWidth: 2,
    position: 'absolute',
  },
  blastDotLarge: {
    borderRadius: 18,
    height: 36,
    left: 12,
    top: 12,
    width: 36,
  },
  blastDotSmall: {
    borderRadius: 9,
    height: 18,
    right: 8,
    top: 7,
    width: 18,
  },
  blastMark: {
    color: '#FFFFFF',
    fontSize: 25,
    fontWeight: '900',
    left: 25,
    lineHeight: 29,
    position: 'absolute',
    top: 15,
  },
  barrierBlock: {
    backgroundColor: '#0B62D0',
    borderRadius: 3,
    height: 44,
    position: 'absolute',
    top: 8,
    width: 8,
  },
  barrierBlockLeft: {
    left: 18,
  },
  barrierBlockRight: {
    right: 18,
    transform: [{ rotate: '90deg' }],
  },
  minigameCopy: {
    flex: 1,
  },
  minigameTitleRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  minigameTitle: {
    color: '#151820',
    flex: 1,
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 0,
    lineHeight: 24,
  },
  minigameBadge: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  explosiveBadge: {
    backgroundColor: '#FFF0D9',
  },
  barrierBadge: {
    backgroundColor: '#EAF2FF',
  },
  minigameBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0,
  },
  explosiveBadgeText: {
    color: '#D96100',
  },
  barrierBadgeText: {
    color: '#0B62D0',
  },
  minigameSubtitle: {
    color: '#565D69',
    fontSize: 12,
    fontWeight: '400',
    lineHeight: 17,
    marginTop: 7,
  },
  playOptionCard: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E5E9F0',
    borderRadius: 8,
    borderWidth: 1,
    elevation: 2,
    flexDirection: 'row',
    minHeight: 104,
    paddingHorizontal: 12,
    paddingVertical: 10,
    shadowColor: '#14223A',
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
  },
  playOptionIcon: {
    height: 74,
    marginRight: 13,
    width: 74,
  },
  playOptionCopy: {
    flex: 1,
  },
  playOptionTitle: {
    color: '#151820',
    fontSize: 21,
    fontWeight: '800',
    letterSpacing: 0,
    lineHeight: 25,
  },
  playOptionSubtitle: {
    color: '#565D69',
    fontSize: 12,
    fontWeight: '400',
    lineHeight: 17,
    marginTop: 5,
  },
  playOptionChevron: {
    color: '#151820',
    fontSize: 28,
    fontWeight: '300',
    lineHeight: 30,
    marginLeft: 8,
  },
});

const heroImageStyle: ImageStyle = {
  height: '100%',
  left: 0,
  position: 'absolute',
  top: 0,
  width: '100%',
};

const inviteHeroImageStyle: ImageStyle = {
  height: '118%',
  left: 0,
  position: 'absolute',
  top: -18,
  width: '100%',
};

const playHeroImageStyle: ImageStyle = {
  height: '100%',
  left: 0,
  position: 'absolute',
  top: 0,
  width: '100%',
};

export default App;
