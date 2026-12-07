# The Italian Notebook

A mobile app for learning Italian, built with React Native and Expo. It combines a large CEFR-tagged sentence and word bank with spaced repetition, text-to-speech and interactive exercises.

> **Status:** personal project, actively developed.

<!-- Add a screenshot or short screen recording here, e.g.:
![App screenshot](docs/screenshot.png)
-->

## Features

- **Spaced repetition:** reviews are scheduled so items you find hard come back sooner
- **Leveled content:** a sentence and word bank tagged from A1 to C1 (CEFR)
- **Text-to-speech:** hear Italian read aloud
- **Tap-to-build mode:** assemble sentences from word tiles
- **Speech recognition:** [describe how it's used, e.g. practicing pronunciation]
- **3D / graphics:** [describe what the three.js component does]
- **Offline-friendly storage:** progress is saved on the device with AsyncStorage

## Tech stack

- React Native 0.83 and Expo 55
- React 19
- react-native-reanimated for animation
- expo-speech and expo-speech-recognition for audio features
- three.js with @react-three/fiber and expo-gl for 3D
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

### Environment variables

If a feature needs an API key, copy the example file and add your own key. Never commit real keys.

```bash
cp .env.example .env
```

<!-- Delete this section if the app needs no keys. If it does, create .env.example listing the variable names with empty values. -->

## Project structure

```
[paste the output of your top-level folder listing here and add a short note on what each folder holds]
```

## Roadmap

- [ ] [next feature you plan to build]
- [ ] [another idea]

## Notes on development

Built with the help of AI coding assistants (Claude and Gemini), with all changes reviewed and integrated by hand.

## License

[MIT, or remove this section if you haven't added a license]

## Author

Zachary Walker, Wrocław, Poland. [LinkedIn](https://linkedin.com/in/walkerjzachary)
