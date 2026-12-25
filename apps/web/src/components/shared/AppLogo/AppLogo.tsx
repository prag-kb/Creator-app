import Image from "next/image";
import { APP_NAME } from "@/lib/brand";

// The logo grows with the text size, for example className="text-lg".
export function AppLogo({ className = "" }: { className?: string }) {
  return (
    <p className={`flex items-center gap-2 font-bold ${className}`}>
      <Image src="/logo.svg" alt="" width={28} height={28} className="size-[1.5em] shrink-0" />
      {APP_NAME}
    </p>
  );
}
