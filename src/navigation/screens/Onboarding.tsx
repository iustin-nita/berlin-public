import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useSharedValue,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  interpolate,
  Extrapolate,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { Feather } from '@expo/vector-icons';
import { BrandMark } from '../../components/BrandMark';
import { CategoryIcon } from '../../components/CategoryIcon';
import { CATEGORY_LIST } from '../../constants/categories';
import { palette, shadow } from '../../constants/tokens';
import { useTheme } from '../../hooks/useTheme';

const SLIDES: {
  id: number;
  title: string;
  description: string;
  iconName: React.ComponentProps<typeof Feather>['name'] | null;
  subtitle: string;
  isLocationSlide?: boolean;
}[] = [
  {
    id: 1,
    title: 'Welcome to Berlin Public',
    description: 'Your guide to public amenities across Berlin',
    iconName: 'map',
    subtitle: 'Drinking water, toilets, bathing spots, EV chargers & more',
  },
  {
    id: 2,
    title: 'Everything You Need',
    description: 'Nine categories of public infrastructure',
    iconName: null,
    subtitle: 'Filter by type to find exactly what you need',
  },
  {
    id: 3,
    title: 'Save & Share',
    description: 'Bookmark your favorite spots for quick access',
    iconName: 'star',
    subtitle: 'Share locations with friends via link',
  },
  {
    id: 4,
    title: 'Your Location',
    description: 'See where you are on the map and how far each place is',
    iconName: 'map-pin',
    subtitle: 'You choose on the next screen. The app works without it.',
    isLocationSlide: true,
  },
];

interface DotProps {
  index: number;
  scrollX: SharedValue<number>;
  width: number;
}

function Dot({ index, scrollX, width }: DotProps) {
  const animatedStyle = useAnimatedStyle(() => {
    const inputRange = [
      (index - 1) * width,
      index * width,
      (index + 1) * width,
    ];

    const dotWidth = interpolate(
      scrollX.value,
      inputRange,
      [7, 22, 7],
      Extrapolate.CLAMP
    );

    const opacity = interpolate(
      scrollX.value,
      inputRange,
      [0.3, 1, 0.3],
      Extrapolate.CLAMP
    );

    return {
      width: dotWidth,
      opacity,
    };
  });

  return <Animated.View style={[styles.dot, animatedStyle]} />;
}

export function Onboarding() {
  const { colors } = useTheme();
  // Read the width live: iPad rotation and resizable windows change it while
  // onboarding is open, and paging depends on it.
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const scrollViewRef = useRef<Animated.ScrollView>(null);
  const scrollX = useSharedValue(0);
  const [currentIndex, setCurrentIndex] = useState(0);
  const isFinishing = useRef(false);
  // When the tutorial is replayed iOS will not ask again, so leave out the slide that says it will.
  const [locationDecided, setLocationDecided] = useState(false);
  const slides = locationDecided ? SLIDES.filter((slide) => !slide.isLocationSlide) : SLIDES;

  useEffect(() => {
    let mounted = true;
    Location.getForegroundPermissionsAsync()
      .then(({ status }) => { if (mounted) setLocationDecided(status !== 'undetermined'); })
      .catch(() => {});
    return () => { mounted = false; };
  }, []);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollX.value = event.contentOffset.x;
    },
  });

  // Track the visible slide during the swipe, not only when momentum ends, so
  // Skip never shows next to the location message.
  useAnimatedReaction(
    () => Math.round(scrollX.value / width),
    (index, previous) => {
      if (index !== previous) scheduleOnRN(setCurrentIndex, index);
    },
  );

  // Keep the same slide in view when the window size changes. Only the user's own
  // swipes and taps set this; the visible index is briefly wrong during a rotation.
  const chosenIndex = useRef(0);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      scrollViewRef.current?.scrollTo({ x: width * chosenIndex.current, animated: false });
    });
    return () => cancelAnimationFrame(frame);
  }, [width]);

  const handleNext = () => {
    chosenIndex.current = Math.min(currentIndex + 1, slides.length - 1);
    scrollViewRef.current?.scrollTo({ x: width * chosenIndex.current, animated: true });
  };

  // App Review 5.1.1(iv): every exit from onboarding must lead to the system
  // location prompt; no path may dismiss the pre-permission message without it.
  const handleFinish = async () => {
    if (isFinishing.current) return;
    isFinishing.current = true;
    try {
      await Location.requestForegroundPermissionsAsync();
    } catch {}
    // A storage failure must not trap the user on this screen.
    await AsyncStorage.setItem('hasCompletedOnboarding:v1', 'true').catch(() => {});
    navigation.reset({
      index: 0,
      routes: [{ name: 'HomeTabs' }],
    });
  };

  const isLastSlide = currentIndex >= slides.length - 1;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.topRow, { paddingTop: insets.top + 12 }]}>
        <BrandMark imageSize={26} spacing={8} textStyle={styles.brandText} />
        {!isLastSlide && (
          <TouchableOpacity onPress={handleFinish} accessibilityRole="button" hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }}>
            <Text style={[styles.skipText, { color: colors.accent }]}>Skip</Text>
          </TouchableOpacity>
        )}
      </View>

      <Animated.ScrollView
        ref={scrollViewRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={scrollHandler}
        onMomentumScrollEnd={(event) => {
          chosenIndex.current = Math.min(Math.round(event.nativeEvent.contentOffset.x / width), slides.length - 1);
        }}
        scrollEventThrottle={16}
        style={styles.scrollView}
      >
        {slides.map((slide) => (
          <ScrollView
            key={slide.id}
            style={{ width }}
            contentContainerStyle={styles.slide}
            showsVerticalScrollIndicator={false}
          >
            {slide.iconName ? (
              <View style={styles.iconContainer}>
                <Feather name={slide.iconName} size={52} color="#1a56db" />
              </View>
            ) : (
              <View style={styles.categoryPreview}>
                {CATEGORY_LIST.map((cat) => (
                  <View key={cat.key} style={[styles.previewChip, { backgroundColor: cat.pillBg, borderColor: cat.pillBorder }]}>
                    <CategoryIcon categoryKey={cat.key} size={14} color={cat.color} />
                    <Text style={styles.previewLabel}>{cat.label}</Text>
                  </View>
                ))}
              </View>
            )}
            <Text style={[styles.title, { color: colors.text }]}>{slide.title}</Text>
            <Text style={[styles.description, { color: colors.textSecondary }]}>{slide.description}</Text>
            <Text style={[styles.subtitle, { color: colors.textMuted }]}>{slide.subtitle}</Text>
          </ScrollView>
        ))}
      </Animated.ScrollView>

      <View style={styles.dotsContainer}>
        {slides.map((_, index) => (
          <Dot key={index} index={index} scrollX={scrollX} width={width} />
        ))}
      </View>

      <View style={[styles.bottomContainer, { paddingBottom: Math.max(insets.bottom, 16) + 10 }]}>
        {isLastSlide ? (
          <TouchableOpacity
            style={styles.getStartedButton}
            onPress={handleFinish}
            accessibilityRole="button"
          >
            <Text style={styles.getStartedText}>Continue</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.nextButton} onPress={handleNext} accessibilityRole="button">
            <Text style={styles.nextText}>Next</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
  },
  brandText: {
    fontSize: 15,
    letterSpacing: 1.6,
    color: '#0f172a',
  },
  skipText: {
    fontSize: 15,
    color: '#1a56db',
    fontWeight: '700',
  },
  scrollView: {
    flex: 1,
  },
  slide: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  iconContainer: {
    width: 132,
    height: 132,
    borderRadius: 66,
    backgroundColor: '#EFF4FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 44,
  },
  title: {
    fontSize: 27,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 14,
    letterSpacing: -0.6,
    color: '#0F172A',
  },
  description: {
    fontSize: 16.5,
    textAlign: 'center',
    color: '#64748B',
    marginBottom: 10,
    lineHeight: 24,
  },
  subtitle: {
    fontSize: 14,
    textAlign: 'center',
    color: '#94A3B8',
    lineHeight: 20,
  },
  categoryPreview: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 32,
    paddingHorizontal: 8,
  },
  previewChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  previewLabel: { fontSize: 12, fontWeight: '600', color: '#0f172a' },
  dotsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 20,
    gap: 8,
  },
  dot: {
    height: 7,
    borderRadius: 4,
    backgroundColor: '#1a56db',
  },
  bottomContainer: {
    paddingHorizontal: 28,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  nextButton: {
    backgroundColor: '#1a56db',
    borderRadius: 16,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow('fab', palette.blue),
  },
  nextText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '700',
  },
  getStartedButton: {
    backgroundColor: '#1a56db',
    borderRadius: 16,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow('fab', palette.blue),
  },
  getStartedText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '700',
  },
});
