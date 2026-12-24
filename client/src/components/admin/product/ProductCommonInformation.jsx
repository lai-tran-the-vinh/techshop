import { useEffect, useCallback } from 'react';
import { Editor } from '@components/app';
import { Input, InputNumber, Select, Row, Col, Form, Switch } from 'antd';
import { HiOutlineChevronDown } from 'react-icons/hi2';
import Files from '@services/files';
import { useAppContext } from '@/contexts';

const { Option } = Select;

function CommonInformation({
  brands,
  categories,
  product,
  form,
  onCategoryChange,
}) {
  const { message } = useAppContext();
  const handleImageUpload = useCallback(async (files, info, uploadHandler) => {
    try {
      const file = files[0];
      if (!file) throw new Error('No file selected');

      const imageUrl = await Files.upload(file);

      if (typeof imageUrl === 'string' && imageUrl.startsWith('http')) {
        uploadHandler({
          result: [{ url: imageUrl, name: file.name, size: file.size }],
        });
      } else {
        throw new Error('Invalid image URL');
      }
    } catch (error) {
      message.error('Có lỗi khi upload hình ảnh', error);
      console.error('Image upload failed:', error);
    }
  }, []);

  useEffect(() => {
    if (product) {
      form.setFieldsValue({ description: product.description });
    }
  }, [product, form]);

  return (
    <>
      <div className="text-[14.5px] font-semibold text-[#111827] mb-14">
        Thông tin cơ bản
      </div>

      <Row gutter={[16, 0]}>
        <Col xs={24} md={12} lg={7}>
          <Form.Item
            name="name"
            label="Tên sản phẩm"
            rules={[{ required: true, message: 'Vui lòng nhập tên sản phẩm' }]}
          >
            <Input placeholder="VD: iPhone 16 Pro Max" />
          </Form.Item>
        </Col>

        <Col xs={24} md={12} lg={5}>
          <Form.Item name="category" label="Danh mục">
            <Select
              placeholder="Chọn danh mục"
              suffixIcon={<HiOutlineChevronDown size={15} />}
              onChange={onCategoryChange}
            >
              {categories.map((category) => (
                <Option key={category._id} value={category._id}>
                  {category.name}
                </Option>
              ))}
            </Select>
          </Form.Item>
        </Col>

        <Col xs={24} md={12} lg={5}>
          <Form.Item name="brand" label="Thương hiệu">
            <Select
              placeholder="Chọn thương hiệu"
              suffixIcon={<HiOutlineChevronDown size={15} />}
            >
              {brands.map((brand) => (
                <Option key={brand._id} value={brand._id}>
                  {brand.name}
                </Option>
              ))}
            </Select>
          </Form.Item>
        </Col>

        <Col xs={24} md={12} lg={4}>
          <Form.Item name="discount" label="Giảm giá">
            <InputNumber
              min={0}
              max={100}
              placeholder="VD: 10"
              addonAfter="%"
              style={{ width: '100%' }}
            />
          </Form.Item>
        </Col>

        <Col xs={24} md={12} lg={3}>
          <Form.Item
            name="isActive"
            label="Trạng thái"
            valuePropName="checked"
          >
            <Switch checkedChildren="Đang bán" unCheckedChildren="Tạm ẩn" />
          </Form.Item>
        </Col>
      </Row>

      <Form.Item name="description" label="Mô tả sản phẩm" className="mb-0! mt-4">
        <Editor
          product={product}
          setProduct={(val) => form.setFieldValue('description', val)}
          value={form.getFieldValue('description')}
          height="300px"
          onImageUploadBefore={handleImageUpload}
        />
      </Form.Item>
    </>
  );
}

export default CommonInformation;
