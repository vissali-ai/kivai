"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Copy, Info, RefreshCw, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ProjectMaintenanceSnapshot } from "@/lib/project-maintenance";

const LARGE_FILES_COMMAND = "Get-ChildItem -LiteralPath . -File -Recurse -Force -ErrorAction SilentlyContinue | Where-Object { $_.Length -ge 100MB } | Sort-Object Length -Descending | Select-Object FullName, @{Name='TamanhoMB'; Expression={[math]::Round($_.Length / 1MB, 1)}}";
const MAINTENANCE_GUIDES = [
  {
    id: "audit",
    title: "Diagnóstico completo do projeto",
    risk: "Somente leitura",
    command: "npm run audit:maintenance",
    description: "Executa a auditoria local do repositório: pastas monitoradas, arquivos grandes, resíduos versionados e estado do Git. Não exclui nem altera arquivos.",
  },
  {
    id: "dependencies",
    title: "Verificar dependências instaladas",
    risk: "Somente leitura",
    command: "npm ls --depth=0",
    description: "Lista as dependências instaladas e aponta pacotes ausentes ou incompatíveis. Não instala, remove nem atualiza pacotes.",
  },
  {
    id: "large-files",
    title: "Localizar arquivos acima de 100 MB",
    risk: "Somente leitura",
    command: LARGE_FILES_COMMAND,
    description: "Procura arquivos grandes no projeto e ordena o resultado pelo tamanho. Arquivo grande não significa necessariamente arquivo desnecessário.",
  },
  {
    id: "git",
    title: "Verificar alterações locais",
    risk: "Somente leitura",
    command: "git status --short",
    description: "Mostra arquivos modificados, novos ou removidos que ainda não foram registrados no Git.",
  },
] as const;

function formatSize(bytes: number) {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toLocaleString("pt-BR", { maximumFractionDigits: 0 })} MB`;
  return `${(bytes / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 0 })} KB`;
}

function CheckIcon({ status }: { status: "ok" | "warning" | "info" }) {
  if (status === "ok") return <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />;
  if (status === "warning") return <AlertTriangle className="size-4 shrink-0 text-amber-600" />;
  return <Info className="size-4 shrink-0 text-muted-foreground" />;
}

export function ProjectMaintenancePanel() {
  const [snapshot, setSnapshot] = useState<ProjectMaintenanceSnapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copiedCommand, setCopiedCommand] = useState<string | null>(null);

  async function refresh() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/maintenance/project", { method: "POST", cache: "no-store" });
      const data = await response.json() as ProjectMaintenanceSnapshot & { error?: string };
      if (!response.ok) throw new Error(data.error || "Não foi possível atualizar a auditoria.");
      setSnapshot(data);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível atualizar a auditoria.");
    } finally {
      setBusy(false);
    }
  }

  async function copyCommand(id: string, command: string) {
    try {
      await navigator.clipboard.writeText(command);
      setCopiedCommand(id);
      window.setTimeout(() => setCopiedCommand((current) => current === id ? null : current), 1800);
    } catch {
      setError("Não foi possível copiar. Selecione o comando e copie manualmente.");
    }
  }

  const isLocal = snapshot?.environment === "local";

  return <Card>
    <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
      <CardTitle className="flex items-center gap-2"><Wrench className="size-4 text-primary" />Diagnóstico e manutenção do projeto</CardTitle>
      <Button type="button" size="sm" variant="outline" onClick={() => void refresh()} disabled={busy}>
        <RefreshCw className={busy ? "animate-spin" : ""} />{busy ? "Analisando..." : "Atualizar diagnóstico"}
      </Button>
    </CardHeader>
    <CardContent>
      <div className="rounded-md border border-border bg-muted/40 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">{snapshot ? isLocal ? "Ambiente local" : "Implantação Vercel" : "Aguardando consulta"}</Badge>
          {snapshot?.deployment && <Badge variant="secondary">{snapshot.deployment.environment}</Badge>}
        </div>
        <p className="mt-2 text-xs leading-5 text-muted-foreground">
          {snapshot
            ? isLocal
              ? "Esta leitura examina o projeto no computador em que o servidor local está rodando."
              : "Esta leitura examina somente os arquivos disponíveis no pacote de produção da Vercel. Ela não acessa seu computador, o VS Code, caches locais ou arquivos que não foram incluídos na implantação."
            : "A consulta analisa o ambiente que está executando o painel. Para examinar seu computador, abra o Kivai localmente e atualize o diagnóstico nessa versão."}
        </p>
        {snapshot?.deployment && <div className="mt-3 grid gap-2 border-t border-border pt-3 text-xs sm:grid-cols-2">
          <p><span className="text-muted-foreground">Vercel:</span> {snapshot.deployment.environment}</p>
          <p><span className="text-muted-foreground">Região:</span> {snapshot.deployment.region}</p>
          <p className="truncate sm:col-span-2"><span className="text-muted-foreground">Commit:</span> {snapshot.deployment.commitSha.slice(0, 12)}</p>
          <p className="truncate sm:col-span-2"><span className="text-muted-foreground">URL:</span> {snapshot.deployment.url}</p>
        </div>}
        {snapshot && <p className="mt-2 text-[11px] text-muted-foreground">Última leitura: {new Date(snapshot.scannedAt).toLocaleString("pt-BR")}</p>}
      </div>

      {snapshot ? <>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {snapshot.folders.map((folder) => <div key={folder.path} className="border border-border bg-muted/50 p-3">
            <p className="font-mono text-xs text-primary">{folder.path}</p>
            <p className="mt-1 text-lg font-semibold">{folder.available ? formatSize(folder.sizeBytes) : "Não existe aqui"}</p>
            <p className="text-[11px] text-muted-foreground">{folder.available ? `${folder.fileCount.toLocaleString("pt-BR")} arquivo(s)` : "Ausente neste ambiente"}</p>
          </div>)}
        </div>
        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          <div className="border border-border p-3"><p className="text-xs text-muted-foreground">Tamanho analisado</p><p className="mt-1 text-lg font-semibold">{formatSize(snapshot.totalSizeBytes)}</p></div>
          <div className="border border-border p-3"><p className="text-xs text-muted-foreground">Arquivos analisados</p><p className="mt-1 text-lg font-semibold">{snapshot.totalFileCount.toLocaleString("pt-BR")}</p></div>
          <div className="border border-border p-3"><p className="text-xs text-muted-foreground">Dependências declaradas</p><p className="mt-1 text-lg font-semibold">{snapshot.dependencies.declared}</p><p className="text-[11px] text-muted-foreground">Pacotes principais localizados: {snapshot.dependencies.installedCore}/{snapshot.dependencies.checkedCore}</p></div>
        </div>
        <section className="mt-4 border border-border p-3">
          <h3 className="text-sm font-semibold">Verificações do ambiente</h3>
          <p className="mt-1 text-xs text-muted-foreground">São verificações básicas de arquivos e dependências visíveis neste ambiente. Não substituem build, testes automatizados ou análise completa de vulnerabilidades.</p>
          <div className="mt-3 space-y-3">
            {snapshot.checks.map((check) => <div key={check.label} className="flex items-start gap-2"><CheckIcon status={check.status} /><div><p className="text-xs font-medium">{check.label}</p><p className="text-xs text-muted-foreground">{check.detail}</p></div></div>)}
          </div>
        </section>
        <section className="mt-4 border border-border p-3">
          <h3 className="text-sm font-semibold">Arquivos grandes</h3>
          {snapshot.truncated && <p className="mt-2 text-xs text-amber-700">A leitura atingiu o limite de segurança. Para uma auditoria local completa, execute o comando indicado abaixo no VS Code.</p>}
          {snapshot.largestFiles.length > 0
            ? <div className="mt-2 space-y-1">{snapshot.largestFiles.map((file) => <p key={file.path} className="break-all text-xs text-muted-foreground"><span className="font-mono">{file.path}</span> · {formatSize(file.sizeBytes)}</p>)}</div>
            : <p className="mt-2 text-xs text-emerald-700">Nenhum arquivo individual acima de 100 MB neste ambiente.</p>}
        </section>
      </> : <div className="mt-4 rounded-md border border-dashed border-border p-5 text-center">
        <p className="text-sm font-medium">Nenhuma leitura realizada nesta sessão</p>
        <p className="mt-1 text-xs text-muted-foreground">Atualize o diagnóstico para consultar os arquivos e as verificações do ambiente atual.</p>
      </div>}

      {error && <p className="mt-3 text-xs text-red-700" role="alert">{error}</p>}

      <div className="mt-5 border-t border-border pt-5">
        <h3 className="text-base font-semibold">Diagnóstico local pelo PowerShell do VS Code</h3>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">Para analisar o computador, abra a pasta raiz do Kivai no VS Code, acesse Terminal → Novo Terminal e execute apenas os comandos de leitura abaixo. Eles não são executados pelo painel.</p>
        <div className="mt-3 flex items-start gap-2 rounded-md border border-amber-500/30 bg-amber-500/5 p-3 text-xs leading-5 text-amber-800">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <p>Não execute comandos de limpeza por rotina. Primeiro faça o diagnóstico, avalie o resultado e mantenha um backup ou commit antes de qualquer reparo.</p>
        </div>
        <div className="mt-4 space-y-3">
          {MAINTENANCE_GUIDES.map((guide) => <section key={guide.id} className="border border-border bg-muted/40 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><div className="flex flex-wrap items-center gap-2"><h4 className="text-sm font-medium">{guide.title}</h4><Badge variant="outline" className="border-emerald-500/30 text-emerald-700">{guide.risk}</Badge></div><p className="mt-2 max-w-3xl text-xs leading-5 text-muted-foreground">{guide.description}</p></div>
              <Button type="button" size="sm" variant="ghost" onClick={() => void copyCommand(guide.id, guide.command)}>{copiedCommand === guide.id ? <CheckCircle2 /> : <Copy />}{copiedCommand === guide.id ? "Copiado" : "Copiar comando"}</Button>
            </div>
            <code className="mt-3 block overflow-x-auto whitespace-pre-wrap break-all border border-border bg-background p-3 text-[11px] leading-5 text-primary">{guide.command}</code>
          </section>)}
        </div>
      </div>
    </CardContent>
  </Card>;
}
