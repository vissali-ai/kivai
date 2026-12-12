"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import type { Category } from "@/lib/blog/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function CategoryManager({ initialCategories }: { initialCategories: Category[] }) {
  const router = useRouter();
  const [categories, setCategories] = useState(initialCategories);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  async function createCategory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) {
      setError(true);
      setMessage("Informe o nome da categoria.");
      return;
    }

    setSaving(true);
    setMessage("");
    setError(false);

    try {
      const response = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), description: description.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível cadastrar a categoria.");

      setCategories((current) => [...current, data].sort((a, b) => a.name.localeCompare(b.name, "pt-BR")));
      setName("");
      setDescription("");
      setMessage("Categoria cadastrada com sucesso. Ela já pode ser usada nas matérias dos dois canais.");
      router.refresh();
    } catch (cause) {
      setError(true);
      setMessage(cause instanceof Error ? cause.message : "Ocorreu um erro ao cadastrar a categoria.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <section className="h-fit space-y-4 border border-border bg-card p-5">
        <div>
          <h2 className="font-semibold">Adicionar categoria</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            O endereço (slug) será criado automaticamente a partir do nome.
          </p>
        </div>
        <form onSubmit={createCategory} className="space-y-4">
          <label className="block space-y-1.5 text-sm">
            <span>Nome da categoria *</span>
            <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Ex.: Histórias da Música" maxLength={80} required />
          </label>
          <label className="block space-y-1.5 text-sm">
            <span>Descrição (opcional)</span>
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Descreva brevemente os assuntos desta categoria."
              maxLength={240}
              rows={3}
              className="w-full border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
          {message ? <p role="status" className={`text-sm ${error ? "text-red-500" : "text-emerald-600"}`}>{message}</p> : null}
          <Button type="submit" disabled={saving || !name.trim()} className="w-full">
            <Plus />{saving ? "Cadastrando..." : "Adicionar categoria"}
          </Button>
        </form>
      </section>

      <section className="space-y-3 border border-border bg-card p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">Categorias cadastradas</h2>
            <p className="mt-1 text-xs text-muted-foreground">Disponíveis nos dois canais editoriais.</p>
          </div>
          <span className="shrink-0 rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground">{categories.length}</span>
        </div>
        {categories.length ? (
          <ul className="divide-y divide-border">
            {categories.map((category) => (
              <li key={category.id} className="py-3 first:pt-1 last:pb-1">
                <p className="text-sm font-medium">{category.name}</p>
                <p className="mt-1 break-all text-xs text-muted-foreground">/{category.slug}</p>
                {category.description ? <p className="mt-1 text-xs text-muted-foreground">{category.description}</p> : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-8 text-center text-sm text-muted-foreground">Nenhuma categoria cadastrada ainda.</p>
        )}
      </section>
    </div>
  );
}
