import { readFile } from "node:fs/promises";

export default async function resolveCredentials(
  credentials: string | { email: string | undefined; privateKey: string | undefined },
): Promise<{ email: string; privateKey: string }> {
  let email: unknown;
  let privateKey: unknown;

  if (typeof credentials === "string") {
    let contents: string;
    try {
      contents = await readFile(credentials, "utf8");
    } catch {
      throw new Error("Could not read the Google service account credentials file.");
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(contents);
    } catch {
      throw new Error("Google service account credentials file contains invalid JSON.");
    }

    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      throw new Error("Google service account credentials must be an object.");
    }

    if ("client_email" in parsed) email = parsed.client_email;
    if ("private_key" in parsed) privateKey = parsed.private_key;
  } else if (typeof credentials === "object" && credentials !== null) {
    ({ email, privateKey } = credentials);
  }

  if (typeof email !== "string" || email.trim() === "") {
    throw new Error("Google service account email is undefined or empty.");
  }
  if (typeof privateKey !== "string" || privateKey.trim() === "") {
    throw new Error("Google service account private key is undefined or empty.");
  }

  return { email, privateKey };
}
