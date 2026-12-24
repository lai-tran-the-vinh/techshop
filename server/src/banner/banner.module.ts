import { Module } from '@nestjs/common';
import { BannerService } from './banner.service';
import { BannerController } from './banner.controller';
import { MongooseModule } from '@nestjs/mongoose';
import { Banner, BannerSchemas } from './schemas/banner.schema';
import { Category, CategorySchema } from 'src/category/schemas/category.schema';
import { CaslModule } from 'src/casl/casl.module';
import { CloundinaryModule } from 'src/cloundinary/cloundinary.module';

@Module({
  controllers: [BannerController],
  providers: [BannerService],
  imports: [
    CaslModule,
    CloundinaryModule,
    MongooseModule.forFeature([
      { name: Banner.name, schema: BannerSchemas },
      { name: Category.name, schema: CategorySchema },
    ]),
  ],
})
export class BannerModule {}
