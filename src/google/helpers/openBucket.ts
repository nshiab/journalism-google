import { Storage } from "@google-cloud/storage";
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
  return new Storage({
    projectId,
    credentials: { client_email: email, private_key: privateKey },
  }).bucket(bucketName);
}
