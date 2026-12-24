import { Injectable } from '@nestjs/common';
import { CreateBannerDto } from './dto/create-banner.dto';
import { UpdateBannerDto } from './dto/update-banner.dto';
import { InjectModel } from '@nestjs/mongoose';
import { Banner, BannerDocument } from './schemas/banner.schema';
import { SoftDeleteModel } from 'soft-delete-plugin-mongoose';
import { CloundinaryService } from 'src/cloundinary/cloundinary.service';

@Injectable()
export class BannerService {
  constructor(
    @InjectModel(Banner.name)
    private readonly bannerModel: SoftDeleteModel<BannerDocument>,
    private readonly cloudinaryService: CloundinaryService,
  ) {}
  create(createBannerDto: CreateBannerDto) {
    const payload = {
      ...createBannerDto,
      category: createBannerDto.category || null,
    };
    return this.bannerModel.create(payload);
  }

  findAll() {
    return this.bannerModel
      .find()
      .populate('category', 'name slug')
      .sort({ priority: -1, createdAt: -1 })
      .exec();
  }

  findOne(id: string) {
    return this.bannerModel
      .findById(id)
      .populate('category', 'name slug')
      .exec();
  }

  incrementViews(id: string) {
    return this.bannerModel
      .updateOne({ _id: id }, { $inc: { views: 1 } })
      .exec();
  }

  incrementClicks(id: string) {
    return this.bannerModel
      .updateOne({ _id: id }, { $inc: { clicks: 1 } })
      .exec();
  }

  async update(id: string, updateBannerDto: UpdateBannerDto) {
    const existing = await this.bannerModel.findById(id).lean();
    const payload: Record<string, any> = { ...updateBannerDto };
    if ('category' in payload && !payload.category) {
      payload.category = null;
    }

    const result = await this.bannerModel
      .updateOne({ _id: id }, { $set: payload })
      .exec();

    if (
      existing?.imageUrl &&
      payload.imageUrl &&
      payload.imageUrl !== existing.imageUrl
    ) {
      await this.cloudinaryService.deleteImageSafely(existing.imageUrl);
    }

    return result;
  }

  async remove(id: string) {
    const existing = await this.bannerModel.findById(id).lean();
    const result = await this.bannerModel.deleteOne({ _id: id });
    if (result.deletedCount > 0 && existing?.imageUrl) {
      await this.cloudinaryService.deleteImageSafely(existing.imageUrl);
    }
    return result;
  }
}
