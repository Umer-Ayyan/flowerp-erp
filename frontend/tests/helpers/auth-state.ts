/**
 * Shared constants for Playwright storageState file paths.
 * Imported by both global.setup.ts (writer) and fixtures/index.ts (reader).
 */

import * as path from "path";

export const AUTH_FILE_A = path.resolve(".auth/org-a.json");
export const AUTH_FILE_B = path.resolve(".auth/org-b.json");
