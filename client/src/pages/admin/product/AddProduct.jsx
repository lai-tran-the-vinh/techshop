import { Variants, CommonInformation } from '@pages/admin/product';

import Files from '@services/files';
import Brands from '@services/brands';
import Categories from '@services/categories';
import Products from '@/services/products';

import { useAppContext } from '@contexts';
import { useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';
import {
  Button,
  Col,
  Form,
  Input,
  Row,
  Select,
  Typography,
  Upload,
  Image,
  message as antMessage,
  notification,
} from 'antd';
import {
  HiOutlineArrowUpTray,
  HiOutlineArrowLeft,
  HiOutlineChevronDown,
  HiOutlineEye,
  HiOutlineTrash,
} from 'react-icons/hi2';

const { Dragger } = Upload;

function AddProduct() {
  const queryClient = useQueryClient();
  const { message, notification } = useAppContext();
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [fieldsToShow, setFieldsToShow] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [galleryImages, setGalleryImages] = useState([]);
  const [imagesToDelete, setImagesToDelete] = useState([]);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState('');
  const [product, setProduct] = useState({
    name: '',
    description: '',
    category: '',
    brand: '',
    discount: '',
    isActive: true,
    attributes: {},
    galleryImages: [],
    variants: [
      {
        name: '',
        price: undefined,
        color: [
          {
            colorName: '',
            colorHex: '#000000',
            images: [],
          },
        ],
        memory: { ram: undefined, storage: undefined },

        weight: 0,
        isActive: true,
      },
    ],
  });

  useEffect(() => {
    document.title = 'Thêm sản phẩm';
  }, []);

  const { data: categories = [], isLoading: categoriesLoading } = useQuery({
    queryKey: queryKeys.admin.categories,
    queryFn: async () => (await Categories.getAll()) || [],
    staleTime: STALE_TIME.ADMIN,
  });

  const { data: brands = [], isLoading: brandsLoading } = useQuery({
    queryKey: queryKeys.admin.brands,
    queryFn: async () => (await Brands.getAll()) || [],
    staleTime: STALE_TIME.ADMIN,
  });

  const loading = submitting || categoriesLoading || brandsLoading;

  const onCategoryChange = (categoryId) => {
    const foundCategory = categories.find((c) => c._id === categoryId);
    setSelectedCategory(categoryId);
    form.setFieldValue('category', categoryId);
    if (foundCategory?.configFields) {
      setFieldsToShow(foundCategory.configFields);
    } else {
      setFieldsToShow({});
    }
  };

  // Hàm xử lý upload gallery images
  const beforeUpload = (file) => {
    const isImage = file.type.startsWith('image/');
    if (!isImage) {
      notification.warning({
        message: 'Chỉ có thể upload file hình ảnh!',
        duration: 4.5,
      });
      return false;
    }
    const isLt5M = file.size / 1024 / 1024 < 5;
    if (!isLt5M) {
      notification.warning({
        message: 'Kích thước file phải nhỏ hơn 5MB!',
        duration: 4.5,
      });
      return false;
    }
    return false; // Prevent auto upload
  };

  const handleGalleryImageChange = ({ fileList }) => {
    setGalleryImages(fileList);

    setProduct((prev) => ({
      ...prev,
      galleryImages: fileList
        .map((file) => file.originFileObj || file.url)
        .filter(Boolean),
    }));
  };

  const onSubmit = async () => {
    setSubmitting(true);
    message.loading('Đang thêm sản phẩm');
    try {
      // Validate form first
      await form.validateFields();

      const productToSubmit = form.getFieldsValue();

      // Đảm bảo isActive có giá trị mặc định
      if (productToSubmit.isActive === undefined) {
        productToSubmit.isActive = true;
      }

      // Auto-generate slug từ name (backend bắt buộc)
      if (productToSubmit.name) {
        productToSubmit.slug = productToSubmit.name
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/đ/g, 'd')
          .replace(/[^a-z0-9\s-]/g, '')
          .trim()
          .replace(/\s+/g, '-');
      }

      // Đảm bảo discount là số
      productToSubmit.discount = Number(productToSubmit.discount) || 0;

      // Process attributes
      productToSubmit.attributes = {
        ...productToSubmit.attributes,
        ...fieldsToShow.extraFields?.reduce((acc, field) => {
          acc[field.name] = form.getFieldValue([field.group, field.name]);
          return acc;
        }, {}),
      };

      // Upload gallery images
      if (galleryImages.length > 0) {
        const uploadedGalleryUrls = [];
        for (let i = 0; i < galleryImages.length; i++) {
          const file = galleryImages[i];
          if (file.originFileObj) {
            const imageUrl = await Files.upload(file.originFileObj);
            uploadedGalleryUrls.push(imageUrl);
          } else if (file.url) {
            uploadedGalleryUrls.push(file.url);
          }
        }
        productToSubmit.galleryImages = uploadedGalleryUrls;
      }

      // Upload variant images
      if (productToSubmit.variants && productToSubmit.variants.length > 0) {
        for (let i = 0; i < productToSubmit.variants.length; i++) {
          const variant = productToSubmit.variants[i];

          // Upload color-specific images
          if (variant.color && variant.color.length > 0) {
            for (let j = 0; j < variant.color.length; j++) {
              const color = variant.color[j];
              if (color.images && color.images.length > 0) {
                const uploadedColorImages = [];
                for (let k = 0; k < color.images.length; k++) {
                  const image = color.images[k];
                  if (image instanceof File) {
                    const imageUrl = await Files.upload(image);
                    uploadedColorImages.push(imageUrl);
                  } else if (typeof image === 'string') {
                    uploadedColorImages.push(image);
                  }
                }
                productToSubmit.variants[i].color[j].images =
                  uploadedColorImages;
              }
            }
          }
        }
      }

      console.log(
        '📦 Payload gửi lên API:',
        JSON.parse(JSON.stringify(productToSubmit)),
      );
      const addProduct = await Products.add(productToSubmit);

      if (addProduct) {
        message.destroy();
        message.success('Thêm sản phẩm thành công!');
        queryClient.invalidateQueries({
          queryKey: queryKeys.admin.productsPrefix,
        });
        queryClient.invalidateQueries({ queryKey: queryKeys.homeProducts });
        queryClient.invalidateQueries({ queryKey: ['category-products'] });
        queryClient.invalidateQueries({ queryKey: ['search'] });
        queryClient.invalidateQueries({ queryKey: ['recommendations'] });
        queryClient.invalidateQueries({
          queryKey: queryKeys.admin.dashboardPrefix,
        });
        navigate('/admin/product');
      }
    } catch (error) {
      message.destroy();
      console.error('Đã có lỗi xảy ra khi thêm sản phẩm:', error);

      if (error.errorFields && error.errorFields.length > 0) {
        message.error({
          content: 'Vui lòng kiểm tra lại thông tin đã nhập',
          key: 'adding-product',
        });
      } else {
        message.error({
          content: 'Thêm sản phẩm thất bại',
          key: 'adding-product',
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const groupTitles = {
    specifications: 'Thông số kỹ thuật',
    connectivity: 'Kết nối',
    'camera.front': 'Camera trước',
    'camera.rear': 'Camera sau',
  };

  const getBase64 = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result);
      reader.onerror = (error) => reject(error);
    });

  const handlePreview = async (file) => {
    if (!file.url && file.originFileObj) {
      file.preview = await getBase64(file.originFileObj);
    }
    setPreviewImage(file.url || file.preview);
    setPreviewOpen(true);
  };

  const renderExtraFields = (group) => {
    const fields =
      fieldsToShow.extraFields?.filter((f) => f.group === group) || [];

    const chunks = [];
    for (let i = 0; i < fields.length; i += 2) {
      chunks.push(fields.slice(i, i + 2));
    }

    return (
      <div className="mb-14 last:mb-0">
        <div className="text-[14px] font-semibold text-[#111827] mb-12">
          {groupTitles[group] || 'Thông tin bổ sung'}
        </div>
        {chunks.map((pair, index) => (
          <Row key={`${group}-row-${index}`} gutter={16}>
            {pair.map((field) => (
              <Col xs={24} md={12} key={`${group}-${field.name}`}>
                <Form.Item name={[group, field.name]} label={field.label}>
                  {field.type === 'text' || field.type === 'number' ? (
                    <Input
                      type={field.type}
                      placeholder={`Nhập ${field.label.toLowerCase()}`}
                    />
                  ) : field.type === 'select' ? (
                    <Select
                      placeholder={`Chọn ${field.label.toLowerCase()}`}
                      suffixIcon={<HiOutlineChevronDown size={15} />}
                      allowClear
                      options={(field.options || []).map((o) => ({
                        label: o,
                        value: o,
                      }))}
                    />
                  ) : field.type === 'checkbox' ? (
                    <Select
                      placeholder="Chọn Có hoặc Không"
                      suffixIcon={<HiOutlineChevronDown size={15} />}
                      allowClear
                      options={[
                        { label: 'Có', value: true },
                        { label: 'Không', value: false },
                      ]}
                    />
                  ) : null}
                </Form.Item>
              </Col>
            ))}
          </Row>
        ))}
      </div>
    );
  };

  return (
    <div className="adm-page adm-page-narrow">
      <div className="adm-header">
        <div className="adm-title-row">
          <Button
            className="adm-btn-back"
            icon={<HiOutlineArrowLeft size={17} />}
            onClick={() => navigate(-1)}
          />
          <div>
            <h1 className="adm-title">Thêm sản phẩm mới</h1>
            <p className="adm-subtitle">
              Nhập thông tin cơ bản, thông số kỹ thuật và các phiên bản sản phẩm
            </p>
          </div>
        </div>
        <div className="adm-header-actions">
          <Button
            className="adm-btn-default"
            disabled={loading}
            onClick={() => navigate(-1)}
          >
            Hủy bỏ
          </Button>
          <Button
            type="primary"
            className="adm-btn-primary"
            loading={loading}
            onClick={onSubmit}
          >
            {loading ? 'Đang lưu...' : 'Thêm sản phẩm'}
          </Button>
        </div>
      </div>

      <Form form={form} layout="vertical" autoComplete="off" className="flex flex-col gap-16">
        <div className="adm-panel-padded">
          <CommonInformation
            brands={brands}
            categories={categories}
            product={product}
            onCategoryChange={onCategoryChange}
            form={form}
          />
        </div>

        {(fieldsToShow.specifications ||
          fieldsToShow.camera ||
          fieldsToShow.connectivity) && (
          <div className="adm-panel-padded">
            {fieldsToShow.specifications && renderExtraFields('specifications')}
            {fieldsToShow.camera && (
              <>
                {renderExtraFields('camera.front')}
                {renderExtraFields('camera.rear')}
              </>
            )}
            {fieldsToShow.connectivity && renderExtraFields('connectivity')}
          </div>
        )}

        <div className="adm-panel-padded">
          <div className="text-[14px] font-semibold text-[#111827] mb-12">
            Hình ảnh sản phẩm
          </div>

          <Form.Item name="galleryImages" className="mb-0!">
            <Dragger
              fileList={galleryImages}
              onChange={handleGalleryImageChange}
              onRemove={(file) =>
                setGalleryImages((prev) =>
                  prev.filter((f) => f.uid !== file.uid),
                )
              }
              beforeUpload={beforeUpload}
              maxCount={5}
              multiple={true}
              accept="image/*"
              onPreview={(file) => handlePreview(file)}
              className="gallery-upload"
              listType="picture"
              showUploadList={{
                showPreviewIcon: true,
                showRemoveIcon: true,
                showDownloadIcon: false,
                previewIcon: <HiOutlineEye size={15} />,
                removeIcon: <HiOutlineTrash size={15} />,
              }}
            >
              <div className="flex flex-col items-center justify-center py-20">
                <HiOutlineArrowUpTray size={26} className="text-[#94a3b8] mb-8" />
                <div className="text-[#334155] text-[13.5px] font-medium">
                  Kéo thả hoặc nhấn để chọn ảnh
                </div>
                <div className="text-[#94a3b8] text-[12px] mt-4">
                  PNG, JPG tối đa 5MB (tối đa 5 ảnh)
                </div>
              </div>
            </Dragger>
            {previewImage && (
              <Image
                wrapperStyle={{ display: 'none' }}
                preview={{
                  visible: previewOpen,
                  onVisibleChange: (visible) => setPreviewOpen(visible),
                  afterOpenChange: (visible) => !visible && setPreviewImage(''),
                }}
                src={previewImage}
              />
            )}
          </Form.Item>
        </div>

        <div className="adm-panel-padded">
          <Variants
            form={form}
            product={product}
            setProduct={setProduct}
            setImagesToDelete={setImagesToDelete}
          />
        </div>

        <div className="flex items-center justify-end gap-10 pb-8">
          <Button
            className="adm-btn-default flex-1 sm:flex-none"
            disabled={loading}
            onClick={() => navigate(-1)}
          >
            Hủy bỏ
          </Button>
          <Button
            type="primary"
            className="adm-btn-primary flex-1 sm:flex-none"
            loading={loading}
            onClick={onSubmit}
          >
            {loading ? 'Đang lưu...' : 'Thêm sản phẩm'}
          </Button>
        </div>
      </Form>
    </div>
  );
}

export default AddProduct;
