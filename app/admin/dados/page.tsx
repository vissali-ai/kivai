import { Database, HardDrive, Layers3, Image, Activity, Wrench } from "lucide-react";
import { VideoStudyStorageAdmin } from "@/components/admin/video-study-storage-admin";
import { MediaStorageAdmin } from "@/components/admin/media-storage-admin";
import { SavedProjectsStorageAdmin } from "@/components/admin/saved-projects-storage-admin";
import { supabaseRest } from "@/lib/blog/supabase";
import Link from "next/link";

export const dynamic = "force-dynamic";

type Capacity = { databaseBytes: number; storageBytes: number; snapshotStorageBytes: number; projectCount: number; projectPayloadBytes: number; snapshotCount: number; activeSubscribers: number };
const mb = (n: number) => `${(n / 1024 / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`;
const FREE_DATABASE_LIMIT = 500 * 1024 * 1024;
const FREE_STORAGE_LIMIT = 1024 * 1024 * 1024;

function UsageMeter({ label, bytes, limit }: { label: string; bytes: number; limit: number }) {
  const percentage = Math.min(100, Math.max(0, Math.round(bytes / limit * 100)));
  const color = percentage >= 85 ? "bg-destructive" : percentage >= 70 ? "bg-amber-500" : "bg-primary";
  return <div className="mt-3 space-y-1.5">
    <div className="flex justify-between gap-2 text-xs text-muted-foreground"><span>{label}</span><span>{percentage}%</span></div>
    <div className="h-2 overflow-hidden rounded-full bg-muted" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percentage}><div className={`h-full rounded-full ${color}`} style={{ width: `${percentage}%` }} /></div>
  </div>;
}

export default async function AdminDataPage() {
  let capacity: Capacity | null = null;
  let error = false;
  try { capacity = await supabaseRest<Capacity>("rpc/kivai_admin_capacity_metrics", { method: "POST", body: "{}" }); }
  catch { error = true; }
  return <main className="space-y-6">
    <section aria-labelledby="reactivate-monetization" className="border-2 border-primary/30 bg-primary/[0.04] p-5 sm:p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Comando importante · reativação comercial</p>
      <h2 id="reactivate-monetization" className="mt-2 text-xl font-semibold">Quando quiser voltar a vender os planos</h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">Envie esta frase no ChatGPT para iniciar a revisão completa do Kivai antes de reativar a monetização:</p>
      <div className="mt-4 inline-flex max-w-full items-center border border-primary/30 bg-background px-4 py-3">
        <code className="break-words text-sm font-bold tracking-wide text-primary sm:text-base">REATIVAR MONETIZAÇÃO</code>
      </div>
      <div className="mt-4 space-y-2 text-sm leading-6 text-muted-foreground">
        <p>Esse comando deve revisar o projeto inteiro, identificar ferramentas e funcionalidades com potencial de gerar valor nos planos Pro e Agency e recomendar como distribuir os recursos entre os planos.</p>
        <p>A análise deve considerar utilidade para o usuário, diferenciação entre planos, potencial de recorrência, custos de operação, consumo de IA, limitações técnicas e oportunidades de novas funcionalidades. Também deve verificar os fluxos de assinatura e pagamento.</p>
        <p className="font-medium text-foreground">A reativação das vendas e cobranças só deve acontecer depois da apresentação das recomendações e da sua autorização para a etapa final.</p>
      </div>
    </section>
    <header><p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Sistema</p><h1 className="mt-1 text-3xl font-semibold">Dados e armazenamento</h1><p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">Monitore o banco e os arquivos. Consulte os dados guardados e remova definitivamente itens que não precisam mais existir. Cobranças e registros financeiros são preservados.</p></header>
    {error ? <p role="status" className="border border-amber-500/30 bg-amber-500/5 p-4 text-sm">Não foi possível consultar as métricas agora. Atualize a página mais tarde.</p> : null}
    {capacity ? <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Resumo de armazenamento">
      {[
        { label: "Banco de dados", value: mb(capacity.databaseBytes), detail: "Tamanho atual do banco", icon: Database, limit: FREE_DATABASE_LIMIT, limitLabel: "da referência Free: 500 MB" },
        { label: "Arquivos", value: mb(capacity.storageBytes), detail: "Objetos em todos os buckets", icon: HardDrive, limit: FREE_STORAGE_LIMIT, limitLabel: "da referência Free: 1 GB" },
        { label: "Projetos salvos", value: capacity.projectCount.toLocaleString("pt-BR"), detail: `${mb(capacity.projectPayloadBytes)} em conteúdo`, icon: Layers3 },
        { label: "Históricos do Instagram", value: capacity.snapshotCount.toLocaleString("pt-BR"), detail: `${mb(capacity.snapshotStorageBytes)} em arquivos`, icon: Image },
      ].map(({ label, value, detail, icon: Icon, limit, limitLabel }) => <section key={label} className="border border-border bg-card p-4"><div className="flex items-center justify-between gap-2"><p className="text-xs text-muted-foreground">{label}</p><Icon className="size-4 text-primary" /></div><p className="mt-2 text-2xl font-semibold">{value}</p><p className="mt-1 text-xs text-muted-foreground">{detail}</p>{limit ? <><UsageMeter label={limitLabel ?? "da cota Free"} bytes={label === "Banco de dados" ? capacity.databaseBytes : capacity.storageBytes} limit={limit} /><p className="mt-1 text-[11px] text-muted-foreground">Estimativa em relação à cota Free do Supabase.</p></> : null}</section>)}
    </section> : null}
    <section className="grid gap-3 lg:grid-cols-2" aria-label="Infraestrutura e manutenção">
      <section className="border border-border bg-card p-4">
        <div className="flex items-center gap-2"><Activity className="size-4 text-primary" /><h2 className="font-semibold">Tráfego de reprodução (Egress)</h2></div>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">O Egress mede os dados transferidos pelo Supabase para os visitantes. Inclui músicas, imagens, consultas e outros serviços, não apenas o player. A cota é renovada por ciclo de cobrança; apagar arquivos não apaga o tráfego já consumido.</p>
        <p className="mt-2 text-xs leading-5 text-muted-foreground">O painel conectado não disponibiliza aqui os valores reais de Egress e Cached Egress. Consulte o painel oficial para ver o consumo atualizado e a data de renovação.</p>
        <a className="mt-3 inline-flex text-sm font-medium text-primary underline" href="https://supabase.com/dashboard/org/ziksnylnzvzptvafglsg/usage" target="_blank" rel="noreferrer">Abrir consumo de tráfego no Supabase</a>
      </section>
      <section className="border border-border bg-card p-4">
        <div className="flex items-center gap-2"><Wrench className="size-4 text-primary" /><h2 className="font-semibold">Manutenção do sistema</h2></div>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">A página Manutenção reúne auditorias somente leitura de conteúdo, mídias, automações e orientações de diagnóstico/limpeza do projeto local. Ela não ativa nem desativa o site público.</p>
        <a className="mt-3 inline-flex text-sm font-medium text-primary underline" href="/admin/blog/manutencao">Abrir painel de manutenção</a>
      </section>
    </section>
    <MediaStorageAdmin />
    <SavedProjectsStorageAdmin />
    <VideoStudyStorageAdmin />
  </main>;
}

