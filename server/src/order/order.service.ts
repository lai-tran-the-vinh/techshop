import { ConfigService } from '@nestjs/config';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderDto } from './dto/update-order.dto';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Order, OrderDocument } from './schemas/order.schema';
import { ProductDocument, Products } from 'src/product/schemas/product.schema';
import { Cart, CartDocument } from 'src/cart/schemas/cart.schema';
import { SoftDeleteModel } from 'soft-delete-plugin-mongoose';
import { IUser } from 'src/user/interface/user.interface';

import {
  InventoryService,
  StockActor,
  StockReservationItem,
} from 'src/inventory/inventory.service';
import { User, UserDocument } from 'src/user/schemas/user.schema';
import { RolesUser } from 'src/constant/roles.enum';
import { OrderStatus } from 'src/constant/orderStatus.enum';
import {
  OrderSource,
  PaymentMethod,
  PaymentStatus,
} from 'src/constant/payment.enum';
import { Payment, PaymentDocument } from 'src/payment/schemas/payment.schema';
import { ClientSession, Connection } from 'mongoose';
import {
  TransactionSource,
  TransactionType,
} from 'src/constant/transaction.enum';
import { CartService } from 'src/cart/cart.service';
import {
  Promotion,
  PromotionDocument,
} from 'src/benefit/schemas/promotion.schema';
import {
  WarrantyPolicy,
  WarrantyPolicyDocument,
} from 'src/benefit/schemas/warrantypolicy.schema';
import { UserService } from 'src/user/user.service';
import { Branch, BranchDocument } from 'src/branch/schemas/branch.schema';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { Cron, CronExpression } from '@nestjs/schedule';
import { RedisLockService } from 'src/redis/redis-lock.service';

/** Thời gian giữ tồn kho cho đơn thanh toán online chưa hoàn tất (15 phút, khớp TTL VNPay) */
const ONLINE_ORDER_RESERVATION_TTL_MS = 15 * 60 * 1000;

@Injectable()
export class OrderService {
  private readonly logger = new Logger(OrderService.name);
  private transactionsSupported: boolean | null = null;

  constructor(
    @InjectModel(Order.name)
    private readonly orderModel: SoftDeleteModel<OrderDocument>,
    @InjectModel(Products.name)
    private readonly productModel: SoftDeleteModel<ProductDocument>,
    @InjectModel(Cart.name)
    private readonly cartModel: SoftDeleteModel<CartDocument>,
    @InjectModel(Payment.name)
    private readonly paymentModel: SoftDeleteModel<PaymentDocument>,
    @InjectModel(Promotion.name)
    private readonly promotionModel: SoftDeleteModel<PromotionDocument>,
    @InjectModel(WarrantyPolicy.name)
    private readonly warrantyModel: SoftDeleteModel<WarrantyPolicyDocument>,
    @InjectModel(User.name)
    private readonly userModel: SoftDeleteModel<UserDocument>,
    @InjectModel(Branch.name)
    private readonly branchModel: SoftDeleteModel<BranchDocument>,
    @InjectConnection()
    private readonly connection: Connection,
    private readonly inventoryService: InventoryService,
    private readonly cartService: CartService,
    private readonly userService: UserService,
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
    private readonly redisLockService: RedisLockService,
  ) {}

  private extractStockItems(items: any[]): StockReservationItem[] {
    return (items || []).map((item) => ({
      branchId: item.branch?._id
        ? item.branch._id.toString()
        : item.branch?.toString(),
      productId: item.product?._id
        ? item.product._id.toString()
        : item.product?.toString(),
      variantId: item.variant?._id
        ? item.variant._id.toString()
        : item.variant?.toString(),
      variantColor: item.variantColor || item.color || '',
      quantity: Number(item.quantity),
    }));
  }

  private isStandaloneTransactionError(error: any): boolean {
    const message = error?.message || '';
    return (
      error?.code === 20 ||
      error?.codeName === 'IllegalOperation' ||
      /Transaction numbers are only allowed on a replica set/i.test(message)
    );
  }

  /**
   * Chạy critical section trong MongoDB Multi-Document Transaction (khi dùng Replica Set / Atlas).
   * Nếu môi trường local dùng MongoDB standalone (không hỗ trợ transaction), tự động fallback
   * sang chế độ `session = undefined` (vẫn an toàn 100% nhờ Redis Lock + Atomic Conditional Update
   * + Compensating Saga Rollback).
   */
  private async runInTransactionOrFallback<T>(
    work: (session?: ClientSession) => Promise<T>,
  ): Promise<T> {
    if (
      this.transactionsSupported === false ||
      typeof this.connection?.startSession !== 'function'
    ) {
      return work(undefined);
    }

    let session: ClientSession;
    try {
      session = await this.connection.startSession();
    } catch {
      this.transactionsSupported = false;
      return work(undefined);
    }

    try {
      let result: T;
      await session.withTransaction(async () => {
        result = await work(session);
      });
      this.transactionsSupported = true;
      return result;
    } catch (error) {
      if (this.isStandaloneTransactionError(error)) {
        this.transactionsSupported = false;
        this.logger.warn(
          'MongoDB standalone detected (no replica set). Falling back to Atomic Update + Compensating Saga Rollback.',
        );
        return work(undefined);
      }
      throw error;
    } finally {
      await session.endSession();
    }
  }

  private async geocodeAddress(address: string): Promise<number[] | null> {
    const API_KEY = this.configService.get<string>('GEOAPIFY_SECRET_KEY');

    if (!API_KEY) {
      console.error('GEOAPIFY_SECRET_KEY chưa được cài đặt.');
      return null;
    }
    const url = `https://api.geoapify.com/v1/geocode/search?text=${encodeURIComponent(
      address,
    )}&apiKey=${API_KEY}&limit=1&lang=vi`;

    try {
      const response = await firstValueFrom(this.httpService.get(url));
      const features = response.data.features;

      if (features && features.length > 0) {
        return features[0].geometry.coordinates;
      }
      return null;
    } catch (error) {
      console.error('Lỗi Geocoding (Geoapify):', error.message);
      return null;
    }
  }

  async create(createOrderDto: CreateOrderDto, user: IUser) {
    // 1. Kiểm tra quyền chi nhánh nếu là nhân viên
    if (user.role === RolesUser.Staff) {
      if (!user.branch) {
        throw new ForbiddenException('Bạn chưa được gán chi nhánh!');
      }
      const hasBranch = createOrderDto.items?.some(
        (item) => item.branch !== user.branch,
      );
      if (hasBranch) {
        throw new ForbiddenException(
          'Bạn chỉ có quyền tạo đơn tại chi nhánh của mình!',
        );
      }
    }

    // 2. Lấy items từ giỏ hàng hoặc từ DTO (mua ngay / POS)
    let itemsToOrder: any[] = [];
    const orderSource =
      createOrderDto.source ||
      (createOrderDto.items && createOrderDto.items.length > 0
        ? OrderSource.POS
        : OrderSource.FROM_CART);

    if (!createOrderDto.items || createOrderDto.items.length === 0) {
      const userCart = await this.cartModel.findOne({ user: user._id });
      if (!userCart || userCart.items.length === 0) {
        throw new HttpException(
          {
            statusCode: HttpStatus.BAD_REQUEST,
            message: 'Giỏ hàng của bạn đang trống!',
          },
          HttpStatus.BAD_REQUEST,
        );
      }

      itemsToOrder = userCart.items.map((item) => ({
        product: item.product.toString(),
        quantity: item.quantity,
        variant: item.variant.toString(),
        color: item.color,
        variantColor: item.color,
        price: item.price,
        branch: item.branch.toString(),
      }));
    } else {
      itemsToOrder = createOrderDto.items.map((item) => ({
        ...item,
        variantColor: item.variantColor || item.color || '',
      }));
    }

    if (itemsToOrder.length === 0) {
      throw new BadRequestException('Đơn hàng phải có ít nhất 1 sản phẩm!');
    }

    // Gộp các item trùng (cùng product + variant + màu + chi nhánh + đơn giá) thành 1 dòng với tổng số lượng
    const mergedItemsMap = new Map<string, any>();
    for (const item of itemsToOrder) {
      const productId = item.product?._id
        ? item.product._id.toString()
        : String(item.product || '');
      const variantId = item.variant?._id
        ? item.variant._id.toString()
        : String(item.variant || '');
      const branchId = item.branch?._id
        ? item.branch._id.toString()
        : String(item.branch || '');
      const normalizedColor = (item.variantColor || item.color || '')
        .trim()
        .toLowerCase();
      const price = Number(item.price || 0);
      const mergeKey = `${productId}::${variantId}::${normalizedColor}::${branchId}::${price}`;

      if (mergedItemsMap.has(mergeKey)) {
        mergedItemsMap.get(mergeKey).quantity += Number(item.quantity || 0);
      } else {
        mergedItemsMap.set(mergeKey, {
          ...item,
          quantity: Number(item.quantity || 0),
        });
      }
    }
    itemsToOrder = Array.from(mergedItemsMap.values());

    // Chuẩn hóa danh sách trừ kho & validate số lượng trước khi lấy lock
    const stockItems = this.inventoryService.normalizeAndSortItems(
      this.extractStockItems(itemsToOrder),
    );
    const lockKeys = this.inventoryService.getStockLockKeys(stockItems);

    // 3. Đọc dữ liệu phụ trợ & gọi API bên ngoài (Geocode) TRƯỚC KHI giữ lock / mở transaction
    // nhằm tránh giữ khóa quá lâu gây nghẽn cổ chai.
    const findUser = await this.userModel.findById(user._id);
    const phone = findUser?.phone || '';
    createOrderDto.phone = createOrderDto.phone || phone;

    const firstBranchId = itemsToOrder[0].branch;
    const orderBranch = await this.branchModel
      .findById(firstBranchId)
      .select('name address location');
    if (!orderBranch) {
      throw new NotFoundException(
        `Không tìm thấy chi nhánh với ID ${firstBranchId}`,
      );
    }
    if (
      !orderBranch.location ||
      !orderBranch.location.coordinates ||
      orderBranch.location.coordinates.length !== 2
    ) {
      throw new BadRequestException(
        `Chi nhánh ${orderBranch.name} chưa được thiết lập vị trí (location). Không thể tạo tracking.`,
      );
    }

    const initialLocation = orderBranch.location;
    const initialAddress = orderBranch.address || orderBranch.name;
    const initialTrackingEntry = {
      location: initialLocation,
      address: initialAddress,
      status: OrderStatus.PENDING,
      timestamp: new Date(),
    };

    let recipientLocationData = null;
    const recipientAddress = createOrderDto.recipient?.address;
    if (recipientAddress) {
      const coordinates = await this.geocodeAddress(recipientAddress);

      if (coordinates) {
        recipientLocationData = {
          type: 'Point',
          coordinates: coordinates,
        };
      } else {
        console.warn(`Không thể geocode địa chỉ: ${recipientAddress}`);
      }
    }

    // 4. Tính tổng tiền và áp dụng promotion
    let totalPrice = 0;
    let totalPriceWithPromotion = 0;
    const appliedPromotions = [];

    for (const item of itemsToOrder) {
      totalPrice += item.price * item.quantity;
    }

    const currentDate = new Date();
    const activePromotions = await this.promotionModel
      .find({
        isActive: true,
        $or: [
          { startDate: { $lte: currentDate }, endDate: { $gte: currentDate } },
          { startDate: { $exists: false }, endDate: { $exists: false } },
        ],
      })
      .sort({ value: -1 });

    let finalDiscount = 0;
    for (const promotion of activePromotions) {
      let isEligible = true;

      if (promotion.conditions) {
        if (
          promotion.conditions.minOrder &&
          totalPrice < promotion.conditions.minOrder
        ) {
          isEligible = false;
        }

        if (
          promotion.conditions.payment &&
          createOrderDto.paymentMethod?.toLocaleLowerCase() !==
            promotion.conditions.payment.toLocaleLowerCase()
        ) {
          isEligible = false;
        }
      }

      if (isEligible) {
        let discountAmount = 0;

        if (promotion.valueType === 'fixed') {
          discountAmount = promotion.value;
        } else if (promotion.valueType === 'percent') {
          discountAmount = (totalPrice * promotion.value) / 100;
        }

        if (discountAmount > finalDiscount) {
          finalDiscount = discountAmount;
          appliedPromotions.length = 0;
          appliedPromotions.push({
            promotionId: promotion._id,
            title: promotion.title,
            valueType: promotion.valueType,
            value: promotion.value,
            discountAmount: discountAmount,
          });
        }

        break;
      }
    }

    totalPriceWithPromotion = Math.max(0, totalPrice - finalDiscount);

    // Đơn thanh toán online (VNPay, MoMo, Bank...) sẽ giữ hàng tối đa 15 phút
    const isOnlinePayment =
      createOrderDto.paymentMethod?.toLowerCase() !== PaymentMethod.CASH;
    const expiresAt = isOnlinePayment
      ? new Date(Date.now() + ONLINE_ORDER_RESERVATION_TTL_MS)
      : null;

    const actor: StockActor = {
      name: user.name,
      email: user.email,
    };

    // 5. Critical Section: Khóa phân tán Redis (đã sort key chống deadlock)
    //    + MongoDB Transaction (hoặc Atomic Conditional Update + Compensating Rollback)
    const newOrder = await this.redisLockService.withLocks(
      lockKeys,
      async () => {
        return this.runInTransactionOrFallback(async (session) => {
          let stockReserved = false;
          let createdOrderId: any = null;
          let createdPaymentId: any = null;

          try {
            // 5a. Giữ/trừ tồn kho nguyên tử NGAY LÚC TẠO ĐƠN
            await this.inventoryService.reserveStockAtomic(stockItems, actor, {
              source: TransactionSource.ORDER,
              session,
              skipLock: true, // đã giữ khóa sorted ở lớp ngoài
              recordMovement: false, // sẽ ghi movement gắn relatedId = newOrder._id
            });
            stockReserved = true;

            // 5b. Tạo Order với cờ stockDeducted = true
            const orderPayload = {
              phone: createOrderDto.phone,
              items: itemsToOrder,
              recipient: createOrderDto?.recipient || {
                name: findUser?.name,
                phone: createOrderDto.phone || findUser?.phone || '',
              },
              buyer: createOrderDto.buyer || {
                name: findUser?.name,
                phone: findUser?.phone || '',
              },
              totalPrice: totalPriceWithPromotion,
              discountAmount: finalDiscount,
              appliedPromotions: appliedPromotions,
              user: user._id,
              paymentMethod: createOrderDto.paymentMethod,
              status: OrderStatus.PENDING,
              paymentStatus: PaymentStatus.PENDING,
              stockDeducted: true,
              stockRestored: false,
              expiresAt,
              createdBy: {
                name: user.name,
                email: user.email,
              },
              source: orderSource,
              currentLocation: initialLocation,
              trackingHistory: [initialTrackingEntry],
              recipientLocation: recipientLocationData,
            };

            const createdOrderResult = session
              ? await this.orderModel.create([orderPayload], { session })
              : [await this.orderModel.create(orderPayload)];
            const createdOrder = createdOrderResult[0];
            createdOrderId = createdOrder._id;

            // 5c. Tạo Payment tương ứng
            const paymentPayload = {
              order: createdOrder._id,
              user: user._id,
              amount: totalPriceWithPromotion,
              payType: createOrderDto.paymentMethod,
              status: PaymentStatus.PENDING,
              paymentTime:
                createOrderDto.paymentStatus === PaymentStatus.COMPLETED
                  ? new Date()
                  : undefined,
            };

            const createdPaymentResult = session
              ? await this.paymentModel.create([paymentPayload], { session })
              : [await this.paymentModel.create(paymentPayload)];
            const createdPayment = createdPaymentResult[0];
            createdPaymentId = createdPayment._id;

            // 5d. Gắn payment vào order
            createdOrder.payment = createdPayment._id;
            await createdOrder.save(session ? { session } : undefined);

            // 5e. Ghi lịch sử xuất kho gắn với mã đơn hàng
            await this.inventoryService.recordStockMovements(
              TransactionType.EXPORT,
              stockItems,
              actor,
              {
                source: TransactionSource.ORDER,
                relatedId: createdOrder._id.toString(),
                session,
              },
            );

            return createdOrder;
          } catch (error) {
            // Compensating Rollback (Saga) khi chạy không có DB Transaction
            if (!session) {
              if (createdPaymentId) {
                await this.paymentModel
                  .deleteOne({ _id: createdPaymentId })
                  .catch((e) =>
                    this.logger.error(
                      `Rollback xóa Payment ${createdPaymentId} thất bại: ${e.message}`,
                    ),
                  );
              }
              if (createdOrderId) {
                await this.orderModel
                  .deleteOne({ _id: createdOrderId })
                  .catch((e) =>
                    this.logger.error(
                      `Rollback xóa Order ${createdOrderId} thất bại: ${e.message}`,
                    ),
                  );
              }
              if (stockReserved) {
                await this.inventoryService
                  .releaseStockAtomic(stockItems, actor, {
                    source: TransactionSource.CANCELLED,
                    skipLock: true,
                    recordMovement: false,
                  })
                  .catch((e) =>
                    this.logger.error(
                      `CRITICAL: Rollback tồn kho sau lỗi tạo đơn thất bại: ${e.message}`,
                    ),
                  );
              }
            }
            throw error;
          }
        });
      },
    );

    // 6. Nếu là đặt hàng từ giỏ thì xóa giỏ hàng (ngoài critical section)
    if (
      orderSource === OrderSource.ONLINE ||
      orderSource === OrderSource.FROM_CART
    ) {
      await this.cartService.remove(user).catch((e) => {
        this.logger.warn(
          `Không thể làm trống giỏ hàng cho user ${user._id}: ${e.message}`,
        );
      });
    }

    return newOrder;
  }

  async findTrackingDetails(orderId: string) {
    const order = await this.orderModel
      .findById(orderId)
      .select('trackingHistory recipientLocation recipient.address status');

    if (!order) {
      throw new NotFoundException('Không tìm thấy đơn hàng');
    }

    return {
      trackingHistory: order.trackingHistory,
      recipientLocation: order.recipientLocation,
      recipientAddress: order.recipient?.address,
      status: order.status,
    };
  }

  async findLatestTrackingForUser(userId: string) {
    const order = await this.orderModel
      .findOne({
        user: userId,
        status: OrderStatus.SHIPPING,
      })
      .sort({ createdAt: -1 });

    if (!order) {
      throw new NotFoundException('Không tìm thấy đơn hàng nào đang giao.');
    }

    if (!order.currentLocation || !order.currentLocation.coordinates) {
      throw new NotFoundException('Đơn hàng chưa có thông tin vị trí.');
    }

    return order.currentLocation;
  }

  findAllByCustomer(user: IUser) {
    return this.orderModel
      .find({ user: user._id })
      .populate({
        path: 'items.product',
        select: 'name galleryImages',
      })
      .populate({
        path: 'items.variant',
        select: 'name memory color',
      })
      .populate({
        path: 'items.branch',
        select: 'name',
      })
      .sort({ createdAt: -1 });
  }

  findAllByStaff(user: IUser) {
    switch (user.role) {
      case RolesUser.Admin:
        return this.orderModel
          .find()
          .populate({ path: 'items.branch', select: 'name' })
          .populate({ path: 'items.product', select: 'name galleryImages' })
          .populate({ path: 'items.variant', select: 'name memory color' })
          .sort({ createdAt: -1 });

      case RolesUser.Staff:
        return this.orderModel
          .find({ branch: user.branch })
          .populate({ path: 'items.branch', select: 'name' })
          .populate({ path: 'items.product', select: 'name galleryImages' })
          .populate({ path: 'items.variant', select: 'name memory color' })
          .sort({ createdAt: -1 });

      default:
        throw new ForbiddenException('Bạn không có quyền truy cập!');
    }
  }

  findOne(id: number) {
    return this.orderModel
      .findById(id)
      .populate('items.product')
      .populate('items.variant');
  }

  private async resolveActor(user: any): Promise<StockActor> {
    if (user?.email && user?.name) {
      return { email: user.email, name: user.name };
    }
    const userId = user?._id ? user._id.toString() : user?.toString();
    if (userId) {
      try {
        const userInfor = await this.userService.findOne(userId);
        if (userInfor) {
          return { email: userInfor.email, name: userInfor.name };
        }
      } catch {
        // Bỏ qua nếu không tìm thấy user
      }
    }
    return { email: 'system@techshop.local', name: 'System' };
  }

  /**
   * Cập nhật trạng thái đơn hàng an toàn (Idempotent & không trừ/hoàn kho trùng).
   */
  async update(id: string, updateOrderDto: UpdateOrderDto, user: any) {
    const actor = await this.resolveActor(user);

    const updateFields: Record<string, any> = {};
    if (updateOrderDto.status !== undefined) {
      updateFields.status = updateOrderDto.status;
    }
    if (updateOrderDto.paymentStatus !== undefined) {
      updateFields.paymentStatus = updateOrderDto.paymentStatus;
      if (updateOrderDto.paymentStatus === PaymentStatus.COMPLETED) {
        updateFields.expiresAt = null;
      }
    }

    // Case 1: Hủy đơn → hoàn kho đúng 1 lần bằng cờ nguyên tử `stockRestored`
    if (updateOrderDto.status === OrderStatus.CANCELLED) {
      const claimedForRestore = await this.orderModel.findOneAndUpdate(
        {
          _id: id,
          stockDeducted: true,
          stockRestored: { $ne: true },
        },
        {
          $set: {
            ...updateFields,
            status: OrderStatus.CANCELLED,
            stockRestored: true,
            expiresAt: null,
          },
        },
        { new: false },
      );

      if (claimedForRestore) {
        await this.inventoryService.releaseStockAtomic(
          this.extractStockItems(claimedForRestore.items),
          actor,
          {
            source: TransactionSource.CANCELLED,
            relatedId: id,
          },
        );
        return 'Update order successfully';
      }

      const fallbackUpdated = await this.orderModel.findByIdAndUpdate(
        id,
        { $set: { ...updateFields, expiresAt: null } },
        { new: true },
      );
      if (!fallbackUpdated) {
        throw new HttpException(
          {
            statusCode: HttpStatus.NOT_FOUND,
            message: 'Đơn hàng không tồn tại',
          },
          HttpStatus.NOT_FOUND,
        );
      }
      return 'Update order successfully';
    }

    // Case 2: Chuyển sang DELIVERED → chỉ cộng soldCount 1 lần, KHÔNG trừ kho lại
    // nếu đơn đã được giữ/trừ kho ngay lúc đặt (`stockDeducted === true`).
    if (updateOrderDto.status === OrderStatus.DELIVERED) {
      const previousOrder = await this.orderModel.findOneAndUpdate(
        { _id: id, status: { $ne: OrderStatus.DELIVERED } },
        { $set: { ...updateFields, expiresAt: null } },
        { new: false },
      );

      if (!previousOrder) {
        const existing = await this.orderModel.findById(id);
        if (!existing) {
          throw new HttpException(
            {
              statusCode: HttpStatus.NOT_FOUND,
              message: 'Đơn hàng không tồn tại',
            },
            HttpStatus.NOT_FOUND,
          );
        }
        // Đơn đã ở trạng thái DELIVERED từ trước → chỉ cập nhật paymentStatus nếu có
        if (updateOrderDto.paymentStatus !== undefined) {
          await this.orderModel.findByIdAndUpdate(id, {
            $set: { paymentStatus: updateOrderDto.paymentStatus },
          });
        }
        return 'Update order successfully';
      }

      // Tương thích ngược: chỉ trừ kho cho các đơn cũ (tạo trước khi có cơ chế reserve)
      if (!previousOrder.stockDeducted) {
        await this.inventoryService.reserveStockAtomic(
          this.extractStockItems(previousOrder.items),
          actor,
          {
            source: TransactionSource.ORDER,
            relatedId: id,
          },
        );
        await this.orderModel.updateOne(
          { _id: id },
          { $set: { stockDeducted: true } },
        );
      }

      for (const item of previousOrder.items) {
        await this.productModel.updateOne(
          { _id: item.product },
          { $inc: { soldCount: item.quantity } },
        );
      }

      return 'Update order successfully';
    }

    // Case 3: Cập nhật thông thường khác
    const updatedOrder = await this.orderModel.findByIdAndUpdate(
      id,
      { $set: updateFields },
      { new: true },
    );
    if (!updatedOrder) {
      throw new HttpException(
        {
          statusCode: HttpStatus.NOT_FOUND,
          message: 'Đơn hàng không tồn tại',
        },
        HttpStatus.NOT_FOUND,
      );
    }

    return 'Update order successfully';
  }

  /**
   * Xử lý idempotent khi cổng thanh toán (VNPay) báo thành công.
   * Ngăn việc thanh toán đè lên đơn đã bị hủy/hết hạn giữ hàng.
   */
  async handlePaymentSuccess(orderId: string) {
    const updated = await this.orderModel.findOneAndUpdate(
      {
        _id: orderId,
        status: { $ne: OrderStatus.CANCELLED },
      },
      {
        $set: {
          paymentStatus: PaymentStatus.COMPLETED,
          expiresAt: null,
        },
      },
      { new: true },
    );

    if (!updated) {
      this.logger.error(
        `CRITICAL: Nhận callback thanh toán thành công cho đơn ${orderId} nhưng đơn đã bị hủy/hết hạn (cần đối soát hoàn tiền).`,
      );
    }
    return updated;
  }

  /**
   * Xử lý idempotent khi thanh toán thất bại: hủy đơn và hoàn kho đúng 1 lần.
   */
  async handlePaymentFailure(orderId: string) {
    const claimed = await this.orderModel.findOneAndUpdate(
      {
        _id: orderId,
        status: OrderStatus.PENDING,
        paymentStatus: PaymentStatus.PENDING,
      },
      {
        $set: {
          status: OrderStatus.CANCELLED,
          paymentStatus: PaymentStatus.FAILED,
          stockRestored: true,
          expiresAt: null,
        },
      },
      { new: false },
    );

    if (claimed && claimed.stockDeducted && !claimed.stockRestored) {
      await this.inventoryService.releaseStockAtomic(
        this.extractStockItems(claimed.items),
        { email: 'system@techshop.local', name: 'Payment Failure Handler' },
        {
          source: TransactionSource.CANCELLED,
          relatedId: orderId,
        },
      );
    }

    return claimed;
  }

  async remove(id: string) {
    return this.orderModel.findByIdAndDelete(id).then((result) => {
      if (!result) {
        throw new HttpException(
          {
            statusCode: HttpStatus.NOT_FOUND,
            message: 'Đơn hàng không tồn tại',
          },
          HttpStatus.NOT_FOUND,
        );
      }
      return { message: 'Đơn hàng đã được xóa thành công' };
    });
  }

  /**
   * Hủy đơn hàng nguyên tử: chống race condition khi user bấm hủy 2 lần song song
   * hoặc bấm hủy đúng lúc thanh toán thành công / cron job hết hạn chạy.
   */
  async cancelOrder(id: string, user: IUser) {
    const previousOrder = await this.orderModel.findOneAndUpdate(
      {
        _id: id,
        user: user._id,
        status: {
          $nin: [
            OrderStatus.CANCELLED,
            OrderStatus.DELIVERED,
            OrderStatus.RETURNED,
          ],
        },
        paymentStatus: {
          $nin: [
            PaymentStatus.COMPLETED,
            PaymentStatus.CANCELLED,
            PaymentStatus.REFUNDED,
            PaymentStatus.EXPIRED,
          ],
        },
      },
      {
        $set: {
          status: OrderStatus.CANCELLED,
          paymentStatus: PaymentStatus.CANCELLED,
          stockRestored: true,
          expiresAt: null,
        },
      },
      { new: false },
    );

    if (!previousOrder) {
      const existingOrder = await this.orderModel.findById(id);
      if (!existingOrder) {
        throw new HttpException(
          {
            statusCode: HttpStatus.NOT_FOUND,
            message: 'Đơn hàng không tồn tại',
          },
          HttpStatus.NOT_FOUND,
        );
      }

      if (existingOrder.user.toString() !== user._id.toString()) {
        throw new HttpException(
          {
            statusCode: HttpStatus.FORBIDDEN,
            message: 'Bạn không có quyền hủy đơn hàng này',
          },
          HttpStatus.FORBIDDEN,
        );
      }

      throw new HttpException(
        {
          statusCode: HttpStatus.BAD_REQUEST,
          message: 'Không thể hủy đơn hàng ở trạng thái hiện tại!',
        },
        HttpStatus.BAD_REQUEST,
      );
    }

    // Chỉ request thắng cuộc atomic update ở trên mới được hoàn trả tồn kho
    if (previousOrder.stockDeducted && !previousOrder.stockRestored) {
      await this.inventoryService.releaseStockAtomic(
        this.extractStockItems(previousOrder.items),
        { email: user.email, name: user.name },
        {
          source: TransactionSource.CANCELLED,
          relatedId: id,
        },
      );
    }

    if (previousOrder.payment) {
      await this.paymentModel.findByIdAndUpdate(previousOrder.payment, {
        status: PaymentStatus.CANCELLED,
      });
    }

    return { message: 'Đơn hàng đã được hủy thành công' };
  }

  /**
   * Cron job chạy mỗi phút: tự động hủy & nhả tồn kho cho các đơn thanh toán online
   * (VNPay/MoMo/Bank) quá hạn 15 phút nhưng chưa thanh toán — chống tấn công giữ hàng (Inventory Hoarding).
   *
   * An toàn khi chạy nhiều instance server song song nhờ cơ chế atomic claim
   * (`findOneAndUpdate` với `stockRestored: { $ne: true }`).
   */
  @Cron(CronExpression.EVERY_MINUTE)
  async releaseExpiredOrders(): Promise<number> {
    const now = new Date();
    const expiredCandidates = await this.orderModel
      .find({
        status: OrderStatus.PENDING,
        paymentStatus: PaymentStatus.PENDING,
        expiresAt: { $ne: null, $lte: now },
        stockDeducted: true,
        stockRestored: { $ne: true },
      })
      .limit(50)
      .select('_id')
      .lean();

    let releasedCount = 0;

    for (const candidate of expiredCandidates) {
      const claimed = await this.orderModel.findOneAndUpdate(
        {
          _id: candidate._id,
          status: OrderStatus.PENDING,
          paymentStatus: PaymentStatus.PENDING,
          expiresAt: { $ne: null, $lte: now },
          stockDeducted: true,
          stockRestored: { $ne: true },
        },
        {
          $set: {
            status: OrderStatus.CANCELLED,
            paymentStatus: PaymentStatus.EXPIRED,
            stockRestored: true,
            expiresAt: null,
          },
        },
        { new: false },
      );

      if (!claimed) {
        // Một instance khác hoặc callback thanh toán đã xử lý đơn này trước
        continue;
      }

      try {
        await this.inventoryService.releaseStockAtomic(
          this.extractStockItems(claimed.items),
          { email: 'system@techshop.local', name: 'Auto-Expire Order Cron' },
          {
            source: TransactionSource.CANCELLED,
            relatedId: claimed._id.toString(),
          },
        );

        if (claimed.payment) {
          await this.paymentModel.findOneAndUpdate(
            { _id: claimed.payment, status: PaymentStatus.PENDING },
            { $set: { status: PaymentStatus.EXPIRED } },
          );
        }

        releasedCount++;
        this.logger.log(
          `Đã tự động hủy và hoàn tồn kho cho đơn quá hạn ${claimed._id}`,
        );
      } catch (error) {
        this.logger.error(
          `Lỗi khi hoàn tồn kho cho đơn quá hạn ${claimed._id}: ${(error as Error).message}`,
        );
      }
    }

    return releasedCount;
  }

  async requestReturn(
    orderId: string,
    dto: {
      returnReason: string;
    },
  ) {
    const order = await this.orderModel.findOneAndUpdate(
      { _id: orderId, isReturned: { $ne: true } },
      {
        $set: {
          isReturned: true,
          returnReason: dto.returnReason,
          returnStatus: 'requested',
        },
      },
      { new: true },
    );

    if (!order) {
      const existing = await this.orderModel.findById(orderId);
      if (!existing) throw new NotFoundException('Không tìm thấy đơn hàng');
      throw new BadRequestException('Đơn hàng đã có yêu cầu trả hàng trước đó');
    }

    return { message: 'Yêu cầu trả hàng đã được gửi', order };
  }

  async confirmReturn(orderId: string, returnStatus: string, user: IUser) {
    const processedBy = {
      name: user.name,
      email: user.email,
    };

    if (returnStatus === 'completed') {
      // Atomic guard: chỉ hoàn kho trả hàng đúng 1 lần dù admin bấm trùng
      const claimed = await this.orderModel.findOneAndUpdate(
        {
          _id: orderId,
          isReturned: true,
          returnStatus: { $ne: 'completed' },
        },
        {
          $set: {
            returnStatus: 'completed',
            status: OrderStatus.RETURNED,
            paymentStatus: PaymentStatus.REFUNDED,
            returnProcessedBy: processedBy,
            stockRestored: true,
          },
        },
        { new: true },
      );

      if (!claimed) {
        const existing = await this.orderModel.findById(orderId);
        if (!existing) throw new NotFoundException('Không tìm thấy đơn hàng');
        if (!existing.isReturned) {
          throw new BadRequestException(
            'Đơn hàng này chưa có yêu cầu trả hàng',
          );
        }
        throw new ConflictException(
          'Yêu cầu trả hàng này đã được hoàn tất trước đó',
        );
      }

      if (claimed.payment) {
        await this.paymentModel.findByIdAndUpdate(claimed.payment, {
          $set: { status: PaymentStatus.REFUNDED, refundTime: new Date() },
        });
      }

      await this.inventoryService.releaseStockAtomic(
        this.extractStockItems(claimed.items),
        processedBy,
        {
          source: TransactionSource.RETURN,
          relatedId: orderId,
        },
      );

      return { message: `Đã ${returnStatus} yêu cầu trả hàng`, order: claimed };
    }

    const order = await this.orderModel.findById(orderId);
    if (!order) throw new NotFoundException('Không tìm thấy đơn hàng');

    if (!order.isReturned) {
      throw new BadRequestException('Đơn hàng này chưa có yêu cầu trả hàng');
    }

    order.returnStatus = returnStatus;

    if (returnStatus === 'approved') {
      order.paymentStatus = PaymentStatus.REFUNDED;
      order.status = OrderStatus.RETURNED;
    }

    if (returnStatus === 'rejected') {
      order.isReturned = false;
    }

    order.returnProcessedBy = processedBy;

    await order.save();
    return { message: `Đã ${returnStatus} yêu cầu trả hàng`, order };
  }
}
