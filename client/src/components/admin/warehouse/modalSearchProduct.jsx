import React, { useState } from 'react';
import { Modal, Input, Table, Button, Empty } from 'antd';
import { HiOutlineMagnifyingGlass, HiOutlineCheck } from 'react-icons/hi2';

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
        <div className="flex flex-col gap-4">
          <span className="text-[13.5px] font-medium text-[#111827]">
            {record.name}
          </span>
          {record.category?.name && (
            <div>
              <span className="adm-chip">{record.category.name}</span>
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Phiên bản',
      key: 'variants',
      width: 100,
      align: 'center',
      render: (_, record) => (
        <span className="adm-chip tabular-nums">
          {record.variants?.length || 0}
        </span>
      ),
    },
    {
      title: 'Trạng thái',
      key: 'isActive',
      width: 130,
      render: (_, record) => (
        <span className={`adm-pill ${record.isActive ? 'emerald' : 'slate'}`}>
          <span className="adm-pill-dot" />
          {record.isActive ? 'Đang bán' : 'Ngừng bán'}
        </span>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 96,
      align: 'center',
      render: (_, record) => (
        <Button
          className="adm-btn-row"
          icon={<HiOutlineCheck size={14} />}
          onClick={() => handleSelectProduct(record)}
        >
          Chọn
        </Button>
      ),
    },
  ];

  return (
    <Modal
      className="adm-modal is-subtle-body"
      title="Chọn sản phẩm"
      open={productSearchVisible}
      onCancel={() => setProductSearchVisible(false)}
      footer={null}
      width={760}
      centered
    >
      <div className="adm-modal-stack">
        <div className="adm-modal-section is-flush">
          <div className="p-14 border-b border-[#f1f5f9]">
            <Input
              placeholder="Tìm theo tên sản phẩm..."
              prefix={<HiOutlineMagnifyingGlass size={16} />}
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
            pagination={{ pageSize: 8, hideOnSinglePage: true }}
            scroll={{ y: 360 }}
            locale={{
              emptyText: (
                <Empty
                  description="Không tìm thấy sản phẩm nào"
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                />
              ),
            }}
          />
        </div>
      </div>
    </Modal>
  );
};

export default ModalSearchProduct;
