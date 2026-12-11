import { ShieldCheckIcon, CircleStackIcon, SparklesIcon } from "@heroicons/react/24/outline";

export default function HeroText({ data }) {
  return (
    <div className="h-full w-full bg-gradient-to-br from-[#161f33] via-[#111827] to-[#0b101b] border-b lg:border-b-0 lg:border-r border-slate-800 p-8 sm:p-10 flex flex-col justify-between gap-8">
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-jetbrainsMono text-amber-400 tracking-wider">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
          {data.badge}
        </div>

        <h1 className="mt-6 font-display text-3xl sm:text-4xl font-bold tracking-tight text-white leading-tight">
          {data.heading}
        </h1>
        <p className="mt-4 text-sm sm:text-base text-slate-400 leading-relaxed">
          {data.desc}
        </p>
      </div>

      <div className="space-y-3 pt-4 border-t border-slate-800/80">
        <div className="flex items-center gap-3 text-sm text-slate-300">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <CircleStackIcon className="h-4 w-4" />
          </div>
          <span>Local SQLite Database (users, posts, likes, comments)</span>
        </div>
        <div className="flex items-center gap-3 text-sm text-slate-300">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <ShieldCheckIcon className="h-4 w-4" />
          </div>
          <span>Dedicated Admin Panel for user & content control</span>
        </div>
        <div className="flex items-center gap-3 text-sm text-slate-300">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-400 border border-sky-500/20">
            <SparklesIcon className="h-4 w-4" />
          </div>
          <span>Obsidian Studio dark UI with instant interactions</span>
        </div>
      </div>
    </div>
  );
}
