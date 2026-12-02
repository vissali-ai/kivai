import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { listMusicArtists } from "@/lib/music/repository";
import { getMusicPathPrefix, musicPath } from "@/lib/music/paths";
import { MusicEntitySave } from "@/components/music/music-account-features";
type PageProps={searchParams:Promise<{page?:string}>};
export const metadata:Metadata={title:"Todos os artistas | Kivai Música",description:"Explore todos os artistas publicados no Kivai Música.",alternates:{canonical:"/musica/artistas"}};
export default async function MusicArtistsPage({searchParams}:PageProps){
 const params=await searchParams,raw=Number.parseInt(params.page??"1",10),page=Number.isFinite(raw)?Math.max(1,raw):1;
 const [artists,prefix]=await Promise.all([listMusicArtists(),getMusicPathPrefix()]);
 const size=20,total=Math.max(1,Math.ceil(artists.length/size)),safe=Math.min(page,total),visible=artists.slice((safe-1)*size,safe*size),base=musicPath(prefix,"artistas"),href=(n:number)=>n===1?base:`${base}?page=${n}`;
 return <main className="min-h-screen bg-background px-4 pb-28 pt-24 text-foreground sm:px-6 sm:pt-20"><div className="mx-auto max-w-6xl">
 <Link href={prefix||"/"} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ChevronLeft className="size-4"/> Voltar para músicas</Link>
 <header className="mb-7 mt-5"><p className="text-xs font-semibold uppercase tracking-[.18em] text-primary">Catálogo completo</p><h1 className="mt-2 text-3xl font-bold sm:text-4xl">Todos os artistas</h1><p className="mt-2 text-sm text-muted-foreground">{artists.length} {artists.length===1?"artista publicado":"artistas publicados"}</p></header>
 {visible.length?<><div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-4 md:grid-cols-4">{visible.map(artist=><article key={artist.id} className="group mx-auto w-[92%] min-w-0"><Link href={musicPath(prefix,artist.slug)} className="block min-w-0"><div className="relative mx-auto aspect-square w-full max-w-[220px] overflow-hidden rounded-full bg-muted">{artist.photoUrl?<Image src={artist.photoUrl} alt={artist.name} fill sizes="(max-width:640px) 38vw,(max-width:1024px) 25vw,14vw" className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"/>:<span className="flex h-full w-full items-center justify-center text-4xl font-semibold text-muted-foreground">{artist.name.trim().charAt(0).toLocaleUpperCase("pt-BR")}</span>}<div className="absolute left-2 top-2 z-10"><MusicEntitySave kind="artist" entityId={artist.id} entityTitle={artist.name} compact /></div></div><h2 className="mt-2 truncate text-center text-[11.9px] font-semibold">{artist.name}</h2></Link></article>)}</div>
 {total>1?<nav aria-label="Paginação dos artistas" className="mt-10 flex items-center justify-between border-t border-border pt-5">{safe>1?<Link href={href(safe-1)} rel="prev" className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-border px-3 text-sm hover:bg-muted"><ChevronLeft className="size-4"/> Anterior</Link>:<span/>}<span className="text-sm tabular-nums text-muted-foreground">Página {safe} de {total}</span>{safe<total?<Link href={href(safe+1)} rel="next" className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-border px-3 text-sm hover:bg-muted">Próxima <ChevronRight className="size-4"/></Link>:<span/>}</nav>:null}</>:<p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">Ainda não há artistas publicados.</p>}
 </div></main>;
}
