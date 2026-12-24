import React, { useEffect, useState } from 'react';
import {
  Modal,
  Form,
  Input,
  Select,
  Upload,
  Row,
  Col,
  DatePicker,
  InputNumber,
  Switch,
} from 'antd';
import {
  HiOutlinePlus,
  HiOutlineCalendarDays,
  HiOutlineChevronDown,
  HiOutlineEye,
  HiOutlineTrash,
} from 'react-icons/hi2';
import dayjs from 'dayjs';
import { useQuery } from '@tanstack/react-query';
import { callCreateBanners, callUpdateBanners } from '@/services/apis';
import { BannerPosition, BannerPositionLabels } from '@/pages/admin/banner';
import { useAppContext } from '@/contexts';
import Categories from '@/services/categories';
import Files from '@/services/files';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';

const { TextArea } = Input;
const { Option } = Select;

const ModalBanner = (props) => {
  const { openModal, reloadTable, dataInit, setDataInit, setOpenModal } = props;
  const [form] = Form.useForm();
  const selectedPosition = Form.useWatch('position', form);
  const isCategoryPosition =
    selectedPosition === BannerPosition.CATEGORY_TOP ||
    selectedPosition === BannerPosition.CATEGORY_SIDEBAR;
  const [submitting, setSubmitting] = useState(false);
  const [image, setImage] = useState([]);
  const { message } = useAppContext();

  const { data: categories = [] } = useQuery({
    queryKey: queryKeys.homeCategories,
    queryFn: async () => (await Categories.getAll()) || [],
    staleTime: STALE_TIME.CATALOG,
  });

  useEffect(() => {
    if (dataInit?._id) {
      const initCategoryId =
        typeof dataInit.category === 'object'
          ? dataInit.category?._id
          : dataInit.category;
      form.setFieldsValue({
        ...dataInit,
        category: initCategoryId || undefined,
        showOverlay: dataInit.showOverlay ?? true,
        startDate: dataInit.startDate ? dayjs(dataInit.startDate) : undefined,
        endDate: dataInit.endDate ? dayjs(dataInit.endDate) : undefined,
      });
      if (dataInit?.imageUrl && typeof dataInit?.imageUrl === 'string') {
        setImage([{ uid: '-1', url: dataInit.imageUrl }]);
      } else {
        setImage([]);
      }
    } else {
      form.resetFields();
      setImage([]);
    }
  }, [dataInit, form]);

  const handleReset = () => {
    form.resetFields();
    setOpenModal(false);
    setDataInit(null);
    setImage([]);
  };

  const beforeUpload = (file) => {
    const isImage = file.type.startsWith('image/');
    const isLt2M = file.size / 1024 / 1024 < 2;
    if (!isImage) {
      message.error('Chỉ được tải lên tệp hình ảnh');
      return Upload.LIST_IGNORE;
    }
    if (!isLt2M) {
      message.error('Dung lượng ảnh phải dưới 2MB');
      return Upload.LIST_IGNORE;
    }
    return false;
  };

  const handleChange = ({ fileList }) => {
    setImage(fileList);
  };

  const handleSubmit = async (values) => {
    const { startDate, endDate, ...rest } = values;
    setSubmitting(true);
    try {
      const isTargetCategorySlot =
        rest.position === BannerPosition.CATEGORY_TOP ||
        rest.position === BannerPosition.CATEGORY_SIDEBAR;
      const bannerData = {
        ...rest,
        category: isTargetCategorySlot ? rest.category || null : null,
        _id: dataInit?._id,
        startDate: startDate?.toISOString(),
        endDate: endDate?.toISOString(),
      };
      if (image[0]?.originFileObj) {
        const filePathImage = await Files.upload(image[0]?.originFileObj);
        bannerData.imageUrl = filePathImage;
      }

      const res = dataInit?._id
        ? await callUpdateBanners(bannerData)
        : await callCreateBanners(bannerData);

      if (res.data) {
        message.success(
          dataInit?._id
            ? 'Cập nhật banner thành công'
            : 'Tạo banner thành công',
        );
        reloadTable();
        handleReset();
      } else {
        message.error(
          dataInit?._id
            ? 'Cập nhật banner thất bại'
            : 'Tạo banner thất bại',
        );
      }
    } catch (err) {
      console.error(err);
      message.error('Đã xảy ra lỗi khi lưu banner');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      className="adm-modal is-subtle-body"
      title={dataInit?._id ? 'Cập nhật banner' : 'Thêm banner mới'}
      open={openModal}
      centered
      onCancel={handleReset}
      onOk={form.submit}
      confirmLoading={submitting}
      okText={dataInit?._id ? 'Lưu thay đổi' : 'Thêm mới'}
      cancelText="Hủy"
      okButtonProps={{ className: 'adm-btn-primary', style: { height: 36 } }}
      cancelButtonProps={{ className: 'adm-btn-default', style: { height: 36 } }}
      width={720}
    >
      <Form
        form={form}
        layout="vertical"
        name="form_in_modal"
        onFinish={handleSubmit}
        initialValues={{
          isActive: true,
          showOverlay: true,
          priority: 1,
          position: BannerPosition.HOME_MAIN,
        }}
      >
        <div className="adm-modal-stack">
          <div className="adm-modal-section">
            <div className="adm-modal-section-title">
              <span className="adm-modal-section-title-left">
                Nội dung & Hình ảnh
              </span>
            </div>

            <Row gutter={14}>
              <Col xs={24} sm={12}>
                <Form.Item
                  name="title"
                  label="Tiêu đề banner"
                  rules={[
                    { required: true, message: 'Vui lòng nhập tiêu đề' },
                  ]}
                >
                  <Input placeholder="VD: Khuyến mãi iPhone cuối tuần" />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item
                  name="position"
                  label="Vị trí hiển thị"
                  rules={[{ required: true, message: 'Vui lòng chọn vị trí' }]}
                >
                  <Select
                    placeholder="Chọn vị trí"
                    suffixIcon={<HiOutlineChevronDown size={15} />}
                  >
                    {Object.values(BannerPosition).map((item) => (
                      <Option key={item} value={item}>
                        {BannerPositionLabels[item] || item}
                      </Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>
            </Row>

            {isCategoryPosition && (
              <Form.Item
                name="category"
                label="Áp dụng cho danh mục"
                extra="Bỏ trống nếu muốn hiển thị ở tất cả trang danh mục sản phẩm"
              >
                <Select
                  allowClear
                  placeholder="Tất cả danh mục"
                  suffixIcon={<HiOutlineChevronDown size={15} />}
                >
                  {categories.map((cat) => (
                    <Option key={cat._id} value={cat._id}>
                      {cat.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            )}

            <Row gutter={14} align="top">
              <Col
                xs={24}
                sm={
                  selectedPosition === BannerPosition.HOME_FEATURE ? 16 : 24
                }
              >
                <Form.Item
                  name="sectionTitle"
                  label="Tiêu đề khu vực (hiển thị phía trên banner)"
                >
                  <Input placeholder="VD: Ưu đãi nổi bật, Sắm Tết sớm giảm thêm đến 10%" />
                </Form.Item>
              </Col>
              {selectedPosition === BannerPosition.HOME_FEATURE && (
                <Col xs={24} sm={8}>
                  <Form.Item
                    name="showOverlay"
                    label="Hiển thị chữ trên ảnh"
                    valuePropName="checked"
                  >
                    <Switch checkedChildren="Hiện" unCheckedChildren="Ẩn" />
                  </Form.Item>
                </Col>
              )}
            </Row>

            <Form.Item name="description" label="Mô tả">
              <TextArea rows={2} placeholder="Mô tả ngắn nội dung banner" />
            </Form.Item>

            <Form.Item
              name="linkTo"
              label="Đường dẫn khi nhấn vào"
              rules={[
                { required: true, message: 'Vui lòng nhập đường dẫn' },
                {
                  validator: (_, value) => {
                    if (!value || !value.trim()) return Promise.resolve();
                    const trimmed = value.trim();
                    if (
                      trimmed.startsWith('/') ||
                      /^https?:\/\/.+/i.test(trimmed)
                    ) {
                      return Promise.resolve();
                    }
                    return Promise.reject(
                      new Error(
                        'Nhập đường dẫn nội bộ (bắt đầu bằng /) hoặc URL https://...',
                      ),
                    );
                  },
                },
              ]}
            >
              <Input placeholder="VD: /product/all/... hoặc https://example.com/uu-dai" />
            </Form.Item>

            <Form.Item
              label="Hình ảnh banner"
              name="imageUrl"
              className="mb-0!"
              rules={[
                { required: true, message: 'Vui lòng tải hình ảnh banner' },
              ]}
            >
              <Upload
                listType="picture-card"
                fileList={image}
                onChange={({ fileList }) => handleChange({ fileList })}
                beforeUpload={beforeUpload}
                maxCount={1}
                showUploadList={{
                  previewIcon: <HiOutlineEye size={15} />,
                  removeIcon: <HiOutlineTrash size={15} />,
                }}
              >
                {image.length >= 1 ? null : (
                  <div className="flex flex-col items-center gap-4 text-[#64748b]">
                    <HiOutlinePlus size={18} />
                    <span className="text-[12px]">Tải ảnh</span>
                  </div>
                )}
              </Upload>
            </Form.Item>
          </div>

          <div className="adm-modal-section">
            <div className="adm-modal-section-title">
              <span className="adm-modal-section-title-left">
                Lịch hiển thị & Trạng thái
              </span>
            </div>

            <Row gutter={14} align="top">
              <Col xs={24} sm={12}>
                <Form.Item
                  name="startDate"
                  label="Ngày bắt đầu"
                  rules={[
                    { required: true, message: 'Vui lòng chọn ngày bắt đầu' },
                  ]}
                >
                  <DatePicker
                    style={{ width: '100%' }}
                    format="DD/MM/YYYY"
                    placeholder="Chọn ngày bắt đầu"
                    suffixIcon={<HiOutlineCalendarDays size={15} />}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item
                  name="endDate"
                  label="Ngày kết thúc"
                  rules={[
                    { required: true, message: 'Vui lòng chọn ngày kết thúc' },
                  ]}
                >
                  <DatePicker
                    style={{ width: '100%' }}
                    format="DD/MM/YYYY"
                    placeholder="Chọn ngày kết thúc"
                    suffixIcon={<HiOutlineCalendarDays size={15} />}
                  />
                </Form.Item>
              </Col>
            </Row>

            <Row gutter={14} align="top">
              <Col xs={24} sm={12}>
                <Form.Item
                  name="priority"
                  label="Độ ưu tiên"
                  className="mb-0!"
                  rules={[
                    { required: true, message: 'Vui lòng nhập độ ưu tiên' },
                  ]}
                >
                  <InputNumber
                    min={1}
                    max={100}
                    placeholder="VD: 1"
                    style={{ width: '100%' }}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item
                  name="isActive"
                  label="Trạng thái hiển thị"
                  valuePropName="checked"
                  className="mb-0!"
                >
                  <Switch checkedChildren="Bật" unCheckedChildren="Tắt" />
                </Form.Item>
              </Col>
            </Row>
          </div>
        </div>
      </Form>
    </Modal>
  );
};

export default ModalBanner;
