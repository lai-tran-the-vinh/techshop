import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  CreateInventoryDto,
  CreateStockMovementDto,
  CreateTransferDto,
} from './dto/create-inventory.dto';
import {
  UpdateInventoryDto,
  UpdateTransferDto,
} from './dto/update-inventory.dto';
import { Inventory, InventoryDocument } from './schemas/inventory.schema';
import { InjectModel } from '@nestjs/mongoose';
import { SoftDeleteModel } from 'soft-delete-plugin-mongoose';
import { ProductDocument, Products } from 'src/product/schemas/product.schema';
import { RolesUser } from 'src/constant/roles.enum';
import {
  StockMovement,
  StockMovementDocument,
} from './schemas/stock-movement.schema';
import { Transfer, TransferDocument } from './schemas/transfer.schema';
import mongoose, { ClientSession, Types } from 'mongoose';
import {
  TransactionSource,
  TransactionStatus,
  TransactionType,
} from 'src/constant/transaction.enum';
import { IUser } from 'src/user/interface/user.interface';
import { RedisLockService } from 'src/redis/redis-lock.service';

export interface StockReservationItem {
  branchId: string;
  productId: string;
  variantId: string;
  variantColor?: string;
  quantity: number;
}

export interface StockActor {
  email?: string;
  name?: string;
}

export interface StockOperationOptions {
  source?: TransactionSource | string;
  relatedId?: string;
  session?: ClientSession;
  /** Set true when caller already holds sorted distributed locks for these SKUs */
  skipLock?: boolean;
  /** Whether to create StockMovement audit records (default: true) */
  recordMovement?: boolean;
}

@Injectable()
export class InventoryService {
  private readonly logger = new Logger(InventoryService.name);

  constructor(
    @InjectModel(Inventory.name)
    private readonly inventoryModel: SoftDeleteModel<InventoryDocument>,
    @InjectModel(Products.name)
    private readonly productModel: SoftDeleteModel<ProductDocument>,
    @InjectModel(StockMovement.name)
    private movementModel: SoftDeleteModel<StockMovementDocument>,
    @InjectModel(Transfer.name)
    private transferModel: SoftDeleteModel<TransferDocument>,
    private readonly redisLockService: RedisLockService,
  ) {}

  private toObjectId(id: string): Types.ObjectId | string {
    return Types.ObjectId.isValid(id) ? new Types.ObjectId(id) : id;
  }

  /**
   * Chuẩn hóa, gộp các dòng trùng (branchId, productId, variantId) và sắp xếp
   * theo thứ tự từ điển cố định để ngăn Deadlock khi nhiều đơn hàng có các
   * sản phẩm giao nhau theo thứ tự khác nhau.
   */
  normalizeAndSortItems(items: StockReservationItem[]): StockReservationItem[] {
    if (!items || items.length === 0) {
      throw new BadRequestException('Danh sách sản phẩm không được để trống');
    }

    const aggregated = new Map<string, StockReservationItem>();

    for (const item of items) {
      if (!item.branchId || !item.productId || !item.variantId) {
        throw new BadRequestException(
          'Thiếu thông tin chi nhánh, sản phẩm hoặc biến thể để xử lý tồn kho',
        );
      }

      if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
        throw new BadRequestException(
          `Số lượng đặt mua không hợp lệ (${item.quantity})`,
        );
      }

      const key = `${item.branchId}:${item.productId}:${item.variantId}`;
      const existing = aggregated.get(key);
      if (existing) {
        existing.quantity += item.quantity;
      } else {
        aggregated.set(key, {
          branchId: item.branchId.toString(),
          productId: item.productId.toString(),
          variantId: item.variantId.toString(),
          variantColor: item.variantColor,
          quantity: item.quantity,
        });
      }
    }

    return Array.from(aggregated.entries())
      .sort(([keyA], [keyB]) => keyA.localeCompare(keyB))
      .map(([, value]) => value);
  }

  /**
   * Tạo danh sách lock key theo chuẩn `inventory:{branchId}:{productId}:{variantId}`.
   */
  getStockLockKeys(items: StockReservationItem[]): string[] {
    const normalized = this.normalizeAndSortItems(items);
    return normalized.map(
      (item) =>
        `inventory:${item.branchId}:${item.productId}:${item.variantId}`,
    );
  }

  /**
   * Bù trừ (Compensating Rollback) cộng trả lại tồn kho cho các item đã trừ
   * thành công trước đó nếu một item phía sau thất bại (khi không có DB Transaction).
   */
  private async compensateDeductions(
    deductedItems: StockReservationItem[],
    actor: StockActor,
  ): Promise<void> {
    for (let i = deductedItems.length - 1; i >= 0; i--) {
      const item = deductedItems[i];
      try {
        await this.inventoryModel.findOneAndUpdate(
          {
            branch: this.toObjectId(item.branchId),
            product: this.toObjectId(item.productId),
            'variants.variantId': this.toObjectId(item.variantId),
          },
          {
            $inc: { 'variants.$.stock': item.quantity },
            $set: {
              lastUpdatedBy: {
                email: actor?.email || 'system',
                name: actor?.name || 'System',
              },
            },
          },
        );
      } catch (rollbackError) {
        this.logger.error(
          `CRITICAL: Rollback tồn kho thất bại cho ${item.branchId}:${item.productId}:${item.variantId} (+${item.quantity}): ${(rollbackError as Error).message}`,
        );
      }
    }
  }

  /**
   * Ghi log lịch sử xuất/nhập kho (StockMovement) gom nhóm theo (branchId, productId).
   */
  async recordStockMovements(
    type: TransactionType,
    items: StockReservationItem[],
    actor: StockActor,
    options: {
      source?: TransactionSource | string;
      relatedId?: string;
      session?: ClientSession;
    } = {},
  ): Promise<void> {
    const grouped = new Map<string, StockReservationItem[]>();
    for (const item of items) {
      const groupKey = `${item.branchId}:${item.productId}`;
      const list = grouped.get(groupKey) || [];
      list.push(item);
      grouped.set(groupKey, list);
    }

    const docs = Array.from(grouped.values()).map((groupItems) => ({
      type,
      branchId: this.toObjectId(groupItems[0].branchId),
      productId: this.toObjectId(groupItems[0].productId),
      source: options.source || TransactionSource.ORDER,
      ...(options.relatedId ? { relatedId: options.relatedId } : {}),
      variants: groupItems.map((item) => ({
        variantId: this.toObjectId(item.variantId),
        variantColor: item.variantColor || '',
        quantity: item.quantity,
      })),
      createdBy: {
        email: actor?.email || 'system',
        name: actor?.name || 'System',
      },
    }));

    if (docs.length === 0) {
      return;
    }

    if (options.session) {
      await this.movementModel.create(docs, { session: options.session });
    } else {
      await this.movementModel.create(docs);
    }
  }

  /**
   * Giữ/trừ tồn kho nguyên tử (Atomic Conditional Update) cho nhiều sản phẩm.
   *
   * Cơ chế phòng thủ 2 lớp (Defense-in-Depth):
   *  1. Redis Distributed Lock theo thứ tự key cố định (giảm contention, chống deadlock).
   *  2. MongoDB `findOneAndUpdate` với `$elemMatch: { variantId, stock: { $gte: qty } }`
   *     + `$inc: { 'variants.$.stock': -qty }` đảm bảo không bao giờ bán âm kho
   *     ngay cả khi Redis mất kết nối hoặc lock hết TTL.
   *  3. Nếu đang chạy trong MongoDB Transaction (`session`), DB tự rollback.
   *     Nếu không có `session`, tự động chạy Compensating Rollback (Saga).
   */
  async reserveStockAtomic(
    items: StockReservationItem[],
    actor: StockActor,
    options: StockOperationOptions = {},
  ): Promise<{ reservedItems: StockReservationItem[] }> {
    const normalizedItems = this.normalizeAndSortItems(items);
    const lockKeys = normalizedItems.map(
      (item) =>
        `inventory:${item.branchId}:${item.productId}:${item.variantId}`,
    );

    const executeReservation = async () => {
      const deductedItems: StockReservationItem[] = [];

      try {
        for (const item of normalizedItems) {
          const updated = await this.inventoryModel.findOneAndUpdate(
            {
              branch: this.toObjectId(item.branchId),
              product: this.toObjectId(item.productId),
              variants: {
                $elemMatch: {
                  variantId: this.toObjectId(item.variantId),
                  stock: { $gte: item.quantity },
                },
              },
            },
            {
              $inc: { 'variants.$.stock': -item.quantity },
              $set: {
                lastUpdatedBy: {
                  email: actor?.email || 'system',
                  name: actor?.name || 'System',
                },
              },
            },
            {
              new: true,
              ...(options.session ? { session: options.session } : {}),
            },
          );

          if (!updated) {
            const availableStock = await this.getStockProduct(
              item.productId,
              item.branchId,
              item.variantId,
            );
            throw new ConflictException(
              `Sản phẩm (biến thể ${item.variantId}) không đủ tồn kho tại chi nhánh đã chọn (yêu cầu: ${item.quantity}, hiện còn: ${availableStock})`,
            );
          }

          deductedItems.push(item);
        }

        if (options.recordMovement !== false) {
          await this.recordStockMovements(
            TransactionType.EXPORT,
            normalizedItems,
            actor,
            {
              source: options.source || TransactionSource.ORDER,
              relatedId: options.relatedId,
              session: options.session,
            },
          );
        }

        return { reservedItems: normalizedItems };
      } catch (error) {
        // Nếu không nằm trong MongoDB Transaction thì tự chạy compensating rollback
        if (!options.session && deductedItems.length > 0) {
          await this.compensateDeductions(deductedItems, actor);
        }
        throw error;
      }
    };

    if (options.skipLock) {
      return executeReservation();
    }

    return this.redisLockService.withLocks(lockKeys, executeReservation);
  }

  /**
   * Hoàn trả tồn kho nguyên tử (`$inc: +quantity`) khi đơn hàng bị hủy,
   * thanh toán thất bại, hoặc quá hạn giữ hàng.
   */
  async releaseStockAtomic(
    items: StockReservationItem[],
    actor: StockActor,
    options: StockOperationOptions = {},
  ): Promise<{ releasedItems: StockReservationItem[] }> {
    const normalizedItems = this.normalizeAndSortItems(items);
    const lockKeys = normalizedItems.map(
      (item) =>
        `inventory:${item.branchId}:${item.productId}:${item.variantId}`,
    );

    const executeRelease = async () => {
      for (const item of normalizedItems) {
        const updated = await this.inventoryModel.findOneAndUpdate(
          {
            branch: this.toObjectId(item.branchId),
            product: this.toObjectId(item.productId),
            'variants.variantId': this.toObjectId(item.variantId),
          },
          {
            $inc: { 'variants.$.stock': item.quantity },
            $set: {
              lastUpdatedBy: {
                email: actor?.email || 'system',
                name: actor?.name || 'System',
              },
            },
          },
          {
            new: true,
            ...(options.session ? { session: options.session } : {}),
          },
        );

        if (!updated) {
          this.logger.warn(
            `Không tìm thấy tồn kho để hoàn trả cho ${item.branchId}:${item.productId}:${item.variantId} (+${item.quantity})`,
          );
        }
      }

      if (options.recordMovement !== false) {
        await this.recordStockMovements(
          TransactionType.IMPORT,
          normalizedItems,
          actor,
          {
            source: options.source || TransactionSource.CANCELLED,
            relatedId: options.relatedId,
            session: options.session,
          },
        );
      }

      return { releasedItems: normalizedItems };
    };

    if (options.skipLock) {
      return executeRelease();
    }

    return this.redisLockService.withLocks(lockKeys, executeRelease);
  }

  async create(createInventoryDto: CreateInventoryDto, user: IUser) {
    const product = await this.productModel.findById(
      createInventoryDto.product,
    );
    if (!product) {
      throw new NotFoundException('Sản phẩm không tồn tại');
    }
    const existingInventory = await this.inventoryModel.findOne({
      branch: createInventoryDto.branch,
      product: createInventoryDto.product,
    });
    if (existingInventory) {
      throw new ConflictException('Sản phẩm đã tồn tại trong kho');
    }
    const v = product.variants.map((variant) => ({
      variantId: variant,
    }));
    if (
      !createInventoryDto.variants.every((variant) =>
        v.some((vItem) => vItem.variantId.toString() === variant.variantId),
      )
    ) {
      throw new BadRequestException(
        'Variant SKU không hợp lệ hoặc không khớp với sản phẩm',
      );
    }
    const inventoryData = {
      ...createInventoryDto,
      variants: createInventoryDto.variants.map((variant) => ({
        variantId: variant.variantId,
        stock: variant.stock,
        cost: variant.cost || 0,
      })),
      createdBy: {
        email: user?.email,
        name: user?.name,
      },
    };

    return await this.inventoryModel.create(inventoryData);
  }

  async getStockProduct(
    productId: string,
    branchId: string,
    variantId: string,
  ) {
    const inventory = await this.inventoryModel
      .findOne(
        {
          product: this.toObjectId(productId),
          branch: this.toObjectId(branchId),
          'variants.variantId': this.toObjectId(variantId),
        },
        {
          variants: { $elemMatch: { variantId: this.toObjectId(variantId) } },
        },
      )
      .lean();

    const stock = inventory?.variants?.[0]?.stock ?? 0;

    return stock;
  }

  async findAll(user: any) {
    if (user.role === RolesUser.Admin) {
      return this.inventoryModel
        .find()
        .populate('product', 'name')
        .populate('branch', 'name location')
        .populate('variants.variantId', 'name sku')
        .sort({ createdAt: -1 })
        .lean();
    }
    return this.inventoryModel
      .find({ branch: user.branch })
      .populate('product', 'name  ')
      .populate('branch', 'name location')
      .populate('variants.variantId', 'name sku')
      .lean();
  }

  findImport(user: any) {
    if (user.role === RolesUser.Admin) {
      return this.movementModel
        .find({ type: TransactionType.IMPORT })
        .populate('productId', 'name')
        .populate('branchId', 'name location')
        .populate('variants.variantId', 'name sku')
        .sort({ createdAt: -1 })
        .lean();
    }
    return this.movementModel
      .find({ branchId: user.branch, type: TransactionType.IMPORT })
      .populate('productId', 'name  ')
      .populate('branchId', 'name location')
      .populate('variants.variantId', 'name sku')
      .sort({ createdAt: -1 })
      .lean();
  }

  findExport(user: any) {
    if (user.role === RolesUser.Admin) {
      return this.movementModel
        .find({ type: TransactionType.EXPORT })
        .populate('productId', 'name')
        .populate('branchId', 'name location')
        .populate('variants.variantId', 'name sku')
        .sort({ createdAt: -1 })
        .lean();
    }
    return this.movementModel
      .find({ branchId: user.branch, type: TransactionType.EXPORT })
      .populate('productId', 'name  ')
      .populate('branchId', 'name location')
      .populate('variants.variantId', 'name sku')
      .sort({ createdAt: -1 })
      .lean();
  }

  findOne(id: string) {
    return this.inventoryModel
      .findById(id)
      .populate('product', 'name')
      .populate('branch', 'name location')
      .lean();
  }

  async update(id: string, updateInventoryDto: UpdateInventoryDto) {
    const inventoryExisting = await this.inventoryModel.findOne({ _id: id });
    if (!inventoryExisting) {
      throw new NotFoundException(`Không tìm thấy tồn kho với ID ${id}`);
    }
    return this.inventoryModel.findByIdAndUpdate(
      { _id: id },
      updateInventoryDto,
      {
        new: true,
      },
    );
  }

  async remove(id: string) {
    return await this.inventoryModel.softDelete({ _id: id }).then((result) => {
      if (!result) {
        throw new NotFoundException(`Không tìm thấy tồn kho với ID ${id}`);
      }
      return { message: 'Tồn kho đã được xóa thành công' };
    });
  }

  /**
   * Nhập kho nguyên tử bằng `$inc` / `$push` (không dùng read-modify-write `save()`),
   * tránh lost update khi nhập hàng diễn ra đồng thời với khách đặt đơn.
   */
  async importStock(dto: CreateStockMovementDto, user: StockActor) {
    const { branchId, productId, variants } = dto;

    if (!variants || variants.length === 0) {
      throw new BadRequestException('Danh sách biến thể nhập kho không hợp lệ');
    }

    const branchObjId = this.toObjectId(branchId);
    const productObjId = this.toObjectId(productId);
    const lockKeys = variants.map(
      (v) => `inventory:${branchId}:${productId}:${v.variantId}`,
    );

    const inventory = await this.redisLockService.withLocks(
      lockKeys,
      async () => {
        const now = new Date();
        const actorInfo = {
          email: user?.email || 'system',
          name: user?.name || 'System',
        };

        // Đảm bảo document Inventory cho (branch, product) tồn tại một cách atomic
        try {
          await this.inventoryModel.updateOne(
            { branch: branchObjId, product: productObjId },
            {
              $setOnInsert: {
                branch: branchObjId,
                product: productObjId,
                variants: [],
                isActive: true,
                createdBy: actorInfo,
              },
            },
            { upsert: true },
          );
        } catch (err: any) {
          // Bỏ qua lỗi duplicate key (11000) nếu 2 request cùng tạo mới đồng thời
          if (err?.code !== 11000) {
            throw err;
          }
        }

        let latestInventory: InventoryDocument | null = null;
        const isManualImport =
          !dto.source || dto.source === TransactionSource.MANUAL;

        for (const { variantId, variantColor, quantity, cost } of variants) {
          if (!Number.isInteger(quantity) || quantity <= 0) {
            throw new BadRequestException(
              `Số lượng nhập kho phải là số nguyên dương (${quantity})`,
            );
          }

          if (
            isManualImport &&
            (typeof cost !== 'number' || !Number.isFinite(cost) || cost <= 0)
          ) {
            throw new BadRequestException('Giá vốn nhập kho phải lớn hơn 0');
          }

          const hasValidCost =
            typeof cost === 'number' && Number.isFinite(cost) && cost > 0;
          const variantObjId = this.toObjectId(variantId);

          const existingSetFields: Record<string, any> = {
            lastRestockedAt: now,
            lastUpdatedBy: actorInfo,
          };
          if (hasValidCost) {
            existingSetFields['variants.$.cost'] = cost;
          }

          // 1. Thử cộng dồn nguyên tử nếu biến thể đã tồn tại
          latestInventory = await this.inventoryModel.findOneAndUpdate(
            {
              branch: branchObjId,
              product: productObjId,
              'variants.variantId': variantObjId,
            },
            {
              $inc: { 'variants.$.stock': quantity },
              $set: existingSetFields,
            },
            { new: true },
          );

          // 2. Nếu biến thể chưa có trong mảng, push nguyên tử với điều kiện chưa tồn tại
          if (!latestInventory) {
            latestInventory = await this.inventoryModel.findOneAndUpdate(
              {
                branch: branchObjId,
                product: productObjId,
                'variants.variantId': { $ne: variantObjId },
              },
              {
                $push: {
                  variants: {
                    variantId: new mongoose.Types.ObjectId(variantId),
                    variantColor,
                    stock: quantity,
                    cost: hasValidCost ? cost : 0,
                  },
                },
                $set: {
                  lastRestockedAt: now,
                  lastUpdatedBy: actorInfo,
                },
              },
              { new: true },
            );
          }

          // 3. Nếu 1 request khác vừa push đúng biến thể này cùng lúc, thử lại $inc
          if (!latestInventory) {
            latestInventory = await this.inventoryModel.findOneAndUpdate(
              {
                branch: branchObjId,
                product: productObjId,
                'variants.variantId': variantObjId,
              },
              {
                $inc: { 'variants.$.stock': quantity },
                $set: existingSetFields,
              },
              { new: true },
            );
          }
        }

        await this.movementModel.create({
          type: TransactionType.IMPORT,
          branchId: branchObjId,
          productId: productObjId,
          variants,
          source: dto.source || TransactionSource.MANUAL,
          createdBy: actorInfo,
        });

        return latestInventory;
      },
    );

    return { message: 'Nhập kho thành công', inventory };
  }

  async getImportDetail(id: string) {
    return this.movementModel
      .findById(id)
      .populate('productId', 'name')
      .populate('branchId', 'name location')
      .populate('variants.variantId', 'name sku')
      .lean();
  }

  async getExportDetail(id: string) {
    return this.movementModel
      .findById(id)
      .populate('productId', 'name')
      .populate('branchId', 'name location')
      .populate('variants.variantId', 'name sku')
      .lean();
  }

  async getTransferDetail(id: string) {
    return this.transferModel
      .findById(id)
      .populate('fromBranchId', 'name location')
      .populate('toBranchId', 'name location')
      .populate('items.productId', 'name ')
      .populate('items.variantId', 'name sku')
      .lean();
  }

  async findTransfer() {
    return this.transferModel
      .find()
      .populate('fromBranchId', 'name location')
      .populate('toBranchId', 'name location')
      .populate('items.productId', 'name')
      .populate('items.variantId', 'name sku')
      .sort({ createdAt: -1 })
      .lean();
  }

  /**
   * Xuất kho nguyên tử, loại bỏ hoàn toàn race condition read-modify-write.
   */
  async exportStock(dto: CreateStockMovementDto, user: StockActor) {
    const { branchId, productId, variants } = dto;

    const items: StockReservationItem[] = (variants || []).map((v) => ({
      branchId,
      productId,
      variantId: v.variantId,
      variantColor: v.variantColor,
      quantity: v.quantity,
    }));

    await this.reserveStockAtomic(items, user, {
      source: dto.source || TransactionSource.MANUAL,
      recordMovement: true,
    });

    const inventory = await this.inventoryModel.findOne({
      branch: this.toObjectId(branchId),
      product: this.toObjectId(productId),
    });

    return { message: 'Xuất kho thành công', inventory };
  }

  async transferStock(createTransferDto: CreateTransferDto, user: IUser) {
    const { items } = createTransferDto;

    await this.transferModel.create({
      ...createTransferDto,
      items: items.map((item) => ({
        productId: item.productId,
        variantId: item.variantId,
        quantity: item.quantity,
        unit: item.unit,
      })),

      status: TransactionStatus.PENDING,
      createdBy: {
        _id: user._id,
        email: user.email,
        name: user.name,
      },
    });
    return { message: 'Chuyển kho thành công' };
  }

  async updateTransfer(
    id: string,
    updateTransferDto: UpdateTransferDto,
    user: IUser,
  ) {
    if (updateTransferDto.status === TransactionStatus.RECEIVED) {
      // Atomic transition guard: chỉ xử lý xuất/nhập chuyển kho đúng 1 lần
      const claimed = await this.transferModel.findOneAndUpdate(
        { _id: id, status: { $ne: TransactionStatus.RECEIVED } },
        { $set: { ...updateTransferDto } },
        { new: false },
      );

      if (!claimed) {
        throw new ConflictException(
          'Phiếu chuyển kho không tồn tại hoặc đã được xác nhận nhận hàng trước đó',
        );
      }

      for (const item of updateTransferDto.items) {
        const sourceInv = await this.inventoryModel
          .findOne(
            {
              branch: this.toObjectId(updateTransferDto.fromBranchId),
              product: this.toObjectId(item.productId),
              'variants.variantId': this.toObjectId(item.variantId),
            },
            { 'variants.$': 1 },
          )
          .lean();
        const sourceCost = sourceInv?.variants?.[0]?.cost;

        await this.exportStock(
          {
            branchId: updateTransferDto.fromBranchId,
            productId: item.productId,
            source: TransactionSource.TRANSFER,
            variants: [
              {
                variantId: item.variantId,
                variantColor: item.variantColor,
                quantity: item.quantity,
              },
            ],
          },
          user,
        );

        await this.importStock(
          {
            branchId: updateTransferDto.toBranchId,
            productId: item.productId,
            source: TransactionSource.TRANSFER,
            variants: [
              {
                variantId: item.variantId,
                variantColor: item.variantColor,
                quantity: item.quantity,
                ...(sourceCost && sourceCost > 0 ? { cost: sourceCost } : {}),
              },
            ],
          },
          user,
        );
      }
    } else {
      await this.transferModel.findByIdAndUpdate(id, { ...updateTransferDto });
    }

    return { message: 'Cập nhật chuyển kho thành công' };
  }
}
