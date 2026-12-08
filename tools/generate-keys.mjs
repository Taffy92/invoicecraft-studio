#!/usr/bin/env node
import crypto from "node:crypto";
import { generateProKey, verifyProLicense } from "../js/license.js";

const count = Math.max(1, Math.min(2000, Number(process.argv[2]) || 100));
const keys = new Set();

while (keys.size < count) {
  const seed = crypto.randomBytes(4).toString("hex").toUpperCase();
  const key = generateProKey(seed);
  if (!verifyProLicense(key).valid) {
    throw new Error(`Invalid key generated: ${key}`);
  }
  keys.add(key);
}

for (const k of keys) {
  console.log(k);
}
