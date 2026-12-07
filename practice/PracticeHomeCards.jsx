import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

const PRACTICE_MODES = [
  {
    id: 'words',
    title: 'Words',
    image: require('../assets/words.png'),
  },
  {
    id: 'build',
    title: 'Build',
    image: require('../assets/build.png'),
  },
  {
    id: 'write',
    title: 'Write',
    image: require('../assets/write.png'),
  },
  {
    id: 'transform',
    title: 'Transform',
    image: require('../assets/transform.png'),
  },
  {
    id: 'listen',
    title: 'Listening',
    image: require('../assets/listening.png'),
  },
  {
    id: 'speak',
    title: 'Speaking',
    image: require('../assets/speaking.png'),
    microphone: true,
  },
];

const TOP_ROW = PRACTICE_MODES.slice(0, 3);
const BOTTOM_ROW = PRACTICE_MODES.slice(3);

function PracticeCard({ mode, enabled, size }) {
  return (
    <TouchableOpacity
      style={[
        styles.card,
        size === 'three' ? styles.cardThree : styles.cardFour,
        !enabled && styles.cardLocked,
      ]}
      activeOpacity={enabled ? 0.82 : 1}
      disabled={!enabled}
      onPress={mode.onPress}
    >
      <View style={styles.iconWrap}>
        <Image
          source={mode.image}
          style={[
            styles.image,
            size === 'four' && styles.imageFour,
            mode.tint && styles.tintedImage,
            mode.microphone && styles.microphoneImage,
          ]}
          resizeMode="contain"
        />
      </View>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.82}
        style={[styles.cardTitle, size === 'four' && styles.cardTitleFour, !enabled && styles.cardTitleLocked]}
      >
        {mode.title}
      </Text>
    </TouchableOpacity>
  );
}

export function PracticeHomeCards({ onSelect, enabled = true, unlockMessage = '' }) {
  const withPress = modes =>
    modes.map(mode => ({
      ...mode,
      onPress: () => enabled && onSelect?.(mode.id),
    }));

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>PRACTICE</Text>
      {!enabled && unlockMessage ? (
        <Text style={styles.lockedMessage}>{unlockMessage}</Text>
      ) : null}

      <View style={styles.threeRow}>
        {withPress(TOP_ROW).map(mode => (
          <PracticeCard key={mode.id} mode={mode} enabled={enabled} size="three" />
        ))}
      </View>

      <View style={styles.fourRow}>
        {withPress(BOTTOM_ROW).map(mode => (
          <PracticeCard key={mode.id} mode={mode} enabled={enabled} size="four" />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    width: '100%',
    marginTop: 16,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 12,
    fontFamily: 'Lato_700Bold',
    color: '#2B2B2B',
    letterSpacing: 1,
    marginBottom: 12,
  },
  lockedMessage: {
    marginTop: -4,
    marginBottom: 12,
    fontSize: 12,
    lineHeight: 17,
    fontFamily: 'Lato_400Regular',
    color: '#8D867D',
  },
  threeRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  fourRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 7,
  },
  card: {
    minWidth: 0,
    backgroundColor: '#FBF8F2',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#DDD3C6',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
    paddingTop: 7,
    paddingBottom: 8,
  },
  cardThree: {
    flex: 1,
    minHeight: 104,
  },
  cardFour: {
    flex: 1,
    minHeight: 90,
  },
  cardLocked: {
    opacity: 0.48,
    backgroundColor: '#FFFFFF',
  },
  iconWrap: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  image: {
    width: 64,
    height: 58,
  },
  imageFour: {
    width: 49,
    height: 47,
  },
  tintedImage: {
    tintColor: '#274B3A',
  },
  microphoneImage: {
    tintColor: undefined,
  },
  cardTitle: {
    fontSize: 12,
    lineHeight: 15,
    fontFamily: 'Lato_700Bold',
    color: '#2B2B2B',
    textAlign: 'center',
  },
  cardTitleFour: {
    fontSize: 10.5,
    lineHeight: 13,
  },
  cardTitleLocked: {
    color: '#8F877D',
  },
});
