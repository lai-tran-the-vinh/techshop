import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Col,
  Form,
  Image,
  Input,
  Row,
  Select,
  Upload,
  message as antMessage,
} from 'antd';
import {
  HiOutlineArrowUpTray,
  HiOutlineArrowLeft,
  HiOutlineChevronDown,
  HiOutlineEye,
  HiOutlineTrash,
} from 'react-icons/hi2';
import Skeleton from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';
import Files from '@services/files';
import Brands from '@services/brands';
import Categories from '@services/categories';
import { useAppContext } from '@contexts';
import { CommonInformation, Variants } from '@pages/admin/product';
import {
  callDeleteFile,
  callFetchProductDetail,
  callUpdateProduct,
} from '@/services/apis';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';

const { Dragger } = Upload;

function EditProduct() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const {
    message,
    notification,
    setToastLoading,
    setLoadingSuccess,
    setLoadingError,
  } = useAppContext();
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [product, setProduct] = useState(null);
  const [imagesToDelete, setImagesToDelete] = useState([]);
  const [galleryImagesToDelete, setGalleryImagesToDelete] = useState([]);
  const [galleryImages, setGalleryImages] = useState([]);

  const [selectedCategoryConfig, setSelectedCategoryConfig] = useState(null);
  const [fieldsToShow, setFieldsToShow] = useState({});
  const hydratedIdRef = useRef(null);

  const [form] = Form.useForm();

  const groupTitles = {
    specifications: 'Thông số kỹ thuật',
    connectivity: 'Kết nối',
    'camera.front': 'Camera trước',
    'camera.rear': 'Camera sau',
  };

  useEffect(() => {
    document.title = 'Cập nhật sản phẩm';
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

  const {
    data: fetchedProduct,
    isLoading: productLoading,
    isError: isProductError,
    error: productError,
  } = useQuery({
    queryKey: queryKeys.admin.productDetail(id),
    queryFn: async () => {
      const prodRes = await callFetchProductDetail(id);
      return prodRes?.data?.data;
    },
    enabled: !!id,
    staleTime: STALE_TIME.ADMIN,
  });

  useEffect(() => {
    hydratedIdRef.current = null;
    setProduct(null);
    setGalleryImages([]);
    setImagesToDelete([]);
    setGalleryImagesToDelete([]);
  }, [id]);

  useEffect(() => {
    if (isProductError && productError) {
      console.error(productError);
      notification.error({
        message: 'Không thể tải sản phẩm',
        description: `Lỗi: ${productError.message}`,
      });
      setLoadingError(true);
    }
  }, [isProductError, productError, notification, setLoadingError]);

  useEffect(() => {
    if (
      !fetchedProduct ||
      categoriesLoading ||
      hydratedIdRef.current === fetchedProduct._id
    ) {
      return;
    }

    hydratedIdRef.current = fetchedProduct._id;
    setProduct(fetchedProduct);

    if (
      fetchedProduct.galleryImages &&
      fetchedProduct.galleryImages.length > 0
    ) {
      const existingGalleryImages = fetchedProduct.galleryImages.map(
        (url, index) => ({
          uid: `existing-gallery-${index}`,
          name: `gallery-${index}`,
          status: 'done',
          url: url,
        }),
      );
      setGalleryImages(existingGalleryImages);
    } else {
      setGalleryImages([]);
    }

    const categoryId =
      fetchedProduct.category?._id || fetchedProduct.category;
    const brandId = fetchedProduct.brand?._id || fetchedProduct.brand;

    const initialCategory = categories.find((c) => c._id === categoryId);

    if (initialCategory?.configFields) {
      setSelectedCategoryConfig(initialCategory);
      setFieldsToShow(initialCategory.configFields);
    } else {
      setFieldsToShow({});
    }

    form.setFieldsValue({
      ...fetchedProduct,
      category: categoryId,
      brand: brandId,
      attributes: fetchedProduct.attributes || {},
      variants: fetchedProduct.variants || [],
    });
  }, [fetchedProduct, categories, categoriesLoading, form]);

  const loading = productLoading || categoriesLoading || brandsLoading;

  const onCategoryChange = (categoryId) => {
    const foundCategory = categories.find((c) => c._id === categoryId);
    form.setFieldValue('category', categoryId);
    if (foundCategory?.configFields) {
      setSelectedCategoryConfig(foundCategory);
      setFieldsToShow(foundCategory.configFields);
    } else {
      setSelectedCategoryConfig(null);
      setFieldsToShow({});
    }
  };

  // Gallery image handling functions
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

    // Update product state
    setProduct((prev) => ({
      ...prev,
      galleryImages: fileList
        .map((file) => file.originFileObj || file.url)
        .filter(Boolean),
    }));
  };

  const handleRemoveGalleryImage = (file) => {
    const newFileList = galleryImages.filter((item) => item.uid !== file.uid);
    setGalleryImages(newFileList);

    // If file already exists on server (has URL), add to delete list
    if (file.url && typeof file.url === 'string') {
      setGalleryImagesToDelete((prev) => [...prev, file.url]);
    }

    setProduct((prev) => ({
      ...prev,
      galleryImages: newFileList
        .map((file) => file.originFileObj || file.url)
        .filter(Boolean),
    }));
  };

  const uploadButton = (
    <div className="flex flex-col items-center justify-center py-16">
      <HiOutlineArrowUpTray size={26} className="text-[#94a3b8] mb-8" />
      <div className="text-[#334155] text-[13.5px] font-medium">
        Kéo thả hoặc nhấn để chọn ảnh
      </div>
      <div className="text-[#94a3b8] text-[12px] mt-4">
        PNG, JPG tối đa 5MB (tối đa 5 ảnh)
      </div>
    </div>
  );

  const renderExtraFields = (group) => {
    const fields =
      fieldsToShow.extraFields?.filter((f) => f.group === group) || [];
    const chunks = [];
    for (let i = 0; i < fields.length; i += 2) {
      chunks.push(fields.slice(i, i + 2));
    }
    if (fields.length === 0) return null;
    return (
      <div className="mb-14 last:mb-0">
        <div className="text-[14px] font-semibold text-[#111827] mb-12">
          {groupTitles[group] || 'Thông tin bổ sung'}
        </div>
        {chunks.map((pair, index) => (
          <Row key={index} gutter={16}>
            {pair.map((field) => (
              <Col xs={24} md={12} key={field.name}>
                <Form.Item
                  name={['attributes', field.name]}
                  label={field.label}
                  rules={
                    field.required
                      ? [
                          {
                            required: true,
                            message: `${field.label} là bắt buộc`,
                          },
                        ]
                      : []
                  }
                >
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

  const onSubmit = async () => {
    setSubmitting(true);
    try {
      const validatedValues = form.getFieldsValue();

      setToastLoading(true);
      message.loading({ content: 'Đang cập nhật sản phẩm...', key: 'update' });

      // Delete old gallery images
      if (galleryImagesToDelete.length > 0) {
        await Promise.all(
          galleryImagesToDelete.map(async (imgUrl) => {
            try {
              await Files.callDelete(imgUrl);
            } catch (e) {
              console.warn('Không thể xóa ảnh gallery (bỏ qua):', imgUrl, e);
            }
          }),
        );
      }

      // Delete old variant images
      if (imagesToDelete.length > 0) {
        await Promise.all(
          imagesToDelete.map(async (imgUrl) => {
            try {
              await Files.callDelete(imgUrl);
            } catch (e) {
              console.warn('Không thể xóa ảnh variant (bỏ qua):', imgUrl, e);
            }
          }),
        );
      }

      const productToSubmit = { ...product, ...validatedValues };
      productToSubmit._id = product._id;
      productToSubmit.category = validatedValues.category;
      productToSubmit.brand = validatedValues.brand;
      productToSubmit.description = validatedValues.description || '';
      productToSubmit.attributes = validatedValues.attributes || {};
      productToSubmit.variants = validatedValues.variants || [];

      // Handle gallery images upload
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
      } else {
        productToSubmit.galleryImages = [];
      }

      // Handle variant images upload - Updated for new schema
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

      await callUpdateProduct(productToSubmit);
      message.success({
        content: 'Cập nhật sản phẩm thành công!',
        key: 'update',
      });
      setToastLoading(false);
      setLoadingSuccess(true);
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.productsPrefix,
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.productDetail(id),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.homeProducts });
      queryClient.invalidateQueries({ queryKey: queryKeys.product(id) });
      queryClient.invalidateQueries({ queryKey: ['category-products'] });
      queryClient.invalidateQueries({ queryKey: ['search'] });
      queryClient.invalidateQueries({ queryKey: ['recommendations'] });
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.dashboardPrefix,
      });
      navigate('/admin/product');
    } catch (errInfo) {
      console.error('Đã có lỗi xảy ra khi cập nhật sản phẩm:', errInfo);

      setToastLoading(false);
      setLoadingError(true);

      if (errInfo.errorFields && errInfo.errorFields.length > 0) {
        message.error({
          content: 'Vui lòng kiểm tra lại thông tin đã nhập',
          key: 'update',
        });
      } else {
        notification.error({
          message: 'Đã có lỗi xảy ra khi cập nhật sản phẩm. Vui lòng kiểm tra.',
          description: errInfo.message,
          duration: 4.5,
          key: 'update',
        });
      }
    } finally {
      setSubmitting(false);
    }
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

  if (loading || !product) {
    return <Skeleton height={600} />;
  }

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
            <h1 className="adm-title">Cập nhật sản phẩm</h1>
            <p className="adm-subtitle">{product?.name}</p>
          </div>
        </div>
        <div className="adm-header-actions">
          <Button
            className="adm-btn-default"
            disabled={submitting}
            onClick={() => navigate(-1)}
          >
            Hủy bỏ
          </Button>
          <Button
            type="primary"
            className="adm-btn-primary"
            loading={submitting}
            onClick={() => form.submit()}
          >
            {submitting ? 'Đang lưu...' : 'Lưu thay đổi'}
          </Button>
        </div>
      </div>

      <Form
        form={form}
        layout="vertical"
        autoComplete="off"
        onFinish={onSubmit}
        className="flex flex-col gap-16"
      >
        <div className="adm-panel-padded">
          <CommonInformation
            brands={brands}
            categories={categories}
            onCategoryChange={onCategoryChange}
            form={form}
            product={product}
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
              onRemove={handleRemoveGalleryImage}
              beforeUpload={beforeUpload}
              maxCount={5}
              onPreview={(file) => handlePreview(file)}
              multiple={true}
              className="gallery-upload"
              listType="picture-card"
              showUploadList={{
                showPreviewIcon: true,
                showRemoveIcon: true,
                showDownloadIcon: false,
                previewIcon: <HiOutlineEye size={15} />,
                removeIcon: <HiOutlineTrash size={15} />,
              }}
            >
              {uploadButton}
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
            disabled={submitting}
            onClick={() => navigate(-1)}
          >
            Hủy bỏ
          </Button>
          <Button
            type="primary"
            className="adm-btn-primary flex-1 sm:flex-none"
            loading={submitting}
            htmlType="submit"
          >
            {submitting ? 'Đang lưu...' : 'Lưu thay đổi'}
          </Button>
        </div>
      </Form>
    </div>
  );
}

export default EditProduct;
