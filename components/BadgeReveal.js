import { useEffect } from 'react';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

export default function BadgeReveal({
  source,
  size = 160,
  type = 'normal',
}) {
  const scale = useSharedValue(type === 'course' ? 0.3 : 0.75);
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(type === 'course' ? 30 : 10);
  const rotation = useSharedValue(type === 'course' ? -7 : -2);

  useEffect(() => {
    opacity.value = withTiming(1, {
      duration: type === 'course' ? 350 : 200,
      reduceMotion: ReduceMotion.System,
    });

    translateY.value = withSpring(0, {
      damping: type === 'course' ? 12 : 16,
      stiffness: type === 'course' ? 130 : 180,
      reduceMotion: ReduceMotion.System,
    });

    if (type === 'course') {
      scale.value = withSequence(
        withSpring(1.12, {
          damping: 9,
          stiffness: 120,
          reduceMotion: ReduceMotion.System,
        }),
        withSpring(1, {
          damping: 14,
          stiffness: 160,
          reduceMotion: ReduceMotion.System,
        })
      );

      rotation.value = withSequence(
        withTiming(4, {
          duration: 180,
          reduceMotion: ReduceMotion.System,
        }),
        withTiming(-2, {
          duration: 150,
          reduceMotion: ReduceMotion.System,
        }),
        withTiming(0, {
          duration: 130,
          reduceMotion: ReduceMotion.System,
        })
      );
    } else {
      scale.value = withSpring(1, {
        damping: 13,
        stiffness: 190,
        reduceMotion: ReduceMotion.System,
      });

      rotation.value = withTiming(0, {
        duration: 250,
        reduceMotion: ReduceMotion.System,
      });
    }
  }, []);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      opacity: opacity.value,
      transform: [
        { translateY: translateY.value },
        { scale: scale.value },
        { rotate: `${rotation.value}deg` },
      ],
    };
  });

  return (
    <Animated.Image
      source={source}
      resizeMode="contain"
      style={[
        {
          width: size,
          height: size,
          alignSelf: 'center',
        },
        animatedStyle,
      ]}
    />
  );
}