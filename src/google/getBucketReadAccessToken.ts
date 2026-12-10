import { GoogleAuth, JWT } from "google-auth-library";
import resolveCredentials from "./helpers/resolveCredentials.ts";

const bucketReadScope = "https://www.googleapis.com/auth/devstorage.read_only";

/**
 * Gets an OAuth bearer token for a client that reads from Google Cloud Storage.
 * The helper requests the Cloud Storage read-only scope. Application Default
 * Credentials may already have a different scope granted.
 *
 * @example
 * ```ts
 * import { getBucketReadAccessToken } from "@nshiab/journalism-google";
 *
 * const token = await getBucketReadAccessToken();
 * const response = await fetch("https://storage.googleapis.com/my-bucket/exports/data.parquet", {
 *   method: "HEAD",
 *   headers: { Authorization: `Bearer ${token}` },
 * });
 * if (!response.ok) throw new Error(`Cloud Storage request failed (${response.status}).`);
 * console.log(response.headers.get("content-length"));
 * ```
 *
 * @param options - Google authentication options.
 * @param options.project - The Google Cloud project ID. Defaults to `BUCKET_PROJECT` when set.
 * @param options.credentials - A service-account JSON file path or an object with the service account’s `email` and `privateKey`. Defaults to Application Default Credentials.
 * @returns The access token. Throws if Google does not return a token.
 * @category Google
 */
export default async function getBucketReadAccessToken(
  options: {
    project?: string;
    credentials?: { email: string; privateKey: string } | string;
  } = {},
): Promise<string> {
  const scopes = [bucketReadScope];
  const credentials =
    options.credentials === undefined ? undefined : await resolveCredentials(options.credentials);
  const auth =
    credentials === undefined
      ? await new GoogleAuth({
          projectId: options.project ?? process.env.BUCKET_PROJECT,
          scopes,
        }).getClient()
      : new JWT({ email: credentials.email, key: credentials.privateKey, scopes });
  const { token } = await auth.getAccessToken();
  if (!token) throw new Error("Google did not return a Cloud Storage access token.");
  return token;
}
