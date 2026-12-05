import { ConflictException } from '@nestjs/common';
import { Types } from 'mongoose';
import { OrderService } from './order.service';
import { InventoryService } from 'src/inventory/inventory.service';
import { RedisLockService } from 'src/redis/redis-lock.service';
import { OrderStatus } from 'src/constant/orderStatus.enum';
import {
  OrderSource,
  PaymentMethod,
  PaymentStatus,
} from 'src/constant/payment.enum';

/**
 * In-memory atomic MongoDB Inventory collection simulator.
 * Faithfully enforces single-document atomicity for `findOneAndUpdate` with
 * `$elemMatch` + `$gte` + `$inc`, while adding async jitter to maximize race interleaving.
 */
class AtomicInventoryModelMock {
  public docs: Array<{
    _id: Types.ObjectId;
    branch: Types.ObjectId;
    product: Types.ObjectId;
    variants: Array<{
      variantId: Types.ObjectId;
      variantColor?: string;
      stock: number;
      cost?: number;
    }>;
    lastUpdatedBy?: any;
  }> = [];

  private async jitter() {
    await new Promise((r) => setTimeout(r, Math.floor(Math.random() * 8)));
  }

  private idEq(a: any, b: any): boolean {
    return a?.toString() === b?.toString();
  }

  async findOneAndUpdate(filter: any, update: any) {
    // Random pre-operation network latency to expose non-atomic races
    await this.jitter();

    // Critical synchronous step simulates MongoDB single-document atomic write lock
    const doc = this.docs.find(
      (d) =>
        this.idEq(d.branch, filter.branch) &&
        this.idEq(d.product, filter.product),
    );
    if (!doc) return null;

    let variantIdx = -1;

    if (filter.variants?.$elemMatch) {
      const { variantId, stock } = filter.variants.$elemMatch;
      variantIdx = doc.variants.findIndex(
        (v) =>
          this.idEq(v.variantId, variantId) &&
          (stock?.$gte === undefined || v.stock >= stock.$gte),
      );
    } else if (filter['variants.variantId']) {
      variantIdx = doc.variants.findIndex((v) =>
        this.idEq(v.variantId, filter['variants.variantId']),
      );
    }

    if (variantIdx === -1) return null;

    if (update.$inc && typeof update.$inc['variants.$.stock'] === 'number') {
      doc.variants[variantIdx].stock += update.$inc['variants.$.stock'];
    }
    if (update.$set?.lastUpdatedBy) {
      doc.lastUpdatedBy = update.$set.lastUpdatedBy;
    }

    return JSON.parse(JSON.stringify(doc));
  }

  findOne(filter: any, projection?: any) {
    const doc = this.docs.find(
      (d) =>
        this.idEq(d.branch, filter.branch) &&
        this.idEq(d.product, filter.product),
    );
    let result: any = null;
    if (doc && projection?.variants?.$elemMatch?.variantId) {
      const targetVar = doc.variants.find((v) =>
        this.idEq(v.variantId, projection.variants.$elemMatch.variantId),
      );
      result = targetVar ? { ...doc, variants: [targetVar] } : null;
    } else {
      result = doc || null;
    }
    return {
      lean: async () => result,
    };
  }
}

/**
 * In-memory atomic MongoDB Order collection simulator.
 */
class AtomicOrderModelMock {
  public docs: any[] = [];

  private idEq(a: any, b: any): boolean {
    return a?.toString() === b?.toString();
  }

  private matchesFilter(doc: any, filter: any): boolean {
    for (const [key, cond] of Object.entries(filter)) {
      const val = doc[key];
      if (
        cond &&
        typeof cond === 'object' &&
        !(cond instanceof Date) &&
        !(cond instanceof Types.ObjectId)
      ) {
        if ('$ne' in (cond as any) && val === (cond as any).$ne) return false;
        if ('$nin' in (cond as any) && (cond as any).$nin.includes(val))
          return false;
        if ('$lte' in (cond as any)) {
          if (
            !val ||
            new Date(val).getTime() > new Date((cond as any).$lte).getTime()
          ) {
            return false;
          }
        }
      } else if (key === '_id' || key === 'user') {
        if (!this.idEq(val, cond)) return false;
      } else if (val !== cond) {
        return false;
      }
    }
    return true;
  }

  async create(payload: any) {
    const createOne = (p: any) => {
      const doc: any = {
        ...p,
        _id: new Types.ObjectId(),
        save: async () => doc,
      };
      this.docs.push(doc);
      return doc;
    };
    return Array.isArray(payload) ? payload.map(createOne) : createOne(payload);
  }

  async findById(id: any) {
    return this.docs.find((d) => this.idEq(d._id, id)) || null;
  }

  async deleteOne(filter: any) {
    const idx = this.docs.findIndex((d) => this.idEq(d._id, filter._id));
    if (idx !== -1) this.docs.splice(idx, 1);
  }

  async updateOne(filter: any, update: any) {
    const doc = this.docs.find((d) => this.idEq(d._id, filter._id));
    if (doc && update.$set) {
      Object.assign(doc, update.$set);
    }
  }

  find(filter: any) {
    const matched = this.docs.filter((d) => this.matchesFilter(d, filter));
    return {
      limit: (n: number) => ({
        select: () => ({
          lean: async () => matched.slice(0, n),
        }),
      }),
    };
  }

  async findOneAndUpdate(
    filter: any,
    update: any,
    options?: { new?: boolean },
  ) {
    await new Promise((r) => setTimeout(r, Math.floor(Math.random() * 5)));
    const doc = this.docs.find((d) => this.matchesFilter(d, filter));
    if (!doc) return null;

    const snapshotBefore = { ...doc, items: [...(doc.items || [])] };
    if (update.$set) {
      Object.assign(doc, update.$set);
    }
    return options?.new === false ? snapshotBefore : { ...doc };
  }

  async findByIdAndUpdate(id: any, update: any) {
    const doc = this.docs.find((d) => this.idEq(d._id, id));
    if (!doc) return null;
    if (update.$set) Object.assign(doc, update.$set);
    else Object.assign(doc, update);
    return doc;
  }
}

class InMemoryRedisMock {
  public status = 'ready';
  private store = new Map<string, { value: string; expiresAt: number }>();

  async set(key: string, value: string, _px: string, ttlMs: number) {
    const entry = this.store.get(key);
    if (entry && Date.now() < entry.expiresAt) return null;
    this.store.set(key, { value, expiresAt: Date.now() + ttlMs });
    return 'OK';
  }

  async eval(_script: string, _numKeys: number, key: string, token: string) {
    const entry = this.store.get(key);
    if (entry && entry.value === token) {
      this.store.delete(key);
      return 1;
    }
    return 0;
  }
}

function buildTestHarness(options: { redisReady?: boolean } = {}) {
  const branchId = new Types.ObjectId();
  const productId = new Types.ObjectId();
  const variantA = new Types.ObjectId();
  const variantB = new Types.ObjectId();

  const inventoryModel = new AtomicInventoryModelMock();
  const orderModel = new AtomicOrderModelMock();
  const movements: any[] = [];
  const payments: any[] = [];
  const products = new Map<string, { _id: Types.ObjectId; soldCount: number }>([
    [productId.toString(), { _id: productId, soldCount: 0 }],
  ]);

  const movementModel = {
    create: jest.fn(async (docs: any) => {
      const arr = Array.isArray(docs) ? docs : [docs];
      movements.push(...arr);
      return arr;
    }),
  };

  const paymentModel = {
    create: jest.fn(async (payload: any) => {
      const createOne = (p: any) => {
        const doc = { ...p, _id: new Types.ObjectId() };
        payments.push(doc);
        return doc;
      };
      return Array.isArray(payload)
        ? payload.map(createOne)
        : createOne(payload);
    }),
    deleteOne: jest.fn(async ({ _id }: any) => {
      const idx = payments.findIndex(
        (p) => p._id.toString() === _id.toString(),
      );
      if (idx !== -1) payments.splice(idx, 1);
    }),
    findByIdAndUpdate: jest.fn(async (id: any, update: any) => {
      const p = payments.find((x) => x._id.toString() === id.toString());
      if (p) Object.assign(p, update.$set || update);
      return p;
    }),
    findOneAndUpdate: jest.fn(async (filter: any, update: any) => {
      const p = payments.find(
        (x) =>
          x._id.toString() === filter._id.toString() &&
          (!filter.status || x.status === filter.status),
      );
      if (!p) return null;
      Object.assign(p, update.$set || update);
      return p;
    }),
  };

  const productModel = {
    updateOne: jest.fn(async ({ _id }: any, update: any) => {
      const prod = products.get(_id.toString());
      if (prod && update.$inc?.soldCount) {
        prod.soldCount += update.$inc.soldCount;
      }
    }),
  };

  const branchModel = {
    findById: jest.fn(() => ({
      select: async () => ({
        _id: branchId,
        name: 'Chi nhánh Q1',
        address: '123 Lê Lợi',
        location: { type: 'Point', coordinates: [106.7, 10.77] },
      }),
    })),
  };

  const userModel = {
    findById: jest.fn(async (id: string) => ({
      _id: id,
      name: 'Customer',
      phone: '0901234567',
    })),
  };

  const promotionModel = {
    find: jest.fn(() => ({
      sort: async () => [],
    })),
  };

  const cartModel = { findOne: jest.fn() };
  const warrantyModel = {};
  const transferModel = {};
  const cartService = { remove: jest.fn(async () => ({})) };
  const userService = {
    findOne: jest.fn(async () => ({
      email: 'admin@techshop.vn',
      name: 'Admin',
    })),
  };
  const httpService = { get: jest.fn() };
  const configService = { get: jest.fn(() => null) };

  const redisMock = new InMemoryRedisMock();
  if (options.redisReady === false) {
    redisMock.status = 'close';
  }
  const redisLockService = new RedisLockService(redisMock as any);

  // Mock connection without replica-set transaction to test atomic update + Saga rollback
  const connectionMock = {} as any;

  const inventoryService = new InventoryService(
    inventoryModel as any,
    productModel as any,
    movementModel as any,
    transferModel as any,
    redisLockService,
  );

  const orderService = new OrderService(
    orderModel as any,
    productModel as any,
    cartModel as any,
    paymentModel as any,
    promotionModel as any,
    warrantyModel as any,
    userModel as any,
    branchModel as any,
    connectionMock,
    inventoryService,
    cartService as any,
    userService as any,
    httpService as any,
    configService as any,
    redisLockService,
  );

  return {
    branchId,
    productId,
    variantA,
    variantB,
    inventoryModel,
    orderModel,
    movements,
    payments,
    products,
    inventoryService,
    orderService,
  };
}

describe('Order & Inventory Concurrency / Race Condition Suite', () => {
  it('prevents overselling when 30 customers buy the last 5 items simultaneously (Redis Lock + MongoDB Atomic)', async () => {
    const h = buildTestHarness({ redisReady: true });
    h.inventoryModel.docs.push({
      _id: new Types.ObjectId(),
      branch: h.branchId,
      product: h.productId,
      variants: [{ variantId: h.variantA, stock: 5, cost: 10_000_000 }],
    });

    const requests = Array.from({ length: 30 }, (_, idx) =>
      h.orderService.create(
        {
          items: [
            {
              branch: h.branchId.toString(),
              product: h.productId.toString(),
              variant: h.variantA.toString(),
              quantity: 1,
              price: 15_000_000,
            },
          ],
          paymentMethod: PaymentMethod.VNPAY,
          source: OrderSource.BUY_NOW,
          phone: '0901234567',
          recipient: { name: `User ${idx}`, phone: '0901234567', address: '' },
        } as any,
        {
          _id: new Types.ObjectId().toString(),
          name: `User ${idx}`,
          email: `user${idx}@test.com`,
          role: 'CUSTOMER',
        } as any,
      ),
    );

    const settled = await Promise.allSettled(requests);
    const fulfilled = settled.filter((r) => r.status === 'fulfilled');
    const rejected = settled.filter((r) => r.status === 'rejected');

    expect(fulfilled).toHaveLength(5);
    expect(rejected).toHaveLength(25);
    for (const r of rejected as PromiseRejectedResult[]) {
      expect(r.reason).toBeInstanceOf(ConflictException);
    }

    // Stock must be exactly 0 — never negative!
    const remaining = h.inventoryModel.docs[0].variants[0].stock;
    expect(remaining).toBe(0);
    expect(h.orderModel.docs).toHaveLength(5);
    expect(h.payments).toHaveLength(5);
    expect(h.movements).toHaveLength(5);
  });

  it('still guarantees ZERO overselling when Redis is down (Defense-in-Depth via MongoDB $elemMatch + $inc)', async () => {
    const h = buildTestHarness({ redisReady: false });
    h.inventoryModel.docs.push({
      _id: new Types.ObjectId(),
      branch: h.branchId,
      product: h.productId,
      variants: [{ variantId: h.variantA, stock: 3, cost: 10_000_000 }],
    });

    const requests = Array.from({ length: 20 }, (_, idx) =>
      h.orderService.create(
        {
          items: [
            {
              branch: h.branchId.toString(),
              product: h.productId.toString(),
              variant: h.variantA.toString(),
              quantity: 1,
              price: 15_000_000,
            },
          ],
          paymentMethod: PaymentMethod.CASH,
          source: OrderSource.BUY_NOW,
          phone: '0901234567',
          recipient: { name: `User ${idx}`, phone: '0901234567', address: '' },
        } as any,
        {
          _id: new Types.ObjectId().toString(),
          name: `User ${idx}`,
          email: `user${idx}@test.com`,
          role: 'CUSTOMER',
        } as any,
      ),
    );

    const settled = await Promise.allSettled(requests);
    const fulfilled = settled.filter((r) => r.status === 'fulfilled');
    const rejected = settled.filter((r) => r.status === 'rejected');

    expect(fulfilled).toHaveLength(3);
    expect(rejected).toHaveLength(17);
    expect(h.inventoryModel.docs[0].variants[0].stock).toBe(0);
  });

  it('rolls back earlier reserved items (Compensating Saga) when a later item in a multi-item order is out of stock', async () => {
    const h = buildTestHarness({ redisReady: true });
    h.inventoryModel.docs.push({
      _id: new Types.ObjectId(),
      branch: h.branchId,
      product: h.productId,
      variants: [
        { variantId: h.variantA, stock: 5, cost: 10_000_000 },
        { variantId: h.variantB, stock: 0, cost: 12_000_000 },
      ],
    });

    await expect(
      h.orderService.create(
        {
          items: [
            {
              branch: h.branchId.toString(),
              product: h.productId.toString(),
              variant: h.variantA.toString(),
              quantity: 2,
              price: 15_000_000,
            },
            {
              branch: h.branchId.toString(),
              product: h.productId.toString(),
              variant: h.variantB.toString(),
              quantity: 1,
              price: 18_000_000,
            },
          ],
          paymentMethod: PaymentMethod.VNPAY,
          source: OrderSource.BUY_NOW,
          phone: '0901234567',
          recipient: { name: 'Buyer', phone: '0901234567', address: '' },
        } as any,
        {
          _id: new Types.ObjectId().toString(),
          name: 'Buyer',
          email: 'buyer@test.com',
          role: 'CUSTOMER',
        } as any,
      ),
    ).rejects.toThrow(ConflictException);

    // Variant A must be restored back to 5, and no orphan order/payment created
    expect(h.inventoryModel.docs[0].variants[0].stock).toBe(5);
    expect(h.inventoryModel.docs[0].variants[1].stock).toBe(0);
    expect(h.orderModel.docs).toHaveLength(0);
    expect(h.payments).toHaveLength(0);
  });

  it('aggregates duplicate SKU lines in the same order before validating stock', async () => {
    const h = buildTestHarness({ redisReady: true });
    h.inventoryModel.docs.push({
      _id: new Types.ObjectId(),
      branch: h.branchId,
      product: h.productId,
      variants: [{ variantId: h.variantA, stock: 2, cost: 10_000_000 }],
    });

    await expect(
      h.orderService.create(
        {
          items: [
            {
              branch: h.branchId.toString(),
              product: h.productId.toString(),
              variant: h.variantA.toString(),
              quantity: 2,
              price: 10_000_000,
            },
            {
              branch: h.branchId.toString(),
              product: h.productId.toString(),
              variant: h.variantA.toString(),
              quantity: 1,
              price: 10_000_000,
            },
          ],
          paymentMethod: PaymentMethod.CASH,
          source: OrderSource.BUY_NOW,
          phone: '0901234567',
          recipient: { name: 'Buyer', phone: '0901234567', address: '' },
        } as any,
        {
          _id: new Types.ObjectId().toString(),
          name: 'Buyer',
          email: 'buyer@test.com',
          role: 'CUSTOMER',
        } as any,
      ),
    ).rejects.toThrow(ConflictException);

    expect(h.inventoryModel.docs[0].variants[0].stock).toBe(2);
  });

  it('restores stock EXACTLY ONCE when cancel, payment-failure, and multi-instance expiry cron race simultaneously', async () => {
    const h = buildTestHarness({ redisReady: true });
    h.inventoryModel.docs.push({
      _id: new Types.ObjectId(),
      branch: h.branchId,
      product: h.productId,
      variants: [{ variantId: h.variantA, stock: 10, cost: 10_000_000 }],
    });

    const userId = new Types.ObjectId().toString();
    const user = {
      _id: userId,
      name: 'Buyer',
      email: 'buyer@test.com',
      role: 'CUSTOMER',
    } as any;

    const order = await h.orderService.create(
      {
        items: [
          {
            branch: h.branchId.toString(),
            product: h.productId.toString(),
            variant: h.variantA.toString(),
            quantity: 3,
            price: 15_000_000,
          },
        ],
        paymentMethod: PaymentMethod.VNPAY,
        source: OrderSource.BUY_NOW,
        phone: '0901234567',
        recipient: { name: 'Buyer', phone: '0901234567', address: '' },
      } as any,
      user,
    );

    expect(h.inventoryModel.docs[0].variants[0].stock).toBe(7);
    expect(order.stockDeducted).toBe(true);
    expect(order.expiresAt).toBeInstanceOf(Date);

    // Force order to appear expired so cron job also competes simultaneously
    order.expiresAt = new Date(Date.now() - 60_000);

    // Fire 4 concurrent restoration triggers at the exact same time
    await Promise.allSettled([
      h.orderService.cancelOrder(order._id.toString(), user),
      h.orderService.handlePaymentFailure(order._id.toString()),
      h.orderService.releaseExpiredOrders(),
      h.orderService.releaseExpiredOrders(),
    ]);

    // Stock MUST return to 10 (restored +3 exactly once, never +6 / +9 / +12!)
    expect(h.inventoryModel.docs[0].variants[0].stock).toBe(10);
    expect(order.status).toBe(OrderStatus.CANCELLED);
    expect(order.stockRestored).toBe(true);
  });

  it('does NOT double-deduct stock or double-increment soldCount on concurrent DELIVERED updates', async () => {
    const h = buildTestHarness({ redisReady: true });
    h.inventoryModel.docs.push({
      _id: new Types.ObjectId(),
      branch: h.branchId,
      product: h.productId,
      variants: [{ variantId: h.variantA, stock: 10, cost: 10_000_000 }],
    });

    const user = {
      _id: new Types.ObjectId().toString(),
      name: 'Buyer',
      email: 'buyer@test.com',
      role: 'CUSTOMER',
    } as any;

    const order = await h.orderService.create(
      {
        items: [
          {
            branch: h.branchId.toString(),
            product: h.productId.toString(),
            variant: h.variantA.toString(),
            quantity: 2,
            price: 15_000_000,
          },
        ],
        paymentMethod: PaymentMethod.CASH,
        source: OrderSource.BUY_NOW,
        phone: '0901234567',
        recipient: { name: 'Buyer', phone: '0901234567', address: '' },
      } as any,
      user,
    );

    expect(h.inventoryModel.docs[0].variants[0].stock).toBe(8);

    const adminUser = {
      _id: new Types.ObjectId().toString(),
      name: 'Admin',
      email: 'admin@techshop.vn',
    };

    // Simulate 5 concurrent admin clicks updating the same order to DELIVERED
    await Promise.all(
      Array.from({ length: 5 }, () =>
        h.orderService.update(
          order._id.toString(),
          {
            status: OrderStatus.DELIVERED,
            paymentStatus: PaymentStatus.COMPLETED,
          },
          adminUser,
        ),
      ),
    );

    // Stock remains 8 (already deducted at order creation) & soldCount incremented ONCE (+2)
    expect(h.inventoryModel.docs[0].variants[0].stock).toBe(8);
    expect(h.products.get(h.productId.toString())?.soldCount).toBe(2);
  });
});
