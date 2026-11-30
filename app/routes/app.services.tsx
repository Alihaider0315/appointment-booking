import type { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/node";
import { json } from "@remix-run/node";
import { Form, useActionData, useLoaderData } from "@remix-run/react";
import {
  Page, Layout, Card, BlockStack, Text, TextField, Button, InlineStack, Badge, Banner,
} from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import { useState } from "react";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const services = await prisma.service.findMany({
    where: { shop: session.shop },
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { bookings: true } } },
  });
  return json({ services });
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const form = await request.formData();
  const intent = String(form.get("intent") || "create");

  if (intent === "delete") {
    await prisma.service.deleteMany({ where: { id: String(form.get("id")), shop: session.shop } });
    return json({ ok: true, message: "Service deleted." });
  }
  if (intent === "toggle") {
    const svc = await prisma.service.findFirst({ where: { id: String(form.get("id")), shop: session.shop } });
    if (svc) await prisma.service.update({ where: { id: svc.id }, data: { active: !svc.active } });
    return json({ ok: true, message: "Service updated." });
  }
  // create / update
  const name = String(form.get("name") || "").trim();
  const durationMinutes = parseInt(String(form.get("durationMinutes") || "60"), 10);
  const price = String(form.get("price") || "0.00").trim();
  if (!name) return json({ ok: false, message: "Name is required." }, { status: 400 });
  if (Number.isNaN(durationMinutes) || durationMinutes < 5 || durationMinutes > 24 * 60)
    return json({ ok: false, message: "Duration must be 5–1440 minutes." }, { status: 400 });
  const id = String(form.get("id") || "");
  if (id) {
    await prisma.service.updateMany({ where: { id, shop: session.shop }, data: { name, durationMinutes, price } });
    return json({ ok: true, message: "Service saved." });
  }
  await prisma.service.create({ data: { shop: session.shop, name, durationMinutes, price } });
  return json({ ok: true, message: "Service created." });
};

export default function ServicesPage() {
  const { services } = useLoaderData<typeof loader>();
  const result = useActionData<typeof action>();
  const [name, setName] = useState("");
  const [duration, setDuration] = useState("60");
  const [price, setPrice] = useState("");
  return (
    <Page>
      <TitleBar title="Services" />
      <Layout>
        <Layout.Section>
          <BlockStack gap="400">
            {result && (
              <Banner tone={result.ok ? "success" : "critical"}>{result.message}</Banner>
            )}
            <Card>
              <BlockStack gap="300">
                <Text as="h2" variant="headingMd">Add a service (haircut, consultation, check-up…)</Text>
                <Form method="post">
                  <input type="hidden" name="intent" value="create" />
                  <BlockStack gap="300">
                    <TextField label="Name" value={name} onChange={setName} name="name" autoComplete="off" />
                    <TextField label="Duration (minutes)" type="number" value={duration} onChange={setDuration} name="durationMinutes" />
                    <TextField label="Price" value={price} onChange={setPrice} name="price" placeholder="1500.00" />
                    <Button submit variant="primary">Create service</Button>
                  </BlockStack>
                </Form>
              </BlockStack>
            </Card>
            <Card>
              <BlockStack gap="300">
                <Text as="h2" variant="headingMd">Your services ({services.length})</Text>
                {services.length === 0 && <Text as="p">No services yet — create your first one above.</Text>}
                {services.map((s) => (
                  <InlineStack key={s.id} align="space-between" blockAlign="center">
                    <BlockStack gap="100">
                      <Text as="p" variant="bodyMd" fontWeight="semibold">{s.name}</Text>
                      <Text as="p" tone="subdued">{s.durationMinutes} min · {s.price} · {s._count.bookings} booking(s) · ID: {s.id}</Text>
                    </BlockStack>
                    <InlineStack gap="200">
                      <Badge tone={s.active ? "success" : "critical"}>{s.active ? "Active" : "Inactive"}</Badge>
                      <Form method="post"><input type="hidden" name="intent" value="toggle" /><input type="hidden" name="id" value={s.id} /><Button submit size="slim">{s.active ? "Deactivate" : "Activate"}</Button></Form>
                      <Form method="post"><input type="hidden" name="intent" value="delete" /><input type="hidden" name="id" value={s.id} /><Button submit size="slim" tone="critical">Delete</Button></Form>
                    </InlineStack>
                  </InlineStack>
                ))}
              </BlockStack>
            </Card>
          </BlockStack>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
