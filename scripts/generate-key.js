const crypto = require("crypto");
const fs = require("node:fs");
const path = require("node:path");

const envPath = path.resolve(__dirname, "..", ".env.local");

function readEnvValue(contents, name) {
  const line = contents
    .split(/\r?\n/)
    .find((entry) => entry.trim().startsWith(`${name}=`));

  if (!line) return "";
  return line
    .trim()
    .slice(name.length + 1)
    .trim()
    .replace(/^(['"])(.*)\1$/, "$2");
}

function main() {
  let contents;
  try {
    contents = fs.readFileSync(envPath, "utf8");
  } catch (error) {
    console.error(`Could not read ${envPath}: ${error.message}`);
    process.exitCode = 1;
    return;
  }

  const secret = process.env.LICENSE_SECRET || readEnvValue(contents, "LICENSE_SECRET");
  if (!secret) {
    console.error("LICENSE_SECRET is missing from .env.local.");
    process.exitCode = 1;
    return;
  }

  if (secret === "change_this_to_a_long_random_secret_string_2026") {
    console.warn("Warning: replace the example LICENSE_SECRET with a private random secret before production.");
  }

  const id = crypto.randomBytes(3).toString("hex").toUpperCase();
  const prefix = `HP-PRO-${id}`;
  const signature = crypto
    .createHmac("sha256", secret)
    .update(prefix)
    .digest("hex")
    .slice(0, 8)
    .toUpperCase();

  console.log(`Generated HookPulse Pro license key:\n${prefix}-${signature}`);
}

main();
