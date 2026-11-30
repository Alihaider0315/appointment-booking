import type { ActionFunctionArgs } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import db from "../db.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, topic, payload } = await authenticate.webhook(request);

  console.log(`Received ${topic} webhook for ${shop}`);

  // GDPR customers/redact: Shopify asks the app to erase the personal
  // data it holds for a customer. Bookings store the customer's name,
  // email and phone, so delete this shop's bookings made with the email
  // address named in the redact payload.
  const customerEmail = (
    payload as { customer?: { email?: string } } | undefined
  )?.customer?.email;

  if (customerEmail) {
    await db.booking.deleteMany({ where: { shop, customerEmail } });
  }

  return new Response();
};
