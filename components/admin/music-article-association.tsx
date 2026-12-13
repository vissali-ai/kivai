"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type MusicKind = "album" | "artist";
type PostOption = { id: string; title: string; status: "draft" | "published" | "scheduled" };
const statusLabels: Record<PostOption["status"], string> = {
  draft: "Rascunho",
  published: "Publicada",
  scheduled: "Agendada",
};

export function MusicArticleAssociation({ kind, musicId }: { kind: MusicKind; musicId: string }) {
  const [posts, setPosts] = useState<PostOption[]>([]);
  const [selectedPostIds, setSelectedPostIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/admin/music/article-recommendations?kind=${kind}&id=${encodeURIComponent(musicId)}`, { cache: "no-store" })
      .then(async response => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Não foi possível carregar as matérias.");
        if (!active) return;
        setPosts(result.posts ?? []);
        setSelectedPostIds(result.selectedPostIds ?? []);
      })
      .catch(error => {
        if (active) setMessage(error instanceof Error ? error.message : "Não foi possível carregar as matérias.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [kind, musicId]);

  const filteredPosts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("pt-BR");
    return query ? posts.filter(post => post.title.toLocaleLowerCase("pt-BR").includes(query)) : posts;
  }, [posts, search]);

  async function save() {
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/music/article-recommendations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, id: musicId, postIds: selectedPostIds }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Não foi possível salvar as associações.");
      setSelectedPostIds(result.selectedPostIds ?? selectedPostIds);
      setMessage("Associações salvas. As matérias publicadas já podem exibir esta recomendação.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível salvar as associações.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <fieldset className="space-y-3 rounded-lg border border-border p-3">
      <legend className="px-1 text-sm font-medium">Associar a matérias do Streaming</legend>
      <p className="text-xs leading-5 text-muted-foreground">
        Selecione as matérias em que este {kind === "album" ? "álbum" : "artista"} deverá aparecer em “Você também pode gostar”.
        A associação não altera o conteúdo nem o status da matéria.
      </p>
      <Input
        value={search}
        onChange={event => setSearch(event.target.value)}
        placeholder="Buscar matéria pelo título..."
        aria-label="Buscar matérias para associar à música"
      />
      {loading ? (
        <p className="py-3 text-center text-xs text-muted-foreground">Carregando matérias...</p>
      ) : posts.length ? (
        <div className="max-h-64 space-y-1 overflow-y-auto rounded-md border border-border/70 p-2">
          {filteredPosts.map(post => (
            <label key={post.id} className="flex cursor-pointer items-start gap-2 rounded-md p-2 text-sm hover:bg-muted/50">
              <input
                type="checkbox"
                className="mt-1 shrink-0"
                checked={selectedPostIds.includes(post.id)}
                onChange={event => setSelectedPostIds(current =>
                  event.target.checked ? [...current, post.id] : current.filter(id => id !== post.id)
                )}
              />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{post.title}</span>
                <span className="block text-xs text-muted-foreground">{statusLabels[post.status] ?? post.status}</span>
              </span>
            </label>
          ))}
          {!filteredPosts.length ? <p className="py-4 text-center text-xs text-muted-foreground">Nenhuma matéria encontrada.</p> : null}
        </div>
      ) : (
        <p className="rounded-md bg-muted/50 p-3 text-xs text-muted-foreground">Ainda não existem matérias do Streaming disponíveis para associação.</p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">{selectedPostIds.length} matéria(s) selecionada(s)</span>
        <Button type="button" size="sm" disabled={loading || saving} onClick={() => void save()}>
          {saving ? "Salvando..." : "Salvar associações"}
        </Button>
      </div>
      {message ? <p role="status" className="text-xs text-muted-foreground">{message}</p> : null}
    </fieldset>
  );
}
