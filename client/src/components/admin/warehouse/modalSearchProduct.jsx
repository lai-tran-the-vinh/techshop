import React, { use, useEffect, useState } from 'react';
import { Modal, Input, Table, Tag, Button, Badge, Typography } from 'antd';
import { LuSearch } from 'react-icons/lu';

const ModalSearchProduct = ({
  productSearchVisible,
  setProductSearchVisible,
  handleSelectProduct,
  products,
  filteredProducts,
  setFilteredProducts,
}) => {
  const [productSearchText, setProductSearchText] = useState('');
  const handleProductSearch = (value) => {
    setProductSearchText(value);
    if (!value.trim()) {
      setFilteredProducts(products);
      return;
    }

    const filtered = products.filter((product) =>
      product.name.toLowerCase().includes(value.toLowerCase()),
    );
    setFilteredProducts(filtered);
  };

  const productSearchColumns = [
    {
      title: 'Sản phẩm',
      key: 'product',
      render: (_, record) => (
        <div>
          <Typography.Text strong>{record.name}</Typography.Text>
          <br />

          <br />
          <Tag color="blue" style={{ fontSize: '10px' }}>
            {record.category?.name}
          </Tag>
        </div>
      ),
    },
    {
      title: 'Số biến thể',
      key: 'variants',
      width: 100,
      align: 'center',
      render: (_, record) => (
        <Badge
          count={record.variants?.length || 0}
          style={{ backgroundColor: '#52c41a' }}
        />
      ),
    },
    {
      title: 'Trạng thái',
      key: 'isActive',
      width: 100,
      render: (_, record) => (
        <Badge
          status={record.isActive ? 'success' : 'error'}
          text={record.isActive ? 'Hoạt động' : 'Ngừng bán'}
        />
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 100,
      render: (_, record) => (
        <Button
          type="primary"
          className="rounded-lg!"
          size="small"
          onClick={() => {
            handleSelectProduct(record);
          }}
        >
          Chọn
        </Button>
      ),
    },
  ];
  return (
    <>
      <Modal
        className="adm-modal"
        title="Tìm kiếm sản phẩm"
        open={productSearchVisible}
        onCancel={() => setProductSearchVisible(false)}
        footer={null}
        width={760}
        centered
      >
        <div className="mb-14">
          <Input
            className="adm-search max-w-none!"
            placeholder="Tìm theo tên sản phẩm..."
            prefix={<LuSearch size={15} style={{ color: '#94a3b8' }} />}
            value={productSearchText}
            onChange={(e) => handleProductSearch(e.target.value)}
            allowClear
          />
        </div>
        <Table
          className="adm-table is-compact"
          columns={productSearchColumns}
          dataSource={filteredProducts}
          rowKey="_id"
          pagination={{ pageSize: 10 }}
          scroll={{ y: 380 }}
        />
      </Modal>
    </>
  );
};

export default ModalSearchProduct;
