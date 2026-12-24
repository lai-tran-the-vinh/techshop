import { Injectable } from '@nestjs/common';
import { CreateBrandDto } from './dto/create-brand.dto';
import { UpdateBrandDto } from './dto/update-brand.dto';
import { InjectModel } from '@nestjs/mongoose';
import { Brand, BrandDocument } from './schemas/brand.schema';
import { SoftDeleteModel } from 'soft-delete-plugin-mongoose';
import { CloundinaryService } from 'src/cloundinary/cloundinary.service';

@Injectable()
export class BrandService {
  constructor(
    @InjectModel(Brand.name)
    private brandModel: SoftDeleteModel<BrandDocument>,
    private readonly cloudinaryService: CloundinaryService,
  ) {}

  create(createBrandDto: CreateBrandDto) {
    return this.brandModel.create(createBrandDto);
  }

  findAll() {
    return this.brandModel.find().lean();
  }

  async findOne(id: string) {
    return this.brandModel
      .findById(id)
      .exec()
      .then((brand) => {
        if (!brand) {
          throw new Error(`Brand with id ${id} not found`);
        }
        return brand;
      });
  }

  async update(id: string, updateBrandDto: UpdateBrandDto) {
    const existingBrand = await this.brandModel.findById(id).lean();
    if (!existingBrand) {
      throw new Error(`Brand with id ${id} does not exist`);
    }
    const result = await this.brandModel.updateOne(
      { _id: id },
      { $set: updateBrandDto },
      { new: true, runValidators: true },
    );

    if (
      existingBrand.logo &&
      updateBrandDto.logo !== undefined &&
      updateBrandDto.logo !== existingBrand.logo
    ) {
      await this.cloudinaryService.deleteImageSafely(existingBrand.logo);
    }

    return result;
  }

  async remove(id: string) {
    const existingBrand = await this.brandModel.findById(id).lean();
    const result = await this.brandModel.deleteOne({ _id: id });
    if (result.deletedCount === 0) {
      throw new Error(`Brand with id ${id} does not exist`);
    }
    if (existingBrand?.logo) {
      await this.cloudinaryService.deleteImageSafely(existingBrand.logo);
    }
    return { message: 'Brand deleted successfully' };
  }
}
