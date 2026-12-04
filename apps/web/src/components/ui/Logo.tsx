import Image from 'next/image';

/** Horizontal Mermok logo (monogram + wordmark). Never mirrored in RTL. */
export function Logo({ variant = 'ink', height = 34 }: { variant?: 'ink' | 'cream'; height?: number }) {
  const width = Math.round((height * 4833) / 1080);
  return (
    <Image
      src={`/brand/mermok-logo-horizontal-${variant}.svg`}
      alt="Mermok"
      width={width}
      height={height}
      priority
      style={{ height, width: 'auto' }}
    />
  );
}
