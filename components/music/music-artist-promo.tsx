import Image from "next/image";
import Link from "next/link";

export function MusicArtistPromo({
  href = "/divulgue-sua-musica",
  coverUrls = [],
}: {
  href?: string;
  coverUrls?: string[];
}) {
  const covers = coverUrls.slice(0, 3);

  return (
    <section aria-label="Publique sua música no Kivai" className="my-8 sm:my-12">
      <Link href={href} className="group relative mx-auto grid max-w-5xl overflow-hidden rounded-[1.75rem] bg-[#171717] text-white shadow-sm transition hover:shadow-xl md:min-h-[190px] md:grid-cols-[1.15fr_0.85fr]">
        <span className="relative z-10 flex flex-col items-start justify-center p-6 sm:p-8 md:p-10">
          <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#ff744d]">Kivai para artistas</span>
          <span className="mt-3 max-w-xl text-2xl font-bold leading-tight tracking-tight sm:text-3xl">Sua música merece chegar mais longe.</span>
          <span className="mt-2 max-w-lg text-sm leading-6 text-white/70">Publique seu álbum gratuitamente e apresente seu trabalho a novos ouvintes.</span>
          <span className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-[#f04b24] px-5 text-sm font-semibold text-white transition group-hover:bg-[#ff6038]">Enviar música</span>
        </span>
        <span aria-hidden="true" className="relative flex min-h-[120px] items-center justify-center overflow-hidden bg-[#242424] md:min-h-[190px]">
          <span className="absolute inset-0 bg-[radial-gradient(circle_at_70%_50%,rgba(240,75,36,0.22),transparent_58%)]" />
          {covers.length > 0 ? (
            <span className="relative flex items-center justify-center">
              {covers.map((cover, index) => (
                <span key={cover + "-" + index} className={"relative block size-20 overflow-hidden rounded-xl border border-white/15 shadow-2xl sm:size-24 md:size-28 " + (index === 0 ? "z-20 rotate-[-8deg]" : index === 1 ? "z-10 -ml-7 translate-y-3 rotate-[7deg] sm:-ml-9" : "-ml-7 -translate-y-3 rotate-[14deg] sm:-ml-9")}>
                  <Image src={cover} alt="" fill sizes="112px" unoptimized className="object-cover" />
                </span>
              ))}
            </span>
          ) : <span className="text-5xl font-black tracking-tight text-white/10">KIVAI</span>}
        </span>
      </Link>
    </section>
  );
}
