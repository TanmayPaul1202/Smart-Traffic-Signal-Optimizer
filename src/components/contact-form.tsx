import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { submitContactMessage } from "@/lib/contact.functions";

export function ContactForm() {
  const submit = useServerFn(submitContactMessage);
  const [status, setStatus] = useState("");
  const [sending, setSending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setSending(true);
    setStatus("");
    try {
      const result = await submit({
        data: {
          name: String(fields.get("name") ?? ""),
          email: String(fields.get("email") ?? ""),
          message: String(fields.get("message") ?? ""),
          website: String(fields.get("website") ?? ""),
        },
      });
      setStatus(result.ok ? "Thanks — your message was sent." : result.message);
      if (result.ok) form.reset();
    } catch {
      setStatus("Please check your name, email, and message, then try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid w-full max-w-xl gap-3" aria-label="Contact form">
      <label className="grid gap-1 text-sm font-medium">
        Name
        <input
          name="name"
          autoComplete="name"
          required
          minLength={2}
          maxLength={100}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
        />
      </label>
      <label className="grid gap-1 text-sm font-medium">
        Email
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={254}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
        />
      </label>
      <label className="grid gap-1 text-sm font-medium">
        Message
        <textarea
          name="message"
          required
          minLength={10}
          maxLength={4000}
          rows={4}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
        />
      </label>
      <label className="absolute -left-[10000px] h-px w-px overflow-hidden" aria-hidden="true">
        Leave this field empty
        <input name="website" tabIndex={-1} autoComplete="off" />
      </label>
      <button
        type="submit"
        disabled={sending}
        className="w-fit rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
      >
        {sending ? "Sending…" : "Send message"}
      </button>
      <p role="status" aria-live="polite" className="min-h-5 text-sm text-slate-700">
        {status}
      </p>
    </form>
  );
}
