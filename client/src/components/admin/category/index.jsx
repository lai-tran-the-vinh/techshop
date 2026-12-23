import { useAppContext } from '@/contexts';
import { callCreateCategory, callUpdateCategory } from '@/services/apis';
import Files from '@/services/files';
import {
  HiOutlinePlus,
  HiOutlineTrash,
  HiOutlineSquares2X2,
  HiOutlineAdjustmentsHorizontal,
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
      width={860}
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
                <HiOutlineSquares2X2 size={17} />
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
                <HiOutlineAdjustmentsHorizontal size={17} />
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
                <HiOutlineAdjustmentsHorizontal size={17} />
                Trường thông số bổ sung ({extraFields.length})
              </span>
              <Button
                size="small"
                className="adm-btn-row"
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
              <div className="py-16 px-12 rounded-lg border border-dashed border-[#e2e8f0] bg-[#fafbfc] text-center text-[13px] text-[#64748b]">
                Chưa có trường thông số bổ sung nào.
              </div>
            ) : (
              <div className="flex flex-col gap-10">
                {extraFields.map((field, index) => (
                  <div
                    key={index}
                    className="p-10 rounded-lg border border-[#f1f5f9] bg-[#fafbfc]"
                  >
                    <Row gutter={[10, 10]} align="middle">
                      <Col xs={24} sm={12} md={5}>
                        <Input
                          placeholder="Nhãn hiển thị"
                          value={field.label}
                          onChange={(e) => {
                            const updated = [...extraFields];
                            updated[index] = { ...updated[index], label: e.target.value };
                            setExtraFields(updated);
                          }}
                        />
                      </Col>
                      <Col xs={24} sm={12} md={5}>
                        <Input
                          placeholder="Mã trường (key)"
                          value={field.name}
                          onChange={(e) => {
                            const updated = [...extraFields];
                            updated[index] = { ...updated[index], name: e.target.value };
                            setExtraFields(updated);
                          }}
                        />
                      </Col>
                      <Col xs={12} sm={8} md={4}>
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
                      </Col>
                      <Col xs={12} sm={8} md={5}>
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
                      </Col>
                      <Col xs={16} sm={5} md={3}>
                        <Checkbox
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
                      </Col>
                      <Col xs={8} sm={3} md={2} className="text-right">
                        <Button
                          className="adm-btn-icon is-danger"
                          icon={<HiOutlineTrash size={15} />}
                          onClick={() => {
                            const updated = extraFields.filter((_, i) => i !== index);
                            setExtraFields(updated);
                          }}
                        />
                      </Col>
                    </Row>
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
