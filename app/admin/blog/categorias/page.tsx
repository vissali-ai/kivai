import { CategoryManager } from "@/components/admin/category-manager";
import { listCategories } from "@/lib/blog/repository";

export const dynamic = "force-dynamic";

export default async function BlogCategoriesAdminPage() {
  const categories = await listCategories();

  return (
    <main className="min-w-0">
      <header className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Publicações Kivai</p>
        <h1 className="mt-1 text-3xl font-semibold">Categorias do blog</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Cadastre categorias para organizar as matérias do blog principal e do Streaming.
        </p>
      </header>
      <CategoryManager initialCategories={categories} />
    </main>
  );
}
