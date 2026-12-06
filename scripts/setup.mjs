// npm run setup  ->  asks for the admin username + password and writes .env.local
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";

const file = path.join(process.cwd(), ".env.local");
const rl = readline.createInterface({ input: process.stdin, terminal: false });
const lines = rl[Symbol.asyncIterator]();
async function ask(question) {
  process.stdout.write(question);
  const { value, done } = await lines.next();
  if (done) {
    console.log("\nNo input. Setup cancelled.");
    process.exit(1);
  }
  return value;
}

console.log("\n=== FITSCREEN setup ===\n");
if (fs.existsSync(file)) {
  const again = (await ask(".env.local already exists. Overwrite it? (y/N) ")).trim().toLowerCase();
  if (again !== "y") {
    console.log("Nothing changed.");
    rl.close();
    process.exit(0);
  }
}

let username = (await ask("Admin username [admin]: ")).trim() || "admin";
let password = "";
while (password.length < 8) {
  password = (await ask("Admin password (min 8 characters): ")).trim();
  if (password.length < 8) console.log("  Too short, try again.");
}
rl.close();

if (/[\s#"']/.test(username) || /[\s#"']/.test(password)) {
  console.log("\nPlease do not use spaces, # or quotes in the username/password. Run npm run setup again.");
  process.exit(1);
}

const secret = crypto.randomBytes(32).toString("hex");
fs.writeFileSync(
  file,
  `ADMIN_USERNAME=${username}\nADMIN_PASSWORD=${password}\nSESSION_SECRET=${secret}\n`,
  "utf8"
);
console.log(`\nSaved ${file}`);
console.log("If the server is running, restart it so the new login is used.\n");
