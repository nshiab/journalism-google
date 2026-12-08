import { Storage } from "@google-cloud/storage";
import { JWT } from "google-auth-library";
import resolveCredentials from "./resolveCredentials.ts";

export default async function openBucket(
  projectId: string,
  bucketName: string,
  credentials?: string | { email: string; privateKey: string },
) {
  if (credentials === undefined) {
    return new Storage({ projectId }).bucket(bucketName);
  }

  const { email, privateKey } = await resolveCredentials(credentials);
  const authClient = new JWT({
    email,
    key: privateKey,
    scopes: ["https://www.googleapis.com/auth/devstorage.full_control"],
  });
  return new Storage({
    projectId,
    authClient,
  }).bucket(bucketName);
}
