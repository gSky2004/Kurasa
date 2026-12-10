import { PDFDocument, PDFName } from "pdf-lib";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { hashPassword, newToken } from "../src/auth/identity.js";
import { createAuthRouter } from "../src/auth/routes.js";
import { createAccount, createAuthService } from "../src/auth/service.js";
import { createBookRouter } from "../src/books/routes.js";
import type { BookStorage } from "../src/books/storage.js";
import { createDatabase } from "../src/db/index.js";

const origin = "http://127.0.0.1:5173";
const password = "catalogue fixture password";
const root = "/api/v1/seller";

describe.skipIf(!process.env.DATABASE_URL)("seller catalogue integration", () => {
  let database: ReturnType<typeof createDatabase>;
  let app: ReturnType<typeof createApp>;
  const objects = new Map<string, Uint8Array>();
  const storage: BookStorage = {
    async put(bucket, key, bytes) { objects.set(`${bucket}/${key}`, bytes); },
    async remove(bucket, key) { objects.delete(`${bucket}/${key}`); },
    async preview(key) {
      if (!objects.has(`assets/${key}`)) throw new Error("Missing preview asset");
      return `https://storage.example/${key}`;
    },
  };

  beforeAll(async () => {
    database = createDatabase(process.env.DATABASE_URL!);
    const policy = { origins: [origin], secure: false };
    const service = createAuthService(database.db, await hashPassword(newToken()));
    await createAccount(database.db, { name: "Catalogue seller", phone: "+255754123455", password }, "SERVER");
    await createAccount(database.db, { name: "Catalogue reader", phone: "+255754123456", password }, "CLIENT");
    app = createApp(database.check, undefined, createAuthRouter(service, policy), createBookRouter(database.db, service, policy, storage));
  });
  afterAll(async () => { await database?.close(); });

  it("protects catalogue operations and publishes only complete books", async () => {
    const seller = request.agent(app);
    const client = request.agent(app);
    await request(app).get(root + "/books").expect(401);
    await client.post("/api/v1/auth/login").set("Origin", origin).send({ phone: "+255754123456", password }).expect(200);
    await client.get(root + "/books").expect(403);
    await client.post(root + "/categories").set("Origin", origin).send({ name: "Forbidden", slug: "forbidden" }).expect(403);
    await seller.post("/api/v1/auth/login").set("Origin", origin).send({ phone: "+255754123455", password }).expect(200);
    await seller.post(root + "/categories").set("Origin", "https://other.example").send({}).expect(403);
    const category = await seller.post(root + "/categories").set("Origin", origin).send({ name: "Fiction", slug: "fiction" }).expect(201);
    const cid = category.body.data.id;
    await seller.put(root + "/categories/" + cid).set("Origin", origin).send({ name: "Stories", slug: "stories" }).expect(200);
    const newBook = { title: "The coast", description: "A short story.", priceTzs: "0", categoryIds: [cid] };
    await seller.post(root + "/books").set("Origin", origin).send({ ...newBook, priceTzs: "9223372036854775808" }).expect(400);
    const created = await seller.post(root + "/books").set("Origin", origin).send(newBook).expect(201);
    const book = root + "/books/" + created.body.data.id;
    expect(created.body.data.priceTzs).toBe("0");
    await seller.put(book).set("Origin", origin).send({ ...newBook, priceTzs: "9007199254740993" }).expect(200);
    await seller.post(book + "/status").set("Origin", origin).send({ status: "PUBLISHED" }).expect(409);
    await seller.put(book + "/cover").set("Origin", origin).set("Content-Type", "image/jpeg").send(Buffer.from("not jpeg")).expect(422);
    await seller.put(book + "/cover").set("Origin", origin).set("Content-Type", "image/jpeg").send(Buffer.from([255, 216, 255, 255, 217])).expect(204);
    await seller.post(book + "/versions").set("Origin", origin).set("Content-Type", "text/plain").send("not a PDF").expect(415);
    const pdf = await PDFDocument.create();
    const firstPage = pdf.addPage();
    firstPage.node.set(PDFName.of("Annots"), pdf.context.obj([]));
    pdf.addPage();
    const bytes = Buffer.from(await pdf.save());
    await seller.post(book + "/versions?samplePages=2").set("Origin", origin).set("Content-Type", "application/pdf").send(bytes).expect(422);
    const upload = () => seller.post(book + "/versions?samplePages=1").set("Origin", origin).set("Content-Type", "application/pdf").send(bytes);
    const editions = await Promise.all([upload().expect(201), upload().expect(201)]);
    expect(editions.map((result) => result.body.data.edition).sort()).toEqual([1, 2]);
    expect(editions[0].body.data.pdfKey).toBeUndefined();
    const sample = [...objects.entries()].find(([key]) => key.startsWith("assets/samples/"));
    expect(sample).toBeDefined();
    const preview = await PDFDocument.load(sample![1]);
    expect(preview.getPageCount()).toBe(1);
    expect(preview.getPage(0).node.has(PDFName.of("Annots"))).toBe(false);
    expect([...objects.keys()].filter((key) => key.startsWith("full/books/"))).toHaveLength(2);
    const samplePath = book + "/versions/" + editions[0].body.data.id + "/sample";
    await request(app).get(samplePath).expect(401);
    await seller.get(samplePath).expect(200);
    await seller.get(book + "/cover").expect(200);
    await seller.post(book + "/status").set("Origin", origin).send({ status: "PUBLISHED" }).expect(200);
    const listed = await seller.get(root + "/books").expect(200);
    expect(listed.body.data.find((item: { id: string }) => item.id === created.body.data.id)).toMatchObject({ status: "PUBLISHED", priceTzs: "9007199254740993", categoryIds: [cid] });
    await seller.post(book + "/status").set("Origin", origin).send({ status: "DRAFT" }).expect(200);
    await seller.delete(root + "/categories/" + cid).set("Origin", origin).expect(204);
    await seller.post(book + "/status").set("Origin", origin).send({ status: "ARCHIVED" }).expect(200);
    await seller.post(book + "/status").set("Origin", origin).send({ status: "PUBLISHED" }).expect(409);
  }, 30_000);
});
