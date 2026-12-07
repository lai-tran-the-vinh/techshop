import React, { useEffect, useState } from 'react';
import {
  Modal,
  Form,
  Input,
  Select,
  Upload,
  message,
  Row,
  Col,
  DatePicker,
  InputNumber,
  Switch,
} from 'antd';
import { LuPlus } from 'react-icons/lu';
import dayjs from 'dayjs';
import { callCreateBanners, callUpdateBanners } from '@/services/apis';
import { BannerPosition, BannerPositionLabels } from '@/pages/admin/banner';
import { useAppContext } from '@/contexts';
import Files from '@/services/files';

const { TextArea } = Input;
const { Option } = Select;

const ModalBanner = (props) => {
  const { openModal, reloadTable, dataInit, setDataInit, setOpenModal } = props;
  const [form] = Form.useForm();

  const [image, setImage] = useState([]);
  const { message } = useAppContext();

  useEffect(() => {
    if (dataInit?._id) {
      form.setFieldsValue({
        ...dataInit,
        startDate: dayjs(dataInit.startDate),
        endDate: dayjs(dataInit.endDate),
      });
      if (dataInit?.imageUrl && typeof dataInit?.imageUrl === 'string') {
        setImage([{ uid: '-1', url: dataInit.imageUrl }]);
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
      message.error('Chỉ được upload hình ảnh!');
      return Upload.LIST_IGNORE;
    }
    if (!isLt2M) {
      message.error('Kích thước phải dưới 2MB!');
      return Upload.LIST_IGNORE;
    }
    return false;
  };

  const handleChange = ({ fileList }) => {
    setImage(fileList);
  };

  const handleSubmit = async (values) => {
    const { startDate, endDate, ...rest } = values;
    message.loading({
      content: dataInit?._id ? 'Đang cập nhật banner' : 'Đang tạo banner',
      key: 'banner',
    });
    const bannerData = {
      ...rest,
      _id: dataInit?._id,
      startDate: startDate?.toISOString(),
      endDate: endDate?.toISOString(),
    };
    if (image[0]?.originFileObj) {
      const filePathImage = await Files.upload(image[0]?.originFileObj);
      bannerData.imageUrl = filePathImage;
    }

    try {
      const res = dataInit?._id
        ? await callUpdateBanners(bannerData)
        : await callCreateBanners(bannerData);

      if (res.data) {
        message.success({
          content: dataInit?._id
            ? 'Cập nhật banner thành công'
            : 'Tạo banner thành công',
          key: 'banner',
        });
        reloadTable();
        handleReset();
      } else {
        message.error({
          content: dataInit?._id
            ? 'Cập nhật banner thất bại'
            : 'Tạo banner thất bại',
          key: 'banner',
        });
      }
    } catch (err) {
      console.error(err);
      message.error('Đã xảy ra lỗi!');
    }
  };

  return (
    <Modal
      className="adm-modal"
      title={dataInit?._id ? 'Cập nhật banner' : 'Thêm banner mới'}
      open={openModal}
      centered
      onCancel={handleReset}
      onOk={form.submit}
      okText={dataInit?._id ? 'Lưu thay đổi' : 'Thêm mới'}
      cancelText="Hủy"
      okButtonProps={{ className: 'adm-btn-primary', style: { height: 36 } }}
      cancelButtonProps={{ className: 'adm-btn-default', style: { height: 36 } }}
      width={760}
    >
      <Form
        form={form}
        layout="vertical"
        name="form_in_modal"
        onFinish={handleSubmit}
        initialValues={{
          isActive: true,
          priority: 1,
          position: BannerPosition.HOME_MAIN,
        }}
      >
        <div className="flex flex-col md:flex-row gap-0 md:gap-4">
          <div className="w-full md:w-1/2">
            <Form.Item
              name="title"
              label="Tiêu đề banner"
              rules={[{ required: true, message: 'Vui lòng nhập tiêu đề!' }]}
            >
              <Input placeholder="Nhập tiêu đề banner" />
            </Form.Item>
          </div>
          <div className="w-full md:w-1/2">
            <Form.Item
              name="position"
              label="Vị trí hiển thị"
              rules={[{ required: true, message: 'Vui lòng chọn vị trí!' }]}
            >
              <Select placeholder="Chọn vị trí">
                {Object.values(BannerPosition).map((item) => (
                  <Option key={item} value={item}>
                    {BannerPositionLabels[item] || item}
                  </Option>
                ))}
              </Select>
            </Form.Item>
          </div>
        </div>

        <Form.Item name="description" label="Mô tả">
          <TextArea rows={3} />
        </Form.Item>

        <Form.Item
          label="Hình ảnh banner"
          name="imageUrl"
          rules={[{ required: true, message: 'Vui lòng upload hình ảnh!' }]}
        >
          <Upload
            listType="picture-card"
            fileList={image}
            onChange={({ fileList }) => handleChange({ fileList })}
            beforeUpload={beforeUpload}
            maxCount={1}
          >
            {image.length >= 1 ? null : (
              <div className="flex flex-col items-center gap-4 text-[#64748b]">
                <LuPlus size={18} />
                <span className="text-[12px]">Tải ảnh</span>
              </div>
            )}
          </Upload>
        </Form.Item>

        <Form.Item
          name="linkTo"
          label="Đường dẫn"
          rules={[
            { required: true, message: 'Vui lòng nhập đường dẫn!' },
            { type: 'url', message: 'Vui lòng nhập URL hợp lệ!' },
          ]}
        >
          <Input placeholder="https://example.com" />
        </Form.Item>

        <div className="flex flex-col md:flex-row gap-0 md:gap-4">
          <div className="w-full md:w-1/3">
            <Form.Item
              name="priority"
              label="Độ ưu tiên"
              rules={[{ required: true, message: 'Vui lòng nhập độ ưu tiên!' }]}
            >
              <InputNumber min={1} max={100} style={{ width: '100%' }} />
            </Form.Item>
          </div>
          <div className="w-full md:w-1/3">
            <Form.Item
              name="startDate"
              label="Ngày bắt đầu"
              rules={[
                { required: true, message: 'Vui lòng chọn ngày bắt đầu!' },
              ]}
            >
              <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" />
            </Form.Item>
          </div>
          <div className="w-full md:w-1/3">
            <Form.Item
              name="endDate"
              label="Ngày kết thúc"
              rules={[
                { required: true, message: 'Vui lòng chọn ngày kết thúc!' },
              ]}
            >
              <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" />
            </Form.Item>
          </div>
        </div>

        <Form.Item name="isActive" label="Trạng thái" valuePropName="checked">
          <Switch checkedChildren="Hoạt động" unCheckedChildren="Tạm dừng" />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default ModalBanner;
