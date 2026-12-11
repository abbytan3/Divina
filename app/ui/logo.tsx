import Image from "next/image";

/** The logo, the ONLY place it is rendered (opening and top bar). Its image is
 * generated from public/logo-source.png by scripts/make-icons.sh (docs/SETUP.md). Unoptimized so it comes from the offline cache. */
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
