import type { Metadata } from "next";
import { noIndexRobots } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Termos de envio e distribuição musical",
  robots: noIndexRobots,
};

export default function MusicDistributionTermsPage() {
  return (
    <main className="min-h-screen bg-background px-4 py-16 text-foreground sm:px-6">
      <article className="mx-auto max-w-3xl space-y-6">
        <h1 className="text-3xl font-semibold tracking-tight">Termos de envio e distribuição musical</h1>
        <p className="text-sm text-muted-foreground">Versão 04/12/2026</p>
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">1. Direitos sobre o conteúdo</h2>
          <p className="text-sm leading-7 text-muted-foreground">Ao enviar arquivos, o responsável declara ser titular dos direitos necessários ou possuir autorização válida dos titulares para disponibilizar as gravações, composições, interpretações, imagens, capas, nomes e demais materiais enviados. O responsável também declara ter obtido as autorizações de coautores, intérpretes, músicos, produtores fonográficos, editoras, selos e demais titulares, quando aplicável.</p>
        </section>
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">2. Licença não exclusiva</h2>
          <p className="text-sm leading-7 text-muted-foreground">O envio não transfere a titularidade dos direitos ao Kivai. O responsável concede ao Kivai licença não exclusiva, gratuita e válida nos territórios em que o serviço estiver disponível para hospedar, armazenar, reproduzir tecnicamente, transmitir sob demanda e exibir os materiais enviados, exclusivamente para operar, divulgar e disponibilizar o conteúdo no Streaming Kivai. A licença não impede o responsável de distribuir o mesmo conteúdo por outros serviços.</p>
        </section>
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">3. Análise e publicação</h2>
          <p className="text-sm leading-7 text-muted-foreground">Todo envio passa por análise administrativa. O Kivai pode editar metadados e elementos de apresentação para padronização editorial, solicitar correções, recusar, suspender ou remover materiais que violem direitos, a legislação ou as regras da plataforma. O envio não garante publicação.</p>
        </section>
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">4. Responsabilidade e retirada</h2>
          <p className="text-sm leading-7 text-muted-foreground">O responsável pelo envio responde pela legitimidade do conteúdo e pelas autorizações necessárias. Solicitações de correção, retirada ou encerramento da disponibilização podem ser encaminhadas pelos canais oficiais de contato do Kivai. O Kivai poderá manter registros mínimos necessários para comprovar o envio, o aceite e o histórico de moderação, observada a legislação aplicável.</p>
        </section>
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">5. Aceite</h2>
          <p className="text-sm leading-7 text-muted-foreground">Ao marcar a declaração no formulário e enviar os arquivos, o usuário confirma que leu e concorda com estes termos e que as informações prestadas são verdadeiras.</p>
        </section>
        <p className="border-t border-border pt-5 text-xs leading-6 text-muted-foreground">Estes termos estabelecem as condições operacionais do envio musical. A redação deve ser revisada por assessoria jurídica antes da exploração comercial ou ampliação do serviço.</p>
      </article>
    </main>
  );
}
