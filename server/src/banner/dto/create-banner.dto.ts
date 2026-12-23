export class CreateBannerDto {
  title: string;
  sectionTitle?: string;
  description: string;
  imageUrl: string;
  linkTo: string;
  position: string;
  priority: number;
  showOverlay?: boolean;
  clicks: number;
  views: number;
  isActive: boolean;
  startDate: Date;
  endDate: Date;
}
