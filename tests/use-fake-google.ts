// Loaded before the app starts in the browser tests, by scripts/e2e-server.ts.
import { withFakeGoogle } from "./fake-google.ts";

globalThis.fetch = withFakeGoogle(globalThis.fetch);
