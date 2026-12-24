import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { InjectModel } from '@nestjs/mongoose';
import { Category, CategoryDocument } from './schemas/category.schema';
import { SoftDeleteModel } from 'soft-delete-plugin-mongoose';
import { CloundinaryService } from 'src/cloundinary/cloundinary.service';
import slugify from 'slugify';

@Injectable()
export class CategoryService {
  constructor(
    @InjectModel(Category.name)
    private categoryModel: SoftDeleteModel<CategoryDocument>,
    private readonly cloudinaryService: CloundinaryService,
  ) {}
  async create(createCategoryDto: CreateCategoryDto) {
    const existingCategory = await this.categoryModel
      .findOne({
        name: createCategoryDto.name,
      })
      .lean();
    if (existingCategory) {
      throw new Error(
        `Category with name ${createCategoryDto.name} already exists`,
      );
    }

    const slug = slugify(createCategoryDto.name, {
      lower: true,
      strict: true,
      locale: 'vi',
    });
    return this.categoryModel.create({ ...createCategoryDto, slug });
  }

  findAll() {
    return this.categoryModel.find().sort({ createdAt: -1 }).lean();
  }

  findOne(id: string) {
    return this.categoryModel.findById(id);
  }

  async update(id: string, updateCategoryDto: UpdateCategoryDto) {
    const existingCategory = await this.categoryModel.findById(id).lean();
    if (!existingCategory) {
      throw new NotFoundException(`Category with id ${id} does not exist`);
    }

    const result = await this.categoryModel
      .findByIdAndUpdate(
        id,
        { $set: updateCategoryDto },
        {
          new: true, // Trả về dữ liệu đã cập nhật
          runValidators: true,
        },
      )
      .lean(); // Trả về plain object nếu bạn không cần document Mongoose

    if (
      existingCategory.logo &&
      updateCategoryDto.logo !== undefined &&
      updateCategoryDto.logo !== existingCategory.logo
    ) {
      await this.cloudinaryService.deleteImageSafely(existingCategory.logo);
    }

    return result;
  }

  async remove(id: string) {
    const existingCategory = await this.categoryModel.findById(id).lean();
    if (!existingCategory) {
      throw new ConflictException(`Category with id ${id} does not exist`);
    }
    const result = await this.categoryModel.deleteOne({ _id: id });
    if (result.deletedCount === 0) {
      throw new NotFoundException(`Category with id ${id} does not exist`);
    }
    if (existingCategory.logo) {
      await this.cloudinaryService.deleteImageSafely(existingCategory.logo);
    }
    return { message: 'Category deleted successfully' };
  }
}
