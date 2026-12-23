import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { BannerPosition } from 'src/constant/positionBanner';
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
