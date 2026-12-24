import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { v2 as cloudinary } from 'cloudinary';

@Injectable()
export class CloundinaryService {
  private readonly logger = new Logger(CloundinaryService.name);

  extractPublicId(url?: string | null): string | null {
    if (!url || typeof url !== 'string') return null;
    const trimmed = url.trim();
    if (!trimmed.includes('res.cloudinary.com')) return null;

    const cloudName = process.env.CLOUDINARY_NAME;
    if (cloudName && !trimmed.includes(`res.cloudinary.com/${cloudName}/`)) {
      return null;
    }

    const uploadIdx = trimmed.indexOf('/upload/');
    if (uploadIdx === -1) return null;

    const pathPart = trimmed
      .slice(uploadIdx + '/upload/'.length)
      .split(/[?#]/)[0];

    const segments = pathPart.split('/').filter(Boolean);
    while (
      segments.length > 1 &&
      (segments[0].includes(',') || /^[a-z]{1,3}_/.test(segments[0]))
    ) {
      segments.shift();
    }
    if (segments.length > 1 && /^v\d+$/.test(segments[0])) {
      segments.shift();
    }

    if (segments.length === 0) return null;

    const publicId = segments.join('/').replace(/\.[^/.]+$/, '');
    return publicId || null;
  }

  async uploadImage(file: Express.Multer.File): Promise<any> {
    return new Promise((resolve, reject) => {
      cloudinary.uploader.upload(
        `data:${file.mimetype};base64,${file.buffer.toString('base64')}`,
        {
          folder: 'uploads',
          resource_type: 'image',
          access_mode: 'public',
          // allowed_formats: ['jpg', 'png', 'jpeg', 'gif', 'webp'],
          access_control: [],
          format: 'webp', // Chỉ định định dạng ảnh
          transformation: [{ format: 'webp' }],
        },
        (error, result) => {
          if (error) {
            console.error('Lỗi khi upload:', error);
            return reject(error);
          }
          if (result.bytes > 5 * 1024 * 1024) {
            // Giới hạn dung lượng ảnh (5MB)
            return reject(
              new Error('Dung lượng ảnh vượt quá giới hạn cho phép (5MB)'),
            );
          }
          return resolve(result);
        },
      );
    });
  }

  async getImage(url: string): Promise<string> {
    const publicId =
      this.extractPublicId(url) ||
      url.split('/').slice(-2).join('/').split('.')[0];
    return new Promise((resolve, reject) => {
      cloudinary.api.resource(publicId, (error, result) => {
        if (error) {
          console.error('Lỗi khi lấy ảnh:', error);
          return reject(error);
        }
        return resolve(result);
      });
    });
  }

  async deleteImage(url: string): Promise<string> {
    const publicId =
      this.extractPublicId(url) ||
      url.split('/').slice(-2).join('/').split('.')[0];
    return new Promise((resolve, reject) => {
      cloudinary.uploader.destroy(publicId, (error, result) => {
        if (error) {
          return reject(
            new NotFoundException('Không tìm thấy ảnh hoặc lỗi khi xóa'),
          );
        }

        if (!result || !result.result) {
          return reject(new Error('Không có kết quả trả về từ Cloudinary'));
        }
        if (result.result === 'ok') {
          this.logger.log(`Xóa ảnh thành công: ${publicId}`);
          return resolve('Xóa ảnh thành công');
        } else {
          return reject(new NotFoundException('Không thể xóa ảnh'));
        }
      });
    });
  }

  async deleteImageSafely(url?: string | null): Promise<boolean> {
    const publicId = this.extractPublicId(url);
    if (!publicId) return false;

    try {
      const result: any = await new Promise((resolve, reject) => {
        cloudinary.uploader.destroy(publicId, (error, res) => {
          if (error) return reject(error);
          return resolve(res);
        });
      });

      if (result?.result === 'ok') {
        this.logger.log(`Đã dọn ảnh trên Cloudinary: ${publicId}`);
        return true;
      }
      if (result?.result === 'not found') {
        return false;
      }
      this.logger.warn(
        `Không thể xóa ảnh Cloudinary (${publicId}): ${JSON.stringify(result)}`,
      );
      return false;
    } catch (error) {
      this.logger.warn(
        `Bỏ qua lỗi xóa ảnh Cloudinary (${publicId}): ${error?.message || error}`,
      );
      return false;
    }
  }

  async deleteImagesSafely(
    urls: Array<string | null | undefined>,
  ): Promise<void> {
    const uniqueUrls = Array.from(
      new Set(
        (urls || []).filter(
          (u): u is string => typeof u === 'string' && u.trim().length > 0,
        ),
      ),
    );
    if (uniqueUrls.length === 0) return;

    await Promise.allSettled(
      uniqueUrls.map((url) => this.deleteImageSafely(url)),
    );
  }
}
