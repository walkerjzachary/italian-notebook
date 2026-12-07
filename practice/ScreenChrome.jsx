import React, { forwardRef } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';

export function BackButton({
  children,
  style,
  hitSlop,
  accessibilityLabel = 'Go back',
  ...props
}) {
  const insets = Object.fromEntries(
    ['top', 'bottom', 'left', 'right'].map(edge => [
      edge,
      Math.max(12, typeof hitSlop === 'number' ? hitSlop : hitSlop?.[edge] || 0),
    ])
  );

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      activeOpacity={0.72}
      {...props}
      style={[style, styles.backButton]}
      hitSlop={insets}
      pressRetentionOffset={{ top: 24, bottom: 24, left: 24, right: 24 }}
    >
      {children}
    </TouchableOpacity>
  );
}

// These screens already put their navigation header first. Keep that header
// outside the scrolling content, including the original top/side spacing.
export const PinnedScrollView = forwardRef(function PinnedScrollView({
  children,
  contentContainerStyle,
  keyboardShouldPersistTaps = 'handled',
  ...props
}, ref) {
  const [header, ...content] = React.Children.toArray(children);
  const layout = StyleSheet.flatten(contentContainerStyle) || {};
  const headerInsets = {
    paddingTop: layout.paddingTop ?? layout.paddingVertical ?? layout.padding ?? 0,
    paddingLeft: layout.paddingLeft ?? layout.paddingHorizontal ?? layout.padding ?? 0,
    paddingRight: layout.paddingRight ?? layout.paddingHorizontal ?? layout.padding ?? 0,
    alignItems: layout.alignItems,
  };

  return (
    <View style={styles.screen}>
      <View style={[styles.header, headerInsets]}>{header}</View>
      <ScrollView
        {...props}
        ref={ref}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        contentContainerStyle={[contentContainerStyle, styles.scrollContent]}
      >
        {content}
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  screen: { flex: 1, width: '100%' },
  header: { backgroundColor: '#F4EFE6', zIndex: 1 },
  scrollContent: { paddingTop: 0 },
  backButton: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
