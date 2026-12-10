import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { getBucketReadAccessToken } from "../../src/index.ts";

const mocks = vi.hoisted(() => ({
  adcOptions: vi.fn<(options: unknown) => void>(),
  jwtOptions: vi.fn<(options: unknown) => void>(),
  getAccessToken: vi.fn<() => Promise<{ token: string | null }>>(),
}));

vi.mock("google-auth-library", () => ({
  GoogleAuth: class {
    constructor(options: unknown) {
      mocks.adcOptions(options);
    }
    async getClient() {
      return { getAccessToken: mocks.getAccessToken };
    }
  },
  JWT: class {
    constructor(options: unknown) {
      mocks.jwtOptions(options);
    }
    getAccessToken = mocks.getAccessToken;
  },
}));

const scopes = ["https://www.googleapis.com/auth/devstorage.read_only"];

afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllEnvs();
});

test("uses Application Default Credentials and the selected project", async () => {
  vi.stubEnv("BUCKET_PROJECT", "default-project");
  mocks.getAccessToken.mockResolvedValue({ token: "adc-token" });

  await expect(getBucketReadAccessToken()).resolves.toBe("adc-token");
  await expect(getBucketReadAccessToken({ project: "explicit-project" })).resolves.toBe(
    "adc-token",
  );
  expect(mocks.adcOptions).toHaveBeenNthCalledWith(1, { projectId: "default-project", scopes });
  expect(mocks.adcOptions).toHaveBeenNthCalledWith(2, { projectId: "explicit-project", scopes });
  expect(mocks.jwtOptions).not.toHaveBeenCalled();
});

test("requests the read-only scope with inline and file service account credentials", async () => {
  const credentials = { email: "test@example.test", privateKey: "fake-private-key" };
  const directory = await mkdtemp(join(tmpdir(), "bucket-token-test-"));
  const file = join(directory, "service-account.json");
  mocks.getAccessToken.mockResolvedValue({ token: "service-account-token" });
  try {
    await writeFile(
      file,
      JSON.stringify({
        client_email: credentials.email,
        private_key: credentials.privateKey,
      }),
    );

    for (const supplied of [credentials, file]) {
      await expect(getBucketReadAccessToken({ credentials: supplied })).resolves.toBe(
        "service-account-token",
      );
    }
    expect(mocks.jwtOptions).toHaveBeenCalledTimes(2);
    expect(mocks.jwtOptions).toHaveBeenCalledWith({
      email: credentials.email,
      key: credentials.privateKey,
      scopes,
    });
    expect(mocks.adcOptions).not.toHaveBeenCalled();
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("rejects invalid service account credentials before requesting a token", async () => {
  await expect(
    getBucketReadAccessToken({
      credentials: { email: "test@example.test", privateKey: " " },
    }),
  ).rejects.toThrow("Google service account private key is undefined or empty.");
  expect(mocks.getAccessToken).not.toHaveBeenCalled();
});

test("throws if Google returns no token", async () => {
  mocks.getAccessToken.mockResolvedValue({ token: null });
  await expect(getBucketReadAccessToken()).rejects.toThrow(
    "Google did not return a Cloud Storage access token.",
  );
});
