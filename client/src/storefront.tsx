import { lazy, Suspense, useEffect, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, Route, Routes, useParams, useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";

const Reader = lazy(() => import("./sample-reader"));
const prefix = "/api/v1/storefront";
type StoreInfo = { name: string; authorName?: string; authorBioEn?: string; authorBioSw?: string; whatsapp?: string };
type Category = { id: string; slug: string; name: string };
type Book = { id: string; title: string; description: string; priceTzs: string; hasCover: boolean; categories: Category[] };
type BookDetails = Book & { samplePages: number };
type Envelope<T> = { data: T; meta?: { page: number; hasNext: boolean } };

class StoreError extends Error {
  constructor(readonly status: number) { super("Storefront request failed"); }
}
async function read<T>(path: string, signal: AbortSignal): Promise<Envelope<T>> {
  const response = await fetch(prefix + path, { signal });
  if (!response.ok) throw new StoreError(response.status);
  return response.json();
}
function useStore() {
  return useQuery({ queryKey: ["storefront", "info"], queryFn: ({ signal }) => read<StoreInfo>("/", signal), retry: false });
}
function asset(id: string, kind: "cover" | "sample") {
  return `${prefix}/books/${encodeURIComponent(id)}/assets/${kind}`;
}

export function StorefrontBrand() {
  const { t, i18n } = useTranslation();
  const store = useStore();
  const lang = i18n.resolvedLanguage ?? "en";
  const name = store.data?.data.name ?? "Kurasa";
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = name;
  }, [lang, name]);
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-300 pb-4">
      <Link className="font-serif text-3xl font-semibold" to="/">{name}</Link>
      <label className="flex items-center gap-2 text-sm">
        {t("language")}
        <select value={lang} className="rounded border border-stone-400 bg-transparent px-2 py-1" onChange={(event) => {
          const value = event.target.value;
          void i18n.changeLanguage(value);
          try { localStorage.setItem("kurasa-language", value); } catch { /* preference is optional */ }
        }}>
          <option value="en">English</option><option value="sw">Kiswahili</option>
        </select>
      </label>
    </header>
  );
}
function LoadError({ retry }: { retry: () => void }) {
  const { t } = useTranslation();
  return <div role="alert"><p>{t("loadError")}</p><button className="underline" onClick={retry}>{t("retry")}</button></div>;
}
function Cover({ book, eager = false }: { book: Book; eager?: boolean }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="flex aspect-[2/3] items-center justify-center overflow-hidden rounded-sm bg-[#eee1cb]">
      {book.hasCover && !failed
        ? <img alt="" className="h-full w-full object-contain" src={asset(book.id, "cover")} loading={eager ? "eager" : "lazy"} decoding="async" onError={() => setFailed(true)} />
        : <span aria-hidden="true" className="line-clamp-4 px-3 text-center font-serif text-lg text-stone-700">{book.title}</span>}
    </div>
  );
}
function Price({ book }: { book: Book }) {
  const { t, i18n } = useTranslation();
  const price = BigInt(book.priceTzs);
  return <span>{price === 0n ? t("free") : `${new Intl.NumberFormat(i18n.resolvedLanguage === "sw" ? "sw-TZ" : "en-TZ").format(price)} TZS`}</span>;
}
function BookList({ rows }: { rows: Book[] }) {
  return <ul className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">{rows.map((book) => (
    <li key={book.id}>
      <Link className="block focus-visible:outline-2" to={`/books/${book.id}`}>
        <Cover book={book} />
        <h2 className="mt-3 font-serif text-lg font-semibold leading-snug">{book.title}</h2>
        <p className="mt-1 text-sm text-stone-700"><Price book={book} /></p>
      </Link>
    </li>
  ))}</ul>;
}
function Home() {
  const { t, i18n } = useTranslation();
  const info = useStore();
  const books = useQuery({ queryKey: ["storefront", "featured"], queryFn: ({ signal }) => read<Book[]>("/books", signal), retry: false });
  const author = info.data?.data;
  const biography = i18n.resolvedLanguage === "sw" ? author?.authorBioSw ?? author?.authorBioEn : author?.authorBioEn ?? author?.authorBioSw;
  return (
    <>
      <section className="mb-8 border-b border-stone-300 pb-8 pt-4">
        <h1 className="max-w-2xl font-serif text-4xl font-semibold leading-tight sm:text-6xl">{t("title")}</h1>
        <p className="mt-3 text-stone-700">{t("intro")}</p>
        <Link className="mt-5 inline-block rounded-sm bg-[#304334] px-4 py-2 text-white" to="/catalogue">{t("browse")}</Link>
      </section>
      {books.isPending && <p role="status">{t("loading")}</p>}
      {books.isError && <LoadError retry={() => void books.refetch()} />}
      {books.data && (books.data.data.length ? <BookList rows={books.data.data.slice(0, 8)} /> : <p>{t("emptyStore")}</p>)}
      {author && (author.authorName || biography || author.whatsapp) && <section className="mt-10 border-t border-stone-300 pt-6">
        {(author.authorName || biography) && <h2 className="font-serif text-2xl">{t("author")}</h2>}
        {author.authorName && <p className="mt-2 font-semibold">{author.authorName}</p>}
        {biography && <p className="mt-2 max-w-2xl whitespace-pre-line">{biography}</p>}
        {author.whatsapp && <a className="mt-4 inline-block underline" href={`https://wa.me/${author.whatsapp}`} rel="noreferrer" target="_blank">{t("contact")}</a>}
      </section>}
    </>
  );
}
function Catalogue() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const q = (params.get("q") ?? "").slice(0, 100);
  const category = params.get("category") ?? "";
  const value = Number(params.get("page") ?? 1);
  const page = Number.isInteger(value) && value >= 1 && value <= 1000 ? value : 1;
  const query = new URLSearchParams({ page: String(page), ...(q ? { q } : {}), ...(category ? { category } : {}) });
  const results = useQuery({
    queryKey: ["storefront", "books", q, category, page],
    queryFn: ({ signal }) => read<Book[]>(`/books?${query}`, signal), retry: false,
  });
  const tags = useQuery({
    queryKey: ["storefront", "categories"], queryFn: ({ signal }) => read<Category[]>("/categories", signal), retry: false,
  });
  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const next = new URLSearchParams();
    const term = String(values.get("q") ?? "").trim();
    const selected = String(values.get("category") ?? "");
    if (term) next.set("q", term);
    if (selected) next.set("category", selected);
    setParams(next);
  }
  function goToPage(number: number) {
    const next = new URLSearchParams(query);
    next.set("page", String(number));
    setParams(next);
  }
  return (
    <>
      <h1 className="font-serif text-4xl font-semibold">{t("catalogue")}</h1>
      <form key={`${q}:${category}`} className="my-6 flex flex-wrap items-end gap-3" onSubmit={search}>
        <label className="flex flex-1 flex-col gap-1">{t("search")}
          <input name="q" type="search" maxLength={100} defaultValue={q} className="min-w-36 rounded border border-stone-500 bg-white px-2 py-2" />
        </label>
        <label className="flex flex-col gap-1">{t("category")}
          <select name="category" key={String(tags.isSuccess)} defaultValue={category} className="rounded border border-stone-500 bg-white px-2 py-2">
            <option value="">{t("all")}</option>
            {tags.data?.data.map((tag) => <option key={tag.id} value={tag.slug}>{tag.name}</option>)}
          </select>
        </label>
        <button className="rounded-sm bg-[#304334] px-4 py-2 text-white">{t("searchButton")}</button>
      </form>
      {tags.isError && <LoadError retry={() => void tags.refetch()} />}
      {results.isPending && <p role="status">{t("loading")}</p>}
      {results.isError && <LoadError retry={() => void results.refetch()} />}
      {results.data && (results.data.data.length ? <BookList rows={results.data.data} /> : <p>{t("empty")}</p>)}
      {results.data && (page > 1 || results.data.meta?.hasNext) && <div className="my-7 flex gap-4">
        <button disabled={page <= 1} className="underline disabled:opacity-40" onClick={() => goToPage(page - 1)}>{t("previous")}</button>
        <span>{t("page", { page })}</span>
        <button disabled={page >= 1000 || !results.data.meta?.hasNext} className="underline disabled:opacity-40" onClick={() => goToPage(page + 1)}>{t("next")}</button>
      </div>}
    </>
  );
}
function Detail() {
  const { t } = useTranslation();
  const { id = "" } = useParams();
  const [sampleId, setSampleId] = useState("");
  const result = useQuery({ queryKey: ["storefront", "book", id], queryFn: ({ signal }) => read<BookDetails>(`/books/${encodeURIComponent(id)}`, signal), retry: false });
  if (result.isPending) return <p role="status">{t("loading")}</p>;
  if (result.isError) return result.error instanceof StoreError && result.error.status === 404
    ? <p>{t("missing")} <Link className="underline" to="/catalogue">{t("back")}</Link></p>
    : <LoadError retry={() => void result.refetch()} />;
  const book = result.data.data;
  const url = new URL(window.location.href);
  url.hash = `/books/${book.id}`;
  return (
    <>
      <Link className="underline" to="/catalogue">{t("back")}</Link>
      <article className="mt-5 grid items-start gap-6 sm:grid-cols-[minmax(9rem,15rem)_1fr]">
        <div className="max-w-44 sm:max-w-none"><Cover key={book.id} book={book} eager /></div>
        <div>
          <h1 className="font-serif text-4xl font-semibold">{book.title}</h1>
          <p className="mt-3"><Price book={book} /></p>
          <p className="my-4 whitespace-pre-line leading-relaxed">{book.description}</p>
          <ul className="flex flex-wrap gap-3 text-sm">
            {book.categories.map((item) => <li key={item.id}><Link className="underline" to={`/catalogue?category=${encodeURIComponent(item.slug)}`}>{item.name}</Link></li>)}
          </ul>
          <div className="mt-5 flex flex-wrap items-center gap-4">
            {book.samplePages > 0 && sampleId !== id && <button type="button" className="rounded-sm bg-[#304334] px-4 py-2 text-white" onClick={() => setSampleId(id)}>{t("read")}</button>}
            <a className="underline" href={`https://wa.me/?text=${encodeURIComponent(`${book.title} — ${url.href}`)}`} target="_blank" rel="noreferrer">{t("share")}</a>
          </div>
        </div>
      </article>
      {book.samplePages > 0 && sampleId === id && <section className="mt-8 border-t border-stone-300 pt-6">
        <h2 className="mb-4 font-serif text-2xl">{t("sample")}</h2>
        <Suspense fallback={<p role="status">{t("loading")}</p>}><Reader key={id} url={asset(id, "sample")} /></Suspense>
      </section>}
    </>
  );
}

export function StorefrontRoutes() {
  return <Routes>
    <Route path="/" element={<Home />} />
    <Route path="/catalogue" element={<Catalogue />} />
    <Route path="/books/:id" element={<Detail />} />
    <Route path="*" element={null} />
  </Routes>;
}
