import Link from "next/link";
import { GraduationCap } from "lucide-react";

import { MainNav } from "@/components/layout/main-nav";

export function SiteHeader() {
  return (
    <header className="bg-background/80 sticky top-0 z-40 border-b backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-6 px-4">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <GraduationCap className="size-5" aria-hidden />
          <span>SASUCO</span>
        </Link>
        <MainNav />
      </div>
    </header>
  );
}
