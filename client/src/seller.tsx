import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

type Category = { id: string; name: string; slug: string };
type Version = { id: string; edition: number; pageCount: number; samplePages: number; fileBytes: number };
type Book = {
  id: string; title: string; description: string; priceTzs: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED"; hasCover: boolean; categoryIds: string[]; versions: Version[];
};
const prefix = "/api/v1/seller";
const field = "mt-1 block w-full rounded border border-stone-500 bg-white p-2";
const button = "rounded border border-stone-500 px-3 py-2 disabled:opacity-50";
async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(prefix + path, init);
  if (response.status === 204) return undefined as T;
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error?.message ?? "Request failed");
  return payload.data as T;
}
const json = (method: string, body: object): RequestInit => ({
  method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
});

export function SellerCatalogue() {
  const cache = useQueryClient();
  const books = useQuery({ queryKey: ["seller", "books"], queryFn: () => api<Book[]>("/books"), retry: false });
  const categories = useQuery({ queryKey: ["seller", "categories"], queryFn: () => api<Category[]>("/categories"), retry: false, enabled: books.isSuccess });
  const [editing, setEditing] = useState<Book>();
  const [category, setCategory] = useState<Category>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<{ url: string; kind: string }>();

  async function run(action: () => Promise<unknown>, message: string) {
    if (busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await action();
      await cache.invalidateQueries({ queryKey: ["seller"] });
      setNotice(message);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Request failed");
    } finally { setBusy(false); }
  }

  function saveBook(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void run(async () => {
      await api(editing ? `/books/${editing.id}` : "/books", json(editing ? "PUT" : "POST", {
        title: data.get("title"), description: data.get("description"), priceTzs: data.get("price"),
        categoryIds: data.getAll("categories"),
      }));
      setEditing(undefined);
      event.target instanceof HTMLFormElement && event.target.reset();
    }, editing ? "Book saved." : "Book created.");
  }

  function saveCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    void run(async () => {
      await api(category ? `/categories/${category.id}` : "/categories", json(category ? "PUT" : "POST", {
        name: data.get("name"), slug: data.get("slug"),
      }));
      setCategory(undefined);
      form.reset();
    }, "Category saved.");
  }

  function upload(event: FormEvent<HTMLFormElement>, book: Book, cover: boolean) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const file = data.get("file");
    if (!(file instanceof File) || !file.size) { setError("Choose a file."); return; }
    const path = cover ? "cover" : `versions?samplePages=${encodeURIComponent(String(data.get("samplePages")))}`;
    void run(async () => {
      await api(`/books/${book.id}/${path}`, {
        method: cover ? "PUT" : "POST", headers: { "Content-Type": cover ? "image/jpeg" : "application/pdf" }, body: file,
      });
      form.reset();
    }, cover ? "Cover uploaded." : "Edition uploaded.");
  }

  if (books.isPending) return <p role="status">Loading catalogue…</p>;
  if (books.isError) return <p role="alert">{books.error.message}</p>;
  return (
    <section className="mt-8 space-y-6">
      <h2 className="text-2xl font-semibold">Manage books</h2>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
      {categories.isError && <p role="alert">{categories.error.message}</p>}
      {preview && <p><a className="underline" href={preview.url} target="_blank" rel="noreferrer">Open {preview.kind} (link valid for one minute)</a></p>}
      <form key={editing?.id ?? "new"} onSubmit={saveBook} className="grid gap-3 border-t border-stone-300 pt-4">
        <h3 className="font-semibold">{editing ? "Edit book" : "Add a book"}</h3>
        <label>Title<input name="title" className={field} required maxLength={180} defaultValue={editing?.title} /></label>
        <label>Description<textarea name="description" className={field} required maxLength={8000} defaultValue={editing?.description} /></label>
        <label>Price (TZS)<input name="price" className={field} inputMode="numeric" pattern="0|[1-9][0-9]{0,18}" required defaultValue={editing?.priceTzs ?? "0"} /></label>
        <fieldset><legend>Categories</legend>{categories.data?.map((item) => (
          <label key={item.id} className="mr-4 inline-block"><input type="checkbox" name="categories" value={item.id} defaultChecked={editing?.categoryIds.includes(item.id)} /> {item.name}</label>
        ))}</fieldset>
        <div className="flex gap-2"><button className={button} disabled={busy || !categories.isSuccess}>{editing ? "Save book" : "Create book"}</button>
          {editing && <button className={button} type="button" onClick={() => setEditing(undefined)}>Cancel edit</button>}</div>
      </form>
      {books.data.length === 0 && <p>No books yet.</p>}
      {books.data.map((book) => (
        <article key={book.id} className="space-y-3 border-t border-stone-300 pt-4">
          <h3 className="text-lg font-semibold">{book.title}</h3>
          <p>{book.priceTzs} TZS · {book.status}</p>
          {book.status !== "ARCHIVED" && <>
            <div className="flex flex-wrap gap-2">
              <button className={button} disabled={busy} onClick={() => setEditing(book)}>Edit</button>
              <button className={button} disabled={busy || (!book.hasCover || !book.versions.length)} onClick={() => void run(
                () => api(`/books/${book.id}/status`, json("POST", { status: book.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED" })),
                book.status === "PUBLISHED" ? "Book unpublished." : "Book published.",
              )}>{book.status === "PUBLISHED" ? "Unpublish" : "Publish"}</button>
              <button className={button} disabled={busy} onClick={() => {
                if (window.confirm(`Archive ${book.title}? Archived books cannot be edited or republished.`)) {
                  void run(() => api(`/books/${book.id}/status`, json("POST", { status: "ARCHIVED" })), "Book archived.");
                }
              }}>Archive</button>
            </div>
            <form onSubmit={(event) => upload(event, book, true)} className="space-y-2">
              <label>JPEG cover (up to 1 MiB)<input className={field} type="file" name="file" accept="image/jpeg" required /></label>
              <button className={button} disabled={busy}>Upload cover</button>
            </form>
            <form onSubmit={(event) => upload(event, book, false)} className="space-y-2">
              <label>Edition PDF (up to 6 MiB)<input className={field} type="file" name="file" accept="application/pdf" required /></label>
              <label>Sample pages from the start<input className={field} name="samplePages" type="number" min="0" max="20" defaultValue="0" required /></label>
              <button className={button} disabled={busy}>Upload edition</button>
            </form>
          </>}
          {book.hasCover && <button className={button} disabled={busy} onClick={() => void run(async () => {
            const { url } = await api<{ url: string }>(`/books/${book.id}/cover`);
            setPreview({ url, kind: "cover" });
          }, "Cover link ready.")}>Get cover link</button>}
          <ul>{book.versions.map((version) => <li key={version.id} className="my-2">
            Edition {version.edition} · {version.pageCount} pages · {Math.ceil(version.fileBytes / 1024)} KiB
            {version.samplePages > 0 && <button className={`${button} ml-2`} disabled={busy} onClick={() => void run(async () => {
              const { url } = await api<{ url: string }>(`/books/${book.id}/versions/${version.id}/sample`);
              setPreview({ url, kind: "sample" });
            }, "Sample link ready.")}>Get sample link</button>}
          </li>)}</ul>
        </article>
      ))}
      <form key={category?.id ?? "category-new"} onSubmit={saveCategory} className="grid gap-3 border-t border-stone-300 pt-4">
        <h3 className="font-semibold">{category ? "Edit category" : "Add a category"}</h3>
        <label>Category name<input name="name" className={field} required maxLength={80} defaultValue={category?.name} /></label>
        <label>URL slug<input name="slug" className={field} required maxLength={80} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" defaultValue={category?.slug} /></label>
        <div className="flex gap-2"><button className={button} disabled={busy}>Save category</button>
          {category && <button type="button" className={button} onClick={() => setCategory(undefined)}>Cancel edit</button>}</div>
      </form>
      <ul>{categories.data?.map((item) => (
        <li key={item.id} className="my-2 flex flex-wrap items-center gap-2">
          <span>{item.name}</span>
          <button className={button} disabled={busy} onClick={() => setCategory(item)}>Edit category</button>
          <button className={button} disabled={busy} onClick={() => {
            if (window.confirm(`Remove the category ${item.name} from the catalogue?`)) {
              void run(() => api(`/categories/${item.id}`, { method: "DELETE" }), "Category removed.");
            }
          }}>Remove category</button>
        </li>
      ))}</ul>
    </section>
  );
}
