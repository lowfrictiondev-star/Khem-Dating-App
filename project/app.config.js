require('dotenv').config();

module.exports = {
  expo: {
    name: "Khem",
    slug: "khem-dating-app",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/images/icon.png",
    scheme: "khem",
    userInterfaceStyle: "automatic",
    newArchEnabled: true,
    projectId: "edb7709e-41d2-4286-98c9-79a0f92bf76d",
    platforms: ["ios", "android", "web"],
    ios: {
      supportsTablet: true,
      bundleIdentifier: "com.khem.dating",
      buildNumber: "1",
      infoPlist: {
        NSLocationWhenInUseUsageDescription: "Khem uses your location to find potential matches nearby and create meaningful connections based on shared places you visit.",
        NSLocationAlwaysAndWhenInUseUsageDescription: "Khem uses your location to find potential matches nearby and create meaningful connections based on shared places you visit.",
        NSBluetoothAlwaysUsageDescription: "Khem uses Bluetooth to detect when you're near other users for smart proximity matching.",
        NSBluetoothPeripheralUsageDescription: "Khem uses Bluetooth to broadcast your presence to other nearby users for proximity matching.",
        NSCameraUsageDescription: "Khem needs camera access to let you take profile photos.",
        NSPhotoLibraryUsageDescription: "Khem needs photo library access to let you select profile photos.",
        NSUserNotificationsUsageDescription: "Khem sends notifications about new matches and messages.",
        UIBackgroundModes: ["bluetooth-central", "bluetooth-peripheral", "location"]
      },
      deployment: {
        automaticSigning: true
      }
    },
    android: {
      adaptiveIcon: {
        foregroundImage: "./assets/images/adaptive-icon.png",
        backgroundColor: "#9D4EDD"
      },
      package: "com.khem.dating",
      versionCode: 1,
      permissions: [
        "ACCESS_FINE_LOCATION",
        "ACCESS_COARSE_LOCATION",
        "ACCESS_BACKGROUND_LOCATION",
        "BLUETOOTH",
        "BLUETOOTH_ADMIN",
        "BLUETOOTH_CONNECT",
        "BLUETOOTH_SCAN",
        "FOREGROUND_SERVICE",
        "FOREGROUND_SERVICE_LOCATION",
        "POST_NOTIFICATIONS",
        "CAMERA",
      ]
    },
    web: {
      bundler: "metro",
      output: "single",
      favicon: "./assets/images/favicon.png"
    },
    plugins: [
      [
        "expo-router",
        {
          root: "./app"
        }
      ],
      "expo-font",
      "expo-web-browser",
      [
        "expo-location",
        {
          isAndroidBackgroundLocationEnabled: true,
          isAndroidForegroundServiceEnabled: true
        }
      ],
      "expo-camera",
      "expo-image-picker",
      "expo-secure-store",
      "expo-notifications",
      [
        "react-native-ble-plx",
        {
          isBackgroundEnabled: true,
          modes: ["central"],
          bluetoothAlwaysPermission: "Khem uses Bluetooth to support proximity features when enabled."
        }
      ]
    ],
    experiments: {
      typedRoutes: true
    },
    extra: {
      eas: {
        projectId: "edb7709e-41d2-4286-98c9-79a0f92bf76d"
      },
      EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
      EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY
    }
  }
};
