import Link from "next/link";
import {
  ArrowUpRight,
  BookOpenCheck,
  CalendarDays,
  Check,
  ChevronRight,
  CircleAlert,
  Clock3,
  FileText,
  Link2,
  Plus,
  Sparkles,
  Users,
} from "lucide-react";

const assignments = [
  {
    title: "Build a REST API with Node.js",
    course: "Backend Development · Week 04",
    people: "12 members",
    due: "Dec 18, 2026",
    status: "In progress",
    submitted: "8 / 12",
    color: "blue",
  },
  {
    title: "UI/UX Case Study: Campus Connect",
    course: "Product Design · Week 03",
    people: "8 members",
    due: "Dec 20, 2026",
    status: "Review ready",
    submitted: "8 / 8",
    color: "purple",
  },
  {
    title: "SQL Query Challenge",
    course: "Data Fundamentals · Week 02",
    people: "15 members",
    due: "Dec 22, 2026",
    status: "In progress",
    submitted: "4 / 15",
    color: "green",
  },
];

const stats = [
  {
    label: "Active assignments",
    value: "06",
    note: "+2 this month",
    icon: FileText,
    tone: "blue",
  },
  {
    label: "Submissions to review",
    value: "14",
    note: "Across 3 assignments",
    icon: Link2,
    tone: "amber",
  },
  {
    label: "Members participating",
    value: "38",
    note: "Out of 52 members",
    icon: Users,
    tone: "green",
  },
];

export default function AssignmentsPreviewPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-7 py-8">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-300">
            <BookOpenCheck className="size-3.5" /> Learning workspace
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-neutral-900 dark:text-white">
            Assignments
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-neutral-500 dark:text-zinc-400">
            Create learning tasks, collect member submissions, and review
            AI-assisted feedback in one place.
          </p>
        </div>
        <button className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#4285f4] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#3367d6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">
          <Plus className="size-4" /> Create assignment
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map(({ label, value, note, icon: Icon, tone }) => (
          <section
            key={label}
            className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-start justify-between">
              <p className="text-sm font-medium text-neutral-500 dark:text-zinc-400">
                {label}
              </p>
              <span
                className={`grid size-9 place-items-center rounded-xl ${tone === "blue" ? "bg-blue-50 text-blue-600 dark:bg-blue-950" : tone === "amber" ? "bg-amber-50 text-amber-600 dark:bg-amber-950" : "bg-green-50 text-green-600 dark:bg-green-950"}`}
              >
                <Icon className="size-4" />
              </span>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <strong className="text-3xl tracking-tight text-neutral-900 dark:text-white">
                {value}
              </strong>
              <span className="text-xs text-neutral-400">{note}</span>
            </div>
          </section>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-4 dark:border-zinc-800">
            <div>
              <h2 className="font-semibold text-neutral-900 dark:text-white">
                Your assignments
              </h2>
              <p className="mt-1 text-xs text-neutral-500">
                Manage tasks you have created
              </p>
            </div>
            <button className="rounded-lg border border-neutral-200 px-3 py-2 text-xs font-semibold text-neutral-600 hover:bg-neutral-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800">
              View all
            </button>
          </div>
          <div className="divide-y divide-neutral-100 dark:divide-zinc-800">
            {assignments.map((item) => (
              <article
                key={item.title}
                className="p-5 transition hover:bg-neutral-50/70 dark:hover:bg-zinc-800/30"
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 gap-3">
                    <span
                      className={`mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl ${item.color === "blue" ? "bg-blue-50 text-blue-600 dark:bg-blue-950" : item.color === "purple" ? "bg-violet-50 text-violet-600 dark:bg-violet-950" : "bg-emerald-50 text-emerald-600 dark:bg-emerald-950"}`}
                    >
                      <FileText className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="truncate font-semibold text-neutral-900 dark:text-white">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-xs text-neutral-500">
                        {item.course}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`w-fit rounded-full px-2.5 py-1 text-[11px] font-semibold ${item.status === "Review ready" ? "bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300" : "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300"}`}
                  >
                    {item.status}
                  </span>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-neutral-500">
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="size-3.5" />
                    {item.people}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="size-3.5" />
                    Due {item.due}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="size-3.5" />
                    {item.submitted} submitted
                  </span>
                  <Link
                    href="#"
                    className="ml-auto inline-flex items-center gap-1 font-semibold text-blue-600 hover:text-blue-700"
                  >
                    Details <ChevronRight className="size-3.5" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        <aside className="space-y-5">
          <section className="rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 to-white p-5 dark:border-blue-900/60 dark:from-blue-950/50 dark:to-zinc-900">
            <div className="flex items-center gap-2 text-sm font-semibold text-blue-900 dark:text-blue-200">
              <Sparkles className="size-4" /> AI review queue
            </div>
            <p className="mt-2 text-xs leading-5 text-blue-900/65 dark:text-blue-200/65">
              Submissions are scored against your assignment rubric and learning
              resources.
            </p>
            <div className="mt-4 flex items-center justify-between rounded-xl border border-blue-100 bg-white/80 p-3 dark:border-blue-900 dark:bg-zinc-900/70">
              <div>
                <div className="text-2xl font-bold text-neutral-900 dark:text-white">
                  14
                </div>
                <div className="text-[11px] text-neutral-500">
                  links ready to review
                </div>
              </div>
              <button className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-blue-300">
                Open queue <ArrowUpRight className="size-3.5" />
              </button>
            </div>
          </section>
          <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="font-semibold text-neutral-900 dark:text-white">
              Upcoming deadlines
            </h2>
            <div className="mt-4 space-y-4">
              <div className="flex gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950">
                  <Clock3 className="size-4" />
                </span>
                <div>
                  <p className="text-sm font-medium text-neutral-800 dark:text-zinc-200">
                    REST API with Node.js
                  </p>
                  <p className="mt-1 text-xs text-neutral-500">
                    Due in 6 days · 4 members pending
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-red-50 text-red-600 dark:bg-red-950">
                  <CircleAlert className="size-4" />
                </span>
                <div>
                  <p className="text-sm font-medium text-neutral-800 dark:text-zinc-200">
                    Campus Connect case study
                  </p>
                  <p className="mt-1 text-xs text-neutral-500">
                    Review report scheduled · Dec 20
                  </p>
                </div>
              </div>
            </div>
          </section>
        </aside>
      </div>
      <p className="text-center text-[11px] text-neutral-400">
        UI concept preview · Sample data
      </p>
    </div>
  );
}
