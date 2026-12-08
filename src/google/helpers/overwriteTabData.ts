import type { GoogleSpreadsheetWorksheet } from "google-spreadsheet";

import cleanData from "./cleanData.ts";
import formatLastUpdate from "./formatLastUpdate.ts";

export default async function overwriteTabData(
  data: {
    [key: string]: string | number | boolean | Date | null;
  }[],
  sheet: GoogleSpreadsheetWorksheet,
  options: {
    prepend?: string;
    lastUpdate?:
      | boolean
      | "Canada/Atlantic"
      | "Canada/Central"
      | "Canada/Eastern"
      | "Canada/Mountain"
      | "Canada/Newfoundland"
      | "Canada/Pacific"
      | "Canada/Saskatchewan"
      | "Canada/Yukon";
    raw?: boolean;
  },
): Promise<void> {
  if (data.length === 0) {
    await sheet.clear();
    return;
  }

  const headers = Object.keys(data[0]);
  if (headers.length === 0) {
    throw new Error("Data rows must contain at least one column.");
  }

  const { prepend, lastUpdate } = options;
  const hasPrepend = typeof prepend === "string";
  const metadataRows = Number(hasPrepend) + Number(Boolean(lastUpdate));
  const headerRow = metadataRows + 1;
  const rowCount = Math.max(sheet.rowCount, headerRow);
  const columnCount = Math.max(sheet.columnCount, headers.length, lastUpdate ? 2 : 1);

  if (rowCount > sheet.rowCount || columnCount > sheet.columnCount) {
    await sheet.resize({ rowCount, columnCount });
  }

  await sheet.clear();
  if (metadataRows > 0) {
    await sheet.loadCells(`A1:${lastUpdate ? "B" : "A"}${metadataRows}`);
    if (hasPrepend) {
      sheet.getCellByA1("A1").value = prepend;
    }
    if (lastUpdate) {
      sheet.getCellByA1(`A${metadataRows}`).value = "Last update:";
      sheet.getCellByA1(`B${metadataRows}`).value =
        typeof lastUpdate === "string"
          ? formatLastUpdate(new Date(), lastUpdate)
          : formatLastUpdate(new Date());
    }
    await sheet.saveUpdatedCells();
  }

  await sheet.setHeaderRow(headers, headerRow);
  await sheet.addRows(cleanData(data), { raw: options.raw ?? true });
}
