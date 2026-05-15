import Link from "next/link";

import { PageShell } from "@/components/layout/page-shell";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";

export default function NotFound() {
  return (
    <PageShell>
      <Card className="mx-auto max-w-xl text-center">
        <CardTitle>页面不存在</CardTitle>
        <CardDescription className="mt-3">未找到对应的物种、区域或观察记录。</CardDescription>
        <div className="mt-6">
          <Link href="/">
            <Button>返回首页</Button>
          </Link>
        </div>
      </Card>
    </PageShell>
  );
}
