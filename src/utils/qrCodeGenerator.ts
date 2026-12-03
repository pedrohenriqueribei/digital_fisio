import QRCode from 'qrcode';

export interface QrCodeOptions {
  size?: number;
  margin?: number;
  darkColor?: string;
  lightColor?: string;
}

/**
 * Generates a scannable PNG data URL using the standard `qrcode` library (ISO/IEC 18004).
 */
export async function generateQrCodeDataUrl(text: string, options: QrCodeOptions = {}): Promise<string> {
  const width = options.size || 280;
  const margin = options.margin !== undefined ? options.margin : 2;
  const dark = options.darkColor || '#0f766e';
  const light = options.lightColor || '#ffffff';

  return QRCode.toDataURL(text, {
    width,
    margin,
    errorCorrectionLevel: 'M',
    color: {
      dark,
      light,
    },
  });
}

/**
 * Generates a scannable SVG string using the standard `qrcode` library (for vector download).
 */
export async function generateQrCodeSvg(text: string, options: QrCodeOptions = {}): Promise<string> {
  const width = options.size || 280;
  const margin = options.margin !== undefined ? options.margin : 2;
  const dark = options.darkColor || '#0f766e';
  const light = options.lightColor || '#ffffff';

  return QRCode.toString(text, {
    type: 'svg',
    width,
    margin,
    errorCorrectionLevel: 'M',
    color: {
      dark,
      light,
    },
  });
}
