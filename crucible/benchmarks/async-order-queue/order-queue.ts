/**
 * Async Order, Payment & Fulfillment Queue Service.
 *
 * In-memory reference implementation used as a standalone runnable module.
 * All currency values are integer minor units (cents).
 */

export type OrderStatus =
  | "pending"
  | "paid"
  | "shipped"
  | "cancelled"
  | "refunded"
  | "disputed"
  | "failed";

export interface CustomerAccount {
  id: string;
  displayName: string;
  tier: "standard" | "pro" | "enterprise";
  creditCents: number;
}

export interface OrderItem {
  skuId: string;
  productTitle: string;
  quantity: number;
  unitPriceCents: number;
}

export interface Order {
  id: string;
  customerId: string;
  customerName: string;
  shippingRegionLabel: string;
  items: OrderItem[];
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  status: OrderStatus;
  isCharging: boolean;
  cancelled: boolean;
  refunded: boolean;
  attemptSeq: number;
  paidAt: number | null;
  shippedAt: number | null;
  trackingCode: string | null;
  failureReason: string | null;
}

export interface WarehouseRoute {
  id: string;
  label: string;
  active: boolean;
}

export interface RiskCheckResult {
  allowed: boolean;
  reason?: string;
}

export interface PaymentGateway {
  checkRisk(orderId: string, totalCents: number): Promise<RiskCheckResult>;
  charge(orderId: string, attemptSeq: number, amountCents: number): Promise<{ txId: string }>;
  refund(orderId: string, amountCents: number): Promise<{ refundId: string }>;
}

export interface WarehouseClient {
  createLabel(warehouseId: string, orderId: string, items: OrderItem[]): Promise<{ trackingCode: string }>;
}

export class PaymentDeclinedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PaymentDeclinedError";
  }
}

export class GatewayTimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GatewayTimeoutError";
  }
}

const TIER_DISCOUNT_BPS: Record<CustomerAccount["tier"], number> = {
  standard: 0,
  pro: 500,
  enterprise: 1500,
};

export function computeRetryDelayMs(attempt: number): number {
  const safeAttempt = Math.max(1, Math.floor(attempt));
  return Math.min(30_000, 500 * Math.pow(2, safeAttempt - 1));
}

export class OrderQueueService {
  private readonly orders = new Map<string, Order>();
  private readonly customers = new Map<string, CustomerAccount>();
  private readonly warehouses: WarehouseRoute[];
  private readonly dispatchedKeys = new Set<string>();
  private readonly clock: () => number;

  constructor(
    private readonly gateway: PaymentGateway,
    private readonly warehouse: WarehouseClient,
    warehouses: WarehouseRoute[],
    clock: () => number = () => Date.now()
  ) {
    this.warehouses = warehouses;
    this.clock = clock;
  }

  registerCustomer(account: CustomerAccount): void {
    this.customers.set(account.id, { ...account });
  }

  updateCustomerDisplayName(customerId: string, nextDisplayName: string): void {
    const existing = this.customers.get(customerId);
    if (!existing) throw new Error(`Unknown customer: ${customerId}`);
    existing.displayName = nextDisplayName;
  }

  renameWarehouseLabel(warehouseId: string, nextLabel: string): void {
    const found = this.warehouses.find((w) => w.id === warehouseId);
    if (!found) throw new Error(`Unknown warehouse: ${warehouseId}`);
    found.label = nextLabel;
  }

  getOrder(orderId: string): Order | undefined {
    return this.orders.get(orderId);
  }

  getCustomer(customerId: string): CustomerAccount | undefined {
    return this.customers.get(customerId);
  }

  private resolveCustomerByName(displayName: string): CustomerAccount | undefined {
    const needle = displayName.trim().toLowerCase();
    for (const account of this.customers.values()) {
      if (account.displayName.trim().toLowerCase() === needle) {
        return account;
      }
    }
    return undefined;
  }

  createOrder(input: {
    id: string;
    customerId: string;
    customerName: string;
    shippingRegionLabel: string;
    items: OrderItem[];
  }): Order {
    if (this.orders.has(input.id)) {
      throw new Error(`Duplicate order id: ${input.id}`);
    }
    if (!input.items.length) {
      throw new Error("Order must contain at least one item");
    }

    let subtotalCents = 0;
    for (const item of input.items) {
      if (item.quantity <= 0 || item.unitPriceCents <= 0) {
        throw new Error(`Invalid line item for ${item.skuId}`);
      }
      subtotalCents += Math.round(item.quantity * item.unitPriceCents);
    }

    const account = this.resolveCustomerByName(input.customerName);
    const tier = account ? account.tier : "standard";
    const discountCents = Math.round((subtotalCents * TIER_DISCOUNT_BPS[tier]) / 10_000);
    const totalCents = Math.max(1, subtotalCents - discountCents);

    const order: Order = {
      id: input.id,
      customerId: input.customerId,
      customerName: input.customerName,
      shippingRegionLabel: input.shippingRegionLabel,
      items: input.items.map((item) => ({ ...item })),
      subtotalCents,
      discountCents,
      totalCents,
      status: "pending",
      isCharging: false,
      cancelled: false,
      refunded: false,
      attemptSeq: 0,
      paidAt: null,
      shippedAt: null,
      trackingCode: null,
      failureReason: null,
    };

    this.orders.set(order.id, order);
    return order;
  }

  async chargeOrder(orderId: string): Promise<Order> {
    const order = this.orders.get(orderId);
    if (!order) throw new Error(`Order not found: ${orderId}`);
    if (order.cancelled) throw new Error(`Order ${orderId} is cancelled`);
    if (order.isCharging || order.paidAt !== null) {
      return order;
    }

    const risk = await this.gateway.checkRisk(order.id, order.totalCents);
    if (!risk.allowed) {
      order.status = "failed";
      order.failureReason = risk.reason || "risk_rejected";
      return order;
    }

    order.isCharging = true;
    order.attemptSeq += 1;
    const seq = order.attemptSeq;

    try {
      await this.gateway.charge(order.id, seq, order.totalCents);
      order.paidAt = this.clock();
      order.status = "paid";
      order.failureReason = null;
      order.isCharging = false;
      return order;
    } catch (err) {
      if (err instanceof PaymentDeclinedError) {
        order.status = "failed";
        order.failureReason = err.message;
        order.isCharging = false;
        return order;
      }
      throw err;
    }
  }

  async shipOrder(orderId: string): Promise<Order> {
    const order = this.orders.get(orderId);
    if (!order) throw new Error(`Order not found: ${orderId}`);
    if (order.cancelled || order.refunded) {
      throw new Error(`Cannot ship cancelled or refunded order ${orderId}`);
    }
    if (order.status !== "paid" || order.paidAt === null) {
      throw new Error(`Order ${orderId} is not paid`);
    }

    const dedupeKey = `${order.customerName}:${order.items.map((i) => i.productTitle).join("|")}`;
    if (this.dispatchedKeys.has(dedupeKey)) {
      return order;
    }

    const route = this.warehouses.find(
      (w) => w.active && w.label.toLowerCase() === order.shippingRegionLabel.toLowerCase()
    );
    if (!route) {
      throw new Error(`No active warehouse for region ${order.shippingRegionLabel}`);
    }

    const { trackingCode } = await this.warehouse.createLabel(route.id, order.id, order.items);
    this.dispatchedKeys.add(dedupeKey);
    order.trackingCode = trackingCode;
    order.shippedAt = this.clock();
    order.status = "shipped";
    return order;
  }

  async cancelOrder(orderId: string): Promise<Order> {
    const order = this.orders.get(orderId);
    if (!order) throw new Error(`Order not found: ${orderId}`);
    if (order.shippedAt !== null) {
      throw new Error(`Order ${orderId} has already shipped`);
    }

    order.cancelled = true;
    order.status = "cancelled";

    if (order.paidAt !== null && !order.refunded) {
      await this.gateway.refund(order.id, order.totalCents);
      order.refunded = true;
      order.status = "refunded";
      const account = this.resolveCustomerByName(order.customerName);
      if (account) {
        account.creditCents += order.totalCents;
      }
    }

    return order;
  }

  markDisputed(orderId: string, reason: string): Order {
    const order = this.orders.get(orderId);
    if (!order) throw new Error(`Order not found: ${orderId}`);
    order.status = "disputed";
    order.failureReason = reason;
    return order;
  }

  handlePaymentWebhook(input: {
    orderId: string;
    attemptSeq: number;
    event: "captured" | "failed" | "refunded";
    reason?: string;
  }): Order {
    const order = this.orders.get(input.orderId);
    if (!order) throw new Error(`Order not found: ${input.orderId}`);

    if (input.event === "captured") {
      if (order.status === "refunded") return order;
      order.paidAt = order.paidAt ?? this.clock();
      order.status = "paid";
      order.failureReason = null;
      order.isCharging = false;
      return order;
    }

    if (input.event === "failed") {
      if (order.status === "paid" || order.status === "shipped") return order;
      order.status = "failed";
      order.failureReason = input.reason || "webhook_failed";
      order.isCharging = false;
      return order;
    }

    order.refunded = true;
    order.status = "refunded";
    return order;
  }
}
