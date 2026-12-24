import React, { useEffect, useState } from 'react';
import { Modal, Form, Input, message, Upload } from 'antd';
import {
  HiOutlinePlus,
  HiOutlineEye,
  HiOutlineTrash,
} from 'react-icons/hi2';
import { callCreateBrand, callUpdateBrand } from '@/services/apis';
import Files from '@/services/files';

const ModalBrand = (props) => {
  const { setOpenModal, reloadTable, dataInit, setDataInit, visible } = props;
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [logoImage, setLogoImage] = useState([]);
  const [imagesDelete, setImagesDelete] = useState([]);

  const handleReset = () => {
    form.resetFields();
    setDataInit(null);
    setLogoImage([]);
    setImagesDelete([]);
    setOpenModal(false);
  };

  useEffect(() => {
    if (dataInit?._id) {
      form.setFieldsValue({
        _id: dataInit._id,
        name: dataInit.name,
        description: dataInit.description,
      });
      if (dataInit?.logo && typeof dataInit?.logo === 'string') {
        setLogoImage([{ uid: '-1', url: dataInit.logo }]);
      } else {
        setLogoImage([]);
      }
    } else {
      form.resetFields();
      setLogoImage([]);
    }
  }, [dataInit, form]);

  const submitBrand = async (values) => {
    const { name, description } = values;
    const brandData = {
      name,
      description,
    };
    if (dataInit?._id) {
      brandData._id = dataInit._id;
    }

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
        brandData.logo = null;
      } else if (logoImage[0]?.originFileObj) {
        const filePathLogo = await Files.upload(logoImage[0]?.originFileObj);
        brandData.logo = filePathLogo.data.data.filePath;
      } else if (logoImage[0]?.url) {
        brandData.logo = logoImage[0]?.url;
      }

      const res = dataInit?._id
        ? await callUpdateBrand(brandData)
        : await callCreateBrand(brandData);

      if (res.data) {
        message.success(
          dataInit?._id
            ? 'Cập nhật thương hiệu thành công'
            : 'Thêm thương hiệu thành công',
        );
        handleReset();
        reloadTable();
      }
    } catch (error) {
      console.error(error);
      message.error(
        dataInit?._id
          ? 'Cập nhật thương hiệu thất bại'
          : 'Thêm thương hiệu thất bại',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const beforeUpload = (file) => {
    const isJpgOrPng = file.type === 'image/jpeg' || file.type === 'image/png';
    if (!isJpgOrPng) {
      message.error('Chỉ chấp nhận ảnh định dạng JPG/PNG');
    }
    const isLt2M = file.size / 1024 / 1024 < 2;
    if (!isLt2M) {
      message.error('Dung lượng ảnh phải nhỏ hơn 2MB');
    }
    return isJpgOrPng && isLt2M;
  };

  return (
    <Modal
      className="adm-modal is-subtle-body"
      title={dataInit?._id ? 'Cập nhật thương hiệu' : 'Thêm thương hiệu mới'}
      open={visible}
      centered
      onCancel={handleReset}
      onOk={form.submit}
      confirmLoading={submitting}
      okText={dataInit?._id ? 'Lưu thay đổi' : 'Thêm mới'}
      cancelText="Hủy"
      okButtonProps={{ className: 'adm-btn-primary', style: { height: 36 } }}
      cancelButtonProps={{ className: 'adm-btn-default', style: { height: 36 } }}
      width={540}
    >
      <Form
        form={form}
        onFinish={submitBrand}
        layout="vertical"
        name="form_in_modal"
      >
        <div className="adm-modal-section">
          <Form.Item
            name="name"
            label="Tên thương hiệu"
            rules={[
              { required: true, message: 'Vui lòng nhập tên thương hiệu' },
            ]}
          >
            <Input placeholder="VD: Apple, Samsung..." />
          </Form.Item>

          <Form.Item
            name="description"
            label="Mô tả"
            rules={[
              {
                required: true,
                message: 'Vui lòng nhập mô tả thương hiệu',
              },
            ]}
          >
            <Input.TextArea rows={3} placeholder="Nhập mô tả thương hiệu" />
          </Form.Item>

          <Form.Item label="Logo thương hiệu" className="mb-0!">
            <Upload
              name="logo"
              listType="picture-card"
              maxCount={1}
              beforeUpload={beforeUpload}
              onRemove={(file) => setImagesDelete((prev) => [...prev, file])}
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
        </div>
      </Form>
    </Modal>
  );
};

export default ModalBrand;
