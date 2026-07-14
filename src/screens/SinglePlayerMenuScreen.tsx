import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  ArrowLeft,
  Bot,
  Gamepad2,
  LucideIcon,
  RadioTower,
} from 'lucide-react-native';

type SinglePlayerOption = {
  title: string;
  subtitle: string;
  badge: string;
  Icon: LucideIcon;
  isReady: boolean;
};

const singlePlayerOptions: SinglePlayerOption[] = [
  {
    title: 'Offline Bot',
    subtitle: 'Classic chess against Stockfish without internet.',
    badge: 'Play',
    Icon: Bot,
    isReady: true,
  },
  {
    title: 'Shared Local',
    subtitle: 'Nearby matches by Bluetooth or the same network.',
    badge: 'Soon',
    Icon: RadioTower,
    isReady: false,
  },
  {
    title: 'Mini Games',
    subtitle: 'Fast offline chess challenges and special rules.',
    badge: 'Soon',
    Icon: Gamepad2,
    isReady: false,
  },
];

export function SinglePlayerMenuScreen({
  onBack,
  onOfflinePress,
}: {
  onBack: () => void;
  onOfflinePress: () => void;
}): React.JSX.Element {
  return (
    <ScrollView
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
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
          <ArrowLeft color="#F7F7F2" size={22} strokeWidth={2.6} />
        </Pressable>

        <View style={styles.titleBlock}>
          <Text style={styles.eyebrow}>Single Player</Text>
          <Text style={styles.title}>Choose Mode</Text>
        </View>
      </View>

      <View style={styles.optionStack}>
        {singlePlayerOptions.map(
          ({ title, subtitle, badge, Icon, isReady }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={title}
              disabled={!isReady}
              key={title}
              onPress={isReady ? onOfflinePress : undefined}
              style={({ pressed }) => [
                styles.optionCard,
                isReady && styles.optionCardReady,
                !isReady && styles.optionCardDisabled,
                pressed && styles.optionCardPressed,
              ]}
            >
              <View style={[styles.optionIcon, !isReady && styles.iconMuted]}>
                <Icon color="#1F1E1B" size={38} strokeWidth={2.6} />
              </View>

              <View style={styles.optionCopy}>
                <View style={styles.optionTitleRow}>
                  <Text style={styles.optionTitle}>{title}</Text>
                  <Text style={[styles.badge, isReady && styles.readyBadge]}>
                    {badge}
                  </Text>
                </View>
                <Text style={styles.optionSubtitle}>{subtitle}</Text>
              </View>
            </Pressable>
          ),
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 28,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  topBar: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
  },
  iconButton: {
    alignItems: 'center',
    backgroundColor: '#262522',
    borderColor: '#45433E',
    borderRadius: 8,
    borderWidth: 1,
    height: 54,
    justifyContent: 'center',
    width: 54,
  },
  iconButtonPressed: {
    borderColor: '#81B64C',
    transform: [{ scale: 0.96 }],
  },
  titleBlock: {
    flex: 1,
  },
  eyebrow: {
    color: '#A6C87A',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0,
    textTransform: 'uppercase',
  },
  title: {
    color: '#F7F7F2',
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 40,
  },
  optionStack: {
    gap: 14,
    marginTop: 28,
  },
  optionCard: {
    alignItems: 'center',
    backgroundColor: '#274629',
    borderColor: '#526F43',
    borderRadius: 8,
    borderWidth: 2,
    flexDirection: 'row',
    minHeight: 128,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  optionCardReady: {
    borderColor: '#81B64C',
  },
  optionCardDisabled: {
    opacity: 0.66,
  },
  optionCardPressed: {
    transform: [{ scale: 0.98 }],
  },
  optionIcon: {
    alignItems: 'center',
    backgroundColor: '#A6C87A',
    borderRadius: 8,
    height: 82,
    justifyContent: 'center',
    marginRight: 14,
    width: 82,
  },
  iconMuted: {
    backgroundColor: '#7D9366',
  },
  optionCopy: {
    flex: 1,
  },
  optionTitleRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  optionTitle: {
    color: '#F7F7F2',
    flex: 1,
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 33,
  },
  badge: {
    backgroundColor: '#1F3324',
    borderRadius: 8,
    color: '#CFE6A2',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0,
    paddingHorizontal: 10,
    paddingVertical: 7,
    textTransform: 'uppercase',
  },
  readyBadge: {
    backgroundColor: '#81B64C',
    color: '#1F1E1B',
  },
  optionSubtitle: {
    color: '#D7DACB',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0,
    lineHeight: 23,
    marginTop: 8,
  },
});
