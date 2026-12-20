# BOOKA Android and iOS packaging

BOOKA now has Capacitor 9 dependencies, an Android project under `android/`, an iOS project under `ios/`, and a static SPA entry generated at `.output/public/index.html`.

## Native dependencies already installed

- `@capacitor/core`
- `@capacitor/cli`
- `@capacitor/android`
- `@capacitor/ios`
- `@capacitor/geolocation`
- `@capacitor/share`

The package manifest and Bun lockfile are committed. Do not re-run `cap add` after cloning; the native project folders already exist.

## Build and sync

From the repository root:

```bash
bun install --frozen-lockfile
bun run build
bunx cap sync
```

Android on Windows or macOS:

```bash
bunx cap open android
```

iOS on macOS:

```bash
bunx cap open ios
```

## Platform requirements

- Android: Android Studio, Android SDK, JDK and a Google Play Console account for publishing.
- iOS: macOS, Xcode, CocoaPods and Apple Developer Program membership for App Store distribution.
- iOS signing and App Store upload cannot be completed on Windows. The iOS source project is generated, but final signing and IPA export must be performed with Xcode on a Mac.

## Permissions and release gates

- BOOKA uses foreground-only driver location sharing. It does not request background location.
- Review the iOS `NSLocationWhenInUseUsageDescription` and Android location permissions before a store submission.
- Test camera/file selection for driver evidence uploads, phone OTP, app deep links, native share sheet, map location, Paystack hosted checkout and notifications on physical devices.
- Configure production Supabase Auth redirect URLs and a public HTTPS app origin.
- Configure Paystack Edge Function secrets and webhook before accepting real online payments.
- Create release signing keys and store credentials securely. Never commit keystores, certificates, provisioning profiles or API secrets.

The native project source is present. Signed APK/AAB and IPA release artifacts are not generated until the respective platform signing credentials and release toolchains are configured.
