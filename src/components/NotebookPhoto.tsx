"use client";
import { useRef, useState, useTransition } from "react";
import { Camera, LoaderCircle } from "lucide-react";
import { readNotebook } from "@/app/oqushy/tapsyrmalar/actions";

/** A phone photo is several megabytes; 1600 px on the long side is plenty to read handwriting. */
async function shrink(file: File): Promise<Blob> {
  const img = await createImageBitmap(file).catch(() => null);
  if (!img) return file;
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * k);
  canvas.height = Math.round(img.height * k);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise((ok) => canvas.toBlob((b) => ok(b ?? file), "image/jpeg", 0.85));
}

/** «Дәптерден»: photograph a handwritten answer; the AI's transcript is added to the answer field to check and fix. */
export function NotebookPhoto({ target }: { target: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  const pick = (file: File | undefined) => {
    if (!file) return;
    start(async () => {
      setMsg("");
      const fd = new FormData();
      fd.set("photo", new File([await shrink(file)], "page.jpg", { type: "image/jpeg" }));
      const r = await readNotebook(fd);
      if ("error" in r) return setMsg(r.error);
      const el = document.getElementById(target) as HTMLTextAreaElement | null;
      if (el) {
        el.value = el.value ? `${el.value}\n${r.text}` : r.text;
        el.focus();
      }
      setMsg("Мәтін жауап өрісіне түсті. Тексеріп, қатесін түзет.");
    });
    if (input.current) input.current.value = "";
  };
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <label className={`chip min-h-10 cursor-pointer gap-2 px-3 text-sm ${pending ? "opacity-60" : ""}`}>
        <input ref={input} type="file" accept="image/*" capture="environment" className="sr-only" disabled={pending} onChange={(e) => pick(e.target.files?.[0])} />
        {pending ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Camera className="size-4" aria-hidden="true" />}
        {pending ? "Оқып жатыр…" : "Дәптерден суретке түсір"}
      </label>
      {msg && <span role="status" className="text-sm font-bold">{msg}</span>}
    </span>
  );
}
