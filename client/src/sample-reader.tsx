import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy, type RenderTask } from "pdfjs-dist/legacy/build/pdf.mjs";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = workerUrl;

export default function SampleReader({ url }: { url: string }) {
  const { t } = useTranslation();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [document, setDocument] = useState<PDFDocumentProxy>();
  const [page, setPage] = useState(1);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    const task = getDocument({ url, enableXfa: false, disableRange: true, disableStream: true });
    void task.promise.then((loaded) => { if (active) setDocument(loaded); })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; void task.destroy().catch(() => undefined); };
  }, [url, attempt]);

  useEffect(() => {
    if (!document) return;
    let active = true;
    let render: RenderTask | undefined;
    async function draw(pdf: PDFDocumentProxy) {
      const requested = await pdf.getPage(page);
      const element = canvas.current;
      if (!active || !element) return;
      const natural = requested.getViewport({ scale: 1 });
      const viewport = requested.getViewport({ scale: Math.min(1.6, 1_100 / Math.max(natural.width, natural.height)) });
      element.width = Math.max(1, Math.ceil(viewport.width));
      element.height = Math.max(1, Math.ceil(viewport.height));
      render = requested.render({ canvas: element, viewport });
      await render.promise;
      if (active) setReady(true);
    }
    void draw(document).catch(() => { if (active) setError(true); });
    return () => { active = false; render?.cancel(); };
  }, [document, page]);

  function retry() {
    setDocument(undefined); setPage(1); setError(false); setReady(false);
    setAttempt((count) => count + 1);
  }
  function changePage(next: number) { setReady(false); setPage(next); }
  return (
    <div>
      {error ? <div role="alert">{t("sampleError")} <button type="button" className="underline" onClick={retry}>{t("retry")}</button></div>
        : !ready && <p role="status">{t("loading")}</p>}
      <canvas ref={canvas} role="img" aria-label={t("pageImage", { page })} hidden={!ready || error} className="mx-auto h-auto max-w-full border border-stone-300" />
      {document && !error && <div className="mt-4 flex justify-center gap-4">
        <button type="button" disabled={page === 1} onClick={() => changePage(page - 1)} className="underline disabled:opacity-40">{t("previous")}</button>
        <span aria-live="polite">{t("readerPage", { page, total: document.numPages })}</span>
        <button type="button" disabled={page === document.numPages} onClick={() => changePage(page + 1)} className="underline disabled:opacity-40">{t("next")}</button>
      </div>}
    </div>
  );
}
