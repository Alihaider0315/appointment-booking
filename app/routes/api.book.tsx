import type { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/node";
import { json } from "@remix-run/node";
import prisma from "../db.server";

/**
 * Public / app-proxy booking API (MVP).
 *
 * Storefront path (via the app proxy configured in shopify.app.toml):
 *   GET  /apps/book?shop=<shop>.myshopify.com
 *   POST /apps/book   { serviceId, name, email, phone?, startsAt, shop? }
 *
 * Direct path (same handlers): /api/book
 *
 * MVP note: requests arriving through Shopify's app proxy are signed by
 * Shopify; direct calls are unauthenticated, so before App Store launch add
 * app-proxy signature validation (validate `signature` against the app secret)
 * and rate limiting. The shop is resolved from the `shop` query/body field or
 * the app-proxy `shop` parameter Shopify injects.
 */

function resolveShop(request: Request, bodyShop?: string) {
  const url = new URL(request.url);
  return bodyShop || url.searchParams.get("shop") || "";
}

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const shop = resolveShop(request);
  if (!shop) return json({ error: "Missing ?shop=<shop>.myshopify.com" }, { status: 400 });
  const services = await prisma.service.findMany({
    where: { shop, active: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true, durationMinutes: true, price: true },
  });
  return json({ shop, services });
};

export const action = async ({ request }: ActionFunctionArgs) => {
  let body: Record<string, unknown> = {};
  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  } else {
    const form = await request.formData();
    form.forEach((v, k) => (body[k] = v));
  }

  const shop = resolveShop(request, body.shop ? String(body.shop) : undefined);
  const serviceId = String(body.serviceId || "");
  const name = String(body.name || "").trim();
  const email = String(body.email || "").trim();
  const phone = body.phone ? String(body.phone).trim() : null;
  const startsAt = new Date(String(body.startsAt || ""));

  if (!shop) return json({ error: "Missing shop" }, { status: 400 });
  if (!serviceId || !name || !email || Number.isNaN(startsAt.getTime()))
    return json({ error: "serviceId, name, email and a valid startsAt (ISO 8601) are required" }, { status: 400 });
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
    return json({ error: "Invalid email" }, { status: 400 });
  if (startsAt.getTime() < Date.now())
    return json({ error: "startsAt must be in the future" }, { status: 400 });

  const service = await prisma.service.findFirst({ where: { id: serviceId, shop, active: true } });
  if (!service) return json({ error: "Service not found or inactive" }, { status: 404 });

  // Slot conflict: an existing CONFIRMED booking for the same service whose
  // [startsAt, startsAt + duration) overlaps the requested slot.
  const endsAt = new Date(startsAt.getTime() + service.durationMinutes * 60_000);
  const candidates = await prisma.booking.findMany({
    where: { serviceId, shop, status: "CONFIRMED" },
    include: { service: { select: { durationMinutes: true } } },
  });
  const conflict = candidates.some((b) => {
    const bStart = b.startsAt.getTime();
    const bEnd = bStart + b.service.durationMinutes * 60_000;
    return startsAt.getTime() < bEnd && bStart < endsAt.getTime();
  });
  if (conflict) return json({ error: "That time slot is already booked" }, { status: 409 });

  const booking = await prisma.booking.create({
    data: { shop, serviceId, customerName: name, customerEmail: email, customerPhone: phone, startsAt },
  });
  return json(
    { ok: true, booking: { id: booking.id, serviceId: booking.serviceId, startsAt: booking.startsAt, status: booking.status } },
    { status: 201 },
  );
};
