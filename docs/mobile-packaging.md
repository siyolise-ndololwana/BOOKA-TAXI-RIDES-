# BOOKA Android and iOS packaging

BOOKA's web app is being prepared for Capacitor packaging. The repository includes `capacitor.config.ts` with the app ID `za.co.booka.rides` and the current TanStack/Nitro client output directory.

## Prerequisites

- Node.js LTS compatible with the installed Vite/TanStack toolchain.
- Android: Android Studio, Android SDK and a Java JDK.
- iOS: a Mac running a supported macOS version, Xcode and CocoaPods.
- Store publication: Google Play Console account for Android; Apple Developer Program membership for App Store distribution.

## Add Capacitor packages

After checking out the native-packaging branch, run from the project root:

```powershell
npm install @capacitor/core @capacitor/android @capacitor/ios
npm install --save-dev @capacitor/cli
```

Commit the resulting package-manager lockfile after installation. Then create the native projects once:

```powershell
npx cap add android
```

On macOS, also run:

```bash
npx cap add ios
```

## Build and sync

```bash
npm run build
npx cap sync
npx cap open android
```

On macOS:

```bash
npx cap open ios
```

The Android project can be built on Windows. The iOS project must be built and signed on macOS with Xcode; an iOS IPA cannot be produced on Windows.

## Release gates

- Verify the production build's client asset directory matches `webDir` before creating release binaries.
- Configure a production BOOKA HTTPS origin and Supabase Auth allowed URL.
- Configure native geolocation permissions and verify the location-sharing feature on physical devices.
- Test phone OTP, deep links, camera/document uploads, notifications, emergency dial links, and Paystack hosted checkout in Android and iOS WebViews.
- Use test Paystack keys and a test webhook until all payment and refund tests pass.
- Create release signing keys and store credentials securely. Never commit keystores, certificates, provisioning profiles or API secrets.

This repository configuration is not itself an APK, AAB or IPA. Native projects and signed store builds are produced only after the platform toolchains and package dependencies are installed.
