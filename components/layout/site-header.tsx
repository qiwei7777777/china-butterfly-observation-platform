import Link from "next/link";
import { Database, Leaf, Search } from "lucide-react";

import { siteConfig } from "@/lib/site";
import { Button } from "@/components/ui/button";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-5 px-5 py-3 lg:px-6">
        <Link href="/" className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Leaf className="h-5 w-5" />
          </span>
          <div>
            <div className="font-semibold">{siteConfig.name}</div>
            <div className="hidden text-sm text-muted-foreground sm:block">Taxonomy · Observation · Distribution</div>
          </div>
        </Link>

        <nav className="hidden items-center gap-5 text-sm text-muted-foreground md:flex">
          {siteConfig.navItems.map((item) => (
            <Link key={item.href} href={item.href} className="transition-colors hover:text-foreground">
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 sm:flex">
          <Link href="/taxa">
            <Button variant="outline">
              <Search className="mr-2 h-4 w-4" />
              搜索物种
            </Button>
          </Link>
          <Link href="/docs">
            <Button>
              <Database className="mr-2 h-4 w-4" />
              数据说明
            </Button>
          </Link>
        </div>
      </div>
    </header>
  );
}
