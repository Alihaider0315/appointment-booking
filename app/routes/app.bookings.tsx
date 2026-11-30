import type { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/node";
import { json } from "@remix-run/node";
import { Form, useLoaderData } from "@remix-run/react";
import {
  Page, Layout, Card, BlockStack, Text, Button, InlineStack, Badge,
} from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const bookings = await prisma.booking.findMany({
    where: { shop: session.shop },
    orderBy: { startsAt: "desc" },
    take: 200,
    include: { service: { select: { name: true, durationMinutes: true } } },
  });
  return json({ bookings });
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const form = await request.formData();
  const id = String(form.get("id") || "");
  const status = String(form.get("status") || "");
  if (!id || !["CONFIRMED", "CANCELLED"].includes(status))
    return json({ ok: false }, { status: 400 });
  await prisma.booking.updateMany({ where: { id, shop: session.shop }, data: { status } });
  return json({ ok: true });
};

export default function BookingsPage() {
  const { bookings } = useLoaderData<typeof loader>();
  return (
    <Page>
      <TitleBar title="Bookings" />
      <Layout>
        <Layout.Section>
          <Card>
            <BlockStack gap="300">
              <Text as="h2" variant="headingMd">Bookings ({bookings.length})</Text>
              {bookings.length === 0 && (
                <Text as="p">No bookings yet. Add the “Book Appointment” theme block to your store, or POST to /apps/book (app proxy) / /api/book.</Text>
              )}
              {bookings.map((b) => (
                <InlineStack key={b.id} align="space-between" blockAlign="center">
                  <BlockStack gap="100">
                    <Text as="p" variant="bodyMd" fontWeight="semibold">
                      {b.service.name} — {b.customerName}
                    </Text>
                    <Text as="p" tone="subdued">
                      {new Date(b.startsAt).toLocaleString()} · {b.service.durationMinutes} min · {b.customerEmail}
                      {b.customerPhone ? ` · ${b.customerPhone}` : ""}
                    </Text>
                  </BlockStack>
                  <InlineStack gap="200">
                    <Badge tone={b.status === "CONFIRMED" ? "success" : "critical"}>{b.status}</Badge>
                    {b.status === "CONFIRMED" ? (
                      <Form method="post"><input type="hidden" name="id" value={b.id} /><input type="hidden" name="status" value="CANCELLED" /><Button submit size="slim" tone="critical">Cancel</Button></Form>
                    ) : (
                      <Form method="post"><input type="hidden" name="id" value={b.id} /><input type="hidden" name="status" value="CONFIRMED" /><Button submit size="slim">Re-confirm</Button></Form>
                    )}
                  </InlineStack>
                </InlineStack>
              ))}
            </BlockStack>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
