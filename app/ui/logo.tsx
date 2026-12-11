import Image from "next/image";

/** Placeholder logo: the app icon. Unoptimized so it comes from the offline cache. */
export function Logo({ className, size }: { className?: string; size: number }) {
  return (
    <Image
      className={className}
      src="/icons/icon-192.png"
      alt=""
      width={size}
      height={size}
      unoptimized
      priority
    />
  );
}
