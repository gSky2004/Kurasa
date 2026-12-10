import { createClient } from "@supabase/supabase-js";
import { BookError } from "./files.js";

export type Bucket = "full" | "assets";
export interface BookStorage {
  put(bucket: Bucket, key: string, bytes: Uint8Array, contentType: string): Promise<void>;
  remove(bucket: Bucket, key: string): Promise<void>;
  preview(key: string, download: boolean): Promise<string>;
}

export function createBookStorage(url: string, secret: string, full: string, assets: string): BookStorage & { readAsset(key: string): Promise<Uint8Array> } {
  const client = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  const name = (bucket: Bucket) => bucket === "full" ? full : assets;
  const storage = (bucket: Bucket) => client.storage.from(name(bucket));
  async function requirePrivate(bucket: Bucket) {
    const { data, error } = await client.storage.getBucket(name(bucket));
    if (error || data?.public !== false) {
      throw new BookError(503, "STORAGE_UNAVAILABLE", "Configure the book storage bucket as private.");
    }
  }
  return {
    async put(bucket, key, bytes, contentType) {
      await requirePrivate(bucket);
      const { error } = await storage(bucket).upload(key, bytes, { contentType, upsert: false });
      if (error) throw new Error("Storage upload failed");
    },
    async remove(bucket, key) {
      const { error } = await storage(bucket).remove([key]);
      if (error) throw new Error("Storage cleanup failed");
    },
    async readAsset(key) {
      await requirePrivate("assets");
      const { data, error } = await storage("assets").download(key);
      if (error || !data) throw new BookError(503, "ASSET_UNAVAILABLE", "Book asset is unavailable.");
      return new Uint8Array(await data.arrayBuffer());
    },
    async preview(key, download) {
      await requirePrivate("assets");
      const { data, error } = await storage("assets").createSignedUrl(key, 60, { download });
      if (error || !data) throw new Error("Storage preview failed");
      return data.signedUrl;
    },
  };
}
