export function SectionHeading({
  eyebrow,
  title,
  description
}: {
  eyebrow?: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="max-w-3xl space-y-3">
      {eyebrow ? (
        <p className="text-sm font-medium uppercase tracking-[0.3em] text-primary/75">{eyebrow}</p>
      ) : null}
      <h1 className="text-3xl font-semibold tracking-tight md:text-5xl">{title}</h1>
      {description ? <p className="text-base text-muted-foreground md:text-lg">{description}</p> : null}
    </div>
  );
}
