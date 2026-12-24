import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose, { HydratedDocument } from 'mongoose';
import { BannerPosition } from 'src/constant/positionBanner';
import { Category } from 'src/category/schemas/category.schema';
export type BannerDocument = HydratedDocument<Banner>;
@Schema()
export class Banner {
  @Prop()
  title: string;
  @Prop({ default: '' })
  sectionTitle: string;
  @Prop()
  description: string;
  @Prop()
  imageUrl: string;
  @Prop()
  linkTo: string;
  @Prop({
    required: true,
    enum: BannerPosition,
  })
  position: string;

  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: Category.name,
    default: null,
  })
  category?: mongoose.Types.ObjectId | null;

  @Prop({ default: true })
  showOverlay: boolean;

  @Prop({ default: true })
  isActive: boolean;

  @Prop({ default: 0 })
  priority: number;

  @Prop({ default: 0 })
  clicks: number;

  @Prop({ default: 0 })
  views: number;

  @Prop()
  startDate: Date;
  @Prop()
  endDate: Date;
}
export const BannerSchemas = SchemaFactory.createForClass(Banner);
