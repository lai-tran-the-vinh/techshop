import React, { useState, useEffect } from 'react';
import { Form, Row, Col, Select, Input, InputNumber, Button } from 'antd';
import {
  HiOutlineMagnifyingGlass,
  HiOutlinePlus,
  HiOutlineChevronDown,
} from 'react-icons/hi2';
import { hasPermission } from '@/helpers';
import { Actions, Subjects } from '@/constants/permissions';

const { Option } = Select;
const { TextArea } = Input;

const InboundForm = ({
  permissions,
  form,
  inbound,
  branches,
  selectedProduct,
  setProductSearchVisible,
  handleAddItem,
}) => {
  const [selectedVariant, setSelectedVariant] = useState(null);

  // Reset variant và màu khi đổi sản phẩm
  useEffect(() => {
    if (!selectedProduct) {
      setSelectedVariant(null);
      form.setFieldsValue({
        variant: undefined,
        variantColor: undefined,
      });
    }
  }, [selectedProduct, form]);

  // Xử lý khi chọn biến thể
  const handleVariantChange = (variantId, option) => {
    const variant = option.variantData;
    setSelectedVariant(variant);

    // Reset màu đã chọn khi đổi biến thể
    form.setFieldsValue({
      variantColor: undefined,
    });
  };

  // Lấy các màu của biến thể đã chọn
  const getColorsForSelectedVariant = () => {
    if (!selectedVariant || !selectedVariant.color) {
      return [];
    }
    return selectedVariant.color;
  };

  return (
    <Form form={form} layout="vertical">
      <Row gutter={[12, 0]}>
        <Col xs={24} sm={12}>
          <Form.Item
            name="branchId"
            label="Chi nhánh"
            rules={[{ required: true, message: 'Vui lòng chọn chi nhánh' }]}
          >
            <Select
              placeholder="Chọn chi nhánh"
              suffixIcon={<HiOutlineChevronDown size={15} />}
            >
              {branches.map((branch) => (
                <Option key={branch._id} value={branch._id}>
                  {branch.name}
                </Option>
              ))}
            </Select>
          </Form.Item>
        </Col>
        <Col xs={24} sm={12}>
          <Form.Item label="Sản phẩm" name="productId">
            <Form.Item name="productId" style={{ display: 'none' }}>
              <Input type="hidden" />
            </Form.Item>
            <Input
              placeholder="Nhấn để chọn sản phẩm..."
              readOnly
              onClick={() => setProductSearchVisible(true)}
              value={selectedProduct?.name || ''}
              suffix={<HiOutlineMagnifyingGlass size={16} style={{ color: '#94a3b8' }} />}
              style={{ cursor: 'pointer' }}
            />
          </Form.Item>
        </Col>
      </Row>

      <Row gutter={[12, 0]}>
        <Col xs={24} sm={12}>
          <Form.Item
            name="variant"
            label="Biến thể"
            rules={[{ required: true, message: 'Vui lòng chọn biến thể' }]}
          >
            <Select
              placeholder="Chọn biến thể"
              suffixIcon={<HiOutlineChevronDown size={15} />}
              disabled={!selectedProduct}
              onChange={handleVariantChange}
              value={selectedVariant?._id}
            >
              {selectedProduct?.variants?.map((variant) => (
                <Option
                  key={variant._id}
                  value={variant._id}
                  variantData={variant}
                >
                  <div
                    style={{ display: 'flex', alignItems: 'center', gap: 8 }}
                  >
                    <span>{variant.name}</span>
                    {variant.memory && (
                      <span style={{ color: '#666', fontSize: '12px' }}>
                        ({variant.memory.ram}/{variant.memory.storage})
                      </span>
                    )}
                  </div>
                </Option>
              ))}
            </Select>
          </Form.Item>
        </Col>
        <Col xs={24} sm={12}>
          <Form.Item
            name="variantColor"
            label="Màu biến thể"
            rules={[{ required: true, message: 'Vui lòng chọn màu' }]}
          >
            <Select
              placeholder="Chọn màu"
              suffixIcon={<HiOutlineChevronDown size={15} />}
              disabled={!selectedVariant}
              allowClear
            >
              {getColorsForSelectedVariant().map((color, index) => (
                <Option
                  key={`${selectedVariant._id}-${index}`}
                  value={color.colorName}
                >
                  <div
                    style={{ display: 'flex', alignItems: 'center', gap: 8 }}
                  >
                    <span
                      style={{
                        width: 16,
                        height: 16,
                        backgroundColor: color.colorHex,
                        border: '1px solid #ccc',
                        borderRadius: '50%',
                      }}
                    />
                    {color.colorName}
                  </div>
                </Option>
              ))}
            </Select>
          </Form.Item>
        </Col>
      </Row>

      <Row gutter={[12, 0]} align="bottom">
        <Col xs={24} sm={7}>
          <Form.Item
            name="quantity"
            label="Số lượng"
            rules={[
              { required: true, message: 'Vui lòng nhập số lượng' },
              {
                type: 'number',
                min: 1,
                message: 'Số lượng phải lớn hơn 0',
              },
            ]}
          >
            <InputNumber
              placeholder="Nhập số lượng"
              style={{ width: '100%' }}
              min={1}
            />
          </Form.Item>
        </Col>
        <Col xs={24} sm={10}>
          <Form.Item
            name="cost"
            label="Giá vốn"
            rules={[
              { required: true, message: 'Vui lòng nhập giá vốn' },
              {
                type: 'number',
                min: 1,
                message: 'Giá vốn phải lớn hơn 0',
              },
            ]}
          >
            <InputNumber
              placeholder="Nhập giá vốn"
              formatter={(value) =>
                `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
              }
              parser={(value) => value.replace(/\$\s?|(,*)/g, '')}
              addonAfter="₫"
              style={{ width: '100%' }}
              min={1}
            />
          </Form.Item>
        </Col>
        <Col xs={24} sm={7}>
          <Form.Item>
            <Button
              className="adm-btn-soft w-full"
              icon={<HiOutlinePlus size={16} />}
              disabled={
                !hasPermission(permissions, Subjects.Inventory, Actions.Create)
              }
              onClick={handleAddItem}
            >
              Thêm vào phiếu
            </Button>
          </Form.Item>
        </Col>
      </Row>

      <Form.Item name="note" label="Ghi chú" className="mb-0!">
        <TextArea placeholder="Nhập ghi chú cho phiếu (nếu có)..." rows={3} />
      </Form.Item>
    </Form>
  );
};

export default InboundForm;
