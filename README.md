# The Italian Notebook

A mobile app for learning Italian, built with React Native and Expo. It combines over 5,000 CEFR-tagged sentence and word bank with spaced repetition, text-to-speech and interactive exercises.

> **Status:** personal project, actively developed.

## Screenshots

<div align="center">
  <img src="screenshots/home.PNG" width="220" alt="Home screen" />
  <img src="screenshots/vocabulary.PNG" width="220" alt="Vocabulary screen" />
  <img src="screenshots/lessons.PNG" width="220" alt="Lessons screen" />
  <img src="screenshots/progress.PNG" width="220" alt="Progress screen" />
</div>

## Features

- **Spaced Repetition:** reviews are scheduled so items you find hard come back sooner
- **Leveled content:** a sentence and word bank tagged from A1 to C1 (CEFR)
- **Text-to-speech:** hear Italian read aloud
- **Tap-to-build mode:** assemble sentences from word tiles
- **Speech recognition:** shadowing practice (repeat after native audio) and voice-to-text input
- **3D rewards:** collectible 3D coins earned for streaks and other milestones, rendered with three.js
- **Offline-friendly storage:** Progress saved locally on the device

## Tech stack

- React Native 0.83 and Expo 55
- React 19
- react-native-reanimated for animation
- expo-speech and expo-speech-recognition for audio features
- three.js with @react-three/fiber and expo-gl for the 3D coin rewards
- AsyncStorage for local persistence

## Getting started

**Prerequisites:** Node.js (LTS), npm, and Xcode (for iOS) or Android Studio (for Android).

```bash
git clone https://github.com/walkerjzachary/italian-notebook.git
cd italian-notebook
npm install
```

This app uses native modules (such as speech recognition), so it runs as a development build rather than in Expo Go:

```bash
npm run ios       # build and run on an iOS simulator or device
npm run android   # build and run on Android
npm start         # start the Expo dev server
```

## Roadmap

- [ ] Add C1-level content
- [ ] Add social features to connect learners

## Notes on development

Built with the help of AI coding assistants (Claude, ChatGPT and Gemini), with all changes reviewed and integrated by hand.

## Author

Zachary Walker, Wrocław, Poland. [LinkedIn](https://linkedin.com/in/walkerjzachary)
