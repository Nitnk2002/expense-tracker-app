# APK Download Directory

Place your compiled Android release APK here with the filename:

`ExpenseTrackerApp-release.apk`

## Build Command

From the `ExpenseTrackerApp` root:

```sh
cd android
./gradlew assembleRelease
```

Then copy `android/app/build/outputs/apk/release/app-release.apk` to:

`website/downloads/ExpenseTrackerApp-release.apk`
