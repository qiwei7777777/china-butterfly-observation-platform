import { PageShell } from "@/components/layout/page-shell";
import { SectionHeading } from "@/components/layout/section-heading";
import { TaxonomyTree } from "@/components/taxonomy/taxonomy-tree";
import { getTaxonomyFocus } from "@/lib/services/taxonomy-service";

export const dynamic = "force-dynamic";

export default async function TaxonomyPage() {
  const initialPayload = await getTaxonomyFocus(undefined, {
    siblingLimit: 6,
    childLimit: 10,
    grandchildLimit: 4
  });

  if (!initialPayload) {
    return (
      <PageShell>
        <SectionHeading eyebrow="Taxonomy" title="标准化分类树" description="当前暂无可用 taxonomy 数据。" />
      </PageShell>
    );
  }

  return (
    <PageShell className="max-w-[1560px]">
      <SectionHeading
        eyebrow="Taxonomy"
        title="标准化分类树"
        description="新的 taxonomy 模块采用局部聚焦式交互视图，围绕当前节点展示祖先链、同级、子级与受限孙级，更适合大规模生物分类数据浏览。"
      />
      <TaxonomyTree
        title="中国蝴蝶分类网络"
        description="数据源：PostgreSQL / Taxon。支持局部邻域聚焦、拖拽平移、滚轮缩放、路径面包屑与详情联动。"
        initialPayload={initialPayload}
      />
    </PageShell>
  );
}
