import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.fairway.coursecompanion",
  appName: "Fairway",
  webDir: "dist-course",
  android: {
    allowMixedContent: false,
  },
};

export default config;
