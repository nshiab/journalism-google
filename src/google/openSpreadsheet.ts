import process from "node:process";
import { existsSync } from "node:fs";

import { JWT } from "google-auth-library";
import { GoogleSpreadsheet } from "google-spreadsheet";
import parseSheetUrl from "./helpers/parseSheetUrl.ts";
import resolveCredentials from "./helpers/resolveCredentials.ts";

/**
 * Opens a Google spreadsheet and returns its loaded representation. When the
 * URL identifies a specific tab with a `gid`, that ID is also returned as
 * `sheetId`; otherwise, `sheetId` is undefined.
 *
 * `options.credentials` takes precedence over a service-account JSON file
 * configured through `GOOGLE_APPLICATION_CREDENTIALS` and the
 * `GOOGLE_SERVICE_ACCOUNT_EMAIL` and `GOOGLE_PRIVATE_KEY` environment variables.
 * The service account must have access to the spreadsheet.
 *
 * To learn what you can do with the returned `spreadsheet`, refer to the
 * `node-google-spreadsheet` documentation:
 * [https://theoephraim.github.io/node-google-spreadsheet/#/](https://theoephraim.github.io/node-google-spreadsheet/#/).
 *
 * @example Open a spreadsheet using credentials from the environment.
 * ```ts
 * import { openSpreadsheet } from "@nshiab/journalism-google";
 *
 * const spreadsheetUrl = "https://docs.google.com/spreadsheets/d/your-spreadsheet-id/edit";
 * const { spreadsheet } = await openSpreadsheet(spreadsheetUrl);
 * console.log(spreadsheet.title);
 * ```
 * @example Open a spreadsheet with explicit credentials.
 * ```ts
 * const { spreadsheet } = await openSpreadsheet(spreadsheetUrl, {
 *   credentials: {
 *     email: "service-account@project.iam.gserviceaccount.com",
 *     privateKey: "-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n",
 *   },
 * });
 * ```
 * @example Open a spreadsheet using a service-account JSON file for this call.
 * ```ts
 * const { spreadsheet } = await openSpreadsheet(spreadsheetUrl, {
 *   credentials: "./sheets-service-account.json",
 * });
 * ```
 * @example Access the tab selected by a URL containing a gid.
 * ```ts
 * const { spreadsheet, sheetId } = await openSpreadsheet(sheetUrl);
 * const sheet = sheetId === undefined
 *   ? spreadsheet.sheetsByIndex[0]
 *   : spreadsheet.sheetsById[sheetId];
 * ```
 * @param spreadsheetUrl A Google Sheets URL. It may identify a spreadsheet or
 * a specific tab.
 * @param options Controls authentication. The standard Google environment
 * variables are used when omitted.
 * @param options.credentials A service-account JSON file path or the service-account email and private key.
 * @param options.apiEmail Name of the environment variable containing the
 * service-account email. Defaults to `GOOGLE_SERVICE_ACCOUNT_EMAIL`.
 * @param options.apiKey Name of the environment variable containing the
 * service-account private key. Defaults to `GOOGLE_PRIVATE_KEY`.
 * @returns The loaded spreadsheet and the tab ID found in the URL, if any.
 * @category Google
 */
export default async function openSpreadsheet(
  spreadsheetUrl: string,
  options: {
    credentials?: { email: string; privateKey: string } | string;
    apiEmail?: string;
    apiKey?: string;
  } = {},
): Promise<{
  spreadsheet: InstanceType<(typeof import("google-spreadsheet"))["GoogleSpreadsheet"]>;
  sheetId?: number;
}> {
  const { spreadsheetId, sheetId } = parseSheetUrl(spreadsheetUrl);

  let credentials:
    | string
    | { email: string | undefined; privateKey: string | undefined }
    | undefined = options.credentials;
  if (credentials === undefined) {
    const defaultFile = process.env.GOOGLE_APPLICATION_CREDENTIALS;
    credentials =
      defaultFile && existsSync(defaultFile)
        ? defaultFile
        : {
            email: process.env[options.apiEmail ?? "GOOGLE_SERVICE_ACCOUNT_EMAIL"],
            privateKey: process.env[options.apiKey ?? "GOOGLE_PRIVATE_KEY"],
          };
  }
  const { email, privateKey } = await resolveCredentials(credentials);

  const jwt = new JWT({
    email,
    key: privateKey,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  const spreadsheet = new GoogleSpreadsheet(spreadsheetId, jwt);
  await spreadsheet.loadInfo();

  return { spreadsheet, sheetId };
}
