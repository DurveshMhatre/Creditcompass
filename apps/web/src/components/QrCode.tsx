'use client';

import { useMemo } from 'react';
import qrcode from 'qrcode-generator';

/**
 * Renders a QR code as crisp inline React JSX SVG from an otpauth URI.
 * Uses pure SVG path rendering (no dangerouslySetInnerHTML) and runs locally
 * with no remote image or network request.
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
  const { modules, path } = useMemo(() => {
    if (!value) return { modules: 0, path: '' };
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    const count = qr.getModuleCount();
    const parts: string[] = [];
    for (let row = 0; row < count; row += 1) {
      for (let col = 0; col < count; col += 1) {
        if (qr.isDark(row, col)) {
          parts.push(`M${col},${row}h1v1h-1z`);
        }
      }
    }
    return { modules: count, path: parts.join('') };
  }, [value]);

  const margin = 2;
  const viewBoxSize = modules + margin * 2;

  return (
    <div
      role="img"
      aria-label={label}
      className={`inline-flex items-center justify-center rounded-xl bg-white p-2 shadow-card ring-1 ring-border ${className}`}
      style={{ width: size, height: size }}
    >
      {modules > 0 ? (
        <svg
          width="100%"
          height="100%"
          viewBox={`-${margin} -${margin} ${viewBoxSize} ${viewBoxSize}`}
          shapeRendering="crispEdges"
          aria-hidden="true"
        >
          <path d={path} fill="#102A43" />
        </svg>
      ) : null}
    </div>
  );
}
