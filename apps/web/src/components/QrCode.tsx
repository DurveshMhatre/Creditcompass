'use client';

import { useMemo } from 'react';
import qrcode from 'qrcode-generator';

/**
 * Renders a QR code as crisp inline SVG from an otpauth URI. The SVG is
 * generated locally by qrcode-generator (no remote image or network request).
 */
export function QrCode({
  value,
  size = 208,
  label = 'QR code',
  className = '',
}: {
  value: string;
  size?: number;
  label?: string;
  className?: string;
}) {
  const svg = useMemo(() => {
    if (!value) return '';
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    return qr.createSvgTag({ cellSize: 6, margin: 8, scalable: true });
  }, [value]);

  return (
    <div
      role="img"
      aria-label={label}
      className={`inline-flex items-center justify-center rounded-xl bg-white p-2 shadow-card ring-1 ring-border ${className}`}
      style={{ width: size, height: size }}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
