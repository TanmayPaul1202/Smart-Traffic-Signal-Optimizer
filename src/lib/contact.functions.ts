import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";

const ContactMessage = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  message: z.string().trim().min(10).max(4000),
  website: z.string().max(300), // Honeypot for basic bot filtering.
});

const recentSubmissions = new Map<string, number>();

export const submitContactMessage = createServerFn({ method: "POST" })
  .validator((input: unknown) => ContactMessage.parse(input))
  .handler(async ({ data }) => {
    // Filled honeypots receive a success response so bots do not learn the filter.
    if (data.website) return { ok: true as const };

    const request = getRequest();
    const clientAddress =
      request.headers.get("cf-connecting-ip") ??
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      crypto.randomUUID();
    const now = Date.now();
    for (const [address, timestamp] of recentSubmissions) {
      if (now - timestamp > 60_000) recentSubmissions.delete(address);
    }
    if (recentSubmissions.size >= 10_000) {
      const oldestAddress = recentSubmissions.keys().next().value;
      if (oldestAddress) recentSubmissions.delete(oldestAddress);
    }
    if (recentSubmissions.has(clientAddress)) {
      return {
        ok: false as const,
        message: "Please wait a minute before sending another message.",
      };
    }

    const webhookValue = process.env["CONTACT_WEBHOOK_URL"];
    const webhookToken = process.env["CONTACT_WEBHOOK_TOKEN"];
    if (!webhookValue || !webhookToken) {
      return {
        ok: false as const,
        message: "Contact submissions are not configured yet. Please try again later.",
      };
    }

    let webhook: URL;
    try {
      webhook = new URL(webhookValue);
      if (webhook.protocol !== "https:" || webhook.username || webhook.password)
        throw new Error("Invalid webhook URL");
    } catch {
      console.error("CONTACT_WEBHOOK_URL must be a valid HTTPS endpoint");
      return { ok: false as const, message: "The contact service is temporarily unavailable." };
    }

    try {
      const response = await fetch(webhook, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${webhookToken}` },
        body: JSON.stringify({ name: data.name, email: data.email, message: data.message }),
        signal: AbortSignal.timeout(8_000),
      });
      if (!response.ok) throw new Error(`Contact provider returned HTTP ${response.status}`);
      recentSubmissions.set(clientAddress, now);
      return { ok: true as const };
    } catch (error) {
      console.error("Contact provider submission failed", error);
      return {
        ok: false as const,
        message: "We couldn't send your message. Please try again later.",
      };
    }
  });
