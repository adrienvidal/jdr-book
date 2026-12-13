// Vitest setup file: runs before each test file, so a remote database stops the run before any test.
import path from "node:path";
import { assertLocalDatabase, effectiveDbEnv, readDotEnv } from "./local-db-guard";

assertLocalDatabase(effectiveDbEnv(process.env, readDotEnv(path.resolve(__dirname, "../.."))));
