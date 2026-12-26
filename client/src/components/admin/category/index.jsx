import { useAppContext } from '@/contexts';
import { callCreateCategory, callUpdateCategory } from '@/services/apis';
import Files from '@/services/files';
import {
  HiOutlinePlus,
  HiOutlineTrash,
  HiOutlineChevronDown,
  HiOutlineEye,
} from 'react-icons/hi2';
import {
  Button,
  Checkbox,
  Col,
  Form,
  Input,
  Modal,
  Row,
  Select,
  Switch,
  Upload,
} from 'antd';
import { useEffect, useState } from 'react';

const ModalCategory = (props) => {
  const { setOpenModal, reloadTable, dataInit, setDataInit, visible } = props;
  const [form] = Form.useForm();
  const [logoImage, setLogoImage] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const { message } = useAppContext();
  const [extraFields, setExtraFields] = useState([
    { label: '', name: '', type: 'text', group: 'specifications' },
  ]);
  const [imagesDelete, setImagesDelete] = useState([]);

  const fieldTypes = [
    { label: 'Văn bản', value: 'text' },
    { label: 'Số', value: 'number' },
    { label: 'Chọn', value: 'select' },
    { label: 'Checkbox', value: 'checkbox' },
  ];

  const groupOptions = [
    { label: 'Thông số kỹ thuật', value: 'specifications' },
    { label: 'Kết nối', value: 'connectivity' },
    { label: 'Camera trước', value: 'camera.front' },
    { label: 'Camera sau', value: 'camera.rear' },
    { label: 'Khác', value: 'other' },
  ];

  useEffect(() => {
    if (dataInit?._id) {
      form.setFieldsValue({
        _id: dataInit._id,
        name: dataInit.name,
        description: dataInit.description,
        isActive: dataInit.isActive,
        configFields: dataInit.configFields || {},
      });

      if (dataInit?.configFields?.extraFields) {
        setExtraFields(dataInit.configFields.extraFields);
      }

      if (dataInit?.logo && typeof dataInit?.logo === 'string') {
        setLogoImage([{ uid: '-1', url: dataInit.logo }]);
      } else {
        setLogoImage([]);
      }
    } else {
      form.resetFields();
      setLogoImage([]);
      setExtraFields([
        { label: '', name: '', type: 'text', group: 'specifications' },
      ]);
    }
  }, [dataInit, form]);

  const handleReset = () => {
    form.resetFields();
    setOpenModal(false);
    setDataInit(null);
    setImagesDelete([]);
  };

  const submitCategory = async (values) => {
    const { name, description, isActive, configFields } = values;

    const categoryData = {
      name,
      description,
      isActive,
      configFields: {
        ...configFields,
        extraFields,
      },
    };

    if (dataInit?._id) categoryData._id = dataInit._id;

    setSubmitting(true);
    try {
      if (imagesDelete.length > 0) {
        await Promise.all(
          imagesDelete.map(async (image) => {
            try {
              await Files.callDelete(image.url);
            } catch (error) {
              console.error('Xóa ảnh thất bại', error);
            }
          }),
        );
      }

      if (logoImage.length === 0) {
        categoryData.logo = null;
      } else if (logoImage[0]?.originFileObj) {
        const filePathLogo = await Files.upload(logoImage[0]?.originFileObj);
        categoryData.logo = filePathLogo;
      } else if (logoImage[0]?.url) {
        categoryData.logo = logoImage[0]?.url;
      }

      const res = dataInit?._id
        ? await callUpdateCategory(categoryData)
        : await callCreateCategory(categoryData);

      if (res.data) {
        message.success(
          dataInit?._id ? 'Cập nhật danh mục thành công' : 'Tạo danh mục mới thành công',
        );
        handleReset();
        reloadTable();
      }
    } catch (error) {
      console.error(error);
      message.error(dataInit?._id ? 'Cập nhật thất bại' : 'Tạo danh mục thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const beforeUpload = (file) => {
    const isImage = [
      'image/jpeg',
      'image/png',
      'image/jpg',
      'image/webp',
    ].includes(file.type);
    const isLt2M = file.size / 1024 / 1024 < 2;
    if (!isImage) message.error('Chỉ chấp nhận ảnh JPG/PNG/WebP');
    if (!isLt2M) message.error('Ảnh phải nhỏ hơn 2MB');
    return isImage && isLt2M;
  };

  return (
    <Modal
      className="adm-modal is-subtle-body"
      title={dataInit?._id ? 'Cập nhật danh mục' : 'Thêm danh mục mới'}
      open={visible}
      centered
      width={920}
      onCancel={handleReset}
      onOk={form.submit}
      confirmLoading={submitting}
      okText={dataInit?._id ? 'Lưu thay đổi' : 'Thêm mới'}
      cancelText="Hủy"
      okButtonProps={{ className: 'adm-btn-primary', style: { height: 36 } }}
      cancelButtonProps={{ className: 'adm-btn-default', style: { height: 36 } }}
    >
      <Form
        form={form}
        onFinish={submitCategory}
        layout="vertical"
        initialValues={{ isActive: dataInit?.isActive ?? true }}
      >
        <div className="adm-modal-stack">
          <div className="adm-modal-section">
            <div className="adm-modal-section-title">
              <span className="adm-modal-section-title-left">
                Thông tin danh mục
              </span>
            </div>

            <Row gutter={14}>
              <Col xs={24} sm={12}>
                <Form.Item
                  name="name"
                  label="Tên danh mục"
                  rules={[{ required: true, message: 'Vui lòng nhập tên danh mục' }]}
                >
                  <Input placeholder="VD: Điện thoại, Laptop..." />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item
                  name="description"
                  label="Mô tả ngắn"
                  rules={[{ required: true, message: 'Vui lòng nhập mô tả' }]}
                >
                  <Input placeholder="Mô tả nội dung nhóm sản phẩm" />
                </Form.Item>
              </Col>
            </Row>

            <Row gutter={14} align="top">
              <Col xs={24} sm={12}>
                <Form.Item
                  label="Biểu tượng / Logo"
                  className="mb-0!"
                >
                  <Upload
                    name="logo"
                    listType="picture-card"
                    maxCount={1}
                    beforeUpload={beforeUpload}
                    onRemove={(file) => setImagesDelete([...imagesDelete, file])}
                    onChange={({ fileList }) => setLogoImage(fileList)}
                    fileList={logoImage}
                    customRequest={({ onSuccess }) => onSuccess('ok')}
                    showUploadList={{
                      previewIcon: <HiOutlineEye size={15} />,
                      removeIcon: <HiOutlineTrash size={15} />,
                    }}
                  >
                    {logoImage.length >= 1 ? null : (
                      <div className="flex flex-col items-center gap-4 text-[#64748b]">
                        <HiOutlinePlus size={18} />
                        <span className="text-[12px]">Tải logo</span>
                      </div>
                    )}
                  </Upload>
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item
                  name="isActive"
                  label="Trạng thái hiển thị"
                  valuePropName="checked"
                  className="mb-0!"
                >
                  <Switch checkedChildren="Hiển thị" unCheckedChildren="Đang ẩn" />
                </Form.Item>
              </Col>
            </Row>
          </div>

          <div className="adm-modal-section">
            <div className="adm-modal-section-title">
              <span className="adm-modal-section-title-left">
                Nhóm thông số hiển thị
              </span>
            </div>

            <Row gutter={[12, 10]}>
              <Col xs={24} sm={8}>
                <Form.Item
                  name={['configFields', 'specifications']}
                  valuePropName="checked"
                  className="mb-0!"
                >
                  <Checkbox className="w-full! px-12! py-10! rounded-lg border border-[#eaecf0] bg-[#fafbfc]">
                    Thông số kỹ thuật
                  </Checkbox>
                </Form.Item>
              </Col>
              <Col xs={24} sm={8}>
                <Form.Item
                  name={['configFields', 'camera']}
                  valuePropName="checked"
                  className="mb-0!"
                >
                  <Checkbox className="w-full! px-12! py-10! rounded-lg border border-[#eaecf0] bg-[#fafbfc]">
                    Thông số Camera
                  </Checkbox>
                </Form.Item>
              </Col>
              <Col xs={24} sm={8}>
                <Form.Item
                  name={['configFields', 'connectivity']}
                  valuePropName="checked"
                  className="mb-0!"
                >
                  <Checkbox className="w-full! px-12! py-10! rounded-lg border border-[#eaecf0] bg-[#fafbfc]">
                    Thông số Kết nối
                  </Checkbox>
                </Form.Item>
              </Col>
            </Row>
          </div>

          <div className="adm-modal-section">
            <div className="adm-modal-section-title">
              <span className="adm-modal-section-title-left">
                Trường thông số bổ sung ({extraFields.length})
              </span>
              <Button
                size="small"
                className="adm-btn-soft is-sm"
                icon={<HiOutlinePlus size={14} />}
                onClick={() =>
                  setExtraFields([
                    ...extraFields,
                    { label: '', name: '', type: 'text', group: 'specifications' },
                  ])
                }
              >
                Thêm trường
              </Button>
            </div>

            {extraFields.length === 0 ? (
              <div className="py-12 text-center text-[13px] text-[#94a3b8]">
                Chưa có trường thông số bổ sung nào
              </div>
            ) : (
              <div className="flex flex-col gap-[8px]">
                <div className="hidden md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_112px_172px_94px_32px] gap-[8px] px-[10px] text-[12px] font-medium text-[#64748b]">
                  <span>Nhãn hiển thị</span>
                  <span>Mã trường (key)</span>
                  <span>Kiểu dữ liệu</span>
                  <span>Thuộc nhóm</span>
                  <span>Bộ lọc</span>
                  <span />
                </div>

                {extraFields.map((field, index) => (
                  <div
                    key={index}
                    className="p-[10px] rounded-lg border border-[#e2e8f0] bg-[#fafbfc] grid grid-cols-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_112px_172px_94px_32px] items-center gap-[8px]"
                  >
                    <Input
                      className="col-span-2 sm:col-span-1 md:col-span-1"
                      placeholder="Nhãn hiển thị"
                      value={field.label}
                      onChange={(e) => {
                        const updated = [...extraFields];
                        updated[index] = {
                          ...updated[index],
                          label: e.target.value,
                        };
                        setExtraFields(updated);
                      }}
                    />

                    <Input
                      className="col-span-2 sm:col-span-1 md:col-span-1"
                      placeholder="Mã trường (key)"
                      value={field.name}
                      onChange={(e) => {
                        const updated = [...extraFields];
                        updated[index] = {
                          ...updated[index],
                          name: e.target.value,
                        };
                        setExtraFields(updated);
                      }}
                    />

                    <Select
                      placeholder="Kiểu"
                      suffixIcon={<HiOutlineChevronDown size={15} />}
                      value={field.type}
                      style={{ width: '100%' }}
                      onChange={(value) => {
                        const updated = [...extraFields];
                        updated[index] = { ...updated[index], type: value };
                        setExtraFields(updated);
                      }}
                      options={fieldTypes}
                    />

                    <Select
                      placeholder="Thuộc nhóm"
                      suffixIcon={<HiOutlineChevronDown size={15} />}
                      value={field.group}
                      style={{ width: '100%' }}
                      onChange={(value) => {
                        const updated = [...extraFields];
                        updated[index] = { ...updated[index], group: value };
                        setExtraFields(updated);
                      }}
                      options={groupOptions}
                    />

                    <div className="col-span-2 md:contents flex items-center justify-between pt-[2px] md:pt-0">
                      <Checkbox
                        className="whitespace-nowrap!"
                        checked={field.filterable}
                        onChange={(e) => {
                          const updated = [...extraFields];
                          updated[index] = {
                            ...updated[index],
                            filterable: e.target.checked,
                          };
                          setExtraFields(updated);
                        }}
                      >
                        Lọc được
                      </Checkbox>

                      <Button
                        className="adm-btn-icon is-danger"
                        icon={<HiOutlineTrash size={15} />}
                        onClick={() => {
                          const updated = extraFields.filter(
                            (_, i) => i !== index,
                          );
                          setExtraFields(updated);
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </Form>
    </Modal>
  );
};

export default ModalCategory;
