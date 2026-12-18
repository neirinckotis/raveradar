import { create } from "qrcode";

export type QrMatrix = { size: number; isDark: (row: number, col: number) => boolean };

/**
 * Builds the real QR code for `url` (error correction M: still readable with ~15% damage, while
 * keeping the modules big). Never a picture of a QR code: the matrix comes straight from the URL.
 */
export function qrMatrix(url: string): QrMatrix {
  const code = create(url, { errorCorrectionLevel: "M" });
  const { size, data } = code.modules;
  return { size, isDark: (r, c) => data[r * size + c] === 1 };
}

/** Quiet zone around the code, in modules (the QR standard asks for 4). */
export const QR_QUIET_ZONE = 4;
