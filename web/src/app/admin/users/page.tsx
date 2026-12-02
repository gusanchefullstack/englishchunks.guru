import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CreateUserForm } from "@/components/admin/create-user-form";
import { cefrLevels, planTiers } from "@/db/schema/enums";
import { adminOrNotFound } from "@/lib/admin-guard";
import { listUsers, type UserSortKey } from "@/lib/domain/admin-users";

export const metadata: Metadata = { title: "Users · Admin" };
type Search = {
  q?: string;
  plan?: string;
  status?: string;
  level?: string;
  page?: string;
  sort?: string;
  dir?: string;
};
// Header label → sort key; dates open newest-first, everything else A→Z.
const columns: { label: string; key: UserSortKey; firstDir: "asc" | "desc" }[] = [
  { label: "Username", key: "username", firstDir: "asc" },
  { label: "Email", key: "email", firstDir: "asc" },
  { label: "Level", key: "level", firstDir: "asc" },
  { label: "Plan", key: "plan", firstDir: "asc" },
  { label: "Subscription", key: "subscription", firstDir: "asc" },
  { label: "Renews", key: "renews", firstDir: "desc" },
  { label: "Signed up", key: "created", firstDir: "desc" },
  { label: "Last active", key: "lastActive", firstDir: "desc" },
];
const control = "bg-card h-10 rounded-lg border px-3 text-sm";
const fmt = (d: Date | null) =>
  d
    ? new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    : "—";

export default function UsersPage({ searchParams }: PageProps<"/admin/users">) {
  return (
    <>
      <h1 className="text-[34px] leading-tight tracking-[-1px]">Users</h1>
      <Suspense
        fallback={<div aria-busy="true" className="bg-muted mt-6 h-96 animate-pulse rounded-2xl" />}
      >
        <Users searchParams={searchParams as Promise<Search>} />
      </Suspense>
    </>
  );
}

async function Users({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  await adminOrNotFound();
  const r = await listUsers(sp);
  const sort = r.filter.sort ?? "created";
  const dir = r.filter.dir ?? "desc";
  // Same filters and sort, with some params swapped. Page resets unless set; page 1 stays implicit.
  const href = (set: Record<string, string | number>) => {
    const params = new URLSearchParams();
    const all: Record<string, unknown> = { ...r.filter, page: undefined, ...set };
    for (const [k, v] of Object.entries(all))
      if (v != null && v !== "" && !(k === "page" && v === 1)) params.set(k, String(v));
    const qs = params.toString();
    return qs ? `/admin/users?${qs}` : "/admin/users";
  };
  const first = (r.page - 1) * r.pageSize + 1;
  const last = Math.min(r.page * r.pageSize, r.total);
  return (
    <>
      <form method="get" role="search" className="mt-6 flex flex-wrap gap-2">
        <input type="hidden" name="sort" value={sort} />
        <input type="hidden" name="dir" value={dir} />
        <label>
          <span className="sr-only">Search users</span>
          <input
            name="q"
            defaultValue={r.filter.q ?? ""}
            placeholder="Name, username or email"
            className={`${control} w-64`}
          />
        </label>
        <label>
          <span className="sr-only">Plan</span>
          <select name="plan" defaultValue={r.filter.plan ?? ""} className={control}>
            <option value="">All plans</option>
            {planTiers.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Status</span>
          <select name="status" defaultValue={r.filter.status ?? ""} className={control}>
            <option value="">All statuses</option>
            <option value="active">active</option>
            <option value="unverified">unverified</option>
            <option value="suspended">suspended</option>
          </select>
        </label>
        <label>
          <span className="sr-only">Level</span>
          <select name="level" defaultValue={r.filter.level ?? ""} className={control}>
            <option value="">All levels</option>
            {cefrLevels.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          className="bg-primary text-primary-foreground h-10 rounded-lg px-4 text-sm font-bold"
        >
          Filter
        </button>
      </form>
      <p role="status" className="mt-4 text-sm font-bold">
        {r.total} user{r.total === 1 ? "" : "s"}
        {r.pages > 1 && r.rows.length > 0 ? (
          <span className="text-muted-foreground font-normal">
            {" "}
            · showing {first}–{last}
          </span>
        ) : null}
      </p>
      <div className="bg-card mt-2 overflow-x-auto rounded-2xl border">
        <table className="w-full min-w-[900px] text-left text-sm">
          <caption className="sr-only">Users</caption>
          <thead className="text-muted-foreground">
            <tr>
              {columns.map((c) => {
                const active = sort === c.key;
                const next = active ? (dir === "asc" ? "desc" : "asc") : c.firstDir;
                return (
                  <th
                    key={c.key}
                    scope="col"
                    aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : undefined}
                    className="px-4 py-3 font-normal"
                  >
                    <Link
                      href={href({ sort: c.key, dir: next })}
                      className={`hover:text-foreground inline-flex items-center gap-1 ${active ? "text-foreground font-bold" : ""}`}
                    >
                      {c.label}
                      <span aria-hidden="true" className={active ? "" : "opacity-30"}>
                        {active ? (dir === "asc" ? "▲" : "▼") : "↕"}
                      </span>
                      <span className="sr-only">
                        {`, sort ${next === "asc" ? "ascending" : "descending"}`}
                      </span>
                    </Link>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {r.rows.map((u) => (
              <tr key={u.id} className="border-t">
                <td className="px-4 py-3">
                  <Link href={`/admin/users/${u.id}`} className="font-bold">
                    {u.username ?? u.name}
                  </Link>
                  {u.banned ? (
                    <span className="text-destructive ml-2 text-xs font-bold">suspended</span>
                  ) : !u.emailVerified ? (
                    <span className="text-muted-foreground ml-2 text-xs">unverified</span>
                  ) : null}
                  {u.role === "admin" ? (
                    <span className="bg-tag-type text-tag-type-foreground ml-2 rounded px-1.5 text-[10px] font-bold">
                      ADMIN
                    </span>
                  ) : null}
                </td>
                <td className="px-4 py-3">{u.email}</td>
                <td className="px-4 py-3">{u.level ?? "—"}</td>
                <td className="px-4 py-3 capitalize">{u.tier}</td>
                <td className="px-4 py-3">{u.subStatus.replace("_", " ")}</td>
                <td className="px-4 py-3">{fmt(u.renewsAt)}</td>
                <td className="px-4 py-3">{fmt(u.createdAt)}</td>
                <td className="px-4 py-3">{fmt(u.lastActiveAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {r.pages > 1 || r.page > 1 ? <Pager page={r.page} pages={r.pages} href={href} /> : null}
      <section aria-labelledby="create-title" className="bg-card mt-8 rounded-2xl border p-5">
        <h2 id="create-title" className="text-xl">
          Create a user
        </h2>
        <CreateUserForm />
      </section>
    </>
  );
}

/** Page numbers to show: always first and last, plus two either side of the current page. */
function pageList(page: number, pages: number): (number | "gap")[] {
  const out: (number | "gap")[] = [];
  for (let n = 1; n <= pages; n++) {
    if (n === 1 || n === pages || Math.abs(n - page) <= 2) out.push(n);
    else if (out.at(-1) !== "gap") out.push("gap");
  }
  return out;
}

function Pager({
  page,
  pages,
  href,
}: {
  page: number;
  pages: number;
  href: (set: Record<string, number>) => string;
}) {
  const cell = "inline-flex h-9 min-w-9 items-center justify-center rounded-lg border px-3 text-sm";
  const off = `${cell} text-muted-foreground opacity-50`;
  return (
    <nav aria-label="Users pages" className="mt-4 flex flex-wrap items-center gap-1">
      {page > 1 ? (
        <Link
          href={href({ page: Math.min(page - 1, pages) })}
          rel="prev"
          className={`${cell} bg-card`}
        >
          ← Previous
        </Link>
      ) : (
        <span aria-disabled="true" className={off}>
          ← Previous
        </span>
      )}
      {pageList(page, pages).map((n, i) =>
        n === "gap" ? (
          <span key={`gap-${i}`} aria-hidden="true" className="text-muted-foreground px-1">
            …
          </span>
        ) : n === page ? (
          <span
            key={n}
            aria-current="page"
            className={`${cell} bg-primary text-primary-foreground border-primary font-bold`}
          >
            <span className="sr-only">Page </span>
            {n}
          </span>
        ) : (
          <Link key={n} href={href({ page: n })} className={`${cell} bg-card`}>
            <span className="sr-only">Page </span>
            {n}
          </Link>
        ),
      )}
      {page < pages ? (
        <Link href={href({ page: page + 1 })} rel="next" className={`${cell} bg-card`}>
          Next →
        </Link>
      ) : (
        <span aria-disabled="true" className={off}>
          Next →
        </span>
      )}
    </nav>
  );
}
