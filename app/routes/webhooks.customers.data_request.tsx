import type { ActionFunctionArgs } from "@remix-run/node";
import { authenticate } from "../shopify.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, topic } = await authenticate.webhook(request);

  console.log(`Received ${topic} webhook for ${shop}`);

  // GDPR customers/data_request: Shopify notifies the app that a customer
  // has requested their personal data from the shop, and the app must tell
  // the shop what data it holds for that customer.
  // Booking records hold the customer's name, email and phone for their
  // appointments; the merchant can view them in the app admin. This MVP
  // does not export customer data through this webhook. Acknowledging
  // with a 200 response is all that is required here.
  return new Response();
};
