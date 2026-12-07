# Speaking recognition setup

The updated Speaking and Shadowing modes use the phone's native speech-recognition service through `expo-speech-recognition`.

## 1. Install the native module

From the project root:

```bash
npm install expo-speech-recognition
```

## 2. Add the Expo config plugin

Add this entry to the existing `expo.plugins` array in `app.json`:

```json
[
  "expo-speech-recognition",
  {
    "microphonePermission": "Allow The Italian Notebook to use the microphone for speaking practice.",
    "speechRecognitionPermission": "Allow The Italian Notebook to use speech recognition to check spoken Italian.",
    "androidSpeechServicePackages": [
      "com.google.android.googlequicksearchbox"
    ]
  }
]
```

Do not replace the other plugins already in the array.

## 3. Sync/rebuild the native project

This module is native and is not available inside Expo Go. Because this project already has native `ios/` and `android/` folders, back up/commit the project first, then sync the config plugin and rebuild:

```bash
npx expo prebuild
npx expo run:ios --device
```

For Android testing:

```bash
npx expo run:android
```

If you build from Xcode afterward, run `cd ios && pod install` if CocoaPods has not already been refreshed by the Expo command.

## What the app checks

- **Say It:** the phone transcribes the learner's Italian and the app compares that transcription with the accepted Italian answer rules already used by Build/Write.
- **Shadowing:** the phone checks whether it recognized the same Italian words as the model sentence. It does **not** assign a pronunciation/accent score.
- The learner gets up to two recognition attempts. A recognition/network/no-speech error does not count as a failed language attempt.
