import { Sidebar } from "@/components/Sidebar";

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid gap-10 py-10 md:grid-cols-[210px_minmax(0,1fr)]">
      <Sidebar />
      <article className="doc min-w-0">{children}</article>
    </div>
  );
}
