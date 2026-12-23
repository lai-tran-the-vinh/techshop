import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Modal, Form, Input, Select, Row, Col, InputNumber } from 'antd';
import {
  HiOutlineBuildingStorefront,
  HiOutlineMapPin,
  HiOutlineChevronDown,
} from 'react-icons/hi2';
import {
  callCreateBranch,
  callFetchUsers,
  callUpdateBranch,
} from '@/services/apis';
import useMessage from '@/hooks/useMessage';
import { queryKeys, STALE_TIME } from '@/lib/queryClient';

const ModalBranch = (props) => {
  const { setOpenModal, reloadTable, dataInit, setDataInit, visible } = props;
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const { success, error } = useMessage();

  const { data: allUsers = [] } = useQuery({
    queryKey: queryKeys.admin.users(),
    queryFn: async () => {
      const response = await callFetchUsers();
      return response?.data?.data || [];
    },
    staleTime: STALE_TIME.ADMIN,
    enabled: !!visible,
  });

  const managers = useMemo(
    () => allUsers.filter((user) => user.role),
    [allUsers],
  );

  useEffect(() => {
    if (dataInit?._id) {
      let locationForForm = {
        longitude: undefined,
        latitude: undefined,
      };

      if (dataInit.location && dataInit.location.coordinates) {
        locationForForm = {
          longitude: dataInit.location.coordinates[0],
          latitude: dataInit.location.coordinates[1],
        };
      }

      form.setFieldsValue({
        _id: dataInit._id,
        name: dataInit.name,
        address: dataInit.address,
        email: dataInit.email,
        phone: dataInit.phone,
        manager: dataInit.manager?._id || dataInit.manager,
        isActive: dataInit.isActive,
        location: locationForForm,
      });
    } else {
      form.resetFields();
    }
  }, [dataInit, form]);

  const handleReset = () => {
    form.resetFields();
    setOpenModal(false);
    setDataInit(null);
  };

  const submitBranch = async (values) => {
    const branchData = { ...values };
    if (dataInit?._id) {
      branchData._id = dataInit._id;
    }

    setSubmitting(true);
    try {
      const res = dataInit?._id
        ? await callUpdateBranch(branchData)
        : await callCreateBranch(branchData);

      if (res.data) {
        success(
          dataInit?._id
            ? 'Cập nhật chi nhánh thành công'
            : 'Tạo chi nhánh mới thành công',
        );
        handleReset();
        reloadTable();
      } else {
        error('Lưu thông tin chi nhánh thất bại');
      }
    } catch (apiError) {
      error(apiError.response?.data?.message || 'Lưu thông tin thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      className="adm-modal is-subtle-body"
      title={dataInit?._id ? 'Cập nhật chi nhánh' : 'Thêm chi nhánh mới'}
      open={visible}
      centered
      onCancel={handleReset}
      onOk={form.submit}
      confirmLoading={submitting}
      okText={dataInit?._id ? 'Lưu thay đổi' : 'Thêm mới'}
      cancelText="Hủy"
      okButtonProps={{ className: 'adm-btn-primary', style: { height: 36 } }}
      cancelButtonProps={{ className: 'adm-btn-default', style: { height: 36 } }}
      destroyOnClose={true}
      maskClosable={false}
      width={640}
    >
      <Form
        form={form}
        onFinish={submitBranch}
        layout="vertical"
        name="form_in_modal"
        initialValues={{ isActive: true }}
      >
        <div className="adm-modal-stack">
          <div className="adm-modal-section">
            <div className="adm-modal-section-title">
              <span className="adm-modal-section-title-left">
                <HiOutlineBuildingStorefront size={17} />
                Thông tin chi nhánh
              </span>
            </div>

            <Form.Item
              name="name"
              label="Tên chi nhánh"
              rules={[
                { required: true, message: 'Vui lòng nhập tên chi nhánh' },
                { min: 5, message: 'Tên chi nhánh cần ít nhất 5 ký tự' },
              ]}
            >
              <Input placeholder="VD: TechShop Quận 1 - TP.HCM" />
            </Form.Item>

            <Form.Item
              name="address"
              label="Địa chỉ"
              rules={[{ required: true, message: 'Vui lòng nhập địa chỉ' }]}
            >
              <Input.TextArea
                rows={2}
                placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố"
              />
            </Form.Item>

            <Row gutter={14}>
              <Col xs={24} sm={12}>
                <Form.Item
                  name="phone"
                  label="Số điện thoại"
                  rules={[
                    { required: true, message: 'Vui lòng nhập số điện thoại' },
                    {
                      pattern: /^[0-9\-\s+]+$/,
                      message: 'Định dạng số điện thoại không hợp lệ',
                    },
                  ]}
                >
                  <Input placeholder="VD: 0901234567" />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item
                  name="email"
                  label="Email liên hệ"
                  rules={[
                    { required: true, message: 'Vui lòng nhập email' },
                    { type: 'email', message: 'Định dạng email không hợp lệ' },
                  ]}
                >
                  <Input placeholder="branch@techshop.vn" />
                </Form.Item>
              </Col>
            </Row>

            <Row gutter={14}>
              <Col xs={24} sm={14}>
                <Form.Item
                  name="manager"
                  label="Quản lý phụ trách"
                  className="mb-0!"
                  rules={[{ required: true, message: 'Vui lòng chọn quản lý' }]}
                >
                  <Select
                    placeholder="Tìm và chọn quản lý"
                    suffixIcon={<HiOutlineChevronDown size={15} />}
                    showSearch
                    optionFilterProp="label"
                    filterOption={(input, option) =>
                      (option?.label ?? '')
                        .toLowerCase()
                        .includes(input.toLowerCase())
                    }
                  >
                    {managers.map((manager) => (
                      <Select.Option
                        key={manager._id}
                        value={manager._id}
                        label={`${manager.name} - ${manager.email}`}
                      >
                        {manager.name} ({manager.email})
                      </Select.Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>
              <Col xs={24} sm={10}>
                <Form.Item
                  name="isActive"
                  label="Trạng thái"
                  className="mb-0!"
                  rules={[
                    { required: true, message: 'Vui lòng chọn trạng thái' },
                  ]}
                >
                  <Select
                    placeholder="Chọn trạng thái"
                    suffixIcon={<HiOutlineChevronDown size={15} />}
                  >
                    <Select.Option value={true}>Hoạt động</Select.Option>
                    <Select.Option value={false}>Ngưng hoạt động</Select.Option>
                  </Select>
                </Form.Item>
              </Col>
            </Row>
          </div>

          <div className="adm-modal-section">
            <div className="adm-modal-section-title">
              <span className="adm-modal-section-title-left">
                <HiOutlineMapPin size={17} />
                Tọa độ bản đồ
              </span>
            </div>

            <Row gutter={14}>
              <Col xs={24} sm={12}>
                <Form.Item
                  label="Kinh độ (Longitude)"
                  name={['location', 'longitude']}
                  className="mb-0!"
                  rules={[{ required: true, message: 'Kinh độ là bắt buộc' }]}
                >
                  <InputNumber
                    style={{ width: '100%' }}
                    placeholder="VD: 105.7706"
                  />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item
                  label="Vĩ độ (Latitude)"
                  name={['location', 'latitude']}
                  className="mb-0!"
                  rules={[{ required: true, message: 'Vĩ độ là bắt buộc' }]}
                >
                  <InputNumber
                    style={{ width: '100%' }}
                    placeholder="VD: 10.0279"
                  />
                </Form.Item>
              </Col>
            </Row>
          </div>
        </div>
      </Form>
    </Modal>
  );
};

export default ModalBranch;
