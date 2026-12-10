import { createClient } from "@supabase/supabase-js";

export type Bucket = "full" | "assets";
export interface BookStorage {
  put(bucket: Bucket, key: string, bytes: Uint8Array, contentType: string): Promise<void>;
  remove(bucket: Bucket, key: string): Promise<void>;
  preview(key: string, download: boolean): Promise<string>;
}

export function createBookStorage(url: string, secret: string, full: string, assets: string): BookStorage {
  const client = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  const storage = (bucket: Bucket) => client.storage.from(bucket === "full" ? full : assets);
  return {
    async put(bucket, key, bytes, contentType) {
      const { error } = await storage(bucket).upload(key, bytes, { contentType, upsert: false });
      if (error) throw new Error("Storage upload failed");
    },
    async remove(bucket, key) {
      const { error } = await storage(bucket).remove([key]);
      if (error) throw new Error("Storage cleanup failed");
    },
    async preview(key, download) {
      const { data, error } = await storage("assets").createSignedUrl(key, 60, { download });
      if (error || !data) throw new Error("Storage preview failed");
      return data.signedUrl;
    },
  };
}
