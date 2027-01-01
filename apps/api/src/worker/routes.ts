// Stubs: they only describe what arrived. Nothing here calls an LLM or sends a
// message, and the webhook payload is not stored, so there is no order or cart
// data to act on yet.
export interface Trace {
  summary: string;
  reason: string;
}

const cartAbandoned: Trace = {
  summary: 'Abandoned cart received',
  reason: 'Cart recovery is not built yet. No message was sent.',
};

const orderPaid: Trace = {
  summary: 'Paid order received',
  reason: 'Order handling is not built yet. No message was sent.',
};

// `orders/paid` is Shopify's own name for order.paid. Neither platform has a
// native abandoned-cart topic, so that one has to be sent under this name.
const routes = new Map<string, Trace>([
  ['cart.abandoned', cartAbandoned],
  ['order.paid', orderPaid],
  ['orders/paid', orderPaid],
]);

export const traceFor = (topic: string): Trace | undefined => routes.get(topic);
