import type { ReactNode } from "react";

export function DashboardSectionHeading({ id, title, description, action }: {
  id?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-x-5 gap-y-3">
      <div className="min-w-0">
        <h1 id={id} className="text-[1.75rem] leading-tight font-bold tracking-tight text-neutral-950 sm:text-[2rem]">
          {title}
        </h1>
        {description && <p className="mt-2 text-base text-neutral-600">{description}</p>}
      </div>
      {action}
    </header>
  );
}
